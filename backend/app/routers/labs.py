"""Lab metadata, deterministic dataset dispatch, and submission routes."""

from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query

from app.database import get_connection
from app.schemas import DatasetResponse, LabMeta, SubmissionCreate, SubmissionRecord
from app.seed_engine import GENERATORS, LABS_CATALOG, generate_dataset

router = APIRouter(prefix="/api", tags=["labs"])


@router.get("/labs", response_model=list[LabMeta])
def list_labs() -> list[LabMeta]:
    """Return metadata for the 6 standardized course experiment slots."""
    return LABS_CATALOG


@router.get("/labs/{lab_id}/dataset", response_model=DatasetResponse)
def get_lab_dataset(
    lab_id: str,
    student_id: str = Query(..., min_length=1, description="学生学号，用于确定性随机种子生成"),
) -> DatasetResponse:
    """Generate deterministic per-student dataset for the requested lab."""
    if lab_id not in GENERATORS:
        raise HTTPException(status_code=404, detail=f"未找到实验模块: {lab_id}")
    return generate_dataset(lab_id=lab_id, student_id=student_id.strip())


@router.post("/labs/{lab_id}/submit", response_model=SubmissionRecord)
def submit_lab(lab_id: str, body: SubmissionCreate) -> SubmissionRecord:
    """Persist a student lab submission to SQLite."""
    if lab_id not in GENERATORS:
        raise HTTPException(status_code=404, detail=f"未找到实验模块: {lab_id}")

    now = datetime.now(timezone.utc).isoformat()
    payload_json = json.dumps(body.payload, ensure_ascii=False)

    with get_connection() as conn:
        student = conn.execute(
            "SELECT student_id, name FROM students WHERE student_id = ?",
            (body.student_id,),
        ).fetchone()

        if student is None:
            fallback_name = (body.student_name or "").strip() or f"学生-{body.student_id}"
            conn.execute(
                "INSERT INTO students (student_id, name, created_at) VALUES (?, ?, ?)",
                (body.student_id, fallback_name, now),
            )
            student_name = fallback_name
        else:
            student_name = student["name"]

        cursor = conn.execute(
            """
            INSERT INTO submissions (student_id, lab_id, payload_json, score, max_score, submitted_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (body.student_id, lab_id, payload_json, body.score, body.max_score, now),
        )
        conn.commit()
        new_id = int(cursor.lastrowid)

    return SubmissionRecord(
        id=new_id,
        student_id=body.student_id,
        student_name=student_name,
        lab_id=lab_id,
        payload=body.payload,
        score=body.score,
        max_score=body.max_score,
        submitted_at=now,
    )


@router.get("/submissions", response_model=list[SubmissionRecord])
def list_student_submissions(
    student_id: str = Query(..., min_length=1, description="按学号筛选提交记录"),
) -> list[SubmissionRecord]:
    """Return submissions for a specific student ordered newest-first."""
    cleaned_id = student_id.strip()
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT s.id, s.student_id, st.name AS student_name, s.lab_id,
                   s.payload_json, s.score, s.max_score, s.submitted_at
            FROM submissions s
            LEFT JOIN students st ON s.student_id = st.student_id
            WHERE s.student_id = ?
            ORDER BY s.submitted_at DESC, s.id DESC
            """,
            (cleaned_id,),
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
