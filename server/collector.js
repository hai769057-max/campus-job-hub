import { db, upsertJob, getAllSettings } from './db.js';
import { refreshDeadlineAlerts, pushWebhookIfNeeded } from './notifier.js';

const USER_AGENT = 'CampusJobHub/1.0 (+Compliant Public Campus Recruitment Aggregator)';
let schedulerTimer = null;
let isRunning = false;
let nextScheduledAt = '';

function stripHtml(str = '') {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function inferDegree(text, fallback = '本科/硕士') {
  const s = String(text || '');
  const hasDoc = /博士/.test(s);
  const hasMaster = /硕士|研究生|硕博/.test(s);
  const hasBachelor = /本科|应届/.test(s);
  if (hasDoc && hasMaster && hasBachelor) return '本科/硕士/博士';
  if (hasDoc && hasMaster) return '硕士/博士';
  if (hasDoc) return '博士';
  if (hasMaster && !hasBachelor) return '硕士';
  if (hasBachelor && hasMaster) return '本科/硕士';
  return fallback;
}

function inferIndustry(text, fallback = '互联网/AI科技') {
  const s = String(text || '');
  if (/国企|央企|银行|研究所|研究院|选调|事业|电网|航天|中电科|移动|电信|联通|高校|中科院/.test(s)) {
    return '国央企/银行/研究所';
  }
  if (/医疗|医药|器械|新能源|汽车|电池|机器人|芯片|半导体|硬件|制造|比亚迪|宁德|大疆/.test(s)) {
    return '制造/硬件/新能源/医药';
  }
  if (/券商|证券|投行|基金|咨询|四大|快消|管培|审计|宝洁|德勤|中金/.test(s)) {
    return '金融/咨询/快消';
  }
  if (/算法|大模型|AI|前端|后端|Java|Python|C\+\+|互联网|软件|开发|字节|腾讯|阿里|美团|小米/.test(s)) {
    return '互联网/AI科技';
  }
  return fallback;
}

function inferRecruitType(text) {
  const s = String(text || '');
  if (/实习|暑期/.test(s)) return '实习';
  if (/提前批/.test(s)) return '提前批';
  if (/春招|补录/.test(s)) return '春招补录';
  return '校招全职';
}

function extractDeadline(text) {
  const s = String(text || '');
  const m = s.match(/(202\d)[-\/.年](\d{1,2})[-\/.月](\d{1,2})/);
  if (!m) return '';
  const y = m[1];
  const mo = m[2].padStart(2, '0');
  const d = m[3].padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

function parseRssOrAtom(xmlText, source) {
  const items = [];
  const itemMatches = xmlText.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  const entryMatches = xmlText.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
  const blocks = itemMatches.length > 0 ? itemMatches : entryMatches;

  for (const block of blocks.slice(0, 60)) {
    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const linkHrefMatch = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*>/i);
    const linkTagMatch = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const descMatch =
      block.match(/<description[^>]*>([\s\S]*?)<\/description>/i) ||
      block.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i) ||
      block.match(/<content[^>]*>([\s\S]*?)<\/content>/i);

    const rawTitle = stripHtml(titleMatch ? titleMatch[1] : '');
    const link = stripHtml(linkHrefMatch ? linkHrefMatch[1] : linkTagMatch ? linkTagMatch[1] : '');
    const desc = stripHtml(descMatch ? descMatch[1] : '').slice(0, 220);

    if (!rawTitle || !link) continue;

    // Try splitting "[Company] Position" or "Company - Position"
    let company = source.name.replace(/（.*?）|\(.*?\)/g, '').trim();
    let title = rawTitle;
    const bracketMatch = rawTitle.match(/^[\[【]([^\]】]{2,24})[\]】]\s*(.+)$/);
    const dashMatch = rawTitle.match(/^([^\-\|：:]{2,20})\s*[\-\|：:]\s*(.{3,})$/);
    if (bracketMatch) {
      company = bracketMatch[1].trim();
      title = bracketMatch[2].trim();
    } else if (dashMatch) {
      company = dashMatch[1].trim();
      title = dashMatch[2].trim();
    }

    const combined = `${company} ${title} ${desc}`;
    items.push({
      company,
      title,
      industry: inferIndustry(combined, source.industry_default),
      degree: inferDegree(combined, source.degree_default),
      recruit_type: inferRecruitType(combined),
      cities: '全国',
      salary: '面议',
      deadline: extractDeadline(combined),
      apply_url: link,
      source_name: source.name,
      source_type: 'collected',
      tags: 'RSS自动采集',
      summary: desc || rawTitle,
    });
  }
  return items;
}

function parseJsonFeed(text, source) {
  const parsed = JSON.parse(text);
  const arr = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed.items)
      ? parsed.items
      : Array.isArray(parsed.data)
        ? parsed.data
        : Array.isArray(parsed.jobs)
          ? parsed.jobs
          : [];

  return arr
    .map((item) => {
      const company = item.company || item.company_name || item.enterprise || item.org || '';
      const title = item.title || item.job_title || item.position || item.name || '';
      const applyUrl = item.apply_url || item.url || item.link || '';
      if (!company || !title) return null;
      const combined = `${company} ${title} ${item.summary || item.description || ''}`;
      return {
        company: String(company).trim(),
        title: String(title).trim(),
        industry: item.industry || inferIndustry(combined, source.industry_default),
        degree: item.degree || item.education || inferDegree(combined, source.degree_default),
        recruit_type: item.recruit_type || inferRecruitType(combined),
        cities: item.cities || item.city || item.location || '全国',
        salary: item.salary || '面议',
        deadline: item.deadline || extractDeadline(combined),
        apply_url: applyUrl || source.url,
        source_name: source.name,
        source_type: 'collected',
        tags: Array.isArray(item.tags) ? item.tags.join(',') : String(item.tags || '自动采集'),
        summary: String(item.summary || item.description || '').slice(0, 240),
      };
    })
    .filter(Boolean);
}

function parseMarkdownTable(mdText, source) {
  const lines = mdText.split(/\r?\n/).map((l) => l.trim());
  const items = [];
  let headers = null;

  for (const line of lines) {
    if (!line.startsWith('|') || !line.endsWith('|')) {
      headers = null;
      continue;
    }
    const cells = line
      .slice(1, -1)
      .split('|')
      .map((c) => c.trim());

    if (cells.every((c) => /^:?-+:?$/.test(c))) {
      continue;
    }

    if (!headers) {
      headers = cells.map((h) => h.toLowerCase());
      continue;
    }

    const rowObj = {};
    headers.forEach((h, idx) => {
      rowObj[h] = cells[idx] || '';
    });

    const findCol = (patterns) => {
      for (const p of patterns) {
        const key = headers.find((h) => p.test(h));
        if (key && rowObj[key]) return rowObj[key];
      }
      return '';
    };

    let company = findCol([/企业|公司|单位|company|org/]);
    let title = findCol([/岗位|职位|方向|title|position|role/]) || '校园招聘综合岗';
    const industry = findCol([/行业|类别|industry/]);
    const degree = findCol([/学历|degree|edu/]);
    const cities = findCol([/城市|地点|工作地|city|location/]) || '全国';
    const deadline = findCol([/截止|时间|deadline/]);
    let rawLink = findCol([/链接|网申|投递|官网|url|link/]);
    const summary = findCol([/备注|说明|简介|note|summary/]);

    // Extract markdown links like [公司名](https://...)
    const mdLink = (str) => {
      const m = String(str).match(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/);
      return m ? { text: m[1].trim(), url: m[2].trim() } : null;
    };

    let applyUrl = '';
    const linkFromCol = mdLink(rawLink);
    if (linkFromCol) {
      applyUrl = linkFromCol.url;
    } else if (/^https?:\/\//i.test(rawLink)) {
      applyUrl = rawLink.trim();
    }

    const linkFromCompany = mdLink(company);
    if (linkFromCompany) {
      company = linkFromCompany.text;
      if (!applyUrl) applyUrl = linkFromCompany.url;
    }

    if (!company) continue;
    const combined = `${company} ${title} ${summary}`;

    items.push({
      company: company.replace(/\*\*/g, '').trim(),
      title: title.replace(/\*\*/g, '').trim(),
      industry: industry || inferIndustry(combined, source.industry_default),
      degree: degree || inferDegree(combined, source.degree_default),
      recruit_type: inferRecruitType(combined),
      cities,
      salary: '面议',
      deadline: extractDeadline(deadline) || deadline.match(/^\d{4}-\d{2}-\d{2}$/)?.[0] || '',
      apply_url: applyUrl || source.url,
      source_name: source.name,
      source_type: 'collected',
      tags: '开源校招表',
      summary: summary || `${company} ${title}`,
    });
  }
  return items;
}

function parseHtmlLinks(htmlText, source) {
  const items = [];
  const baseUrl = new URL(source.url);
  const regex = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  const seen = new Set();

  while ((m = regex.exec(htmlText)) !== null && items.length < 40) {
    const href = m[1].trim();
    const text = stripHtml(m[2]);
    if (text.length < 6 || text.length > 80) continue;
    if (!/(招聘|校招|实习|宣讲|录用|选调|人才|集团|公司|银行|研究院)/.test(text)) continue;

    let fullUrl = href;
    try {
      fullUrl = new URL(href, baseUrl).toString();
    } catch {
      continue;
    }
    if (seen.has(fullUrl)) continue;
    seen.add(fullUrl);

    items.push({
      company: text.slice(0, 24),
      title: text,
      industry: inferIndustry(text, source.industry_default),
      degree: inferDegree(text, source.degree_default),
      recruit_type: inferRecruitType(text),
      cities: '全国',
      salary: '面议',
      deadline: extractDeadline(text),
      apply_url: fullUrl,
      source_name: source.name,
      source_type: 'collected',
      tags: '公开公告页',
      summary: `采集自 ${source.name}`,
    });
  }
  return items;
}

export async function collectSingleSource(source) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const resp = await fetch(source.url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json, application/rss+xml, application/xml, text/xml, text/markdown, text/html;q=0.9, */*;q=0.8',
      },
      signal: controller.signal,
    });

    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} ${resp.statusText}`);
    }

    const text = await resp.text();
    let parsed = [];

    if (source.type === 'json') {
      parsed = parseJsonFeed(text, source);
    } else if (source.type === 'rss') {
      parsed = parseRssOrAtom(text, source);
    } else if (source.type === 'markdown_table') {
      parsed = parseMarkdownTable(text, source);
    } else {
      parsed = parseHtmlLinks(text, source);
    }

    let added = 0;
    let updated = 0;
    const newlyAddedJobs = [];

    for (const item of parsed) {
      const res = upsertJob(item);
      if (res.inserted) {
        added++;
        newlyAddedJobs.push({ id: res.id, ...item });
      } else {
        updated++;
      }
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE sources
      SET last_run_at = ?, last_status = 'ok', last_message = ?, items_fetched = ?
      WHERE id = ?
    `).run(now, `成功获取 ${parsed.length} 条（新增 ${added} 条，更新/去重 ${updated} 条）`, parsed.length, source.id);

    return { ok: true, found: parsed.length, added, updated, newlyAddedJobs };
  } catch (err) {
    const now = new Date().toISOString();
    const msg = err.name === 'AbortError' ? '请求超时（12秒）' : err.message;
    db.prepare(`
      UPDATE sources
      SET last_run_at = ?, last_status = 'error', last_message = ?
      WHERE id = ?
    `).run(now, `采集失败：${msg}`, source.id);
    return { ok: false, error: msg, found: 0, added: 0, updated: 0, newlyAddedJobs: [] };
  } finally {
    clearTimeout(timeout);
  }
}

export async function runAllCollectors(triggerType = 'manual', onlySourceId = null) {
  if (isRunning) {
    return { skipped: true, message: '已有采集任务正在执行中，请稍候' };
  }
  isRunning = true;
  const startedAt = new Date().toISOString();

  try {
    const sources = onlySourceId
      ? db.prepare('SELECT * FROM sources WHERE id = ?').all(onlySourceId)
      : db.prepare('SELECT * FROM sources WHERE enabled = 1 ORDER BY id ASC').all();

    let totalFound = 0;
    let totalAdded = 0;
    let totalUpdated = 0;
    let errorsCount = 0;
    const allNewJobs = [];

    for (const src of sources) {
      const result = await collectSingleSource(src);
      totalFound += result.found;
      totalAdded += result.added;
      totalUpdated += result.updated;
      if (!result.ok) errorsCount++;
      if (result.newlyAddedJobs?.length) {
        allNewJobs.push(...result.newlyAddedJobs);
      }
    }

    // Create in-app alert if new jobs were collected
    if (allNewJobs.length > 0) {
      const now = new Date().toISOString();
      const sampleNames = allNewJobs
        .slice(0, 4)
        .map((j) => `${j.company}·${j.title.slice(0, 16)}`)
        .join('、');
      db.prepare(`
        INSERT OR IGNORE INTO alerts (alert_key, type, severity, title, message, created_at)
        VALUES (?, 'new_job', 'info', ?, ?, ?)
      `).run(
        `new-batch-${now.slice(0, 16)}`,
        `新采集到 ${allNewJobs.length} 条招聘信息`,
        `最新收录：${sampleNames}${allNewJobs.length > 4 ? ' 等' : ''}`,
        now
      );
    }

    refreshDeadlineAlerts();

    const finishedAt = new Date().toISOString();
    const summary = `检查 ${sources.length} 个数据源，抓取 ${totalFound} 条，新增 ${totalAdded} 条，更新/去重 ${totalUpdated} 条${errorsCount ? `，失败 ${errorsCount} 个` : ''}`;

    db.prepare(`
      INSERT INTO collector_runs (
        started_at, finished_at, trigger_type, sources_checked,
        items_found, items_added, items_updated, errors_count, summary
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(startedAt, finishedAt, triggerType, sources.length, totalFound, totalAdded, totalUpdated, errorsCount, summary);

    // Push webhook if configured and new items found
    if (allNewJobs.length > 0) {
      await pushWebhookIfNeeded('new_jobs', { newJobs: allNewJobs }).catch(() => {});
    }

    return {
      skipped: false,
      started_at: startedAt,
      finished_at: finishedAt,
      sources_checked: sources.length,
      items_found: totalFound,
      items_added: totalAdded,
      items_updated: totalUpdated,
      errors_count: errorsCount,
      summary,
    };
  } finally {
    isRunning = false;
  }
}

export async function fetchUrlMetadata(rawUrl) {
  const urlObj = new URL(rawUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const resp = await fetch(urlObj.toString(), {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`目标页面返回 HTTP ${resp.status}（部分商业站点开启了反爬保护，可手动补充企业名称与岗位）`);
    }
    const html = await resp.text();
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const descMatch =
      html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["'][^>]*>/i) ||
      html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']description["'][^>]*>/i);

    const pageTitle = stripHtml(titleMatch ? titleMatch[1] : '');
    const pageDesc = stripHtml(descMatch ? descMatch[1] : '');
    const combined = `${pageTitle} ${pageDesc}`;

    const parts = pageTitle.split(/[-_|—–·]/).map((s) => s.trim()).filter(Boolean);
    const guessedCompany = parts[0] ? parts[0].replace(/校园招聘|校招|招聘官网|招聘|官网/g, '').trim() || parts[0] : urlObj.hostname;
    const guessedTitle = parts.length > 1 ? parts.slice(1).join(' - ') : pageTitle || '校园招聘岗位';

    return {
      ok: true,
      company: guessedCompany.slice(0, 40),
      title: guessedTitle.slice(0, 80),
      industry: inferIndustry(combined),
      degree: inferDegree(combined),
      recruit_type: inferRecruitType(combined),
      deadline: extractDeadline(combined),
      summary: pageDesc.slice(0, 200) || pageTitle,
      apply_url: urlObj.toString(),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function startScheduler() {
  stopScheduler();
  const settings = getAllSettings();
  if (settings.collector_enabled !== 'true') {
    nextScheduledAt = '';
    return;
  }
  const minutes = Math.max(5, Number(settings.collector_interval_minutes) || 120);
  const ms = minutes * 60 * 1000;
  nextScheduledAt = new Date(Date.now() + ms).toISOString();

  schedulerTimer = setInterval(async () => {
    nextScheduledAt = new Date(Date.now() + ms).toISOString();
    await runAllCollectors('scheduled').catch((err) => {
      console.error('[Collector] Scheduled run error:', err);
    });
  }, ms);
}

export function stopScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
  nextScheduledAt = '';
}

export function getCollectorStatus() {
  const settings = getAllSettings();
  const lastRun = db.prepare('SELECT * FROM collector_runs ORDER BY id DESC LIMIT 1').get() || null;
  return {
    is_running: isRunning,
    enabled: settings.collector_enabled === 'true',
    interval_minutes: settings.collector_interval_minutes,
    next_scheduled_at: nextScheduledAt,
    last_run: lastRun,
  };
}
