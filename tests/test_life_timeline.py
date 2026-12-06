from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from app.main import create_app
from app.modules.life_timeline import TimelineEdit


def test_page_and_private_data_endpoint():
    with TestClient(create_app(Settings(_env_file=None))) as client:
        page = client.get("/life-timeline")
        assert page.status_code == 200
        assert "人生时间轴" in page.text and 'id="tl-canvas"' in page.text
        assert client.get("/api/life-timeline").status_code == 503


def test_reject_overlapping_stages_but_allow_across_schemes():
    stage = {"name": "合成阶段", "start": "2000-01-01", "end": "2005-01-01", "color": "#abcdef"}
    scheme = {"id": uuid4(), "name": "一", "stages": [stage]}
    payload = {"revision": 0, "birth": "1999-01-01", "events": [], "schemes": [
        scheme, {**scheme, "id": uuid4(), "name": "二"},
    ]}
    assert TimelineEdit.model_validate(payload).total_days == 30000
    scheme["stages"].append({**stage, "start": "2005-01-01"})
    with pytest.raises(ValidationError, match="overlap"):
        TimelineEdit.model_validate(payload)
