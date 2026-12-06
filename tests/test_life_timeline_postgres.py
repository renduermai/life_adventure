import os
from pathlib import Path
import socket
import threading
import time
from uuid import uuid4

import pytest
import uvicorn
from playwright.sync_api import expect, sync_playwright

from test_distractions_postgres import notes, task_engine  # noqa: F401

pytestmark = pytest.mark.integration
API = "/api/life-timeline"
ORIGIN = {"Origin": "http://testserver"}


def test_profile_isolation_and_conflict(notes):
    from sqlalchemy import text
    client, sessions, owner, other, _ = notes
    with sessions() as db:
        assert db.execute(text("SELECT relrowsecurity FROM pg_class WHERE oid = 'life_timelines'::regclass")).scalar_one()
    payload = {"revision": 0, "birth": "2000-02-29", "schemes": [], "events": []}
    assert client.put(API, headers=ORIGIN, json=payload).status_code == 200
    assert client.put(API, headers=ORIGIN, json=payload).status_code == 409
    assert client.get(API).json()["data"]["birth"] == "2000-02-29"
    client.cookies.set("camp_session", str(other))
    assert client.get(API).json()["data"] is None
    client.cookies.set("camp_session", str(owner))
    assert client.get(API).json()["revision"] == 1


def test_timeline_canvas_and_events_in_edge(notes):
    client, _, uid, _, app = notes
    names = ["学前", "小学", "初中", "高中", "大学", "工作"]
    starts = ["2000-02-29", "2006-09-01", "2012-09-01", "2015-09-01", "2018-09-01", "2022-07-01"]
    ends = ["2006-08-31", "2012-08-31", "2015-08-31", "2018-08-31", "2022-06-30", None]
    colors = ["#97bfad", "#82a8cb", "#b1a2cb", "#d2a384", "#d8bd7e", "#81b7c2"]
    stages = [{"name": name, "start": start, "end": end, "color": color}
              for name, start, end, color in zip(names, starts, ends, colors)]
    events = [
        {"date": day, "id": str(uuid4()), "title": name, "description": detail,
         "categories": [category], "private": False, "replay": True}
        for day, name, detail, category in (
            ("2016-09-10", "第一次登上舞台", "唱完之后，我记住了那天的掌声。", "highlight"),
            ("2020-04-12", "开始认真记录生活", "原来平常的一天也值得留住。", "insight"),
            ("2024-06-25", "完成自己的第一个作品", "终于把一个想法做成了看得见的东西。", "highlight"),
        )
    ]
    assert client.put(API, headers=ORIGIN, json={
        "revision": 0, "birth": starts[0],
        "schemes": [{"id": str(uuid4()), "name": "人生阶段", "stages": stages}],
        "events": events,
    }).status_code == 200

    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        origin = "http://127.0.0.1:" + str(sock.getsockname()[1])
        server = uvicorn.Server(uvicorn.Config(app, log_level="error", access_log=False))
        thread = threading.Thread(target=lambda: server.run(sockets=[sock]), daemon=True)
        thread.start()
        try:
            for _ in range(100):
                if server.started:
                    break
                time.sleep(.05)
            assert server.started
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel="msedge")
                page = browser.new_page(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("dialog", lambda dialog: dialog.accept())
                page.context.add_cookies([{"name": "camp_session", "value": str(uid), "url": origin}])
                page.goto(origin + "/life-timeline")
                canvas = page.locator("#tl-canvas")
                expect(canvas).to_have_attribute("data-days", "30000")
                expect(page.locator("#tl-glow")).to_be_visible()
                canvas.hover(position={"x": 14, "y": 14})
                expect(page.locator("#tl-tooltip")).to_contain_text("2000-02-29")
                page.mouse.move(1, 1)
                page.locator("#tl-next").click()
                expect(page.locator("#tl-memory")).to_contain_text("第一次登上舞台")
                screenshot_dir = os.getenv("TIMELINE_SCREENSHOTS")
                if screenshot_dir:
                    folder = Path(screenshot_dir)
                    folder.mkdir(parents=True, exist_ok=True)
                    page.locator("#tl-board").screenshot(path=folder / "timeline-desktop.png")
                page.locator("[data-range=current]").click()
                assert int(canvas.get_attribute("data-days")) < 30000
                if screenshot_dir:
                    page.locator("#tl-board").screenshot(path=folder / "timeline-stage.png")
                page.locator("[data-range=recent]").click()
                expect(page.locator("#tl-view-title")).to_contain_text("2015-09-01")
                page.locator("#tl-range-open").click()
                page.locator("#tl-range-form [name=from]").fill("2020-02-28")
                page.locator("#tl-range-form [name=to]").fill("2020-03-01")
                page.locator("#tl-range-form button").click()
                expect(canvas).to_have_attribute("data-days", "3")
                page.locator("[data-range=full]").click()
                expect(canvas).to_have_attribute("data-days", "30000")
                canvas.click(position={"x": 14, "y": 14})
                expect(page.locator("#tl-day-title")).to_have_text("2000-02-29")
                page.locator("#tl-new-event").click()
                page.locator("#tl-event-form [name=title]").fill("隔离库事件")
                page.locator("#tl-event-form button").click()
                expect(page.locator("#tl-day-events")).to_contain_text("隔离库事件")
                page.locator("#tl-day-events").get_by_role("button", name="编辑").click()
                page.locator("#tl-event-form [name=title]").fill("修订后")
                page.locator("#tl-event-form button").click()
                expect(page.locator("#tl-day-events")).to_contain_text("修订后")
                page.reload()
                expect(canvas).to_have_attribute("data-days", "30000")
                canvas.click(position={"x": 14, "y": 14})
                expect(page.locator("#tl-day-events")).to_contain_text("修订后")
                page.locator("#tl-day-events").get_by_role("button", name="删除").click()
                expect(page.locator("#tl-day-events")).to_contain_text("这一天还没有记录")
                page.locator("#tl-new-event").click()
                page.locator("#tl-event-form [name=title]").fill("保留原事")
                page.locator("#tl-event-form button").click()
                page.get_by_role("button", name="现在的我想补充一句话").click()
                page.locator(".tl-reflections textarea").fill("多年后理解")
                page.get_by_role("button", name="保存感悟").click()
                expect(page.locator("#tl-day-events")).to_contain_text("多年后理解")
                if screenshot_dir:
                    page.locator("#tl-day-dialog").screenshot(path=folder / "timeline-reflection.png")
                page.locator("#tl-day-dialog [data-close]").click()
                page.locator("#tl-wishes summary").click()
                page.locator("#tl-wish-add").click()
                page.locator("#tl-event-form [name=title]").fill("无日期的愿望")
                page.locator("#tl-event-form button").click()
                expect(page.locator("#tl-day-events")).to_contain_text("无日期的愿望")
                page.locator("#tl-day-dialog [data-close]").click()
                page.locator("#tl-archive summary").click()
                page.locator("#tl-search").fill("多年后理解")
                expect(page.locator("#tl-archive-list")).to_contain_text("保留原事")
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                if screenshot_dir:
                    page.locator("#tl-board").screenshot(path=folder / "timeline-mobile.png")
                assert not errors, errors
                browser.close()
        finally:
            server.should_exit = True
            thread.join(10)


def test_source_refresh_export_and_ai_draft(notes, monkeypatch):
    from app.modules.ai_gateway.service import AIService
    from app.modules.distractions.models import DistractionNote

    client, sessions, owner, other, _ = notes
    record = client.post("/api/distractions/notes", headers=ORIGIN, json={
        "request_id": str(uuid4()), "content": "第一次记录的理解",
    })
    assert record.status_code == 200
    source_id = record.json()["id"]
    listing = client.get(API + "/sources/distraction").json()
    assert listing["items"][0]["id"] == source_id
    event = {"id": str(uuid4()), "title": "已关联记录", "description": "", "date": None,
             "categories": ["insight"], "source": {"kind": "distraction", "id": source_id}}
    payload = {"revision": 0, "birth": "2000-01-01", "events": [event, {**event, "id": str(uuid4())}], "schemes": []}
    assert client.put(API, headers=ORIGIN, json=payload).status_code == 422
    payload["events"] = [event]
    client.cookies.set("camp_session", str(other))
    assert client.put(API, headers=ORIGIN, json=payload).status_code == 404
    client.cookies.set("camp_session", str(owner))
    saved = client.put(API, headers=ORIGIN, json=payload)
    assert saved.status_code == 200, saved.text
    assert "第一次记录" in saved.json()["references"]["distraction:" + source_id]["label"]
    from uuid import UUID
    with sessions.begin() as db:
        source = db.get(DistractionNote, UUID(source_id))
        source.content = "来源已修改"
    download = client.get(API + "/export/json")
    assert download.json()["references"]["distraction:" + source_id]["label"] == "来源已修改"
    assert download.headers["content-disposition"].endswith(".json")
    assert client.get(API + "/export/csv").text.startswith("\ufeffid,date,precision")
    with sessions.begin() as db:
        from datetime import datetime, timezone
        db.get(DistractionNote, UUID(source_id)).deleted_at = datetime.now(timezone.utc)
    assert client.get(API).json()["references"] == {}

    monkeypatch.setattr(AIService, "generate", lambda *_args, **_kw: {
        "content": {"title": "一段旧记忆", "categories": ["insight"]},
    })
    text = "大概2015年的时候，我第一次认真看漫画。"
    result = client.post(API + "/draft", headers=ORIGIN, json={"text": text, "request_id": str(uuid4())})
    assert result.status_code == 200, result.text
    assert result.json()["precision"] == "year" and result.json()["original_text"] == text
    assert client.get(API).json()["revision"] == 1


def test_real_model_draft_requires_explicit_opt_in(notes, monkeypatch):
    if os.getenv("TIMELINE_AI_LIVE") != "1":
        pytest.skip("Real provider check is opt-in")
    from sqlalchemy import create_engine, select
    from sqlalchemy.orm import Session
    from app.core.config import Settings, postgres_url
    from app.modules.ai_gateway.models import AIConfig

    client, sessions, uid, _, app = notes
    settings = Settings(_env_file=Path("../adventure-camp/.env").resolve())
    engine = create_engine(postgres_url(settings.database_url.get_secret_value()), hide_parameters=True)
    try:
        with Session(engine) as session:
            source = session.scalar(select(AIConfig).where(AIConfig.is_default.is_(True),
                AIConfig.enabled.is_(True), AIConfig.deleted_at.is_(None)).limit(1))
            assert source is not None
            values = {key: getattr(source, key) for key in (
                "base_url", "model_id", "protocol", "encrypted_key", "key_version", "key_mask")}
    finally:
        engine.dispose()
    with sessions.begin() as db:
        db.add(AIConfig(user_id=uid, create_request_id=uuid4(), create_fingerprint="timeline-test",
                        name="时间轴合成测试", is_default=True, **values))
    monkeypatch.undo()
    app.state.settings = settings
    text = "大概2015年，我参加了学校的合成创作示例，第一次对创意写作产生兴趣。"
    response = client.post(API + "/draft", headers=ORIGIN, json={"request_id": str(uuid4()), "text": text})
    assert response.status_code == 200, response.json().get("code")
    actual = response.json()
    assert actual["precision"] == "year" and actual["date"] == "2015-01-01"
    assert actual["title"] and actual["categories"] and actual["original_text"] == text
    assert client.get(API).json()["data"] is None
