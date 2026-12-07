# 产品愿景：
不是开发一个需要用户每天维护的人生管理工具，而是让它逐渐成为一个越来越了解用户的个人贾维斯。

这个项目的三个阶段性价值：
<img width="855" height="354" alt="image" src="https://github.com/user-attachments/assets/6d8331cd-aefc-494e-a37f-42a597cf5563" />



# 人生冒险系统 / Personal AI Life OS

通过一次自然表达，辅助整理任务、经历与生活秩序。**当前是可本机运行的个人工作与成长系统。跨设备统一输入、健康修炼与主动提醒处于规划。**

![产品全景：现有网页与规划跨设备入口通向长期记忆及反馈](docs/visuals/exports/png/01-product-overview.png)

## 为什么做，怎么用

日常一段话常常包含事实、感受和计划。精力有限时，逐页填表很难坚持。**今天**可以登录网页版，管理主副本、补记历练、整理杂念和回忆，并在「人生运行系统」记录近况。**未来**希望用手机或手表先听写并确认，让系统自动提出跨区域的更新建议。

> 未来演示，虚构示例。说「今天学懂置信区间，健身四十分钟，又担心找工作」，系统先保存原文，再分别建议更新学习进展、运动记录和杂念。待确认项与已完成项分别回执。

![一句话分发示例：虚构输入与规划处理回执](docs/visuals/exports/png/02-one-sentence-demo.png)

[现有能力与部署核验](docs/SYSTEM_ARCHITECTURE.md)

## 下一步与最终形态

1. **随身入口（规划）**　先验证常驻 HTTPS 后端和 iPhone 系统听写。用原文接收、低风险分发、操作预览及状态回执完成最小闭环。Watch 真机验证随后进行。[交互设计](docs/MOBILE_WATCH_DESIGN.md) · [设备原型](docs/visuals/exports/png/04-mobile-watch-mockup.png)
2. **健康修炼（规划）**　先覆盖身体指标、运动日历和证据留存。随后评估营养与恢复记录、医生与用户数据区分、动态问卷、辅助报告以及经确认的邮件。[健康设计](docs/HEALTH_SYSTEM_DESIGN.md) · [问卷原型](docs/visuals/exports/png/09-health-questionnaire-mockup.png) · [健康报告流程](docs/AI_HEALTH_AGENT_DESIGN.md)
3. **长期愿景**　设备负责输入和反馈，AI 理解表达，程序校验与执行，云端保存可追溯的个人长期记忆。[五层产品愿景](docs/PRODUCT_VISION.md) · [分阶段路线](docs/NEXT_STAGE_PLAN.md)

[可行性与成本](docs/FEASIBILITY_REPORT.md) · [隐私与评测](docs/PRIVACY_AND_SAFETY.md) · [14 张图表与原型](docs/visuals/README.md)

![规划中的 iPhone 与 Apple Watch 随身入口](docs/visuals/exports/png/03-mobile-watch-architecture.png)

![健康修炼首页设计与虚构数据](docs/visuals/exports/png/07-health-dashboard-mockup.png)

![动态健康问卷表单设计与虚构数据](docs/visuals/exports/png/09-health-questionnaire-mockup.png)

## 版本 2 的新增与调整

### 人生运行系统

- 新增独立的「人生运行系统」，覆盖近况、心理能量和带宽、生活稳定与马斯洛双五层、四色运行模式、日程、问题经验、最低生活保障及环境吸引子。
- 「最近发生」默认显示最新 3 条原文，点「查看更多」展开完整历史。每条可编辑或删除。原文变化时会清理引用它的旧分析和失效的事件依据，可重新分析。
- 近况分析最多参考 20 轮对话。可勾选或全选杂念，正文留空时使用所选杂念作为本轮原文。
- 日常节奏按用户时区显示 24 小时时间线、当前时段和下一锚点。保存场景后收起编辑器，页面隐藏场景版本历史。空白周计划可以示例模板开始。
- 双五层采用阶梯图，可显示最近 1、5、15 或 30 轮分析散点，支持回看依据和记录个人经验。最低保障清单显示完成进度和重启阶段。
- 环境吸引子默认汇总全历史内仍有证据的已识别循环。各循环使用不同颜色，名称标在中心。有近期依据时标出 AI 估计的当前位置。原文按编号核验，某个关联失效时仅跳过该关联。可在本区下拉面板搜索并多选授权杂念，也可按日期分段分析。

详情见 [使用说明](docs/LIFE_OS_USE.md) 和 [交互升级说明](docs/LIFE_OS_INTERACTION_UPGRADE.md)。

### 闪光的回忆

- 在精神导师后新增「朋友搭子」。可记录朋友资料、当前 Base 地和相处事件。点击「重新读取」后，AI 根据记录更新关系五层图与精神共鸣度、人格可信度四象限。
- 五层图每人只在最高编号层显示一个点。四象限需两轴都有依据，纵轴正向竖排。散点可悬停看姓名、点击看依据。相同输入复用分析，模型失败时保留旧结果。
- 新增「幸运值」，按可信度 40%、共鸣度 30%、文字里的相处体验 20%、关系最高层级 10% 计算。分数显示在联系热度后，列表按分数降序。缺少依据时列为待评估。

详情见 [朋友搭子](docs/MEMORY_FRIENDS.md)。

### 人际共鸣图谱

- 「闪光的回忆」新增「人际共鸣图谱」，位于「朋友搭子」之后。点击欢迎页的「点击开始」进入。六个内容板块支持逐条新增、编辑、删除，按账号保存。
- 「粘贴新思考，AI自动更新内容」可导入想法或已有 AI 回答。点击「提交并分析」后，灵石区 AI 按板块归类、合并同义内容。有效导入保留最近 6 个版本，点击「查看介绍」下方的「回退版本」可恢复历史快照。
- 「AI更新关系依据」在确认后读取当前账号的精神导师与朋友搭子资料，单次分析最多使用 30 段近期记录。可展开「交往依据」核对原文。共同特质需两位不同人物的记录支持，失败时保留旧图谱。
- 两个 AI 按钮统一宽高与字号，保留各自原有配色。

### 器灵

- 左侧导航首项。每个功能区先显示一句简介，点击「详情」展开用途、已上线的变化、相关功能和入口。
- 登录后统计近 30 天及累计打开次数，同一账号同一区域 10 分钟内的重复打开只计一次。点击「生成使用提醒」，AI 根据较少打开的功能区给出建议和直达入口。
- 「向器灵提问」可基于已上线功能清单连续追问。问答正文只留在当前页面，刷新或离开后清空。

详情见 [器灵使用说明](docs/ARTIFACT_SPIRIT.md)。

### 灵根

- 输入 AI 新发现、想法或真实经历后，「AI 灵力探查」先把文字按主题分层分点，再逐区分析。未归类片段仍参与分析。顶部显示分析中、失败或成功。
- 展示天赋强度、出现次数和原文依据，也记录捕捉到的信号与关联天赋。不确定是否同义的发现由用户确认归并。重复提交同一原文不重复计数。
- 底层天赋图腾以「认知创造力」为中心，新增节点需有实际记录支持。「心神修炼」展示潜在优势与可能的失控表现。
- 「可能抵达的位置」分为可能职业演化路径和值得长期验证的方向。新证据可更新条目，保留变更历史和可尝试的下一步。旧原文可以单独补充发展分析。
- 原文、天赋、信号、待确认发现、历史记录、图腾分析节点、修炼及发展方向支持编辑和删除。列表使用右侧小号文字操作，删除标红。改动原文后移除失效证据并重新计算次数。

详情见 [灵根使用说明](docs/SPIRIT_ROOT.md)。

## 功能速览

| 功能区 | 用途 |
| --- | --- |
| 营地门牌、角色账号、营地设置 | 仪表盘、登录、时区和外观 |
| 主线任务、副本任务 | 目标、里程碑、任务拆解、状态和手动五色 |
| 专注沙漏、历练手记、成长与奖励 | 专注计时、行动记录、经验及金币流水 |
| 启动状态 | 压力与能量、事项散点、任务建议和 AI 对话 |
| 杂念、藏经阁 | 原文归类、链接书架及复制计数 |
| 闪光的回忆 | 精神导师、朋友搭子、人际共鸣图谱、武器工坊、心愿单。包括权益到期和私有图片 |
| 人生运行系统 | 近况、层次视角、节奏、最低保障与环境吸引子 |
| 灵石区、器灵、灵根 | 模型及 Supabase 配置展示、功能导览与问答、原文证据分析 |
| 数据与恢复 | 业务数据导出与恢复指引 |

## 人生时间轴

在侧栏打开「人生时间轴」，输入出生日期即可查看完整三万天。每个点对应一个公历日。已走过的区域有连续灰色边界，今天以暖金光定位。切换分类或缩放只改变观察方式，事件始终留在原日期。可自愿开启某条回忆的回放，私密事件不会进入回放。下方可查找历史事件、为过去补写感悟、管理未来心愿，也可把自然语言整理成确认后保存的草稿。关联已有记录时可返回来源。数据支持 JSON 和 CSV 导出。页面底部可点击「版本规划」展开或收起 P3 的 Lighthouse 文字规划。

![人生时间轴完整地图和回放，使用合成数据](docs/life-timeline/timeline-desktop.png)

[阶段放大](docs/life-timeline/timeline-stage.png) · [手机点阵](docs/life-timeline/timeline-mobile.png) · [功能说明、跨区数据流与未来 Lighthouse](docs/life-timeline/README.md)

## Windows 安装与启动

项目已在 Windows 和 Python 3.11.9 上验证。应用期望的数据库迁移版本为 `0042_life_timeline`，启动时只检查版本。依赖版本见 `requirements*.txt` 和 `constraints.txt`。

~~~powershell
git clone https://github.com/renduermai/life_adventure.git
Set-Location .\life_adventure
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip --isolated install --index-url https://pypi.org/simple -r requirements.txt
.\.venv\Scripts\python.exe -m pip check
Copy-Item .env.example .env
notepad .env
~~~

按 [恢复指南](docs/RECOVERY.md) 填写本地配置。用项目虚拟环境运行 `python -m alembic current` 和 `python -m alembic heads` 核对版本。只有在确认连接目标并完成备份后，才执行 `python -m alembic upgrade head`。

~~~powershell
.\Start-AdventureCamp.cmd
# 或直接运行 FastAPI
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
~~~

打开 [本地首页](http://127.0.0.1:8000/) 或 [健康检查](http://127.0.0.1:8000/health/ready)。Windows 桌面快捷方式需要在新电脑重新创建。

## 测试、备份与恢复

~~~powershell
.\.venv\Scripts\python.exe -m pip --isolated install --index-url https://pypi.org/simple -r requirements-browser.txt
.\.venv\Scripts\python.exe -m pytest -q
~~~

集成测试需要通过 `TEST_DATABASE_URL` 显式连接可创建隔离 schema 的测试库。浏览器检查可使用本机 Edge。各模块的验证结果和前置条件见 [验收记录](docs/ACCEPTANCE.md) 和 [功能进度](docs/PROGRESS.md)。

GitHub 保存代码、迁移和开发资料。`main` 保留连续版本历史，`1` 和 `2` 分别记录两个代码版本。完整恢复另需 PostgreSQL 数据备份、私有 Supabase Storage 图片及独立备份、服务端配置，以及保存在可信位置的密钥。站内导出仅覆盖部分数据。具体步骤见 [备份与恢复](docs/RECOVERY.md)。

## 联系方式 / Contact

欢迎交流 AI 应用、Agent 工程、数据分析及个人项目。

- 邮箱 / Email：[1124742205@qq.com](mailto:1124742205@qq.com)
- 个人网站 / Website：[myrenduermai.com](https://myrenduermai.com)
