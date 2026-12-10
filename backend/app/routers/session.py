"""Student lightweight session login/registration router."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter

from app.database import get_connection
from app.schemas import LoginRequest, StudentResponse

router = APIRouter(prefix="/api/session", tags=["session"])


@router.post("/login", response_model=StudentResponse)
def login_student(body: LoginRequest) -> StudentResponse:
    """Bind or create a student record in SQLite by student_id + name."""
    now = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT student_id, name, created_at FROM students WHERE student_id = ?",
            (body.student_id,),
        ).fetchone()

        if existing is None:
            conn.execute(
                "INSERT INTO students (student_id, name, created_at) VALUES (?, ?, ?)",
                (body.student_id, body.name, now),
            )
            conn.commit()
            return StudentResponse(
                student_id=body.student_id,
                name=body.name,
                created_at=now,
            )

        if existing["name"] != body.name:
            conn.execute(
                "UPDATE students SET name = ? WHERE student_id = ?",
                (body.name, body.student_id),
            )
            conn.commit()

        return StudentResponse(
            student_id=existing["student_id"],
            name=body.name,
            created_at=existing["created_at"],
        )
