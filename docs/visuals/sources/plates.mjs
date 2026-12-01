
import { icon,header,tile,grid,card,connect,stacked,group,route,prototype,phone,devicePair,arrow } from '../components/kit.mjs';

const modules = [
  ['flag','主线与副本'],['compass','人生运行系统'],['chart','启动状态'],
  ['cloud','杂念区'],['books','藏经阁'],['spark','闪光的回忆'],
  ['gem','灵石区'],['heart','心愿单'],['pulse','健康系统','规划','health'],
];
function architecture(final = false) {
  return `<p class="caption">人生冒险系统 · ${final ? '五层最终产品架构' : '长期产品架构'}</p>` + connect(
    grid(4,[['phone','iPhone','规划'],['watch','Apple Watch','规划'],['screen','电脑网页','现有本机入口'],['file','图片与报告','私有图片已接入 · 健康报告规划']].map((row,index)=>[row[0],row[1],row[2],index < 2 ? 'card planned' : 'card'])),
    card('感知层 · 统一信息入口','语音、文字、图片、体检报告与经授权的设备数据','planned'),
    card('认知层 · AI 人生总管','理解意图 · 匹配历史 · 分析状态 · 提出分发建议','planned ai purple','brain'),
    group('执行层 · 人生功能区',grid(3,modules),'center'),
    card('记忆层 · Supabase','现有任务、经历、关系及私有图片 · 健康档案与随身原文留存为规划','memory','db'),
    card('反馈层','现有网页看板 · AI 健康报告、邮件提醒与随身反馈为规划','planned'),
  ) + `<p class="legend"><span>实线 · 现有能力或可复用组件</span>　<span>虚线／规划标签 · 待实现能力</span></p>`;
}
function mobileArchitecture() {
  return header('跨设备随身入口',prototype) + connect(
    devicePair(),
    `<div class="internet">${icon('globe')}<h2>互联网</h2><small>Wi-Fi / 移动网络 · HTTPS</small></div>`,
    card('独立域名 · 云端接收接口','复用现有 FastAPI，先校验身份并保存原文','planned'),
    card('AI 分发与程序执行','匹配历史、展示操作预览、返回已接收与处理结果','planned ai','brain'),
  );
}
function mobileMockup() {
  return header('从说话到接收回执',prototype) + stacked(devicePair(),group('iPhone 的三个交互状态',
    `<div class="grid cols3 devices">${[['listen','开始说话'],['confirm','文字确认'],['done','接收成功']].map(([state,title])=>`<figure>${phone(state)}<figcaption>${title}</figcaption></figure>`).join('')}</div>`
  ),card('Apple Watch 状态','麦克风 → 听写确认 → 发送 → 接收回执。听写、联网与表盘触发待真机验证。','planned'));
}
const workoutDays = new Set([2,4,5,8,11,12,15,17,19,22,24,26,28]);
function calendar() {
  // December 1, 2026 is Tuesday. Use Monday as column zero.
  const firstWeekday = (new Date(Date.UTC(2026,11,1)).getUTCDay()+6)%7;
  const days = new Date(Date.UTC(2027,0,0)).getUTCDate();
  return `<div class="calendar">${[...'一二三四五六日'].map(day=>`<div class="weekday">${day}</div>`).join('')}${'<div class="emptyDay"></div>'.repeat(firstWeekday)}${Array.from({length:days},(_,index)=>index+1).map(day=>`<div class="day ${workoutDays.has(day) ? 'activeDay' : ''}">${day}</div>`).join('')}</div>`;
}
function healthDashboard() {
  const metrics = [['BMI','22.4','示例测量值'],['体脂率','17.8%','查看记录趋势'],['骨骼肌量','32.5','kg']];
  return header('健康修炼系统',prototype,'pulse') + stacked(
    `<div class="grid cols3">${metrics.map(([name,value,unit])=>`<div class="metric"><small>${name}</small><strong>${value}</strong><small>${unit}</small></div>`).join('')}</div>`,
    '<section class="card note"><h3>今日身体寄语</h3><p>你的身体管理正在积累成果。去跳舞，穿喜欢的衣服，享受运动带来的自信。继续保持规律饮食、运动和睡眠。</p></section>',
    `<div class="controls"><div class="staticButton">展示完整表格 ﹀</div><div class="staticButton">${icon('image')} 上传报告</div></div>`,
    `<section class="section"><div class="row"><h2>本月运动日历</h2><small>2026 年 12 月 · 示例月份</small></div>${calendar()}<small>已运动 ${workoutDays.size} 天 · 黄色标记运动记录</small></section>`,
    group('调理营养',grid(3,[['mail','每日邮件','待设置'],['clock','上次检查','查看报告与提醒'],['image','舌苔观察','私有图片与历史']])),
    grid(2,[['books','就医及恢复历史','医生建议与用户自述','card'],['shield','慢性问题与过敏源','类型、确诊状态及事件','card']]),
    card('一键 AI 健康报告','根据个人记录辅助整理 · 历史报告 · 确认后发送摘要','health','pulse'),
  );
}
function agentFlow() {
  const archive = ['近期身体指标','长期慢性问题','历史就医记录','类似症状记录','药物与过敏源','舌苔观察历史','营养验血报告','运动与生活','当前用户疑问'];
  return header('一键 AI 健康报告','未来设计 · 辅助分析') + connect(
    card('用户提出健康疑问','示例：为什么最近反复出现某个症状？'),
    group('检索个人健康档案',grid(3,archive.map(name=>['',name])),'center'),
    stacked(card('AI 初步分析与风险筛查','可能原因 · 缺失证据 · 危险信号'),
      '<p class="card warning center"><b>出现危险信号 → 立即提示求助／就医</b> · 无须填问卷，补充时重新筛查</p>'),
    card('动态生成补充问题','无紧急风险时继续 · 单选、多选、滑块、跳过及可选补充'),
    card('综合分析与证据核对','相关个人记录 + 本次回答 + 可验证参考资料'),
    grid(2,[['search','可能原因与依据','','card'],['shield','就医必要性与科室','','card'],['heart','饮食与生活建议','','card'],['chart','运动与观察建议','','card']]),
    card('保存历史报告 · 确认后发送摘要','证据可追溯 · 核对收件地址 · 记录发送状态','memory','mail'),
  );
}
function choices(options,selected,char) {
  return options.map((option,index)=>`<div class="choice"><span class="control ${index===selected?'selected':''}">${index===selected?char:''}</span>${option}</div>`).join('');
}
function questionnaire() {
  return header('AI 补充信息采集','交互演示 · 未来设计 / Prototype') + '<p class="description">为了减少判断偏差，需要进一步了解以下信息。以下为虚构示例数据。</p><br>' +
    `<section class="question"><h3>01. 这种情况持续多久了？</h3>${choices(['不到一天','1–7 天','1–4 周','超过一个月','不确定 / 跳过'],1,'●')}</section>
    <section class="question"><h3>02. 最近是否伴随以下情况？</h3>${choices(['容易疲劳','睡眠质量下降','食欲变化','生活压力增大','以上均无','跳过'],0,'✓')}</section>
    <section class="question"><div class="row"><h3>03. 当前不适程度</h3><b class="muted">3/5</b></div><div class="slider"></div><div class="ticks sliderTicks"><span>跳过</span><span>轻微</span><span>中等</span><span>严重</span></div></section>
    <section class="question"><h3>04. 其他补充信息（选填）</h3><div class="textarea">没有补充信息也可以直接提交。</div></section><div class="row"><small>示例表单 · 仅展示交互</small><span class="staticButton primary">提交补充信息</span></div>`;
}

export const plates = {
  '01-product-overview': ['人生冒险系统产品全景',architecture()],
  '02-one-sentence-demo': ['一句话更新多个区域',header('一句话如何更新多个区域','规划 · 虚构示例') + connect(
    '<div class="quote">今天学懂了置信区间，晚上锻炼了 40 分钟，又有点担心找工作。和老师聊完很开心，找到工作后想买电脑。</div>',
    card('先保存原文，再拆解表达','识别已发生的事实、情绪、互动、未来心愿','ai','brain'),
    grid(2,[['flag','主线进度','追加学习记录','card'],['pulse','健康修炼','保存运动自述（规划）','card'],['cloud','杂念与人生运行','匹配历史，保存本次担忧','card'],['spark','精神导师与心愿','确认人物再追加，按意图记录心愿','card']]),
    card('给出逐项回执','成功、待确认、失败分别显示 · 保留整段原文','memory','check'),
  )],
  '03-mobile-watch-architecture':['多设备统一接入架构',mobileArchitecture()],
  '04-mobile-watch-mockup':['手机与手表输入原型',mobileMockup()],
  '05-ai-routing-flow':['AI 信息分发与程序执行',header('AI 信息分发与程序执行') + connect(
    card('统一接收并保存原文','HTTPS · 身份验证 · 请求编号','memory','db'),
    card('识别意图、检索历史','一个输入可拆为多个事件 · 生成结构化更新建议','ai','brain'),
    card('程序校验','权限 · 字段类型 · 业务规则 · 幂等','planned','shield'),
    grid(3,[['check','合法操作','写入并记录实际变更','card health'],['search','意图不清 / 高风险','待用户确认','card planned'],['clock','单项失败','保留原文、允许重试','card']]),
    card('返回接收和处理状态','状态回执按操作分别呈现','memory'),
  )],
  '06-health-overview':['健康修炼系统总览',header('健康修炼系统总览','六个规划模块','pulse') + connect(
    grid(3,[['chart','身体指标与寄语','记录变化，需确认图片提取','card'],['clock','运动日历','日期、项目、时长','card'],['mail','调理营养','生活提醒、检查、观察','card'],['books','就医与恢复','记录医生建议与个人观察','card'],['shield','慢性问题与过敏源','区分确诊、自述和待确认','card'],['brain','一键 AI 健康报告','检索、风险筛查与补充问题','card health']]),
    card('个人健康档案','结构化数据、私有原图和来源记录 · 经授权访问','memory','db'),
    card('健康报告与反馈','保存历史 · 确认后邮件发送 · 供后续分析检索','planned'),
  )],
  '07-health-dashboard-mockup':['健康首页原型',healthDashboard()],
  '08-health-agent-flow':['健康 Agent 工作流',agentFlow()],
  '09-health-questionnaire-mockup':['动态健康问卷',questionnaire()],
  '10-health-memory-architecture':['健康档案与证据追溯',header('健康档案与证据追溯') + connect(
    grid(2,[['db','结构化健康档案','测量、运动、病史、医生建议','card'],['image','私有图片存储','报告与照片 · 短时授权访问','card']]),
    card('读取与本次问题有关的记录','限定使用范围，记录来源 ID、时间与权限','memory','search'),
    grid(2,[['file','可核对的来源','用户自述、测量、医生结论','card'],['brain','模型推断','推断、反证及不确定性标记','card ai']]),
    card('报告回流长期记忆','归档报告与引用。后续检索继续区分推断和原始事实。','memory','db'),
  )],
  '11-soft-hard-constraints':['AI 与程序的职责边界',header('AI 与程序的职责边界') + connect(
    grid(2,[['brain','AI 软约束','理解表达 · 拆解 · 历史匹配 · 更新建议','card ai'],['shield','程序硬约束','认证 · 字段与业务规则 · 幂等 · 审计','card']]),
    card('检查结构化操作是否可以安全执行','用户授权与目标对象归属由程序检查','planned'),
    grid(3,[['check','执行','合法且已获授权','card health'],['search','确认','低置信度或重要操作','card'],['clock','失败回执','记录失败并允许重试','card']]),
  )],
  '12-email-reminders-flow':['邮件提醒流程',header('邮件提醒流程','规划 · 由用户主动启用') + connect(
    card('灵石区设置私人邮箱','验证收件邮箱，设置开关、时区和提醒周期','planned','mail'),
    grid(3,[['clock','每日总结','按用户设定的本地时间','card'],['pulse','复查提醒','按自定义周期触发','card'],['file','健康报告摘要','核对地址后手动确认','card']]),
    card('发送前复核','授权 · 开关 · 最少必要内容 · 任务去重','planned','shield'),
    card('发送结果与记录','成功、已跳过、待重试及失败状态可见','memory','check'),
  )],
  '13-roadmap':['产品路线图',header('从当前系统到 Personal AI Life OS') + stacked(
    route('check','现有 · 生活管理','现有网页、模块、灵石区 AI、Supabase 档案与私有图片。'),
    route('phone','下一步 · 随身入口','常驻 HTTPS、手机听写、原文回执与一个低风险区域。'),
    route('pulse','规划 · 健康档案','运动日历与身体报告先行，随后加入营养、就医与过敏记录。'),
    route('brain','规划 · 健康 Agent','检索与证据、风险筛查、问卷、历史报告与经确认的邮件。'),
    route('watch','长期 · 多设备感知与反馈','验证 Watch 入口、授权健康数据及主动提醒。'),
  )],
  '14-final-life-os-architecture':['五层最终产品架构',architecture(true)],
};
