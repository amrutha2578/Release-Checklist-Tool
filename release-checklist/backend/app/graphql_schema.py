from datetime import datetime, timezone
from uuid import UUID
import strawberry
from sqlalchemy import select
from sqlalchemy.orm import Session
from .models import Release
from .checklist import STEPS, STEP_IDS, release_status

@strawberry.type
class StepType:
    id: str
    label: str

@strawberry.type
class ReleaseType:
    id: strawberry.ID
    name: str
    date: datetime
    additional_info: str | None
    completed_steps: list[str]
    status: str
    created_at: datetime
    updated_at: datetime

@strawberry.input
class CreateReleaseInput:
    name: str
    date: datetime
    additional_info: str | None = None

@strawberry.input
class UpdateReleaseInput:
    name: str | None = None
    date: datetime | None = None
    additional_info: str | None = None


def to_type(item: Release) -> ReleaseType:
    completed = item.completed_steps or []
    return ReleaseType(id=strawberry.ID(str(item.id)), name=item.name, date=item.date,
        additional_info=item.additional_info, completed_steps=completed,
        status=release_status(completed), created_at=item.created_at, updated_at=item.updated_at)

@strawberry.type
class Query:
    @strawberry.field
    def releases(self, info) -> list[ReleaseType]:
        db: Session = info.context["db"]
        rows = db.scalars(select(Release).order_by(Release.date.asc())).all()
        return [to_type(row) for row in rows]

    @strawberry.field
    def release(self, info, id: strawberry.ID) -> ReleaseType | None:
        db: Session = info.context["db"]
        item = db.get(Release, UUID(str(id)))
        return to_type(item) if item else None

    @strawberry.field
    def checklist_steps(self) -> list[StepType]:
        return [StepType(**step) for step in STEPS]

@strawberry.type
class Mutation:
    @strawberry.mutation
    def create_release(self, info, input: CreateReleaseInput) -> ReleaseType:
        db: Session = info.context["db"]
        name = input.name.strip()
        if not name:
            raise ValueError("Release name is required")
        item = Release(name=name, date=input.date, additional_info=input.additional_info, completed_steps=[])
        db.add(item); db.commit(); db.refresh(item)
        return to_type(item)

    @strawberry.mutation
    def update_release(self, info, id: strawberry.ID, input: UpdateReleaseInput) -> ReleaseType:
        db: Session = info.context["db"]
        item = db.get(Release, UUID(str(id)))
        if not item:
            raise ValueError("Release not found")
        if input.name is not None:
            if not input.name.strip(): raise ValueError("Release name cannot be empty")
            item.name = input.name.strip()
        if input.date is not None: item.date = input.date
        if input.additional_info is not None: item.additional_info = input.additional_info
        db.commit(); db.refresh(item)
        return to_type(item)

    @strawberry.mutation
    def set_step(self, info, id: strawberry.ID, step_id: str, completed: bool) -> ReleaseType:
        db: Session = info.context["db"]
        item = db.get(Release, UUID(str(id)))
        if not item: raise ValueError("Release not found")
        if step_id not in STEP_IDS: raise ValueError("Unknown checklist step")
        current = set(item.completed_steps or [])
        if completed: current.add(step_id)
        else: current.discard(step_id)
        item.completed_steps = [step["id"] for step in STEPS if step["id"] in current]
        db.commit(); db.refresh(item)
        return to_type(item)

    @strawberry.mutation
    def delete_release(self, info, id: strawberry.ID) -> bool:
        db: Session = info.context["db"]
        item = db.get(Release, UUID(str(id)))
        if not item: return False
        db.delete(item); db.commit()
        return True

schema = strawberry.Schema(query=Query, mutation=Mutation)
