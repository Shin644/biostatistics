"""Teacher overview and submission record query routes."""

from __future__ import annotations

import json

from fastapi import APIRouter

from app.database import get_connection
from app.schemas import SubmissionRecord

router = APIRouter(prefix="/api/teacher", tags=["teacher"])


@router.get("/records", response_model=list[SubmissionRecord])
def get_teacher_records() -> list[SubmissionRecord]:
    """Return all student submissions joined with student names."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT s.id, s.student_id, st.name AS student_name, s.lab_id,
                   s.payload_json, s.score, s.max_score, s.submitted_at
            FROM submissions s
            LEFT JOIN students st ON s.student_id = st.student_id
            ORDER BY s.submitted_at DESC, s.id DESC
            """
        ).fetchall()

    return [
        SubmissionRecord(
            id=row["id"],
            student_id=row["student_id"],
            student_name=row["student_name"],
            lab_id=row["lab_id"],
            payload=json.loads(row["payload_json"]),
            score=row["score"],
            max_score=row["max_score"],
            submitted_at=row["submitted_at"],
        )
        for row in rows
    ]
