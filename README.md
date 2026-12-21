# Scholarship Fit Checker

Know if a scholarship fits before you spend money applying, wherever in the world you live.

I am Tawfeeqoh Hamzat, a diploma graduate in Computer Science hunting fully funded scholarships myself. On that hunt I kept seeing the same two losses, and they happen in every country. Students spend weeks and scarce money applying for routes they were never eligible for, because a citizenship list, an age cutoff or a qualification rule quietly ruled them out. And students fall for listings that were never real, because somebody in a chat promised guaranteed admission for a processing fee.

This application answers both problems honestly. You enter where you stand, and it checks you against a large and growing database of major worldwide scholarships: which routes fit, which have gaps you can close, and which are a no, with the exact reason every time. Then you can paste any listing you have been sent and get its red flags named and explained.

## What it does

- Profile check with no account: age, country of citizenship and residence (type any country), highest qualification from secondary school through diploma, bachelor's, master's and doctorate, field, grades band, years of work experience, English test (IELTS, TOEFL, DET, PTE or medium of instruction letter) with score, passport status, transcripts, whether application fees are a barrier, funding need, and target regions.
- 104 major scholarship routes checked at once: government programmes, university full-funding and need-based aid, and foundation awards, across North America, Europe, Asia, Africa, Oceania, the Middle East, Latin America and multi-region programmes.
- Search by scholarship, provider, country or field. Filters by verdict, funding type, destination region and level. Sorting by fit, status or name. Results load twelve at a time with a show-more button, so the page stays clean on a phone.
- Three verdicts: Strong fit, Possible with gaps, and Not eligible. Ineligible routes stay visible with the blocking reason, because an honest no is the product.
- Every verdict lists what works in your favour, the gaps to close, missing documents, and one clear next action. Target regions affect ranking only, never eligibility.
- A document checklist per scholarship that you can tick off, saved on your device, with download and print.
- A scam checker for pasted listings from anywhere. It flags payment requests, guaranteed admission or visa claims, requests for government ID, tax ID, bank login, passwords or one-time codes, pressure deadlines, messaging-app-only contact, free personal email addresses, full funding with no requirements, and upfront bank or card details. Each flag shows the triggering text, why it matters and what to do. The score is transparent, and the tool says plainly that it cannot prove a listing is safe.
- Your profile and checklist ticks are saved in localStorage on your device only, under a versioned key. Nothing is sent anywhere in the standalone demo.

## The database, and its limits

One canonical dataset file, `server/scholarships.json`, is shared by both runtimes. The Python backend seeds SQLite from it, and the React frontend imports the same file, so the database can never drift between them.

Each entry records: name, provider, destination country and region, levels, fields, funding type and coverage, citizenship eligibility type and rule, age rule, qualification required, English test position, work experience, nomination requirement, application fee position, documents, official URL, status, last checked date, and notes.

Coverage at last check, 21 December 2026: 104 routes. By region: Europe 33, Asia 28, North America 15, Africa 8, Middle East 6, Oceania 5, Latin America 3, multiple regions 6. By level: multiple levels 50, undergraduate 17, master's 16, postgraduate 14, doctoral 6, secondary 1.

Honesty limits, plainly:

- This is a large and growing database of major worldwide scholarships. It is not literally every scholarship on Earth, and it never claims to be.
- Facts are conservative. Deadlines, amounts and citizenship lists are not invented. Where a rule varies by country or programme, the checker says so and returns Possible with gaps with a country check, never a false Strong fit and never a false rejection.
- Expected dates are labelled expected. Every route links to an official domain and shows its last checked date.
- Rules and deadlines change. The official page always has the final word. Verify before applying, and never pay anyone for a scholarship slot.

## How the rule engine works

The same rules run in TypeScript (`src/logic.ts`) for the standalone demo and in Python (`server/main.py`) behind the API. Twelve routes carry hand-written rules where the detail is known exactly, including age cutoffs, the Berea DET minimum, Chevening citizenship and work experience, Erasmus Mundus worldwide eligibility, Vanier university nomination, and Australia Awards partner-country honesty. The wider database uses generic rules driven by each entry's structured fields: citizenship type, qualification required, nomination, work experience, English proof, funding need, transcripts, passport and fees.

Verdict logic is simple and visible: any blocker means Not eligible, any gap means Possible with gaps, otherwise Strong fit. Every blocker, gap and reason is written in plain English with the exact rule behind it.

## Adding scholarships

1. Add one object to `server/scholarships.json` with every field listed above. Link only to an official domain you are confident in. State only facts you can stand behind; where rules vary, set the citizenship type to a varies value and say so in the rule text.
2. Run the validator. It fails on fewer than 80 routes, duplicate names or ids, a missing official URL, or missing eligibility fields:

```bash
python3 server/validate_dataset.py
```

3. Run the tests. Dataset validation also lives in the test suites, so a bad entry fails CI-style checks on both sides:

```bash
npm test
server/.venv/bin/python -m pytest server/test_main.py -q
```

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript strict, Vite, handwritten CSS |
| Backend | Python, FastAPI, Pydantic |
| Database | SQLite, seeded from the canonical JSON dataset |
| Tests | Vitest for the rule engine and dataset, pytest for the API |

API endpoints: `GET /api/health`, `GET /api/scholarships`, `POST /api/match`, `POST /api/scam-check`.

## Run it

Frontend, standalone demo with the full database and rules in the browser:

```bash
npm install
npm run dev
```

Backend, optional:

```bash
python3 -m venv server/.venv
server/.venv/bin/pip install -r server/requirements.txt
server/.venv/bin/uvicorn main:app --app-dir server --reload
```

Tests and production build:

```bash
npm test
npm run build
python3 server/validate_dataset.py
server/.venv/bin/python -m pytest server/test_main.py -q
```

## Project structure

```text
src/App.tsx          interface, profile form, search, filters, results, scam checker
src/data.ts          imports the canonical dataset, regions, levels, country suggestions
src/logic.ts         rule engine and scam flags, TypeScript
src/logic.test.ts    matching, scam and dataset validation tests
src/types.ts         shared types
server/scholarships.json   the canonical worldwide dataset, 104 routes
server/main.py       FastAPI app, SQLite seeding, rule engine, scam flags, Python
server/test_main.py  API, matching and dataset tests
server/validate_dataset.py   dataset validator for new entries
screenshots/         desktop, 390px and 360px rendered checks
```

## Next steps

- Grow the database programme by programme, with a fresh official-page check and a new last checked date per entry.
- Deep links to application pages where they are stable, instead of official home domains.
- Deadline tracking only where a date is published and verified, never guessed.
- Email or push alerts for routes that match a saved profile.
