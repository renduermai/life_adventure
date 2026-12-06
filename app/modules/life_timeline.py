"""Authenticated storage for the life timeline. Calendar points are computed by the client."""
from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
from sqlalchemy import ForeignKey, JSON, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.modules.identity.models import User
from app.modules.shining_memories.people.router import execute, mutation
from app.modules.shining_memories.shared.images import MediaError

router = APIRouter(prefix="/api/life-timeline")
Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Color = Annotated[str, StringConstraints(pattern=r"^#[0-9a-fA-F]{6}$")]
Category = Literal["highlight", "insight", "turn", "people", "daily", "growth", "wish"]
Precision = Literal["day", "month", "year", "age", "stage"]


class Timeline(Base):
    __tablename__ = "life_timelines"

    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    revision: Mapped[int]
    data: Mapped[dict] = mapped_column(JSON)


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Stage(Record):
    name: Label
    start: date
    end: date | None = None
    color: Color


class Scheme(Record):
    id: UUID
    name: Label
    stages: list[Stage] = Field(max_length=80)


class Event(Record):
    id: UUID
    title: Label
    description: str = Field(max_length=2500)
    date: date
    end: date | None = None
    precision: Precision = "day"
    time_label: str = Field(default="", max_length=100)
    categories: list[Category] = Field(min_length=1, max_length=7)
    importance: int = Field(default=3, ge=1, le=5)
    people: str = Field(default="", max_length=200)
    replay: bool = False
    private: bool = True


class TimelineEdit(Record):
    revision: int = Field(ge=0, le=2_147_483_646)
    birth: date
    total_days: int = Field(default=30000, ge=1000, le=60000)
    show_stats: bool = True
    animation: bool = True
    autoplay: bool = True
    schemes: list[Scheme] = Field(max_length=35)
    events: list[Event] = Field(max_length=2000)

    @model_validator(mode="after")
    def ensure_consistency(self):
        if self.birth.year < 1700 or len({scheme.id for scheme in self.schemes}) != len(self.schemes):
            raise ValueError("Invalid birthday or scheme IDs")
        if len({event.id for event in self.events}) != len(self.events):
            raise ValueError("Duplicate event IDs")
        for scheme in self.schemes:
            scheme.stages.sort(key=lambda stage: stage.start)
            previous = None
            for stage in scheme.stages:
                if stage.start < self.birth or (stage.end and stage.end < stage.start):
                    raise ValueError("Invalid stage interval")
                if previous and (previous.end is None or previous.end >= stage.start):
                    raise ValueError("Stage intervals overlap")
                previous = stage
        for event in self.events:
            if (event.date < self.birth or (event.end and event.end < event.date)
                    or (event.precision in {"age", "stage"} and not event.time_label.strip())
                    or len(set(event.categories)) != len(event.categories)):
                raise ValueError("Invalid event date or category")
        return self


def zone_for(db, uid):
    return db.get(User, uid).timezone


@router.get("")
def load(request: Request):
    def read(db, uid):
        row = db.get(Timeline, uid)
        return {"revision": row.revision if row else 0, "data": row.data if row else None,
                "timezone": zone_for(db, uid)}

    return execute(request, read)


@router.put("")
async def save(request: Request):
    def persist(db, uid, form):
        timezone = zone_for(db, uid)
        if form.birth > datetime.now(ZoneInfo(timezone)).date():
            raise MediaError("birth_in_future", "出生日期不能晚于今天。", 422)
        data = form.model_dump(mode="json", exclude={"revision"})
        values = {"revision": form.revision + 1, "data": data}
        if form.revision == 0:
            statement = insert(Timeline).values(user_id=uid, **values).on_conflict_do_nothing(
                index_elements=[Timeline.user_id])
        else:
            statement = update(Timeline).where(
                Timeline.user_id == uid, Timeline.revision == form.revision).values(**values)
        if db.execute(statement.returning(Timeline.revision)).scalar_one_or_none() is None:
            raise MediaError("timeline_conflict", "另一页面更新了时间轴，请刷新后重试。", 409)
        return {**values, "timezone": timezone}

    return await mutation(request, TimelineEdit, persist, max_bytes=2_000_000)
