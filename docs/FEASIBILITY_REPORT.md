# 最低成本可行性

## 设备入口

| 方式 | 起步方式 | 优点与待验证 |
| --- | --- | --- |
| iPhone 快捷指令 | 听写、显示文本供修改、确认后 POST HTTPS，再查询回执 | 首选。可用现有系统界面，降低多端维护。不同地区的网络和模型可达性、令牌安全存放以及 Watch 动作必须实测 |
| iPhone 网页入口 / PWA | 小表单、系统键盘听写、加到主屏 | 复用网站认证与浏览器 UI。需 HTTPS 与适配 iOS Safari。后台、离线和通知另验 |
| 原生 iOS / watchOS | 等快捷指令实测发现缺口后评估 | 适用于定制 Watch 和 HealthKit。签名、分发和设备权限有新增维护成本 |

[Apple Watch 快捷指令](https://support.apple.com/en-ca/guide/shortcuts/-apd5888b0858/ios) · [开发者账号](https://developer.apple.com/help/account/basics/about-your-developer-account) · [HealthKit 授权](https://developer.apple.com/documentation/HealthKit/authorizing-access-to-health-data)

## 常驻后端与邮件

已验证的域名和数据库范围见 [核验矩阵](SYSTEM_ARCHITECTURE.md)。现有 Windows 本机入口适合开发，并不提供关机后的公网入口。优先调查已有可用的常驻环境，原 FastAPI 作为单一服务。若尚无可复用主机，免费托管仅用于验证冷启动与接收，长时任务要验证超时和重试。稳定服务可能带来常驻计算、数据库、对象存储、网络流量和模型费用。Render 免费服务有不活跃休眠，Supabase 免费项目可能因低活动暂停。以实测账户方案为准。

邮件先做网页预览及手动测试，确认需求后评估合适额度。可评估 Resend 免费额度及发送域验证，或已有邮件能力。调度用现有常驻服务/平台定时器推动服务端任务，按用户、任务类型、目标本地日期生成幂等键。GitHub Actions 定时可延迟，不承担紧急提醒或需要准点的发送。长时健康作业与报告渲染可后续再加队列。本阶段不采购服务。

[Render 部署](https://render.com/docs/your-first-deploy) · [Supabase 免费暂停说明](https://supabase.com/docs/guides/platform/free-project-pausing) · [Resend 定价](https://resend.com/pricing) · [GitHub 调度限制](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

## 可由 Codex 完成及需要用户参与

Codex 可独立推进 API 与模型契约、部署文档、合成数据回放、安全测试和前端流程。用户需确认目标主机和账号授权，操作 iPhone/Watch 真机及蜂窝网络，验证私人邮箱、通知时区和同意范围。最终公网验收在本机关闭后从外网用合成账户验证完成。健康风险指引和真实病例评测需要专业审核。

[下一阶段路线](NEXT_STAGE_PLAN.md) · [邮件流程图](diagrams/svg/12-email-reminders-flow.svg)
