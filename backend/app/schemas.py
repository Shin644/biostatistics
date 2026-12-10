"""Pydantic v2 request and response schemas."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator


class HealthResponse(BaseModel):
    status: str
    service: str


class LoginRequest(BaseModel):
    student_id: str = Field(..., min_length=1, max_length=64)
    name: str = Field(..., min_length=1, max_length=64)

    @field_validator("student_id", "name")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("字段不能为空")
        return cleaned


class StudentResponse(BaseModel):
    student_id: str
    name: str
    created_at: str


class LabMeta(BaseModel):
    lab_id: str
    route: str
    chapter: str
    title: str
    subtitle: str
    status: Literal["ready", "planned"]
    excel_functions: list[str]
    description: str


class DatasetColumn(BaseModel):
    key: str
    label: str
    unit: str | None = None
    align: Literal["left", "right", "center"] = "right"


class ExcelHint(BaseModel):
    label: str
    formula: str
    description: str


class DatasetResponse(BaseModel):
    lab_id: str
    student_id: str
    seed_hex: str
    title: str
    subtitle: str
    columns: list[DatasetColumn]
    rows: list[dict[str, Any]]
    summary: dict[str, Any]
    excel_hints: list[ExcelHint]


class SubmissionCreate(BaseModel):
    student_id: str = Field(..., min_length=1, max_length=64)
    student_name: str | None = Field(default=None, max_length=64)
    payload: dict[str, Any] = Field(default_factory=dict)
    score: float = Field(default=0, ge=0)
    max_score: float = Field(default=100, gt=0)

    @field_validator("student_id")
    @classmethod
    def clean_student_id(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("student_id 不能为空")
        return cleaned


class SubmissionRecord(BaseModel):
    id: int
    student_id: str
    student_name: str | None = None
    lab_id: str
    payload: dict[str, Any]
    score: float
    max_score: float
    submitted_at: str
