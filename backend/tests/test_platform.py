"""Backend integration tests for Biostatistics Lab Phase 1 API."""

from __future__ import annotations

import math
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.database import init_db
from app.main import app


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Create a TestClient backed by an isolated temporary SQLite database."""
    db_file = tmp_path / "test_biostat.db"
    monkeypatch.setenv("BIOSTAT_DB_PATH", str(db_file))
    init_db(db_file)
    with TestClient(app) as test_client:
        yield test_client


def test_health_check(client: TestClient) -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["service"] == "biostatistics-lab-api"


def test_session_login_create_and_update(client: TestClient) -> None:
    resp1 = client.post(
        "/api/session/login",
        json={"student_id": "20240101", "name": "张三"},
    )
    assert resp1.status_code == 200
    s1 = resp1.json()
    assert s1["student_id"] == "20240101"
    assert s1["name"] == "张三"
    assert s1["created_at"]

    # Re-login with updated name preserves created_at and updates name
    resp2 = client.post(
        "/api/session/login",
        json={"student_id": "20240101", "name": "张晓三"},
    )
    assert resp2.status_code == 200
    s2 = resp2.json()
    assert s2["name"] == "张晓三"
    assert s2["created_at"] == s1["created_at"]


def test_labs_catalog(client: TestClient) -> None:
    resp = client.get("/api/labs")
    assert resp.status_code == 200
    labs = resp.json()
    assert len(labs) == 6
    lab_ids = [item["lab_id"] for item in labs]
    assert lab_ids == ["ch02-03", "ch04", "ch05", "ch06", "ch07-08", "ch10-12"]


def test_ch06_deterministic_and_unique_per_student(client: TestClient) -> None:
    r_a1 = client.get("/api/labs/ch06/dataset", params={"student_id": "20240101"})
    r_a2 = client.get("/api/labs/ch06/dataset", params={"student_id": "20240101"})
    r_b = client.get("/api/labs/ch06/dataset", params={"student_id": "20240102"})

    assert r_a1.status_code == 200
    assert r_a2.status_code == 200
    assert r_b.status_code == 200

    d_a1 = r_a1.json()
    d_a2 = r_a2.json()
    d_b = r_b.json()

    # Same student_id => exact same data and seed
    assert d_a1 == d_a2
    # Different student_id => different seed and rows
    assert d_a1["seed_hex"] != d_b["seed_hex"]
    assert d_a1["rows"] != d_b["rows"]

    # Verify ANOVA decomposition math consistency
    summary = d_a1["summary"]
    assert summary["df_between"] == 3
    assert summary["df_within"] == 20
    assert summary["df_total"] == 23
    assert math.isclose(
        summary["ss_between"] + summary["ss_within"],
        summary["ss_total"],
        rel_tol=1e-3,
        abs_tol=1e-2,
    )
    assert math.isclose(
        summary["ms_between"] / summary["ms_within"],
        summary["f_value"],
        rel_tol=1e-3,
        abs_tol=1e-2,
    )


def test_ch06_levene_and_multiple_comparison_letters_consistency(
    client: TestClient,
) -> None:
    """Verify Levene test, LSD/Duncan LSR(2)==LSD, and letter display mathematical soundness."""
    for sid in ["20240101", "20240102", "20240103", "20240999"]:
        resp = client.get("/api/labs/ch06/dataset", params={"student_id": sid})
        assert resp.status_code == 200
        summary = resp.json()["summary"]

        levene = summary["levene_test"]
        assert 0.0 <= levene["p_value"] <= 1.0
        assert levene["homogeneous"] == (levene["p_value"] >= 0.05)

        mc = summary["multiple_comparisons"]
        assert len(mc["duncan_table"]) == 3
        # Fundamental identity: Duncan LSR(p=2) == LSD
        assert math.isclose(mc["duncan_table"][0]["lsr_05"], mc["lsd_05"], abs_tol=1e-3)
        assert math.isclose(mc["duncan_table"][0]["lsr_01"], mc["lsd_01"], abs_tol=1e-3)

        # Verify CLD letter sharing matches pairwise significance for EVERY pair
        for pair in mc["pairwise"]:
            ka, kb = pair["key_a"], pair["key_b"]
            lsd_a = set(mc["lsd_letters"][ka]["lower"])
            lsd_b = set(mc["lsd_letters"][kb]["lower"])
            assert bool(lsd_a & lsd_b) == (pair["lsd_sig"] == "ns")

            dun_a = set(mc["duncan_letters"][ka]["lower"])
            dun_b = set(mc["duncan_letters"][kb]["lower"])
            assert bool(dun_a & dun_b) == (pair["duncan_sig"] == "ns")


def test_ch08_deterministic_dataset(client: TestClient) -> None:
    r1 = client.get("/api/labs/ch08/dataset", params={"student_id": "20240208"})
    r2 = client.get("/api/labs/ch08/dataset", params={"student_id": "20240208"})
    r3 = client.get("/api/labs/ch08/dataset", params={"student_id": "20240209"})

    assert r1.status_code == 200
    assert r1.json() == r2.json()
    assert r1.json()["rows"] != r3.json()["rows"]
    assert len(r1.json()["rows"]) == 12
    assert -1.0 <= r1.json()["summary"]["r"] <= 1.0
    assert "chi_square" in r1.json()["summary"]


@pytest.mark.parametrize("lab_id", ["ch02-03", "ch04", "ch05", "ch07-08", "ch10-12"])
def test_all_other_labs_deterministic_and_unique(
    client: TestClient, lab_id: str
) -> None:
    r1 = client.get(f"/api/labs/{lab_id}/dataset", params={"student_id": "20240101"})
    r2 = client.get(f"/api/labs/{lab_id}/dataset", params={"student_id": "20240101"})
    r3 = client.get(f"/api/labs/{lab_id}/dataset", params={"student_id": "20240109"})

    assert r1.status_code == 200
    assert r1.json() == r2.json()
    assert r1.json()["seed_hex"] != r3.json()["seed_hex"]
    assert r1.json()["rows"] != r3.json()["rows"]


def test_ch10_12_ancova_reduces_error_ms(client: TestClient) -> None:
    resp = client.get("/api/labs/ch10-12/dataset", params={"student_id": "20240101"})
    assert resp.status_code == 200
    summary = resp.json()["summary"]
    assert summary["ancova"]["ms_err"] < summary["raw_anova"]["ms_err"]
    assert summary["error_reduction_pct"] > 0


def test_unknown_lab_returns_404(client: TestClient) -> None:
    resp = client.get("/api/labs/ch99/dataset", params={"student_id": "20240101"})
    assert resp.status_code == 404


def test_submission_and_teacher_records(client: TestClient) -> None:
    client.post(
        "/api/session/login",
        json={"student_id": "20240101", "name": "张三"},
    )
    client.post(
        "/api/session/login",
        json={"student_id": "20240102", "name": "李四"},
    )

    sub1 = client.post(
        "/api/labs/ch06/submit",
        json={
            "student_id": "20240101",
            "payload": {"f_input": 6.42, "decision": "reject_h0"},
            "score": 90,
            "max_score": 100,
        },
    )
    assert sub1.status_code == 200
    assert sub1.json()["student_name"] == "张三"

    sub2 = client.post(
        "/api/labs/ch06/submit",
        json={
            "student_id": "20240102",
            "payload": {"f_input": 3.15, "decision": "fail_to_reject"},
            "score": 85,
            "max_score": 100,
        },
    )
    assert sub2.status_code == 200

    # Student-specific query
    s1_subs = client.get("/api/submissions", params={"student_id": "20240101"}).json()
    assert len(s1_subs) == 1
    assert s1_subs[0]["score"] == 90

    # Teacher query returns all records with student names
    teacher_recs = client.get("/api/teacher/records").json()
    assert len(teacher_recs) == 2
    returned_ids = {rec["student_id"] for rec in teacher_recs}
    assert returned_ids == {"20240101", "20240102"}
    assert all(rec["student_name"] in {"张三", "李四"} for rec in teacher_recs)
