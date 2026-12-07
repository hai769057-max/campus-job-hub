import { db, getAllSettings } from './db.js';

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T23:59:59`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function getDeadlineSummary() {
  const settings = getAllSettings();
  const urgentDays = Number(settings.deadline_urgent_days) || 3;
  const warnDays = Number(settings.deadline_warn_days) || 7;

  const jobs = db
    .prepare(`
      SELECT * FROM jobs
      WHERE deadline != '' AND status NOT IN ('offer', 'rejected')
      ORDER BY deadline ASC
    `)
    .all();

  const urgent = [];
  const upcoming = [];
  const expired = [];

  for (const j of jobs) {
    const left = daysUntil(j.deadline);
    if (left === null) continue;
    const enriched = { ...j, days_left: left };
    if (left < 0) expired.push(enriched);
    else if (left <= urgentDays) urgent.push(enriched);
    else if (left <= warnDays) upcoming.push(enriched);
  }

  return { urgent, upcoming, expired, urgent_days: urgentDays, warn_days: warnDays };
}

const STATUS_LABELS = {
  wishlist: '待投递',
  applied: '已网申',
  written_test: '笔试/测评',
  interview: '面试中',
  offer: '已获Offer',
  rejected: '已结束/婉拒',
};

export function refreshDeadlineAlerts() {
  const { urgent, upcoming } = getDeadlineSummary();
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();

  const insertAlert = db.prepare(`
    INSERT INTO alerts (alert_key, type, severity, title, message, job_id, created_at)
    VALUES (?, 'deadline', ?, ?, ?, ?, ?)
    ON CONFLICT(alert_key) DO UPDATE SET
      title = excluded.title,
      message = excluded.message
  `);

  for (const j of urgent) {
    const leftLabel = j.days_left === 0 ? '今天截止' : `仅剩 ${j.days_left} 天`;
    const statusLabel = STATUS_LABELS[j.status] || j.status;
    insertAlert.run(
      `deadline-urgent-${j.id}-${today}`,
      'urgent',
      `紧急截止：${j.company}（${leftLabel}）`,
      `岗位「${j.title}」网申将于 ${j.deadline} 截止，当前状态：${statusLabel}`,
      j.id,
      now
    );
  }

  for (const j of upcoming) {
    insertAlert.run(
      `deadline-warn-${j.id}-${today}`,
      'warning',
      `临近截止：${j.company}（剩余 ${j.days_left} 天）`,
      `岗位「${j.title}」网申将于 ${j.deadline} 截止，建议提前准备简历与测评。`,
      j.id,
      now
    );
  }
}

function buildWebhookPayload(type, title, lines) {
  const content = lines.join('\n');
  if (type === 'feishu') {
    return {
      msg_type: 'text',
      content: { text: `【本硕校招雷达】${title}\n${content}` },
    };
  }
  if (type === 'dingtalk') {
    return {
      msgtype: 'markdown',
      markdown: {
        title: `本硕校招雷达 - ${title}`,
        text: `### 【本硕校招雷达】${title}\n\n${lines.map((l) => `- ${l}`).join('\n')}`,
      },
    };
  }
  if (type === 'wecom') {
    return {
      msgtype: 'markdown',
      markdown: {
        content: `**【本硕校招雷达】${title}**\n${lines.map((l) => `> ${l}`).join('\n')}`,
      },
    };
  }
  return {
    source: 'campus-job-hub',
    title,
    items: lines,
    timestamp: new Date().toISOString(),
  };
}

export async function sendWebhookMessage(title, lines, overrideConfig = null) {
  const settings = getAllSettings();
  const url = overrideConfig?.webhook_url ?? settings.webhook_url;
  const type = overrideConfig?.webhook_type ?? settings.webhook_type;

  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error('请先填写有效的 Webhook URL（以 http:// 或 https:// 开头）');
  }

  const payload = buildWebhookPayload(type, title, lines);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const text = await resp.text();
    if (!resp.ok) {
      throw new Error(`Webhook 返回 HTTP ${resp.status}: ${text.slice(0, 120)}`);
    }
    return { ok: true, status: resp.status, response: text.slice(0, 200) };
  } finally {
    clearTimeout(timeout);
  }
}

export async function pushWebhookIfNeeded(eventType, context = {}) {
  const settings = getAllSettings();
  if (settings.webhook_enabled !== 'true' || !settings.webhook_url) {
    return { skipped: true };
  }

  if (eventType === 'new_jobs' && context.newJobs?.length) {
    const lines = context.newJobs
      .slice(0, 8)
      .map((j) => `${j.company} | ${j.title}（${j.degree}，截止：${j.deadline || '待定'}） ${j.apply_url}`);
    return sendWebhookMessage(`新采集到 ${context.newJobs.length} 条校招信息`, lines);
  }

  if (eventType === 'daily_digest') {
    const summary = getDeadlineSummary();
    const lines = [];
    if (summary.urgent.length) {
      lines.push(`🔥 紧急截止（≤${summary.urgent_days}天）：`);
      for (const j of summary.urgent.slice(0, 6)) {
        lines.push(`${j.company} - ${j.title}（剩${j.days_left}天，截止 ${j.deadline}）`);
      }
    }
    if (summary.upcoming.length) {
      lines.push(`⏰ 近期截止（≤${summary.warn_days}天）：`);
      for (const j of summary.upcoming.slice(0, 6)) {
        lines.push(`${j.company} - ${j.title}（剩${j.days_left}天，截止 ${j.deadline}）`);
      }
    }
    if (!lines.length) {
      lines.push('未来 7 天暂无即将截止的待投递岗位，保持节奏稳步推进！');
    }
    return sendWebhookMessage('每日校招截止预警汇总', lines);
  }

  return { skipped: true };
}
