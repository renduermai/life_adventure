# 人生时间轴

功能分支以 `8a0bedf` 为可恢复基线，旧工作目录保留原分支及未提交文件。

- 路径 `/life-timeline`。首次使用只需出生日期。年龄区间以公历生日为界，闰日生日在非闰年以 2 月最后一天计算。其他分类的实际日期由用户填写。
- Canvas 2D 绘制完整地图。按行列命中日期，静态点阵与今天及回放标记分层。当前阶段没有结束日期时观察至今天。近期阶段之间的未分段日期保留原位。
- `GET /api/life-timeline` 读取当前用户的配置及用户时区，`PUT` 用版本号保存。Alembic `0042_life_timeline` 新增 `life_timelines`，包含用户外键、修订号和 JSON 文档。不同标签页不会覆盖对方已保存的版本。完整 PostgreSQL 备份涵盖时间轴。
- 回放默认仅使用明确启用且非私密的事件，尊重系统减少动态效果设置。选定日期可新增、编辑、删除事件，缩略地图也支持键盘方向键和 Enter。
- 截图来自真实 Edge 和隔离 PostgreSQL，文字均为合成资料。[桌面与回放](timeline-desktop.png) · [阶段](timeline-stage.png) · [手机](timeline-mobile.png)。
