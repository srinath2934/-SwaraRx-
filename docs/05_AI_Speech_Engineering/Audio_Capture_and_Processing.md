# Audio Capture and Processing Specification

- **Document ID:** SWR-AI-003
- **Status:** PROPOSED — browser/device capture choices and numeric limits TBD

## 1. Purpose

Define the responsibilities from browser microphone capture to audio frames accepted by Sarvam Dictate. The source requires doctor-initiated push-to-talk, waveform/activity feedback, noise handling and a retry that preserves existing work.

## 2. Capture controls

- Capture begins only after an explicit doctor action (Hold to Dictate or eligible Spacebar control).
- No always-on microphone or wake word.
- Browser permission must be granted before reading microphone samples.
- UI must distinguish permission request, recording, stopping and failure.
- Stop/cancel must release microphone tracks and terminate or close the provider turn according to the selected protocol.
- The application must not claim that audio was recorded when permission or device access failed.

## 3. Browser audio capture

The exact capture API (MediaRecorder, Web Audio API/AudioWorklet or a combination) is an implementation decision. Choose based on the selected Sarvam audio framing requirements and browser support. The chosen path must provide actual sample-rate/encoding metadata and must not rely on merely changing a declared sample rate. If resampling is needed, perform signal resampling and test it with known tones/audio fixtures.

The project has not approved:
- Browser support matrix.
- Input device format.
- Audio MIME type.
- Internal capture sample rate.
- Sarvam output sample rate/encoding configuration.
- Mono conversion method.
- Chunk duration and payload size.
- Maximum dictation duration.
- Memory/buffer limits.

These values must be verified and recorded before implementation is considered ready.

## 4. Audio signal handling

- Ensure one channel if the provider contract requires mono.
- Ensure sample encoding matches provider configuration.
- Ensure chunk order and timing are preserved.
- If converting sample rate, use an actual resampler.
- Do not add audio enhancements that change voice intelligibility without testing.
- Maintain a bounded buffer; exact bound is TBD.
- Do not persist raw audio beyond what the live stream requires unless specifically approved.

## 5. Noise suppression

Original app-builder prompt requests microphone noise suppression. The source does not select a specific DSP algorithm/library or promise that overlapping speech can be removed. The implementation team must choose a browser/device-supported method or provider option, then test it. Evaluate quiet speech, fan/road noise, distant speech and overlapping voices. If the signal remains unusable, show a retry message; do not guess the transcript.

Noise suppression must not cut consonants/numbers or distort medicine names. Compare raw and processed audio on a controlled dataset before enabling by default. Document the chosen method and limitations.

## 6. Waveform/activity indicator

The waveform is a user feedback element, not a medical confidence indicator. It should represent capture activity/level, not imply transcription accuracy. It must stop when recording stops and indicate error if capture stops unexpectedly.

## 7. Retry and data integrity

- Failed/noisy audio attempt gets its own attempt ID.
- Existing draft and doctor edits are not cleared.
- Partial preview from a failed attempt is not merged into prior finalized transcript.
- Retry starts a new capture attempt.
- On retry success, the finalized result is explicitly associated with the new attempt.

## 8. Test conditions

At minimum test: normal desktop microphone, low input volume, fan/AC noise, traffic noise, multiple voices, clipped start/end, brief pause, long utterance, microphone removed during recording, permission revoked, browser tab backgrounded, WebSocket disconnect and repeated start/stop. Use synthetic or properly consented recordings.

## 9. Acceptance

Audio capture is ready when the selected browser/device matrix, audio format, actual sample rate, chunking, stop/finalization sequence, cleanup, errors and retry behaviour are documented and pass test cases. No numeric performance claim is allowed without measured evidence.
