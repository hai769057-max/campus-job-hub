// Static Cloud Edition of CampusJobHub for GitHub Pages (zero backend required!)
// Auto-merges cloud-synced jobs-latest.json with user's local edits, statuses, stars, notes, and custom entries.
(function () {
  const SEED = window.CAMPUS_HUB_SEED;
  const STATUS_META = [
    { key: 'wishlist', label: '待投递' },
    { key: 'applied', label: '已网申' },
    { key: 'written_test', label: '笔试/测评' },
    { key: 'interview', label: '面试中' },
    { key: 'offer', label: '已获Offer' },
    { key: 'rejected', label: '已结束/婉拒' },
  ];
  const STATUS_LABELS = Object.fromEntries(STATUS_META.map((s) => [s.key, s.label]));
  const SOURCE_TYPE_LABELS = {
    collected: '云端采集',
    curated: '内置精选',
    manual: '手动录入',
    imported: '表格导入',
  };
  const VIEW_TITLES = {
    hub: ['主流招聘网站聚合搜索', '一站直达本硕高频招聘渠道，统一管理企业网申与截止日期'],
    jobs: ['招聘企业信息库', '覆盖互联网/AI、国央企研究所、制造新能源医药、金融咨询快消四大方向'],
    kanban: ['个人投递进度看板', '拖拽或一键切换状态，全程跟进网申、笔试、面试与 Offer'],
    collector: ['云端自动采集与数据源', '由 GitHub Actions 每 6 小时自动拉取公开校招源并同步至此公网网页'],
    alerts: ['网申截止预警中心', '及时把握网申截止倒计时，支持浏览器桌面提醒与本地规则配置'],
  };

  const LS = {
    jobs: 'campus_hub_static_jobs_v1',
    platforms: 'campus_hub_static_platforms_v1',
    settings: 'campus_hub_static_settings_v1',
    cloudMeta: 'campus_hub_static_cloud_meta_v1',
  };

  function readLS(k, fb) {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : fb;
    } catch {
      return fb;
    }
  }
  function writeLS(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  }

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(msg, type = 'info') {
    const c = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function daysLeft(dateStr) {
    if (!dateStr) return null;
    const t = new Date(`${dateStr}T23:59:59`);
    if (Number.isNaN(t.getTime())) return null;
    return Math.ceil((t.getTime() - Date.now()) / 86400000);
  }

  function deadlineBadge(dl) {
    if (!dl) return `<span class="deadline-badge dl-normal">长期/待定</span>`;
    const left = daysLeft(dl);
    if (left === null) return `<span class="deadline-badge dl-normal">${esc(dl)}</span>`;
    if (left < 0) return `<span class="deadline-badge dl-expired">已截止 (${dl})</span>`;
    if (left === 0) return `<span class="deadline-badge dl-urgent">🔥 今天截止</span>`;
    if (left <= 3) return `<span class="deadline-badge dl-urgent">🔥 剩 ${left} 天 (${dl})</span>`;
    if (left <= 7) return `<span class="deadline-badge dl-warn">⏰ 剩 ${left} 天 (${dl})</span>`;
    return `<span class="deadline-badge dl-normal">${dl} (剩${left}天)</span>`;
  }

  function formatDT(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  }

  const state = {
    view: 'hub',
    platformCategory: 'all',
    selectedPlatforms: new Set(['ncss-24365', 'nowcoder', 'shixiseng', 'iguopin']),
    platforms: readLS(LS.platforms, SEED.PLATFORMS),
    jobs: readLS(LS.jobs, SEED.JOBS),
    settings: readLS(LS.settings, { urgentDays: 3, warnDays: 7, browserNotify: true }),
    cloudMeta: readLS(LS.cloudMeta, { updated_at: SEED.GENERATED_AT, sources: SEED.SOURCES || [] }),
  };

  function persistJobs() {
    writeLS(LS.jobs, state.jobs);
  }

  function makeKey(company, title) {
    return `${String(company || '').trim().toLowerCase()}|${String(title || '').trim().toLowerCase()}`;
  }

  function mergeCloudJobs(cloudItems, meta) {
    const byKey = new Map(state.jobs.map((j) => [makeKey(j.company, j.title), j]));
    let added = 0;
    let nextId = state.jobs.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;

    for (const item of cloudItems || []) {
      const k = makeKey(item.company, item.title);
      if (!byKey.has(k)) {
        const obj = {
          id: nextId++,
          status: 'wishlist',
          is_starred: 0,
          notes: '',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...item,
        };
        state.jobs.unshift(obj);
        byKey.set(k, obj);
        added++;
      }
    }
    if (meta) {
      state.cloudMeta = meta;
      writeLS(LS.cloudMeta, meta);
    }
    persistJobs();
    return added;
  }

  async function syncFromCloud(showToast = true) {
    try {
      const resp = await fetch(`./data/jobs-latest.json?t=${Date.now()}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const payload = await resp.json();
      const added = mergeCloudJobs(payload.jobs || [], {
        updated_at: payload.updated_at,
        sources: payload.sources || [],
      });
      renderAll();
      if (showToast) toast(`云端同步完成：最新汇总 ${(payload.jobs || []).length} 条（本地新增 ${added} 条）`, 'success');
    } catch (err) {
      if (showToast) toast(`云端数据已是最新或离线模式`, 'info');
    }
  }

  function buildSearchUrl(p) {
    const kw = document.getElementById('hubQuery').value.trim();
    const city = document.getElementById('hubCity').value.trim();
    const deg = document.getElementById('hubDegree').value.trim();
    const type = document.getElementById('hubType').value.trim();
    const q = [kw, city, deg, type].filter(Boolean).join(' ');
    if (!q) return p.home_url;
    return p.search_url_template.includes('{q}') ? p.search_url_template.replace('{q}', encodeURIComponent(q)) : p.home_url;
  }

  function switchView(v) {
    state.view = v;
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === v));
    document.querySelectorAll('.view').forEach((s) => s.classList.toggle('active', s.id === `view-${v}`));
    const [t, sub] = VIEW_TITLES[v] || ['', ''];
    document.getElementById('pageTitle').textContent = t;
    document.getElementById('pageSubtitle').textContent = sub;
    if (v === 'jobs') renderJobsTable();
    if (v === 'kanban') renderKanban();
    if (v === 'collector') renderCollector();
    if (v === 'alerts') renderAlerts();
  }

  function getDeadlineBuckets() {
    const urgentDays = Number(state.settings.urgentDays) || 3;
    const warnDays = Number(state.settings.warnDays) || 7;
    const urgent = [];
    const upcoming = [];
    for (const j of state.jobs) {
      if (!j.deadline || j.status === 'offer' || j.status === 'rejected') continue;
      const left = daysLeft(j.deadline);
      if (left === null || left < 0) continue;
      if (left <= urgentDays) urgent.push({ ...j, days_left: left });
      else if (left <= warnDays) upcoming.push({ ...j, days_left: left });
    }
    urgent.sort((a, b) => a.days_left - b.days_left);
    upcoming.sort((a, b) => a.days_left - b.days_left);
    return { urgent, upcoming, urgentDays, warnDays };
  }

  function renderOverview() {
    const total = state.jobs.length;
    const weekAgo = Date.now() - 7 * 86400000;
    const new7d = state.jobs.filter((j) => new Date(j.created_at || 0).getTime() >= weekAgo).length;
    const dl = getDeadlineBuckets();
    const inProg = state.jobs.filter((j) => ['applied', 'written_test', 'interview'].includes(j.status)).length;
    const offers = state.jobs.filter((j) => j.status === 'offer').length;

    document.getElementById('kpiTotalJobs').textContent = total;
    document.getElementById('kpiNew7d').textContent = new7d;
    document.getElementById('kpiUrgent').textContent = dl.urgent.length;
    document.getElementById('kpiUpcoming').textContent = dl.upcoming.length;
    document.getElementById('kpiInProgress').textContent = inProg;
    document.getElementById('kpiOffers').textContent = offers;
    document.getElementById('kpiSources').textContent = (state.cloudMeta.sources || []).length || 3;
    document.getElementById('kpiLastSync').textContent = `云端更新：${formatDT(state.cloudMeta.updated_at)}`;

    document.getElementById('badgePlatforms').textContent = state.platforms.length;
    document.getElementById('badgeJobs').textContent = total;
    document.getElementById('badgeActiveApps').textContent = inProg + offers;
    document.getElementById('badgeSources').textContent = (state.cloudMeta.sources || []).length || 3;

    const alertCount = dl.urgent.length + dl.upcoming.length;
    const ab = document.getElementById('badgeAlerts');
    ab.textContent = alertCount;
    ab.classList.toggle('has-alerts', dl.urgent.length > 0);

    document.getElementById('sidebarSyncStatus').innerHTML = `<span class="dot dot-green"></span><span>GitHub 云端每6h更新</span>`;

    const banner = document.getElementById('urgentBanner');
    if (dl.urgent.length > 0) {
      banner.classList.remove('hidden');
      document.getElementById('urgentBannerText').textContent = `你有 ${dl.urgent.length} 家招聘企业将在 ${dl.urgentDays} 天内网申截止，另有 ${dl.upcoming.length} 家在 ${dl.warnDays} 天内截止，请及时投递！`;
    } else {
      banner.classList.add('hidden');
    }

    // Industry snapshot
    const counts = new Map();
    for (const j of state.jobs) counts.set(j.industry, (counts.get(j.industry) || 0) + 1);
    const arr = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const bars = document.getElementById('industryBars');
    bars.innerHTML = arr
      .map(([ind, c]) => {
        const pct = Math.round((c / Math.max(1, total)) * 100);
        return `
          <div class="industry-item" data-jind="${esc(ind)}">
            <div class="industry-name">${esc(ind)}</div>
            <div class="industry-bar-track"><div class="industry-bar-fill" style="width:${pct}%"></div></div>
            <div class="industry-count">${c} 家企业 · 占比 ${pct}%</div>
          </div>
        `;
      })
      .join('');
    bars.querySelectorAll('.industry-item').forEach((el) => {
      el.addEventListener('click', () => {
        document.getElementById('filterIndustry').value = el.dataset.jind;
        switchView('jobs');
      });
    });
  }

  function renderPlatforms() {
    const list = state.platformCategory === 'all' ? state.platforms : state.platforms.filter((p) => p.category === state.platformCategory);
    document.getElementById('selectedPlatformCount').textContent = state.selectedPlatforms.size;
    const grid = document.getElementById('platformGrid');
    grid.innerHTML = list
      .map((p) => {
        const chk = state.selectedPlatforms.has(p.slug);
        return `
          <div class="platform-card ${chk ? 'selected' : ''}">
            <div class="plat-top">
              <div class="plat-identity">
                <div class="plat-avatar" style="background:${esc(p.badge_color || '#4f46e5')}">${esc(p.short_name.slice(0, 3))}</div>
                <div>
                  <div class="plat-name">${esc(p.name)}</div>
                  <div class="plat-cat">${esc(p.category)} · ${esc(p.target_degrees)}</div>
                </div>
              </div>
              <input type="checkbox" class="plat-check" data-slug="${esc(p.slug)}" ${chk ? 'checked' : ''} />
            </div>
            <div class="plat-desc">${esc(p.description)}</div>
            <div class="plat-meta">${p.highlights.split('·').map((h) => `<span class="tag">${esc(h.trim())}</span>`).join('')}</div>
            <div class="plat-actions">
              <button class="btn btn-primary btn-sm" data-os="${esc(p.slug)}">🔎 按当前条件搜索</button>
              <a class="btn btn-outline btn-sm" href="${esc(p.home_url)}" target="_blank" rel="noopener">官网首页 ↗</a>
            </div>
          </div>
        `;
      })
      .join('');

    grid.querySelectorAll('.plat-check').forEach((c) => {
      c.addEventListener('change', () => {
        if (c.checked) state.selectedPlatforms.add(c.dataset.slug);
        else state.selectedPlatforms.delete(c.dataset.slug);
        renderPlatforms();
      });
    });
    grid.querySelectorAll('[data-os]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = state.platforms.find((x) => x.slug === b.dataset.os);
        if (p) window.open(buildSearchUrl(p), '_blank', 'noopener');
      });
    });
  }

  function renderJobsTable() {
    const q = document.getElementById('filterQ').value.trim().toLowerCase();
    const ind = document.getElementById('filterIndustry').value;
    const deg = document.getElementById('filterDegree').value;
    const rtype = document.getElementById('filterRecruitType').value;
    const stype = document.getElementById('filterSourceType').value;
    const sort = document.getElementById('filterSort').value;
    const urgent = document.getElementById('filterUrgent').checked;
    const starred = document.getElementById('filterStarred').checked;

    let list = state.jobs.filter((j) => {
      if (q && !`${j.company} ${j.title} ${j.cities} ${j.tags} ${j.summary} ${j.notes}`.toLowerCase().includes(q)) return false;
      if (ind !== 'all' && j.industry !== ind) return false;
      if (deg !== 'all' && !String(j.degree || '').includes(deg)) return false;
      if (rtype !== 'all' && j.recruit_type !== rtype) return false;
      if (stype !== 'all' && j.source_type !== stype) return false;
      if (starred && !j.is_starred) return false;
      if (urgent) {
        const left = daysLeft(j.deadline);
        if (left === null || left < 0 || left > 7) return false;
      }
      return true;
    });

    if (sort === 'deadline') {
      list = [...list].sort((a, b) => (a.deadline || '9999-99-99').localeCompare(b.deadline || '9999-99-99'));
    } else if (sort === 'created') {
      list = [...list].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    } else {
      list = [...list].sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
    }

    document.getElementById('jobsResultCount').textContent = `共 ${list.length} 条记录`;
    const tbody = document.getElementById('jobsTableBody');
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:34px;color:var(--text-muted);">暂无符合条件的企业记录</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((j) => {
        const tags = String(j.tags || '').split(/[,，]/).map((t) => t.trim()).filter(Boolean).slice(0, 4);
        return `
          <tr>
            <td><button class="star-btn ${j.is_starred ? 'starred' : ''}" data-star="${j.id}">${j.is_starred ? '★' : '☆'}</button></td>
            <td>
              <div class="job-company">${esc(j.company)}</div>
              <div class="job-title">${esc(j.title)}</div>
              <div class="job-tags"><span class="tag tag-indigo">${esc(j.recruit_type)}</span>${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
              ${j.notes ? `<div class="job-note-preview">📝 ${esc(j.notes.slice(0, 60))}</div>` : ''}
            </td>
            <td><div><span class="tag">${esc(j.industry)}</span></div><div class="muted small" style="margin-top:4px;">${esc(j.degree)}</div></td>
            <td><div>${esc(j.cities)}</div><div class="muted small" style="margin-top:3px;">${esc(j.salary || '面议')}</div></td>
            <td>${deadlineBadge(j.deadline)}</td>
            <td>
              <select class="status-select status-${esc(j.status)}" data-st="${j.id}">
                ${STATUS_META.map((s) => `<option value="${s.key}" ${j.status === s.key ? 'selected' : ''}>${s.label}</option>`).join('')}
              </select>
            </td>
            <td><span class="tag ${j.source_type === 'collected' ? 'tag-green' : ''}">${esc(SOURCE_TYPE_LABELS[j.source_type] || j.source_type)}</span><div class="muted small" style="margin-top:3px;">${esc(j.source_name)}</div></td>
            <td>
              <div class="row-actions">
                <a class="btn btn-sm btn-primary" href="${esc(j.apply_url)}" target="_blank" rel="noopener">网申 ↗</a>
                <button class="btn btn-sm btn-outline" data-ej="${j.id}">编辑</button>
                <button class="btn btn-sm btn-danger-ghost" data-dj="${j.id}">删除</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-star]').forEach((b) => {
      b.addEventListener('click', () => {
        const j = state.jobs.find((x) => x.id === Number(b.dataset.star));
        if (!j) return;
        j.is_starred = j.is_starred ? 0 : 1;
        j.updated_at = new Date().toISOString();
        persistJobs();
        renderJobsTable();
      });
    });
    tbody.querySelectorAll('[data-st]').forEach((s) => {
      s.addEventListener('change', () => {
        const j = state.jobs.find((x) => x.id === Number(s.dataset.st));
        if (!j) return;
        j.status = s.value;
        j.updated_at = new Date().toISOString();
        persistJobs();
        renderAll();
        toast('投递状态已更新', 'success');
      });
    });
    tbody.querySelectorAll('[data-ej]').forEach((b) => {
      b.addEventListener('click', () => {
        const j = state.jobs.find((x) => x.id === Number(b.dataset.ej));
        if (j) openJobModal(j);
      });
    });
    tbody.querySelectorAll('[data-dj]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!confirm('确定删除这条招聘记录吗？')) return;
        state.jobs = state.jobs.filter((x) => x.id !== Number(b.dataset.dj));
        persistJobs();
        renderAll();
        toast('已删除记录');
      });
    });
  }

  function renderKanban() {
    const groups = Object.fromEntries(STATUS_META.map((s) => [s.key, []]));
    for (const j of state.jobs) (groups[j.status] || groups.wishlist).push(j);
    document.getElementById('kanbanSummaryText').textContent = `总计 ${state.jobs.length} 家 · 已投递 ${state.jobs.length - groups.wishlist.length} 家 · 面试中 ${groups.interview.length} 家 · Offer ${groups.offer.length} 个`;
    const board = document.getElementById('kanbanBoard');
    board.innerHTML = STATUS_META.map((col) => `
      <div class="kanban-col" data-col="${col.key}">
        <div class="kanban-col-head"><span>${col.label}</span><span class="kanban-count">${groups[col.key].length}</span></div>
        ${groups[col.key].map((j) => `
          <div class="kanban-card" draggable="true" data-jid="${j.id}">
            <div class="kanban-card-title">${j.is_starred ? '★ ' : ''}${esc(j.company)}</div>
            <div class="kanban-card-role">${esc(j.title)}</div>
            <div>${deadlineBadge(j.deadline)}</div>
            ${j.notes ? `<div class="kanban-card-note">${esc(j.notes)}</div>` : ''}
            <div class="kanban-card-foot">
              <span class="muted small">${esc(j.degree)}</span>
              <div>
                <a class="btn btn-sm btn-ghost" href="${esc(j.apply_url)}" target="_blank" rel="noopener">网申↗</a>
                <button class="btn btn-sm btn-ghost" data-ke="${j.id}">编辑</button>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `).join('');

    board.querySelectorAll('.kanban-card').forEach((c) => {
      c.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/plain', c.dataset.jid));
    });
    board.querySelectorAll('.kanban-col').forEach((col) => {
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('drag-over'); });
      col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
      col.addEventListener('drop', (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        const j = state.jobs.find((x) => x.id === Number(e.dataTransfer.getData('text/plain')));
        if (!j) return;
        j.status = col.dataset.col;
        j.updated_at = new Date().toISOString();
        persistJobs();
        renderAll();
        toast('投递进度已更新', 'success');
      });
    });
    board.querySelectorAll('[data-ke]').forEach((b) => {
      b.addEventListener('click', () => {
        const j = state.jobs.find((x) => x.id === Number(b.dataset.ke));
        if (j) openJobModal(j);
      });
    });
  }

  function renderCollector() {
    document.getElementById('schedulerMeta').innerHTML = `
      <div class="meta-box"><div class="k">运行方式</div><div class="v">☁️ GitHub Actions 云端托管</div></div>
      <div class="meta-box"><div class="k">最近云端更新时间</div><div class="v">${formatDT(state.cloudMeta.updated_at)}</div></div>
      <div class="meta-box"><div class="k">自动采集频率</div><div class="v">每 6 小时自动执行（关电脑不停）</div></div>
    `;
    const srcs = state.cloudMeta.sources || [];
    document.getElementById('sourcesTableBody').innerHTML = srcs.map((s) => `
      <tr>
        <td><span class="tag tag-green">已启用</span></td>
        <td><div style="font-weight:600;">${esc(s.name)}</div><div class="muted small">${esc(s.url)}</div></td>
        <td><span class="tag tag-indigo">${esc(s.type)}</span></td>
        <td>${esc(s.industry_default || '全行业')}</td>
        <td><span class="tag ${s.status === 'ok' ? 'tag-green' : ''}">${esc(s.message || '云端自动同步')}</span></td>
        <td style="text-align:right;"><button class="btn btn-sm btn-outline" data-sync-now="1">刷新云端快照</button></td>
      </tr>
    `).join('');
    document.querySelectorAll('[data-sync-now]').forEach((b) => b.addEventListener('click', () => syncFromCloud(true)));
    document.getElementById('runsTableBody').innerHTML = `<tr><td colspan="5" class="muted">云端采集日志由 GitHub Actions 自动记录，点击「⚡ 立即执行全量采集」可随时拉取最新云端快照。</td></tr>`;
  }

  function renderAlerts() {
    const dl = getDeadlineBuckets();
    document.getElementById('setUrgentDays').value = dl.urgentDays;
    document.getElementById('setWarnDays').value = dl.warnDays;
    document.getElementById('deadlineRuleText').textContent = `紧急 ≤${dl.urgentDays}天 · 预警 ≤${dl.warnDays}天`;

    const all = [...dl.urgent, ...dl.upcoming];
    document.getElementById('deadlineCardsList').innerHTML = all.length
      ? all.map((j) => `
        <div class="deadline-item ${j.days_left <= dl.urgentDays ? 'is-urgent' : ''}">
          <div>
            <div style="font-weight:700;">${esc(j.company)} · ${esc(j.title)}</div>
            <div class="muted small">${esc(j.industry)} · ${esc(j.degree)} · 状态：${esc(STATUS_LABELS[j.status] || j.status)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            ${deadlineBadge(j.deadline)}
            <a class="btn btn-sm btn-primary" href="${esc(j.apply_url)}" target="_blank" rel="noopener">立即网申 ↗</a>
          </div>
        </div>
      `).join('')
      : `<div class="muted">未来 ${dl.warnDays} 天内暂无即将截止的未完成岗位。</div>`;

    document.getElementById('alertsTimeline').innerHTML = dl.urgent.length
      ? dl.urgent.map((j) => `
        <div class="alert-row unread">
          <div class="alert-row-head"><span>🔥 紧急截止：${esc(j.company)}（仅剩 ${j.days_left} 天）</span><span class="muted small">${esc(j.deadline)}</span></div>
          <div class="alert-row-msg">岗位「${esc(j.title)}」，当前状态：${esc(STATUS_LABELS[j.status] || j.status)}</div>
        </div>
      `).join('')
      : `<div class="muted">暂无紧急预警动态。</div>`;
  }

  function exportCsv() {
    const headers = ['企业名称', '岗位名称', '行业分类', '学历要求', '招聘类型', '工作城市', '薪资参考', '网申截止日期', '投递状态', '是否收藏', '网申链接', '信息来源', '标签', '个人备注'];
    const escCsv = (v) => {
      const s = String(v ?? '');
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = [headers.map(escCsv).join(',')];
    for (const r of state.jobs) {
      rows.push([r.company, r.title, r.industry, r.degree, r.recruit_type, r.cities, r.salary, r.deadline, STATUS_LABELS[r.status] || r.status, r.is_starred ? '是' : '否', r.apply_url, r.source_name, r.tags, r.notes].map(escCsv).join(','));
    }
    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `campus-jobs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('已导出 Excel 兼容 CSV 表格', 'success');
  }

  function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
  function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

  function openJobModal(job = null) {
    document.getElementById('jobModalTitle').textContent = job ? `编辑企业信息：${job.company}` : '录入招聘企业信息';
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

  function parseTabular(raw) {
    const lines = raw.replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return [];
    const delim = lines[0].includes('\t') ? '\t' : ',';
    const split = (l) => l.split(delim).map((c) => c.trim().replace(/^"|"$/g, ''));
    const first = split(lines[0]);
    const hasH = /企业|公司|岗位|company|title/i.test(first.join(' '));
    const dataLines = hasH ? lines.slice(1) : lines;
    return dataLines.map((l) => {
      const c = split(l);
      if (!c[0]) return null;
      return {
        company: c[0],
        title: c[1] || '校招综合岗',
        industry: c[2] || '互联网/AI科技',
        degree: c[3] || '本科/硕士',
        cities: c[4] || '全国',
        salary: c[5] || '面议',
        deadline: c[6] || '',
        apply_url: c[7] || 'https://www.ncss.cn/',
        notes: c[8] || '',
        recruit_type: '校招全职',
        source_name: '表格导入',
        source_type: 'imported',
      };
    }).filter(Boolean);
  }

  function renderAll() {
    renderOverview();
    renderPlatforms();
    if (state.view === 'jobs') renderJobsTable();
    if (state.view === 'kanban') renderKanban();
    if (state.view === 'collector') renderCollector();
    if (state.view === 'alerts') renderAlerts();
  }

  function bind() {
    document.querySelectorAll('.nav-item').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.view)));
    document.getElementById('btnViewAlertsFromBanner').addEventListener('click', () => switchView('alerts'));
    document.getElementById('btnGoJobsFromSnapshot').addEventListener('click', () => switchView('jobs'));
    document.getElementById('btnQuickSync').addEventListener('click', () => syncFromCloud(true));
    document.getElementById('btnRunCollectorNow').addEventListener('click', () => syncFromCloud(true));

    // Export button override (static CSV download)
    const expBtn = document.querySelector('a[href="/api/jobs/export.csv"]');
    if (expBtn) {
      expBtn.removeAttribute('href');
      expBtn.removeAttribute('download');
      expBtn.addEventListener('click', (e) => { e.preventDefault(); exportCsv(); });
    }

    document.querySelectorAll('#quickKeywords .chip').forEach((c) => {
      c.addEventListener('click', () => { document.getElementById('hubQuery').value = c.dataset.kw; toast(`已填入「${c.dataset.kw}」`); });
    });
    document.querySelectorAll('#platformCategoryTabs .pill').forEach((p) => {
      p.addEventListener('click', () => {
        document.querySelectorAll('#platformCategoryTabs .pill').forEach((x) => x.classList.remove('active'));
        p.classList.add('active');
        state.platformCategory = p.dataset.cat;
        renderPlatforms();
      });
    });

    document.getElementById('btnBatchOpen').addEventListener('click', () => {
      const sel = state.platforms.filter((p) => state.selectedPlatforms.has(p.slug));
      if (!sel.length) return toast('请先勾选至少 1 个平台', 'error');
      document.getElementById('batchLinksList').innerHTML = sel.map((p) => `<a class="batch-link-pill" href="${esc(buildSearchUrl(p))}" target="_blank" rel="noopener">${esc(p.short_name)} 搜索结果 ↗</a>`).join('');
      document.getElementById('batchLinksDrawer').classList.remove('hidden');
      sel.forEach((p) => window.open(buildSearchUrl(p), '_blank', 'noopener'));
      toast(`已为 ${sel.length} 个平台生成搜索链接`, 'success');
    });
    document.getElementById('btnCloseBatchDrawer').addEventListener('click', () => document.getElementById('batchLinksDrawer').classList.add('hidden'));
    document.getElementById('btnSearchInRepo').addEventListener('click', () => {
      document.getElementById('filterQ').value = document.getElementById('hubQuery').value.trim();
      document.getElementById('filterDegree').value = document.getElementById('hubDegree').value || 'all';
      switchView('jobs');
    });
    document.getElementById('btnSelectTopPlatforms').addEventListener('click', () => { state.selectedPlatforms = new Set(['ncss-24365', 'nowcoder', 'shixiseng', 'iguopin']); renderPlatforms(); });
    document.getElementById('btnClearSelectedPlatforms').addEventListener('click', () => { state.selectedPlatforms.clear(); renderPlatforms(); });

    ['filterQ', 'filterIndustry', 'filterDegree', 'filterRecruitType', 'filterSourceType', 'filterSort', 'filterUrgent', 'filterStarred'].forEach((id) => {
      const el = document.getElementById(id);
      el.addEventListener(id === 'filterQ' ? 'input' : 'change', renderJobsTable);
    });

    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.dataset.close)));
    document.getElementById('btnOpenAddJob').addEventListener('click', () => openJobModal(null));
    document.getElementById('btnParseUrl').addEventListener('click', () => {
      const u = document.getElementById('parseUrlInput').value.trim();
      if (!u) return toast('请先粘贴链接', 'error');
      document.getElementById('jobApplyUrl').value = u;
      document.getElementById('parseUrlStatus').textContent = '已填入网申链接（纯前端云端版受浏览器跨域限制，请手动补充企业与岗位名）。';
    });

    document.getElementById('jobForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const idVal = document.getElementById('jobId').value;
      const obj = {
        company: document.getElementById('jobCompany').value.trim(),
        title: document.getElementById('jobTitle').value.trim(),
        industry: document.getElementById('jobIndustry').value,
        degree: document.getElementById('jobDegree').value,
        recruit_type: document.getElementById('jobRecruitType').value,
        cities: document.getElementById('jobCities').value.trim() || '全国',
        salary: document.getElementById('jobSalary').value.trim() || '面议',
        deadline: document.getElementById('jobDeadline').value,
        apply_url: document.getElementById('jobApplyUrl').value.trim() || 'https://www.ncss.cn/',
        status: document.getElementById('jobStatus').value,
        tags: document.getElementById('jobTags').value.trim(),
        summary: document.getElementById('jobSummary').value.trim(),
        notes: document.getElementById('jobNotes').value.trim(),
        updated_at: new Date().toISOString(),
      };
      if (idVal) {
        const idx = state.jobs.findIndex((x) => x.id === Number(idVal));
        if (idx >= 0) state.jobs[idx] = { ...state.jobs[idx], ...obj };
      } else {
        const nextId = state.jobs.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        state.jobs.unshift({ id: nextId, source_name: '手动录入', source_type: 'manual', is_starred: 0, created_at: new Date().toISOString(), ...obj });
      }
      persistJobs();
      closeModal('jobModal');
      renderAll();
      toast('企业信息已保存', 'success');
    });

    document.getElementById('btnOpenImport').addEventListener('click', () => openModal('importModal'));
    document.getElementById('importFileInput').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (f) document.getElementById('importTextarea').value = await f.text();
    });
    document.getElementById('btnConfirmImport').addEventListener('click', () => {
      const items = parseTabular(document.getElementById('importTextarea').value);
      if (!items.length) return toast('未解析到有效企业数据', 'error');
      const added = mergeCloudJobs(items, null);
      closeModal('importModal');
      renderAll();
      toast(`批量导入成功：新增 ${added} 条记录`, 'success');
    });

    document.getElementById('btnOpenAddPlatform').addEventListener('click', () => openModal('platformModal'));
    document.getElementById('platformForm').addEventListener('submit', (e) => {
      e.preventDefault();
      state.platforms.push({
        slug: `custom-${Date.now()}`,
        name: document.getElementById('platName').value.trim(),
        short_name: document.getElementById('platName').value.trim().slice(0, 4),
        category: document.getElementById('platCategory').value,
        description: document.getElementById('platDesc').value.trim() || '自定义高校就业网/校招渠道',
        home_url: document.getElementById('platHomeUrl').value.trim(),
        search_url_template: document.getElementById('platSearchTpl').value.trim() || document.getElementById('platHomeUrl').value.trim(),
        target_degrees: document.getElementById('platDegrees').value.trim() || '本科 / 硕士',
        highlights: '自定义渠道',
        badge_color: '#6366f1',
      });
      writeLS(LS.platforms, state.platforms);
      closeModal('platformModal');
      renderAll();
      toast('已添加至招聘导航', 'success');
    });

    document.getElementById('btnSaveNotifySettings').addEventListener('click', () => {
      state.settings.urgentDays = Number(document.getElementById('setUrgentDays').value) || 3;
      state.settings.warnDays = Number(document.getElementById('setWarnDays').value) || 7;
      writeLS(LS.settings, state.settings);
      renderAll();
      toast('预警天数已保存', 'success');
    });

    document.getElementById('btnTestBrowserNotify').addEventListener('click', async () => {
      if (!('Notification' in window)) return toast('当前浏览器不支持桌面通知', 'error');
      const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (p !== 'granted') return toast('请允许浏览器通知权限', 'error');
      new Notification('本硕校招雷达 · 截止提醒', { body: `当前共有 ${getDeadlineBuckets().urgent.length} 家企业即将截止！` });
    });

    document.getElementById('btnMarkAllRead').addEventListener('click', () => toast('已查看全部提醒'));
  }

  bind();
  renderAll();
  syncFromCloud(false);
})();
