# SwaraRx / AI_Voice_Dictation — Project Context and AI Handoff

**Purpose of this document:** Give another AI assistant the project context, source requirements, current decisions, architecture, documentation plan, and working rules. Treat this document as a handoff brief, not as permission to invent requirements.

**Project name:** SwaraRx  
**Repository/project folder name:** `AI_Voice_Dictation`  
**Current objective:** Build a working voice-first clinical dictation prototype for Indian doctors.  
**Architecture decision:** React frontend + one modular FastAPI backend + Sarvam Dictate + Groq.  
**Current scope:** A focused end-to-end prototype, not a full clinical product.

---

# 1. Instructions for the receiving AI

Act as a senior software architect, AI/ML engineer, voice-processing engineer, and practical full-stack developer.

Follow these rules:

1. Be precise, critical, and evidence-driven. Do not agree automatically.
2. Separate:
   - Requirements explicitly stated in the supplied project source files.
   - Decisions already made by the project owner.
   - Engineering recommendations or assumptions.
3. Do not invent requirements, integrations, features, performance guarantees, or test results.
4. Do not silently change the selected AI providers or architecture.
5. Do not over-engineer the prototype. Prefer the smallest reliable implementation that demonstrates the complete core workflow.
6. Do not create every documentation file at once. Follow the document creation order in Section 8.
7. When a detail is unknown, state that it is unknown and identify the decision or evidence needed.
8. Preserve clinical safety: never invent a medicine name, dosage, frequency, duration, diagnosis, or instruction.
9. Treat doctor review and confirmation as mandatory.
10. Do not claim that demo fixtures represent live speech recognition.
11. Keep secrets on the backend. Never expose provider API keys in frontend code.
12. The project source Markdown files listed in Section 2 are the original source of truth. When they conflict with later engineering decisions, explain the conflict rather than silently rewriting the source.

---

# 2. Original project source files

The project owner supplied five Markdown files and designated them as the exclusive source of truth for the SwaraRx project requirements.

The original files are:

1. `rules.md`
2. `wi_idea_problemv.1_idea1.md`
3. `wi_impace_ourcome_v.1.md`
4. `wi_prompt.v1_prompt1(1).md`
5. `expectations.md`

The content and requirements below were extracted from those files. If the receiving AI has access to the original files, it should consult them before making source-specific claims.

## 2.1 `rules.md` — Submission and build requirements

The project must be a working prototype, not a full product.

### GitHub requirements

- GitHub repository must be public.
- Include `docker-compose.yml`.
- The application must start with one Docker Compose command.
- Expose the application on a port through Docker Compose.
- Opening the exposed port must show the application, not a default server page.
- The application must start and show its main screen without secret API keys.
- If a feature requires a key that is unavailable, it may show a clear `key not set` message.
- Include `.env.example` with placeholder values for environment variables.
- The app must start without a `.env` file.
- Do not commit real secrets.
- The rules specify approximately 300 or more lines of original code written during the hackathon; a starter template with only small changes is insufficient.

### Demo video

- YouTube public or unlisted.
- Maximum duration: 3 minutes.
- Must show the product working.

### Pitch deck

PDF submission. The text must communicate the key points; do not rely only on images.

It must cover:

1. Problem and solution: who has the problem and how the product solves it.
2. Target users and approximate addressable user population.
3. Dependencies: voice tools, AI models, other services, and what happens if they become costly or unavailable.
4. Launch plan: how the first users will be reached and how the product can grow.

### Live link

- Optional.
- Small bonus if working.
- Not having a live link does not count against the submission.
- The team hosts it; hosting is not provided.

### Clone-and-run check

Before submission, ask another person to clone the public GitHub repository and start it. This checks whether the repository works outside the developer's machine.

## 2.2 `wi_idea_problemv.1_idea1.md` — Submitted idea

### Problem

Indian clinic doctors must type patient symptoms, diagnoses, Indian brand-name medicines, dosages, and follow-up instructions into clinic software after each consultation.

The submitted idea identifies typing complex medical terms and medicine spellings under patient rush as a source of delay, incomplete records, and after-hours documentation.

The submitted idea names examples of clinic software such as Practo, Eka Care, and hospital EMRs.

### Target users and context

- Solo practitioners.
- Dentists.
- Specialists.
- Tier-1, Tier-2, and Tier-3 cities in India.
- Windows PCs or laptops at clinic desks.
- Submitted estimate: 40–80 patient visits per day, six days per week.
- Submitted context: OPD consultations may last 2–4 minutes.

These are claims in the submitted idea. They are not independently validated market research in this handoff.

### Submitted product concept

SwaraRx is described in the original idea as a lightweight desktop voice dictation tool that types into existing clinic software wherever the cursor is blinking.

Submitted workflow:

1. Doctor clicks into an existing EMR or prescription box.
2. Doctor presses a hotkey or USB desk microphone button.
3. Doctor speaks naturally in Indian English or mixed languages such as Hinglish/Tanglish.
4. The speech engine transcribes the audio, recognizes Indian pharmaceutical brand names and dosage shorthand, removes fillers, and produces clean formatted text.
5. The text is entered into the clinic software.
6. Doctor checks it, prints it, or sends it through WhatsApp, then sees the next patient.

### Why voice comes first

The submitted rationale is that keyboard typing costs doctors time and attention, can contribute to wrist/neck fatigue, interrupts patient eye contact, and can create documentation delays. The idea claims that voice is more natural for fast medical shorthand than keyboard entry.

Important: The claim that voice is the “only” natural way is a product-positioning statement in the submitted idea, not a proven technical fact.

## 2.3 `wi_impace_ourcome_v.1.md` — Submitted impact

### Who benefits

The submitted impact response identifies outpatient doctors, dentists, and specialists, and indirectly their patients.

It includes an estimate of more than 15.3 lakh registered allopathic doctors in India and roughly 6–8 lakh working in high-volume OPD clinics and busy hospital OPDs.

These figures are claims in the submitted response. Do not present them as independently verified without research.

### Expected change

The submission describes the current burden as either delaying the waiting room while typing or completing records after clinic hours.

The proposed benefit is speaking once and reducing duplicate note-taking and typing.

The submission gives illustrative workflow figures, including 60–90 seconds of typing per patient, a 10-second spoken note, and a 3-second review. These are targets or claims from the submitted response, not measured SwaraRx results.

### Pilot targets in the submitted response

A proposed 30-day pilot with 50 busy OPD doctors includes these targets:

1. Average prescription entry time reduced by at least 65%, from approximately 75 seconds of typing to under 25 seconds including review.
2. More than 90% of dictated prescriptions require zero or at most one manual edit.
3. At least 70% of doctors actively dictate for 40+ patients per day by week four and convert to a paid ₹1,000/month plan.

These are proposed success targets, not achieved results.

### Main risk

The submitted response identifies clinical accuracy and patient safety in noisy OPDs as the main risk.

Potential noise sources include hospital corridors, ceiling fans, and overlapping patient voices.

A misheard dosage or confusion between similar-sounding Indian medicine brands could create a serious safety risk if a doctor misses the error.

The submitted mitigation concepts include confidence-based amber warnings, custom Indian pharmaceutical vocabularies, and mandatory doctor sign-off.

## 2.4 `wi_prompt.v1_prompt1(1).md` — Submitted app-builder prompt

This source explicitly requests a **working web prototype** of SwaraRx.

### Scope

- Focus on push-to-talk dictation.
- Convert fast spoken notes into a clean prescription.
- Do not add login screens.
- Do not add billing dashboards.
- Do not add complicated EMR menus.

### Users and languages

The submitted prompt identifies solo clinic doctors, dentists, and specialists in Tier-1, Tier-2, and Tier-3 Indian cities.

It describes Indian English and code-mixed speech involving Hindi, Tamil, Telugu, Marathi, or Bengali. It mentions Hinglish and Tanglish.

Examples of medical shorthand and terminology include:

- BP
- Rx
- BD
- TDS
- SOS
- Dolo 650
- Augmentin 625
- Pan-D
- Azithral
- “khane ke baad”
- “saapitta piragu”

These are examples from the source, not a complete vocabulary list.

### Voice flow

1. Doctor clicks a large “Hold to Dictate” button or holds Spacebar.
2. Screen displays a live waveform.
3. Doctor speaks a complete note.
4. App transcribes the Indian-accent audio.
5. App removes filler words and formats the note.
6. App extracts patient details, symptoms, medicines, and follow-up.
7. Doctor can speak a correction such as “Change Augmentin to 3 days” or “Remove Pan-D”.
8. The app updates only the affected part without requiring the doctor to record the entire note again.
9. Doctor confirms and prints or generates a clean, WhatsApp-ready prescription.

### Four review cards

The interface should show:

1. Patient Summary
2. Symptoms and Findings
3. Prescription Table
4. Follow-up

The interface should be calm and easy to scan. Do not show only a large unstructured text block.

### Readback and manual editing

- Voice readback is off by default to avoid exposing private patient details to nearby people.
- An optional “Read Back” toggle can speak a short safety summary.
- Each field can also be edited manually.

### Noise and recognition failures

- Use push-to-talk, not an always-on wake word.
- Include microphone noise suppression.
- Support relevant regional Indian accents and mixed-language phrases.
- Use a custom medical word list for Indian medicine brand names.
- Never guess or hallucinate a medicine name or dosage.
- If medicine or dosage confidence is below 85%, highlight the field in amber.
- Show the top two closest Indian brand matches when available.
- Ask the doctor to confirm, for example: “Did you say Augmentin 625 or Azithral 500?”
- If the clip is too noisy, show a message such as “Background noise too high, hold Spacebar to try again”.
- A retry must not erase existing work.

## 2.5 `expectations.md` — Round 2 prototype expectations

### Main objective

Build a working voice-first prototype for India.

- One core flow must work end to end.
- It is not a full product.
- User input must be primarily by voice.
- Any programming language or technology stack is allowed if the application runs with Docker Compose.

### Submission requirements

1. Public GitHub repository that starts without secret keys.
2. YouTube demo, public or unlisted, up to 3 minutes, showing the product working.
3. Pitch deck PDF.
4. Live link is optional.

### Pitch deck limits and content

- Maximum 30 pages.
- Maximum 10 MB.
- Text is read, not images.
- Cover problem and solution, addressable market, third-party dependencies and their cost/availability risks, and go-to-market plan.

### API keys

- Working API keys are not required for evaluator startup.
- Do not commit real keys.
- `.env.example` must list environment variables with placeholder values.
- `docker compose up` must work without `.env` or real keys.
- Main screen must appear.
- Features requiring unavailable keys may show `key not set`.

### Demo

The YouTube video must show a live voice interaction. It is not sufficient to show only screenshots or a static mock-up.

### Other details

- One team member can submit for the whole team.
- Round 1 is complete and unlocks Round 2; Round 1 scores do not affect Round 2 score.
- The same idea continues into Round 3.
- Submission is final after successful verification, so test the repository and links carefully before submission.

---

# 3. Product definition and scope

## 3.1 Product summary

SwaraRx is a voice-first clinical dictation prototype for Indian doctors. It converts spoken clinical notes into a structured document that the doctor can review, correct, confirm, and print.

## 3.2 Prototype scope

The immediate prototype should demonstrate:

- Push-to-talk recording.
- Spacebar recording control.
- Live waveform or recording indicator.
- Live partial transcript preview.
- Finalized transcript.
- Extraction into four clinical cards.
- Medicine/dosage review warnings.
- Voice correction of existing fields.
- Manual field editing.
- Confirmation and printing.
- Keyless application startup and clearly labelled demo fixture.

## 3.3 Explicitly not required for the prototype

- Login or authentication.
- Billing.
- Full EMR.
- Hospital administration.
- Permanent patient records.
- Multi-clinic management.
- WhatsApp sending integration.
- Diagnosis or treatment recommendation.
- A full production desktop app.
- Universal cursor injection into arbitrary third-party applications.
- Distributed microservices.
- Production-scale infrastructure.

## 3.4 Important distinction: original idea vs Round 2 prototype

There is a scope distinction in the original source material:

- The submitted **idea** describes a desktop utility that types into arbitrary existing clinic software at the blinking cursor.
- The submitted **app-builder prompt** specifically requests a working **web prototype**.
- The Round 2 expectation is to build one working end-to-end voice-first prototype, not a full product.

For the current prototype, follow the web-prototype scope in the submitted app-builder prompt. Do not claim that the web prototype can type into arbitrary external EMR applications. Treat universal desktop/EMR insertion as a future product direction unless the owner explicitly changes the scope.

---

# 4. Current engineering decisions

These are decisions already made during project planning. Do not reverse them without explaining why and asking for a decision when needed.

## 4.1 Architecture style: Modular monolith

Use one FastAPI backend divided into well-defined modules.

Do **not** use microservices for the current prototype.

### Why not microservices now?

- There is one main consultation workflow.
- There is no demonstrated need for independent scaling of backend domains.
- There is no demonstrated need for independently deployed services.
- Microservices add network boundaries, failure modes, deployment configuration, observability, and integration testing.
- They would increase implementation effort without directly improving transcription or clinical extraction accuracy.
- The immediate priority is a reliable end-to-end demonstration.

Microservices may be considered later if measured requirements justify independent scaling, release cycles, ownership, or availability boundaries.

## 4.2 Database: No database for the prototype

Use in-memory session state.

Reason:
- Permanent patient records and consultation history are not part of the current prototype flow.
- A database is not necessary to demonstrate recording, extraction, correction, review, and printing.
- Avoid adding database setup and migration work without a requirement.

Known limitations:
- Session data is lost when the backend restarts.
- In-memory state is not shared across multiple backend workers or replicas.
- No persistent consultation history is available.

A database decision is independent of the microservices decision. A modular monolith can use a database later if requirements demand it.

## 4.3 AI providers

The project owner selected:

- **Sarvam AI Dictate** for speech-to-text and transcript finishing.
- **Groq** for clinical information extraction and correction interpretation.

Do not revert to older provider names from earlier draft architecture notes. Sarvam and Groq are the current chosen providers.

API keys are used for live AI processing when configured. The application must still start without them.

## 4.4 AI responsibility split

| Component | Responsibility |
|---|---|
| Sarvam Dictate | Speech recognition and transcript output/formatting |
| Groq LLM | Extract explicit clinical information into structured fields; interpret correction instructions |
| Python/Pydantic | Validate JSON structure, field types, and required shape |
| Deterministic checks | Identify missing fields and apply review rules |
| Doctor | Review, correct, and confirm clinical content |

Do not ask Groq to diagnose or prescribe. Extract only what the doctor explicitly says.

Do not treat valid JSON as proof of clinical correctness.

## 4.5 Transcript preservation

Keep distinct representations:

1. Raw recognized transcript, where available.
2. Finalized transcript.
3. Structured clinical draft.
4. Doctor-corrected document.

Partial transcripts are UI previews only. Clinical extraction should run on finalized transcript text, not on unstable partial events.

## 4.6 Correction workflow

1. Doctor speaks a correction.
2. Sarvam transcribes the correction.
3. Groq receives the current draft and finalized correction text.
4. Groq returns a targeted field patch.
5. Backend validates the patch.
6. Updated card is shown to the doctor.
7. If ambiguous, ask the doctor to clarify; do not guess.

## 4.7 Clinical safety rules

- Never invent a medicine name.
- Never invent a dosage.
- Never invent frequency or duration.
- Never infer a diagnosis or treatment that was not stated.
- Missing information should remain missing/null or be visibly marked for review.
- If medicine or dosage confidence is below the specified 85% threshold, show an amber warning.
- Show the top two possible matches when available.
- The system must not silently choose between ambiguous medicines.
- Doctor confirmation is mandatory.
- A confidence score is not proof of clinical correctness.

The 85% threshold is explicitly in the submitted app-builder prompt. How the selected provider's confidence values map to this threshold must be checked during implementation. Do not fabricate confidence values if the provider does not supply calibrated confidence.

---

# 5. Final system architecture

## 5.1 High-level diagram

```text
┌───────────────────────────────────────────────────────┐
│                       DOCTOR                          │
│              Speaks clinical consultation             │
└──────────────────────────┬────────────────────────────┘
                           │
                           ▼
┌───────────────────────────────────────────────────────┐
│                 FRONTEND: REACT + VITE                │
│                                                       │
│  • Push-to-talk / Spacebar                            │
│  • Microphone capture                                 │
│  • Live waveform                                      │
│  • Partial transcript preview                         │
│  • Four clinical review cards                         │
│  • Voice and manual correction                        │
│  • Confirm and print                                  │
└──────────────────────────┬────────────────────────────┘
                           │
                  WebSocket / HTTPS
                           │
                           ▼
┌───────────────────────────────────────────────────────┐
│              ONE FASTAPI BACKEND                      │
│                 MODULAR MONOLITH                      │
│                                                       │
│  ┌─────────────────────────────────────────────────┐  │
│  │ API / WebSocket handlers                         │  │
│  ├─────────────────────────────────────────────────┤  │
│  │ Audio handling and conversion                    │  │
│  ├─────────────────────────────────────────────────┤  │
│  │ In-memory consultation session manager           │  │
│  ├─────────────────────────────────────────────────┤  │
│  │ Sarvam provider adapter                           │  │
│  ├─────────────────────────────────────────────────┤  │
│  │ Groq provider adapter                             │  │
│  ├─────────────────────────────────────────────────┤  │
│  │ Clinical extraction and correction handler        │  │
│  ├─────────────────────────────────────────────────┤  │
│  │ Pydantic schemas and deterministic review checks  │  │
│  └─────────────────────────────────────────────────┘  │
│                                                       │
│  Demo fixture endpoint and sample consultation       │
└───────────────────────┬───────────────────────────────┘
                        │
              External provider APIs
                        │
             ┌──────────┴──────────┐
             ▼                     ▼
┌──────────────────────┐  ┌────────────────────────┐
│     SARVAM DICTATE   │  │          GROQ          │
│                      │  │                        │
│ Speech recognition   │  │ Clinical extraction    │
│ Transcript output    │  │ Correction handling   │
└──────────────────────┘  └────────────────────────┘
```

## 5.2 Frontend

Technology:
- React
- Vite
- TypeScript

Responsibilities:
- Capture microphone audio.
- Provide push-to-talk and Spacebar controls.
- Display waveform/recording status.
- Display partial transcript preview.
- Display finalized transcript.
- Render four clinical cards.
- Support manual editing.
- Send voice corrections.
- Display review warnings.
- Confirm and print.

## 5.3 Backend

Technology:
- Python
- FastAPI
- WebSocket
- Pydantic

One deployable backend application. Modules are separated in code but are not independent microservices.

Responsibilities:
- Manage WebSocket audio flow.
- Handle audio format conversion.
- Maintain in-memory consultation sessions.
- Connect to Sarvam Dictate.
- Connect to Groq.
- Orchestrate extraction and correction.
- Validate structured output.
- Return review flags and updated clinical document.
- Serve sample demo consultation.

## 5.4 External providers

- Sarvam Dictate: speech recognition.
- Groq: LLM extraction and correction interpretation.

The external providers are not containers in the project's Docker Compose stack.

## 5.5 Deployment

Use Docker Compose with two application containers:

1. Frontend container.
2. Backend container.

No database container is required for the current prototype.

---

# 6. Suggested software repository structure

The project owner wants documentation separated from application source code.

The following is the current proposed structure. The exact placement of `ai_engine/` needs to be kept consistent with the modular-monolith decision: it can be a Python package inside the backend, or a separate source package imported by the backend. It must not accidentally become a separately deployed AI microservice.

```text
AI_Voice_Dictation/
│
├── docs/
│   ├── 01_Business_Discovery/
│   ├── 02_Product_Requirements/
│   ├── 03_UI_UX_Design/
│   ├── 04_System_Architecture/
│   ├── 05_AI_Speech_Engineering/
│   ├── 06_Data_Management/
│   ├── 07_Security_and_Governance/
│   ├── 08_Development/
│   ├── 09_Testing_and_Validation/
│   ├── 10_Deployment_and_Delivery/
│   ├── 11_Monitoring_and_Maintenance/
│   └── 12_Project_Management/
│
├── frontend/
│
├── backend/
│   └── app/
│       ├── api/
│       ├── audio/
│       ├── session/
│       ├── providers/
│       ├── clinical/
│       ├── validation/
│       ├── demo/
│       └── config/
│
├── ai_engine/
│   ├── audio_processing/
│   ├── speech_recognition/
│   ├── language_detection/
│   ├── text_processing/
│   └── evaluation/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
│
├── scripts/
├── infrastructure/
├── data/
├── .env.example
├── .gitignore
├── docker-compose.yml
├── README.md
└── LICENSE
```

### Important repository notes

- The original proposal included a root `requirements.txt`. With a separate frontend and backend, dependencies should be clearly owned by the relevant package. A root requirements file is optional, not a source requirement.
- Keep user-facing demo fixtures separate from automated test fixtures.
- Do not place real patient data in `data/`.
- Do not commit `.env`.
- The `ai_engine/` directory is a code organization choice, not a microservice.
- The project should have one backend runtime for the prototype.

---

# 7. Core processing flows

## 7.1 Voice dictation flow

```text
Doctor presses and holds Speak / Spacebar
        |
        v
Browser captures microphone audio
        |
        v
Frontend sends audio to FastAPI WebSocket
        |
        v
Backend forwards audio to Sarvam Dictate
        |
        +---- Partial transcript event
        |          |
        |          v
        |     UI preview only
        |
        +---- Final transcript event
                   |
                   v
             Groq extraction
                   |
                   v
          Structured clinical JSON
                   |
                   v
           Pydantic validation
                   |
                   v
         Deterministic review checks
                   |
                   v
          Four review cards in UI
                   |
                   v
        Doctor reviews and corrects
                   |
                   v
             Confirm and print
```

Do not trigger clinical extraction on each partial transcript. Wait for the finalized transcript.

## 7.2 Voice correction flow

```text
Doctor speaks a correction
        |
        v
Audio is transcribed by Sarvam
        |
        v
Final correction text
        |
        v
Groq receives current draft + correction
        |
        v
Targeted field patch
        |
        v
Backend validates patch
        |
        v
UI updates affected field
        |
        v
Doctor verifies and confirms
```

If the instruction could refer to multiple medicines or fields, ask for clarification.

## 7.3 Demo fixture flow

- Keep a local sample consultation JSON file in the repository.
- Load it through a backend demo endpoint.
- Use the same schema and frontend review cards as the live flow.
- Create a fresh session copy for each demo load.
- Clearly label the data as sample/demo data.
- Do not automatically load sample data without user action.
- Do not claim that the fixture was generated by live ASR.

---

# 8. Documentation hierarchy and creation plan

The project owner provided a 12-domain documentation structure. Keep Markdown (`.md`) as the documentation format.

## 8.1 Full documentation folder structure

```text
docs/
│
├── 01_Business_Discovery/
│   ├── Problem_Statement.md
│   ├── Business_Requirements_Document_BRD.md
│   ├── Stakeholder_Analysis.md
│   ├── Business_Workflow_Analysis.md
│   ├── Project_Scope.md
│   └── Feasibility_Study.md
│
├── 02_Product_Requirements/
│   ├── Product_Requirements_Document_PRD.md
│   ├── Software_Requirements_Specification_SRS.md
│   ├── Functional_Requirements.md
│   ├── Non_Functional_Requirements.md
│   ├── User_Stories.md
│   ├── Use_Cases.md
│   ├── Acceptance_Criteria.md
│   └── Prototype_Success_Criteria.md
│
├── 03_UI_UX_Design/
│   ├── UI_UX_Requirements.md
│   ├── User_Flow.md
│   ├── Screen_Specifications.md
│   ├── Wireframes/
│   ├── Prototype_Link.md
│   └── Design_System.md
│
├── 04_System_Architecture/
│   ├── High_Level_Design_HLD.md
│   ├── Low_Level_Design_LLD.md
│   ├── System_Architecture.md
│   ├── Data_Flow_Diagram.md
│   ├── Database_Design.md
│   ├── Entity_Relationship_Diagram_ERD.md
│   ├── API_Specification.md
│   └── Technology_Stack_Decision.md
│
├── 05_AI_Speech_Engineering/
│   ├── AI_Model_Selection.md
│   ├── ASR_Requirements.md
│   ├── Audio_Processing_Specification.md
│   ├── Voice_Activity_Detection_VAD.md
│   ├── Language_Detection_Specification.md
│   ├── Multilingual_Speech_Processing.md
│   ├── Code_Switching_Requirements.md
│   ├── Punctuation_and_Text_Normalization.md
│   ├── AI_Prompt_Specification.md
│   ├── AI_Evaluation_Plan.md
│   ├── Model_Evaluation_Report.md
│   └── Speech_Quality_Test_Report.md
│
├── 06_Data_Management/
│   ├── Data_Requirements.md
│   ├── Audio_Dataset_Inventory.md
│   ├── Dataset_Documentation.md
│   ├── Data_Preprocessing.md
│   ├── Data_Labeling_Guidelines.md
│   ├── Data_Privacy_and_Retention.md
│   └── Data_Quality_Report.md
│
├── 07_Security_and_Governance/
│   ├── Security_Requirements.md
│   ├── Threat_Model.md
│   ├── Privacy_Impact_Assessment.md
│   ├── Audio_Data_Protection.md
│   ├── Access_Control_Specification.md
│   ├── AI_Risk_Assessment.md
│   └── Responsible_AI_Guidelines.md
│
├── 08_Development/
│   ├── Development_Plan.md
│   ├── Development_Task_Breakdown.md
│   ├── Git_Branching_Strategy.md
│   ├── Coding_Standards.md
│   ├── Repository_Structure.md
│   ├── Environment_Configuration.md
│   ├── Dependencies_and_Versions.md
│   └── CHANGELOG.md
│
├── 09_Testing_and_Validation/
│   ├── Test_Strategy.md
│   ├── Test_Plan.md
│   ├── Functional_Test_Cases.md
│   ├── Integration_Test_Cases.md
│   ├── Speech_Recognition_Test_Cases.md
│   ├── WER_CER_Evaluation.md
│   ├── Latency_Test_Report.md
│   ├── Noise_and_Accent_Test_Report.md
│   ├── AI_Regression_Testing.md
│   ├── Bug_Reports.md
│   ├── Requirements_Traceability_Matrix_RTM.md
│   └── Prototype_Validation_Report.md
│
├── 10_Deployment_and_Delivery/
│   ├── Deployment_Guide.md
│   ├── Installation_Guide.md
│   ├── Environment_Variables.md
│   ├── CI_CD_Documentation.md
│   ├── Demo_Instructions.md
│   ├── Known_Limitations.md
│   ├── User_Guide.md
│   └── Release_Notes.md
│
├── 11_Monitoring_and_Maintenance/
│   ├── Logging_and_Monitoring.md
│   ├── Performance_Monitoring.md
│   ├── AI_Model_Monitoring.md
│   ├── Error_Handling_and_Recovery.md
│   ├── Backup_and_Recovery.md
│   └── Maintenance_Plan.md
│
└── 12_Project_Management/
    ├── Project_Charter.md
    ├── Project_Timeline.md
    ├── Work_Breakdown_Structure_WBS.md
    ├── Risk_Register.md
    ├── Decision_Log.md
    ├── Change_Request_Log.md
    ├── Meeting_Minutes/
    └── Project_Closure_Report.md
```

## 8.2 Create these 12 documents first, in this exact order

Do not generate all documentation at once. Create and review these documents sequentially:

| Order | Document | Priority |
|---:|---|---|
| 1 | `Problem_Statement.md` | Essential |
| 2 | `Business_Requirements_Document_BRD.md` | Essential |
| 3 | `Product_Requirements_Document_PRD.md` | Essential |
| 4 | `Project_Scope.md` | Essential |
| 5 | `Software_Requirements_Specification_SRS.md` | Essential |
| 6 | `Functional_Requirements.md` | Essential |
| 7 | `Non_Functional_Requirements.md` | Essential |
| 8 | `User_Stories.md` | Essential |
| 9 | `AI_Model_Selection.md` | Essential |
| 10 | `High_Level_Design_HLD.md` | Essential |
| 11 | `AI_Evaluation_Plan.md` | Essential |
| 12 | `Test_Plan.md` | Essential |

### Document-writing rules

- Use Markdown (`.md`).
- Write one document at a time.
- Keep each document focused on its purpose.
- Avoid copying the same content into multiple documents.
- Use traceable requirement IDs where useful.
- Label assumptions and open questions.
- Distinguish proposed targets from measured results.
- Do not state that tests passed until they have been run.
- Do not claim clinical validation without evidence.
- Keep the source requirements traceable to the five original files.
- If a document is not applicable to this prototype, state why instead of inventing content.

### Specific applicability notes

- `Database_Design.md`: document the current no-database decision and known in-memory limitations. Do not invent tables or an ERD.
- `Entity_Relationship_Diagram_ERD.md`: mark not applicable for the current no-database prototype, unless a real persistence requirement is introduced.
- `Voice_Activity_Detection_VAD.md`: do not assume a separate VAD model is needed. Define only what the chosen recording/endpointing approach actually uses.
- `Language_Detection_Specification.md`: do not promise automatic language detection unless the provider and tests support it.
- `Model_Evaluation_Report.md`, `Speech_Quality_Test_Report.md`, and other reports: do not fabricate results. Initially create plans or mark results pending.
- `CI_CD_Documentation.md`: document only a pipeline that is actually configured. Do not claim CI/CD exists because the file is listed.
- `Monitoring_and_Maintenance/`: document prototype-level logging and error handling honestly. Do not imply production monitoring infrastructure exists.

---

# 9. Technical implementation guidance

The following points are engineering recommendations to be verified against the current provider documentation during implementation. They are not all explicit requirements in the original competition files.

## 9.1 Audio pipeline

- Capture microphone audio in the browser.
- Convert audio to the format required by the selected Sarvam Dictate interface.
- If resampling is required, actually resample the signal; do not merely relabel a sample rate.
- Keep API credentials on the backend.
- Handle partial and final transcription events separately.
- Handle stop/end-of-recording and provider completion events.
- Handle timeouts, provider errors, and interrupted connections.
- Preserve the current draft when a recording fails or must be retried.

Verify the exact current Sarvam API protocol, audio format, event names, endpointing options, and limits from official documentation before implementation. Do not rely on remembered event names or outdated API examples.

## 9.2 Transcript formatting

The selected provider is Sarvam Dictate, which can provide transcript finishing options. Verify the current supported options and their effects.

Clinical safety consideration:
- A formatting mode that removes fillers or changes wording may also remove information.
- Preserve raw recognized text where available.
- Compare transcript formatting settings using clinical test examples before selecting a production-like setting.
- Do not silently rewrite uncertain clinical statements.

## 9.3 Groq extraction

The LLM should return structured output matching a defined Pydantic schema.

Recommended safeguards:
- Explicitly instruct the model to extract only facts stated by the doctor.
- Represent missing values as null or an explicit missing state.
- Preserve medicine spelling as recognized unless a verified vocabulary mapping supports a correction.
- Do not infer missing dose, frequency, duration, or route.
- Include source-text evidence for extracted fields where practical as an audit aid.
- Validate the returned JSON.
- Treat malformed or ambiguous output as requiring review.

Source-text evidence is an engineering safeguard, not proof that the extracted clinical fact is correct.

## 9.4 Correction safety

A correction must target only the intended field.

Examples:
- “Change Augmentin to 3 days.”
- “Remove Pan-D.”

If the current document contains multiple possible targets, ask the doctor which one they mean.

Do not overwrite unrelated fields.

## 9.5 Demo and test data

- User-facing demo fixture: a clearly labelled synthetic consultation.
- Automated test fixtures: separate inputs for edge cases.
- Do not use real patient data unless the project has an appropriate lawful basis, consent, access control, and retention design.
- Never include real API keys or patient data in GitHub.

---

# 10. Testing and evaluation

The project should test the complete workflow, not only isolated model calls.

## 10.1 Functional tests

Test:
- Start and stop recording.
- Spacebar behavior.
- Microphone permission denial.
- Partial transcript display.
- Final transcript handling.
- Four-card extraction.
- Manual field editing.
- Voice correction.
- Ambiguous correction handling.
- Low-confidence medicine/dosage warning.
- Noisy audio retry.
- Existing draft preservation after retry.
- Confirm and print.
- Demo fixture load.
- Missing API key startup.

## 10.2 Speech quality tests

Create a representative test set with consented or synthetic examples covering:
- Indian English.
- Relevant regional accents.
- Hinglish.
- Tanglish.
- Other explicitly supported code-mixed languages.
- Medical abbreviations.
- Indian medicine brand names.
- Numbers and dosages.
- Frequency and duration.
- Background noise.
- Clipped or incomplete utterances.
- Similar-sounding medicine names.

Do not claim performance across all Indian accents or languages based on a few examples.

## 10.3 Metrics

Potential evaluation metrics:
- Word Error Rate (WER).
- Character Error Rate (CER).
- Medicine-name exact match rate.
- Dosage exact match rate.
- Frequency and duration exact match rate.
- Field-level extraction accuracy.
- Correction success rate.
- End-to-end latency.
- Retry rate under noise.
- Doctor edit rate.

The submitted impact targets (65% time reduction, >90% prescriptions needing no more than one edit, and 70% adoption among pilot doctors) are proposed pilot targets. They are not current prototype results.

---

# 11. Security, privacy, and clinical governance

The original prompt emphasizes privacy in shared clinic environments and mandatory doctor confirmation. The prototype must not overclaim compliance or production readiness.

Minimum implementation considerations:
- Keep provider keys on the backend.
- Do not log secrets.
- Avoid logging raw patient audio or clinical notes by default.
- Use synthetic demo data.
- Make sample/demo status visible.
- Do not add permanent storage without a documented need.
- Keep readback disabled by default.
- Require doctor review before confirmation.
- Show uncertain clinical fields clearly.
- Handle audio and session cleanup deliberately.
- Document the limitations of in-memory storage.

Do not claim compliance with any specific healthcare law or standard without a separate legal/security assessment.

---

# 12. Submission readiness checklist

## GitHub

- [ ] Repository is public.
- [ ] `docker-compose.yml` exists.
- [ ] `docker compose up --build` starts the app.
- [ ] Exposed frontend port displays the real app.
- [ ] App starts without `.env`.
- [ ] `.env.example` lists required environment variables.
- [ ] No real API keys are committed.
- [ ] Backend reports missing keys clearly.
- [ ] Demo fixture works without API keys.
- [ ] Live AI path works with configured keys.
- [ ] A second person has cloned and run the repository.
- [ ] Original code contribution meets the stated requirement.

## Demo video

- [ ] Uploaded to YouTube.
- [ ] Public or unlisted.
- [ ] 3 minutes or less.
- [ ] Shows live voice interaction.
- [ ] Shows transcript and structured cards.
- [ ] Shows correction or review.
- [ ] Shows confirmation/print flow.
- [ ] Does not present fixture data as live ASR.

## Pitch deck

- [ ] PDF.
- [ ] 30 pages or fewer.
- [ ] 10 MB or less.
- [ ] Problem and solution.
- [ ] Target users and addressable market.
- [ ] Voice/AI/API dependencies.
- [ ] Cost and availability risks.
- [ ] Launch and go-to-market plan.
- [ ] Key information appears as readable text, not only images.

---

# 13. Known limitations and unresolved decisions

Do not silently resolve these. Record a decision when implementation requires it.

1. **Desktop integration:** The submitted idea describes typing into arbitrary EMRs, but the submitted prototype prompt requests a web app. Current prototype scope is web-only.
2. **Sarvam API details:** Verify current API protocol, supported languages, audio format, endpointing, event names, and output behavior from official documentation.
3. **Confidence threshold:** The source specifies a threshold below 85% for medicine/dosage warnings. Verify whether the provider supplies a meaningful confidence score and how it should be interpreted.
4. **Medicine candidate list:** The source requests the top two closest medicine matches. The source does not define the medicine database or matching method. Do not invent a reliable pharmaceutical catalogue.
5. **Medical abbreviation expansion:** The source gives examples such as BD, TDS, and SOS. It does not define a complete abbreviation dictionary or authorize guessing missing instructions.
6. **Language support:** The source lists several Indian languages and code-mixed examples. Exact provider capability and quality must be tested.
7. **Noise suppression:** The source requests microphone noise suppression. Choose and test a practical implementation; do not assume it solves overlapping speech.
8. **Data persistence:** No database is planned for the prototype. If persistence becomes a requirement, revisit data protection, retention, access, and storage architecture.
9. **WhatsApp:** The source mentions WhatsApp-ready output or sending in the product concept, but the current prototype does not require WhatsApp integration. Printing/exporting a clean document is within the focused prototype flow.
10. **Market claims:** User counts, time savings, adoption, accuracy, and pricing in the submitted impact response are estimates or targets until independently validated.

---

# 14. Final architecture decision summary

| Area | Current decision |
|---|---|
| Product | SwaraRx voice-first clinical dictation |
| Prototype type | Web prototype |
| Frontend | React + Vite + TypeScript |
| Backend | Python + FastAPI |
| Architecture | Modular monolith |
| Microservices | Not used |
| Database | Not required for prototype |
| Session state | In-memory |
| Speech recognition | Sarvam AI Dictate |
| Clinical extraction | Groq |
| Structured validation | Pydantic |
| Real-time transport | WebSocket |
| Other API transport | HTTPS |
| Deployment | Docker Compose |
| Containers | Frontend and backend |
| API key handling | Backend environment variables |
| Keyless startup | Required |
| Keyless demo | Clearly labelled synthetic fixture |
| Live demo | Real microphone-to-AI flow with configured keys |
| Core UI | Four clinical review cards |
| Clinical confirmation | Doctor must review and confirm |
| Documentation | Markdown, 12 domains |
| Initial documents | 12 files, created sequentially |

## Final engineering principle

Build the smallest architecture that reliably demonstrates:

**Doctor speaks → Sarvam transcribes → Groq extracts → Python validates → doctor reviews → doctor corrects → doctor confirms → document prints.**

Prioritize clinical documentation reliability, especially medicine names, dosage, frequency, and duration. Do not spend prototype time on microservices, permanent patient-record infrastructure, or features outside the agreed scope.
