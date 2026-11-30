"""Tests for keyless startup, missing-key errors, demo mode, fallback guards, and fixture immutability.

Covers: SWR-TEST-001, SWR-TEST-002, SWR-TEST-003, SWR-TEST-004, SWR-TEST-005, SWR-TEST-071.
"""

from __future__ import annotations

import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.providers.sarvam_provider import ProviderError
from tests.conftest import make_settings, make_test_app, sample_extraction_dict


def test_keyless_startup_and_health_check() -> None:
    """SWR-TEST-001: Keyless startup succeeds and reports configured=false without exposing secrets."""
    app, _, _, _ = make_test_app(settings=make_settings())
    with TestClient(app) as client:
        resp = client.get("/api/health")

    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "success"
    assert body["error"] is None
    data = body["data"]
    assert data["service"] == "swararx-backend"
    assert data["process_status"] == "ok"
    assert data["storage"] == "in_memory"
    assert data["providers"] == {
        "sarvam_configured": False,
        "groq_configured": False,
        "sarvam_model": "dictate-v1",
        "groq_model": "openai/gpt-oss-20b",
    }


def test_placeholder_keys_treated_as_unconfigured() -> None:
    """SWR-TEST-001/002: Placeholder `replace-with-*` and whitespace keys report configured=false."""
    cfg = make_settings(
        sarvam_api_key="replace-with-your-sarvam-api-key",
        groq_api_key="   ",
    )
    assert cfg.sarvam_configured is False
    assert cfg.groq_configured is False

    app, _, _, _ = make_test_app(settings=cfg)
    with TestClient(app) as client:
        resp = client.get("/api/health")

    assert resp.status_code == 200
    providers = resp.json()["data"]["providers"]
    assert providers["sarvam_configured"] is False
    assert providers["groq_configured"] is False


def test_missing_groq_key_returns_provider_unconfigured_without_fabrication() -> None:
    """SWR-TEST-002: Extraction and correction with missing GROQ_API_KEY fail cleanly with PROVIDER_UNCONFIGURED."""
    app, _, _, groq = make_test_app(settings=make_settings(sarvam_api_key="", groq_api_key=""))
    with TestClient(app) as client:
        created = client.post("/api/consultation")
        assert created.status_code == 201
        session_id = created.json()["data"]["session_id"]

        extract_resp = client.post(
            f"/api/consultation/{session_id}/extract",
            json={"final_transcript": "Patient Ramesh fever 2 days"},
        )
        assert extract_resp.status_code == 503
        err = extract_resp.json()["error"]
        assert err["code"] == "PROVIDER_UNCONFIGURED"
        assert err["retryable"] is False

        # Document must remain EMPTY and non-demo.
        doc_resp = client.get(f"/api/consultation/{session_id}/document")
        assert doc_resp.status_code == 200
        doc_data = doc_resp.json()["data"]
        assert doc_data["mode"] == "LIVE"
        assert doc_data["is_demo"] is False
        assert doc_data["document_status"] == "EMPTY"
        assert doc_data["clinical_data"]["prescription"] == []

        corr_resp = client.post(
            f"/api/consultation/{session_id}/correction",
            json={"correction_text": "Change age to 46"},
        )
        assert corr_resp.status_code == 503
        assert corr_resp.json()["error"]["code"] == "PROVIDER_UNCONFIGURED"
        assert len(groq.calls) == 2


def test_no_auto_demo_fallback_when_live_provider_fails() -> None:
    """SWR-TEST-005: Live provider failure surfaces error, preserves prior draft, and never falls back to DEMO."""
    app, _, _, _ = make_test_app(
        settings=make_settings(sarvam_api_key="sarvam-test-key", groq_api_key="groq-test-key"),
        groq_responses=[
            sample_extraction_dict(patient_name="Suresh Iyer"),
            ProviderError("PROVIDER_UNAVAILABLE", "Groq upstream unavailable.", retryable=True),
        ],
    )
    with TestClient(app) as client:
        created = client.post("/api/consultation")
        session_id = created.json()["data"]["session_id"]

        first = client.post(
            f"/api/consultation/{session_id}/extract",
            json={"final_transcript": "Patient Suresh Iyer fever"},
        )
        assert first.status_code == 200
        assert first.json()["data"]["mode"] == "LIVE"
        assert first.json()["data"]["is_demo"] is False

        failed = client.post(
            f"/api/consultation/{session_id}/extract",
            json={"final_transcript": "Add cough"},
        )
        assert failed.status_code == 503
        assert failed.json()["error"]["code"] == "PROVIDER_UNAVAILABLE"

        doc = client.get(f"/api/consultation/{session_id}/document").json()["data"]
        assert doc["mode"] == "LIVE"
        assert doc["is_demo"] is False
        assert doc["clinical_data"]["patient_summary"]["patient_name"] == "Suresh Iyer"


def test_explicit_demo_consultation_and_schema_parity() -> None:
    """SWR-TEST-003, SWR-TEST-004: Explicit demo endpoint creates DEMO session with canonical schema parity."""
    app, _, _, _ = make_test_app(settings=make_settings())
    with TestClient(app) as client:
        live_resp = client.post("/api/consultation")
        assert live_resp.status_code == 201
        live = live_resp.json()["data"]
        assert live["mode"] == "LIVE"
        assert live["is_demo"] is False
        assert live["document_status"] == "EMPTY"

        demo_resp = client.post("/api/demo/consultation")
        assert demo_resp.status_code == 201
        demo = demo_resp.json()["data"]
        assert demo["mode"] == "DEMO"
        assert demo["is_demo"] is True
        assert demo["document_status"] == "REVIEW_REQUIRED"
        assert demo["clinical_data"]["patient_summary"]["patient_name"] == "Arjun Nair (Demo)"
        assert len(demo["clinical_data"]["prescription"]) == 3
        assert len(demo["review_flags"]) > 0
        assert all(item["confidence_status"] == "CONFIDENCE_UNAVAILABLE" for item in demo["clinical_data"]["prescription"])

        # Edit and confirm demo session -> confirmed snapshot retains mode == DEMO.
        demo_id = demo["session_id"]
        patched = client.patch(
            f"/api/consultation/{demo_id}/document",
            json={"edits": [{"path": "patient_summary.patient_name", "value": "Arjun Edited"}]},
        )
        assert patched.status_code == 200
        assert patched.json()["data"]["field_provenance"]["patient_summary.patient_name"] == "DOCTOR_EDITED"

        # Invalid manual edit still returns 422 INVALID_PAYLOAD.
        bad_patch = client.patch(
            f"/api/consultation/{demo_id}/document",
            json={"edits": [{"path": "patient_summary.nonexistent", "value": "x"}]},
        )
        assert bad_patch.status_code == 422
        assert bad_patch.json()["error"]["code"] == "INVALID_PAYLOAD"

        confirmed = client.post(
            f"/api/consultation/{demo_id}/confirm",
            json={"acknowledge_amber_warnings": True},
        )
        assert confirmed.status_code == 200
        conf_data = confirmed.json()["data"]
        assert conf_data["document_status"] == "CONFIRMED"
        assert conf_data["confirmed_snapshot"]["mode"] == "DEMO"


def test_demo_fixture_immutability_across_reloads() -> None:
    """SWR-TEST-071: Mutating/confirming a demo session never mutates subsequent demo loads or disk fixture."""
    fixture_path = Path(__file__).resolve().parent.parent / "app" / "demo" / "sample_consultation.json"
    original_disk_json = json.loads(fixture_path.read_text(encoding="utf-8"))

    app, _, _, _ = make_test_app(settings=make_settings())
    with TestClient(app) as client:
        d1 = client.post("/api/demo/consultation").json()["data"]
        d1_id = d1["session_id"]

        client.patch(
            f"/api/consultation/{d1_id}/document",
            json={
                "edits": [{"path": "patient_summary.patient_name", "value": "Mutated Name"}],
                "remove_prescription_item_id": "rx-1",
            },
        )
        client.post(f"/api/consultation/{d1_id}/confirm", json={"acknowledge_amber_warnings": True})

        d2 = client.post("/api/demo/consultation").json()["data"]
        assert d2["session_id"] != d1_id
        assert d2["document_status"] == "REVIEW_REQUIRED"
        assert d2["confirmed_snapshot"] is None
        assert d2["clinical_data"]["patient_summary"]["patient_name"] == "Arjun Nair (Demo)"
        assert [item["medicine_name"] for item in d2["clinical_data"]["prescription"]] == [
            "Dolo",
            "Augmentin",
            "Pan-D",
        ]

    assert json.loads(fixture_path.read_text(encoding="utf-8")) == original_disk_json


def test_demo_unavailable_when_fixture_missing(tmp_path: Path) -> None:
    """SWR-TEST-003: Missing demo fixture surfaces 500 DEMO_UNAVAILABLE safely."""
    app, container, _, _ = make_test_app(settings=make_settings())
    container.session_manager._demo_fixture_path = tmp_path / "missing_fixture.json"
    container.session_manager._demo_template = None

    with TestClient(app) as client:
        resp = client.post("/api/demo/consultation")

    assert resp.status_code == 500
    assert resp.json()["error"]["code"] == "DEMO_UNAVAILABLE"
