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
    client, _, owner, other, _ = notes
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
                page.locator("#tl-day-dialog [data-close]").click()
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                if screenshot_dir:
                    page.locator("#tl-board").screenshot(path=folder / "timeline-mobile.png")
                assert not errors, errors
                browser.close()
        finally:
            server.should_exit = True
            thread.join(10)
