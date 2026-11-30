## Prompt

**Submitted**Quality check passed · Evaluation pending

What was asked

Write the prompt you would give an AI app builder to create a working prototype of your idea: the users, the voice flow step by step, what it says back, and how it handles noise, accents and mixed languages.

**What your prompt should cover**

1. Your users. Who they are, and the languages and accents they speak in.  
2. The voice flow, step by step. What people say at each step, and what the product says or shows back.  
3. When things go wrong. Noise, accents, mixed languages and misheard input, and what the product does in each case.  
4. Enough detail to build. Specific enough that two builders would produce nearly the same prototype.

**How your submission is evaluated**

* An AI check reads your prompt when you submit. If it passes, Activity 2 is complete and Activity 3 unlocks on 20 Nov.  
* It checks that this is a real prompt someone could give an AI app builder.  
* Scoring weighs the voice flow most, then how you handle things going wrong and how buildable it is.  
* Up to 50 points toward your Round 1 total.  
* Between 80 and 800 words.

Build a working web prototype of SwaraRx, a voice-first dictation and prescription tool for Indian doctors. Keep it super focused on just one thing: push-to-talk dictation that turns fast spoken notes into a clean prescription with zero keyboard typing. Do not add login screens, billing dashboards, or complicated EMR menus.

Your users and their languages:

My users are solo clinic doctors, dentists, and specialists across Tier-1, Tier-2, and Tier-3 cities in India. They see 40 to 80 patients a day on a Windows PC or laptop, spending only 2 to 4 minutes per patient. They speak fast Indian English mixed with Hindi, Tamil, Telugu, Marathi, or Bengali—basically Hinglish or Tanglish. They naturally mix medical shorthand like BP, Rx, BD, TDS, and SOS with Indian medicine brands like Dolo 650, Augmentin 625, Pan-D, and Azithral, plus local instructions like "khane ke baad" or "saapitta piragu." Typing on a keyboard slows down their waiting room and strains their wrists, so speaking has to be the main way they use this.

The voice flow, step by step:

First, the doctor clicks a big "Hold to Dictate" button or holds down the Spacebar, and the screen shows a live waveform so they know it is listening. Second, they speak the whole note in one breath, like: "Patient 45 male, fever 3 days, mild cough, chest clear. Rx Dolo 650 SOS for fever, Augmentin 625 BD 5 days khane ke baad, Pan-D before breakfast. Review after 5 days." Third, the app transcribes that Indian-accent audio, removes filler words like "uh" or "okay", expands the medical shorthand into clear patient instructions, and fills in the patient details, symptoms, medicines, and follow-up automatically. Fourth, if they want to fix something, they just speak the edit—like "Change Augmentin to 3 days" or "Remove Pan-D"—and it updates only that part without making them re-record everything. Finally, they say "Confirm and print" or click one button to generate a clean, WhatsApp-ready prescription.

What the product says or shows back:

Keep the screen calm and easy to scan in 3 seconds. Break it into four simple cards: Patient Summary, Symptoms and Findings, a Prescription Table showing drug, dose, timing, and days, and Follow-up. Never dump a raw wall of unformatted text. By default, keep voice readback turned off during busy clinic hours so other patients do not overhear private details, and rely on visual confirmation. Add an optional "Read Back" toggle that speaks a quick 4-second safety summary aloud, like "3 medicines added: Dolo 650 SOS, Augmentin 625 twice daily for 5 days, Pan-D before breakfast." Also let them click any field to edit it quickly as a backup.

Noise, accents, mixed languages and misheard input:

Indian clinics are noisy, with ceiling fans, street traffic, and patients talking in the background. Use push-to-talk only, never an always-on wake word, and add noise suppression on the mic. Convert regional Indian accents and mixed-language phrases into clean English clinical notes, while keeping Indian pharma brand names accurate using a custom medical word list. Most importantly, never guess or hallucinate a medicine name or dosage. If the confidence on any drug or dose is below 85 percent, or if background noise cuts off the audio, highlight that exact field in amber with a question mark, show the top two closest Indian brand matches, and ask: "Did you say Augmentin 625 or Azithral 500? Tap or speak to confirm." If the whole clip is too noisy to understand, show a small message saying "Background noise too high, hold Spacebar to try again" without erasing anything already on the screen.

&nbsp;

594 words

&nbsp;