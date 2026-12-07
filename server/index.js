import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, initSchema, upsertJob, getAllSettings, setSetting } from './db.js';
import { seedDatabase, getSampleJsonFeed, getSampleMarkdownFeed } from './seed.js';
import {
  runAllCollectors,
  fetchUrlMetadata,
  startScheduler,
  getCollectorStatus,
} from './collector.js';
import {
  getDeadlineSummary,
  refreshDeadlineAlerts,
  sendWebhookMessage,
  pushWebhookIfNeeded,
} from './notifier.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '../public');
const PORT = Number(process.env.PORT) || 3456;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendText(res, status, text, contentType = 'text/plain; charset=utf-8', extraHeaders = {}) {
  res.writeHead(status, { 'Content-Type': contentType, ...extraHeaders });
  res.end(text);
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 5 * 1024 * 1024) {
        reject(new Error('请求体过大（限制 5MB）'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('请求体不是有效的 JSON'));
      }
    });
    req.on('error', reject);
  });
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const STATUS_LABELS = {
  wishlist: '待投递',
  applied: '已网申',
  written_test: '笔试/测评',
  interview: '面试中',
  offer: '已获Offer',
  rejected: '已结束/婉拒',
};

function serveStatic(reqPath, res) {
  let cleanPath = reqPath === '/' ? '/index.html' : reqPath;
  cleanPath = decodeURIComponent(cleanPath.split('?')[0]);
  const fullPath = path.resolve(PUBLIC_DIR, `.${cleanPath}`);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    return sendText(res, 403, 'Forbidden');
  }
  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    const indexHtml = path.join(PUBLIC_DIR, 'index.html');
    if (fs.existsSync(indexHtml)) {
      return sendText(res, 200, fs.readFileSync(indexHtml, 'utf8'), 'text/html; charset=utf-8');
    }
    return sendText(res, 404, 'Not Found');
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method.toUpperCase();

  try {
    // Public built-in demo feeds for verifiable collection
    if (method === 'GET' && pathname === '/api/public-feed/sample.json') {
      return sendJson(res, 200, getSampleJsonFeed());
    }
    if (method === 'GET' && pathname === '/api/public-feed/sample-github-table.md') {
      return sendText(res, 200, getSampleMarkdownFeed(), 'text/markdown; charset=utf-8');
    }

    // Overview KPIs
    if (method === 'GET' && pathname === '/api/overview') {
      refreshDeadlineAlerts();
      const totalJobs = db.prepare('SELECT COUNT(*) as c FROM jobs').get().c;
      const sevenDaysAgo = new Date(Date.now() - 7 * 86400 * 1000).toISOString();
      const newIn7d = db.prepare('SELECT COUNT(*) as c FROM jobs WHERE created_at >= ?').get(sevenDaysAgo).c;
      const statusRows = db.prepare('SELECT status, COUNT(*) as c FROM jobs GROUP BY status').all();
      const industryRows = db.prepare('SELECT industry, COUNT(*) as c FROM jobs GROUP BY industry ORDER BY c DESC').all();
      const unreadAlerts = db.prepare('SELECT COUNT(*) as c FROM alerts WHERE is_read = 0').get().c;
      const activeSources = db.prepare('SELECT COUNT(*) as c FROM sources WHERE enabled = 1').get().c;
      const deadlineSummary = getDeadlineSummary();

      const statusCounts = {};
      for (const r of statusRows) statusCounts[r.status] = r.c;

      return sendJson(res, 200, {
        total_jobs: totalJobs,
        new_in_7d: newIn7d,
        urgent_deadlines: deadlineSummary.urgent.length,
        upcoming_deadlines: deadlineSummary.upcoming.length,
        active_sources: activeSources,
        unread_alerts: unreadAlerts,
        status_counts: statusCounts,
        industry_counts: industryRows,
        collector: getCollectorStatus(),
      });
    }

    // Platforms
    if (method === 'GET' && pathname === '/api/platforms') {
      const rows = db.prepare('SELECT * FROM platforms ORDER BY sort_order ASC, id ASC').all();
      return sendJson(res, 200, { platforms: rows });
    }

    if (method === 'POST' && pathname === '/api/platforms') {
      const body = await readBody(req);
      const name = String(body.name || '').trim();
      const homeUrl = String(body.home_url || '').trim();
      if (!name || !homeUrl) return sendJson(res, 400, { error: '请填写网站名称和网址' });
      const slug = `custom-${Date.now()}`;
      const searchTpl = String(body.search_url_template || '').trim() || homeUrl;
      db.prepare(`
        INSERT INTO platforms (slug, name, short_name, category, description, home_url, search_url_template, target_degrees, highlights, badge_color, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 99)
      `).run(
        slug,
        name,
        name.slice(0, 6),
        body.category || '自定义渠道',
        body.description || '用户自定义添加的高校就业网或校招平台',
        homeUrl,
        searchTpl,
        body.target_degrees || '本科 / 硕士',
        body.highlights || '自定义平台',
        body.badge_color || '#6366f1'
      );
      return sendJson(res, 201, { ok: true });
    }

    // Export CSV (UTF-8 with BOM for Excel compatibility)
    if (method === 'GET' && pathname === '/api/jobs/export.csv') {
      const rows = db.prepare('SELECT * FROM jobs ORDER BY updated_at DESC').all();
      const headers = [
        '企业名称',
        '岗位名称',
        '行业分类',
        '学历要求',
        '招聘类型',
        '工作城市',
        '薪资参考',
        '网申截止日期',
        '投递状态',
        '是否收藏',
        '网申链接',
        '信息来源',
        '标签',
        '个人备注',
      ];
      const lines = [headers.map(escapeCsvCell).join(',')];
      for (const r of rows) {
        lines.push(
          [
            r.company,
            r.title,
            r.industry,
            r.degree,
            r.recruit_type,
            r.cities,
            r.salary,
            r.deadline,
            STATUS_LABELS[r.status] || r.status,
            r.is_starred ? '是' : '否',
            r.apply_url,
            r.source_name,
            r.tags,
            r.notes,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }
      const csv = '\uFEFF' + lines.join('\r\n');
      const filename = `campus-jobs-${new Date().toISOString().slice(0, 10)}.csv`;
      return sendText(res, 200, csv, 'text/csv; charset=utf-8', {
        'Content-Disposition': `attachment; filename="${filename}"`,
      });
    }

    // Jobs list with filters
    if (method === 'GET' && pathname === '/api/jobs') {
      const q = (urlObj.searchParams.get('q') || '').trim();
      const industry = (urlObj.searchParams.get('industry') || '').trim();
      const degree = (urlObj.searchParams.get('degree') || '').trim();
      const recruitType = (urlObj.searchParams.get('recruit_type') || '').trim();
      const status = (urlObj.searchParams.get('status') || '').trim();
      const sourceType = (urlObj.searchParams.get('source_type') || '').trim();
      const starred = urlObj.searchParams.get('starred');
      const urgentOnly = urlObj.searchParams.get('urgent') === '1';
      const sort = urlObj.searchParams.get('sort') || 'updated';

      const where = [];
      const params = [];

      if (q) {
        where.push('(company LIKE ? OR title LIKE ? OR cities LIKE ? OR tags LIKE ? OR summary LIKE ? OR notes LIKE ?)');
        const like = `%${q}%`;
        params.push(like, like, like, like, like, like);
      }
      if (industry && industry !== 'all') {
        where.push('industry = ?');
        params.push(industry);
      }
      if (degree && degree !== 'all') {
        where.push('degree LIKE ?');
        params.push(`%${degree}%`);
      }
      if (recruitType && recruitType !== 'all') {
        where.push('recruit_type = ?');
        params.push(recruitType);
      }
      if (status && status !== 'all') {
        where.push('status = ?');
        params.push(status);
      }
      if (sourceType && sourceType !== 'all') {
        where.push('source_type = ?');
        params.push(sourceType);
      }
      if (starred === '1') {
        where.push('is_starred = 1');
      }
      if (urgentOnly) {
        const today = new Date().toISOString().slice(0, 10);
        const sevenAhead = new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10);
        where.push("deadline != '' AND deadline >= ? AND deadline <= ?");
        params.push(today, sevenAhead);
      }

      let orderBy = 'updated_at DESC, id DESC';
      if (sort === 'deadline') {
        orderBy = "CASE WHEN deadline = '' THEN 1 ELSE 0 END ASC, deadline ASC, id DESC";
      } else if (sort === 'created') {
        orderBy = 'created_at DESC, id DESC';
      }

      const sql = `SELECT * FROM jobs ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${orderBy}`;
      const rows = db.prepare(sql).all(...params);
      return sendJson(res, 200, { jobs: rows, total: rows.length });
    }

    // Create / upsert job
    if (method === 'POST' && pathname === '/api/jobs') {
      const body = await readBody(req);
      const resUpsert = upsertJob({
        ...body,
        source_name: body.source_name || '手动录入',
        source_type: body.source_type || 'manual',
      });
      refreshDeadlineAlerts();
      const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(resUpsert.id);
      return sendJson(res, resUpsert.inserted ? 201 : 200, { job, inserted: resUpsert.inserted });
    }

    // Batch import jobs
    if (method === 'POST' && pathname === '/api/jobs/import') {
      const body = await readBody(req);
      const items = Array.isArray(body.items) ? body.items : [];
      if (!items.length) return sendJson(res, 400, { error: '没有可导入的数据行' });

      let added = 0;
      let updated = 0;
      let skipped = 0;
      for (const raw of items) {
        if (!raw || !raw.company || !raw.title) {
          skipped++;
          continue;
        }
        try {
          const r = upsertJob({
            ...raw,
            source_name: raw.source_name || '批量表格导入',
            source_type: 'imported',
          });
          if (r.inserted) added++;
          else updated++;
        } catch {
          skipped++;
        }
      }
      refreshDeadlineAlerts();
      return sendJson(res, 200, { ok: true, added, updated, skipped });
    }

    // Update / Delete single job
    const jobMatch = pathname.match(/^\/api\/jobs\/(\d+)$/);
    if (jobMatch) {
      const id = Number(jobMatch[1]);
      if (method === 'PATCH') {
        const body = await readBody(req);
        const existing = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
        if (!existing) return sendJson(res, 404, { error: '记录不存在' });

        const fields = [
          'company',
          'title',
          'industry',
          'degree',
          'recruit_type',
          'cities',
          'salary',
          'deadline',
          'apply_url',
          'tags',
          'summary',
          'status',
          'is_starred',
          'notes',
          'applied_at',
        ];
        const sets = [];
        const vals = [];
        for (const f of fields) {
          if (body[f] !== undefined) {
            sets.push(`${f} = ?`);
            vals.push(f === 'is_starred' ? (body[f] ? 1 : 0) : body[f]);
          }
        }
        if (body.status && body.status !== 'wishlist' && !existing.applied_at && body.applied_at === undefined) {
          sets.push('applied_at = ?');
          vals.push(new Date().toISOString().slice(0, 10));
        }
        sets.push('updated_at = ?');
        vals.push(new Date().toISOString());
        vals.push(id);

        db.prepare(`UPDATE jobs SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
        refreshDeadlineAlerts();
        const updated = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
        return sendJson(res, 200, { job: updated });
      }

      if (method === 'DELETE') {
        db.prepare('DELETE FROM jobs WHERE id = ?').run(id);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Fetch metadata from pasted URL
    if (method === 'POST' && pathname === '/api/utils/fetch-url') {
      const body = await readBody(req);
      const targetUrl = String(body.url || '').trim();
      if (!/^https?:\/\//i.test(targetUrl)) {
        return sendJson(res, 400, { error: '请输入以 http:// 或 https:// 开头的有效网址' });
      }
      try {
        const meta = await fetchUrlMetadata(targetUrl);
        return sendJson(res, 200, meta);
      } catch (err) {
        return sendJson(res, 422, { error: err.message });
      }
    }

    // Sources & Collector
    if (method === 'GET' && pathname === '/api/sources') {
      const sources = db.prepare('SELECT * FROM sources ORDER BY id ASC').all();
      const runs = db.prepare('SELECT * FROM collector_runs ORDER BY id DESC LIMIT 15').all();
      return sendJson(res, 200, { sources, runs, status: getCollectorStatus() });
    }

    if (method === 'POST' && pathname === '/api/sources') {
      const body = await readBody(req);
      const name = String(body.name || '').trim();
      const url = String(body.url || '').trim();
      const type = ['rss', 'json', 'markdown_table', 'html_links'].includes(body.type) ? body.type : 'rss';
      if (!name || !/^https?:\/\//i.test(url)) {
        return sendJson(res, 400, { error: '请填写数据源名称和有效的 http(s) 链接' });
      }
      const now = new Date().toISOString();
      const info = db.prepare(`
        INSERT INTO sources (name, type, url, industry_default, degree_default, enabled, last_status, last_message, created_at)
        VALUES (?, ?, ?, ?, ?, 1, 'pending', '已添加，等待采集', ?)
      `).run(
        name,
        type,
        url,
        body.industry_default || '互联网/AI科技',
        body.degree_default || '本科/硕士',
        now
      );
      const created = db.prepare('SELECT * FROM sources WHERE id = ?').get(Number(info.lastInsertRowid));
      return sendJson(res, 201, { source: created });
    }

    const srcMatch = pathname.match(/^\/api\/sources\/(\d+)$/);
    if (srcMatch) {
      const id = Number(srcMatch[1]);
      if (method === 'PATCH') {
        const body = await readBody(req);
        const existing = db.prepare('SELECT * FROM sources WHERE id = ?').get(id);
        if (!existing) return sendJson(res, 404, { error: '数据源不存在' });
        const enabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : existing.enabled;
        const name = body.name ?? existing.name;
        const url = body.url ?? existing.url;
        const type = body.type ?? existing.type;
        const industryDefault = body.industry_default ?? existing.industry_default;
        const degreeDefault = body.degree_default ?? existing.degree_default;
        db.prepare(`
          UPDATE sources SET name=?, url=?, type=?, industry_default=?, degree_default=?, enabled=? WHERE id=?
        `).run(name, url, type, industryDefault, degreeDefault, enabled, id);
        const updated = db.prepare('SELECT * FROM sources WHERE id = ?').get(id);
        return sendJson(res, 200, { source: updated });
      }
      if (method === 'DELETE') {
        db.prepare('DELETE FROM sources WHERE id = ?').run(id);
        return sendJson(res, 200, { ok: true });
      }
    }

    if (method === 'POST' && pathname === '/api/collector/run') {
      const body = await readBody(req);
      const onlyId = body.source_id ? Number(body.source_id) : null;
      const result = await runAllCollectors('manual', onlyId);
      return sendJson(res, 200, result);
    }

    // Alerts & Deadlines
    if (method === 'GET' && pathname === '/api/alerts') {
      refreshDeadlineAlerts();
      const alerts = db.prepare('SELECT * FROM alerts ORDER BY created_at DESC, id DESC LIMIT 60').all();
      const deadlines = getDeadlineSummary();
      return sendJson(res, 200, { alerts, deadlines });
    }

    if (method === 'POST' && pathname === '/api/alerts/read-all') {
      db.prepare('UPDATE alerts SET is_read = 1 WHERE is_read = 0').run();
      return sendJson(res, 200, { ok: true });
    }

    // Settings
    if (method === 'GET' && pathname === '/api/settings') {
      return sendJson(res, 200, { settings: getAllSettings() });
    }

    if (method === 'PUT' && pathname === '/api/settings') {
      const body = await readBody(req);
      const allowed = [
        'collector_enabled',
        'collector_interval_minutes',
        'deadline_warn_days',
        'deadline_urgent_days',
        'webhook_enabled',
        'webhook_type',
        'webhook_url',
        'browser_notify_enabled',
      ];
      for (const k of allowed) {
        if (body[k] !== undefined) {
          setSetting(k, body[k]);
        }
      }
      startScheduler();
      refreshDeadlineAlerts();
      return sendJson(res, 200, { settings: getAllSettings(), collector: getCollectorStatus() });
    }

    // Notification tests & digest
    if (method === 'POST' && pathname === '/api/notifications/test') {
      const body = await readBody(req);
      const result = await sendWebhookMessage(
        'Webhook 连接测试成功',
        [
          '来自「本硕校招雷达 CampusJobHub」的测试推送。',
          `测试时间：${new Date().toLocaleString('zh-CN', { hour12: false })}`,
          '当自动采集发现新岗位或网申临近截止时，将向此通道推送提醒。',
        ],
        body.webhook_url ? body : null
      );
      return sendJson(res, 200, result);
    }

    if (method === 'POST' && pathname === '/api/notifications/digest') {
      const result = await pushWebhookIfNeeded('daily_digest');
      if (result.skipped) {
        return sendJson(res, 400, { error: '请先开启 Webhook 推送并填写有效的 Webhook URL' });
      }
      return sendJson(res, 200, result);
    }

    return sendJson(res, 404, { error: `API 路由不存在: ${method} ${pathname}` });
  } catch (err) {
    console.error('[API Error]', pathname, err);
    return sendJson(res, 500, { error: err.message || '服务器内部错误' });
  }
}

// Initialize DB, seed data, refresh alerts & scheduler
initSchema();
seedDatabase(PORT);
refreshDeadlineAlerts();
startScheduler();

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || `127.0.0.1:${PORT}`}`);
  if (urlObj.pathname.startsWith('/api/')) {
    return handleApi(req, res, urlObj);
  }
  return serveStatic(urlObj.pathname, res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`CampusJobHub server running at http://127.0.0.1:${PORT}`);
});
