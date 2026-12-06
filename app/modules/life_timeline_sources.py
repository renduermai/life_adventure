"""Resolve references without copying other modules' records into the timeline."""
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import select

from app.modules.distractions.models import DistractionNote
from app.modules.library.models import LibraryLink
from app.modules.life_os.models import Message
from app.modules.quests.models import MainQuest
from app.modules.shining_memories.people.models import MemoryPerson, MemoryPersonEvent
from app.modules.shining_memories.wishes.models import MemoryWish
from app.modules.tasks.models import Task


@dataclass(frozen=True)
class Source:
    model: type
    caption: str
    text_field: str
    date_field: str
    path: str
    category: str


SOURCES = {
    "quest": Source(MainQuest, "主线任务", "title", "created_at", "/quests/{id}", "turn"),
    "task": Source(Task, "副本任务", "title", "completed_at", "/tasks/{id}", "highlight"),
    "distraction": Source(DistractionNote, "杂念", "content", "created_at", "/distractions", "insight"),
    "library": Source(LibraryLink, "藏经阁", "description", "created_at", "/library", "insight"),
    "life_os": Source(Message, "人生运行系统", "content", "created_at", "/life-os", "insight"),
    "person": Source(MemoryPersonEvent, "人物交往", "content", "event_date", "/shining-memories/people", "people"),
    "wish": Source(MemoryWish, "心愿单", "name", "created_at", "/shining-memories/wishes", "wish"),
}


def owned_query(source, uid):
    model = source.model
    query = select(model).where(model.user_id == uid)
    if hasattr(model, "deleted_at"):
        query = query.where(model.deleted_at.is_(None))
    if model is Task:
        query = query.where(model.completed_at.is_not(None), model.status == "completed")
    if model is MemoryPersonEvent:
        query = query.join(MemoryPerson, (MemoryPersonEvent.person_id == MemoryPerson.id)
                           & (MemoryPersonEvent.user_id == MemoryPerson.user_id)).where(
            MemoryPerson.deleted_at.is_(None))
    return query


def source_view(db, row, source, zone):
    value = getattr(row, source.date_field)
    if isinstance(value, datetime):
        value = value.astimezone(ZoneInfo(zone)).date()
    path = source.path.format(id=row.id)
    if isinstance(row, MemoryPersonEvent) and db.get(MemoryPerson, row.person_id).kind == "friend":
        path = "/shining-memories/friends"
    return {
        "id": str(row.id), "module": source.caption, "label": getattr(row, source.text_field)[:220],
        "date": value.isoformat() if value and source.model is not MemoryWish else None,
        "path": path, "category": source.category,
    }


def load_references(db, uid, events, zone):
    references = {}
    for kind, source in SOURCES.items():
        ids = {UUID(event["source"]["id"]) for event in events
               if event.get("source") and event["source"]["kind"] == kind}
        if ids:
            references.update({
                f"{kind}:{row.id}": source_view(db, row, source, zone)
                for row in db.scalars(owned_query(source, uid).where(source.model.id.in_(ids)))
            })
    return references
