
# Personal AI Life OS 可视化设计

[项目首页](../../README.md) · [下一阶段](../NEXT_STAGE_PLAN.md) · [现状核验](../SYSTEM_ARCHITECTURE.md) · [可操作的 HTML 交互原型](../diagrams/sources/prototype.html)

新版 PNG 为 README 的展示资源。五张参考图用于核对版式，所有图内组件重新绘制。设备、健康首页及问卷采用虚构数据，静态预览中的按钮和表单仅展示状态。HTML 交互原型可下载后本地打开。

## 图表与实际预览

下表每张 PNG 均已在 Edge 以 980 CSS px 画布和 2 倍像素密度导出、打开检查，源页面也以 390 px 视口检查了横向溢出。静态长图在窄屏上会按比例缩小，可打开独立图片放大。

| 图表 | PNG | 参考图与预览核对结果 |
| --- | --- | --- |
| 产品全景 | [01](exports/png/01-product-overview.png) | A。保留四张入口卡、纵向五层、3×3 功能区、紫色认知与绿色健康；增加实线／虚线状态 |
| 一句话更新多个区域 | [02](exports/png/02-one-sentence-demo.png) | 虚构原文、拆解、四类去向和逐项回执 |
| 多设备统一接入 | [03](exports/png/03-mobile-watch-architecture.png) | B。保留手机、表带、表冠及蓝／绿操作色，从互联网延伸至接收与 AI 分发 |
| 手机与手表输入 | [04](exports/png/04-mobile-watch-mockup.png) | B。以同样的设备组件增加听写、确认、接收三态 |
| AI 分发与执行 | [05](exports/png/05-ai-routing-flow.png) | 核对合法执行、待确认和单项失败三类结果 |
| 健康六模块 | [06](exports/png/06-health-overview.png) | 六个模块及健康档案、反馈，呼应健康首页视觉 |
| 健康首页 | [07](exports/png/07-health-dashboard-mockup.png) | C。三列指标、寄语、折叠按钮、黄日历。补齐营养、就医、过敏和报告入口。对齐 2026 年 12 月星期，13 处高亮与计数一致 |
| 健康 Agent | [08](exports/png/08-health-agent-flow.png) | D。纵向整宽卡、3×3 来源、2×2 结果；增加紧急就医分支和邮箱核对 |
| 动态问卷 | [09](exports/png/09-health-questionnaire-mockup.png) | E。四段表单、深色单选和多选、3/5 滑块与对齐刻度；补齐提交和跳过 |
| 健康档案与证据 | [10](exports/png/10-health-memory-architecture.png) | 私有图像、结构化档案、证据与报告回流 |
| AI 和程序职责 | [11](exports/png/11-soft-hard-constraints.png) | 软硬约束并列，执行、确认和失败分支呈现 |
| 邮件与提醒 | [12](exports/png/12-email-reminders-flow.png) | 三种触发方式、用途授权、去重、失败反馈 |
| 产品路线图 | [13](exports/png/13-roadmap.png) | 现有系统、下一步、健康档案、健康 Agent 与长期设备方向 |
| 五层最终架构 | [14](exports/png/14-final-life-os-architecture.png) | A。复用同一组件，保留感知至反馈的完整层级 |

对应参考图文件名为 A `01-life-os-architecture.png`，B `02-mobile-watch-entry.png`，C `03-health-dashboard.png`，D `04-health-agent-workflow.png`，E `05-health-questionnaire.png`。示例中的设备外观为自行绘制的示意，卡片宽高、标题与补充信息按 README 画布调整。

## 重新导出

[版式与文案](sources/plates.mjs) · [组件与自绘线性 SVG 图标](components/kit.mjs) · [共享 CSS](styles/kit.css) · [静态 HTML 构建器](render/build.mjs) · [Playwright 导出器](render/render.py)。此前的 [自包含 SVG、Mermaid 逻辑源稿和 HTML 交互原型](../diagrams/README.md) 亦可查阅。最新版的整图源文件为 HTML/CSS 组件，矢量图标已内联，导出 PNG 不依赖远程资源。

运行需要 Node.js 和能导入 Playwright 的 Python。若现有浏览器测试环境已安装 Playwright，可直接使用。以下 Windows 命令从仓库根目录运行。

~~~powershell
# 使用本机已安装的 Microsoft Edge
.\.venv\Scripts\python.exe docs/visuals/render/render.py --channel msedge
# 单图重建
.\.venv\Scripts\python.exe docs/visuals/render/render.py 07-health-dashboard-mockup --channel msedge
# 输出独立 HTML，可用浏览器打开进行编辑预览
node docs/visuals/render/build.mjs .\visual-preview 07-health-dashboard-mockup
~~~

其他环境可在独立虚拟环境安装 Playwright 并执行 `python -m playwright install chromium`，随后运行导出脚本时省略 `--channel msedge`。没有新增业务依赖。渲染优先选用 Microsoft YaHei / Noto Sans CJK SC / PingFang SC，需在本机提供可用中文字体。
