import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from test_distractions_postgres import notes, task_engine  # noqa: F401

pytestmark = pytest.mark.integration
URL = "/api/shining-memories/resonance"
ORIGIN = {"Origin": "http://testserver"}


def test_board_edits_persist_and_remain_private(notes):
    client, sessions, owner, other, app = notes
    initial = client.get(URL).json()
    assert initial["revision"] == 0
    sections = initial["sections"]
    assert len(sections["traits"]) == 7
    sections["traits"][0][0] = "编辑条目"
    sections["traits"].append(["新增条目", "保留依据"])
    sections["care"].pop()
    payload = {"revision": 0, "sections": sections}
    assert client.put(URL, headers={"Origin": "https://invalid.example"}, json=payload).status_code == 403
    saved = client.put(URL, headers=ORIGIN, json=payload)
    assert saved.status_code == 200, saved.text
    assert saved.json() == {"revision": 1, "sections": sections}
    assert client.put(URL, headers=ORIGIN, json=payload).status_code == 409
    revised = client.put(URL, headers=ORIGIN, json=saved.json())
    assert revised.json()["revision"] == 2

    recreated = create_app(Settings(_env_file=None))
    recreated.state.database.sessions = sessions
    recreated.state.database.transaction = app.state.database.transaction
    with TestClient(recreated) as fresh:
        assert fresh.get(URL).status_code == 401
        fresh.cookies.set("camp_session", str(other))
        assert fresh.get(URL).json()["revision"] == 0
        assert fresh.put(URL, headers=ORIGIN, json=saved.json()).status_code == 409
        fresh.cookies.set("camp_session", str(owner))
        assert fresh.get(URL).json() == revised.json()


def test_import_history_is_bounded_and_restores_snapshot(notes, monkeypatch):
    from uuid import uuid4

    from app.modules.ai_gateway.service import AIService

    client, _, owner, other, _ = notes
    import_url = URL + "/import"
    version_url = URL + "/versions"
    outcome = {}

    def fake_model(self, uid, purpose, messages, request_id, **kwargs):
        assert uid == owner and purpose == "memory_resonance_import"
        return {"content": {"changes": [outcome.copy()] if outcome else []}}

    monkeypatch.setattr(AIService, "generate", fake_model)

    def send(message, revision):
        return client.post(import_url, headers=ORIGIN, json={
            "content": message, "revision": revision,
            "request_id": str(uuid4()),
        })

    for index in range(7):
        text = f"新观察{index}：意见不同时，先问清对方的意思。"
        outcome.update(section="details", replace_index=None,
                       cells=[f"新观察{index}", "先问清对方的意思"], source_quote=text)
        response = send(text, index)
        assert response.status_code == 200, response.text
        assert response.json()["changed"]
        if index == 0:
            evicted = client.get(version_url).json()["items"][0]["id"]
    versions = client.get(version_url).json()["items"]
    assert len(versions) == 6 and set(versions[0]) == {"id", "time", "summary"}
    assert "新观察6" in versions[0]["summary"]
    before = client.get(URL).json()

    assert send(text, 7).json()["changed"] is False
    outcome["source_quote"] = "源文本没有写的引用"
    assert send(text, 7).status_code == 502
    assert client.get(URL).json() == before
    assert client.get(version_url).json()["items"] == versions
    assert client.post(f"{version_url}/{evicted}/restore", headers=ORIGIN, json={"revision": 7}).status_code == 404

    oldest = f"{version_url}/{versions[-1]['id']}/restore"
    client.cookies.set("camp_session", str(other))
    assert client.get(version_url).json()["items"] == []
    assert client.post(oldest, headers=ORIGIN, json={"revision": 0}).status_code == 404
    client.cookies.set("camp_session", str(owner))

    edited = before["sections"]
    edited["details"].append(["回退后消失", "这是后续手动编辑"])
    assert client.put(URL, headers=ORIGIN, json=before).status_code == 200
    assert client.post(oldest, headers=ORIGIN, json={"revision": 7}).status_code == 409
    restored = client.post(oldest, headers=ORIGIN, json={"revision": 8}).json()
    assert restored["revision"] == 9
    assert not any("新观察6" in row or "回退后消失" in row for row in restored["sections"]["details"])
    assert any("新观察1" in row for row in restored["sections"]["details"])
    assert client.get(version_url).json()["items"] == versions


def test_import_upgrade_uses_existing_slot(notes, monkeypatch):
    from uuid import uuid4

    from app.modules.ai_gateway.service import AIService

    client, _, _, _, _ = notes
    quote = "朋友先让我完整表达再回应，我愿意主动约下一次。"
    monkeypatch.setattr(AIService, "generate", lambda *args, **kwargs: {"content": {"changes": [{
        "section": "ease", "replace_index": 0, "cells": [quote], "source_quote": quote,
    }]}})
    data = {"revision": 0, "request_id": str(uuid4()), "content": quote}
    response = client.post(URL + "/import", headers=ORIGIN, json=data)
    assert response.status_code == 200, response.text
    assert len(response.json()["sections"]["ease"]) == 4
    assert response.json()["sections"]["ease"][0] == [quote]


def test_live_import_of_synthetic_text(notes, monkeypatch, request):
    import os
    from uuid import uuid4

    from sqlalchemy import create_engine, select
    from sqlalchemy.orm import Session

    from app.core.config import load_settings, postgres_url
    from app.modules.ai_gateway.models import AIConfig, AICallLog

    if os.getenv("RUN_RESONANCE_AI_LIVE") != "1":
        pytest.skip("Live provider check is opt-in")
    client, sessions, uid, _, app = notes
    settings = load_settings()
    engine = create_engine(postgres_url(settings.database_url.get_secret_value()), hide_parameters=True)
    try:
        with Session(engine) as db:
            config = db.scalar(select(AIConfig).where(
                AIConfig.is_default.is_(True), AIConfig.enabled.is_(True),
                AIConfig.deleted_at.is_(None),
            ).limit(1))
            assert config is not None
            values = {key: getattr(config, key) for key in (
                "base_url", "model_id", "protocol", "encrypted_key", "key_version", "key_mask",
            )}
    finally:
        engine.dispose()
    with sessions.begin() as db:
        db.add(AIConfig(user_id=uid, create_request_id=uuid4(), create_fingerprint="test",
                        name="图谱真实模型合成验收", is_default=True, **values))
    monkeypatch.undo()
    app.state.settings = settings
    sample = "在模拟志愿活动中，我们第一次合作就约定：出现排期冲突时，提前一天写明自己能交接的任务。后来三次排期变更都没有彼此责怪。下次面试，我想问：团队如何处理成员提前报告的排期风险？"
    response = client.post(URL + "/import", headers=ORIGIN, json={
        "revision": 0, "request_id": str(uuid4()), "content": sample,
    })
    assert response.status_code == 200, response.json().get("code")
    assert response.json()["changed"]
    assert len(client.get(URL + "/versions").json()["items"]) == 1
    with sessions() as db:
        log = db.scalar(select(AICallLog).where(AICallLog.user_id == uid))
        assert log.status == "succeeded"
        print("LIVE_RESONANCE_USAGE", log.usage)
    from app.modules.shining_memories.people.models import MemoryPerson
    request.addfinalizer(lambda: remove_synthetic_people(sessions, (uid,)))
    with sessions.begin() as db:
        db.add(MemoryPerson(user_id=uid, kind="mentor", name="模拟导师", relationship="模拟关系",
                            precious_moments="课堂讨论结束后，对方把我的反对理由准确复述了一遍，并邀请我指出遗漏。我第一次愿意公开讲出不同意见。",
                            create_request_id=uuid4(), create_fingerprint="test"))
        db.add(MemoryPerson(user_id=uid, kind="friend", name="模拟朋友", relationship="模拟关系", base_location="模拟城市",
                            notes="模拟创作碰到意见不合时，我们轮流替对方总结理由，再各自提出一项折中方案。后来即使保留分歧仍愿意合作。",
                            create_request_id=uuid4(), create_fingerprint="test"))
    history_result = client.post(URL + "/analyze", headers=ORIGIN, json={
        "revision": response.json()["revision"], "request_id": str(uuid4()),
    })
    assert history_result.status_code == 200, history_result.json().get("code")
    assert history_result.json()["source_count"] == 2
    assert history_result.json()["changed"] and history_result.json()["evidence"]
    with sessions() as db:
        history_log = db.scalar(select(AICallLog).where(
            AICallLog.user_id == uid, AICallLog.purpose == "memory_resonance_history",
        ))
        print("LIVE_HISTORY_USAGE", history_log.usage)


def test_analyze_sources_are_owned_verified_and_rechecked(notes, monkeypatch, request):
    import json
    from uuid import uuid4

    from app.modules.ai_gateway.service import AIService
    from app.modules.shining_memories.people.models import MemoryPerson, MemoryPersonEvent

    client, sessions, owner, other, _ = notes
    request.addfinalizer(lambda: remove_synthetic_people(sessions, (owner, other)))
    mentor, friend, stranger, event = [uuid4() for _ in range(4)]
    mentor_text = "讨论前先问彼此是否愿意分享真实感受。"
    friend_text = "把握分歧之后各自保留判断，不急于统一。"
    with sessions.begin() as db:
        for uid, person, kind, content in (
            (owner, mentor, "mentor", mentor_text),
            (owner, friend, "friend", ""),
            (other, stranger, "friend", "这段别人的内容不得发送"),
        ):
            db.add(MemoryPerson(id=person, user_id=uid, kind=kind, name="合成姓名",
                                relationship="合成关系", precious_moments=content,
                                base_location="合成地点" if kind == "friend" else None,
                                create_request_id=uuid4(), create_fingerprint="test"))
        db.flush()
        from datetime import date
        db.add(MemoryPersonEvent(id=event, user_id=owner, person_id=friend, event_date=date(2026, 12, 6),
                                 content=friend_text, is_actual_contact=True, create_request_id=uuid4(),
                                 create_fingerprint="test"))
    invalid = False

    def fake_model(self, uid, purpose, messages, request_id, **kwargs):
        assert uid == owner and purpose == "memory_resonance_history"
        sources = json.loads(messages[1]["content"])["sources"]
        assert {value["text"] for value in sources.values()} == {mentor_text, friend_text}
        by_text = {value["text"]: key for key, value in sources.items()}
        assert "合成姓名" not in messages[1]["content"]
        return {"content": {"changes": [{
            "section": "traits", "replace_index": None,
            "cells": ["允许分歧", "在人际交流中给不同想法留空间"],
            "source_id": by_text[mentor_text] if not invalid else "S999",
            "supporting_source_id": by_text[friend_text],
        }]}}

    monkeypatch.setattr(AIService, "generate", fake_model)
    invalid = True
    analyze = URL + "/analyze"
    request = {"revision": 0, "request_id": str(uuid4())}
    assert client.post(analyze, headers=ORIGIN, json=request).status_code == 502
    assert client.get(URL).json()["revision"] == 0
    invalid = False
    response = client.post(analyze, headers=ORIGIN, json=request)
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["source_count"] == 2
    assert len(result["evidence"]["traits"]["7"]) == 2
    assert client.get(URL + "/versions").json()["items"] == []
    with sessions.begin() as db:
        db.get(MemoryPersonEvent, event).content = "原引用已修改"
    assert "evidence" not in client.get(URL).json()
    result["sections"]["traits"][7][0] = "手动改写"
    saved = client.put(URL, headers=ORIGIN, json={"revision": 1, "sections": result["sections"]})
    assert saved.status_code == 200 and "evidence" not in saved.json()
    client.cookies.set("camp_session", str(other))
    assert "evidence" not in client.get(URL).json()


def remove_synthetic_people(sessions, users):
    from sqlalchemy import delete
    from app.modules.shining_memories.people.models import MemoryPerson, MemoryPersonEvent

    with sessions.begin() as db:
        db.execute(delete(MemoryPersonEvent).where(MemoryPersonEvent.user_id.in_(users)))
        db.execute(delete(MemoryPerson).where(MemoryPerson.user_id.in_(users)))
