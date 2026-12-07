import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'campus_jobs.db');
export const db = new DatabaseSync(DB_PATH);

// Enable WAL mode for better concurrency
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS platforms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      home_url TEXT NOT NULL,
      search_url_template TEXT NOT NULL,
      target_degrees TEXT NOT NULL,
      highlights TEXT NOT NULL,
      badge_color TEXT DEFAULT '#4f46e5',
      sort_order INTEGER DEFAULT 100,
      is_featured INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fingerprint TEXT UNIQUE NOT NULL,
      company TEXT NOT NULL,
      title TEXT NOT NULL,
      industry TEXT NOT NULL,
      degree TEXT NOT NULL DEFAULT '本科/硕士',
      recruit_type TEXT NOT NULL DEFAULT '校招全职',
      cities TEXT NOT NULL DEFAULT '全国',
      salary TEXT DEFAULT '面议',
      deadline TEXT DEFAULT '',
      apply_url TEXT NOT NULL,
      source_name TEXT NOT NULL DEFAULT '手动录入',
      source_type TEXT NOT NULL DEFAULT 'manual',
      tags TEXT DEFAULT '',
      summary TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'wishlist',
      is_starred INTEGER DEFAULT 0,
      notes TEXT DEFAULT '',
      applied_at TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL, -- 'rss' | 'json' | 'markdown_table' | 'html_links'
      url TEXT UNIQUE NOT NULL,
      industry_default TEXT NOT NULL DEFAULT '互联网/AI科技',
      degree_default TEXT NOT NULL DEFAULT '本科/硕士',
      enabled INTEGER NOT NULL DEFAULT 1,
      last_run_at TEXT DEFAULT '',
      last_status TEXT DEFAULT 'pending',
      last_message TEXT DEFAULT '尚未采集',
      items_fetched INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collector_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at TEXT NOT NULL,
      finished_at TEXT NOT NULL,
      trigger_type TEXT NOT NULL, -- 'scheduled' | 'manual'
      sources_checked INTEGER DEFAULT 0,
      items_found INTEGER DEFAULT 0,
      items_added INTEGER DEFAULT 0,
      items_updated INTEGER DEFAULT 0,
      errors_count INTEGER DEFAULT 0,
      summary TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_key TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL, -- 'deadline' | 'new_job' | 'system'
      severity TEXT NOT NULL DEFAULT 'info', -- 'urgent' | 'warning' | 'info'
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      job_id INTEGER,
      is_read INTEGER DEFAULT 0,
      pushed_at TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_jobs_industry ON jobs(industry);
    CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
    CREATE INDEX IF NOT EXISTS idx_jobs_deadline ON jobs(deadline);
    CREATE INDEX IF NOT EXISTS idx_jobs_updated ON jobs(updated_at DESC);
  `);
}

export function makeFingerprint(company, title, applyUrl = '') {
  const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '');
  const base = `${norm(company)}|${norm(title)}|${norm(applyUrl).replace(/^https?:\/\//, '').replace(/\/$/, '')}`;
  return crypto.createHash('sha256').update(base).digest('hex').slice(0, 24);
}

export function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

export function setSetting(key, value) {
  db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, String(value));
}

export function getAllSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const map = {};
  for (const r of rows) map[r.key] = r.value;
  return {
    collector_enabled: map.collector_enabled ?? 'true',
    collector_interval_minutes: Number(map.collector_interval_minutes ?? 120),
    deadline_warn_days: Number(map.deadline_warn_days ?? 7),
    deadline_urgent_days: Number(map.deadline_urgent_days ?? 3),
    webhook_enabled: map.webhook_enabled ?? 'false',
    webhook_type: map.webhook_type ?? 'feishu', // feishu | dingtalk | wecom | custom
    webhook_url: map.webhook_url ?? '',
    browser_notify_enabled: map.browser_notify_enabled ?? 'true',
  };
}

export function upsertJob(jobInput) {
  const now = new Date().toISOString();
  const company = String(jobInput.company || '').trim();
  const title = String(jobInput.title || '').trim();
  const applyUrl = String(jobInput.apply_url || '').trim();

  if (!company || !title) {
    throw new Error('企业名称和岗位名称不能为空');
  }

  const fingerprint = jobInput.fingerprint || makeFingerprint(company, title, applyUrl);
  const existing = db.prepare('SELECT id, status, notes, is_starred FROM jobs WHERE fingerprint = ?').get(fingerprint);

  if (existing) {
    db.prepare(`
      UPDATE jobs
      SET industry = COALESCE(NULLIF(?, ''), industry),
          degree = COALESCE(NULLIF(?, ''), degree),
          recruit_type = COALESCE(NULLIF(?, ''), recruit_type),
          cities = COALESCE(NULLIF(?, ''), cities),
          salary = COALESCE(NULLIF(?, ''), salary),
          deadline = CASE WHEN ? != '' THEN ? ELSE deadline END,
          apply_url = CASE WHEN ? != '' THEN ? ELSE apply_url END,
          tags = CASE WHEN ? != '' THEN ? ELSE tags END,
          summary = CASE WHEN ? != '' THEN ? ELSE summary END,
          updated_at = ?
      WHERE id = ?
    `).run(
      jobInput.industry || '',
      jobInput.degree || '',
      jobInput.recruit_type || '',
      jobInput.cities || '',
      jobInput.salary || '',
      jobInput.deadline || '',
      jobInput.deadline || '',
      applyUrl,
      applyUrl,
      jobInput.tags || '',
      jobInput.tags || '',
      jobInput.summary || '',
      jobInput.summary || '',
      now,
      existing.id
    );
    return { id: existing.id, inserted: false };
  }

  const res = db.prepare(`
    INSERT INTO jobs (
      fingerprint, company, title, industry, degree, recruit_type, cities,
      salary, deadline, apply_url, source_name, source_type, tags, summary,
      status, is_starred, notes, applied_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    fingerprint,
    company,
    title,
    jobInput.industry || '互联网/AI科技',
    jobInput.degree || '本科/硕士',
    jobInput.recruit_type || '校招全职',
    jobInput.cities || '全国',
    jobInput.salary || '面议',
    jobInput.deadline || '',
    applyUrl || 'https://www.ncss.cn/',
    jobInput.source_name || '手动录入',
    jobInput.source_type || 'manual',
    jobInput.tags || '',
    jobInput.summary || '',
    jobInput.status || 'wishlist',
    jobInput.is_starred ? 1 : 0,
    jobInput.notes || '',
    jobInput.applied_at || '',
    jobInput.created_at || now,
    now
  );

  return { id: Number(res.lastInsertRowid), inserted: true };
}
