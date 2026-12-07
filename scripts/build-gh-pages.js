import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PLATFORMS, getSampleJsonFeed, getSampleMarkdownFeed } from '../server/seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DOCS = path.join(ROOT, 'docs');

fs.mkdirSync(path.join(DOCS, 'css'), { recursive: true });
fs.mkdirSync(path.join(DOCS, 'js'), { recursive: true });
fs.mkdirSync(path.join(DOCS, 'data'), { recursive: true });

function addDays(d) {
  const dt = new Date();
  dt.setDate(dt.getDate() + d);
  return dt.toISOString().slice(0, 10);
}

// Parse markdown table feed
function parseMd(mdText) {
  const lines = mdText.split(/\r?\n/).map((l) => l.trim());
  const out = [];
  let headers = null;
  for (const line of lines) {
    if (!line.startsWith('|') || !line.endsWith('|')) { headers = null; continue; }
    const cells = line.slice(1, -1).split('|').map((c) => c.trim());
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    if (!headers) { headers = cells; continue; }
    const company = cells[0];
    if (!company) continue;
    out.push({
      company,
      title: cells[1] || '校招综合岗',
      industry: cells[2] || '互联网/AI科技',
      degree: cells[3] || '本科/硕士',
      cities: cells[4] || '全国',
      deadline: cells[5] || '',
      apply_url: cells[6] || 'https://www.ncss.cn/',
      summary: cells[7] || '',
      recruit_type: '校招全职',
      salary: '面议',
      source_name: '云端开源校招表',
      source_type: 'collected',
      tags: '云端自动同步',
    });
  }
  return out;
}

// Curated initial jobs across all 4 industries
const BASE_JOBS = [
  { company: '字节跳动', title: '大模型算法 / 后端研发 / 产品经理（校招）', industry: '互联网/AI科技', degree: '本科/硕士/博士', recruit_type: '校招全职', cities: '北京/上海/深圳/杭州', salary: '25k-45k·15薪', deadline: addDays(3), apply_url: 'https://jobs.bytedance.com/campus/', source_name: '内置精选校招名录', source_type: 'curated', tags: 'AI大模型,高薪,双休', status: 'applied', is_starred: 1, notes: '已提交网申，准备笔试。' },
  { company: '腾讯', title: '软件开发 / 机器学习 / 产品策划', industry: '互联网/AI科技', degree: '本科/硕士/博士', recruit_type: '校招全职', cities: '深圳/北京/上海/广州/成都', salary: '24k-42k·16薪', deadline: addDays(6), apply_url: 'https://join.qq.com/', source_name: '内置精选校招名录', source_type: 'curated', tags: '混元大模型,福利好', status: 'written_test', is_starred: 1, notes: '' },
  { company: '华为', title: '通用软件开发 / AI算法 / 硬件芯片研发', industry: '互联网/AI科技', degree: '本科/硕士/博士', recruit_type: '校招全职', cities: '深圳/上海/北京/南京/杭州/西安', salary: '22k-40k·14-16薪', deadline: addDays(14), apply_url: 'https://career.huawei.com/reccampportal/portal5/campus-recruitment.html', source_name: '内置精选校招名录', source_type: 'curated', tags: '鸿蒙/昇腾,本硕友好', status: 'wishlist', is_starred: 1, notes: '' },
  { company: '阿里巴巴（淘天/阿里云/通义）', title: 'Java/C++研发 / 多模态算法 / 数据科学', industry: '互联网/AI科技', degree: '本科/硕士/博士', recruit_type: '校招全职', cities: '杭州/北京/上海', salary: '25k-42k·16薪', deadline: addDays(9), apply_url: 'https://talent.alibaba.com/campus/home', source_name: '内置精选校招名录', source_type: 'curated', tags: '阿里云,通义千问', status: 'interview', is_starred: 1, notes: '' },
  { company: '美团', title: '北斗计划 / 后端开发 / 商业分析', industry: '互联网/AI科技', degree: '本科/硕士/博士', recruit_type: '校招全职', cities: '北京/上海/成都', salary: '24k-38k·15.5薪', deadline: addDays(2), apply_url: 'https://campus.meituan.com/', source_name: '内置精选校招名录', source_type: 'curated', tags: '北斗计划,即将截止', status: 'wishlist', is_starred: 1, notes: '' },
  { company: '国家电网有限公司', title: '电工类 / 计算机类 / 通信类 / 财会类', industry: '国央企/银行/研究所', degree: '本科/硕士/博士', recruit_type: '校招全职', cities: '全国各省市', salary: '15w-30w/年', deadline: addDays(5), apply_url: 'https://zhaopin.sgcc.com.cn/', source_name: '内置精选校招名录', source_type: 'curated', tags: '央企龙头,统一笔试', status: 'wishlist', is_starred: 1, notes: '' },
  { company: '中国工商银行（总行及软开中心）', title: '科技菁英 / 总行管培生 / 数据分析与风控', industry: '国央企/银行/研究所', degree: '本科/硕士', recruit_type: '校招全职', cities: '北京/上海/广州/杭州/成都', salary: '20w-32w/年', deadline: addDays(4), apply_url: 'https://job.icbc.com.cn/', source_name: '内置精选校招名录', source_type: 'curated', tags: '国有大行,软开中心', status: 'wishlist', is_starred: 1, notes: '' },
  { company: '中国航天科技集团', title: '总体设计 / 制导控制 / 嵌入式软件', industry: '国央企/银行/研究所', degree: '硕士/博士', recruit_type: '校招全职', cities: '北京/上海/西安/成都', salary: '22w-38w/年', deadline: addDays(16), apply_url: 'https://www.iguopin.com/', source_name: '内置精选校招名录', source_type: 'curated', tags: '科研院所,京沪落户', status: 'applied', is_starred: 0, notes: '' },
  { company: '中国移动（研究院/云能力中心）', title: 'AI大模型研发 / 云计算开发 / 通信研究员', industry: '国央企/银行/研究所', degree: '硕士/博士', recruit_type: '校招全职', cities: '北京/苏州/杭州/广州', salary: '24w-40w/年', deadline: addDays(7), apply_url: 'https://job.10086.cn/', source_name: '内置精选校招名录', source_type: 'curated', tags: '央企科技岗,九天大模型', status: 'wishlist', is_starred: 0, notes: '' },
  { company: '中国科学院计算技术研究所', title: '体系结构 / 芯片设计 / 科研助理', industry: '国央企/银行/研究所', degree: '硕士/博士', recruit_type: '校招全职', cities: '北京', salary: '25w-45w/年', deadline: addDays(25), apply_url: 'https://www.gaoxiaojob.com/', source_name: '内置精选校招名录', source_type: 'curated', tags: '顶级科研,编制机会', status: 'wishlist', is_starred: 0, notes: '' },
  { company: '比亚迪', title: '智能驾驶算法 / 动力电池研发 / 嵌入式软件', industry: '制造/硬件/新能源/医药', degree: '本科/硕士/博士', recruit_type: '校招全职', cities: '深圳/西安/上海/长沙/合肥', salary: '18k-35k·14薪', deadline: addDays(10), apply_url: 'https://job.byd.com/campus/', source_name: '内置精选校招名录', source_type: 'curated', tags: '新能源汽车,大规模校招', status: 'applied', is_starred: 0, notes: '' },
  { company: '宁德时代（CATL）', title: '电化学研发 / 材料工程 / 智能制造', industry: '制造/硬件/新能源/医药', degree: '本科/硕士/博士', recruit_type: '校招全职', cities: '宁德/上海/厦门', salary: '20k-36k·15薪', deadline: addDays(8), apply_url: 'https://www.catl.com/careers/', source_name: '内置精选校招名录', source_type: 'curated', tags: '动力电池龙头,高薪研发', status: 'wishlist', is_starred: 0, notes: '' },
  { company: '大疆创新（DJI）', title: '机器人控制算法 / 飞控嵌入式 / 视觉SLAM', industry: '制造/硬件/新能源/医药', degree: '本科/硕士/博士', recruit_type: '校招全职', cities: '深圳/上海/西安', salary: '26k-45k·16薪', deadline: addDays(6), apply_url: 'https://we.dji.com/zh-CN/campus', source_name: '内置精选校招名录', source_type: 'curated', tags: '硬核工程,机器人', status: 'wishlist', is_starred: 1, notes: '' },
  { company: '迈瑞医疗', title: '医疗器械硬件 / 医学影像算法 / 临床研发', industry: '制造/硬件/新能源/医药', degree: '本科/硕士/博士', recruit_type: '校招全职', cities: '深圳/武汉/南京/北京', salary: '18k-32k·15薪', deadline: addDays(15), apply_url: 'https://campus.mindray.com/', source_name: '内置精选校招名录', source_type: 'curated', tags: '医疗器械龙头,生医工', status: 'wishlist', is_starred: 0, notes: '' },
  { company: '中金公司（CICC）', title: '投资银行部 / 研究部 / 金融科技', industry: '金融/咨询/快消', degree: '硕士/博士/顶尖本科', recruit_type: '校招全职', cities: '北京/上海/香港/深圳', salary: '行业头部水平', deadline: addDays(5), apply_url: 'https://www.cicc.com/', source_name: '内置精选校招名录', source_type: 'curated', tags: '头部券商,金融/理工复合', status: 'wishlist', is_starred: 0, notes: '' },
  { company: '宝洁（P&G）', title: '品牌管理 / 供应链 / 研发管理培训生', industry: '金融/咨询/快消', degree: '本科/硕士', recruit_type: '校招全职', cities: '广州/北京/上海', salary: '18w-28w/年', deadline: addDays(13), apply_url: 'https://www.pgcareers.com/', source_name: '内置精选校招名录', source_type: 'curated', tags: '快消管培生,不限专业', status: 'wishlist', is_starred: 0, notes: '' },
  { company: '德勤（Deloitte）', title: '管理咨询 / 风险咨询 / 审计及鉴证', industry: '金融/咨询/快消', degree: '本科/硕士', recruit_type: '校招全职', cities: '上海/北京/深圳/广州/成都', salary: '14w-24w/年', deadline: addDays(19), apply_url: 'https://www2.deloitte.com/cn/zh/careers/students.html', source_name: '内置精选校招名录', source_type: 'curated', tags: '四大,接受跨专业', status: 'offer', is_starred: 1, notes: '' },
  { company: '联合利华（Unilever）', title: 'UFLP 未来领导人管理培训生', industry: '金融/咨询/快消', degree: '本科/硕士', recruit_type: '校招全职', cities: '上海/全国轮岗', salary: '18w-26w/年', deadline: addDays(2), apply_url: 'https://careers.unilever.com/', source_name: '内置精选校招名录', source_type: 'curated', tags: 'UFLP管培,即将截止', status: 'wishlist', is_starred: 1, notes: '' },
];

async function fetchLiveV2exJobs() {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 10000);
  try {
    const resp = await fetch('https://www.v2ex.com/feed/tab/jobs.xml', {
      headers: { 'User-Agent': 'CampusJobHub-CloudSync/1.0' },
      signal: controller.signal,
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const xml = await resp.text();
    const entries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
    const items = [];
    for (const blk of entries.slice(0, 12)) {
      const tm = blk.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const lm = blk.match(/<link[^>]*href=["']([^"']+)["'][^>]*>/i);
      const rawTitle = (tm ? tm[1] : '').replace(/<[^>]+>/g, '').trim();
      const link = lm ? lm[1].trim() : '';
      if (!rawTitle || !link) continue;
      items.push({
        company: rawTitle.slice(0, 18),
        title: rawTitle,
        industry: '互联网/AI科技',
        degree: '本科/硕士',
        recruit_type: /实习/.test(rawTitle) ? '实习' : '校招全职',
        cities: '全国/远程',
        salary: '面议',
        deadline: '',
        apply_url: link,
        source_name: 'V2EX 酷工作公开 RSS',
        source_type: 'collected',
        tags: '云端RSS实时',
        summary: rawTitle,
      });
    }
    return { ok: true, items, message: `云端实时拉取 ${items.length} 条` };
  } catch (err) {
    return { ok: false, items: [], message: `拉取跳过：${err.message}` };
  } finally {
    clearTimeout(t);
  }
}

async function main() {
  const sampleJson = getSampleJsonFeed().items.map((x) => ({ ...x, source_name: '公开校招 JSON 源', source_type: 'collected' }));
  const sampleMd = parseMd(getSampleMarkdownFeed());
  const v2ex = await fetchLiveV2exJobs();

  const now = new Date().toISOString();
  const combined = [...BASE_JOBS, ...sampleJson, ...sampleMd, ...v2ex.items].map((j, idx) => ({
    id: idx + 1,
    status: j.status || 'wishlist',
    is_starred: j.is_starred || 0,
    notes: j.notes || '',
    created_at: now,
    updated_at: now,
    ...j,
  }));

  const sources = [
    { name: '精选本硕校招名录 + 公开 JSON 源', type: 'JSON 接口', url: 'Cloud Curated Feed', industry_default: '全行业', status: 'ok', message: `已收录 ${BASE_JOBS.length + sampleJson.length} 条` },
    { name: '开源校招 Markdown 汇总表', type: 'Markdown 表格', url: 'GitHub Campus Table', industry_default: '国央企/科技/金融', status: 'ok', message: `已解析 ${sampleMd.length} 条` },
    { name: 'V2EX 酷工作公开 RSS', type: 'RSS / Atom', url: 'https://www.v2ex.com/feed/tab/jobs.xml', industry_default: '互联网/AI科技', status: v2ex.ok ? 'ok' : 'pending', message: v2ex.message },
  ];

  // Copy CSS and build static HTML
  fs.copyFileSync(path.join(ROOT, 'public', 'css', 'style.css'), path.join(DOCS, 'css', 'style.css'));

  let html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');
  html = html
    .replace('href="/css/style.css"', 'href="./css/style.css"')
    .replace(
      '<script type="module" src="/js/app.js"></script>',
      '<script src="./js/seed-bundle.js"></script>\n  <script src="./js/static-app.js"></script>'
    );
  fs.writeFileSync(path.join(DOCS, 'index.html'), html, 'utf8');
  fs.writeFileSync(path.join(DOCS, '.nojekyll'), '', 'utf8');

  fs.writeFileSync(
    path.join(DOCS, 'js', 'seed-bundle.js'),
    `window.CAMPUS_HUB_SEED = ${JSON.stringify({ PLATFORMS: DEFAULT_PLATFORMS, JOBS: combined, SOURCES: sources, GENERATED_AT: now })};\n`,
    'utf8'
  );

  fs.writeFileSync(
    path.join(DOCS, 'data', 'jobs-latest.json'),
    JSON.stringify({ updated_at: now, jobs: combined, sources }, null, 2),
    'utf8'
  );

  console.log(`CampusJobHub GitHub Pages bundle ready in docs/ (${combined.length} jobs total)`);
}

main();
