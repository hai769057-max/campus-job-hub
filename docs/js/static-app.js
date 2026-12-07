// Static Cloud Edition of CampusJobHub (阿盟本硕校招雷达)
// Includes: 14 Platforms Hub, Major Match Predictor, Exam/Interview/Blind Filters, Written Exam Syllabus, Kanban & Alerts.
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
    hub: ['主流招聘网站聚合搜索', '阿盟本硕校招雷达 · 14大主流渠道一站直达，统一追踪网申'],
    talent: ['🏫 全国211高校就业信息网 & 各地人才引进', '精选 26 所重点 211 高校一手就业网 + 14 省市硕博免笔试人才引进政策'],
    schedule: ['📅 笔面试日程表 & 撞期冲突预警', '汇总各省2027公考/选调/事业单位/银行春招时间，自动检测同日撞期与跨城连考冲突'],
    match: ['🎯 专业匹配度预测', '根据你的学历、专业方向与加分技能，智能测算每家企业的投递匹配分与备考重点'],
    salary: ['💰 本硕校招薪资行情与 Offer 对比', '对比各行业本硕参考年包、隐性福利与真实时薪性价比，帮你做出最优 Offer 决策'],
    resume: ['✍️ GitHub 开源简历技巧 Skill & 一键定制生成', '基于 Google XYZ / STAR 法则与高星开源校招简历指南，按银行/央国企/大厂定向生成一页纸简历'],
    jobs: ['招聘企业信息库', '支持按考核形式（笔试/仅面试）、面试形式（结构化/无领导）、盲面类型多维精准筛选'],
    kanban: ['个人投递进度看板', '拖拽或一键切换状态，全程跟进网申、笔试、面试与 Offer'],
    collector: ['云端自动采集与数据源', '由 GitHub Actions 每 6 小时自动拉取公开校招源并同步至此公网网页'],
    alerts: ['网申截止预警中心', '及时把握网申截止倒计时，支持浏览器桌面提醒与本地规则配置'],
  };

  // Related major adjacency matrix for cross-major scoring
  const ADJACENT_MAJORS = {
    '农林经管/农业管理': ['经济/金融/财会', '管理/公管/人文', '环境/资源/地理'],
    '经济/金融/财会': ['农林经管/农业管理', '数学/统计/数据', '管理/公管/人文'],
    '管理/公管/人文': ['农林经管/农业管理', '经济/金融/财会'],
    '计算机/AI/软件': ['电子/通信/自动化', '数学/统计/数据'],
    '电子/通信/自动化': ['计算机/AI/软件', '机械/材料/新能源'],
    '机械/材料/新能源': ['电子/通信/自动化', '环境/资源/地理'],
    '数学/统计/数据': ['计算机/AI/软件', '经济/金融/财会'],
    '环境/资源/地理': ['农林经管/农业管理', '机械/材料/新能源', '生物/医药/食品'],
    '生物/医药/食品': ['农林经管/农业管理', '环境/资源/地理'],
  };

  const LS = {
    jobs: 'campus_hub_static_jobs_v6',
    platforms: 'campus_hub_static_platforms_v1',
    settings: 'campus_hub_static_settings_v1',
    profile: 'campus_hub_static_profile_v1',
    resumeDraft: 'campus_hub_static_resume_v1',
    mySchedule: 'campus_hub_static_schedule_v1',
    cloudMeta: 'campus_hub_static_cloud_meta_v6',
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

  function intensityBadge(level) {
    const l = level || '较规律偶加班';
    if (l === '轻松双休') return `<span class="tag tag-green">🟢 轻松双休</span>`;
    if (l === '较规律偶加班') return `<span class="tag tag-indigo">🔵 较规律偶加班</span>`;
    if (l === '节奏较快') return `<span class="tag tag-amber">🟠 节奏较快</span>`;
    return `<span class="tag tag-red">🔴 高强度冲刺</span>`;
  }

  function openStatusBadge(j) {
    const st = j.open_status || '分批补录·以官网为准';
    let pill = '';
    if (st.includes('实时开放')) {
      pill = `<span class="tag tag-green">🟢 ${esc(st)}</span>`;
    } else if (st.includes('已截止')) {
      pill = `<span class="tag tag-red">⚪ ${esc(st)}</span>`;
    } else {
      pill = `<span class="tag tag-amber">🟡 ${esc(st)}</span>`;
    }
    const dlHtml = j.deadline ? `<div style="margin-top:4px;">${deadlineBadge(j.deadline)}</div>` : '';
    const hintHtml = j.next_batch_hint ? `<div class="muted small" style="margin-top:4px;max-width:190px;line-height:1.4;">${esc(j.next_batch_hint)}</div>` : '';
    return `${pill}${dlHtml}${hintHtml}`;
  }
  function deadlineBadge(dl) {
    if (!dl) return `<span class="deadline-badge dl-normal">以官网实时批次为准</span>`;
    const left = daysLeft(dl);
    if (left === null) return `<span class="deadline-badge dl-normal">${esc(dl)}</span>`;
    if (left < 0) return `<span class="deadline-badge dl-expired">秋招已截止 (${dl})</span>`;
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
    profile: readLS(LS.profile, {
      degree: '硕士',
      majorGroup: '农林经管/农业管理',
      majorDetail: '农业管理（资源与环境经济）/ 农林经济管理',
      skills: '中共党员, 班长, SSCI论文, MATLAB, 数据分析, 报告撰写, 211/双一流',
    }),
    cloudMeta: readLS(LS.cloudMeta, { updated_at: SEED.GENERATED_AT, sources: SEED.SOURCES || [] }),
  };

  function persistJobs() {
    writeLS(LS.jobs, state.jobs);
  }

  // Major Match Scoring Engine (0-100%)
  function evaluateMajorMatch(job) {
    const prof = state.profile;
    const prefMajors = Array.isArray(job.preferred_majors) ? job.preferred_majors : ['不限专业'];
    const textAll = `${job.company} ${job.title} ${job.tags} ${job.summary} ${job.written_exam_content}`.toLowerCase();
    const reasons = [];
    let score = 28;

    // 1. Degree fit (+20)
    const degStr = String(job.degree || '本科/硕士');
    if (degStr.includes(prof.degree)) {
      score += 20;
      reasons.push(`学历完全符合（${prof.degree}）`);
    } else if (prof.degree === '硕士' && degStr.includes('本科')) {
      score += 18;
      reasons.push('硕士学历覆盖本科岗具竞争力');
    } else {
      score += 6;
      reasons.push(`学历门槛为「${degStr}」，建议核对细则`);
    }

    // 2. Major group match (+40 direct, +24 adjacent, +26 unlimited)
    const adj = ADJACENT_MAJORS[prof.majorGroup] || [];
    if (prefMajors.includes(prof.majorGroup)) {
      score += 40;
      reasons.push(`核心专业「${prof.majorGroup}」直接对口`);
    } else if (prefMajors.includes('不限专业')) {
      score += 28;
      reasons.push('该岗位明确开放「不限专业」或管培/综合岗通道');
    } else if (prefMajors.some((m) => adj.includes(m))) {
      score += 22;
      reasons.push(`与目标专业（${prefMajors.slice(0, 2).join('/')}）相近，可发挥复合背景跨投`);
    } else {
      score += 4;
      reasons.push(`偏好专业为「${prefMajors.slice(0, 2).join('/')}」，专业跨度较大`);
    }

    // 3. Skill / keyword bonus (up to +12)
    const skillTokens = String(prof.skills || '')
      .concat(',', String(prof.majorDetail || ''))
      .split(/[,，、\/\s（）()]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length >= 2);
    const hitSkills = [];
    for (const tk of skillTokens) {
      if (textAll.includes(tk) && !hitSkills.includes(tk)) hitSkills.push(tk);
    }
    if (/党员/.test(prof.skills) && /国企|央企|银行|选调|研究所|电网|农科院/.test(textAll)) {
      if (!hitSkills.includes('党员优势')) hitSkills.push('党员优势');
    }
    if (/班长|干部/.test(prof.skills) && /管培|选调|宝洁|联合利华|银行/.test(textAll)) {
      if (!hitSkills.includes('学生干部/领导力')) hitSkills.push('学生干部/领导力');
    }
    const bonus = Math.min(12, hitSkills.length * 4);
    score += bonus;
    if (hitSkills.length) {
      reasons.push(`加分命中：${hitSkills.slice(0, 3).join('、')}`);
    }

    score = Math.max(15, Math.min(99, score));
    let level = '跨度较大';
    let cls = 'match-gap';
    if (score >= 80) { level = '高度匹配 · 优先冲刺'; cls = 'match-high'; }
    else if (score >= 65) { level = '较匹配 · 推荐投递'; cls = 'match-mid'; }
    else if (score >= 48) { level = '可跨专业尝试'; cls = 'match-low'; }

    return { score, level, cls, reasonText: reasons.join('；') };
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
      } else {
        // Backfill new exam/major fields onto existing local entries without overwriting user's status/notes
        const cur = byKey.get(k);
        if (!cur.exam_mode && item.exam_mode) cur.exam_mode = item.exam_mode;
        if (!cur.interview_format && item.interview_format) cur.interview_format = item.interview_format;
        if (!cur.blind_mode && item.blind_mode) cur.blind_mode = item.blind_mode;
        if (!cur.written_exam_content && item.written_exam_content) cur.written_exam_content = item.written_exam_content;
        if (!cur.preferred_majors && item.preferred_majors) cur.preferred_majors = item.preferred_majors;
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
    } catch {
      if (showToast) toast('当前已是最新云端快照或离线模式', 'info');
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
    if (v === 'talent') renderTalentView();
    if (v === 'schedule') renderScheduleView();
    if (v === 'match') renderMatchView();
    if (v === 'salary') renderSalaryView();
    if (v === 'resume') renderResumeStudio();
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
    const highMatchCount = state.jobs.filter((j) => evaluateMajorMatch(j).score >= 75).length;

    document.getElementById('kpiTotalJobs').textContent = total;
    document.getElementById('kpiNew7d').textContent = new7d;
    document.getElementById('kpiUrgent').textContent = dl.urgent.length;
    document.getElementById('kpiUpcoming').textContent = dl.upcoming.length;
    document.getElementById('kpiInProgress').textContent = inProg;
    document.getElementById('kpiOffers').textContent = offers;
    document.getElementById('kpiSources').textContent = (state.cloudMeta.sources || []).length || 3;
    document.getElementById('kpiLastSync').textContent = `云端更新：${formatDT(state.cloudMeta.updated_at)}`;

    document.getElementById('badgePlatforms').textContent = state.platforms.length;
    document.getElementById('badgeHighMatch').textContent = highMatchCount;
    const schedCheck = detectScheduleConflicts(mySchedule);
    const sb = document.getElementById('badgeScheduleConflicts');
    if (sb) {
      sb.textContent = schedCheck.conflicts.length ? `撞${schedCheck.conflicts.length}` : mySchedule.length;
      sb.classList.toggle('has-alerts', schedCheck.conflicts.some((c) => c.level === 'danger'));
    }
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

  function renderMatchView() {
    document.getElementById('profDegree').value = state.profile.degree;
    document.getElementById('profMajorGroup').value = state.profile.majorGroup;
    document.getElementById('profMajorDetail').value = state.profile.majorDetail;
    document.getElementById('profSkills').value = state.profile.skills;

    const scored = state.jobs
      .map((j) => ({ job: j, match: evaluateMajorMatch(j) }))
      .sort((a, b) => b.match.score - a.match.score);

    const high = scored.filter((x) => x.match.score >= 80).length;
    const mid = scored.filter((x) => x.match.score >= 65 && x.match.score < 80).length;
    const cross = scored.filter((x) => x.match.score >= 48 && x.match.score < 65).length;
    const interviewOnly = scored.filter((x) => x.match.score >= 65 && x.job.exam_mode === '仅面试').length;

    document.getElementById('matchStatsGrid').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">🔥 高度匹配（≥80%）</div><div class="kpi-value" style="color:#047857;">${high}</div><div class="kpi-foot">核心专业直接对口，建议优先投递</div></div>
      <div class="kpi-card"><div class="kpi-label">✅ 较匹配（65–79%）</div><div class="kpi-value" style="color:#4338ca;">${mid}</div><div class="kpi-foot">不限专业或相近经管/复合岗</div></div>
      <div class="kpi-card"><div class="kpi-label">🧭 可跨考尝试（48–64%）</div><div class="kpi-value" style="color:#b45309;">${cross}</div><div class="kpi-foot">看重实习、论文或综合能力</div></div>
      <div class="kpi-card"><div class="kpi-label">⚡ 高匹配且免笔试（仅面试）</div><div class="kpi-value">${interviewOnly}</div><div class="kpi-foot">匹配度≥65% 且无需刷题笔试</div></div>
    `;

    const grid = document.getElementById('matchResultGrid');
    grid.innerHTML = scored
      .map(({ job: j, match: m }) => `
        <article class="match-card ${m.score >= 80 ? 'is-high' : ''}">
          <div class="match-card-top">
            <div>
              <div style="font-weight:800;font-size:15px;">${esc(j.company)}</div>
              <div class="muted small" style="margin-top:2px;">${esc(j.title)}</div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;">
                <span class="match-badge ${m.cls}">${esc(m.level)}</span>
                <span class="tag ${String(j.open_status || '').includes('实时') ? 'tag-green' : String(j.open_status || '').includes('已截止') ? 'tag-red' : 'tag-amber'}">${esc(j.open_status || '以官网为准')}</span>
                <span class="tag">${esc(j.industry)}</span>
              </div>
              ${j.next_batch_hint ? `<div class="muted small" style="margin-top:4px;">📅 ${esc(j.next_batch_hint)}</div>` : ''}
            </div>
            <div class="match-score-box">
              <div class="match-score-num" style="color:${m.score >= 80 ? '#047857' : m.score >= 65 ? '#4338ca' : '#b45309'};">${m.score}%</div>
              <div class="muted small">匹配预测</div>
            </div>
          </div>
          <div class="match-bar-track"><div class="match-bar-fill" style="width:${m.score}%"></div></div>
          <div class="match-reason"><strong>匹配依据：</strong>${esc(m.reasonText)}</div>
          <div>
            <div class="exam-pills">
              <span class="tag tag-indigo">${esc(j.exam_mode || '笔试+面试')}</span>
              <span class="tag tag-amber">面试：${esc(j.interview_format || '半结构化')}</span>
              <span class="tag ${j.blind_mode === '双盲' ? 'tag-red' : j.blind_mode === '单盲' ? 'tag-green' : ''}">${esc(j.blind_mode || '非盲面')}</span>
            </div>
            <div class="muted small"><strong>📝 笔试主要考：</strong>${esc(j.written_exam_content || '详见官网通知')}</div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding-top:6px;border-top:1px solid var(--border);">
            <span class="muted small">${esc(j.cities)} · ${esc(j.salary || '面议')}</span>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm btn-outline" data-mstar="${j.id}">${j.is_starred ? '★ 已收藏' : '☆ 收藏'}</button>
              <a class="btn btn-sm btn-primary" href="${esc(j.apply_url)}" target="_blank" rel="noopener">立即网申 ↗</a>
            </div>
          </div>
        </article>
      `)
      .join('');

    grid.querySelectorAll('[data-mstar]').forEach((b) => {
      b.addEventListener('click', () => {
        const j = state.jobs.find((x) => x.id === Number(b.dataset.mstar));
        if (!j) return;
        j.is_starred = j.is_starred ? 0 : 1;
        persistJobs();
        renderMatchView();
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
    const companyType = document.getElementById('filterCompanyType').value;
    const workIntensity = document.getElementById('filterWorkIntensity').value;
    const examMode = document.getElementById('filterExamMode').value;
    const interviewFormat = document.getElementById('filterInterviewFormat').value;
    const blindMode = document.getElementById('filterBlindMode').value;
    const openStatus = document.getElementById('filterOpenStatus').value;
    const hideClosed = document.getElementById('filterHideClosed').checked;
    const urgent = document.getElementById('filterUrgent').checked;
    const starred = document.getElementById('filterStarred').checked;
    const highMatchOnly = document.getElementById('filterHighMatchOnly').checked;

    let list = state.jobs
      .map((j) => ({ ...j, _match: evaluateMajorMatch(j) }))
      .filter((j) => {
        if (q && !`${j.company} ${j.title} ${j.cities} ${j.tags} ${j.summary} ${j.notes} ${j.written_exam_content} ${j.next_batch_hint} ${j.work_intensity_note}`.toLowerCase().includes(q)) return false;
        if (ind !== 'all' && j.industry !== ind) return false;
        if (deg !== 'all' && !String(j.degree || '').includes(deg)) return false;
        if (rtype !== 'all' && j.recruit_type !== rtype) return false;
        if (stype !== 'all' && j.source_type !== stype) return false;
        if (companyType !== 'all' && (j.company_type || '') !== companyType) return false;
        if (workIntensity !== 'all' && (j.work_intensity || '') !== workIntensity) return false;
        if (openStatus !== 'all' && (j.open_status || '分批补录·以官网为准') !== openStatus) return false;
        if (hideClosed && String(j.open_status || '').includes('已截止')) return false;
        if (examMode !== 'all' && (j.exam_mode || '笔试+面试') !== examMode) return false;
        if (interviewFormat !== 'all' && (j.interview_format || '半结构化') !== interviewFormat) return false;
        if (blindMode !== 'all' && (j.blind_mode || '非盲面') !== blindMode) return false;
        if (starred && !j.is_starred) return false;
        if (highMatchOnly && j._match.score < 75) return false;
        if (urgent) {
          const left = daysLeft(j.deadline);
          if (left === null || left < 0 || left > 7) return false;
        }
        return true;
      });

    if (sort === 'match') {
      list.sort((a, b) => b._match.score - a._match.score);
    } else if (sort === 'deadline') {
      list.sort((a, b) => (a.deadline || '9999-99-99').localeCompare(b.deadline || '9999-99-99'));
    } else if (sort === 'created') {
      list.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    } else {
      list.sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
    }

    document.getElementById('jobsResultCount').textContent = `共 ${list.length} 条记录`;
    const tbody = document.getElementById('jobsTableBody');
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:34px;color:var(--text-muted);">暂无符合当前考核/专业筛选条件的企业记录</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((j) => {
        const m = j._match;
        const tags = String(j.tags || '').split(/[,，]/).map((t) => t.trim()).filter(Boolean).slice(0, 3);
        return `
          <tr>
            <td><button class="star-btn ${j.is_starred ? 'starred' : ''}" data-star="${j.id}">${j.is_starred ? '★' : '☆'}</button></td>
            <td>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="job-company">${esc(j.company)}</span>
                <span class="match-badge ${m.cls}">🎯 匹配 ${m.score}%</span>
              </div>
              <div class="job-title">${esc(j.title)}</div>
              <div class="job-tags">
                <span class="tag tag-indigo">${esc(j.recruit_type)}</span>
                ${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}
              </div>
              ${j.notes ? `<div class="job-note-preview">📝 ${esc(j.notes.slice(0, 50))}</div>` : ''}
            </td>
            <td>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                <span class="tag">${esc(j.company_type || j.industry)}</span>
                ${intensityBadge(j.work_intensity)}
              </div>
              <div class="muted small" style="margin-top:4px;max-width:190px;line-height:1.38;">${esc(j.work_intensity_note || '')}</div>
              <div class="muted small" style="margin-top:3px;">${esc(j.degree)} · ${esc(j.cities)}</div>
            </td>
            <td>
              <div class="exam-pills">
                <span class="tag tag-indigo">${esc(j.exam_mode || '笔试+面试')}</span>
                <span class="tag tag-amber">${esc(j.interview_format || '半结构化')}</span>
                <span class="tag ${j.blind_mode === '双盲' ? 'tag-red' : j.blind_mode === '单盲' ? 'tag-green' : ''}">${esc(j.blind_mode || '非盲面')}</span>
              </div>
              <div class="exam-detail-text"><strong>笔试：</strong>${esc(j.written_exam_content || '详见官方公告')}</div>
            </td>
            <td>${openStatusBadge(j)}</td>
            <td>
              <select class="status-select status-${esc(j.status)}" data-st="${j.id}">
                ${STATUS_META.map((s) => `<option value="${s.key}" ${j.status === s.key ? 'selected' : ''}>${s.label}</option>`).join('')}
              </select>
            </td>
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
        ${groups[col.key].map((j) => {
          const m = evaluateMajorMatch(j);
          return `
            <div class="kanban-card" draggable="true" data-jid="${j.id}">
              <div class="kanban-card-title">${j.is_starred ? '★ ' : ''}${esc(j.company)}</div>
              <div class="kanban-card-role">${esc(j.title)}</div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                <span class="match-badge ${m.cls}">匹配 ${m.score}%</span>
                <span class="tag">${esc(j.exam_mode || '笔试+面试')}</span>
              </div>
              <div>${deadlineBadge(j.deadline)}</div>
              ${j.notes ? `<div class="kanban-card-note">${esc(j.notes)}</div>` : ''}
              <div class="kanban-card-foot">
                <span class="muted small">${esc(j.interview_format || '')}</span>
                <div>
                  <a class="btn btn-sm btn-ghost" href="${esc(j.apply_url)}" target="_blank" rel="noopener">网申↗</a>
                  <button class="btn btn-sm btn-ghost" data-ke="${j.id}">编辑</button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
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
            <div class="muted small">${esc(j.industry)} · ${esc(j.exam_mode || '')} · 状态：${esc(STATUS_LABELS[j.status] || j.status)}</div>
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
          <div class="alert-row-msg">岗位「${esc(j.title)}」，考核：${esc(j.exam_mode || '')} / ${esc(j.interview_format || '')}，当前状态：${esc(STATUS_LABELS[j.status] || j.status)}</div>
        </div>
      `).join('')
      : `<div class="muted">暂无紧急预警动态。</div>`;
  }

  function exportCsv() {
    const headers = ['企业名称', '岗位名称', '专业匹配度', '行业分类', '学历要求', '考核形式', '面试形式', '盲面类型', '笔试主要考什么', '工作城市', '薪资参考', '网申截止日期', '投递状态', '网申链接', '个人备注'];
    const escCsv = (v) => {
      const s = String(v ?? '');
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = [headers.map(escCsv).join(',')];
    for (const r of state.jobs) {
      const m = evaluateMajorMatch(r);
      rows.push([r.company, r.title, `${m.score}%`, r.industry, r.degree, r.exam_mode, r.interview_format, r.blind_mode, r.written_exam_content, r.cities, r.salary, r.deadline, STATUS_LABELS[r.status] || r.status, r.apply_url, r.notes].map(escCsv).join(','));
    }
    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `阿盟本硕校招雷达-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('已导出 Excel 兼容 CSV 表格（含专业匹配分与笔面试考核信息）', 'success');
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
    document.getElementById('jobExamMode').value = job?.exam_mode || '笔试+面试';
    document.getElementById('jobInterviewFormat').value = job?.interview_format || '结构化';
    document.getElementById('jobBlindMode').value = job?.blind_mode || '非盲面';
    document.getElementById('jobWrittenExam').value = job?.written_exam_content || '';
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
        preferred_majors: ['不限专业'],
        exam_mode: '笔试+面试',
        interview_format: '半结构化',
        blind_mode: '非盲面',
        written_exam_content: '行测综合或专业笔试',
      };
    }).filter(Boolean);
  }

  function renderAll() {
    renderOverview();
    renderPlatforms();
    if (state.view === 'match') renderMatchView();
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

    document.getElementById('btnSaveProfileMatch').addEventListener('click', () => {
      state.profile = {
        degree: document.getElementById('profDegree').value,
        majorGroup: document.getElementById('profMajorGroup').value,
        majorDetail: document.getElementById('profMajorDetail').value.trim(),
        skills: document.getElementById('profSkills').value.trim(),
      };
      writeLS(LS.profile, state.profile);
      renderAll();
      toast('专业画像已保存，已重新预测全库企业匹配度！', 'success');
    });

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

    ['filterQ', 'filterIndustry', 'filterDegree', 'filterRecruitType', 'filterSourceType', 'filterSort', 'filterCompanyType', 'filterWorkIntensity', 'filterOpenStatus', 'filterHideClosed', 'filterExamMode', 'filterInterviewFormat', 'filterBlindMode', 'filterUrgent', 'filterStarred', 'filterHighMatchOnly'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(id === 'filterQ' ? 'input' : 'change', renderJobsTable);
    });

    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.dataset.close)));
    document.getElementById('btnOpenAddJob').addEventListener('click', () => openJobModal(null));
    document.getElementById('btnParseUrl').addEventListener('click', () => {
      const u = document.getElementById('parseUrlInput').value.trim();
      if (!u) return toast('请先粘贴链接', 'error');
      document.getElementById('jobApplyUrl').value = u;
      document.getElementById('parseUrlStatus').textContent = '已填入网申链接，请核对下方企业与考核信息后保存。';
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
        exam_mode: document.getElementById('jobExamMode').value,
        interview_format: document.getElementById('jobInterviewFormat').value,
        blind_mode: document.getElementById('jobBlindMode').value,
        written_exam_content: document.getElementById('jobWrittenExam').value.trim() || '详见官方公告',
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
        state.jobs.unshift({ id: nextId, source_name: '手动录入', source_type: 'manual', preferred_majors: [state.profile.majorGroup], is_starred: 0, created_at: new Date().toISOString(), ...obj });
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
      new Notification('阿盟本硕校招雷达 · 截止提醒', { body: `当前共有 ${getDeadlineBuckets().urgent.length} 家企业即将截止！` });
    });

    document.getElementById('btnMarkAllRead').addEventListener('click', () => toast('已查看全部提醒'));

    // Resume Skill & One-Click Generator wiring
    document.getElementById('btnFillDemoResume').addEventListener('click', () => {
      document.getElementById('resName').value = '张明（示例）';
      document.getElementById('resTarget').value = '银行管培生 / 农业政策与数据分析';
      document.getElementById('resPolitics').value = '中共党员 · 2027届硕士';
      document.getElementById('resPhone').value = '138-0000-0000';
      document.getElementById('resEmail').value = 'example@qq.com';
      document.getElementById('resEdu').value =
        '西南大学（双一流·211）| 农业管理·硕士（资源与环境经济）| 2024.09-2027.06 | GPA 3.79（加权87.93），核心课程：现代管理学、农业政策学、社会调查与研究方法\n' +
        '吉林农业大学 | 农林经济管理·本科 | 2019.09-2023.06 | 相关课程：基础会计学、财务管理学、统计学、金融市场学';
      document.getElementById('resIntern').value =
        '某国土信息技术公司 · 财务处实习（2025.11-2026.06）：参与农业资源信息整理与乡村土地基础数据统计，协助涉农项目资料汇总与归档，学习农业国土信息化业务流程。\n' +
        '某教育咨询公司 · 高三管理老师实习（2024.03-2024.07）：负责高三学生日常学习监督，与管理层沟通并及时反馈学习情况。';
      document.getElementById('resProject').value =
        'Sustainable Development（SSCI）共同第一作者（2026.03）：参与论文正文写作，运用 MATLAB 开展全球玉米虚拟水流动时空演变数据分析。\n' +
        '省级农科院农业执法评估报告撰写（2025-2026）：参加一线农业调研与评估实践，完成资料分析与评估报告撰写。';
      document.getElementById('resCampus').value =
        '经济管理学院研究生班长（2024.09-2025.09）：负责班级通知、活动组织及师生沟通，服务学院论文答辩与复试招生。\n' +
        '荣誉奖项：连续三年获研究生二等学业奖学金（2024-2026）、优秀研究生干部（2025）、优秀共青团员（2025校级/2026院级）、学术科技创新先进个人。';
      document.getElementById('resSkills').value = 'MATLAB数据分析、Word/Excel办公、公文与评估报告撰写、CET-4、普通话二乙、C1驾照';
      saveAndRenderResume();
      toast('已载入示例模板，请替换为你自己的真实信息后点击生成', 'success');
    });
    document.getElementById('btnGenResume').addEventListener('click', () => {
      saveAndRenderResume();
      toast('已按开源 XYZ/STAR 法则完成优化生成与体检！', 'success');
    });

    // Salary view wiring
    document.getElementById('btnCalcOffers').addEventListener('click', calcAndRenderOfferCompare);
    document.getElementById('btnPresetOfferCompare').addEventListener('click', () => {
      document.getElementById('oaName').value = '农发行/六大行省分行（示例）';
      document.getElementById('oaMonthly').value = 13500;
      document.getElementById('oaMonths').value = 15;
      document.getElementById('oaFund').value = 12;
      document.getElementById('oaBonus').value = 26000;
      document.getElementById('oaHours').value = 42;
      document.getElementById('obName').value = '互联网大厂/科技民企（示例）';
      document.getElementById('obMonthly').value = 23000;
      document.getElementById('obMonths').value = 15;
      document.getElementById('obFund').value = 7;
      document.getElementById('obBonus').value = 12000;
      document.getElementById('obHours').value = 58;
      calcAndRenderOfferCompare();
      toast('已载入经典对比并重新测算', 'success');
    });
    ['salFilterIndustry', 'salSort'].forEach((id) => {
      document.getElementById(id).addEventListener('change', renderSalaryTable);
    });

    // Talent & 211 University Portals wiring
    document.getElementById('talentSearchInput').addEventListener('input', renderTalentPrograms);
    document.getElementById('talentRegionFilter').addEventListener('change', renderTalentPrograms);
    document.getElementById('talentStatusFilter').addEventListener('change', renderTalentPrograms);
    document.getElementById('chkNoExamOnly').addEventListener('change', renderTalentPrograms);
    document.getElementById('chkHideClosedTalent').addEventListener('change', renderTalentPrograms);
    document.querySelectorAll('#uniCategoryTabs .pill').forEach((p) => {
      p.addEventListener('click', () => {
        document.querySelectorAll('#uniCategoryTabs .pill').forEach((x) => x.classList.remove('active'));
        p.classList.add('active');
        activeUniCat = p.dataset.ucat;
        renderUniPortals();
      });
    });

    // Schedule & Conflict Detector wiring
    document.getElementById('customScheduleForm').addEventListener('submit', (e) => {
      e.preventDefault();
      addScheduleEvent({
        id: `custom-${Date.now()}`,
        title: document.getElementById('schTitle').value.trim(),
        date: document.getElementById('schDate').value,
        stage: document.getElementById('schStage').value,
        time: document.getElementById('schTime').value.trim() || '待定',
        city: document.getElementById('schCity').value.trim() || '待定',
        note: document.getElementById('schNote').value.trim(),
        isEstimate: false,
      });
      document.getElementById('customScheduleForm').reset();
      toast('已加入我的笔面试排期并完成撞期检测！', 'success');
    });
    document.getElementById('btnExportIcs').addEventListener('click', exportScheduleIcs);
    document.getElementById('btnClearMySchedule').addEventListener('click', () => {
      if (!confirm('确定清空我的笔面试排期表吗？')) return;
      mySchedule = [];
      writeLS(LS.mySchedule, mySchedule);
      renderScheduleView();
    });
    document.getElementById('examCalSearch').addEventListener('input', renderExamMasterTable);
    document.getElementById('examCalCat').addEventListener('change', renderExamMasterTable);
    document.getElementById('resTrack').addEventListener('change', saveAndRenderResume);
    document.getElementById('btnCopyResumeMd').addEventListener('click', async () => {
      const md = buildResumeMarkdown(readResumeForm());
      try { await navigator.clipboard.writeText(md); } catch {}
      toast('已复制 Markdown 格式简历，可直接粘贴使用', 'success');
    });
    document.getElementById('btnPrintResume').addEventListener('click', () => window.print());
  }

  // ===== 24 Key 211/985 University Career Portals & 14 Regional Talent Programs =====
  const TALENT_PROGRAMS = [
    {
      province: '福建省',
      region: '华东',
      name: '福建省2027届引进生 & 厦门/福州硕博生活补贴',
      openStatus: '正在开放/全年可领',
      timeWindow: '🔥 2027届引进生正在报名：2026-11-17 至 2026-12-16 18:00 截止；厦门硕士3万补贴全年随时申领',
      threshold: '引进生面向指定22所重点高校硕士/博士；厦门/福州现金补贴面向所有全日制硕士',
      exam: '引进生以综合素质评估 + 面试考核为主（免行测申论统考）',
      noExam: true,
      benefits: '党政引进生参照选调生定级培养；厦门新引进全日制硕士一次性补贴 3万元（入职参保即可申领）',
      url: 'https://rst.fujian.gov.cn/',
      note: '2027届引进生距截止仅剩数天（限指定高校名单）；不限高校的厦门/福州补贴全年可领。',
    },
    {
      province: '河南省',
      region: '华中',
      name: '中国·河南招才引智 & 各地市高层次人才引进 / 郑州生活补贴',
      openStatus: '正在开放/全年可领',
      timeWindow: '主会场在每年10月已办；各地市（洛阳/南阳/信阳等）12月–次年5月持续分批发布，郑州生活补贴全年随时申领',
      threshold: '硕士/博士（双一流/211优先，部分地市放宽至统招硕士）',
      exam: '多数地市免笔试 · 直接考核面试（部分需综合测试）',
      noExam: true,
      benefits: '事业编/国企编；郑州“郑聚英才”硕士生活补贴1000元/月（领36个月）+ 首次购房补贴5万元',
      url: 'https://www.zghnrc.gov.cn/',
      note: '河南户籍/毕业生回豫极高性价比渠道，请每周刷一次“河南招才引智”及目标地市人社局公告。',
    },
    {
      province: '浙江省',
      region: '华东',
      name: '浙江各地“青年人才生活补贴” & 县市紧缺专业选聘生',
      openStatus: '正在开放/全年可领',
      timeWindow: '杭州/宁波/嘉兴/绍兴硕博生活与租房补贴【全年常态化随时申领】；县市事业编选聘春批预计 2027年2–4月',
      threshold: '全日制硕士/博士（入职参保即可领补贴，不限户籍）',
      exam: '企业就业免考直接领补贴；县市紧缺选聘多为直接面试考核',
      noExam: true,
      benefits: '杭州硕士一次性生活补贴3万+租房补贴1万/年（连领3年）；宁波/嘉兴/绍兴综合补贴可达 4w–12w',
      url: 'https://rlsbt.zj.gov.cn/',
      note: '去浙江银行/国企/民企就业后，打开“浙里办”即可直接线上申领数万元现金补贴。',
    },
    {
      province: '安徽省',
      region: '华东',
      name: '安徽“招才引智高校行” & 合肥/芜湖“紫云英”硕博人才计划',
      openStatus: '正在开放/全年可领',
      timeWindow: '合肥/芜湖硕博租房补贴【全年常态化申领】；各地市党政储备与事业编春批预计 2027年2–5月分批发布',
      threshold: '全日制硕士/博士（211及以上在事业编/国企引进中具优势）',
      exam: '党政储备/事业编引进多采用考核面试；企业就业享普惠补贴',
      noExam: true,
      benefits: '合肥硕士租房补贴 2万元/年（连领3年）；芜湖/滁州/阜阳等地市提供事业编及数万元购房补贴',
      url: 'https://hrss.ah.gov.cn/',
      note: '合肥生活成本适中且政府租房补贴兑现快，春季高校行 2–4 月密集进校。',
    },
    {
      province: '重庆市',
      region: '西南',
      name: '重庆各区县事业单位高层次人才考核招聘（含国际人才交流大会）',
      openStatus: '分批滚动/等2027春批',
      timeWindow: '2027届定向选调(10月)与人才大会秋批(11-11)已截止；各区县 2026年12月–2027年4月分批发布上半年考核招聘',
      threshold: '211/双一流硕士及以上（重庆本地高校毕业生极其熟悉）',
      exam: '考核招聘为主（免统考笔试，直接结构化/专业面试）',
      noExam: true,
      benefits: '正式事业编制；按区县及人才层次提供安家资助、人才公寓及科研启动支持',
      url: 'https://rlsbj.cq.gov.cn/',
      note: '11月大会主批虽已结束，但 12月及明年 2–4 月重庆各区县还会陆续单独发布考核招聘公告。',
    },
    {
      province: '山东省',
      region: '华东',
      name: '山东“青年优秀人才引进计划”（济南“泉优计划”/青岛/烟台等）',
      openStatus: '分批滚动/等2027春批',
      timeWindow: '无全国统一截止日，各地市分批发布；春季主力高峰集中在 2027年3月上旬–5月（如济南泉优常在3月初）',
      threshold: '双一流高校硕士、博士（部分地市不限专业或含农经管理）',
      exam: '多地采用“面谈初选 + 结构化面试”（免统考笔试，超比例才加初试）',
      noExam: true,
      benefits: '正式事业编；青岛/济南/烟台另享硕士每月 1000–1500元 生活补贴（连领3年）+ 购房补贴',
      url: 'http://hrss.shandong.gov.cn/',
      note: '明年 3 月是山东各地市青优/优选计划井喷期，建议 2 月下旬开始高频刷新。',
    },
    {
      province: '四川省',
      region: '西南',
      name: '四川“蓉漂计划” & 各地市州（绵阳/宜宾/德阳/乐山等）硕博引进',
      openStatus: '分批滚动/等2027春批',
      timeWindow: '秋季高校专场（10–11月）已基本结束；春季市州硕博引进预计 2027年2月底–5月集中发布',
      threshold: '双一流/211硕士、博士（含急需紧缺农业/经管/理工类）',
      exam: '多数市州免笔试 · 直接考核面谈/结构化面试',
      noExam: true,
      benefits: '市县直属事业编或重点国企编；部分地市提供 5w–15w 安家补贴 + 人才公寓',
      url: 'https://www.scpta.com.cn/',
      note: '宜宾、绵阳、南充、泸州、德阳春季会再次组团进校考核招聘。',
    },
    {
      province: '湖北省',
      region: '华中',
      name: '湖北“荆楚优才” & 武汉/宜昌/襄阳/荆州硕博人才引进',
      openStatus: '分批滚动/等2027春批',
      timeWindow: '秋季批（10–11月）收尾；春季地市硕博引进预计 2027年2月–5月陆续发布，武汉落户全年可办',
      threshold: '双一流/211硕士及以上（部分地市面向所有全日制硕士）',
      exam: '多数地市事业编人才引进免笔试直接结构化面试',
      noExam: true,
      benefits: '全额事业编；宜昌/襄阳等地市提供硕博生活补贴及人才周转房',
      url: 'https://rst.hubei.gov.cn/',
      note: '宜昌、襄阳、十堰等副中心城市春季引才岗位较多，免行测申论笔试。',
    },
    {
      province: '广东省',
      region: '华南',
      name: '广东“百万英才汇南粤” / 广深佛莞青年人才引进与基层优才',
      openStatus: '分批滚动/等2027春批',
      timeWindow: '2027省考已于12-06笔试；各地市事业单位统考及春招人才引进集中在 2027年2月–5月，补贴全年可领',
      threshold: '全日制本硕博（粤东西北及珠三角部分区县面向双一流硕士）',
      exam: '事业单位统考（笔试+面试）与高层次人才免笔试考核并行',
      noExam: false,
      benefits: '深圳/广州南沙/珠海/佛山/东莞均有硕博生活及租房补贴（2w–6w+），“百千万工程”涉农岗需求大',
      url: 'https://hrss.gd.gov.cn/',
      note: '明年 3–4 月是广东全省事业单位统考与春招双选高峰期。',
    },
    {
      province: '广西壮族自治区',
      region: '华南',
      name: '广西急需紧缺高层次人才引进 & 南宁/柳州/桂林硕博优才',
      openStatus: '分批滚动/等2027春批',
      timeWindow: '2026年12月–2027年5月各市及自治区直属单位分批发布公告，春季（3–5月）岗位最集中',
      threshold: '双一流/211硕士、博士（涉农/经管/规划/理工均常有需求）',
      exam: '直接考核面试为主（免公共科目笔试）',
      noExam: true,
      benefits: '事业编/国企编；南宁/柳州/桂林等地市提供生活补助、安家费与人才住房保障',
      url: 'http://rst.gxzf.gov.cn/',
      note: '广西对农业经济、糖业/林果产业规划、生态环保与东盟经贸类硕士需求稳定。',
    },
    {
      province: '吉林省',
      region: '东北',
      name: '吉林“吉人回乡” & 长春市/省直事业单位硕博人才引进',
      openStatus: '分批滚动/等2027春批',
      timeWindow: '长春高校毕业生留长补贴全年可申领；省直/市州事业单位及高校院所春季引进预计 2027年3–5月',
      threshold: '全日制硕士/博士（在吉高校及省外双一流毕业生均欢迎）',
      exam: '部分高校/院所及地市人才引进免笔试直接面试考核',
      noExam: true,
      benefits: '长春市提供租房与生活补贴、安家补贴及购房优惠，省内涉农院所与国企对农林经管很友好',
      url: 'http://hrss.jl.gov.cn/',
      note: '关注吉林省人社厅及长春人社局春季招聘公告。',
    },
    {
      province: '陕西省',
      region: '华北西北',
      name: '陕西“秦创原”高层次人才引进 & 西安/杨凌农科城硕博专项',
      openStatus: '分批滚动/等2027春批',
      timeWindow: '全年分批发布，春季招聘及高校院所补录集中在 2027年2–5月',
      threshold: '硕士/博士（杨凌农业高新技术产业示范区高度青睐农林经管）',
      exam: '部分科研机构与区县高层次引进直接考核面试',
      noExam: true,
      benefits: '杨凌示范区（国家级农高区）与西安高新区提供硕博安家补贴与人才公寓',
      url: 'http://rst.shaanxi.gov.cn/',
      note: '杨凌作为中国唯一农业高新技术产业示范区，对农业管理/农经硕士非常对口。',
    },
    {
      province: '江苏省',
      region: '华东',
      name: '江苏“名校优生”选调 & 苏中苏北地市优才 / 苏州南京补贴',
      openStatus: '2027主批已截止',
      timeWindow: '⚪ 2027第一批名校优生选调已于 2026-11-02 截止；但盐城/南通/徐州等市属企事业优才春批预计 2027年2–4月，苏州/南京租房补贴全年可领',
      threshold: '双一流高校硕士/博士（部分市对 211 农林经管开放）',
      exam: '地市企事业优才多为简历初筛 + 直接面谈/结构化',
      noExam: true,
      benefits: '全额事业编或市属国企；苏南（苏州/南京/无锡）另享硕博租房补贴 800–1500元/月',
      url: 'https://jshrss.jiangsu.gov.cn/',
      note: '省级第一批名校优生选调已截止，明年春季可重点盯地市级国企与事业编“名校优生”补录。',
    },
    {
      province: '北京 / 上海',
      region: '华北西北',
      name: '北京2027优培计划（已截止） & 上海双一流硕士直接落户（2027年6月）',
      openStatus: '2027主批已截止',
      timeWindow: '⚪ 北京2027优培计划已于 2026-09-23 截止；🟢 上海2027届应届生直接落户受理窗口在 2027年6月–7月毕业季',
      threshold: '世界一流大学/上海高校及指定双一流学科硕士',
      exam: '北京优培笔试+面试（已结束）；上海落户看院校名单与合规就业合同',
      noExam: false,
      benefits: '落户核心红利！上海双一流建设学科硕士对照当年6月最新落户细则可享直接落户或大幅加分',
      url: 'https://rsj.sh.gov.cn/',
      note: '北京2027优培已过，如目标上海就业请在2027年6月紧盯上海人社局应届生落户政策。',
    },
  ];

  // Pure 26 Key 211 Universities Official Career Portals (focused exclusively on 211 universities)
  const UNI_PORTALS = [
    // 农林特色 211（6）
    { name: '西南大学就业信息网', city: '重庆', tier: '211·双一流', cat: '农林特色211', tags: '川渝宣讲会·选调生·农林经管/师范强', url: 'https://bkjy.swu.edu.cn/' },
    { name: '南京农业大学就业信息网', city: '南京', tier: '211·双一流', cat: '农林特色211', tags: '长三角涉农/金融/快消/江苏名校优生极多', url: 'https://njau.91job.org.cn/' },
    { name: '华中农业大学就业信息网', city: '武汉', tier: '211·双一流', cat: '农林特色211', tags: '华中农牧龙头·农科院所·选调生丰富', url: 'https://hzau.91wllm.com/' },
    { name: '四川农业大学就业信息网', city: '成都/雅安', tier: '211·双一流', cat: '农林特色211', tags: '成渝涉农央国企·四川市州人才引进直通', url: 'https://job.sicau.edu.cn/' },
    { name: '东北农业大学就业信息网', city: '哈尔滨', tier: '211·双一流', cat: '农林特色211', tags: '东北大农业/央企农粮/科研院所', url: 'https://neau.91wllm.com/' },
    { name: '北京林业大学就业信息网', city: '北京', tier: '211·双一流', cat: '农林特色211', tags: '北京部委/生态环保/园林规划/选调生', url: 'https://job.bjfu.edu.cn/' },

    // 财经经管 211（5）
    { name: '中央财经大学就业信息网', city: '北京', tier: '211·双一流', cat: '财经经管211', tags: '六大行/政策性银行/券商/四大专项校招', url: 'https://scc.cufe.edu.cn/' },
    { name: '上海财经大学就业信息网', city: '上海', tier: '211·双一流', cat: '财经经管211', tags: '陆家嘴金融机构/投行咨询/快消总部', url: 'https://career.sufe.edu.cn/' },
    { name: '西南财经大学就业信息网', city: '成都', tier: '211·双一流', cat: '财经经管211', tags: '西南银行总分行/人行/农发行/金融监管', url: 'https://job.swufe.edu.cn/' },
    { name: '中南财经政法大学就业网', city: '武汉', tier: '211·双一流', cat: '财经经管211', tags: '华中银行/国企财会/法务与选调生密集', url: 'https://job.zuel.edu.cn/' },
    { name: '对外经济贸易大学就业网', city: '北京', tier: '211·双一流', cat: '财经经管211', tags: '央企国际贸易/中粮/外企/金融机构', url: 'https://career.uibe.edu.cn/' },

    // 综合与师范 211（9）
    { name: '郑州大学就业创业网', city: '郑州', tier: '211·双一流', cat: '综合师范211', tags: '河南本土最大宣讲中心·招才引智一手源', url: 'https://job.zzu.edu.cn/' },
    { name: '苏州大学就业信息网', city: '苏州', tier: '211·双一流', cat: '综合师范211', tags: '苏州工业园区外企/生物医药/长三角优才', url: 'https://suda.91job.org.cn/' },
    { name: '华中师范大学就业信息网', city: '武汉', tier: '211·双一流', cat: '综合师范211', tags: '华中教育/事业单位/选调生与综合企业', url: 'https://career.ccnu.edu.cn/' },
    { name: '南京师范大学就业创业网', city: '南京', tier: '211·双一流', cat: '综合师范211', tags: '江苏名校优生/事业编/长三角综合岗', url: 'https://njnu.91job.org.cn/' },
    { name: '陕西师范大学就业信息网', city: '西安', tier: '211·双一流', cat: '综合师范211', tags: '西北选调/高校院所/教育与国企', url: 'https://job.snnu.edu.cn/' },
    { name: '南昌大学就业信息网', city: '南昌', tier: '211·双一流', cat: '综合师范211', tags: '江西省属国企/食品生物/选调与人才引进', url: 'https://jy.ncu.edu.cn/' },
    { name: '安徽大学就业信息网', city: '合肥', tier: '211·双一流', cat: '综合师范211', tags: '合肥产业链名企/长三角优才/安徽选调', url: 'https://job.ahu.edu.cn/' },
    { name: '云南大学就业信息网', city: '昆明', tier: '211·双一流', cat: '综合师范211', tags: '云南定向选调/生态文旅/西南特色产业', url: 'https://jobs.ynu.edu.cn/' },
    { name: '贵州大学就业信息网', city: '贵阳', tier: '211·双一流', cat: '综合师范211', tags: '贵州大数据/农林特色/市州人才引进', url: 'https://gzu.91wllm.com/' },

    // 理工特色 211（6）
    { name: '华东理工大学就业信息网', city: '上海', tier: '211·双一流', cat: '理工特色211', tags: '上海化工/医药/新能源/制造业外企', url: 'https://career.ecust.edu.cn/' },
    { name: '河海大学就业信息网', city: '南京', tier: '211·双一流', cat: '理工特色211', tags: '水利环保/央企能源/电网与长三角基建', url: 'https://hhu.91job.org.cn/' },
    { name: '江南大学就业信息网', city: '无锡', tier: '211·双一流', cat: '理工特色211', tags: '食品/快消龙头（宝洁/伊利/中粮必去）', url: 'https://jiangnan.91job.org.cn/' },
    { name: '武汉理工大学就业信息网', city: '武汉', tier: '211·双一流', cat: '理工特色211', tags: '汽车/新能源/建材/央企制造业大户', url: 'https://scc.whut.edu.cn/' },
    { name: '太原理工大学就业信息网', city: '太原', tier: '211·双一流', cat: '理工特色211', tags: '山西能源国企/电网/制造业校招主阵地', url: 'https://jy.tyut.edu.cn/' },
    { name: '辽宁大学就业信息网', city: '沈阳', tier: '211·双一流', cat: '综合师范211', tags: '东北经管法/国企银行/辽宁省选调引才', url: 'https://lnu.bysjy.com.cn/' },
  ];

  // ===== Verified 2026 Late – 2027 H1 National & Provincial Exam Schedule Master DB =====
  const EXAM_CALENDAR_DB = [
    // 国考与选调
    { id: 'gk-2027-int', name: '2027国家公务员考试（面试阶段）', cat: '国考与定向选调', city: '各招录部委/省会', writtenDate: '2026-11-29（已考）', examDateISO: '2027-02-20', stage: '面试', interviewWindow: '2027年2月–4月（成绩预计1月中旬公布）', risk: '极易与春季多省联考笔试（3月中旬）及银行春招撞期', isEstimate: true },
    { id: 'fj-xd-2027', name: '福建省 2027届定向选调生笔试', cat: '国考与定向选调', city: '福州/各考点', writtenDate: '2027-01-24（已官宣）', examDateISO: '2027-01-24', stage: '笔试', interviewWindow: '2027年2月–3月', risk: '确切日期已官宣，错开3月联考', isEstimate: false },

    // 2027春季多省联考阵营（核心同日撞期群：预计 2027-03-13）
    { id: 'lk-henan', name: '2027河南省考（春季多省联考）', cat: '2027春季多省联考', city: '郑州/河南各地市', writtenDate: '预计 2027-03-13（1月底公告）', examDateISO: '2027-03-13', stage: '笔试', interviewWindow: '预计 2027年4月下旬–5月', risk: '🔴 与重庆/广西/吉林/湖北/安徽等17省联考同日开考，只能选1省！', isEstimate: true },
    { id: 'lk-chongqing', name: '2027重庆市考（春季多省联考）', cat: '2027春季多省联考', city: '重庆', writtenDate: '预计 2027-03-13（1月底公告）', examDateISO: '2027-03-13', stage: '笔试', interviewWindow: '预计 2027年4月下旬–5月', risk: '🔴 与河南/广西/吉林等联考省份同日撞期！', isEstimate: true },
    { id: 'lk-guangxi', name: '2027广西区考（春季多省联考）', cat: '2027春季多省联考', city: '南宁/广西各地市', writtenDate: '预计 2027-03-13（1月底公告）', examDateISO: '2027-03-13', stage: '笔试', interviewWindow: '预计 2027年4月下旬–5月', risk: '🔴 与河南/重庆/吉林等联考省份同日撞期！', isEstimate: true },
    { id: 'lk-jilin', name: '2027吉林省考（春季联考期）', cat: '2027春季多省联考', city: '长春/吉林各地市', writtenDate: '预计 2027-03-13（1月底公告）', examDateISO: '2027-03-13', stage: '笔试', interviewWindow: '预计 2027年4月下旬–5月', risk: '🔴 通常与春季多省联考同周末，只能选1省！', isEstimate: true },
    { id: 'lk-hubei', name: '2027湖北省考（春季多省联考）', cat: '2027春季多省联考', city: '武汉/湖北各地市', writtenDate: '预计 2027-03-13', examDateISO: '2027-03-13', stage: '笔试', interviewWindow: '预计 2027年4月下旬–5月', risk: '🔴 春季多省联考同日撞期', isEstimate: true },
    { id: 'lk-hunan', name: '2027湖南省考（春季多省联考）', cat: '2027春季多省联考', city: '长沙/湖南各地市', writtenDate: '预计 2027-03-13', examDateISO: '2027-03-13', stage: '笔试', interviewWindow: '预计 2027年4月下旬–5月', risk: '🔴 春季多省联考同日撞期', isEstimate: true },
    { id: 'lk-anhui', name: '2027安徽省考（春季多省联考）', cat: '2027春季多省联考', city: '合肥/安徽各地市', writtenDate: '预计 2027-03-13', examDateISO: '2027-03-13', stage: '笔试', interviewWindow: '预计 2027年4月下旬–5月', risk: '🔴 春季多省联考同日撞期', isEstimate: true },
    { id: 'lk-fujian', name: '2027福建省考（春季多省联考）', cat: '2027春季多省联考', city: '福州/厦门/各地市', writtenDate: '预计 2027-03-13', examDateISO: '2027-03-13', stage: '笔试', interviewWindow: '预计 2027年4月下旬–5月', risk: '🔴 春季多省联考同日撞期', isEstimate: true },
    { id: 'lk-jiangxi', name: '2027江西/河北/山西/陕西/贵州/云南/辽宁/海南/宁夏联考', cat: '2027春季多省联考', city: '各省考点', writtenDate: '预计 2027-03-13', examDateISO: '2027-03-13', stage: '笔试', interviewWindow: '预计 2027年4月下旬–5月', risk: '🔴 均属全国春季联考阵营，同周末开考请择优报考1省', isEstimate: true },

    // 自主命题省考（已于 2026-12-06 笔试，进入面试期）
    { id: 'zz-sichuan', name: '2027四川省考（面试阶段）', cat: '自主命题省考(面试阶段)', city: '成都/四川各地市', writtenDate: '2026-12-06（已考）', examDateISO: '2027-02-27', stage: '面试', interviewWindow: '预计 2027年2月下旬–3月上旬', risk: '🟠 可能与国考面试或3月中旬联考临近，提前留出备考期', isEstimate: true },
    { id: 'zz-guangdong', name: '2027广东省考（面试阶段）', cat: '自主命题省考(面试阶段)', city: '广州/深圳/各地市', writtenDate: '2026-12-06（已考）', examDateISO: '2027-03-06', stage: '面试', interviewWindow: '预计 2027年2月底–3月', risk: '🟠 面试窗口紧邻春季联考，注意跨省交通', isEstimate: true },
    { id: 'zz-jiangsu', name: '2027江苏省考（面试阶段）', cat: '自主命题省考(面试阶段)', city: '南京/苏州/各地市', writtenDate: '2026-12-06（已考）', examDateISO: '2027-03-07', stage: '面试', interviewWindow: '预计 2027年3月上旬', risk: '🟠 面试窗口紧邻春季联考', isEstimate: true },
    { id: 'zz-zhejiang', name: '2027浙江省考（面试阶段）', cat: '自主命题省考(面试阶段)', city: '杭州/宁波/各地市', writtenDate: '2026-12-06（已考）', examDateISO: '2027-03-07', stage: '面试', interviewWindow: '预计 2027年3月上旬', risk: '🟠 面试窗口紧邻春季联考', isEstimate: true },
    { id: 'zz-shandong', name: '2027山东省考（面试阶段）', cat: '自主命题省考(面试阶段)', city: '济南/青岛/各地市', writtenDate: '2026-12-06（已考）', examDateISO: '2027-02-28', stage: '面试', interviewWindow: '预计 2027年2月底–3月上旬', risk: '🟠 注意与国考面试排期衔接', isEstimate: true },

    // 事业单位联考 & 银行/国网春招
    { id: 'sy-2027-h1', name: '2027上半年全国事业单位联考（职测+综应）', cat: '事业单位与央企银行春招', city: '全国多省考点', writtenDate: '预计 2027-03-27（2-3月报名）', examDateISO: '2027-03-27', stage: '笔试', interviewWindow: '预计 2027年5月–6月', risk: '🟠 紧挨国家电网二批笔试，错开3月中旬省考联考', isEstimate: true },
    { id: 'sgcc-2027-b2', name: '国家电网 2027第二批（春招）统一笔试', cat: '事业单位与央企银行春招', city: '各省会考点', writtenDate: '预计 2027-03-28（2-3月网申）', examDateISO: '2027-03-28', stage: '笔试', interviewWindow: '预计 2027年4月上旬', risk: '🟠 极易与上半年全国事业单位联考同周末连考！', isEstimate: true },
    { id: 'abc-2027-sp', name: '中国农业银行 2027春招统一笔试', cat: '事业单位与央企银行春招', city: '线上机考 / 各考点', writtenDate: '预计 2027-04-18（3月网申）', examDateISO: '2027-04-18', stage: '笔试', interviewWindow: '预计 2027年5月上中旬', risk: '🟠 4月中下旬可能与春季联考省考面试撞周末！', isEstimate: true },
    { id: 'adbc-2027-sp', name: '中国农业发展银行 2027春招统一笔试', cat: '事业单位与央企银行春招', city: '线上机考 / 各考点', writtenDate: '预计 2027-04-18（3月网申）', examDateISO: '2027-04-18', stage: '笔试', interviewWindow: '预计 2027年5月', risk: '🔴 农发行与农行/工行春招笔试常在4月中旬同周末，需关注具体上下午场次！', isEstimate: true },
    { id: 'icbc-2027-sp', name: '中国工商银行 2027春招统一笔试', cat: '事业单位与央企银行春招', city: '线上机考 / 各考点', writtenDate: '预计 2027-04-25（3月中旬网申）', examDateISO: '2027-04-25', stage: '笔试', interviewWindow: '预计 2027年5月中下旬', risk: '🟠 可能与联考省考面试或事业单位面试窗口重叠', isEstimate: true },
  ];

  let mySchedule = readLS(LS.mySchedule, [
    { id: 'lk-henan', title: '2027河南省考（春季多省联考）', date: '2027-03-13', stage: '笔试', time: '09:00-16:30（预计）', city: '郑州', note: '示例已加入：再加重庆/广西联考可立即体验撞期预警', isEstimate: true },
    { id: 'adbc-2027-sp', title: '中国农业发展银行 2027春招统一笔试', date: '2027-04-18', stage: '笔试', time: '待官网公布', city: '线上机考', note: '3月关注官网春招网申', isEstimate: true },
  ]);

  function addScheduleEvent(ev) {
    if (mySchedule.some((x) => x.id === ev.id)) {
      toast('该考试已在你的排期表中', 'info');
      return;
    }
    mySchedule.push(ev);
    mySchedule.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    writeLS(LS.mySchedule, mySchedule);
    renderScheduleView();
  }

  function detectScheduleConflicts(events) {
    const conflicts = [];
    const conflictIds = new Set();
    const tightIds = new Set();
    const sorted = [...events].sort((a, b) => String(a.date).localeCompare(String(b.date)));

    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const a = sorted[i];
        const b = sorted[j];
        if (!a.date || !b.date) continue;
        const da = new Date(`${a.date}T00:00:00`);
        const db = new Date(`${b.date}T00:00:00`);
        const diffDays = Math.round(Math.abs(db - da) / 86400000);

        if (diffDays === 0) {
          conflictIds.add(a.id);
          conflictIds.add(b.id);
          conflicts.push({
            level: 'danger',
            text: `🔴 严重同日撞期（${a.date}）：「${a.title}」与「${b.title}」在同一天！如均为线下跨省考试必须二选一，或核查上下午/线上场次能否错峰。`,
          });
        } else if (diffDays <= 2) {
          const samePlace = a.city === b.city || /线上/.test(a.city) || /线上/.test(b.city);
          if (!samePlace) {
            tightIds.add(a.id);
            tightIds.add(b.id);
            conflicts.push({
              level: 'warn',
              text: `🟠 跨城连考紧张预警（相差 ${diffDays} 天）：${a.date}「${a.title}（${a.city}）」→ ${b.date}「${b.title}（${b.city}）」，请提前规划高铁/机票与住宿！`,
            });
          }
        }
      }
    }
    return { conflicts, conflictIds, tightIds };
  }

  function exportScheduleIcs() {
    if (!mySchedule.length) return toast('你的排期表还是空的，先加入几场考试吧', 'error');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CampusJobHub//ExamSchedule//CN'];
    for (const ev of mySchedule) {
      const dt = String(ev.date || '').replace(/-/g, '');
      if (!/^\d{8}$/.test(dt)) continue;
      lines.push(
        'BEGIN:VEVENT',
        `UID:${ev.id}@campusjobhub`,
        `DTSTART;VALUE=DATE:${dt}`,
        `SUMMARY:[${ev.stage}] ${ev.title}`,
        `LOCATION:${ev.city || '待定'}`,
        `DESCRIPTION:${(ev.note || '').replace(/\n/g, ' ')}（来源：阿盟本硕校招雷达）`,
        'END:VEVENT'
      );
    }
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '阿盟笔面试日程表.ics';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('已导出 .ics 文件！手机点击该文件即可一键导入苹果/安卓系统日历', 'success');
  }

  function renderExamMasterTable() {
    const q = document.getElementById('examCalSearch').value.trim().toLowerCase();
    const cat = document.getElementById('examCalCat').value;
    const addedSet = new Set(mySchedule.map((x) => x.id));

    const list = EXAM_CALENDAR_DB.filter((e) => {
      if (cat !== 'all' && e.cat !== cat) return false;
      if (q && !`${e.name} ${e.city} ${e.writtenDate} ${e.risk}`.toLowerCase().includes(q)) return false;
      return true;
    });

    document.getElementById('examMasterTableBody').innerHTML = list
      .map((e) => {
        const added = addedSet.has(e.id);
        return `
          <tr>
            <td>
              <div style="font-weight:700;">${esc(e.name)}</div>
              <span class="tag ${e.isEstimate ? 'tag-amber' : 'tag-green'}">${e.isEstimate ? '历年规律预计（待官宣）' : '官方已确切发布'}</span>
            </td>
            <td><div><span class="tag tag-indigo">${esc(e.stage)}</span></div><div class="muted small" style="margin-top:3px;">${esc(e.city)}</div></td>
            <td><strong>${esc(e.writtenDate)}</strong></td>
            <td class="muted small">${esc(e.interviewWindow)}</td>
            <td class="muted small" style="max-width:240px;">${esc(e.risk)}</td>
            <td style="text-align:right;">
              <button class="btn btn-sm ${added ? 'btn-outline' : 'btn-primary'}" data-add-cal="${e.id}" ${added ? 'disabled' : ''}>
                ${added ? '✅ 已在排期' : '+ 加入检测冲突'}
              </button>
            </td>
          </tr>
        `;
      })
      .join('');

    document.querySelectorAll('[data-add-cal]').forEach((b) => {
      b.addEventListener('click', () => {
        const e = EXAM_CALENDAR_DB.find((x) => x.id === b.dataset.addCal);
        if (!e) return;
        addScheduleEvent({
          id: e.id,
          title: e.name,
          date: e.examDateISO,
          stage: e.stage,
          time: e.isEstimate ? '预计窗口（待官宣）' : '以准考证为准',
          city: e.city,
          note: `${e.interviewWindow} | ${e.risk}`,
          isEstimate: e.isEstimate,
        });
        toast(`已加入「${e.name}」并完成撞期检测`, 'success');
      });
    });
  }

  function renderScheduleView() {
    const { conflicts, conflictIds, tightIds } = detectScheduleConflicts(mySchedule);
    const badge = document.getElementById('badgeScheduleConflicts');
    if (badge) {
      badge.textContent = conflicts.length ? `撞${conflicts.length}` : mySchedule.length;
      badge.classList.toggle('has-alerts', conflicts.some((c) => c.level === 'danger'));
    }

    const panel = document.getElementById('conflictSummaryCard');
    const hasDanger = conflicts.some((c) => c.level === 'danger');
    const hasWarn = conflicts.some((c) => c.level === 'warn');
    panel.className = `card conflict-panel ${hasDanger ? 'has-danger' : hasWarn ? 'has-warn' : 'is-clear'}`;

    if (conflicts.length) {
      panel.innerHTML = `
        <div style="font-weight:800;font-size:15px;">⚠️ 撞期冲突自动检测：发现 ${conflicts.length} 处时间冲突 / 紧邻风险！</div>
        ${conflicts.map((c) => `<div class="conflict-item ${c.level}">${esc(c.text)}</div>`).join('')}
      `;
    } else {
      panel.innerHTML = `
        <div style="font-weight:800;font-size:15px;color:#047857;">✅ 当前已排期的 ${mySchedule.length} 场笔面试无同日撞期或跨城冲突！</div>
        <div class="muted small" style="margin-top:4px;">试着在下方再加入同属“2027春季多省联考”的其他省份或同期银行春招，系统会自动触发红色撞期预警。</div>
      `;
    }

    const listEl = document.getElementById('myScheduleList');
    if (!mySchedule.length) {
      listEl.innerHTML = `<div class="muted">暂无排期，请从下方各省考试总库一键加入或右侧手动录入。</div>`;
    } else {
      listEl.innerHTML = mySchedule
        .map((ev) => {
          const isC = conflictIds.has(ev.id);
          const isT = tightIds.has(ev.id);
          const left = daysLeft(ev.date);
          const leftStr = left === null ? '' : left < 0 ? '已过' : left === 0 ? '就是今天' : `还有 ${left} 天`;
          return `
            <div class="sch-row ${isC ? 'is-conflict' : isT ? 'is-tight' : ''}">
              <div style="display:flex;gap:12px;align-items:flex-start;">
                <div class="sch-date-box">
                  <div>${esc(ev.date)}</div>
                  <div class="muted small" style="font-weight:500;">${esc(leftStr)}</div>
                </div>
                <div>
                  <div style="font-weight:700;font-size:14px;">
                    ${isC ? '🔴 ' : isT ? '🟠 ' : ''}${esc(ev.title)}
                    <span class="tag tag-indigo" style="margin-left:4px;">${esc(ev.stage)}</span>
                    ${ev.isEstimate ? '<span class="tag tag-amber">预计</span>' : ''}
                  </div>
                  <div class="muted small" style="margin-top:3px;">地点：${esc(ev.city)} · 时间：${esc(ev.time)}</div>
                  ${ev.note ? `<div class="muted small" style="margin-top:2px;">📝 ${esc(ev.note)}</div>` : ''}
                </div>
              </div>
              <button class="btn btn-sm btn-danger-ghost" data-del-sch="${esc(ev.id)}">移除</button>
            </div>
          `;
        })
        .join('');

      listEl.querySelectorAll('[data-del-sch]').forEach((b) => {
        b.addEventListener('click', () => {
          mySchedule = mySchedule.filter((x) => x.id !== b.dataset.delSch);
          writeLS(LS.mySchedule, mySchedule);
          renderScheduleView();
        });
      });
    }

    renderExamMasterTable();
  }

  let activeUniCat = 'all';

  function renderTalentPrograms() {
    const q = document.getElementById('talentSearchInput').value.trim().toLowerCase();
    const reg = document.getElementById('talentRegionFilter').value;
    const stFilter = document.getElementById('talentStatusFilter').value;
    const noExamOnly = document.getElementById('chkNoExamOnly').checked;
    const hideClosed = document.getElementById('chkHideClosedTalent').checked;

    const list = TALENT_PROGRAMS.filter((t) => {
      if (reg !== 'all' && t.region !== reg) return false;
      if (stFilter !== 'all' && t.openStatus !== stFilter) return false;
      if (hideClosed && t.openStatus === '2027主批已截止') return false;
      if (noExamOnly && !t.noExam) return false;
      if (q && !`${t.province} ${t.name} ${t.timeWindow} ${t.threshold} ${t.benefits} ${t.note}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const grid = document.getElementById('talentProgramsGrid');
    grid.innerHTML = list.length
      ? list
          .map((t) => {
            const stCls = t.openStatus === '正在开放/全年可领' ? 'tag-green' : t.openStatus === '2027主批已截止' ? 'tag-red' : 'tag-amber';
            const stIcon = t.openStatus === '正在开放/全年可领' ? '🟢 ' : t.openStatus === '2027主批已截止' ? '⚪ ' : '🟡 ';
            return `
          <article class="talent-card ${t.openStatus === '正在开放/全年可领' ? 'no-exam-card' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
              <div>
                <div style="font-weight:800;font-size:14.5px;">${esc(t.province)} · ${esc(t.name)}</div>
                <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px;">
                  <span class="tag ${stCls}">${stIcon}${esc(t.openStatus)}</span>
                  <span class="tag tag-indigo">${esc(t.region)}</span>
                  <span class="tag">${t.noExam ? '⚡ 免笔试/考核面试' : '笔试+面试'}</span>
                </div>
              </div>
              <a class="btn btn-sm btn-primary" href="${esc(t.url)}" target="_blank" rel="noopener">官网 ↗</a>
            </div>
            <div style="font-size:12.5px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;padding:7px 10px;border-radius:7px;">
              <strong>📅 时间节点：</strong>${esc(t.timeWindow)}
            </div>
            <div class="muted small"><strong>学历门槛：</strong>${esc(t.threshold)}</div>
            <div class="muted small"><strong>考核方式：</strong>${esc(t.exam)}</div>
            <div style="font-size:12.5px;background:var(--surface-subtle);padding:8px 10px;border-radius:7px;color:var(--text);">
              <strong>💰 编制与补贴：</strong>${esc(t.benefits)}
            </div>
            <div class="muted small">💡 ${esc(t.note)}</div>
          </article>
        `;
          })
          .join('')
      : `<div class="muted">暂无匹配的地区人才引进项目。</div>`;
  }

  function renderUniPortals() {
    const list = activeUniCat === 'all' ? UNI_PORTALS : UNI_PORTALS.filter((u) => u.cat === activeUniCat);
    document.getElementById('uniPortalsGrid').innerHTML = list
      .map(
        (u) => `
        <div class="uni-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
            <div style="font-weight:700;font-size:13.5px;">${esc(u.name)}</div>
            <span class="tag tag-indigo">${esc(u.city)}</span>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <span class="tag tag-green">${esc(u.tier)}</span>
            <span class="tag">${esc(u.cat)}</span>
          </div>
          <div class="muted small" style="flex:1;">${esc(u.tags)}</div>
          <div style="padding-top:6px;border-top:1px solid var(--border);display:flex;justify-content:flex-end;">
            <a class="btn btn-sm btn-outline btn-block" href="${esc(u.url)}" target="_blank" rel="noopener">直达该校就业信息网 ↗</a>
          </div>
        </div>
      `
      )
      .join('');
  }

  function renderTalentView() {
    renderTalentPrograms();
    renderUniPortals();
  }

  // ===== Salary Insights & Offer Comparator =====
  const SALARY_BENCHMARKS = [
    {
      title: '🌾 涉农央国企 / 政策性银行 / 农科院（农林经管热门）',
      highlight: true,
      bachelor: '12w – 20w / 年',
      master: '16w – 30w / 年',
      structure: '基本月薪 + 季度/年终绩效 + 满额12%双边公积金 + 企业年金 + 食堂/房补',
      wlb: 'WLB 优秀（40–45h/周）· 稳定性极高',
      tip: '农发行、农行、中粮、先正达、农科院的隐性福利（六险二金+食堂+落户/编制）折合现金往往相当于多出 4w–7w/年。',
    },
    {
      title: '💻 互联网 / AI 大模型 / 科技大厂',
      highlight: false,
      bachelor: '22w – 38w / 年',
      master: '30w – 60w+ / 年',
      structure: '高月薪（15–16薪）+ 签字费/股票期权 + 房补餐补（AI算法岗顶薪更高）',
      wlb: '强度偏高（50–65h/周）· 现金成长快',
      tip: '研发与算法岗起薪最高；商业分析/产品/运营岗硕士多在 25w–40w，注重实习产出。',
    },
    {
      title: '🏛️ 六大国有行 / 电网 / 运营商 / 科研院所',
      highlight: false,
      bachelor: '13w – 22w / 年',
      master: '18w – 35w / 年',
      structure: '岗位工资 + 年终奖 + 六险二金（顶格公积金+补充医疗）+ 工会节日福利',
      wlb: 'WLB 良好（42–48h/周）· 地域差异大',
      tip: '一线/长三角/珠三角省会及总行软开中心可达 25w–35w；中西部地市多在 14w–22w 但生活成本低。',
    },
    {
      title: '🏭 新能源 / 汽车 / 硬件 / 现代农牧龙头',
      highlight: false,
      bachelor: '14w – 26w / 年',
      master: '20w – 42w / 年',
      structure: '14–16薪 + 研发/硕士专项补贴 + 园区宿舍/食堂（如大疆/宁德/比亚迪/牧原）',
      wlb: '中等偏忙（48–58h/周）',
      tip: '头部研发岗（智驾/机器人/电池）看齐互联网；农牧科技龙头（如牧原）硕士起薪及晋升通道很有竞争力。',
    },
    {
      title: '💼 头部券商 / 四大咨询 / 头部快消管培',
      highlight: false,
      bachelor: '14w – 25w / 年',
      master: '18w – 45w / 年',
      structure: '基本年薪 + 项目奖金（券商波动大）+ 管培生快速定级涨薪',
      wlb: '项目制出差多（48–62h/周）',
      tip: '宝洁/联合利华等快消管培与四大 ESG 咨询接受跨专业，起薪稳健、履历背书极强。',
    },
  ];

  function estimateAnnualWan(salaryText) {
    const s = String(salaryText || '');
    const wMatch = s.match(/(\d+(?:\.\d+)?)\s*w?\s*[-~至]\s*(\d+(?:\.\d+)?)\s*w/i);
    if (wMatch) {
      const lo = Number(wMatch[1]);
      const hi = Number(wMatch[2]);
      return { lo, hi, mid: Math.round(((lo + hi) / 2) * 10) / 10 };
    }
    const kMatch = s.match(/(\d+(?:\.\d+)?)\s*k?\s*[-~至]\s*(\d+(?:\.\d+)?)\s*k/i);
    if (kMatch) {
      const mMatch = s.match(/(\d+(?:\.\d+)?)\s*薪/);
      const months = mMatch ? Number(mMatch[1]) : 14;
      const lo = Math.round(((Number(kMatch[1]) * months) / 10) * 10) / 10;
      const hi = Math.round(((Number(kMatch[2]) * months) / 10) * 10) / 10;
      return { lo, hi, mid: Math.round(((lo + hi) / 2) * 10) / 10 };
    }
    if (/头部水平/.test(s)) return { lo: 30, hi: 50, mid: 40 };
    if (/公务员/.test(s)) return { lo: 12, hi: 22, mid: 17 };
    return { lo: 0, hi: 0, mid: 0 };
  }

  function inferWelfareTag(j) {
    const txt = `${j.company} ${j.industry} ${j.tags} ${j.summary}`;
    if (/农发行|农行|工行|电网|移动|选调|农科院|中粮|先正达|航天|中科院/.test(txt)) {
      return '六险二金 / 高公积金 · 稳定性高';
    }
    if (/字节|腾讯|阿里|美团|大疆|小米/.test(txt)) {
      return '高现金年包 + 房补餐补 · 节奏快';
    }
    if (/牧原|伊利|比亚迪|宁德|迈瑞/.test(txt)) {
      return '硕士补贴 + 宿舍食堂 · 成长快';
    }
    return '平台背书强 + 规范培养体系';
  }

  function calcSingleOffer(name, monthly, months, fundPct, bonus, weeklyHours) {
    const grossAnnual = monthly * months + bonus;
    const baseMonthlyForFund = Math.min(monthly, 35000);
    const bilateralFund = baseMonthlyForFund * (fundPct / 100) * 2 * 12;
    const approxTakeHomeCash = grossAnnual * 0.81;
    const totalRealValue = approxTakeHomeCash + bilateralFund;
    const annualHours = Math.max(1, weeklyHours * 50);
    const hourlyWage = Math.round(totalRealValue / annualHours);
    return {
      name,
      grossWan: (grossAnnual / 10000).toFixed(1),
      fundWan: (bilateralFund / 10000).toFixed(1),
      realWan: (totalRealValue / 10000).toFixed(1),
      hourlyWage,
      weeklyHours,
    };
  }

  function calcAndRenderOfferCompare() {
    const a = calcSingleOffer(
      document.getElementById('oaName').value.trim() || 'Offer A',
      Number(document.getElementById('oaMonthly').value) || 0,
      Number(document.getElementById('oaMonths').value) || 12,
      Number(document.getElementById('oaFund').value) || 12,
      Number(document.getElementById('oaBonus').value) || 0,
      Number(document.getElementById('oaHours').value) || 40
    );
    const b = calcSingleOffer(
      document.getElementById('obName').value.trim() || 'Offer B',
      Number(document.getElementById('obMonthly').value) || 0,
      Number(document.getElementById('obMonths').value) || 12,
      Number(document.getElementById('obFund').value) || 7,
      Number(document.getElementById('obBonus').value) || 0,
      Number(document.getElementById('obHours').value) || 55
    );
    const winnerTotal = Number(a.realWan) >= Number(b.realWan) ? a.name : b.name;
    const winnerHourly = a.hourlyWage >= b.hourlyWage ? a.name : b.name;

    document.getElementById('offerCalcResult').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <strong>📊 对比结论</strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="tag tag-indigo">年度实得总价值更高：${esc(winnerTotal)}</span>
          <span class="tag tag-green">真实时薪性价比更高：${esc(winnerHourly)}</span>
        </div>
      </div>
      <div class="offer-res-grid">
        <div class="meta-box"><div class="k">${esc(a.name)} · 税前总包</div><div class="v">${a.grossWan} 万/年</div><div class="muted small">双边公积金约 ${a.fundWan} 万</div></div>
        <div class="meta-box"><div class="k">${esc(a.name)} · 实得+公积金 & 时薪</div><div class="v" style="color:#047857;">${a.realWan} 万 · ¥${a.hourlyWage}/时</div><div class="muted small">按 ${a.weeklyHours}h/周 折算</div></div>
        <div class="meta-box"><div class="k">${esc(b.name)} · 税前总包</div><div class="v">${b.grossWan} 万/年</div><div class="muted small">双边公积金约 ${b.fundWan} 万</div></div>
        <div class="meta-box"><div class="k">${esc(b.name)} · 实得+公积金 & 时薪</div><div class="v" style="color:#4338ca;">${b.realWan} 万 · ¥${b.hourlyWage}/时</div><div class="muted small">按 ${b.weeklyHours}h/周 折算</div></div>
      </div>
    `;
  }

  function renderSalaryTable() {
    const ind = document.getElementById('salFilterIndustry').value;
    const sort = document.getElementById('salSort').value;

    let rows = state.jobs
      .map((j) => ({ job: j, est: estimateAnnualWan(j.salary), match: evaluateMajorMatch(j) }))
      .filter((x) => (ind === 'all' ? true : x.job.industry === ind));

    if (sort === 'match_desc') {
      rows.sort((a, b) => b.match.score - a.match.score || b.est.mid - a.est.mid);
    } else {
      rows.sort((a, b) => b.est.mid - a.est.mid || b.match.score - a.match.score);
    }

    const tbody = document.getElementById('salaryTableBody');
    tbody.innerHTML = rows
      .map(({ job: j, est, match }) => {
        const pct = est.mid > 0 ? Math.min(100, Math.round((est.mid / 60) * 100)) : 20;
        const estText = est.mid > 0 ? `约 ${est.lo}w – ${est.hi}w / 年` : '面议（视定级）';
        return `
          <tr>
            <td>
              <div class="job-company">${esc(j.company)}</div>
              <div class="muted small">${esc(j.title.slice(0, 38))}</div>
              <span class="tag">${esc(j.industry)}</span>
            </td>
            <td><span class="match-badge ${match.cls}">匹配 ${match.score}%</span></td>
            <td><strong>${esc(j.salary || '面议')}</strong></td>
            <td>
              <div class="sal-bar-wrap">
                <div style="font-size:12px;font-weight:600;">${estText}</div>
                <div class="sal-bar-track"><div class="sal-bar-fill" style="width:${pct}%"></div></div>
              </div>
            </td>
            <td class="muted small">${esc(inferWelfareTag(j))}</td>
            <td style="text-align:right;">
              <a class="btn btn-sm btn-primary" href="${esc(j.apply_url)}" target="_blank" rel="noopener">官网 ↗</a>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderSalaryView() {
    const valid = state.jobs.map((j) => ({ j, est: estimateAnnualWan(j.salary), m: evaluateMajorMatch(j) })).filter((x) => x.est.mid > 0);
    const avgAll = valid.length ? (valid.reduce((s, x) => s + x.est.mid, 0) / valid.length).toFixed(1) : '—';
    const highMatch = valid.filter((x) => x.m.score >= 75);
    const avgHigh = highMatch.length ? (highMatch.reduce((s, x) => s + x.est.mid, 0) / highMatch.length).toFixed(1) : '—';
    const maxEst = valid.reduce((m, x) => Math.max(m, x.est.hi), 0);

    document.getElementById('salaryKpiGrid').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">全库企业参考年包均值</div><div class="kpi-value">${avgAll} 万</div><div class="kpi-foot">基于 ${valid.length} 家有明确参考区间的企业</div></div>
      <div class="kpi-card"><div class="kpi-label">🎯 你专业高匹配企业均值</div><div class="kpi-value" style="color:#047857;">${avgHigh} 万</div><div class="kpi-foot">匹配度 ≥75% 的 ${highMatch.length} 家企业中位参考</div></div>
      <div class="kpi-card"><div class="kpi-label">全库最高参考年包上限</div><div class="kpi-value" style="color:#4338ca;">${maxEst} 万+</div><div class="kpi-foot">头部大模型/硬核研发/头部券商方向</div></div>
      <div class="kpi-card"><div class="kpi-label">国央企/银行隐性福利折算</div><div class="kpi-value">+25%</div><div class="kpi-foot">六险二金+食堂房补+双休真实时薪优势</div></div>
    `;

    document.getElementById('salaryBenchGrid').innerHTML = SALARY_BENCHMARKS.map(
      (b) => `
      <div class="sal-bench-card ${b.highlight ? 'highlight-card' : ''}">
        <div style="font-weight:800;font-size:13.5px;">${esc(b.title)}</div>
        <div class="sal-range-row"><span>本科参考年包</span><strong>${esc(b.bachelor)}</strong></div>
        <div class="sal-range-row"><span>硕士参考年包</span><strong style="color:#047857;">${esc(b.master)}</strong></div>
        <div class="muted small"><strong>薪资结构：</strong>${esc(b.structure)}</div>
        <div class="muted small"><strong>工作节奏：</strong>${esc(b.wlb)}</div>
        <div class="muted small" style="color:#4338ca;">💡 ${esc(b.tip)}</div>
      </div>
    `
    ).join('');

    calcAndRenderOfferCompare();
    renderSalaryTable();
  }

  // ===== Embedded GitHub Open-Source Resume Skill =====
  const RESUME_GUIDES = [
    {
      id: 'basic',
      title: '1. 黄金1页与抬头',
      rule: '应届本硕简历严格控制在 1 页 A4 纸（HR 初筛仅 10–15 秒）。姓名+求职意向+电话+邮箱+政治面貌（国央企/银行/选调必写）放在最顶部，删除身高、体重、详细住址等无关项。',
      bad: '❌ 写满 2 页且放上高中经历、个人爱好（听音乐/看电影），求职意向写“服从调剂/不限岗位”。',
      good: '✅ 顶部单行极简信息条 + 明确靶向意向（如“省分行管培生 / 农业经济与数据分析”），首屏直接亮出 211 硕士 + 论文/核心实习。',
      verbs: ['1页A4原则', '黑白灰极简风', '靶向岗位标题', 'PDF命名：姓名-学校-岗位.pdf'],
    },
    {
      id: 'edu',
      title: '2. 教育背景',
      rule: '时间倒序（硕士在上、本科在下）；标注“双一流/211”、全日制、研究方向；GPA 或专业排名前 30% 必写；仅挑选 3–5 门与目标岗位 JD 高度吻合的核心课程。',
      bad: '❌ 把大学所有课程（含体育、思修、毛概）全列出来，或本科写得比硕士还长。',
      good: '✅ 投银行/财务突出《基础会计学》《财务管理学》《统计学》《金融市场学》；投农研/选调突出《农业政策学》《现代管理学》《社会调查与研究方法》。',
      verbs: ['时间倒序', '前30%亮GPA', '课程贴合JD', '标明研究方向'],
    },
    {
      id: 'intern',
      title: '3. 实习经历（XYZ/STAR）',
      rule: '严格套用 Google XYZ 公式：「通过 [工具/行动 Z]，完成了 [核心工作 X]，实现/支撑了 [量化结果 Y]」。坚决删掉“参与了、协助了、打杂”等弱动词！',
      bad: '❌ 参与农业资源信息整理和土地数据统计，协助部门做好项目资料归档。',
      good: '✅ 独立梳理多批次涉农土地基础台账（X），运用 Excel 数据透视表建立标准化核验与归档规范（Z），数据核对效率显著提升并实现涉农项目资料 100% 零差错归档（Y）。',
      verbs: ['主导', '独立梳理', '搭建', '优化', '推动落地', '核验交付', '统筹协调'],
    },
    {
      id: 'project',
      title: '4. 科研与项目转化',
      rule: '企业 HR 往往看不懂生僻学术名词，要把论文和调研报告“翻译”成业务价值：突出你的「数据建模能力（MATLAB/统计）+ 复杂报告撰写能力 + 团队协作交付」。',
      bad: '❌ 写了一篇关于全球玉米虚拟水的英文论文，发了期刊。',
      good: '✅ 以共同第一作者在 SSCI 期刊《Sustainable Development》发表论文：基于 MATLAB 完成多源时空数据清洗与建模分析，独立撰写核心实证章节，展现扎实的数据分析与英文研究交付能力。',
      verbs: ['建模分析', '数据清洗', '实证检验', '独立撰写', '形成评估报告', '提炼政策建议'],
    },
    {
      id: 'campus',
      title: '5. 校园职务与荣誉',
      rule: '不要只写“担任班长”，要写出管理人数、组织活动场次和服务成果；连续多年的同类奖学金合并为一行，把空间留给高含金量经历。',
      bad: '❌ 2024获二等奖学金；2025获二等奖学金；2026获二等奖学金（占三行）；当过班长，帮老师发通知。',
      good: '✅ 统筹 2024 级专硕班日常事务与师生对接，协助完成学院研究生复试招生及论文答辩保障；连续 3 年获评二等学业奖学金（2024–2026）及优秀研究生干部。',
      verbs: ['统筹协调', '策划落地', '保障执行', '合并同类奖项', '突出领导力'],
    },
    {
      id: 'skills',
      title: '6. 技能分级与自我评价',
      rule: '参考 liyupi 开源指南：技能按「熟练掌握 / 掌握 / 了解」分级，不要乱写“精通”；自我评价拒绝空洞形容词，每句话必须绑定简历里的真实证据，方便过系统关键词（ATS）初筛。',
      bad: '❌ 本人吃苦耐劳、乐观开朗、精通 Office、学习能力强，希望能给个机会。',
      good: '✅ 复合专业+数据力：具备农林经管与资源环境经济双背景，熟练运用 MATLAB/Excel 开展数据分析，拥有 SSCI 论文与农科院评估报告交付实绩。',
      verbs: ['熟练掌握', '掌握', 'ATS关键词对齐', '证据化自我评价'],
    },
  ];

  let activeGuideId = 'intern';

  function upgradeBulletXYZ(line, track) {
    let s = line.trim().replace(/^[•\-·\d.]+\s*/, '');
    if (!s) return '';
    // Upgrade common weak verbs cleanly without inventing fake numbers
    s = s
      .replace(/参与了?/g, track === 'tech' ? '协同推进并落地' : '深度参与并核心承担')
      .replace(/协助了?/g, '协同推进并规范完成')
      .replace(/负责了?/g, '统筹负责并落地')
      .replace(/学习了?/g, '系统掌握并应用');
    return s;
  }

  function readResumeForm() {
    return {
      track: document.getElementById('resTrack').value,
      name: document.getElementById('resName').value.trim(),
      target: document.getElementById('resTarget').value.trim(),
      politics: document.getElementById('resPolitics').value.trim(),
      phone: document.getElementById('resPhone').value.trim(),
      email: document.getElementById('resEmail').value.trim(),
      edu: document.getElementById('resEdu').value.trim(),
      intern: document.getElementById('resIntern').value.trim(),
      project: document.getElementById('resProject').value.trim(),
      campus: document.getElementById('resCampus').value.trim(),
      skills: document.getElementById('resSkills').value.trim(),
    };
  }

  function buildTrackSummary(d) {
    if (d.track === 'bank') {
      return '具备经济管理与农业管理复合背景，扎实掌握会计、财务、统计及金融市场分析基础；熟练运用数据分析与办公工具，兼具党员政治素养、班长组织协调力与高抗压执行力，高度适配银行及金融机构管培与综合业务岗。';
    }
    if (d.track === 'soe') {
      return '政治立场坚定、做事严谨规范，具备扎实的三农政策研究、调研评估报告撰写与公文材料归档能力；拥有高水平科研产出与长期学生干部履历，服务意识与统筹协调能力突出，适配央国企、科研院所及选调综合管理岗位。';
    }
    return '结果导向与数据驱动并重，熟练运用 MATLAB/Excel 等工具进行数据梳理与定量分析；擅长跨团队沟通协作与复杂项目推进，能够快速理解业务链路并将研究分析转化为可执行方案，适配商业分析、产品运营与管培生岗位。';
  }

  function buildResumeMarkdown(d) {
    const eduLines = d.edu.split('\n').filter(Boolean);
    const internLines = d.intern.split('\n').filter(Boolean).map((l) => `- ${upgradeBulletXYZ(l, d.track)}`);
    const projLines = d.project.split('\n').filter(Boolean).map((l) => `- ${upgradeBulletXYZ(l, d.track)}`);
    const campusLines = d.campus.split('\n').filter(Boolean).map((l) => `- ${l}`);
    return [
      `# ${d.name || '姓名'}`,
      `**求职意向**：${d.target || '待填写'} | **背景**：${d.politics || ''} | **电话**：${d.phone || ''} | **邮箱**：${d.email || ''}`,
      '',
      '## 教育背景',
      ...eduLines.map((l) => `- ${l}`),
      '',
      '## 实习经历（XYZ/STAR 优化版）',
      ...internLines,
      '',
      '## 科研与项目实践',
      ...projLines,
      '',
      '## 校园职务与荣誉奖励',
      ...campusLines,
      '',
      '## 技能与证书',
      `- ${d.skills || '待补充'}`,
      '',
      '## 自我评价（定向定制）',
      buildTrackSummary(d),
    ].join('\n');
  }

  function diagnoseResume(d) {
    const rawAll = `${d.edu} ${d.intern} ${d.project} ${d.campus} ${d.skills}`;
    let score = 60;
    const tips = [];
    const weakCount = (rawAll.match(/参与|协助|负责/g) || []).length;
    const numCount = (rawAll.match(/\d+/g) || []).length;

    if (d.name && d.target) score += 8;
    else tips.push('建议补充明确「求职意向」，避免一份通用简历海投所有岗位。');

    if (numCount >= 4) score += 12;
    else tips.push('量化数据偏少：建议用 XYZ 法则补充具体数字（如统计份数、调研样本量、GPA/排名、服务人数）。');

    if (weakCount > 3) {
      tips.push(`检测到原文包含 ${weakCount} 处弱动词（参与/协助/负责），右侧预览已为你自动升级为强动作表达！`);
    } else {
      score += 10;
    }

    if (rawAll.length > 900) tips.push('总字数略多，请注意控制排版确保压在「黄金 1 页 A4」以内。');
    else if (rawAll.length > 120) score += 10;

    if (/党员|预备党员/.test(d.politics) && (d.track === 'bank' || d.track === 'soe')) {
      tips.push('✅ 已突出政治面貌，投递银行、央国企和选调生非常加分！');
    }

    return { score: Math.min(98, score), tips: tips.length ? tips : ['🎉 结构紧凑、要点清晰，可直接打印导出为 A4 一页纸 PDF 投递！'] };
  }

  function saveAndRenderResume() {
    const d = readResumeForm();
    writeLS(LS.resumeDraft, d);
    const diag = diagnoseResume(d);

    document.getElementById('resumeDiagCard').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px;">
        <strong>🩺 开源简历 Skill 智能体检</strong>
        <span class="match-badge ${diag.score >= 80 ? 'match-high' : 'match-mid'}">当前评分：${diag.score} / 100</span>
      </div>
      <ul class="bullet-list" style="margin-top:0;">${diag.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    `;

    const eduLines = d.edu.split('\n').filter(Boolean);
    const internLines = d.intern.split('\n').filter(Boolean).map((l) => upgradeBulletXYZ(l, d.track));
    const projLines = d.project.split('\n').filter(Boolean).map((l) => upgradeBulletXYZ(l, d.track));
    const campusLines = d.campus.split('\n').filter(Boolean);

    // Reorder sections strategically by target track!
    const sections =
      d.track === 'soe'
        ? [
            { title: '教育背景', items: eduLines },
            { title: '科研论文与评估项目（核心亮点）', items: projLines },
            { title: '实习与实践经历（XYZ 优化）', items: internLines },
            { title: '校园职务与荣誉奖项', items: campusLines },
          ]
        : [
            { title: '教育背景', items: eduLines },
            { title: '实习经历（XYZ/STAR 优化）', items: internLines },
            { title: '科研与项目实践', items: projLines },
            { title: '校园职务与荣誉奖项', items: campusLines },
          ];

    document.getElementById('resumePaperPreview').innerHTML = `
      <div class="rp-head">
        <div class="rp-name">${esc(d.name || '（请在左侧输入姓名或点“填充示例模板”）')}</div>
        <div class="rp-meta">
          ${[d.target ? `求职意向：${d.target}` : '', d.politics, d.phone, d.email].filter(Boolean).map(esc).join('  |  ')}
        </div>
      </div>
      ${sections
        .filter((s) => s.items.length)
        .map(
          (s) => `
        <div class="rp-sec">
          <div class="rp-sec-title">${esc(s.title)}</div>
          <ul class="rp-list">${s.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        </div>
      `
        )
        .join('')}
      ${d.skills ? `<div class="rp-sec"><div class="rp-sec-title">专业技能与证书</div><div style="font-size:12.5px;">${esc(d.skills)}</div></div>` : ''}
      <div class="rp-sec">
        <div class="rp-sec-title">自我评价（已按目标方向定向定制）</div>
        <div style="font-size:12.5px;">${esc(buildTrackSummary(d))}</div>
      </div>
    `;
  }

  function renderResumeStudio() {
    const tabsEl = document.getElementById('resumeGuideTabs');
    tabsEl.innerHTML = RESUME_GUIDES.map(
      (g) => `<button class="pill ${activeGuideId === g.id ? 'active' : ''}" data-gid="${g.id}">${esc(g.title)}</button>`
    ).join('');
    tabsEl.querySelectorAll('.pill').forEach((b) => {
      b.addEventListener('click', () => {
        activeGuideId = b.dataset.gid;
        renderResumeStudio();
      });
    });

    const g = RESUME_GUIDES.find((x) => x.id === activeGuideId) || RESUME_GUIDES[0];
    document.getElementById('resumeGuideDetail').innerHTML = `
      <div style="font-size:13.5px;font-weight:600;color:var(--text);">核心规范：${esc(g.rule)}</div>
      <div class="compare-grid">
        <div class="bad-box">${esc(g.bad)}</div>
        <div class="good-box">${esc(g.good)}</div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <span class="muted small">推荐高频动作词/要点：</span>
        ${g.verbs.map((v) => `<span class="tag tag-indigo">${esc(v)}</span>`).join('')}
      </div>
    `;

    // Restore saved draft once
    const saved = readLS(LS.resumeDraft, null);
    if (saved && !document.getElementById('resName').value) {
      document.getElementById('resTrack').value = saved.track || 'bank';
      document.getElementById('resName').value = saved.name || '';
      document.getElementById('resTarget').value = saved.target || '';
      document.getElementById('resPolitics').value = saved.politics || '';
      document.getElementById('resPhone').value = saved.phone || '';
      document.getElementById('resEmail').value = saved.email || '';
      document.getElementById('resEdu').value = saved.edu || '';
      document.getElementById('resIntern').value = saved.intern || '';
      document.getElementById('resProject').value = saved.project || '';
      document.getElementById('resCampus').value = saved.campus || '';
      document.getElementById('resSkills').value = saved.skills || '';
    }
    saveAndRenderResume();
  }

  bind();
  renderAll();
  syncFromCloud(false);
})();
