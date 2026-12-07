const STATUS_META = [
  { key: 'wishlist', label: '待投递' },
  { key: 'applied', label: '已网申' },
  { key: 'written_test', label: '笔试/测评' },
  { key: 'interview', label: '面试中' },
  { key: 'offer', label: '已获Offer' },
  { key: 'rejected', label: '已结束/婉拒' },
];

const SOURCE_TYPE_LABELS = {
  collected: '自动采集',
  curated: '内置精选',
  manual: '手动录入',
  imported: '表格导入',
};

const SOURCE_FORMAT_LABELS = {
  rss: 'RSS / Atom',
  json: 'JSON 接口',
  markdown_table: 'Markdown 表格',
  html_links: '公开网页链接',
};

const VIEW_TITLES = {
  hub: ['主流招聘网站聚合搜索', '一站直达本硕高频招聘渠道，统一管理企业网申与截止日期'],
  jobs: ['招聘企业信息库', '覆盖互联网/AI、国央企研究所、制造新能源医药、金融咨询快消四大方向'],
  kanban: ['个人投递进度看板', '拖拽或一键切换状态，全程跟进网申、笔试、面试与 Offer'],
  collector: ['公开数据源自动采集', '配置 RSS / GitHub 校招表 / 开放 JSON 源，定时拉取并自动去重'],
  alerts: ['网申截止预警与推送中心', '及时把握网申截止倒计时，支持桌面通知与飞书/钉钉/企微 Webhook 推送'],
};

const state = {
  currentView: 'hub',
  overview: null,
  platforms: [],
  platformCategory: 'all',
  selectedPlatforms: new Set(['ncss-24365', 'nowcoder', 'shixiseng', 'iguopin']),
  jobs: [],
  sources: [],
  runs: [],
  collectorStatus: null,
  alerts: [],
  deadlines: null,
  settings: null,
};

// Helpers
async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function getDeadlineBadge(deadline) {
  if (!deadline) return `<span class="deadline-badge dl-normal">长期/待定</span>`;
  const target = new Date(`${deadline}T23:59:59`);
  if (Number.isNaN(target.getTime())) return `<span class="deadline-badge dl-normal">${escapeHtml(deadline)}</span>`;
  const left = Math.ceil((target.getTime() - Date.now()) / 86400000);
  if (left < 0) return `<span class="deadline-badge dl-expired">已截止 (${deadline})</span>`;
  if (left === 0) return `<span class="deadline-badge dl-urgent">🔥 今天截止</span>`;
  if (left <= 3) return `<span class="deadline-badge dl-urgent">🔥 剩 ${left} 天 (${deadline})</span>`;
  if (left <= 7) return `<span class="deadline-badge dl-warn">⏰ 剩 ${left} 天 (${deadline})</span>`;
  return `<span class="deadline-badge dl-normal">${deadline} (剩${left}天)</span>`;
}

function buildPlatformSearchUrl(platform) {
  const kw = document.getElementById('hubQuery').value.trim();
  const city = document.getElementById('hubCity').value.trim();
  const degree = document.getElementById('hubDegree').value.trim();
  const type = document.getElementById('hubType').value.trim();
  const parts = [kw, city, degree, type].filter(Boolean);
  const query = parts.join(' ');
  if (!query) return platform.home_url;
  if (platform.search_url_template.includes('{q}')) {
    return platform.search_url_template.replace('{q}', encodeURIComponent(query));
  }
  return platform.search_url_template || platform.home_url;
}

// Navigation
function switchView(viewName) {
  state.currentView = viewName;
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  document.querySelectorAll('.view').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `view-${viewName}`);
  });
  const [title, sub] = VIEW_TITLES[viewName] || ['', ''];
  document.getElementById('pageTitle').textContent = title;
  document.getElementById('pageSubtitle').textContent = sub;

  if (viewName === 'jobs') loadJobs();
  if (viewName === 'kanban') loadJobsForKanban();
  if (viewName === 'collector') loadSources();
  if (viewName === 'alerts') loadAlertsAndSettings();
}

// Loaders
async function loadOverview() {
  const data = await api('/api/overview');
  state.overview = data;

  document.getElementById('kpiTotalJobs').textContent = data.total_jobs;
  document.getElementById('kpiNew7d').textContent = data.new_in_7d;
  document.getElementById('kpiUrgent').textContent = data.urgent_deadlines;
  document.getElementById('kpiUpcoming').textContent = data.upcoming_deadlines;

  const sc = data.status_counts || {};
  const inProgress = (sc.applied || 0) + (sc.written_test || 0) + (sc.interview || 0);
  document.getElementById('kpiInProgress').textContent = inProgress;
  document.getElementById('kpiOffers').textContent = sc.offer || 0;
  document.getElementById('kpiSources').textContent = data.active_sources;

  document.getElementById('badgeJobs').textContent = data.total_jobs;
  document.getElementById('badgeActiveApps').textContent = inProgress + (sc.offer || 0);
  document.getElementById('badgeSources').textContent = data.active_sources;

  const alertBadge = document.getElementById('badgeAlerts');
  alertBadge.textContent = data.unread_alerts;
  alertBadge.classList.toggle('has-alerts', data.unread_alerts > 0);

  const lastRun = data.collector?.last_run;
  document.getElementById('kpiLastSync').textContent = lastRun
    ? `上次同步：${formatDateTime(lastRun.finished_at)}`
    : '点击左侧按钮立即同步';

  const syncPill = document.getElementById('sidebarSyncStatus');
  if (data.collector?.enabled) {
    syncPill.innerHTML = `<span class="dot dot-green"></span><span>定时采集每 ${data.collector.interval_minutes} 分钟</span>`;
  } else {
    syncPill.innerHTML = `<span class="dot dot-gray"></span><span>定时采集已暂停</span>`;
  }

  // Urgent Banner
  const banner = document.getElementById('urgentBanner');
  if (data.urgent_deadlines > 0) {
    banner.classList.remove('hidden');
    document.getElementById('urgentBannerText').textContent = `你有 ${data.urgent_deadlines} 家招聘企业将在 3 天内网申截止，另有 ${data.upcoming_deadlines} 家在 7 天内截止，请及时投递！`;
  } else {
    banner.classList.add('hidden');
  }

  // Industry distribution bars
  const total = Math.max(1, data.total_jobs);
  const barsEl = document.getElementById('industryBars');
  barsEl.innerHTML = (data.industry_counts || [])
    .map((item) => {
      const pct = Math.round((item.c / total) * 100);
      return `
        <div class="industry-item" data-jump-industry="${escapeHtml(item.industry)}">
          <div class="industry-name">${escapeHtml(item.industry)}</div>
          <div class="industry-bar-track"><div class="industry-bar-fill" style="width:${pct}%"></div></div>
          <div class="industry-count">${item.c} 家企业 · 占比 ${pct}%</div>
        </div>
      `;
    })
    .join('');

  barsEl.querySelectorAll('.industry-item').forEach((el) => {
    el.addEventListener('click', () => {
      document.getElementById('filterIndustry').value = el.dataset.jumpIndustry;
      switchView('jobs');
    });
  });
}

async function loadPlatforms() {
  const data = await api('/api/platforms');
  state.platforms = data.platforms || [];
  document.getElementById('badgePlatforms').textContent = state.platforms.length;
  renderPlatforms();
}

function renderPlatforms() {
  const grid = document.getElementById('platformGrid');
  const list =
    state.platformCategory === 'all'
      ? state.platforms
      : state.platforms.filter((p) => p.category === state.platformCategory);

  document.getElementById('selectedPlatformCount').textContent = state.selectedPlatforms.size;

  grid.innerHTML = list
    .map((p) => {
      const checked = state.selectedPlatforms.has(p.slug);
      return `
        <div class="platform-card ${checked ? 'selected' : ''}" data-slug="${escapeHtml(p.slug)}">
          <div class="plat-top">
            <div class="plat-identity">
              <div class="plat-avatar" style="background:${escapeHtml(p.badge_color || '#4f46e5')}">
                ${escapeHtml(p.short_name.slice(0, 3))}
              </div>
              <div>
                <div class="plat-name">${escapeHtml(p.name)}</div>
                <div class="plat-cat">${escapeHtml(p.category)} · ${escapeHtml(p.target_degrees)}</div>
              </div>
            </div>
            <input type="checkbox" class="plat-check" data-slug="${escapeHtml(p.slug)}" ${checked ? 'checked' : ''} title="勾选以参与批量检索" />
          </div>
          <div class="plat-desc">${escapeHtml(p.description)}</div>
          <div class="plat-meta">
            ${p.highlights
              .split('·')
              .map((h) => `<span class="tag">${escapeHtml(h.trim())}</span>`)
              .join('')}
          </div>
          <div class="plat-actions">
            <button class="btn btn-primary btn-sm" data-open-search="${escapeHtml(p.slug)}">🔎 按当前条件搜索</button>
            <a class="btn btn-outline btn-sm" href="${escapeHtml(p.home_url)}" target="_blank" rel="noopener">官网首页 ↗</a>
          </div>
        </div>
      `;
    })
    .join('');

  grid.querySelectorAll('.plat-check').forEach((chk) => {
    chk.addEventListener('change', (e) => {
      const slug = e.target.dataset.slug;
      if (e.target.checked) state.selectedPlatforms.add(slug);
      else state.selectedPlatforms.delete(slug);
      renderPlatforms();
    });
  });

  grid.querySelectorAll('[data-open-search]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = state.platforms.find((x) => x.slug === btn.dataset.openSearch);
      if (!p) return;
      const targetUrl = buildPlatformSearchUrl(p);
      window.open(targetUrl, '_blank', 'noopener');
    });
  });
}

// Jobs Repository
async function loadJobs() {
  const params = new URLSearchParams();
  const q = document.getElementById('filterQ').value.trim();
  const industry = document.getElementById('filterIndustry').value;
  const degree = document.getElementById('filterDegree').value;
  const recruitType = document.getElementById('filterRecruitType').value;
  const sourceType = document.getElementById('filterSourceType').value;
  const sort = document.getElementById('filterSort').value;
  const urgent = document.getElementById('filterUrgent').checked;
  const starred = document.getElementById('filterStarred').checked;

  if (q) params.set('q', q);
  if (industry !== 'all') params.set('industry', industry);
  if (degree !== 'all') params.set('degree', degree);
  if (recruitType !== 'all') params.set('recruit_type', recruitType);
  if (sourceType !== 'all') params.set('source_type', sourceType);
  if (sort) params.set('sort', sort);
  if (urgent) params.set('urgent', '1');
  if (starred) params.set('starred', '1');

  const data = await api(`/api/jobs?${params.toString()}`);
  state.jobs = data.jobs || [];
  document.getElementById('jobsResultCount').textContent = `共 ${state.jobs.length} 条记录`;
  renderJobsTable();
}

function renderJobsTable() {
  const tbody = document.getElementById('jobsTableBody');
  if (!state.jobs.length) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:36px;color:var(--text-muted);">暂无符合筛选条件的企业信息，可以放宽筛选条件或点击右上角「录入 / 识别链接」添加。</td></tr>`;
    return;
  }

  tbody.innerHTML = state.jobs
    .map((j) => {
      const tags = (j.tags || '')
        .split(/[,，]/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 4);
      return `
        <tr>
          <td>
            <button class="star-btn ${j.is_starred ? 'starred' : ''}" data-star-id="${j.id}" title="收藏/取消收藏">
              ${j.is_starred ? '★' : '☆'}
            </button>
          </td>
          <td>
            <div class="job-company">${escapeHtml(j.company)}</div>
            <div class="job-title">${escapeHtml(j.title)}</div>
            <div class="job-tags">
              <span class="tag tag-indigo">${escapeHtml(j.recruit_type)}</span>
              ${tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}
            </div>
            ${j.notes ? `<div class="job-note-preview">📝 ${escapeHtml(j.notes.slice(0, 60))}</div>` : ''}
          </td>
          <td>
            <div><span class="tag">${escapeHtml(j.industry)}</span></div>
            <div class="muted small" style="margin-top:4px;">${escapeHtml(j.degree)}</div>
          </td>
          <td>
            <div>${escapeHtml(j.cities)}</div>
            <div class="muted small" style="margin-top:3px;">${escapeHtml(j.salary || '面议')}</div>
          </td>
          <td>${getDeadlineBadge(j.deadline)}</td>
          <td>
            <select class="status-select status-${escapeHtml(j.status)}" data-status-id="${j.id}">
              ${STATUS_META.map(
                (s) => `<option value="${s.key}" ${j.status === s.key ? 'selected' : ''}>${s.label}</option>`
              ).join('')}
            </select>
          </td>
          <td>
            <span class="tag ${j.source_type === 'collected' ? 'tag-green' : ''}">
              ${escapeHtml(SOURCE_TYPE_LABELS[j.source_type] || j.source_type)}
            </span>
            <div class="muted small" style="margin-top:3px;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escapeHtml(j.source_name)}">
              ${escapeHtml(j.source_name)}
            </div>
          </td>
          <td>
            <div class="row-actions">
              <a class="btn btn-sm btn-primary" href="${escapeHtml(j.apply_url)}" target="_blank" rel="noopener">网申 ↗</a>
              <button class="btn btn-sm btn-outline" data-edit-job="${j.id}">编辑</button>
              <button class="btn btn-sm btn-danger-ghost" data-del-job="${j.id}">删除</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('[data-star-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.starId);
      const job = state.jobs.find((x) => x.id === id);
      if (!job) return;
      await api(`/api/jobs/${id}`, { method: 'PATCH', body: JSON.stringify({ is_starred: !job.is_starred }) });
      await loadJobs();
    });
  });

  tbody.querySelectorAll('[data-status-id]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const id = Number(sel.dataset.statusId);
      await api(`/api/jobs/${id}`, { method: 'PATCH', body: JSON.stringify({ status: sel.value }) });
      toast('投递状态已更新', 'success');
      await Promise.all([loadJobs(), loadOverview()]);
    });
  });

  tbody.querySelectorAll('[data-edit-job]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const job = state.jobs.find((x) => x.id === Number(btn.dataset.editJob));
      if (job) openJobModal(job);
    });
  });

  tbody.querySelectorAll('[data-del-job]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.delJob);
      if (!confirm('确定删除这条招聘记录吗？')) return;
      await api(`/api/jobs/${id}`, { method: 'DELETE' });
      toast('已删除记录');
      await Promise.all([loadJobs(), loadOverview()]);
    });
  });
}

// Kanban View
async function loadJobsForKanban() {
  const data = await api('/api/jobs?sort=deadline');
  state.jobs = data.jobs || [];
  renderKanban();
}

function renderKanban() {
  const board = document.getElementById('kanbanBoard');
  const groups = {};
  for (const s of STATUS_META) groups[s.key] = [];
  for (const j of state.jobs) {
    (groups[j.status] || groups.wishlist).push(j);
  }

  document.getElementById('kanbanSummaryText').textContent = `总计 ${state.jobs.length} 家 · 已投递 ${
    state.jobs.length - groups.wishlist.length
  } 家 · 面试中 ${groups.interview.length} 家 · Offer ${groups.offer.length} 个`;

  board.innerHTML = STATUS_META.map(
    (col) => `
      <div class="kanban-col" data-col-status="${col.key}">
        <div class="kanban-col-head">
          <span>${col.label}</span>
          <span class="kanban-count">${groups[col.key].length}</span>
        </div>
        ${groups[col.key]
          .map(
            (j) => `
          <div class="kanban-card" draggable="true" data-job-id="${j.id}">
            <div class="kanban-card-title">${j.is_starred ? '★ ' : ''}${escapeHtml(j.company)}</div>
            <div class="kanban-card-role">${escapeHtml(j.title)}</div>
            <div>${getDeadlineBadge(j.deadline)}</div>
            ${j.notes ? `<div class="kanban-card-note">${escapeHtml(j.notes)}</div>` : ''}
            <div class="kanban-card-foot">
              <span class="muted small">${escapeHtml(j.degree)}</span>
              <div>
                <a class="btn btn-sm btn-ghost" href="${escapeHtml(j.apply_url)}" target="_blank" rel="noopener">网申↗</a>
                <button class="btn btn-sm btn-ghost" data-kedit="${j.id}">编辑</button>
              </div>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `
  ).join('');

  board.querySelectorAll('.kanban-card').forEach((card) => {
    card.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', card.dataset.jobId);
    });
  });

  board.querySelectorAll('.kanban-col').forEach((col) => {
    col.addEventListener('dragover', (e) => {
      e.preventDefault();
      col.classList.add('drag-over');
    });
    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
    col.addEventListener('drop', async (e) => {
      e.preventDefault();
      col.classList.remove('drag-over');
      const jobId = Number(e.dataTransfer.getData('text/plain'));
      const newStatus = col.dataset.colStatus;
      if (!jobId || !newStatus) return;
      await api(`/api/jobs/${jobId}`, { method: 'PATCH', body: JSON.stringify({ status: newStatus }) });
      toast('投递进度已更新', 'success');
      await Promise.all([loadJobsForKanban(), loadOverview()]);
    });
  });

  board.querySelectorAll('[data-kedit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const job = state.jobs.find((x) => x.id === Number(btn.dataset.kedit));
      if (job) openJobModal(job);
    });
  });
}

// Collector & Sources
async function loadSources() {
  const [srcData, setData] = await Promise.all([api('/api/sources'), api('/api/settings')]);
  state.sources = srcData.sources || [];
  state.runs = srcData.runs || [];
  state.collectorStatus = srcData.status;
  state.settings = setData.settings;

  document.getElementById('setCollectorEnabled').checked = state.settings.collector_enabled === 'true';
  document.getElementById('setCollectorInterval').value = state.settings.collector_interval_minutes || 120;

  const st = state.collectorStatus || {};
  document.getElementById('schedulerMeta').innerHTML = `
    <div class="meta-box"><div class="k">引擎状态</div><div class="v">${st.enabled ? '🟢 运行中' : '⚪ 已暂停'}</div></div>
    <div class="meta-box"><div class="k">上次采集时间</div><div class="v">${st.last_run ? formatDateTime(st.last_run.finished_at) : '尚未执行'}</div></div>
    <div class="meta-box"><div class="k">下次定时采集</div><div class="v">${st.next_scheduled_at ? formatDateTime(st.next_scheduled_at) : '未排期'}</div></div>
  `;

  const tbody = document.getElementById('sourcesTableBody');
  tbody.innerHTML = state.sources
    .map(
      (s) => `
      <tr>
        <td>
          <input type="checkbox" data-toggle-src="${s.id}" ${s.enabled ? 'checked' : ''} />
        </td>
        <td>
          <div style="font-weight:600;">${escapeHtml(s.name)}</div>
          <div class="muted small" style="word-break:break-all;">${escapeHtml(s.url)}</div>
        </td>
        <td><span class="tag tag-indigo">${escapeHtml(SOURCE_FORMAT_LABELS[s.type] || s.type)}</span></td>
        <td>
          <div>${escapeHtml(s.industry_default)}</div>
          <div class="muted small">${escapeHtml(s.degree_default)}</div>
        </td>
        <td>
          <span class="tag ${s.last_status === 'ok' ? 'tag-green' : s.last_status === 'error' ? 'tag-red' : ''}">
            ${s.last_status === 'ok' ? '正常' : s.last_status === 'error' ? '异常' : '待采集'}
          </span>
          <div class="muted small" style="margin-top:3px;">${escapeHtml(s.last_message)}</div>
        </td>
        <td>
          <div class="row-actions">
            <button class="btn btn-sm btn-outline" data-run-src="${s.id}">立即采集</button>
            <button class="btn btn-sm btn-danger-ghost" data-del-src="${s.id}">删除</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');

  tbody.querySelectorAll('[data-toggle-src]').forEach((chk) => {
    chk.addEventListener('change', async () => {
      await api(`/api/sources/${chk.dataset.toggleSrc}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: chk.checked }),
      });
      toast(chk.checked ? '已启用数据源' : '已停用数据源');
      await Promise.all([loadSources(), loadOverview()]);
    });
  });

  tbody.querySelectorAll('[data-run-src]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await triggerCollection(Number(btn.dataset.runSrc));
    });
  });

  tbody.querySelectorAll('[data-del-src]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('确定删除该公开数据源吗？')) return;
      await api(`/api/sources/${btn.dataset.delSrc}`, { method: 'DELETE' });
      toast('数据源已删除');
      await Promise.all([loadSources(), loadOverview()]);
    });
  });

  const runsBody = document.getElementById('runsTableBody');
  if (!state.runs.length) {
    runsBody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--text-muted);">尚未执行过采集，点击上方「立即执行全量采集」即可拉取公开源并去重入库。</td></tr>`;
  } else {
    runsBody.innerHTML = state.runs
      .map(
        (r) => `
        <tr>
          <td>${formatDateTime(r.finished_at)}</td>
          <td><span class="tag">${r.trigger_type === 'scheduled' ? '定时触发' : '手动触发'}</span></td>
          <td>${r.sources_checked}</td>
          <td>抓取 ${r.items_found} / <strong>新增 ${r.items_added}</strong> / 去重 ${r.items_updated}</td>
          <td class="muted small">${escapeHtml(r.summary)}</td>
        </tr>
      `
      )
      .join('');
  }
}

async function triggerCollection(sourceId = null) {
  toast('正在从公开数据源拉取最新校招信息...', 'info');
  try {
    const res = await api('/api/collector/run', {
      method: 'POST',
      body: JSON.stringify(sourceId ? { source_id: sourceId } : {}),
    });
    if (res.skipped) {
      toast(res.message, 'info');
      return;
    }
    toast(res.summary, 'success');
    await Promise.all([loadOverview(), loadSources(), state.currentView === 'jobs' ? loadJobs() : Promise.resolve()]);
  } catch (err) {
    toast(`采集出错：${err.message}`, 'error');
  }
}

// Alerts & Settings
async function loadAlertsAndSettings() {
  const [alertData, setData] = await Promise.all([api('/api/alerts'), api('/api/settings')]);
  state.alerts = alertData.alerts || [];
  state.deadlines = alertData.deadlines;
  state.settings = setData.settings;

  // Populate settings
  document.getElementById('setUrgentDays').value = state.settings.deadline_urgent_days;
  document.getElementById('setWarnDays').value = state.settings.deadline_warn_days;
  document.getElementById('setBrowserNotify').checked = state.settings.browser_notify_enabled === 'true';
  document.getElementById('setWebhookEnabled').checked = state.settings.webhook_enabled === 'true';
  document.getElementById('setWebhookType').value = state.settings.webhook_type || 'feishu';
  document.getElementById('setWebhookUrl').value = state.settings.webhook_url || '';

  const dl = state.deadlines;
  document.getElementById('deadlineRuleText').textContent = `紧急 ≤${dl.urgent_days}天 · 预警 ≤${dl.warn_days}天`;

  const dlContainer = document.getElementById('deadlineCardsList');
  const combined = [...dl.urgent, ...dl.upcoming];
  if (!combined.length) {
    dlContainer.innerHTML = `<div class="muted">未来 ${dl.warn_days} 天内暂无即将截止的未完成岗位。</div>`;
  } else {
    dlContainer.innerHTML = combined
      .map(
        (j) => `
        <div class="deadline-item ${j.days_left <= dl.urgent_days ? 'is-urgent' : ''}">
          <div>
            <div style="font-weight:700;">${escapeHtml(j.company)} · ${escapeHtml(j.title)}</div>
            <div class="muted small">${escapeHtml(j.industry)} · ${escapeHtml(j.degree)} · 城市：${escapeHtml(j.cities)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            ${getDeadlineBadge(j.deadline)}
            <a class="btn btn-sm btn-primary" href="${escapeHtml(j.apply_url)}" target="_blank" rel="noopener">立即网申 ↗</a>
          </div>
        </div>
      `
      )
      .join('');
  }

  const timeline = document.getElementById('alertsTimeline');
  if (!state.alerts.length) {
    timeline.innerHTML = `<div class="muted">暂无提醒动态。</div>`;
  } else {
    timeline.innerHTML = state.alerts
      .map(
        (a) => `
        <div class="alert-row ${a.is_read ? '' : 'unread'}">
          <div class="alert-row-head">
            <span>${a.severity === 'urgent' ? '🔥 ' : a.severity === 'warning' ? '⏰ ' : '✨ '}${escapeHtml(a.title)}</span>
            <span class="muted small">${formatDateTime(a.created_at)}</span>
          </div>
          <div class="alert-row-msg">${escapeHtml(a.message)}</div>
        </div>
      `
      )
      .join('');
  }
}

// Modals
function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}
function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

function openJobModal(job = null) {
  document.getElementById('jobModalTitle').textContent = job ? `编辑企业信息：${job.company}` : '录入招聘企业 / 粘贴链接自动识别';
  document.getElementById('parseUrlInput').value = '';
  document.getElementById('parseUrlStatus').textContent = '';

  document.getElementById('jobId').value = job ? job.id : '';
  document.getElementById('jobCompany').value = job?.company || '';
  document.getElementById('jobTitle').value = job?.title || '';
  document.getElementById('jobIndustry').value = job?.industry || '互联网/AI科技';
  document.getElementById('jobDegree').value = job?.degree || '本科/硕士';
  document.getElementById('jobRecruitType').value = job?.recruit_type || '校招全职';
  document.getElementById('jobCities').value = job?.cities || '全国';
  document.getElementById('jobSalary').value = job?.salary || '';
  document.getElementById('jobDeadline').value = job?.deadline || '';
  document.getElementById('jobApplyUrl').value = job?.apply_url || '';
  document.getElementById('jobStatus').value = job?.status || 'wishlist';
  document.getElementById('jobTags').value = job?.tags || '';
  document.getElementById('jobSummary').value = job?.summary || '';
  document.getElementById('jobNotes').value = job?.notes || '';

  openModal('jobModal');
}

// CSV / TSV Parser for Batch Import
function parseTabularText(rawText) {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  const splitLine = (line) => {
    if (delimiter === '\t') return line.split('\t').map((c) => c.trim().replace(/^"|"$/g, ''));
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const firstCells = splitLine(lines[0]);
  const hasHeader = /企业|公司|岗位|职位|company|title/i.test(firstCells.join(' '));
  const headers = hasHeader
    ? firstCells
    : ['企业', '岗位', '行业', '学历', '城市', '薪资', '截止日期', '网申链接', '备注'];
  const dataLines = hasHeader ? lines.slice(1) : lines;

  return dataLines
    .map((line) => {
      const cells = splitLine(line);
      const getBy = (regex, fallbackIdx) => {
        const idx = headers.findIndex((h) => regex.test(h));
        return (idx >= 0 ? cells[idx] : cells[fallbackIdx]) || '';
      };
      const company = getBy(/企业|公司|单位|company/i, 0);
      const title = getBy(/岗位|职位|方向|title/i, 1) || '校招综合岗';
      if (!company) return null;
      return {
        company,
        title,
        industry: getBy(/行业|industry/i, 2) || '互联网/AI科技',
        degree: getBy(/学历|degree/i, 3) || '本科/硕士',
        cities: getBy(/城市|地点|city/i, 4) || '全国',
        salary: getBy(/薪资|待遇|salary/i, 5) || '面议',
        deadline: getBy(/截止|deadline/i, 6) || '',
        apply_url: getBy(/链接|网申|url|link/i, 7) || '',
        notes: getBy(/备注|note/i, 8) || '',
      };
    })
    .filter(Boolean);
}

// Event Wiring
function bindEvents() {
  // Sidebar navigation
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.getElementById('btnViewAlertsFromBanner').addEventListener('click', () => switchView('alerts'));
  document.getElementById('btnGoJobsFromSnapshot').addEventListener('click', () => switchView('jobs'));
  document.getElementById('btnQuickSync').addEventListener('click', () => triggerCollection());
  document.getElementById('btnRunCollectorNow').addEventListener('click', () => triggerCollection());

  // Hub quick keywords
  document.querySelectorAll('#quickKeywords .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.getElementById('hubQuery').value = chip.dataset.kw;
      toast(`已填入热搜关键词「${chip.dataset.kw}」`);
    });
  });

  // Hub category tabs
  document.querySelectorAll('#platformCategoryTabs .pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('#platformCategoryTabs .pill').forEach((x) => x.classList.remove('active'));
      pill.classList.add('active');
      state.platformCategory = pill.dataset.cat;
      renderPlatforms();
    });
  });

  // Batch open selected platforms
  document.getElementById('btnBatchOpen').addEventListener('click', () => {
    const selected = state.platforms.filter((p) => state.selectedPlatforms.has(p.slug));
    if (!selected.length) {
      toast('请先勾选至少 1 个招聘平台', 'error');
      return;
    }
    const drawer = document.getElementById('batchLinksDrawer');
    const linksList = document.getElementById('batchLinksList');
    linksList.innerHTML = selected
      .map((p) => {
        const url = buildPlatformSearchUrl(p);
        return `<a class="batch-link-pill" href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(p.short_name)} 搜索结果 ↗</a>`;
      })
      .join('');
    drawer.classList.remove('hidden');

    selected.forEach((p) => {
      window.open(buildPlatformSearchUrl(p), '_blank', 'noopener');
    });
    toast(`已为 ${selected.length} 个平台生成并打开搜索页`, 'success');
  });

  document.getElementById('btnCloseBatchDrawer').addEventListener('click', () => {
    document.getElementById('batchLinksDrawer').classList.add('hidden');
  });

  document.getElementById('btnSearchInRepo').addEventListener('click', () => {
    const kw = document.getElementById('hubQuery').value.trim();
    const degree = document.getElementById('hubDegree').value;
    document.getElementById('filterQ').value = kw;
    document.getElementById('filterDegree').value = degree || 'all';
    switchView('jobs');
  });

  document.getElementById('btnSelectTopPlatforms').addEventListener('click', () => {
    state.selectedPlatforms = new Set(['ncss-24365', 'nowcoder', 'shixiseng', 'iguopin']);
    renderPlatforms();
  });

  document.getElementById('btnClearSelectedPlatforms').addEventListener('click', () => {
    state.selectedPlatforms.clear();
    renderPlatforms();
  });

  // Jobs filter listeners
  let searchDebounce = null;
  document.getElementById('filterQ').addEventListener('input', () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(loadJobs, 220);
  });
  ['filterIndustry', 'filterDegree', 'filterRecruitType', 'filterSourceType', 'filterSort', 'filterUrgent', 'filterStarred'].forEach(
    (id) => {
      document.getElementById(id).addEventListener('change', loadJobs);
    }
  );

  // Modals close buttons
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });
  document.querySelectorAll('.modal-backdrop').forEach((bg) => {
    bg.addEventListener('click', (e) => {
      if (e.target === bg) bg.classList.add('hidden');
    });
  });

  // Add/Edit Job Modal
  document.getElementById('btnOpenAddJob').addEventListener('click', () => openJobModal(null));

  document.getElementById('btnParseUrl').addEventListener('click', async () => {
    const url = document.getElementById('parseUrlInput').value.trim();
    const statusEl = document.getElementById('parseUrlStatus');
    if (!url) return toast('请先粘贴招聘网页链接', 'error');
    statusEl.textContent = '正在请求目标公开页面并提取标题与标签...';
    try {
      const meta = await api('/api/utils/fetch-url', { method: 'POST', body: JSON.stringify({ url }) });
      document.getElementById('jobCompany').value = meta.company || '';
      document.getElementById('jobTitle').value = meta.title || '';
      document.getElementById('jobIndustry').value = meta.industry || '互联网/AI科技';
      document.getElementById('jobDegree').value = meta.degree || '本科/硕士';
      document.getElementById('jobRecruitType').value = meta.recruit_type || '校招全职';
      if (meta.deadline) document.getElementById('jobDeadline').value = meta.deadline;
      document.getElementById('jobApplyUrl').value = meta.apply_url || url;
      document.getElementById('jobSummary').value = meta.summary || '';
      statusEl.textContent = '✅ 识别完成！已自动填充下方表单，可核对微调后保存。';
    } catch (err) {
      document.getElementById('jobApplyUrl').value = url;
      statusEl.textContent = `⚠️ ${err.message}`;
    }
  });

  document.getElementById('jobForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('jobId').value;
    const payload = {
      company: document.getElementById('jobCompany').value.trim(),
      title: document.getElementById('jobTitle').value.trim(),
      industry: document.getElementById('jobIndustry').value,
      degree: document.getElementById('jobDegree').value,
      recruit_type: document.getElementById('jobRecruitType').value,
      cities: document.getElementById('jobCities').value.trim() || '全国',
      salary: document.getElementById('jobSalary').value.trim() || '面议',
      deadline: document.getElementById('jobDeadline').value,
      apply_url: document.getElementById('jobApplyUrl').value.trim(),
      status: document.getElementById('jobStatus').value,
      tags: document.getElementById('jobTags').value.trim(),
      summary: document.getElementById('jobSummary').value.trim(),
      notes: document.getElementById('jobNotes').value.trim(),
    };

    try {
      if (id) {
        await api(`/api/jobs/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        toast('企业信息已更新', 'success');
      } else {
        await api('/api/jobs', { method: 'POST', body: JSON.stringify(payload) });
        toast('已录入企业信息库', 'success');
      }
      closeModal('jobModal');
      await Promise.all([
        loadOverview(),
        state.currentView === 'jobs' ? loadJobs() : Promise.resolve(),
        state.currentView === 'kanban' ? loadJobsForKanban() : Promise.resolve(),
      ]);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // Batch Import Modal
  document.getElementById('btnOpenImport').addEventListener('click', () => {
    document.getElementById('importFileInput').value = '';
    openModal('importModal');
  });

  document.getElementById('importFileInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    document.getElementById('importTextarea').value = text;
    const parsed = parseTabularText(text);
    document.getElementById('importPreviewInfo').textContent = `已解析出 ${parsed.length} 条有效企业记录，点击「确认导入」写入数据库。`;
  });

  document.getElementById('btnConfirmImport').addEventListener('click', async () => {
    const raw = document.getElementById('importTextarea').value.trim();
    if (!raw) return toast('请先选择文件或粘贴表格内容', 'error');
    const items = parseTabularText(raw);
    if (!items.length) return toast('未解析到有效的企业名称与岗位数据', 'error');

    try {
      const res = await api('/api/jobs/import', { method: 'POST', body: JSON.stringify({ items }) });
      toast(`导入完成：新增 ${res.added} 条，更新/去重 ${res.updated} 条`, 'success');
      closeModal('importModal');
      await Promise.all([loadOverview(), loadJobs()]);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // Add Source Modal
  document.getElementById('btnOpenAddSource').addEventListener('click', () => {
    document.getElementById('sourceForm').reset();
    openModal('sourceModal');
  });

  document.getElementById('sourceForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/sources', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('srcName').value.trim(),
          type: document.getElementById('srcType').value,
          url: document.getElementById('srcUrl').value.trim(),
          industry_default: document.getElementById('srcIndustry').value,
          degree_default: document.getElementById('srcDegree').value,
        }),
      });
      toast('公开数据源已添加', 'success');
      closeModal('sourceModal');
      await Promise.all([loadSources(), loadOverview()]);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // Add Platform Modal
  document.getElementById('btnOpenAddPlatform').addEventListener('click', () => {
    document.getElementById('platformForm').reset();
    openModal('platformModal');
  });

  document.getElementById('platformForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/platforms', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('platName').value.trim(),
          home_url: document.getElementById('platHomeUrl').value.trim(),
          search_url_template: document.getElementById('platSearchTpl').value.trim(),
          category: document.getElementById('platCategory').value,
          target_degrees: document.getElementById('platDegrees').value.trim(),
          description: document.getElementById('platDesc').value.trim(),
        }),
      });
      toast('已添加到招聘网站导航', 'success');
      closeModal('platformModal');
      await loadPlatforms();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // Scheduler settings
  document.getElementById('btnSaveScheduler').addEventListener('click', async () => {
    try {
      await api('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          collector_enabled: document.getElementById('setCollectorEnabled').checked ? 'true' : 'false',
          collector_interval_minutes: Number(document.getElementById('setCollectorInterval').value) || 120,
        }),
      });
      toast('自动采集周期策略已保存', 'success');
      await Promise.all([loadSources(), loadOverview()]);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // Alerts & Webhook settings
  document.getElementById('btnMarkAllRead').addEventListener('click', async () => {
    await api('/api/alerts/read-all', { method: 'POST' });
    toast('已全部标为已读');
    await Promise.all([loadAlertsAndSettings(), loadOverview()]);
  });

  document.getElementById('btnSaveNotifySettings').addEventListener('click', async () => {
    try {
      await api('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          deadline_urgent_days: Number(document.getElementById('setUrgentDays').value) || 3,
          deadline_warn_days: Number(document.getElementById('setWarnDays').value) || 7,
          browser_notify_enabled: document.getElementById('setBrowserNotify').checked ? 'true' : 'false',
          webhook_enabled: document.getElementById('setWebhookEnabled').checked ? 'true' : 'false',
          webhook_type: document.getElementById('setWebhookType').value,
          webhook_url: document.getElementById('setWebhookUrl').value.trim(),
        }),
      });
      toast('提醒与推送设置已保存', 'success');
      await Promise.all([loadAlertsAndSettings(), loadOverview()]);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.getElementById('btnTestBrowserNotify').addEventListener('click', async () => {
    if (!('Notification' in window)) {
      return toast('当前浏览器不支持桌面通知 API', 'error');
    }
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm !== 'granted') {
      return toast('请在浏览器地址栏允许通知权限', 'error');
    }
    new Notification('本硕校招雷达 · 截止提醒测试', {
      body: `当前共有 ${state.overview?.urgent_deadlines || 0} 家企业将在 3 天内网申截止，请及时投递！`,
    });
    toast('已发送浏览器桌面通知', 'success');
  });

  document.getElementById('btnTestWebhook').addEventListener('click', async () => {
    try {
      await api('/api/notifications/test', {
        method: 'POST',
        body: JSON.stringify({
          webhook_type: document.getElementById('setWebhookType').value,
          webhook_url: document.getElementById('setWebhookUrl').value.trim(),
        }),
      });
      toast('Webhook 测试消息推送成功！', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.getElementById('btnPushDigest').addEventListener('click', async () => {
    try {
      await api('/api/notifications/digest', { method: 'POST' });
      toast('今日截止汇总已推送至 Webhook！', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}

// Init
async function init() {
  bindEvents();
  try {
    await Promise.all([loadOverview(), loadPlatforms()]);
  } catch (err) {
    toast(`初始化失败：${err.message}`, 'error');
  }
}

init();
