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
      deadline: cells[5] || '',
      apply_url: cells[6] || 'https://www.ncss.cn/',
      summary: cells[7] || '',
      recruit_type: '校招全职',
      salary: '面议',
      source_name: '云端开源校招表',
      source_type: 'collected',
      tags: '云端自动同步',
      preferred_majors: isCitic
        ? ['金融/经济/财会', '数学/统计/数据', '管理/法学']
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

// Curated benchmark enterprises with Major Match metadata + Exam/Interview/Blind profiles
const BASE_JOBS = [
  // 国央企 / 银行 / 涉农 / 研究所 / 选调
  {
    company: '中国农业银行（总行/省分行/研发中心）',
    title: '省分行管培生 / 综合业务岗 / 乡村振兴金融 / 金融科技',
    industry: '国央企/银行/研究所',
    degree: '本科/硕士/博士',
    recruit_type: '校招全职',
    cities: '全国各省市（含河南/重庆/北京/上海）',
    salary: '16w-30w/年 + 六险二金',
    deadline: addDays(5),
    apply_url: 'https://career.abchina.com.cn/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '涉农大行,农林经管高度对口,六险二金',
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
    recruit_type: '校招全职',
    cities: '全国各省市',
    salary: '18w-28w/年 + 政策性银行高稳定',
    deadline: addDays(6),
    apply_url: 'https://www.adbc.com.cn/',
    source_name: '内置精选校招名录',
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
    company: '中粮集团（COFCO）',
    title: '农业供应链 / 粮油贸易 / 战略投资 / 综合管理管培生',
    industry: '国央企/银行/研究所',
    degree: '本科/硕士',
    recruit_type: '校招全职',
    cities: '北京/郑州/上海/成都/深圳/全国',
    salary: '18w-32w/年',
    deadline: addDays(9),
    apply_url: 'https://www.cofco.com/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '涉农央企龙头,世界500强,农林经管对口',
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
    company: '中国农业科学院 / 各省农科院',
    title: '农业经济与政策研究 / 科研助理 / 农业规划与评估岗',
    industry: '国央企/银行/研究所',
    degree: '硕士/博士',
    recruit_type: '校招全职',
    cities: '北京/重庆/郑州/南京/成都/长春',
    salary: '15w-28w/年（含事业编/聘用制）',
    deadline: addDays(14),
    apply_url: 'https://www.gaoxiaojob.com/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '科研院所,SSCI论文大加分,农业政策评估',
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
    company: '先正达集团中国（中国中化旗下）',
    title: '现代农业服务（MAP）/ 农业数字化 / 商业管培生',
    industry: '国央企/银行/研究所',
    degree: '本科/硕士',
    recruit_type: '校招全职',
    cities: '北京/上海/郑州/成都/全国农业大省',
    salary: '18w-30w/年',
    deadline: addDays(11),
    apply_url: 'https://www.syngentagroup.cn/',
    source_name: '内置精选校招名录',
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
    company: '中国工商银行（总行及软开/省分行）',
    title: '科技菁英 / 总行与省分行管培生 / 数据分析与风控',
    industry: '国央企/银行/研究所',
    degree: '本科/硕士',
    recruit_type: '校招全职',
    cities: '北京/上海/郑州/重庆/广州/杭州',
    salary: '18w-32w/年 + 完善福利',
    deadline: addDays(4),
    apply_url: 'https://job.icbc.com.cn/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '宇宙第一大行,经管/理工皆可,党员加分',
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
    recruit_type: '校招全职',
    cities: '全国各省市',
    salary: '15w-30w/年',
    deadline: addDays(5),
    apply_url: 'https://zhaopin.sgcc.com.cn/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '央企龙头,全国统一机考,双盲面试',
    summary: '分一批、二批及提前批，专业严格对口统考，电工/计算机/财会/经济学/管理科学与工程为主力招录专业。',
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
    deadline: addDays(18),
    apply_url: 'https://www.ncss.cn/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '党员+班长+奖学金极高匹配,双一流高校',
    summary: '要求中共党员/优秀学生干部/奖学金等条件，西南大学双一流211硕士 + 班长 + 党员 + 农林经管/农业管理背景在河南/重庆/四川/广西定向选调中匹配度极高！',
    preferred_majors: ['农林经管/农业管理', '管理/公管/人文', '经济/金融/财会', '不限专业'],
    exam_mode: '笔试+面试',
    interview_format: '结构化',
    blind_mode: '双盲',
    written_exam_content: '行测（含新增政治理论模块：言语/判断/资料/数量/常识）+ 申论（归纳概括/综合分析/对策/公文/大作文，部分省份单考综合知识）',
    status: 'wishlist',
    is_starred: 1,
  },
  {
    company: '中国航天科技集团',
    title: '总体设计 / 制导控制 / 嵌入式软件 / 仿真算法',
    industry: '国央企/银行/研究所',
    degree: '硕士/博士',
    recruit_type: '校招全职',
    cities: '北京/上海/西安/成都/天津',
    salary: '22w-38w/年 + 落户指标',
    deadline: addDays(16),
    apply_url: 'https://www.iguopin.com/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '国防重点院所,多数免笔试,京沪落户',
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
    recruit_type: '校招全职',
    cities: '北京/苏州/杭州/郑州/重庆/广州',
    salary: '18w-40w/年',
    deadline: addDays(7),
    apply_url: 'https://job.10086.cn/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '央企通信,技术+政企市场双通道',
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
    deadline: addDays(25),
    apply_url: 'https://www.gaoxiaojob.com/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '顶级科研,学术答辩面',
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
    title: '大模型算法 / 后端研发 / 商业分析 / 产品经理（校招）',
    industry: '互联网/AI科技',
    degree: '本科/硕士/博士',
    recruit_type: '校招全职',
    cities: '北京/上海/深圳/杭州',
    salary: '25k-45k·15薪',
    deadline: addDays(3),
    apply_url: 'https://jobs.bytedance.com/campus/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: 'AI大模型,高薪,产品/商分不限专业',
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
    recruit_type: '校招全职',
    cities: '深圳/北京/上海/广州/成都',
    salary: '24k-42k·16薪',
    deadline: addDays(6),
    apply_url: 'https://join.qq.com/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '混元大模型,福利好,产品策划不限专业',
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
    deadline: addDays(14),
    apply_url: 'https://career.huawei.com/reccampportal/portal5/campus-recruitment.html',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '鸿蒙/昇腾,研发+财经供应链双通道',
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
    recruit_type: '校招全职',
    cities: '杭州/北京/上海',
    salary: '25k-42k·16薪',
    deadline: addDays(9),
    apply_url: 'https://talent.alibaba.com/campus/home',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '阿里云,通义千问,业务多面',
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
    recruit_type: '校招全职',
    cities: '北京/上海/成都',
    salary: '24k-38k·15.5薪',
    deadline: addDays(2),
    apply_url: 'https://campus.meituan.com/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '北斗计划,生鲜农产供应链,即将截止',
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
    deadline: addDays(12),
    apply_url: 'https://www.muyuanfoods.com/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '河南本土农业龙头,硕士高薪,农管天选',
    summary: '总部在河南，智能化养殖与农牧循环经济标杆，对农业管理、资源与环境经济、财务分析背景硕士极为友好且晋升快。',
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
    recruit_type: '校招全职',
    cities: '北京/上海/呼和浩特/郑州/成都/全国',
    salary: '16w-28w/年',
    deadline: addDays(13),
    apply_url: 'https://www.yili.com/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '乳业龙头,管培生体系完善,接受农经',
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
    deadline: addDays(10),
    apply_url: 'https://job.byd.com/campus/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '新能源汽车,郑州有大型基地,免复杂笔试',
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
    deadline: addDays(8),
    apply_url: 'https://www.catl.com/careers/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '全球动力电池第一,材料化学高薪',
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
    recruit_type: '校招全职',
    cities: '深圳/上海/西安',
    salary: '26k-45k·16薪',
    deadline: addDays(6),
    apply_url: 'https://we.dji.com/zh-CN/campus',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '大疆农业无人机,硬核工程+涉农市场',
    summary: '除了顶尖机器人研发，大疆农业（植保无人机）产品运营与全球市场岗非常欢迎懂农业+懂数据分析的复合型人才！',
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
    recruit_type: '校招全职',
    cities: '深圳/武汉/南京/北京/上海',
    salary: '18k-32k·15薪',
    deadline: addDays(15),
    apply_url: 'https://campus.mindray.com/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '医疗器械龙头,研发稳健',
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
    recruit_type: '校招全职',
    cities: '北京/上海/香港/深圳',
    salary: '行业头部水平',
    deadline: addDays(5),
    apply_url: 'https://www.cicc.com/',
    source_name: '内置精选校招名录',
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
    recruit_type: '校招全职',
    cities: '广州/北京/上海',
    salary: '18w-28w/年',
    deadline: addDays(13),
    apply_url: 'https://www.pgcareers.com/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: '快消黄埔军校,不限专业,宝洁八大问',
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
    recruit_type: '校招全职',
    cities: '上海/北京/深圳/广州/重庆/成都',
    salary: '14w-24w/年',
    deadline: addDays(19),
    apply_url: 'https://www2.deloitte.com/cn/zh/careers/students.html',
    source_name: '内置精选校招名录',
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
    recruit_type: '校招全职',
    cities: '上海/全国轮岗',
    salary: '18w-26w/年',
    deadline: addDays(2),
    apply_url: 'https://careers.unilever.com/',
    source_name: '内置精选校招名录',
    source_type: 'curated',
    tags: 'UFLP管培,不限专业,即将截止',
    summary: '3年跨职能轮岗培养体系，市场/客户发展与供应链方向不限专业。',
    preferred_majors: ['不限专业', '管理/公管/人文', '经济/金融/财会'],
    exam_mode: '测评+面试',
    interview_format: '无领导小组',
    blind_mode: '非盲面',
    written_exam_content: '线上行为游戏测评 + HireVue AI 录像面试（中英文宝洁八大问风格）+ 终面无领导案例讨论',
    status: 'wishlist',
    is_starred: 1,
  },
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
        preferred_majors: ['计算机/AI/软件'],
        exam_mode: '仅面试',
        interview_format: '半结构化',
        blind_mode: '非盲面',
        written_exam_content: '多数初创/技术团队无统一笔试，直接由技术负责人进行项目与代码面试',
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
  const sampleJson = getSampleJsonFeed().items.map((x) => {
    const isCmb = /招商银行/.test(x.company);
    return {
      ...x,
      source_name: '公开校招 JSON 源',
      source_type: 'collected',
      preferred_majors: isCmb
        ? ['经济/金融/财会', '计算机/AI/软件', '数学/统计/数据', '农林经管/农业管理']
        : ['计算机/AI/软件', '电子/通信/自动化', '机械/材料/新能源'],
      exam_mode: isCmb ? '笔试+面试' : '笔试+面试',
      interview_format: isCmb ? '结构化+无领导' : '半结构化',
      blind_mode: isCmb ? '单盲' : '非盲面',
      written_exam_content: isCmb
        ? 'EPI行测 + 英语 + 金融/科技综合知识 + 性格测试（FinTech岗加考编程）'
        : '编程算法机考 / 专业方向笔试题（控制/算法/影像处理）',
    };
  });
  const sampleMd = parseMd(getSampleMarkdownFeed());
  const v2ex = await fetchLiveV2exJobs();

  const now = new Date().toISOString();
  const combined = [...BASE_JOBS, ...sampleJson, ...sampleMd, ...v2ex.items].map((j, idx) => ({
    id: idx + 1,
    status: j.status || 'wishlist',
    is_starred: j.is_starred || 0,
    notes: j.notes || '',
    preferred_majors: j.preferred_majors || ['不限专业'],
    exam_mode: j.exam_mode || '笔试+面试',
    interview_format: j.interview_format || '半结构化',
    blind_mode: j.blind_mode || '非盲面',
    written_exam_content: j.written_exam_content || '行测综合能力测评或岗位专业笔试',
    created_at: now,
    updated_at: now,
    ...j,
  }));

  const sources = [
    { name: '精选本硕校招名录（含涉农/银行/大厂/选调）+ 公开 JSON 源', type: 'JSON 接口', url: 'Cloud Curated Feed', industry_default: '全行业', status: 'ok', message: `已收录 ${BASE_JOBS.length + sampleJson.length} 条（含完整笔面试考核画像）` },
    { name: '开源校招 Markdown 汇总表', type: 'Markdown 表格', url: 'GitHub Campus Table', industry_default: '国央企/科技/金融', status: 'ok', message: `已解析 ${sampleMd.length} 条` },
    { name: 'V2EX 酷工作公开 RSS', type: 'RSS / Atom', url: 'https://www.v2ex.com/feed/tab/jobs.xml', industry_default: '互联网/AI科技', status: v2ex.ok ? 'ok' : 'pending', message: v2ex.message },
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

  console.log(`CampusJobHub upgraded bundle ready in docs/ (${combined.length} jobs with exam & major-match data)`);
}

main();
