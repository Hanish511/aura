# Aura — Voice-First Student Task & Schedule Planner

A voice-first task manager and daily schedule planner built for Indian college and university students.

## Key Features
- **Voice Capture & Quick Samples:** Uses the browser's native Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) alongside one-click sample voice dumps for quick testing.
- **Dynamic Routine Anchors:** Supports default daily anchors (wake, college, home arrival, freshen-up buffer, sleep) plus spoken time updates such as *"Today I will reach home by 2:30"*.
- **Code-Switched Academic Parsing:** Maps mixed regional phrasing (such as Tenglish and Hinglish) and study durations into structured tasks, reminders, and calendar blocks.
- **Ambiguity & Noise Checks:** Flags low-confidence audio or vague timing (like *"tonight"* without an exact hour) so users can confirm or edit before saving.

## Quick Start with Docker (No API Keys Required)

1. Start the application:
   ```bash
   docker compose up --build

## Run Locally without Docker (No API Keys Required)

**Prerequisites:** Node.js

1. Install dependencies:
   `npm install`
2. Start the development server:
   `npm run dev`