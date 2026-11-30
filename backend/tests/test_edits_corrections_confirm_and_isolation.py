"""Tests for manual edits, targeted voice corrections, confirmation snapshot/stale guard, session isolation, and log/secret hygiene.

Covers: SWR-TEST-016, SWR-TEST-040, SWR-TEST-041, SWR-TEST-042, SWR-TEST-043,
SWR-TEST-044, SWR-TEST-045, SWR-TEST-046, SWR-TEST-054, SWR-TEST-055, SWR-TEST-070.
"""

from __future__ import annotations

import asyncio
import logging
from datetime import timedelta

import httpx
import pytest
from fastapi.testclient import TestClient

from app.providers.sarvam_provider import SarvamEvent
from app.session.session_manager import utc_now
from app.validation.clinical_checks import (
    ValidationDomainError,
    validate_and_apply_correction_operations,
)
from app.validation.schemas import (
    ClinicalDocumentData,
    CorrectionOpType,
    CorrectionOperation,
    FieldProvenance,
    PrescriptionItem,
)
from tests.conftest import FakeSarvamScript, make_settings, make_test_app, sample_extraction_dict


def _two_meds_extraction() -> dict[str, object]:
    doc = sample_extraction_dict(patient_name="Meera Nair", duration=None)
    doc["prescription"].append(  # type: ignore[union-attr]
        {
            "medicine_name": "Pan-D",
            "strength": None,
            "dose": None,
            "route": None,
            "frequency": None,
            "duration": "5 days",
            "instructions": "Before breakfast",
            "source_text": "Pan-D before breakfast for 5 days",
        }
    )
    return doc


def test_manual_edits_provenance_flag_resolution_and_preservation() -> None:
    """SWR-TEST-045, SWR-TEST-046: Manual edits set DOCTOR_EDITED, resolve field flags, and survive AI operations."""
    cfg = make_settings(groq_api_key="groq-test-key")
    app, _, _, _ = make_test_app(
        settings=cfg,
        groq_responses=[
            _two_meds_extraction(),
            # Subsequent targeted correction on follow_up.timing_text must not overwrite prescription[rx-1].duration
            {
                "schema_version": "1.0.0",
                "status": "PATCH_READY",
                "clarification_question": None,
                "candidate_matches": [],
                "rejection_reason": None,
                "operations": [
                    {
                        "op": "replace",
                        "target_path": "follow_up.timing_text",
                        "value_text": "After 7 days",
                        "value_list": None,
                        "add_item": None,
                        "source_phrase": "review after 7 days",
                    }
                ],
            },
            # Re-extraction must preserve DOCTOR_EDITED non-prescription fields
            sample_extraction_dict(patient_name="Overwritten By AI Name"),
        ],
    )

    with TestClient(app) as client:
        sid = client.post("/api/consultation").json()["data"]["session_id"]
        extracted = client.post(f"/api/consultation/{sid}/extract", json={"final_transcript": "Initial"}).json()["data"]
        assert any(
            f["flag_id"] == "flag-rx-1-missing-duration" and f["resolution"] == "OPEN"
            for f in extracted["review_flags"]
        )

        # Manual edit on patient_name, prescription[rx-1].medicine_name, and prescription[rx-1].duration
        patch_resp = client.patch(
            f"/api/consultation/{sid}/document",
            json={
                "edits": [
                    {"path": "patient_summary.patient_name", "value": "Meera Doctor-Edited"},
                    {"path": "prescription[rx-1].medicine_name", "value": "Dolo"},
                    {"path": "prescription[rx-1].duration", "value": "3 days"},
                ],
                "add_prescription_item": {
                    "medicine_name": "Azithromycin",
                    "strength": "500 mg",
                    "dose": "1 tablet",
                    "route": "oral",
                    "frequency": "OD",
                    "duration": "3 days",
                    "instructions": "After food",
                    "source_text": "Doctor added",
                },
            },
        )
        assert patch_resp.status_code == 200
        patched = patch_resp.json()["data"]
        assert patched["field_provenance"]["patient_summary.patient_name"] == "DOCTOR_EDITED"
        assert patched["field_provenance"]["prescription[rx-1].duration"] == "DOCTOR_EDITED"
        assert patched["clinical_data"]["prescription"][2]["item_id"] == "rx-3"

        # Missing-duration flag is cleared once duration is provided; confidence flag on rx-1 is RESOLVED_BY_EDIT.
        assert all(f["flag_id"] != "flag-rx-1-missing-duration" for f in patched["review_flags"])
        conf_flag = next(f for f in patched["review_flags"] if f["flag_id"] == "flag-rx-1-confidence-unavailable")
        assert conf_flag["resolution"] == "RESOLVED_BY_EDIT"

        # Unrelated voice correction preserves all DOCTOR_EDITED fields (including prescription[rx-1].duration)
        corr_resp = client.post(
            f"/api/consultation/{sid}/correction",
            json={"correction_text": "Change review to after 7 days"},
        )
        assert corr_resp.status_code == 200
        corr_session = corr_resp.json()["data"]["session"]
        assert corr_session["clinical_data"]["follow_up"]["timing_text"] == "After 7 days"
        assert corr_session["clinical_data"]["patient_summary"]["patient_name"] == "Meera Doctor-Edited"
        assert corr_session["field_provenance"]["patient_summary.patient_name"] == "DOCTOR_EDITED"
        assert corr_session["clinical_data"]["prescription"][0]["duration"] == "3 days"
        assert corr_session["field_provenance"]["prescription[rx-1].duration"] == "DOCTOR_EDITED"

        # Re-extraction preserves DOCTOR_EDITED non-prescription fields
        re_ext = client.post(
            f"/api/consultation/{sid}/extract",
            json={"final_transcript": "Additional dictation"},
        )
        assert re_ext.status_code == 200
        re_data = re_ext.json()["data"]
        assert re_data["clinical_data"]["patient_summary"]["patient_name"] == "Meera Doctor-Edited"
        assert re_data["field_provenance"]["patient_summary.patient_name"] == "DOCTOR_EDITED"


def test_targeted_voice_correction_remove_item_and_prompt_payload() -> None:
    """SWR-TEST-040, SWR-TEST-041: Targeted voice correction sends draft+correction and removes only Pan-D."""
    cfg = make_settings(groq_api_key="groq-test-key")
    app, _, _, groq = make_test_app(
        settings=cfg,
        groq_responses=[
            _two_meds_extraction(),
            {
                "schema_version": "1.0.0",
                "status": "PATCH_READY",
                "clarification_question": None,
                "candidate_matches": [],
                "rejection_reason": None,
                "operations": [
                    {
                        "op": "remove_item",
                        "target_path": "prescription[rx-2]",
                        "value_text": None,
                        "value_list": None,
                        "add_item": None,
                        "source_phrase": "Remove Pan-D",
                    }
                ],
            },
        ],
    )

    with TestClient(app) as client:
        sid = client.post("/api/consultation").json()["data"]["session_id"]
        client.post(f"/api/consultation/{sid}/extract", json={"final_transcript": "Dolo and Pan-D"})

        corr = client.post(
            f"/api/consultation/{sid}/correction",
            json={"correction_text": "Remove Pan-D"},
        )
        assert corr.status_code == 200
        body = corr.json()["data"]
        assert body["patch_status"] == "APPLIED"
        rx_names = [item["medicine_name"] for item in body["session"]["clinical_data"]["prescription"]]
        assert rx_names == ["Dolo"]

        corr_call = groq.calls[1]
        assert "<CURRENT_DRAFT_JSON>" in corr_call["user_payload"]
        assert "<CORRECTION_TEXT>\nRemove Pan-D\n</CORRECTION_TEXT>" in corr_call["user_payload"]


def test_voice_correction_clarification_and_out_of_scope_via_rest_and_ws() -> None:
    """SWR-TEST-044: Ambiguous or out-of-scope voice corrections leave clinical draft completely unmodified."""
    cfg = make_settings(sarvam_api_key="sarvam-key", groq_api_key="groq-key")
    ws_script = FakeSarvamScript(
        pre_stop_events=[SarvamEvent(kind="session.begin")],
        post_stop_events=[
            SarvamEvent(kind="dictation.final", utterance_idx=0, text="Add a medicine for fever"),
            SarvamEvent(kind="session.end"),
        ],
    )
    app, _, _, _ = make_test_app(
        settings=cfg,
        sarvam_scripts=[ws_script],
        groq_responses=[
            _two_meds_extraction(),
            {
                "schema_version": "1.0.0",
                "status": "CLARIFICATION_REQUIRED",
                "clarification_question": "Multiple medicines found. Which medicine should be changed to 3 days?",
                "candidate_matches": ["Dolo", "Pan-D"],
                "rejection_reason": None,
                "operations": [],
            },
            {
                "schema_version": "1.0.0",
                "status": "REJECTED_OUT_OF_SCOPE",
                "clarification_question": None,
                "candidate_matches": [],
                "rejection_reason": "Cannot invent or prescribe an unstated medicine.",
                "operations": [],
            },
        ],
    )

    with TestClient(app) as client:
        sid = client.post("/api/consultation").json()["data"]["session_id"]
        initial = client.post(f"/api/consultation/{sid}/extract", json={"final_transcript": "Dolo and Pan-D"}).json()["data"]

        # REST CLARIFICATION_REQUIRED
        clar = client.post(
            f"/api/consultation/{sid}/correction",
            json={"correction_text": "Change it to 3 days"},
        )
        assert clar.status_code == 200
        clar_data = clar.json()["data"]
        assert clar_data["patch_status"] == "CLARIFICATION_REQUIRED"
        assert clar_data["candidate_matches"] == ["Dolo", "Pan-D"]
        assert clar_data["applied_operations"] == []
        assert clar_data["session"]["clinical_data"] == initial["clinical_data"]

        # WS REJECTED_OUT_OF_SCOPE
        with client.websocket_connect(f"/ws/consultation/{sid}") as ws:
            assert ws.receive_json()["type"] == "session.ready"
            ws.send_json(
                {
                    "v": "1.0",
                    "type": "capture.start",
                    "attempt_id": "att-oos",
                    "mode": "CORRECTION",
                    "audio_config": {"encoding": "linear16", "sample_rate": 16000, "channels": 1},
                }
            )
            assert ws.receive_json()["state"] == "RECORDING"
            ws.send_json({"v": "1.0", "type": "capture.stop", "attempt_id": "att-oos"})
            assert ws.receive_json()["state"] == "FINALIZING"
            assert ws.receive_json()["type"] == "transcript.final"
            assert ws.receive_json()["type"] == "correction.started"
            clar_ws = ws.receive_json()
            assert clar_ws["type"] == "clarification.required"
            assert clar_ws["patch_status"] == "REJECTED_OUT_OF_SCOPE"
            assert "invent" in clar_ws["clarification_question"]

        latest = client.get(f"/api/consultation/{sid}/document").json()["data"]
        assert latest["clinical_data"] == initial["clinical_data"]


def test_invalid_correction_patch_and_collateral_mutation_guard() -> None:
    """SWR-TEST-042, SWR-TEST-043: Invalid patch path/op returns 422; collateral mutations are blocked."""
    cfg = make_settings(groq_api_key="groq-test-key")
    app, _, _, _ = make_test_app(
        settings=cfg,
        groq_responses=[
            sample_extraction_dict(),
            {
                "schema_version": "1.0.0",
                "status": "PATCH_READY",
                "clarification_question": None,
                "candidate_matches": [],
                "rejection_reason": None,
                "operations": [
                    {
                        "op": "replace",
                        "target_path": "patient_summary.unknown_field",
                        "value_text": "foo",
                        "value_list": None,
                        "add_item": None,
                        "source_phrase": "bad path",
                    }
                ],
            },
        ],
    )

    with TestClient(app) as client:
        sid = client.post("/api/consultation").json()["data"]["session_id"]
        client.post(f"/api/consultation/{sid}/extract", json={"final_transcript": "Fever"})
        bad_patch = client.post(
            f"/api/consultation/{sid}/correction",
            json={"correction_text": "Set unknown field"},
        )
        assert bad_patch.status_code == 422
        assert bad_patch.json()["error"]["code"] == "INVALID_PAYLOAD"

    # Unit check for COLLATERAL_MUTATION_BLOCKED guard when an unexpected mutation occurs.
    doc = ClinicalDocumentData(
        prescription=[PrescriptionItem(item_id="rx-1", medicine_name="Dolo", strength="650 mg")]
    )
    prov = {"prescription[rx-1].medicine_name": FieldProvenance.AI_EXTRACTED}
    op = CorrectionOperation(
        op=CorrectionOpType.REPLACE,
        target_path="patient_summary.age_text",
        value_text="45 years",
        source_phrase="45 years",
    )

    def _corrupting_set(d: ClinicalDocumentData, path: str, value: object) -> None:
        d.patient_summary.age_text = str(value)
        d.prescription[0].strength = "500 mg"  # unintended collateral mutation

    from unittest.mock import patch

    with patch("app.validation.clinical_checks.set_field_value", side_effect=_corrupting_set):
        with pytest.raises(ValidationDomainError) as exc_coll:
            validate_and_apply_correction_operations(doc, prov, [], [op])
        assert exc_coll.value.code == "COLLATERAL_MUTATION_BLOCKED"


def test_confirmation_snapshot_and_modified_after_confirmation_stale_guard() -> None:
    """SWR-TEST-054, SWR-TEST-055: Confirm freezes snapshot; subsequent edit/correction marks snapshot stale."""
    cfg = make_settings(groq_api_key="groq-test-key")
    app, _, _, _ = make_test_app(
        settings=cfg,
        groq_responses=[
            sample_extraction_dict(patient_name="Vikram Sen"),
            {
                "schema_version": "1.0.0",
                "status": "PATCH_READY",
                "clarification_question": None,
                "candidate_matches": [],
                "rejection_reason": None,
                "operations": [
                    {
                        "op": "replace",
                        "target_path": "follow_up.timing_text",
                        "value_text": "After 7 days",
                        "value_list": None,
                        "add_item": None,
                        "source_phrase": "7 days",
                    }
                ],
            },
        ],
    )

    with TestClient(app) as client:
        sid = client.post("/api/consultation").json()["data"]["session_id"]
        client.post(f"/api/consultation/{sid}/extract", json={"final_transcript": "Patient Vikram Sen"})

        confirmed = client.post(
            f"/api/consultation/{sid}/confirm",
            json={"acknowledge_amber_warnings": True},
        )
        assert confirmed.status_code == 200
        conf_data = confirmed.json()["data"]
        assert conf_data["document_status"] == "CONFIRMED"
        assert conf_data["confirmed_snapshot_stale"] is False
        assert conf_data["confirmed_snapshot"]["clinical_data"] == conf_data["clinical_data"]
        assert all(not item["review_required"] for item in conf_data["clinical_data"]["prescription"])
        assert all(f["resolution"] != "OPEN" for f in conf_data["review_flags"])

        # Post-confirm manual edit -> MODIFIED_AFTER_CONFIRMATION & stale=True, old snapshot preserved
        edited = client.patch(
            f"/api/consultation/{sid}/document",
            json={"edits": [{"path": "patient_summary.age_text", "value": "46 years"}]},
        ).json()["data"]
        assert edited["document_status"] == "MODIFIED_AFTER_CONFIRMATION"
        assert edited["confirmed_snapshot_stale"] is True
        assert edited["confirmed_snapshot"]["clinical_data"]["patient_summary"]["age_text"] == "45 years"

        # Re-confirm clears stale flag and updates snapshot
        re_conf = client.post(
            f"/api/consultation/{sid}/confirm",
            json={"acknowledge_amber_warnings": True},
        ).json()["data"]
        assert re_conf["document_status"] == "CONFIRMED"
        assert re_conf["confirmed_snapshot_stale"] is False
        assert re_conf["confirmed_snapshot"]["clinical_data"]["patient_summary"]["age_text"] == "46 years"

        # Post-confirm AI correction -> also sets MODIFIED_AFTER_CONFIRMATION & stale=True
        corr = client.post(
            f"/api/consultation/{sid}/correction",
            json={"correction_text": "Change follow up to after 7 days"},
        ).json()["data"]["session"]
        assert corr["document_status"] == "MODIFIED_AFTER_CONFIRMATION"
        assert corr["confirmed_snapshot_stale"] is True


async def test_concurrent_session_isolation_and_ttl_expiration() -> None:
    """SWR-TEST-070: Concurrent sessions stay strictly isolated and expired sessions return 404 SESSION_NOT_FOUND."""
    cfg = make_settings(groq_api_key="groq-test-key", session_ttl_minutes=5)
    app, container, _, _ = make_test_app(
        settings=cfg,
        groq_responses=[
            sample_extraction_dict(patient_name="Patient Alpha"),
            sample_extraction_dict(patient_name="Patient Beta"),
        ],
    )

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
        r1, r2 = await asyncio.gather(
            ac.post("/api/consultation"),
            ac.post("/api/consultation"),
        )
        sid1 = r1.json()["data"]["session_id"]
        sid2 = r2.json()["data"]["session_id"]
        assert sid1 != sid2

        e1, e2 = await asyncio.gather(
            ac.post(f"/api/consultation/{sid1}/extract", json={"final_transcript": "Alpha transcript"}),
            ac.post(f"/api/consultation/{sid2}/extract", json={"final_transcript": "Beta transcript"}),
        )
        assert e1.status_code == 200 and e2.status_code == 200

        d1 = (await ac.get(f"/api/consultation/{sid1}/document")).json()["data"]
        d2 = (await ac.get(f"/api/consultation/{sid2}/document")).json()["data"]
        assert {
            d1["clinical_data"]["patient_summary"]["patient_name"],
            d2["clinical_data"]["patient_summary"]["patient_name"],
        } == {"Patient Alpha", "Patient Beta"}
        assert d1["transcript"]["combined_final_text"] == "Alpha transcript"
        assert d2["transcript"]["combined_final_text"] == "Beta transcript"

        # Expire sid1 via TTL timestamp
        container.session_manager._sessions[sid1].updated_at = utc_now() - timedelta(minutes=10)
        expired_resp = await ac.get(f"/api/consultation/{sid1}/document")
        assert expired_resp.status_code == 404
        assert expired_resp.json()["error"]["code"] == "SESSION_NOT_FOUND"

        # sid2 remains intact
        alive_resp = await ac.get(f"/api/consultation/{sid2}/document")
        assert alive_resp.status_code == 200


def test_secret_and_patient_data_hygiene_in_logs_and_responses(caplog: pytest.LogCaptureFixture) -> None:
    """SWR-TEST-016: Dummy provider secrets and clinical/transcript text never leak into logs or client errors."""
    sarvam_sentinel = "sarvam-sentinel-secret-xyz-999"
    groq_sentinel = "groq-sentinel-secret-abc-888"
    patient_sentinel = "Patient SentinelConfidentialName"
    transcript_sentinel = "Confidential spoken symptom xyzzy"

    cfg = make_settings(sarvam_api_key=sarvam_sentinel, groq_api_key=groq_sentinel)
    app, _, _, _ = make_test_app(
        settings=cfg,
        groq_responses=[sample_extraction_dict(patient_name=patient_sentinel)],
    )

    with caplog.at_level(logging.INFO):
        with TestClient(app) as client:
            health = client.get("/api/health").text
            assert sarvam_sentinel not in health
            assert groq_sentinel not in health

            sid = client.post("/api/consultation").json()["data"]["session_id"]
            with client.websocket_connect(f"/ws/consultation/{sid}") as ws:
                ready_text = ws.receive_text()
                assert sarvam_sentinel not in ready_text
                assert groq_sentinel not in ready_text

            ext = client.post(
                f"/api/consultation/{sid}/extract",
                json={"final_transcript": transcript_sentinel},
            )
            assert ext.status_code == 200

            bad_patch = client.patch(
                f"/api/consultation/{sid}/document",
                json={"edits": [{"path": "patient_summary.bad_path", "value": "x"}]},
            )
            assert bad_patch.status_code == 422
            assert sarvam_sentinel not in bad_patch.text
            assert groq_sentinel not in bad_patch.text

    logs = caplog.text
    assert sarvam_sentinel not in logs
    assert groq_sentinel not in logs
    assert patient_sentinel not in logs
    assert transcript_sentinel not in logs
