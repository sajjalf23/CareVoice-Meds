# CareVoice Meds — Elderly Medication Reminder App

https://pucit-team-vocalai-bse53.atlassian.net/jira/software/projects/MVOICEC/boards/69/timeline

https://www.figma.com/proto/aTVxkCEYqeMzfTk9yMmt4L/MED_VOICE_CARE?node-id=13-2&t=H7ldv0gbbQwK3Q8c-1&starting-point-node-id=13%3A2


**Project 15: Elderly Medication Reminder App with Large-Touch, Voice-First Design (WCAG AAA)**

CareVoice Meds is a dual-platform medication adherence system built for older adults and their family caregivers. It pairs an ultra-accessible, distraction-free elderly patient interface with an automated caregiver monitoring dashboard—implemented both as a live **React / TypeScript / Tailwind CSS** web application and a complete runnable **Flutter** Android/iOS codebase (`flutter/lib/main.dart`).

---

## Core Design & Accessibility Principles (WCAG AAA)

- **Maximum Contrast Palette:** Pure white surfaces (`#FFFFFF`) with pure black typography (`#000000`) and thick `3px–4px` black borders across every screen (patient and caregiver views).
- **Semantic High-Contrast Actions:**
  - Deep Green (`#15803D`) — Confirm / Taken / Save
  - Deep Amber (`#B45309`) — Snooze / Edit / Upcoming Doctor Appointment
  - Deep Red (`#B91C1C`) — Missed Dose / Refill Needed / Delete
- **Elderly-First Typography:** `Atkinson Hyperlegible` typeface (`22px+` / `22sp+` body copy, `32px+` / `32sp+` headers, `tabular-nums` for clocks and countdowns).
- **Large Touch Targets:** Every primary interactive button is at least `80px` / `80dp` tall with `24px` / `24dp` spacing between controls.
- **One Action Per Screen:** Linear, clutter-free navigation without menus, banners, or accidental test controls on the elderly device view.

---

## Features

### 1. Elderly Patient Experience
- **Large-Print Home Schedule (`HomeScreen`):**
  - Live digital clock and date header.
  - Highlighted **Next Medication** card at the top showing the upcoming or snoozed dose (with a live minute countdown when snoozed).
  - Scrollable daily dose list grouped into **Morning**, **Afternoon**, and **Evening** with clear status badges (`Taken`, `Upcoming`, `Snoozed`, `Missed`).
  - **Refill Needed** (`< 5` pills remaining) and **Doctor Appointment** (within 24 hours) banners placed cleanly at the bottom of the schedule, directly above **Caregiver Mode**.
  - **2-Second Long-Press Gate:** Opening **Caregiver Mode** requires holding the button continuously for 2 seconds so elderly users cannot enter configuration screens by accident.

- **Automatic Voice-First Active Alarm (`ActiveAlarmScreen`):**
  - Triggers automatically at each medication's scheduled minute or when a 10-minute snooze expires.
  - **Loud Dual-Oscillator Alarm & TTS:** Plays a compressed multi-tone chime (`AudioContext` + `DynamicsCompressorNode`) followed by slow, full-volume Text-to-Speech (*"Hello, it is time to take your [Name], [Dosage]."*), repeating every 30 seconds until answered.
  - **Hands-Free Voice Confirmation:** Automatically activates the microphone after TTS playback finishes (avoiding audio/mic collision) and recognizes natural confirmation phrases across `5` speech alternatives: *"I have taken it"*, *"Taken"*, *"Took it"*, *"Done"*, *"Finished"*, *"Confirm"*, *"Got it"*, *"Yes"*, *"Yeah"*, *"Yep"*, *"OK"*.
  - **Tap-to-Speak Fallback:** Includes a `TAP TO SPEAK NOW` button if browser microphone permissions require an explicit user gesture.
  - **5-Minute Response Window:** Gives the elderly user `5:00` (`300 seconds`) to confirm or snooze before automatically marking the dose missed.
  - **Giant Touch Controls:** **I HAVE TAKEN IT** (Deep Green) and **REMIND IN 10 MINS** (Deep Amber).

- **10-Second Confirmation & Undo (`ConfirmUndoScreen`):**
  - Displays a full-screen green checkmark, logs the exact confirmation timestamp, decrements pill stock, and speaks *"Thank you, dose recorded."*
  - Provides a 10-second **UNDO (Mistake)** countdown button that restores the medication to `Upcoming`, refunds the pill count, and clears the taken log.

- **Silent Missed-Dose Escalation:**
  - If the 5-minute alarm window expires unanswered, the dose is marked `Missed` and the patient screen calmly returns to `Home` without frightening takeover screens—while silently alerting the caregiver in-app (when consent is enabled).

### 2. Caregiver Portal & Live Dashboard
- **Caregiver Alerts Dashboard (`CaregiverDashboardView`):**
  - Unified WCAG AAA layout matching the elderly screens (`#FFFFFF` / `#000000`, `3px` black borders, `22px+` bold text, `80px+` action buttons).
  - **2x2 Adherence Summary:** Taken Today, Remaining, Missed Alerts, and Low Stock (`< 5` pills).
  - **Automatic In-App Alerts Inbox:** Receives real-time notifications for:
    - **Missed Doses** (if Elderly Consent is enabled), with `Acknowledge` action.
    - **Low Pill Refill** (`< 5` remaining pills), with one-tap **`+30 PILLS`** restock button.
    - **Doctor Appointments** within 24 hours.
    - **Dose Confirmations** logged with timestamps.
- **Caregiver Setup (`CaregiverSetupScreen`):**
  - Caregiver Contact details (Name & Phone Number).
  - Explicit **Elderly User Consent** toggle controlling missed-dose escalation alerts.
  - Doctor Name & upcoming Appointment Date/Time configuration.
  - Full Medication CRUD: **Add** new medications, inline **Edit** (Name, Dosage, Time, Remaining Pills, Instructions), **`+10 PILLS REFILL`**, and **Delete**.
- **Desktop Presentation & Flutter Export (`App.tsx` + `FlutterCodePanel`):**
  - On desktop screens (`lg+`), displays the Elderly Device frame side-by-side with the live Caregiver Dashboard, a **Flutter Code** viewer (with Copy and Download for `main.dart` and `pubspec.yaml`), **Full Screen Elderly App** toggle, and presenter quick-actions (**Set Next Dose Due in 5s**, **Voice: "I have taken it"**, **Reset**).
  - On mobile viewports (`< lg`), renders only the pure elderly interface edge-to-edge.

---

## Technologies Used

### Web Application (Interactive Browser App)
- **Framework & Language:** React `19.0.1`, TypeScript `7.0.2`, Vite `8.3.0`
- **Styling & Typography:** Tailwind CSS v4 (`@tailwindcss/vite`), Google Fonts (`Atkinson Hyperlegible`, `JetBrains Mono`)
- **Icons:** `lucide-react` (`^0.546.0`)
- **Audio & Voice APIs:**
  - Web Audio API (`AudioContext`, dual `triangle` + `sine` oscillators, `DynamicsCompressorNode`) for loud, distortion-free alarm chimes
  - Web Speech API — `window.speechSynthesis` (Text-to-Speech) & `SpeechRecognition` / `webkitSpeechRecognition` (Speech-to-Text with `maxAlternatives = 5`)
  - `navigator.mediaDevices.getUserMedia` for explicit microphone permission fallback
- **Persistence:** Browser `localStorage` with automatic daily midnight schedule reset (`carevoice_meds_v2`, `carevoice_caregiver_v2`, `carevoice_caregiver_notifs_v2`, `carevoice_last_date_v2`)

### Mobile Application (Flutter — `/flutter`)
- **Framework:** Flutter & Dart SDK (`>=3.2.0 <4.0.0`, Material 3)
- **Voice & Audio:** `flutter_tts` (`^4.0.2`), `speech_to_text` (`^7.0.0`)
- **Scheduling & Notifications:** `flutter_local_notifications` (`^17.2.3`), `timezone` (`^0.9.4`)
- **Persistence & Utilities:** `shared_preferences` (`^2.3.2`), `intl` (`^0.19.0`), `url_launcher` (`^6.3.1`)

---

## User Stories

### Elderly Patient User Stories
1. **Reading Today's Medication Schedule Without Confusion**
   - *As an elderly patient with low vision, I want to see the current time, my very next medication at the top of the screen, and my Morning/Afternoon/Evening doses in giant black-on-white text so that I always know what to take next without squinting or navigating menus.*
2. **Hearing & Understanding Medication Alarms Clearly**
   - *As an elderly patient who may be hard of hearing, I want the alarm to ring automatically at my scheduled time with a loud multi-tone chime and slow, clear spoken instructions telling me the medicine name and dosage so that I don't miss doses or have to read tiny text.*
3. **Confirming a Dose Hands-Free by Voice**
   - *As an elderly patient with arthritis or shaky hands, I want to say "Taken", "I have taken it", "Done", or "Yes" aloud when the alarm rings so that my dose is recorded immediately without needing to tap the screen.*
4. **Snoozing a Dose & Seeing It Prioritized Next**
   - *As an elderly patient who is not near my pills when the alarm rings, I want to tap a large "REMIND IN 10 MINS" button and see that snoozed pill move into my "Next Medication" card with a minute countdown so that I know it will ring again in 10 minutes.*
5. **Undoing an Accidental Confirmation**
   - *As an elderly patient, if I accidentally confirm a dose I have not swallowed yet, I want a 10-second full-screen "UNDO (Mistake)" button right after confirming so that I can fix my log and restore my pill count.*
6. **Preventing Accidental Settings Changes**
   - *As an elderly patient, I want the "Caregiver Mode" button to require a 2-second continuous hold so that I never open configuration screens or delete medications by tapping accidentally.*
7. **Seeing Refill & Doctor Reminders at a Glance**
   - *As an elderly patient, I want low-pill warnings (under 5 pills) and upcoming doctor appointments (within 24 hours) displayed at the bottom of my schedule so that I stay informed without cluttering my next-dose card.*

### Caregiver User Stories
8. **Receiving Automatic Missed-Dose Alerts**
   - *As a family caregiver, I want an automatic in-app alert on my Caregiver Dashboard whenever a scheduled alarm goes unanswered for 5 minutes (with the patient's consent enabled) so that I can check in promptly without stressing the patient.*
9. **Tracking Pill Inventory & Refilling Stock**
   - *As a caregiver, I want to be notified automatically in-app when any medication drops below 5 pills and tap a "+30 PILLS" button after picking up a prescription so that my loved one never runs out of critical medicine.*
10. **Managing Medications & Schedules (Add, Edit, Delete)**
    - *As a caregiver, I want to add new medications, edit existing names, dosages, scheduled times, remaining pill counts, or instructions inline, and remove discontinued prescriptions so that the patient's daily schedule stays accurate.*
11. **Respecting Patient Privacy & Consent**
    - *As a caregiver, I want an explicit "Elderly User Consent: Notify Caregiver on Missed Dose" switch in Caregiver Setup so that missed-dose escalation alerts only fire when the patient has consented.*
12. **Monitoring Doctor Visits & Daily Adherence**
    - *As a caregiver, I want a clear summary of doses taken today, remaining doses, missed alerts, and upcoming doctor appointments within 24 hours in the same high-contrast interface so that I can coordinate care effortlessly.*

---

## Pre-Populated Sample Data (First Launch)

On first launch, the app seeds realistic starter data (persisted locally and resettable anytime):
- **08:00 AM** — `Lisinopril` (`10mg`) · `14` pills · *"1 White Pill - Take with water"*
- **01:00 PM** — `Metformin` (`500mg`) · `10` pills · *"1 Oval Pill - Take with lunch"*
- **08:00 PM** — `Atorvastatin` (`20mg`) · `4` pills (triggers low-refill alert) · *"1 Small White Pill - Take at bedtime"*
- **Caregiver:** `Sarah Jenkins (Daughter)` · `+1 (555) 234-5678` · Consent enabled
- **Doctor Appointment:** `Dr. Elena Rostova (Cardiology)` · scheduled `18 hours` ahead (triggers 24h appointment reminder)

---

## Project Structure

```text
├── index.html                          # Entry HTML + Atkinson Hyperlegible & JetBrains Mono fonts
├── metadata.json                       # App metadata & microphone frame permission
├── package.json                        # React/Vite/Tailwind dependencies
├── flutter/
│   ├── pubspec.yaml                    # Flutter dependencies (TTS, STT, notifications, prefs)
│   └── lib/
│       └── main.dart                   # Complete runnable Flutter app (WCAG AAA + voice-first)
└── src/
    ├── App.tsx                         # Main state machine, scheduler, desktop/mobile layout
    ├── index.css                       # Tailwind v4 styles, WCAG focus outlines, tabular-nums
    ├── types/
    │   └── medication.ts               # Medication, CaregiverSettings, Notification & Screen types
    ├── utils/
    │   ├── speech.ts                   # Loud Web Audio chime, TTS, SpeechRecognition & phrase matcher
    │   └── storage.ts                  # localStorage persistence, sample seed, notification sync
    └── components/
        ├── HomeScreen.tsx              # Elderly large-print schedule & bottom alerts + 2s hold gate
        ├── ActiveAlarmScreen.tsx       # 5-min full-screen alarm, TTS/chime loop & voice listener
        ├── ConfirmUndoScreen.tsx       # Green confirmation + 10s Undo countdown
        ├── CaregiverPortalScreen.tsx   # Mobile Caregiver Dashboard & Setup tabs
        ├── CaregiverDashboardView.tsx  # Adherence summary, In-App Alerts inbox & quick refills
        ├── CaregiverSetupScreen.tsx    # Contact, consent toggle, doctor visit & med Add/Edit/Delete
        └── FlutterCodePanel.tsx        # In-app Flutter source viewer, copy & file download
```

---

## Running Locally

### Web Application
```bash
npm install
npm run dev
```
The app runs on `http://localhost:3000`.

### Flutter Mobile Application
1. Create or open a Flutter project (`flutter create elderly_medication_reminder`).
2. Copy `flutter/pubspec.yaml` and `flutter/lib/main.dart` into your Flutter project.
3. Configure microphone and notification permissions in `AndroidManifest.xml` and `Info.plist`.
4. Run:
```bash
flutter pub get
flutter run
```
