"""Tests for WebSocket consultation protocol (/ws/consultation/{session_id}).

Covers: SWR-TEST-002, SWR-TEST-005, SWR-TEST-015, SWR-TEST-020, SWR-TEST-023,
SWR-TEST-024, SWR-TEST-025, SWR-TEST-026, SWR-TEST-027.
"""

from __future__ import annotations

import asyncio

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.providers.sarvam_provider import ProviderError, SarvamEvent
from tests.conftest import FakeSarvamScript, make_settings, make_test_app, sample_extraction_dict


def _valid_audio_config(channels: int = 1, sample_rate: int = 16000, encoding: str = "linear16") -> dict[str, object]:
    return {
        "encoding": encoding,
        "sample_rate": sample_rate,
        "channels": channels,
    }


def test_ws_unknown_session_emits_session_not_found_and_closes_4404() -> None:
    """SWR-TEST-070: Unknown session_id on WS emits SESSION_NOT_FOUND and closes with 4404."""
    app, _, _, _ = make_test_app(settings=make_settings())
    with TestClient(app) as client:
        with client.websocket_connect("/ws/consultation/nonexistent-session-id") as ws:
            err = ws.receive_json()
            assert err["type"] == "error"
            assert err["code"] == "SESSION_NOT_FOUND"
            assert err["retryable"] is False
            with pytest.raises(WebSocketDisconnect) as exc_close:
                ws.receive_json()
            assert exc_close.value.code == 4404


def test_ws_session_ready_ping_and_missing_sarvam_key() -> None:
    """SWR-TEST-002: session.ready reports provider booleans; capture.start without SARVAM_API_KEY fails cleanly."""
    app, _, _, groq = make_test_app(settings=make_settings(sarvam_api_key="", groq_api_key=""))
    with TestClient(app) as client:
        sid = client.post("/api/consultation").json()["data"]["session_id"]
        with client.websocket_connect(f"/ws/consultation/{sid}") as ws:
            ready = ws.receive_json()
            assert ready["type"] == "session.ready"
            assert ready["session_id"] == sid
            assert ready["sarvam_configured"] is False
            assert ready["groq_configured"] is False

            ws.send_json({"v": "1.0", "type": "ping"})
            assert ws.receive_json() == {"v": "1.0", "type": "pong"}

            ws.send_json(
                {
                    "v": "1.0",
                    "type": "capture.start",
                    "attempt_id": "att-missing-key",
                    "mode": "DICTATION",
                    "audio_config": _valid_audio_config(),
                }
            )
            err = ws.receive_json()
            assert err["type"] == "error"
            assert err["code"] == "PROVIDER_UNCONFIGURED"
            assert err["attempt_id"] == "att-missing-key"
            assert err["retryable"] is False
            assert len(groq.calls) == 0


def test_ws_audio_config_and_binary_frame_validation() -> None:
    """SWR-TEST-020, SWR-TEST-021: Invalid audio_config or odd-byte/oversized PCM frames return WS error."""
    cfg = make_settings(sarvam_api_key="sarvam-key", groq_api_key="groq-key", max_turn_seconds=1)
    app, _, sarvam_factory, groq = make_test_app(
        settings=cfg,
        sarvam_scripts=[FakeSarvamScript()],
    )
    with TestClient(app) as client:
        sid = client.post("/api/consultation").json()["data"]["session_id"]
        with client.websocket_connect(f"/ws/consultation/{sid}") as ws:
            assert ws.receive_json()["type"] == "session.ready"

            # Reject channels != 1
            ws.send_json(
                {
                    "v": "1.0",
                    "type": "capture.start",
                    "attempt_id": "att-bad-ch",
                    "mode": "DICTATION",
                    "audio_config": _valid_audio_config(channels=2),
                }
            )
            err_ch = ws.receive_json()
            assert err_ch["code"] == "AUDIO_FORMAT_UNSUPPORTED"
            assert err_ch["attempt_id"] == "att-bad-ch"

            # Valid start + valid chunk + odd-byte chunk
            ws.send_json(
                {
                    "v": "1.0",
                    "type": "capture.start",
                    "attempt_id": "att-odd",
                    "mode": "DICTATION",
                    "audio_config": _valid_audio_config(),
                }
            )
            rec = ws.receive_json()
            assert rec["type"] == "recording.state"
            assert rec["state"] == "RECORDING"

            ws.send_bytes(b"\x01\x02" * 1600)
            ws.send_bytes(b"\x01\x02\x03")
            err_odd = ws.receive_json()
            assert err_odd["type"] == "error"
            assert err_odd["code"] == "AUDIO_FORMAT_INVALID"
            assert err_odd["attempt_id"] == "att-odd"
            assert sarvam_factory.created_sessions[0].audio_chunks == [b"\x01\x02" * 1600]
            assert len(groq.calls) == 0


def test_ws_partial_only_does_not_trigger_groq_and_stale_attempt_suppressed() -> None:
    """SWR-TEST-023, SWR-TEST-025: Partials never trigger Groq; stale attempt_id suppressed; partial-only -> EMPTY_TRANSCRIPT."""
    cfg = make_settings(sarvam_api_key="sarvam-key", groq_api_key="groq-key")
    script_stale = FakeSarvamScript(
        pre_stop_events=[
            SarvamEvent(kind="session.begin"),
            SarvamEvent(kind="transcript.partial", utterance_idx=0, text="Stale partial"),
        ],
    )
    script_partial_only = FakeSarvamScript(
        pre_stop_events=[
            SarvamEvent(kind="session.begin"),
            SarvamEvent(kind="transcript.partial", utterance_idx=0, text="Patient Ramesh..."),
        ],
        post_stop_events=[
            SarvamEvent(kind="session.end"),
        ],
    )
    app, container, _, groq = make_test_app(
        settings=cfg,
        sarvam_scripts=[script_stale, script_partial_only],
    )

    with TestClient(app) as client:
        sid = client.post("/api/consultation").json()["data"]["session_id"]
        with client.websocket_connect(f"/ws/consultation/{sid}") as ws:
            assert ws.receive_json()["type"] == "session.ready"

            ws.send_json(
                {
                    "v": "1.0",
                    "type": "capture.start",
                    "attempt_id": "att-1",
                    "mode": "DICTATION",
                    "audio_config": _valid_audio_config(),
                }
            )
            msg1 = ws.receive_json()
            msg2 = ws.receive_json()
            seen_types = {msg1["type"], msg2["type"]}
            assert seen_types == {"recording.state", "transcript.partial"}
            partial_msg = msg1 if msg1["type"] == "transcript.partial" else msg2
            assert partial_msg["attempt_id"] == "att-1"
            assert partial_msg["text"] == "Stale partial"
            # Groq must never be called on partials.
            assert len(groq.calls) == 0

            # Start att-2 while att-1 was active -> att-1 cancelled & no longer active.
            ws.send_json(
                {
                    "v": "1.0",
                    "type": "capture.start",
                    "attempt_id": "att-2",
                    "mode": "DICTATION",
                    "audio_config": _valid_audio_config(),
                }
            )
            events_att2 = [ws.receive_json(), ws.receive_json()]
            for ev in events_att2:
                assert ev["attempt_id"] == "att-2"

            # Verify att-1 is suppressed via SessionManager.is_active_attempt.
            assert asyncio.run(container.session_manager.is_active_attempt(sid, "att-1")) is False
            assert asyncio.run(container.session_manager.is_active_attempt(sid, "att-2")) is True

            # Mismatched capture.stop rejected cleanly.
            ws.send_json({"v": "1.0", "type": "capture.stop", "attempt_id": "att-1"})
            mismatch = ws.receive_json()
            assert mismatch["type"] == "error"
            assert mismatch["code"] == "INVALID_STATE_TRANSITION"

            # Stop att-2 (partial-only, no dictation.final) -> EMPTY_TRANSCRIPT, Groq not called.
            ws.send_json({"v": "1.0", "type": "capture.stop", "attempt_id": "att-2"})
            fin = ws.receive_json()
            assert fin["type"] == "recording.state"
            assert fin["state"] == "FINALIZING"
            err = ws.receive_json()
            assert err["type"] == "error"
            assert err["code"] == "EMPTY_TRANSCRIPT"
            assert err["retryable"] is True
            assert len(groq.calls) == 0

        doc = client.get(f"/api/consultation/{sid}/document").json()["data"]
        assert doc["document_status"] == "EMPTY"
        assert doc["transcript"]["turns"] == []


def test_ws_finalization_utterance_idx_ordering_and_dedup() -> None:
    """SWR-TEST-024: Out-of-order utterance_idx finals are ordered, prefer dictation.final, and trigger Groq once."""
    cfg = make_settings(sarvam_api_key="sarvam-key", groq_api_key="groq-key")
    script = FakeSarvamScript(
        pre_stop_events=[
            SarvamEvent(kind="session.begin"),
            SarvamEvent(kind="transcript.partial", utterance_idx=0, text="Ramesh fever..."),
        ],
        post_stop_events=[
            SarvamEvent(kind="transcript.final", utterance_idx=1, text="raw dolo 650 sos"),
            SarvamEvent(
                kind="dictation.final",
                utterance_idx=0,
                text="Patient Ramesh, 45 male, fever 2 days.",
                raw_text="patient ramesh forty five male fever two days",
            ),
            SarvamEvent(
                kind="dictation.final",
                utterance_idx=1,
                text="Rx Dolo 650 SOS for fever.",
                raw_text="rx dolo 650 sos for fever",
            ),
            SarvamEvent(kind="session.end"),
        ],
    )
    app, container, _, groq = make_test_app(
        settings=cfg,
        sarvam_scripts=[script],
        groq_responses=[sample_extraction_dict()],
    )

    with TestClient(app) as client:
        sid = client.post("/api/consultation").json()["data"]["session_id"]
        with client.websocket_connect(f"/ws/consultation/{sid}") as ws:
            assert ws.receive_json()["type"] == "session.ready"
            ws.send_json(
                {
                    "v": "1.0",
                    "type": "capture.start",
                    "attempt_id": "att-order",
                    "mode": "DICTATION",
                    "audio_config": _valid_audio_config(),
                }
            )
            e1 = ws.receive_json()
            e2 = ws.receive_json()
            assert {e1["type"], e2["type"]} == {"recording.state", "transcript.partial"}
            assert len(groq.calls) == 0

            ws.send_bytes(b"\x01\x02" * 1600)
            ws.send_json({"v": "1.0", "type": "capture.stop", "attempt_id": "att-order"})

            finalizing = ws.receive_json()
            assert finalizing["type"] == "recording.state"
            assert finalizing["state"] == "FINALIZING"

            tf = ws.receive_json()
            assert tf["type"] == "transcript.final"
            assert tf["utterance_idx"] == 0
            assert tf["final_text"] == "Patient Ramesh, 45 male, fever 2 days. Rx Dolo 650 SOS for fever."
            assert tf["raw_text"] == "patient ramesh forty five male fever two days rx dolo 650 sos for fever"

            started = ws.receive_json()
            assert started["type"] == "extraction.started"
            assert started["attempt_id"] == "att-order"

            updated = ws.receive_json()
            assert updated["type"] == "document.updated"
            assert updated["attempt_id"] == "att-order"
            assert updated["session"]["document_status"] == "REVIEW_REQUIRED"
            assert updated["session"]["clinical_data"]["patient_summary"]["patient_name"] == "Ramesh Kumar"
            assert len(groq.calls) == 1

    # Duplicate settling of identical (attempt_id, utterance_idx) is idempotent.
    after_dedup = asyncio.run(
        container.session_manager.record_final_transcript(
            session_id=sid,
            attempt_id="att-order",
            utterance_idx=0,
            final_text="Duplicate text should be ignored",
        )
    )
    assert len(after_dedup.transcript.turns) == 1
    assert "Duplicate" not in after_dedup.transcript.combined_final_text


def test_ws_capture_cancel_and_empty_final_and_retry_preserves_draft() -> None:
    """SWR-TEST-015, SWR-TEST-026, SWR-TEST-027, SWR-TEST-005: Cancel/empty/failed retry preserve draft & edits."""
    cfg = make_settings(sarvam_api_key="sarvam-key", groq_api_key="groq-key")
    scripts = [
        FakeSarvamScript(
            pre_stop_events=[SarvamEvent(kind="session.begin")],
            post_stop_events=[
                SarvamEvent(kind="dictation.final", utterance_idx=0, text="Patient Asha fever"),
                SarvamEvent(kind="session.end"),
            ],
        ),
        FakeSarvamScript(
            pre_stop_events=[
                SarvamEvent(kind="session.begin"),
                SarvamEvent(kind="transcript.partial", utterance_idx=0, text="Unwanted cancel text"),
            ],
        ),
        FakeSarvamScript(
            pre_stop_events=[SarvamEvent(kind="session.begin")],
            post_stop_events=[
                SarvamEvent(kind="dictation.final", utterance_idx=0, text="   "),
                SarvamEvent(kind="session.end"),
            ],
        ),
        FakeSarvamScript(
            connect_error=ProviderError("PROVIDER_UNAVAILABLE", "Sarvam down on retry", retryable=True),
        ),
    ]
    app, _, sarvam_factory, groq = make_test_app(
        settings=cfg,
        sarvam_scripts=scripts,
        groq_responses=[sample_extraction_dict(patient_name="Asha Rao")],
    )

    with TestClient(app) as client:
        sid = client.post("/api/consultation").json()["data"]["session_id"]
        with client.websocket_connect(f"/ws/consultation/{sid}") as ws:
            assert ws.receive_json()["type"] == "session.ready"

            # Turn 1 succeeds
            ws.send_json(
                {
                    "v": "1.0",
                    "type": "capture.start",
                    "attempt_id": "att-good",
                    "mode": "DICTATION",
                    "audio_config": _valid_audio_config(),
                }
            )
            assert ws.receive_json()["state"] == "RECORDING"
            ws.send_json({"v": "1.0", "type": "capture.stop", "attempt_id": "att-good"})
            assert ws.receive_json()["state"] == "FINALIZING"
            assert ws.receive_json()["type"] == "transcript.final"
            assert ws.receive_json()["type"] == "extraction.started"
            assert ws.receive_json()["type"] == "document.updated"

            # Doctor manually edits patient_name
            patch_resp = client.patch(
                f"/api/consultation/{sid}/document",
                json={"edits": [{"path": "patient_summary.patient_name", "value": "Asha Doctor-Edited"}]},
            )
            assert patch_resp.status_code == 200

            # Turn 2 cancelled -> CANCELLED state, Sarvam closed, Groq NOT called
            ws.send_json(
                {
                    "v": "1.0",
                    "type": "capture.start",
                    "attempt_id": "att-cancel",
                    "mode": "DICTATION",
                    "audio_config": _valid_audio_config(),
                }
            )
            c_msgs = [ws.receive_json(), ws.receive_json()]
            assert {m["type"] for m in c_msgs} == {"recording.state", "transcript.partial"}
            ws.send_json({"v": "1.0", "type": "capture.cancel", "attempt_id": "att-cancel"})
            cancelled = ws.receive_json()
            assert cancelled["type"] == "recording.state"
            assert cancelled["state"] == "CANCELLED"
            assert cancelled["attempt_id"] == "att-cancel"
            assert sarvam_factory.created_sessions[1].cancelled is True
            assert len(groq.calls) == 1

            # Turn 3 whitespace-only final -> EMPTY_TRANSCRIPT
            ws.send_json(
                {
                    "v": "1.0",
                    "type": "capture.start",
                    "attempt_id": "att-empty",
                    "mode": "DICTATION",
                    "audio_config": _valid_audio_config(),
                }
            )
            assert ws.receive_json()["state"] == "RECORDING"
            ws.send_json({"v": "1.0", "type": "capture.stop", "attempt_id": "att-empty"})
            assert ws.receive_json()["state"] == "FINALIZING"
            empty_err = ws.receive_json()
            assert empty_err["type"] == "error"
            assert empty_err["code"] == "EMPTY_TRANSCRIPT"
            assert len(groq.calls) == 1

            # Turn 4 connect failure -> PROVIDER_UNAVAILABLE, mode stays LIVE, prior draft & edit preserved
            ws.send_json(
                {
                    "v": "1.0",
                    "type": "capture.start",
                    "attempt_id": "att-fail",
                    "mode": "DICTATION",
                    "audio_config": _valid_audio_config(),
                }
            )
            fail_err = ws.receive_json()
            assert fail_err["type"] == "error"
            assert fail_err["code"] == "PROVIDER_UNAVAILABLE"

        doc = client.get(f"/api/consultation/{sid}/document").json()["data"]
        assert doc["mode"] == "LIVE"
        assert doc["is_demo"] is False
        assert doc["clinical_data"]["patient_summary"]["patient_name"] == "Asha Doctor-Edited"
        assert doc["field_provenance"]["patient_summary.patient_name"] == "DOCTOR_EDITED"
        assert len(doc["transcript"]["turns"]) == 1
