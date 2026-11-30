# SwaraRx Glossary

| Term | Meaning in this project |
|---|---|
| ASR | Automatic Speech Recognition; converts speech audio into text. |
| Dictation | Doctor speaks a clinical note for transcription. |
| Partial transcript | Provisional speech text shown while a turn is in progress. It is not the extraction source. |
| Final transcript | Provider-finalized text for a completed utterance/turn. |
| Clinical draft | Structured, unconfirmed fields generated from the finalized transcript. |
| Doctor-corrected draft | Draft after voice or manual changes by the doctor. |
| Confirmed document | Snapshot the doctor explicitly reviewed and confirmed; eligible for print. |
| Push-to-talk | User-initiated recording control; not an always-on wake word. |
| Code-switching | A speaker alternates languages within one utterance, e.g. Tamil and English. |
| Hinglish / Tanglish | Hindi-English / Tamil-English mixed speech. |
| Endpointing | Determining when a speech turn ends. |
| WebSocket | Persistent bidirectional connection used for audio/event exchange. |
| Provider adapter | Backend module that isolates application logic from an external AI API. |
| Pydantic | Python library used to validate data structure and types. |
| Schema validation | Confirms output conforms to defined fields/types; not proof of clinical correctness. |
| WER | Word Error Rate, a transcription comparison metric. |
| CER | Character Error Rate, a character-level transcription comparison metric. |
| Confidence | Provider/model estimate, if exposed; not necessarily calibrated or clinically meaningful. |
| Demo fixture | Synthetic, predefined sample consultation loaded explicitly for keyless demonstration. |
| RTM | Requirements Traceability Matrix linking sources, requirements, design, code and tests. |
| ADR | Architecture Decision Record documenting a decision and its consequences. |
| TBD | To be decided; must not be silently guessed. |
| Blocked | Work cannot safely or consistently proceed until a dependency/decision is resolved. |
