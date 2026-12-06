from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_resonance_welcome_then_board():
    with TestClient(create_app(Settings(_env_file=None))) as client:
        welcome = client.get("/shining-memories/resonance")
        assert welcome.status_code == 200
        assert "点击开始" in welcome.text
        assert "结识的精神导师、朋友搭子" in welcome.text
        assert 'id="resonance-board"' not in welcome.text
        assert welcome.text.index("/shining-memories/friends") < welcome.text.index(
            "/shining-memories/resonance"
        ) < welcome.text.index("/shining-memories/items")
        board = client.get("/shining-memories/resonance?start=true")
        assert board.status_code == 200
        assert "相处时如何避免伤害" in board.text
        assert 'class="resonance-tip"' not in board.text
