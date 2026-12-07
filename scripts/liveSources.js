import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CAAS_SNAPSHOT_PATH = path.join(__dirname, 'caasSnapshot.json');

// Compliant live public recruitment feed fetchers (executed by GitHub Actions every 6 hours)
const UA = 'CampusJobHub-CloudSync/1.0 (+Compliant Public Recruitment Aggregator)';

function stripTags(s = '') {
  return String(s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchWithTimeout(url, ms = 12000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: c.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const buf = await r.arrayBuffer();
    const head = Buffer.from(buf.slice(0, 220)).toString('ascii').toLowerCase();
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    const isGbk = /gbk|gb2312|gb18030/.test(ct) || /encoding=["']?gb(k|2312|18030)/.test(head);
    if (isGbk) {
      try { return new TextDecoder('gb18030').decode(buf); } catch {}
    }
    return new TextDecoder('utf-8').decode(buf);
  } finally {
    clearTimeout(t);
  }
}

// 1. 国务院国资委官网「央企招聘」专栏
export async function fetchSasacCentralSoe() {
  const url = 'http://www.sasac.gov.cn/n2588035/n2588325/n2588350/index.html';
  try {
    const html = await fetchWithTimeout(url, 15000);
    const re = /<a\b[^>]*href=["']([^"'#]+c\d+\/content\.html)["'][^>]*>([\s\S]*?)<\/a>/gi;
    const items = [];
    const seen = new Set();
    let m;
    while ((m = re.exec(html)) && items.length < 10) {
      const title = stripTags(m[2]);
      const fullUrl = new URL(m[1], url).toString();
      if (title.length < 8 || seen.has(fullUrl)) continue;
      if (!/(招聘|招录|启事|公告|引才|选拔|实习)/.test(title)) continue;
      seen.add(fullUrl);
      const comp = (title.match(/^(.{2,16}?(?:集团|公司|国资委|单位|研究院|一汽|中粮|中化|建材|诚通|融通|中铁|中建))/) || [null, title.slice(0, 14)])[1];
      items.push({
        company: comp,
        title,
        industry: '国央企/银行/研究所',
        company_type: '央国企/银行/院所',
        degree: /博士/.test(title) && !/硕士|本科/.test(title) ? '博士' : '本科/硕士/博士',
        recruit_type: /校招|应届/.test(title) ? '校招全职' : '分批招聘',
        cities: '北京/全国各省市',
        salary: '央企标准待遇（面议）',
        deadline: '',
        open_status: '实时开放/可投',
        next_batch_hint: '实时同步自国务院国资委官网「央企招聘」专栏，请点官网查截止日',
        apply_url: fullUrl,
        source_name: '国务院国资委官网·央企招聘',
        source_type: 'collected',
        tags: '国资委官宣,央企实时公告',
        summary: title,
        preferred_majors: ['经济/金融/财会', '管理/公管/人文', '机械/材料/新能源', '计算机/AI/软件'],
        exam_mode: '笔试+面试',
        interview_format: '结构化',
        blind_mode: '单盲',
        written_exam_content: '央企综合素质测评（行测/专业知识）或简历筛选面试，详见国资委公告正文',
        work_intensity: '轻松双休',
        work_intensity_note: '央企总部/直属单位双休规范，约40-46h/周',
      });
    }
    return {
      source: { name: '国务院国资委官网「央企招聘」专栏', type: '官方公告实时抓取', url, industry_default: '国央企/银行/研究所', status: 'ok', message: `实时同步 ${items.length} 条央企官方招聘公告` },
      items,
    };
  } catch (err) {
    return {
      source: { name: '国务院国资委官网「央企招聘」专栏', type: '官方公告实时抓取', url, industry_default: '国央企/银行/研究所', status: 'pending', message: `暂未连通：${err.message}` },
      items: [],
    };
  }
}

// 2. 中国农业科学院官网「人才招聘」专栏（22s 超时 + 自动快照兜底，防止海外节点偶发超时）
export async function fetchCaasAgriRecruit() {
  const url = 'https://www.caas.cn/tzgg/rczp/index.htm';
  try {
    const html = await fetchWithTimeout(url, 22000);
    const re = /<a\b[^>]*href=["']([^"'#]*[a-f0-9]{16,}\.htm)["'][^>]*>([\s\S]*?)<\/a>/gi;
    const items = [];
    const seen = new Set();
    let m;
    while ((m = re.exec(html)) && items.length < 10) {
      const title = stripTags(m[2]);
      const fullUrl = new URL(m[1], url).toString();
      if (title.length < 8 || seen.has(fullUrl)) continue;
      if (!/(招聘|启事|公告|助理|博士|硕士|引才)/.test(title)) continue;
      seen.add(fullUrl);
      const comp = (title.match(/^(.{2,18}?(?:研究所|学院|中心|实验室))/) || [null, '中国农业科学院'])[1];
      items.push({
        company: comp,
        title,
        industry: '国央企/银行/研究所',
        company_type: '央国企/银行/院所',
        degree: /博士后/.test(title) && !/助理|硕士|统一公开招聘/.test(title) ? '博士' : '硕士/博士',
        recruit_type: '校招全职',
        cities: '北京/各院所驻地',
        salary: '科研院所/事业编待遇',
        deadline: '',
        open_status: '实时开放/可投',
        next_batch_hint: '实时同步自中国农业科学院官网「人才招聘」专栏，农林经管/农业管理高度相关',
        apply_url: fullUrl,
        source_name: '中国农业科学院官网·人才招聘',
        source_type: 'collected',
        tags: '中农科院官宣,涉农科研实时',
        summary: title,
        preferred_majors: ['农林经管/农业管理', '环境/资源/地理', '生物/医药/食品'],
        exam_mode: /统一公开招聘/.test(title) ? '笔试+面试' : '仅面试',
        interview_format: '结构化',
        blind_mode: '双盲',
        written_exam_content: /统一公开招聘/.test(title) ? '农科院统一公开招聘笔试（公基/专业综合）+ 面试' : '团队科研助理/硕博岗多免统考笔试，直接学术面试',
        work_intensity: '轻松双休',
        work_intensity_note: '国家级农业科研院所，双休规范、学术氛围浓',
      });
    }
    if (items.length > 0) {
      fs.writeFileSync(CAAS_SNAPSHOT_PATH, JSON.stringify({ updated_at: new Date().toISOString(), items }, null, 2), 'utf8');
    }
    return {
      source: { name: '中国农业科学院官网「人才招聘」专栏', type: '官方公告实时抓取', url, industry_default: '涉农科研院所', status: 'ok', message: `实时同步 ${items.length} 条中农科院及各所招聘公告` },
      items,
    };
  } catch (err) {
    // Graceful fallback to last verified snapshot when GitHub overseas runner times out
    if (fs.existsSync(CAAS_SNAPSHOT_PATH)) {
      const snap = JSON.parse(fs.readFileSync(CAAS_SNAPSHOT_PATH, 'utf8'));
      return {
        source: { name: '中国农业科学院官网「人才招聘」专栏', type: '官方公告+云端快照', url, industry_default: '涉农科研院所', status: 'ok', message: `海外节点直连超时，已启用最近核验快照（${(snap.items || []).length} 条真实公告）` },
        items: snap.items || [],
      };
    }
    return {
      source: { name: '中国农业科学院官网「人才招聘」专栏', type: '官方公告实时抓取', url, industry_default: '涉农科研院所', status: 'pending', message: `暂未连通：${err.message}` },
      items: [],
    };
  }
}

// 3. 人民网 & 中国新闻网「高校就业与招聘政策」官方公开 RSS（严格过滤仅保留就业/招录/人才相关）
export async function fetchOfficialEduCareerRss() {
  const feeds = [
    { name: '人民网·高校就业RSS', url: 'http://www.people.com.cn/rss/edu.xml' },
    { name: '中新网·招考就业RSS', url: 'https://www.chinanews.com.cn/rss/edu.xml' },
  ];
  const MUST_CAREER = /(招聘|招录|校招|就业|毕业生|双选会|人才引进|选调|专场|岗位|考研|考公)/;
  const items = [];
  const seen = new Set();
  let okCount = 0;

  for (const f of feeds) {
    try {
      const xml = await fetchWithTimeout(f.url, 12000);
      okCount++;
      const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
      for (const blk of blocks) {
        if (items.length >= 8) break;
        const tm = blk.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const lm = blk.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
        const title = stripTags(tm ? tm[1] : '');
        const link = stripTags(lm ? lm[1] : '');
        if (!title || !link || seen.has(title) || !MUST_CAREER.test(title)) continue;
        seen.add(title);
        items.push({
          company: f.name,
          title,
          industry: '国央企/银行/研究所',
          company_type: '央国企/银行/院所',
          degree: '本科/硕士/博士',
          recruit_type: '校招全职',
          cities: '全国高校/各省市',
          salary: '详见官方公告',
          deadline: '',
          open_status: '实时开放/可投',
          next_batch_hint: `实时同步自${f.name}，聚焦全国高校就业与招录官方动态`,
          apply_url: link,
          source_name: f.name,
          source_type: 'collected',
          tags: '权威官媒RSS,就业招录动态',
          summary: title,
          preferred_majors: ['不限专业', '农林经管/农业管理', '管理/公管/人文', '经济/金融/财会'],
          exam_mode: '笔试+面试',
          interview_format: '结构化',
          blind_mode: '单盲',
          written_exam_content: '详见公告原文（含24365专场、地方引才或公职招录说明）',
          work_intensity: '轻松双休',
          work_intensity_note: '官方就业政策与专场招聘动态',
        });
      }
    } catch {}
  }

  return {
    source: {
      name: '人民网 & 中新网「高校就业与招聘」官方 RSS',
      type: 'RSS / Atom',
      url: 'http://www.people.com.cn/rss/edu.xml',
      industry_default: '高校就业/招录动态',
      status: okCount > 0 ? 'ok' : 'pending',
      message: okCount > 0 ? `连通 ${okCount}/2 官方 RSS，筛选出 ${items.length} 条就业/招录动态` : '待下次云端同步',
    },
    items,
  };
}

// 4. Remotive 国际远程技术/数据分析开放 API
export async function fetchRemotiveOpenApi() {
  const url = 'https://remotive.com/api/remote-jobs?limit=12';
  try {
    const raw = await fetchWithTimeout(url, 12000);
    const data = JSON.parse(raw);
    const jobs = (data.jobs || []).slice(0, 6);
    const items = jobs.map((j) => ({
      company: String(j.company_name || 'Global Remote').slice(0, 28),
      title: `${j.title}（国际远程岗）`,
      industry: '互联网/AI科技',
      company_type: '外企/咨询/快消',
      degree: '本科/硕士',
      recruit_type: '校招全职',
      cities: String(j.candidate_required_location || 'Worldwide Remote').slice(0, 28),
      salary: j.salary ? String(j.salary).slice(0, 28) : '国际远程面议',
      deadline: '',
      open_status: '实时开放/可投',
      next_batch_hint: '实时同步自 Remotive 官方公开远程岗位 API',
      apply_url: j.url || 'https://remotive.com/',
      source_name: 'Remotive 国际远程开放 API',
      source_type: 'collected',
      tags: '国际远程,开放API实时',
      summary: `${j.company_name} - ${j.title} (${j.category || 'Tech'})`,
      preferred_majors: ['计算机/AI/软件', '数学/统计/数据', '经济/金融/财会'],
      exam_mode: '仅面试',
      interview_format: '半结构化',
      blind_mode: '非盲面',
      written_exam_content: '外企远程岗位通常无行测笔试，以英文简历筛选 + 在线技术/案例面试为主',
      work_intensity: '轻松双休',
      work_intensity_note: '远程弹性办公，双休规范',
    }));
    return {
      source: { name: 'Remotive 国际远程科技/数据开放 API', type: '开放 JSON API', url, industry_default: '国际远程/外企', status: 'ok', message: `实时同步 ${items.length} 条全球远程开放岗位` },
      items,
    };
  } catch (err) {
    return {
      source: { name: 'Remotive 国际远程科技/数据开放 API', type: '开放 JSON API', url, industry_default: '国际远程/外企', status: 'pending', message: `暂未连通：${err.message}` },
      items: [],
    };
  }
}

// 5. GitHub 开源 Summer2027-Internships 实时追踪库
export async function fetchGithubSummer2027() {
  const url = 'https://raw.githubusercontent.com/vanshb03/Summer2027-Internships/dev/README.md';
  try {
    const md = await fetchWithTimeout(url, 12000);
    const lines = md.split(/\r?\n/);
    const items = [];
    const seen = new Set();
    for (const line of lines) {
      if (items.length >= 8) break;
      if (!line.trim().startsWith('|')) continue;
      const cells = line.trim().slice(1, -1).split('|').map((c) => c.trim());
      if (cells.length < 4) continue;
      const rawComp = stripTags(cells[0]).replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
      const rawRole = stripTags(cells[1]);
      const rawLoc = stripTags(cells[2]);
      const lm = (cells[3] || '').match(/href=["'](https?:\/\/[^"']+)["']|\((https?:\/\/[^)]+)\)/);
      const applyUrl = lm ? (lm[1] || lm[2]) : '';
      if (!rawComp || rawComp === 'Company' || rawComp === '↳' || !rawRole || !applyUrl) continue;
      if (!/China|Shanghai|Beijing|Shenzhen|Hong Kong|Singapore|Remote|中国|上海|北京|深圳/i.test(rawLoc)) continue;
      const k = `${rawComp}|${rawRole}`;
      if (seen.has(k)) continue;
      seen.add(k);
      items.push({
        company: rawComp.slice(0, 28),
        title: `${rawRole}（2027暑期实习）`,
        industry: '互联网/AI科技',
        company_type: '外企/咨询/快消',
        degree: '本科/硕士',
        recruit_type: '实习',
        cities: rawLoc.slice(0, 32),
        salary: '面议（外企实习标准）',
        deadline: '',
        open_status: '实时开放/可投',
        next_batch_hint: '实时同步自 GitHub 开源 Summer2027-Internships',
        apply_url: applyUrl,
        source_name: 'GitHub 开源2027实习总表',
        source_type: 'collected',
        tags: 'GitHub开源同步,2027实习',
        summary: `${rawComp} - ${rawRole} (${rawLoc})`,
        preferred_majors: ['计算机/AI/软件', '数学/统计/数据', '经济/金融/财会'],
        exam_mode: '笔试+面试',
        interview_format: '半结构化',
        blind_mode: '非盲面',
        written_exam_content: 'OA在线编程/数理测评 + 英文技术/行为面试',
        work_intensity: '轻松双休',
        work_intensity_note: '外企/国际团队双休规范',
      });
    }
    return {
      source: { name: 'GitHub 开源 Summer2027-Internships 实时追踪库', type: 'Markdown 表格', url: 'https://github.com/vanshb03/Summer2027-Internships', industry_default: '外企/亚太实习', status: 'ok', message: `实时同步 ${items.length} 条亚太/远程 2027 实习` },
      items,
    };
  } catch (err) {
    return {
      source: { name: 'GitHub 开源 Summer2027-Internships 实时追踪库', type: 'Markdown 表格', url: 'https://github.com/vanshb03/Summer2027-Internships', industry_default: '外企/亚太实习', status: 'pending', message: `云端 Actions 运行时自动拉取` },
      items: [],
    };
  }
}

// 6. V2EX 纯招聘节点（严格去水帖）
export async function fetchV2exPureJobs() {
  const url = 'https://www.v2ex.com/feed/jobs.xml';
  try {
    const xml = await fetchWithTimeout(url, 12000);
    const entries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
    const items = [];
    const MUST_HIRE = /(校招|应届|实习|内推|诚聘|直招|招聘)/;
    const BLOCK_CHATTER = /[？?]|怎么办|求助|降薪|失业|吐槽|面后感|请教|问下|大家|如何提升|怎么看|是不是|为什么|外行|求建议|劝退|辞职|裁员/;
    for (const blk of entries) {
      if (items.length >= 6) break;
      const tm = blk.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const lm = blk.match(/<link[^>]*href=["']([^"']+)["'][^>]*>/i);
      const rawTitle = stripTags(tm ? tm[1] : '');
      const link = lm ? lm[1].trim() : '';
      if (!rawTitle || !link || !MUST_HIRE.test(rawTitle) || BLOCK_CHATTER.test(rawTitle)) continue;
      const cleaned = rawTitle.replace(/^[\[【][^\]】]+[\]】]\s*/, '').trim();
      const companyGuess = (cleaned.split(/[\s\-—|，,：:]+/)[0] || cleaned).slice(0, 18);
      items.push({
        company: companyGuess,
        title: rawTitle,
        industry: '互联网/AI科技',
        company_type: '头部民企/制造龙头',
        degree: '本科/硕士',
        recruit_type: /实习/.test(rawTitle) ? '实习' : '校招全职',
        cities: (rawTitle.match(/北京|上海|深圳|广州|杭州|成都|南京|武汉|西安|远程/) || ['全国/详见原帖'])[0],
        salary: (rawTitle.match(/\d+[kK]\s*[-~至]\s*\d+[kK]/) || ['面议'])[0],
        deadline: '',
        open_status: '实时开放/可投',
        next_batch_hint: '已严格过滤水帖，仅保留真实招聘帖',
        apply_url: link,
        source_name: 'V2EX 酷工作（已过滤纯招聘）',
        source_type: 'collected',
        tags: '实时在招,已去水帖',
        summary: rawTitle,
        preferred_majors: ['计算机/AI/软件'],
        exam_mode: '仅面试',
        interview_format: '半结构化',
        blind_mode: '非盲面',
        written_exam_content: '多数团队无行测笔试，直接技术/项目面试',
        work_intensity: '节奏较快',
        work_intensity_note: '技术初创/互联网团队常规节奏',
      });
    }
    return {
      source: { name: 'V2EX 酷工作纯招聘节点（严格去水帖）', type: 'RSS / Atom', url, industry_default: '互联网/AI科技', status: 'ok', message: `已过滤水帖，保留 ${items.length} 条真实招聘帖` },
      items,
    };
  } catch (err) {
    return {
      source: { name: 'V2EX 酷工作纯招聘节点（严格去水帖）', type: 'RSS / Atom', url, industry_default: '互联网/AI科技', status: 'pending', message: `云端 Actions 运行时自动拉取` },
      items: [],
    };
  }
}
