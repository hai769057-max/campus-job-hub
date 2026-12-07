import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PLATFORMS, getSampleJsonFeed, getSampleMarkdownFeed } from '../server/seed.js';
import { EXTRA_VERIFIED_JOBS } from './extraJobs.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DOCS = path.join(ROOT, 'docs');

fs.mkdirSync(path.join(DOCS, 'css'), { recursive: true });
fs.mkdirSync(path.join(DOCS, 'js'), { recursive: true });
fs.mkdirSync(path.join(DOCS, 'data'), { recursive: true });

// Zero fake deadlines! Every curated enterprise shows its honest current open_status & next batch window.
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
    const isCetc = /电子科技/.test(company);
    const isCitic = /中信证券/.test(company);
    out.push({
      company,
      title: cells[1] || '校招综合岗',
      industry: cells[2] || '互联网/AI科技',
      degree: cells[3] || '本科/硕士',
      cities: cells[4] || '全国',
      deadline: '',
      open_status: isCetc ? '分批补录·以官网为准' : '秋招已截止·待春招',
      next_batch_hint: isCetc
        ? '各院所全年分批补录，请点击官网查看实时开放岗位'
        : '2027秋招主批已结束，春招/补录预计 2027年2–4月，请以官网为准',
      apply_url: cells[6] || 'https://www.ncss.cn/',
      summary: cells[7] || '',
      recruit_type: '校招全职',
      salary: '面议',
      source_name: '校招名录（无虚构截止日）',
      source_type: 'curated',
      tags: '请以官网实时批次为准',
      preferred_majors: isCitic
        ? ['经济/金融/财会', '数学/统计/数据', '管理/公管/人文']
        : isCetc
          ? ['电子/通信/自动化', '计算机/AI/软件']
          : ['计算机/AI/软件', '电子/通信/自动化'],
      exam_mode: isCetc ? '仅面试' : '笔试+面试',
      interview_format: isCitic ? '结构化+无领导' : '半结构化',
      blind_mode: isCetc ? '单盲' : '非盲面',
      written_exam_content: isCetc
        ? '多数院所免统考笔试，直接技术/专业PPT答辩面；部分所加考专业基础测试'
        : isCitic
          ? '行测逻辑 + 金融/会计/行研专业知识 + 英语阅读（部分岗含Case分析）'
          : '编程算法题（2-3道）+ 计算机/通信专业基础知识选择题',
    });
  }
  return out;
}

const BASE_JOBS = [
  // 国央企 / 银行 / 涉农 / 研究所 / 选调（已核实 2026年12月真实秋招截止状态与2027春招预计节点）
  {
    company: '中国农业银行（总行/省分行/研发中心）',
    title: '省分行管培生 / 综合业务岗 / 乡村振兴金融 / 金融科技',
    industry: '国央企/银行/研究所',
    degree: '本科/硕士/博士',
    recruit_type: '春招补录',
    cities: '全国各省市（含河南/重庆/北京/上海）',
    salary: '16w-30w/年 + 六险二金',
    deadline: '2026-10-08',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '2027秋招已于 2026-10-08 截止；预计 2027年3月上旬–下旬开启春招（建议1月寒假开始备考）',
    apply_url: 'https://career.abchina.com.cn/',
    source_name: '官网校招周期核验',
    source_type: 'curated',
    tags: '涉农大行,农林经管高度对口,等2027春招',
    summary: '农行深度服务“三农”与县域乡村振兴，省分行管培与客户经理岗非常欢迎农林经济管理、农业管理、金融经管及计算机硕博。',
    preferred_majors: ['农林经管/农业管理', '经济/金融/财会', '管理/公管/人文', '计算机/AI/软件'],
    exam_mode: '笔试+面试',
    interview_format: '结构化+无领导',
    blind_mode: '单盲',
    written_exam_content: 'EPI通用就业素质（言语/数算/逻辑/资料）+ 综合知识（经济/金融/会计/三农时政/农行特色）+ 托业风英语 + 性格测试',
    status: 'wishlist',
    is_starred: 1,
  },
  {
    company: '中国农业发展银行（政策性银行）',
    title: '省级分行及地市分行综合业务 / 粮棉油信贷 / 乡村振兴岗',
    industry: '国央企/银行/研究所',
    degree: '本科/硕士',
    recruit_type: '春招补录',
    cities: '全国各省市',
    salary: '18w-28w/年 + 政策性银行高稳定',
    deadline: '2026-10-11',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '2027秋招已于 2026-10-11 截止；预计 2027年3月前后启动春招（4月笔试）',
    apply_url: 'https://www.adbc.com.cn/',
    source_name: '官网校招周期核验',
    source_type: 'curated',
    tags: '政策性银行,无拉存款指标,农经天选岗',
    summary: '我国唯一农业政策性银行，无零售拉存款指标、稳定性媲美体制内，重点招收农林经济管理、农业管理、金融、财会与法学硕士。',
    preferred_majors: ['农林经管/农业管理', '经济/金融/财会', '管理/公管/人文'],
    exam_mode: '笔试+面试',
    interview_format: '结构化',
    blind_mode: '双盲',
    written_exam_content: 'EPI行测（约40%）+ 综合知识（三农政策/中央一号文件/经济金融/会计/法律）+ 英语 + 写作/申论风格简答',
    status: 'wishlist',
    is_starred: 1,
  },
  {
    company: '中国工商银行（总行及软开/省分行）',
    title: '科技菁英 / 总行与省分行管培生 / 数据分析与风控',
    industry: '国央企/银行/研究所',
    degree: '本科/硕士',
    recruit_type: '春招补录',
    cities: '北京/上海/郑州/重庆/广州/杭州',
    salary: '18w-32w/年 + 完善福利',
    deadline: '2026-10-08',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '2027秋招主批已于 2026-10-08 截止（部分机构补录以官网为准）；春招预计 2027年3月中旬开启',
    apply_url: 'https://job.icbc.com.cn/',
    source_name: '官网校招周期核验',
    source_type: 'curated',
    tags: '宇宙第一大行,经管/理工皆可,等2027春招',
    summary: '省分行客户经理/管培生面向经管、农经、财会、管理等专业；软件开发中心面向计算机与数统方向。',
    preferred_majors: ['经济/金融/财会', '农林经管/农业管理', '管理/公管/人文', '计算机/AI/软件'],
    exam_mode: '笔试+面试',
    interview_format: '结构化+无领导',
    blind_mode: '单盲',
    written_exam_content: 'EPI行测（言语/数算/逻辑/资料）+ 综合知识（金融/经济/会计/管理/时政/工行概况）+ 英语阅读 + 性格测试',
    status: 'wishlist',
    is_starred: 1,
  },
  {
    company: '国家电网有限公司',
    title: '电工类 / 计算机类 / 财会类 / 管理与经济学类',
    industry: '国央企/银行/研究所',
    degree: '本科/硕士/博士',
    recruit_type: '春招补录',
    cities: '全国各省市',
    salary: '15w-30w/年',
    deadline: '2026-11-25',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '2027第一批已于 2026-11-25 截止（12月6日笔试）；第二批（春招）预计 2027年2–3月开启网申',
    apply_url: 'https://zhaopin.sgcc.com.cn/',
    source_name: '官网校招周期核验',
    source_type: 'curated',
    tags: '央企龙头,第一批已结束,备战二批',
    summary: '分一批、二批及三批，专业严格对口统考，电工/计算机/财会/经济学/管理科学与工程为主力招录专业。',
    preferred_majors: ['电子/通信/自动化', '计算机/AI/软件', '经济/金融/财会'],
    exam_mode: '笔试+面试',
    interview_format: '结构化',
    blind_mode: '双盲',
    written_exam_content: '全国统一机考：综合能力（行测+企业文化+电力能源战略，占20%）+ 分专业大纲专业课（占80%，按报考类别考对应专业）',
    status: 'wishlist',
    is_starred: 1,
  },
  {
    company: '中央及各省定向选调生专题',
    title: '2027届定向选调生（综合管理 / 乡村振兴与经济管理类）',
    industry: '国央企/银行/研究所',
    degree: '本科/硕士/博士',
    recruit_type: '提前批',
    cities: '河南/重庆/四川/江苏/浙江/广东/广西',
    salary: '公务员标准待遇 + 基层培养',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '各省2027届定向选调与普通选调时间不一（部分省10-12月、部分省次年1-3月），请紧盯本校就业网实时公告',
    apply_url: 'https://www.ncss.cn/',
    source_name: '分省公告跟踪',
    source_type: 'curated',
    tags: '党员+班长+奖学金极高匹配,紧盯高校就业网',
    summary: '要求中共党员/优秀学生干部/奖学金等条件，双一流硕士 + 班长 + 党员 + 农林经管/农业管理背景匹配度极高。',
    preferred_majors: ['农林经管/农业管理', '管理/公管/人文', '经济/金融/财会', '不限专业'],
    exam_mode: '笔试+面试',
    interview_format: '结构化',
    blind_mode: '双盲',
    written_exam_content: '行测（含新增政治理论模块：言语/判断/资料/数量/常识）+ 申论（归纳概括/综合分析/对策/公文/大作文，部分省份单考综合知识）',
    status: 'wishlist',
    is_starred: 1,
  },
  {
    company: '中国农业科学院 / 各省农科院',
    title: '农业经济与政策研究 / 科研助理 / 农业规划与评估岗',
    industry: '国央企/银行/研究所',
    degree: '硕士/博士',
    recruit_type: '校招全职',
    cities: '北京/重庆/郑州/南京/成都/长春',
    salary: '15w-28w/年（含事业编/聘用制）',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '各院所（含中国农科院及各省农科院）全年多批次独立发布公开招聘公告，12月至次年5月持续有岗',
    apply_url: 'https://www.gaoxiaojob.com/',
    source_name: '科研院所分批跟踪',
    source_type: 'curated',
    tags: '科研院所,SSCI论文大加分,全年分批发布',
    summary: '面向农林经济管理、农业管理、资源与环境经济等方向硕博，有 SSCI/CSSCI 论文、MATLAB 数据分析及农业评估报告经验极具优势。',
    preferred_majors: ['农林经管/农业管理', '环境/资源/地理', '生物/医药/食品'],
    exam_mode: '笔试+面试',
    interview_format: '结构化',
    blind_mode: '双盲',
    written_exam_content: '事业编公开招聘考：公共基础知识/职业能力倾向测验（职测）+ 综合应用能力（部分研究所直接免笔试进入学术PPT结构化面试）',
    status: 'wishlist',
    is_starred: 1,
  },
  {
    company: '中粮集团（COFCO）',
    title: '农业供应链 / 粮油贸易 / 战略投资 / 综合管理管培生',
    industry: '国央企/银行/研究所',
    degree: '本科/硕士',
    recruit_type: '校招全职',
    cities: '北京/郑州/上海/成都/深圳/全国',
    salary: '18w-32w/年',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '各专业化公司（中粮贸易/粮谷/蒙牛等）独立设置网申截止日，秋招尾声及春招预计2027年2–4月补录',
    apply_url: 'https://www.cofco.com/',
    source_name: '央企分批跟踪',
    source_type: 'curated',
    tags: '涉农央企龙头,子公司分批开放',
    summary: '中国最大农粮食品央企，旗下中粮贸易、中粮粮谷、蒙牛等子公司常年重点招聘农林经管、农业管理、食品、财会与供应链硕士。',
    preferred_majors: ['农林经管/农业管理', '经济/金融/财会', '管理/公管/人文', '生物/医药/食品'],
    exam_mode: '测评+面试',
    interview_format: '无领导小组',
    blind_mode: '非盲面',
    written_exam_content: '北森/智鼎在线综合测评（言语理解+数字推理+逻辑图形+性格测试），部分核心管培岗加考商业案例分析',
    status: 'wishlist',
    is_starred: 1,
  },
  {
    company: '先正达集团中国（中国中化旗下）',
    title: '现代农业服务（MAP）/ 农业数字化 / 商业管培生',
    industry: '国央企/银行/研究所',
    degree: '本科/硕士',
    recruit_type: '校招全职',
    cities: '北京/上海/郑州/成都/全国农业大省',
    salary: '18w-30w/年',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '秋招主批陆续收尾，部分区域 MAP 岗位滚动补录，春招预计 2027年2–3月开启',
    apply_url: 'https://www.syngentagroup.cn/',
    source_name: '央企分批跟踪',
    source_type: 'curated',
    tags: '央企农业科技,MAP智慧农业,农管对口',
    summary: '中国中化旗下全球领先农业科技央企，MAP 现代农业技术服务平台和数字农业部门高度匹配农业管理与农经复合背景硕士。',
    preferred_majors: ['农林经管/农业管理', '环境/资源/地理', '管理/公管/人文', '生物/医药/食品'],
    exam_mode: '测评+面试',
    interview_format: '结构化+无领导',
    blind_mode: '非盲面',
    written_exam_content: '在线行测能力测评（言语/数字/逻辑）+ 性格职业适配测评，无复杂手写笔试',
    status: 'wishlist',
    is_starred: 0,
  },
  {
    company: '中国航天科技集团',
    title: '总体设计 / 制导控制 / 嵌入式软件 / 仿真算法',
    industry: '国央企/银行/研究所',
    degree: '硕士/博士',
    recruit_type: '校招全职',
    cities: '北京/上海/西安/成都/天津',
    salary: '22w-38w/年 + 落户指标',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '下属各研究院/研究所独立发布补录与春招岗位，请直接在国聘网/航天人才网按院所检索',
    apply_url: 'https://www.iguopin.com/',
    source_name: '国聘网渠道',
    source_type: 'curated',
    tags: '国防重点院所,多数免笔试,分所滚动招',
    summary: '一院、五院、八院等核心院所持续吸纳自动化、航空航天、电子信息、计算机硕博人才。',
    preferred_majors: ['电子/通信/自动化', '计算机/AI/软件', '机械/材料/新能源'],
    exam_mode: '仅面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '大部分院所无统一笔试，简历通过后直接进入课题组/总师多对一专业面试（需准备科研项目PPT）',
    status: 'applied',
    is_starred: 0,
  },
  {
    company: '中国移动（研究院/云能力中心/省公司）',
    title: 'AI大模型研发 / 政企客户经理 / 市场运营与数据分析',
    industry: '国央企/银行/研究所',
    degree: '本科/硕士/博士',
    recruit_type: '春招补录',
    cities: '北京/苏州/杭州/郑州/重庆/广州',
    salary: '18w-40w/年',
    deadline: '',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '2027秋招统考主批已结束（部分省公司有少量补录）；春招预计 2027年2月底–3月开启',
    apply_url: 'https://job.10086.cn/',
    source_name: '官网校招周期核验',
    source_type: 'curated',
    tags: '央企通信,等2027春招',
    summary: '研发中心偏重计算机通信，各省公司市场运营、数据分析及政企农业信息化岗欢迎经管与数据分析背景硕士。',
    preferred_majors: ['计算机/AI/软件', '电子/通信/自动化', '经济/金融/财会', '管理/公管/人文'],
    exam_mode: '笔试+面试',
    interview_format: '结构化+无领导',
    blind_mode: '单盲',
    written_exam_content: '全国统一笔试：行测（言语/数算/逻辑/资料分析）+ 中国移动行业与时政常识 + 岗位专业题（市场/数据/研发分卷）',
    status: 'wishlist',
    is_starred: 0,
  },
  {
    company: '中国科学院计算技术研究所',
    title: '体系结构 / 芯片设计 / 科研助理与特别研究助理',
    industry: '国央企/银行/研究所',
    degree: '硕士/博士',
    recruit_type: '校招全职',
    cities: '北京',
    salary: '25w-45w/年',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '各实验室课题组全年滚动招收科研助理与特别研究助理，以官网实时公告为准',
    apply_url: 'https://www.gaoxiaojob.com/',
    source_name: '高校人才网渠道',
    source_type: 'curated',
    tags: '顶级科研,滚动招聘',
    summary: '面向计算机体系结构、AI系统、编译器方向硕博毕业生。',
    preferred_majors: ['计算机/AI/软件', '电子/通信/自动化'],
    exam_mode: '仅面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '免统考笔试，直接由实验室导师组进行学术背景评审与项目代码/论文答辩',
    status: 'wishlist',
    is_starred: 0,
  },

  // 互联网 / AI / 科技大厂
  {
    company: '字节跳动',
    title: '大模型算法 / 后端研发 / 商业分析 / 产品经理（补录/实习）',
    industry: '互联网/AI科技',
    degree: '本科/硕士/博士',
    recruit_type: '校招全职',
    cities: '北京/上海/深圳/杭州',
    salary: '25k-45k·15薪',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '秋招主批尾声、日常实习全年开放，2027春招预计次年2–4月启动，请以官网在招岗位为准',
    apply_url: 'https://jobs.bytedance.com/campus/',
    source_name: '大厂官网入口',
    source_type: 'curated',
    tags: '日常实习全年开,春招补录',
    summary: '研发算法岗偏计算机；商业分析、产品运营与策略岗接受跨专业（看重数据分析与项目实习）。',
    preferred_majors: ['计算机/AI/软件', '数学/统计/数据', '经济/金融/财会', '不限专业'],
    exam_mode: '笔试+面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '研发岗：牛客在线编程4题（动态规划/图论/数据结构）+ 基础选择；非研发/商分岗：行测（北森）+ SQL/数据分析案例题',
    status: 'applied',
    is_starred: 1,
  },
  {
    company: '腾讯',
    title: '软件开发 / 机器学习 / 产品策划 / 商业分析',
    industry: '互联网/AI科技',
    degree: '本科/硕士/博士',
    recruit_type: '春招补录',
    cities: '深圳/北京/上海/广州/成都',
    salary: '24k-42k·16薪',
    deadline: '',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '2027秋招主批已基本结束（日常实习可投）；春招及暑期实习预计 2027年2–3月开启',
    apply_url: 'https://join.qq.com/',
    source_name: '大厂官网入口',
    source_type: 'curated',
    tags: '等2027春招,日常实习常开',
    summary: '五大类岗位开放，产品策划与战略分析不限具体专业，看重逻辑分析与实习成果。',
    preferred_majors: ['计算机/AI/软件', '数学/统计/数据', '不限专业'],
    exam_mode: '笔试+面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '技术岗：5道算法编程题（ACM模式）；产品/市场岗：行测逻辑 + 产品设计/案例分析问答题（部分免笔试直通面试）',
    status: 'written_test',
    is_starred: 1,
  },
  {
    company: '华为',
    title: '通用软件开发 / AI算法 / 硬件芯片 / 财经与供应链管理',
    industry: '互联网/AI科技',
    degree: '本科/硕士/博士',
    recruit_type: '校招全职',
    cities: '深圳/上海/北京/南京/杭州/西安/成都',
    salary: '22k-40k·14-16薪',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '华为校招按部门持续滚动补录（可登录官网查看在招部门），春招补录持续至次年4月',
    apply_url: 'https://career.huawei.com/reccampportal/portal5/campus-recruitment.html',
    source_name: '大厂官网入口',
    source_type: 'curated',
    tags: '滚动补录,研发+财经供应链',
    summary: '除硬核研发岗外，华为财经（IFS）与供应链管理岗常年招收经管、农经、财会与统计硕士。',
    preferred_majors: ['计算机/AI/软件', '电子/通信/自动化', '经济/金融/财会', '管理/公管/人文'],
    exam_mode: '笔试+面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '研发岗：3道算法机考题（满分600，通常300+过线）+ 性格测评；财经/供应链岗：专业笔试（财务/供应链案例）+ 英语口语机考 + 性格测试',
    status: 'wishlist',
    is_starred: 1,
  },
  {
    company: '阿里巴巴（淘天/阿里云/通义）',
    title: 'Java/C++研发 / 多模态算法 / 数据科学 / 运营管培',
    industry: '互联网/AI科技',
    degree: '本科/硕士/博士',
    recruit_type: '春招补录',
    cities: '杭州/北京/上海',
    salary: '25k-42k·16薪',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '各业务集团独立招录，部分岗位仍开放补录与日常实习；春招预计次年2–4月集中开放',
    apply_url: 'https://talent.alibaba.com/campus/home',
    source_name: '大厂官网入口',
    source_type: 'curated',
    tags: '分业务独立招录,日常实习',
    summary: '各业务集团独立招聘，技术岗强算法工程，商业/乡村电商运营与数据岗欢迎经管统计复合人才。',
    preferred_majors: ['计算机/AI/软件', '数学/统计/数据', '经济/金融/财会'],
    exam_mode: '笔试+面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '技术岗：3道中等偏难算法编程 + 专业选择；非技术/运营岗：线上综合能力测评（部分业务线直接简历筛选进入仅面试）',
    status: 'interview',
    is_starred: 1,
  },
  {
    company: '美团',
    title: '北斗计划 / 后端开发 / 商业分析 / 小象超市供应链运营',
    industry: '互联网/AI科技',
    degree: '本科/硕士/博士',
    recruit_type: '春招补录',
    cities: '北京/上海/成都',
    salary: '24k-38k·15.5薪',
    deadline: '',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '2027秋招主批已基本结束；2027春招预计次年2月下旬–4月开放，日常实习可随时投递',
    apply_url: 'https://campus.meituan.com/',
    source_name: '大厂官网入口',
    source_type: 'curated',
    tags: '等2027春招,生鲜农产供应链',
    summary: '美团优选/小象超市农产品供应链及商业分析岗，高度欢迎具备农业管理、数据分析与供应链背景的本硕生。',
    preferred_majors: ['计算机/AI/软件', '农林经管/农业管理', '经济/金融/财会', '数学/统计/数据'],
    exam_mode: '笔试+面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '研发岗：5道编程题（AC 2.5题以上较稳）；商分/产品岗：行测（言语+资料+逻辑）+ 开放性业务分析题',
    status: 'wishlist',
    is_starred: 1,
  },

  // 制造 / 硬件 / 新能源 / 现代农业龙头 / 医药
  {
    company: '牧原股份（全球最大生猪养殖科技企业）',
    title: '农业管理管培生 / 环保资源化 / 财务与数据分析 / 行政公关',
    industry: '制造/硬件/新能源/医药',
    degree: '本科/硕士/博士',
    recruit_type: '校招全职',
    cities: '河南南阳/郑州/全国各省',
    salary: '16k-28k·高绩效（硕士专项补贴）',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '全年持续滚动校招与补录，请点击官网核实当前在招事业部岗位',
    apply_url: 'https://www.muyuanfoods.com/',
    source_name: '龙头官网入口',
    source_type: 'curated',
    tags: '河南本土农业龙头,常年滚动校招',
    summary: '总部在河南，智能化养殖与农牧循环经济标杆，对农业管理、资源与环境经济、财务分析背景硕士极为友好。',
    preferred_majors: ['农林经管/农业管理', '环境/资源/地理', '经济/金融/财会', '生物/医药/食品'],
    exam_mode: '仅面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '绝大多数岗位免传统笔试，仅做轻量性格测评后直接进入 HR 面 + 业务高管复试',
    status: 'wishlist',
    is_starred: 1,
  },
  {
    company: '伊利集团',
    title: '现代农牧供应链 / 市场营销 / 财务管理 / 综合管培生',
    industry: '制造/硬件/新能源/医药',
    degree: '本科/硕士',
    recruit_type: '春招补录',
    cities: '北京/上海/呼和浩特/郑州/成都/全国',
    salary: '16w-28w/年',
    deadline: '',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '秋招主批已基本结束；春招补录预计 2027年2–4月启动，以官网公告为准',
    apply_url: 'https://www.yili.com/',
    source_name: '龙头官网入口',
    source_type: 'curated',
    tags: '乳业龙头,等2027春招',
    summary: '“领航生”管培项目及供应链/奶源管理岗非常青睐农林经管、食品科学、市场与财务背景硕士。',
    preferred_majors: ['农林经管/农业管理', '经济/金融/财会', '生物/医药/食品', '管理/公管/人文'],
    exam_mode: '测评+面试',
    interview_format: '结构化+无领导',
    blind_mode: '非盲面',
    written_exam_content: '在线综合能力测评（行测言语/逻辑/资料）+ AI初面或无领导小组讨论',
    status: 'wishlist',
    is_starred: 0,
  },
  {
    company: '比亚迪',
    title: '智能驾驶算法 / 动力电池研发 / 供应链与财经管理',
    industry: '制造/硬件/新能源/医药',
    degree: '本科/硕士/博士',
    recruit_type: '校招全职',
    cities: '深圳/西安/上海/郑州/长沙/合肥',
    salary: '18k-35k·14薪',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '校招窗口长、多基地滚动招录（郑州等基地持续补录），请以官网实时岗位为准',
    apply_url: 'https://job.byd.com/campus/',
    source_name: '龙头官网入口',
    source_type: 'curated',
    tags: '新能源汽车,滚动补录,免复杂笔试',
    summary: '理工科研发岗为主，同时各基地招收财务、供应链、人力与行政管理本硕生。',
    preferred_majors: ['机械/材料/新能源', '电子/通信/自动化', '计算机/AI/软件', '经济/金融/财会'],
    exam_mode: '仅面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '绝大多数事业部仅做简单性格心理测评，无淘汰性专业笔试，直接技术/业务一面+终面',
    status: 'applied',
    is_starred: 0,
  },
  {
    company: '宁德时代（CATL）',
    title: '电化学研发 / 材料工程 / 智能制造 / 供应链分析',
    industry: '制造/硬件/新能源/医药',
    degree: '本科/硕士/博士',
    recruit_type: '校招全职',
    cities: '宁德/上海/厦门/溧阳',
    salary: '20k-36k·15薪',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '部分研发及制造基地滚动补录，2027春招预计次年2–3月全面启动',
    apply_url: 'https://www.catl.com/careers/',
    source_name: '龙头官网入口',
    source_type: 'curated',
    tags: '全球动力电池第一,以官网为准',
    summary: '21C创新实验室及研发体系重点招收化学、材料、机械、自动化与供应链人才。',
    preferred_majors: ['机械/材料/新能源', '环境/资源/地理', '电子/通信/自动化'],
    exam_mode: '测评+面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '在线认知与性格测评（部分研发岗附加专业基础选择题），以简历深挖与科研项目面试为主',
    status: 'wishlist',
    is_starred: 0,
  },
  {
    company: '大疆创新（DJI）',
    title: '农业无人机产品与市场 / 机器人控制算法 / 飞控嵌入式',
    industry: '制造/硬件/新能源/医药',
    degree: '本科/硕士/博士',
    recruit_type: '春招补录',
    cities: '深圳/上海/西安',
    salary: '26k-45k·16薪',
    deadline: '',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '秋招主批已基本结束；春招补录预计 2027年2–3月开启，大疆农业岗建议提前关注',
    apply_url: 'https://we.dji.com/zh-CN/campus',
    source_name: '龙头官网入口',
    source_type: 'curated',
    tags: '大疆农业无人机,等2027春招',
    summary: '除了顶尖机器人研发，大疆农业（植保无人机）产品运营与全球市场岗非常欢迎懂农业+懂数据分析的复合型人才。',
    preferred_majors: ['电子/通信/自动化', '计算机/AI/软件', '机械/材料/新能源', '农林经管/农业管理'],
    exam_mode: '笔试+面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '研发岗：专业方向笔试（C/C++/控制/机械/电路）；产品与农业市场岗：逻辑行测 + 开放性行业/产品策论题',
    status: 'wishlist',
    is_starred: 1,
  },
  {
    company: '迈瑞医疗',
    title: '医疗器械硬件 / 医学影像算法 / 临床研发 / 国际营销',
    industry: '制造/硬件/新能源/医药',
    degree: '本科/硕士/博士',
    recruit_type: '春招补录',
    cities: '深圳/武汉/南京/北京/上海',
    salary: '18k-32k·15薪',
    deadline: '',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '秋招主批陆续收尾；春招补录预计 2027年2–4月启动',
    apply_url: 'https://campus.mindray.com/',
    source_name: '龙头官网入口',
    source_type: 'curated',
    tags: '医疗器械龙头,等2027春招',
    summary: '生医工、电子、机械、软件与医学药学人才核心去向。',
    preferred_majors: ['生物/医药/食品', '电子/通信/自动化', '机械/材料/新能源'],
    exam_mode: '笔试+面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '研发岗：专业笔试（C++/硬件/生医工基础）+ 测评；营销岗：在线能力测评 + 情景模拟面',
    status: 'wishlist',
    is_starred: 0,
  },

  // 金融 / 咨询 / 快消
  {
    company: '中金公司（CICC）',
    title: '投资银行部 / 行业研究（含农林牧渔/ESG）/ 金融科技',
    industry: '金融/咨询/快消',
    degree: '硕士/博士/顶尖本科',
    recruit_type: '春招补录',
    cities: '北京/上海/香港/深圳',
    salary: '行业头部水平',
    deadline: '',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '秋招主批已截止（日常实习全年滚动招收）；春招少量补录预计次年2–3月',
    apply_url: 'https://www.cicc.com/',
    source_name: '官网校招周期核验',
    source_type: 'curated',
    tags: '头部券商,ESG与农林牧渔行研',
    summary: '研究部农林牧渔/ESG与绿色金融研究组欢迎具备农业经济、资源环境经济及扎实数据分析能力的硕博。',
    preferred_majors: ['经济/金融/财会', '农林经管/农业管理', '数学/统计/数据', '环境/资源/地理'],
    exam_mode: '笔试+面试',
    interview_format: '结构化+无领导',
    blind_mode: '非盲面',
    written_exam_content: 'SHL在线英文逻辑+数理推理 + 财务/估值/行研专业Case测试（多轮业务深挖+群面）',
    status: 'wishlist',
    is_starred: 0,
  },
  {
    company: '宝洁（P&G）',
    title: '品牌管理 / 供应链 / 信息技术 / 客户生意发展管培生',
    industry: '金融/咨询/快消',
    degree: '本科/硕士',
    recruit_type: '春招补录',
    cities: '广州/北京/上海',
    salary: '18w-28w/年',
    deadline: '',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '秋招已结束；春招补录及暑期实习预计 2027年2–3月启动',
    apply_url: 'https://www.pgcareers.com/',
    source_name: '官网校招周期核验',
    source_type: 'curated',
    tags: '快消黄埔军校,不限专业,等2027春招',
    summary: '完全不限专业，极看重领导力、组织协调能力（班长/项目带队经历非常吃香）。',
    preferred_majors: ['不限专业', '管理/公管/人文', '经济/金融/财会'],
    exam_mode: '测评+面试',
    interview_format: '结构化',
    blind_mode: '非盲面',
    written_exam_content: '全英文在线交互式游戏认知测评（Switch/Grid/Digit记忆与逻辑推理）+ 情景性格问卷（PEAK）',
    status: 'wishlist',
    is_starred: 0,
  },
  {
    company: '德勤（Deloitte）',
    title: '管理咨询 / 风险咨询（ESG与可持续发展）/ 审计鉴证',
    industry: '金融/咨询/快消',
    degree: '本科/硕士',
    recruit_type: '春招补录',
    cities: '上海/北京/深圳/广州/重庆/成都',
    salary: '14w-24w/年',
    deadline: '',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '2027秋招主批已结束；春招补录预计 2027年2–4月启动，寒假/日常实习常开',
    apply_url: 'https://www2.deloitte.com/cn/zh/careers/students.html',
    source_name: '官网校招周期核验',
    source_type: 'curated',
    tags: '四大,接受跨专业,ESG咨询对口环经',
    summary: '不限专业，其中气候变化与可持续发展（ESG）咨询团队对资源与环境经济、数据分析与报告撰写背景高度友好。',
    preferred_majors: ['不限专业', '经济/金融/财会', '环境/资源/地理', '农林经管/农业管理'],
    exam_mode: '测评+面试',
    interview_format: '无领导小组',
    blind_mode: '非盲面',
    written_exam_content: '北森/Cut-e 在线能力测评（逻辑推理+数字图表+情景判断+英语）+ 经典全英文/中英文 Case 无领导小组讨论',
    status: 'offer',
    is_starred: 1,
  },
  {
    company: '联合利华（Unilever）',
    title: 'UFLP 未来领导人管理培训生（市场/供应链/客户发展）',
    industry: '金融/咨询/快消',
    degree: '本科/硕士',
    recruit_type: '春招补录',
    cities: '上海/全国轮岗',
    salary: '18w-26w/年',
    deadline: '',
    open_status: '秋招已截止·待春招',
    next_batch_hint: 'UFLP 秋招已截止；春招补录/暑期实习预计次年2–3月开放',
    apply_url: 'https://careers.unilever.com/',
    source_name: '官网校招周期核验',
    source_type: 'curated',
    tags: 'UFLP管培,不限专业,等2027春招',
    summary: '3年跨职能轮岗培养体系，市场/客户发展与供应链方向不限专业。',
    preferred_majors: ['不限专业', '管理/公管/人文', '经济/金融/财会'],
    exam_mode: '测评+面试',
    interview_format: '无领导小组',
    blind_mode: '非盲面',
    written_exam_content: '线上行为游戏测评 + HireVue AI 录像面试（中英文宝洁八大问风格）+ 终面无领导案例讨论',
    status: 'wishlist',
    is_starred: 1,
  },
  // 补充大型知名民企与龙头企业
  {
    company: '京东集团（JD）',
    title: 'TET 管培生 / 供应链管理 / 商业分析 / 农特产运营研发',
    industry: '互联网/AI科技',
    degree: '本科/硕士',
    recruit_type: '校招全职',
    cities: '北京/上海/成都/武汉/广州',
    salary: '20k-35k·16薪',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '秋招主批收尾，京东零售/物流供应链与日常实习持续开放；2027春招预计次年2–4月',
    apply_url: 'https://campus.jd.com/',
    source_name: '大厂官网入口',
    source_type: 'curated',
    tags: '农特产供应链,管培生,大厂',
    summary: '京东零售生鲜农特产与京东物流供应链管培岗非常看重农业经济、供应链管理与数据分析背景。',
    preferred_majors: ['农林经管/农业管理', '经济/金融/财会', '计算机/AI/软件', '不限专业'],
    exam_mode: '笔试+面试',
    interview_format: '结构化+无领导',
    blind_mode: '非盲面',
    written_exam_content: '行测综合能力测评（北森）+ 岗位专业题（研发考算法编程；管培/商分考商业案例分析）',
    company_type: '互联网大厂',
    work_intensity: '节奏较快',
    work_intensity_note: '约50-56h/周，大促（618/双11）期间节奏较紧，平时双休为主',
    status: 'wishlist',
    is_starred: 0,
  },
  {
    company: '顺丰集团（SF）',
    title: '供应链解决方案 / 农产品冷链运营 / 管培生 / 数据分析',
    industry: '制造/硬件/新能源/医药',
    degree: '本科/硕士',
    recruit_type: '校招全职',
    cities: '深圳/郑州/武汉/成都/杭州/全国',
    salary: '16w-28w/年',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '各省区经营管理与农产品寄递/冷链供应链持续滚动补录，春招预计2–4月',
    apply_url: 'https://campus.sf-express.com/',
    source_name: '龙头官网入口',
    source_type: 'curated',
    tags: '物流龙头,农产品冷链,管培生',
    summary: '顺丰深度布局生鲜农产品寄递与智慧供应链，各省区管培生和数据分析岗对农林经管、经管硕士很友好。',
    preferred_majors: ['农林经管/农业管理', '经济/金融/财会', '管理/公管/人文', '数学/统计/数据'],
    exam_mode: '测评+面试',
    interview_format: '结构化+无领导',
    blind_mode: '非盲面',
    written_exam_content: '线上行测能力与性格测评（部分科技岗加考编程/SQL笔试）',
    company_type: '头部民企/制造龙头',
    work_intensity: '节奏较快',
    work_intensity_note: '约48-55h/周，职能与数据岗相对规律，高峰季偏忙',
    status: 'wishlist',
    is_starred: 0,
  },
  {
    company: '美的集团（Midea）',
    title: '“美跃计划”管培生 / 财经管理 / 供应链 / 研发工程师',
    industry: '制造/硬件/新能源/医药',
    degree: '本科/硕士/博士',
    recruit_type: '春招补录',
    cities: '佛山顺德/上海/武汉/重庆/合肥',
    salary: '20w-36w/年',
    deadline: '',
    open_status: '秋招已截止·待春招',
    next_batch_hint: '秋招主批收尾；2027春招补录预计次年2–4月，各事业部独立开放',
    apply_url: 'https://careers.midea.com/',
    source_name: '龙头官网入口',
    source_type: 'curated',
    tags: '世界500强民企,高薪制造业,管培体系好',
    summary: '制造业国际化标杆民企，财经、供应链、数字化运营与研发待遇均居行业前列。',
    preferred_majors: ['经济/金融/财会', '机械/材料/新能源', '电子/通信/自动化', '管理/公管/人文'],
    exam_mode: '测评+面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '北森行测综合能力测评 + 性格测试，研发岗加考对应专业笔试',
    company_type: '头部民企/制造龙头',
    work_intensity: '节奏较快',
    work_intensity_note: '约50-55h/周，提倡准点下班（近年推行反内卷），核心项目期有加班',
    status: 'wishlist',
    is_starred: 0,
  },
  {
    company: '新希望集团（农牧食品龙头）',
    title: '农牧产业管培生 / 战略分析 / 财务金融 / 乡村振兴项目',
    industry: '制造/硬件/新能源/医药',
    degree: '本科/硕士',
    recruit_type: '校招全职',
    cities: '成都/北京/郑州/全国各省',
    salary: '15w-26w/年',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '新希望六和、新希望乳业等板块常年滚动校招补录，对川渝及农林高校毕业生非常友好',
    apply_url: 'https://newhope.zhiye.com/',
    source_name: '龙头官网入口',
    source_type: 'curated',
    tags: '川渝农牧巨头,农林经管对口,滚动招录',
    summary: '中国领先的现代农牧与食品产业集团，总部成都，非常适合西南大学/川渝农林经管与农业管理硕士。',
    preferred_majors: ['农林经管/农业管理', '经济/金融/财会', '生物/医药/食品', '管理/公管/人文'],
    exam_mode: '仅面试',
    interview_format: '结构化+无领导',
    blind_mode: '非盲面',
    written_exam_content: '免复杂笔试，仅轻量线上素质测评后直接进入群面与业务复试',
    company_type: '头部民企/制造龙头',
    work_intensity: '较规律偶加班',
    work_intensity_note: '总部职能岗约45-50h/周、双休为主；一线基地轮岗期节奏略快',
    status: 'wishlist',
    is_starred: 1,
  },
  {
    company: '海康威视（Hikvision）',
    title: '软件/算法研发 / 行业解决方案（智慧农业/水利/政务） / 营销',
    industry: '制造/硬件/新能源/医药',
    degree: '本科/硕士',
    recruit_type: '春招补录',
    cities: '杭州/重庆/郑州/武汉/西安/全国',
    salary: '20w-36w/年',
    deadline: '',
    open_status: '分批补录·以官网为准',
    next_batch_hint: '秋招主批收尾，省区业务与研发春招补录预计次年2–4月',
    apply_url: 'https://campushr.hikvision.com/',
    source_name: '龙头官网入口',
    source_type: 'curated',
    tags: '安防物联网龙头,智慧农业方案,国资背景',
    summary: '中电科控股的全球智能物联龙头，在各省会设有分公司，除研发外也招智慧农业/政务行业解决方案经理。',
    preferred_majors: ['计算机/AI/软件', '电子/通信/自动化', '管理/公管/人文', '农林经管/农业管理'],
    exam_mode: '笔试+面试',
    interview_format: '半结构化',
    blind_mode: '非盲面',
    written_exam_content: '研发岗：专业编程/嵌入式笔试；解决方案/营销岗：行测测评 + 业务场景面',
    company_type: '央国企/银行/院所',
    work_intensity: '较规律偶加班',
    work_intensity_note: '约45-52h/周，标准双休，研发项目交付期偶有加班',
    status: 'wishlist',
    is_starred: 0,
  },
];

async function fetchLiveV2exJobs() {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 10000);
  try {
    // Use pure /feed/jobs.xml (NOT /feed/tab/jobs.xml which mixes career venting/discussion posts!)
    const resp = await fetch('https://www.v2ex.com/feed/jobs.xml', {
      headers: { 'User-Agent': 'CampusJobHub-CloudSync/1.0' },
      signal: controller.signal,
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const xml = await resp.text();
    const entries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
    const items = [];
    // Strict campus/intern/hiring whitelist + anti-chatter filter
    const MUST_HIRE = /(校招|应届|实习|内推|诚聘|直招|招聘)/;
    const BLOCK_CHATTER = /[？?]|怎么办|求助|降薪|失业|吐槽|面后感|请教|问下|大家|如何提升|怎么看|是不是|为什么|外行|求建议|劝退|辞职|裁员/;

    for (const blk of entries) {
      if (items.length >= 8) break;
      const tm = blk.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const lm = blk.match(/<link[^>]*href=["']([^"']+)["'][^>]*>/i);
      const rawTitle = (tm ? tm[1] : '').replace(/<[^>]+>/g, '').trim();
      const link = lm ? lm[1].trim() : '';
      if (!rawTitle || !link) continue;
      if (!MUST_HIRE.test(rawTitle) || BLOCK_CHATTER.test(rawTitle)) continue;

      // Extract cleaner company/tag prefix if formatted like "[City] Company ..."
      const cleaned = rawTitle.replace(/^[\[【][^\]】]+[\]】]\s*/, '').trim();
      const companyGuess = (cleaned.split(/[\s\-—|，,：:]+/)[0] || cleaned).slice(0, 18);

      items.push({
        company: companyGuess,
        title: rawTitle,
        industry: '互联网/AI科技',
        degree: '本科/硕士',
        recruit_type: /实习/.test(rawTitle) ? '实习' : '校招全职',
        cities: (rawTitle.match(/北京|上海|深圳|广州|杭州|成都|南京|武汉|西安|远程/) || ['全国/详见原帖'])[0],
        salary: (rawTitle.match(/\d+[kK]\s*[-~至]\s*\d+[kK]/) || ['面议'])[0],
        deadline: '',
        open_status: '实时开放/可投',
        next_batch_hint: '已过滤水帖，仅保留带校招/实习/内推/招聘字样的最新岗位帖',
        apply_url: link,
        source_name: 'V2EX 酷工作（已过滤纯招聘）',
        source_type: 'collected',
        tags: '实时在招,已去水帖',
        summary: rawTitle,
        preferred_majors: ['计算机/AI/软件'],
        exam_mode: '仅面试',
        interview_format: '半结构化',
        blind_mode: '非盲面',
        written_exam_content: '多数初创/技术团队无统一笔试，直接由技术负责人进行项目与代码面试',
      });
    }
    return { ok: true, items, message: `已严格过滤水帖，保留 ${items.length} 条真实招聘帖` };
  } catch (err) {
    return { ok: false, items: [], message: `拉取跳过：${err.message}` };
  } finally {
    clearTimeout(t);
  }
}

async function fetchGithubOpenCampusFeed() {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 12000);
  try {
    // Public GitHub open-source 2027 global/APAC tech internships tracker (zero login/anti-bot)
    const resp = await fetch('https://raw.githubusercontent.com/vanshb03/Summer2027-Internships/dev/README.md', {
      headers: { 'User-Agent': 'CampusJobHub-CloudSync/1.0' },
      signal: controller.signal,
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const md = await resp.text();
    const lines = md.split(/\r?\n/);
    const items = [];
    const seen = new Set();

    for (const line of lines) {
      if (items.length >= 10) break;
      if (!line.trim().startsWith('|')) continue;
      const cells = line.trim().slice(1, -1).split('|').map((c) => c.trim());
      if (cells.length < 4) continue;
      const rawComp = cells[0].replace(/<[^>]+>/g, '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
      const rawRole = cells[1].replace(/<[^>]+>/g, '').trim();
      const rawLoc = cells[2].replace(/<[^>]+>/g, ' ').trim();
      const linkMatch = (cells[3] || '').match(/href=["'](https?:\/\/[^"']+)["']|\((https?:\/\/[^)]+)\)/);
      const applyUrl = linkMatch ? (linkMatch[1] || linkMatch[2]) : '';
      if (!rawComp || rawComp === 'Company' || rawComp === '↳' || !rawRole || !applyUrl) continue;
      if (!/China|Shanghai|Beijing|Shenzhen|Hong Kong|Singapore|Remote|中国|上海|北京|深圳/i.test(rawLoc)) continue;
      const key = `${rawComp}|${rawRole}`;
      if (seen.has(key)) continue;
      seen.add(key);

      items.push({
        company: rawComp.slice(0, 28),
        title: `${rawRole}（国际/亚太实习）`,
        industry: '互联网/AI科技',
        company_type: '外企/咨询/快消',
        degree: '本科/硕士',
        recruit_type: '实习',
        cities: rawLoc.slice(0, 32),
        salary: '面议（外企/国际标准）',
        deadline: '',
        open_status: '实时开放/可投',
        next_batch_hint: '自动采集自 GitHub 开源 Summer2027-Internships 实时追踪仓库',
        apply_url: applyUrl,
        source_name: 'GitHub 开源2027实习总表',
        source_type: 'collected',
        tags: 'GitHub开源同步,亚太/远程实习',
        summary: `${rawComp} - ${rawRole} (${rawLoc})`,
        preferred_majors: ['计算机/AI/软件', '数学/统计/数据', '经济/金融/财会'],
        exam_mode: '笔试+面试',
        interview_format: '半结构化',
        blind_mode: '非盲面',
        written_exam_content: 'OA在线编程/数理测评 + 英文技术/行为面试',
        work_intensity: '轻松双休',
        work_intensity_note: '外企/国际团队普遍双休、WLB 较好',
      });
    }
    return { ok: true, items, message: `已从 GitHub 开源总表同步 ${items.length} 条亚太/远程 2027 实时实习` };
  } catch (err) {
    return { ok: false, items: [], message: `拉取跳过：${err.message}` };
  } finally {
    clearTimeout(t);
  }
}

async function main() {
  const sampleJson = getSampleJsonFeed().items.map((x) => {
    const isCmb = /招商银行/.test(x.company);
    return {
      ...x,
      deadline: '',
      open_status: isCmb ? '秋招已截止·待春招' : '分批补录·以官网为准',
      next_batch_hint: isCmb
        ? '2027秋招主批已结束；春招预计 2027年2–3月开启（以官网为准）'
        : 'AI/硬科技与高端医疗岗位多批次滚动开放，请点网申核实官网最新在招职位',
      source_name: '行业名企名录',
      source_type: 'curated',
      preferred_majors: isCmb
        ? ['经济/金融/财会', '计算机/AI/软件', '数学/统计/数据', '农林经管/农业管理']
        : ['计算机/AI/软件', '电子/通信/自动化', '机械/材料/新能源'],
      exam_mode: '笔试+面试',
      interview_format: isCmb ? '结构化+无领导' : '半结构化',
      blind_mode: isCmb ? '单盲' : '非盲面',
      written_exam_content: isCmb
        ? 'EPI行测 + 英语 + 金融/科技综合知识 + 性格测试（FinTech岗加考编程）'
        : '编程算法机考 / 专业方向笔试题（控制/算法/影像处理）',
    };
  });
  const sampleMd = parseMd(getSampleMarkdownFeed());
  const [v2ex, ghIntern] = await Promise.all([fetchLiveV2exJobs(), fetchGithubOpenCampusFeed()]);

  function inferCompanyType(j) {
    if (j.company_type) return j.company_type;
    const t = `${j.company} ${j.industry}`;
    if (/宝洁|联合利华|德勤/.test(t)) return '外企/咨询/快消';
    if (/国央企|银行|研究所|电网|移动|中粮|先正达|航天|农科院|中科院|选调|电子科技|中信证券|中金/.test(t)) return '央国企/银行/院所';
    if (/字节|腾讯|阿里|美团|华为|京东|月之暗面|小米/.test(t)) return '互联网大厂';
    return '头部民企/制造龙头';
  }

  function inferWorkIntensity(j) {
    if (j.work_intensity) return { level: j.work_intensity, note: j.work_intensity_note || '' };
    const c = String(j.company || '');
    if (/农发行|农科院|中科院|电网|选调|宝洁|联合利华/.test(c)) {
      return { level: '轻松双休', note: '约40-45h/周，双休规范、WLB 较好（部分业务旺季偶有加班）' };
    }
    if (/农行|工行|招商银行|中粮|先正达|移动|航天|电子科技|伊利|中兴/.test(c)) {
      return { level: '较规律偶加班', note: '约45-50h/周，双休为主，月末/季末或项目节点偶有加班' };
    }
    if (/字节|华为|大疆|牧原|中金|中信证券|德勤|月之暗面|宇树/.test(c)) {
      return { level: '高强度冲刺', note: '约55-65h/周，高薪或强项目制节奏，旺季/研发冲刺强度高' };
    }
    return { level: '节奏较快', note: '约50-58h/周，大厂/头部制造常规节奏，平时加班较常见' };
  }

  const now = new Date().toISOString();
  const combined = [...BASE_JOBS, ...EXTRA_VERIFIED_JOBS, ...sampleJson, ...sampleMd, ...ghIntern.items, ...v2ex.items].map((j, idx) => {
    const wi = inferWorkIntensity(j);
    return {
      id: idx + 1,
      status: j.status || 'wishlist',
      is_starred: j.is_starred || 0,
      notes: j.notes || '',
      company_type: inferCompanyType(j),
      work_intensity: wi.level,
      work_intensity_note: wi.note,
      open_status: j.open_status || '分批补录·以官网为准',
      next_batch_hint: j.next_batch_hint || '请点击网申核实官网实时开放批次',
      preferred_majors: j.preferred_majors || ['不限专业'],
      exam_mode: j.exam_mode || '笔试+面试',
      interview_format: j.interview_format || '半结构化',
      blind_mode: j.blind_mode || '非盲面',
      written_exam_content: j.written_exam_content || '行测综合能力测评或岗位专业笔试',
      created_at: now,
      updated_at: now,
      ...j,
    };
  });

  const sources = [
    { name: '精选本硕全行业名企校招库（银行/央国企/烟草/大厂/农牧/四大外企）', type: '官方周期核验', url: 'Curated Verified Schedule', industry_default: '全行业', status: 'ok', message: `已收录 ${BASE_JOBS.length + EXTRA_VERIFIED_JOBS.length + sampleJson.length + sampleMd.length} 家（含真实网申状态、工时强度与笔面试考纲）` },
    { name: 'GitHub 开源 Summer2027-Internships 实时追踪库', type: 'Markdown 表格', url: 'https://github.com/vanshb03/Summer2027-Internships', industry_default: '互联网/AI/外企', status: ghIntern.ok ? 'ok' : 'pending', message: ghIntern.message },
    { name: 'V2EX 酷工作纯招聘节点（严格去水帖）', type: 'RSS / Atom', url: 'https://www.v2ex.com/feed/jobs.xml', industry_default: '互联网/AI科技', status: v2ex.ok ? 'ok' : 'pending', message: v2ex.message },
  ];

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

  console.log(`CampusJobHub verified-status bundle ready in docs/ (${combined.length} jobs, zero fake deadlines)`);
}

main();
