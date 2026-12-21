"""Scholarship Fit Checker API, worldwide.

FastAPI plus SQLite. One canonical dataset, scholarships.json, seeds SQL
here and is imported by the React frontend, so both runtimes share the
same 100-plus route database. Rules mirror src/logic.ts: citizenship and
qualification rules are modelled honestly, varies means Possible with
gaps and a country check, never a guessed Strong fit or rejection.
"""

from __future__ import annotations

import json
import re
import sqlite3
from pathlib import Path
from typing import Literal

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BASE = Path(__file__).parent
DATA_FILE = BASE / "scholarships.json"
DB_FILE = BASE / "scholarships.db"

app = FastAPI(title="Scholarship Fit Checker API", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

QUAL_RANK = {"secondary": 0, "diploma": 1, "bachelor": 2, "master": 3, "doctorate": 4}
QUAL_LABEL = {
    "secondary": "secondary school certificate",
    "diploma": "diploma",
    "bachelor": "bachelor's degree",
    "master": "master's degree",
    "doctorate": "doctorate",
}
AUSTRALIA_AWARDS_PARTNERS = {
    "bangladesh", "cambodia", "fiji", "indonesia", "kiribati", "laos",
    "mongolia", "myanmar", "nauru", "nepal", "pakistan", "papua new guinea",
    "philippines", "samoa", "solomon islands", "sri lanka", "timor-leste",
    "tonga", "tuvalu", "vanuatu", "vietnam",
}
SPECIFIC = {
    "berea", "bowdoin", "fulbright", "vanier", "chevening", "erasmus",
    "daad", "stipendium", "turkiye", "mext", "csc", "australia-awards",
}


def seed_database() -> None:
    routes = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    conn = sqlite3.connect(DB_FILE)
    try:
        conn.execute("DROP TABLE IF EXISTS scholarships")
        conn.execute(
            """
            CREATE TABLE scholarships (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL UNIQUE,
                provider TEXT NOT NULL,
                country TEXT NOT NULL,
                region TEXT NOT NULL,
                level TEXT NOT NULL,
                funding_type TEXT NOT NULL,
                status TEXT NOT NULL,
                max_age_exclusive INTEGER,
                payload TEXT NOT NULL
            )
            """
        )
        conn.execute("DELETE FROM scholarships")
        conn.executemany(
            "INSERT INTO scholarships VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                (
                    r["id"], r["name"], r["provider"], r["country"], r["region"],
                    r["level"], r["fundingType"], r["status"],
                    r["maxAgeExclusive"], json.dumps(r),
                )
                for r in routes
            ],
        )
        conn.commit()
    finally:
        conn.close()


def load_routes() -> list[dict]:
    seed_database()
    conn = sqlite3.connect(DB_FILE)
    try:
        rows = conn.execute("SELECT payload FROM scholarships ORDER BY name").fetchall()
    finally:
        conn.close()
    return [json.loads(row[0]) for row in rows]


class Profile(BaseModel):
    age: int = Field(ge=15, le=70)
    citizenship: str = Field(min_length=2, max_length=80)
    residence: str = Field(min_length=2, max_length=80)
    qualification: Literal["secondary", "diploma", "bachelor", "master", "doctorate"]
    field: str = ""
    gradesBand: str = ""
    workExperienceYears: int = Field(default=0, ge=0, le=50)
    englishTest: Literal["none", "det", "ielts", "toefl", "pte", "moi"] = "none"
    englishScore: str = ""
    passport: Literal["yes", "no", "in-progress"] = "no"
    transcript: Literal["secondary", "tertiary", "both", "neither"] = "neither"
    canPayFees: bool = False
    fundingNeed: Literal["full", "partial-ok", "any"] = "full"
    targetRegions: list[str] = []


class ScamRequest(BaseModel):
    text: str = Field(min_length=1, max_length=20000)


def match_route(profile: Profile, route: dict) -> dict:
    reasons: list[str] = []
    blockers: list[str] = []
    gaps: list[str] = []
    missing: list[str] = []
    rid = route["id"]
    preferred = route["region"] in profile.targetRegions
    rank = QUAL_RANK[profile.qualification]
    citizenship = profile.citizenship.strip()
    undergrad = rank <= 1

    # Hand-written citizenship rules for the original twelve routes.
    if rid == "australia-awards":
        if citizenship.lower() in AUSTRALIA_AWARDS_PARTNERS:
            gaps.append(
                f"Citizenship: {citizenship} is in this checker's partner-country list, mainly Indo-Pacific countries. Confirm your country's current status on the official page."
            )
        else:
            blockers.append(
                f"Citizenship: Australia Awards are for citizens of partner countries, mainly in the Indo-Pacific. {citizenship} is not in this checker's partner-country list, so treat this route as not eligible unless the official page lists your country."
            )
    if rid == "chevening":
        gaps.append(
            f"Citizenship: Chevening requires citizenship of an eligible country, and the eligible list is published on the official page. Check {citizenship} on that list before anything else. This checker will not guess the list."
        )
        if profile.workExperienceYears < 2:
            gaps.append(
                f"Work experience: Chevening expects substantial work experience after your undergraduate degree. You entered {profile.workExperienceYears} year(s), so check the exact requirement on the official page."
            )
            missing.append("Work experience evidence")
        else:
            reasons.append(
                f"Work experience: you entered {profile.workExperienceYears} years, which is the kind of experience Chevening asks for."
            )
        gaps.append(
            "Return-home condition: Chevening scholars are expected to return to their home country after the award."
        )
    if rid == "fulbright":
        gaps.append(
            f"Citizenship and residence: Fulbright runs through participating countries, and rules vary by country. Check the Fulbright commission or US embassy page for {citizenship} (residence: {profile.residence.strip()})."
        )
    if rid == "daad":
        gaps.append(
            f"Citizenship and programme rules: DAAD eligibility varies by programme and country. Search the official DAAD database filtered by {citizenship} and your level."
        )
    if rid == "stipendium":
        gaps.append(
            f"Citizenship and nomination: Stipendium Hungaricum runs through partner-country nomination. Check whether {citizenship} is a partner country and how nomination works there."
        )
        reasons.append("Age rule: no under-21 cap is recorded for this route, so a diploma holder is not locked out on age.")
    if rid == "mext":
        gaps.append(
            f"Citizenship: MEXT embassy rounds run through the Japanese embassy in your country of nationality. Confirm the embassy for {citizenship} runs the round you want."
        )
        reasons.append("English test: selection runs through embassy exams, not the Duolingo English Test.")
        if undergrad:
            gaps.append(
                "Age cutoff: an undergraduate age cutoff applies, but the exact birth-date window is published in each round guideline."
            )
    if rid == "erasmus":
        reasons.append("Citizenship: Erasmus Mundus Joint Masters are open to applicants worldwide in this dataset.")
        gaps.append(
            "Programme rules: you apply to individual joint programmes, and each sets its own requirements, English proof and funded-place competition."
        )
    if rid == "vanier":
        reasons.append("Citizenship: Vanier is open to Canadian and international doctoral students in this dataset.")
        gaps.append(
            "Nomination: you cannot apply directly. A Canadian university must nominate you, and its internal deadline comes first."
        )
        missing.append("University nomination, arranged through your target university")

    # Generic worldwide rules for the wider database.
    if rid not in SPECIFIC:
        ctype = route.get("citizenshipType", "varies")
        if ctype == "worldwide":
            reasons.append("Citizenship: open to applicants worldwide in this dataset.")
        elif ctype == "citizens-only-varies":
            if citizenship.lower() == route["country"].lower():
                gaps.append(f"Citizenship: this programme is for citizens of {route['country']}. Confirm the current rules on the official page.")
            else:
                blockers.append(
                    f"Citizenship: this programme is for citizens of {route['country']}. With citizenship of {citizenship}, treat it as not eligible unless the official page says otherwise."
                )
        else:
            gaps.append(
                f"Citizenship: eligibility varies by programme and country for {route['name']}. Check the official page for {citizenship} before planning around it. This checker will not guess a country list."
            )
        required = QUAL_RANK.get(route.get("qualificationRequired", "secondary"), 0)
        if rank < required:
            blockers.append(
                f"Level: this route requires a {QUAL_LABEL[route['qualificationRequired']]}. Your highest qualification is a {QUAL_LABEL[profile.qualification]}, so that step comes first."
            )
        elif required >= 2:
            reasons.append("Level: your qualification meets the level recorded for this route.")
        if route.get("nominationRequired"):
            gaps.append("Nomination: this route requires nomination by a university, government or partner body.")
        if route.get("workExperienceRequiredYears", 0) > profile.workExperienceYears:
            gaps.append(
                f"Work experience: this route records {route['workExperienceRequiredYears']} years of work experience. You entered {profile.workExperienceYears}."
            )
        if profile.englishTest == "none" and required >= 2:
            gaps.append("English proof: postgraduate routes usually ask for English proof in some form.")
            missing.append("English proof in the form your programme asks for")

    # Age rules known exactly, undergraduate entry only.
    max_age = route.get("maxAgeExclusive")
    if max_age is not None and undergrad:
        if profile.age >= max_age:
            blockers.append(
                f"Age rule: undergraduate applicants must be under {max_age}. At {profile.age}, you are outside that window for undergraduate entry."
            )
        else:
            reasons.append(f"Age rule: under {max_age} for undergraduate entry, and you are {profile.age}. You pass this check.")
    elif max_age is not None:
        reasons.append(
            f"Age rule: the under-{max_age} rule recorded here is for undergraduate entry. Check the postgraduate rules on the official page."
        )

    # Level fit for hand-written routes.
    if rid in {"chevening", "erasmus", "fulbright", "daad"} and rank < 2:
        blockers.append(
            f"Level: this is a postgraduate route requiring an undergraduate degree. Your highest qualification is a {QUAL_LABEL[profile.qualification]}."
        )
    if rid == "vanier":
        if rank < 3:
            blockers.append(
                f"Level: Vanier funds doctoral study. Your highest qualification is a {QUAL_LABEL[profile.qualification]}."
            )
        else:
            reasons.append("Level: doctoral study is the right next level for Vanier.")
    if rid == "bowdoin" and profile.qualification != "secondary":
        gaps.append(
            "Entry status: aid is for international first-years and there is no transfer aid. Confirm in writing whether Bowdoin treats you as a first-year."
        )
        reasons.append("English test: optional for international applicants in this dataset.")
    if rid in {"berea", "bowdoin"} and rank >= 3:
        gaps.append("Level: this is an undergraduate route and you already hold a postgraduate degree. Confirm you would still be considered.")
    if profile.qualification == "diploma":
        reasons.append("Qualification: a diploma plus your secondary certificate keeps undergraduate routes open.")

    # English, Berea DET minimum.
    if rid == "berea":
        if profile.englishTest == "det":
            try:
                det = float(profile.englishScore)
            except ValueError:
                det = None
            if det is not None and det < 95:
                blockers.append(
                    f"English test: Berea accepts the Duolingo English Test with a minimum of 95 in this dataset. Your score of {profile.englishScore} is below that."
                )
            elif det is not None:
                reasons.append(f"English test: your DET score of {profile.englishScore} meets the minimum of 95 recorded for Berea.")
            else:
                gaps.append("English test: add your DET score. Berea's recorded minimum is 95.")
        elif profile.englishTest == "none":
            gaps.append("English test: you have no test yet. Berea accepts the Duolingo English Test, minimum 95 in this dataset.")
            missing.append("English test score, DET 95 or above in this dataset")
        else:
            reasons.append("English test: you already hold an English test or proof. Confirm Berea accepts your exact type and score.")
    if profile.englishTest == "none" and rid in {
        "stipendium", "chevening", "erasmus", "daad", "fulbright", "vanier", "australia-awards"
    }:
        gaps.append("English proof: this route or its host universities will ask for English proof in some form.")
        missing.append("English proof in the form your programme asks for")

    # Transcripts, passport, fees, funding.
    if profile.transcript == "neither":
        if rid == "mext":
            blockers.append("Transcripts: required for MEXT, and you marked that you have neither secondary nor tertiary transcripts available.")
        else:
            gaps.append("Transcripts: you marked neither secondary nor tertiary transcripts as available. Request them early.")
        missing.append("Transcript from your school")
    elif rid == "mext":
        reasons.append("Transcripts: required for MEXT, and you have them available.")
    if profile.passport == "no":
        gaps.append("Passport: you do not have one yet. Prepare now, but enrolment and travel will need it.")
        missing.append("International passport")
    elif profile.passport == "in-progress":
        gaps.append("Passport: in progress. Keep the application moving.")
    else:
        reasons.append("Passport: you already hold one.")
    if route.get("noApplicationFee"):
        reasons.append("Application fee: none.")
    elif not profile.canPayFees:
        gaps.append("Fees: the fee position is not recorded in this dataset and you marked that application fees are a barrier. Check the official page.")
    if profile.fundingNeed == "full" and route.get("fundingType") in {"Varies by programme", "Partial or varies"}:
        gaps.append("Funding need: you need full funding and this route is partial or varies by programme. Read what the award actually covers.")
    elif profile.fundingNeed == "full" and route.get("fundingType") == "Fully funded":
        reasons.append("Funding need: this is a fully funded route, which matches your need.")
    if preferred:
        reasons.append(f"Preference: {route['region']} is one of your target regions. Preference changes ranking only, never eligibility.")
    if profile.gradesBand == "below-average":
        gaps.append("Grades: your grades band may make competitive routes harder, without automatically disqualifying you here.")

    verdict = "Not eligible" if blockers else "Possible with gaps" if gaps else "Strong fit"
    if verdict == "Not eligible":
        next_action = "Do not spend money or weeks on this route at this level. Put that effort into a route that fits."
    elif route.get("status") == "Expected":
        next_action = "Prepare documents now, then watch the official page for the announced round. Expected dates move."
    elif gaps:
        next_action = "Close the gaps listed here first, starting with any country check, then verify every rule on the official page."
    else:
        next_action = "Verify the current rules and deadline on the official page, then start the application."
    return {
        "scholarship": route,
        "verdict": verdict,
        "reasons": reasons,
        "blockers": blockers,
        "gaps": gaps,
        "missingDocuments": sorted(set(missing)),
        "nextAction": next_action,
        "preferred": preferred,
    }


SCAM_RULES = [
    ("fee", "Asks for payment to secure the opportunity",
     "Real scholarship bodies do not sell slots. Requests for a processing fee, slot fee, agent fee or payment to a personal account are the clearest scam signal anywhere in the world.",
     "Do not pay. Find the programme on its official domain and apply there, or walk away.", 35,
     r"(processing fee|slot fee|agent fee|registration fee|pay(ment)? (to|into|via)|transfer (to|into)|send (money|payment)|bank transfer|personal account|pay now|application fee of|western union|moneygram|gift cards?|cryptocurrency|bitcoin)"),
    ("guarantee", "Guarantees admission, a scholarship or a visa",
     "No honest person can guarantee a competitive scholarship or a visa decision.",
     "Treat every promise of certainty as a lie until the official body confirms it on an official domain.", 30,
     r"(guarantee(d|s)?|100% (sure|guaranteed|success)|assured (admission|visa|scholarship)|sure (admission|visa|slot))"),
    ("sensitive", "Asks for government ID, tax ID, bank login, password or one-time codes",
     "A scholarship application never needs your national ID number, tax ID, bank login, password or one-time code at the enquiry stage.",
     "Never share these. Stop the conversation and report the account or number.", 35,
     r"(government id|national id|tax id|social security|passport number|bank login|online banking|otp|one[- ]time (code|password)|password|atm pin|card pin)"),
    ("pressure", "Uses pressure and a rushed deadline",
     "Scammers rush you so you pay before you can verify. Real deadlines are published on official pages.",
     "Slow down on purpose. Verify the deadline on the official page first.", 15,
     r"(act now|limited slots?|only \d+ slots? (left|remaining)|expires? today|last chance|hurry|offer ends (today|tonight)|deadline is today)"),
    ("messaging-only", "Messaging-app-only contact",
     "A real programme has an official website, an institutional email address and a published application portal. Contact only through messaging apps leaves no paper trail.",
     "Ask for the official website and institutional email. If they dodge, walk away.", 15,
     r"((whatsapp|telegram|signal|viber) (only|us|me|now)|chat (us|me) on (whatsapp|telegram|signal|viber)|message (us|me) on (whatsapp|telegram|signal|viber)|wa\.me/|t\.me/)"),
    ("free-email", "Contact email is a free personal mailbox",
     "Universities and governments write from their own domains, not free mailboxes.",
     "Check the sender domain against the official programme website.", 20,
     r"[\w.+-]+@(gmail|yahoo|hotmail|outlook|protonmail|icloud)\.(com|co\.uk)"),
    ("no-requirements", "Full funding with no requirements at all",
     "Fully funded routes still ask for results, transcripts, language proof or exams.",
     "Compare the claim with the official requirements page.", 20,
     r"(no (ielts|toefl|english test|documents?|transcript|grades?|requirements?|exam|degree)( needed| required)?|without (ielts|toefl|documents?|transcript|any documents?))"),
    ("bank-details", "Asks for bank or card details upfront",
     "Stipends are paid after selection through official channels. Nobody needs your card details to consider your application.",
     "Do not send bank or card details.", 30,
     r"(send (your )?(bank|account|card) details|bank details (to|for)|card number|cvv|account number to receive|iban to receive)"),
]


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "routes": len(load_routes())}


@app.get("/api/scholarships")
def scholarships() -> dict:
    routes = load_routes()
    return {
        "count": len(routes),
        "disclaimer": (
            "A large and growing database of major worldwide scholarships, "
            "not literally every scholarship on Earth. Verify every rule "
            "and deadline on the official page before applying."
        ),
        "scholarships": routes,
    }


@app.post("/api/match")
def match(profile: Profile) -> dict:
    rank = {"Strong fit": 0, "Possible with gaps": 1, "Not eligible": 2}
    results = [match_route(profile, route) for route in load_routes()]
    results.sort(key=lambda r: (rank[r["verdict"]], not r["preferred"], len(r["gaps"])))
    return {"count": len(results), "results": results}


@app.post("/api/scam-check")
def scam_check(request: ScamRequest) -> dict:
    flags = []
    for flag_id, title, why, action, weight, pattern in SCAM_RULES:
        found = re.search(pattern, request.text, flags=re.IGNORECASE)
        if found:
            flags.append({
                "id": flag_id, "title": title, "why": why, "action": action,
                "weight": weight, "evidence": found.group(0),
            })
    score = min(100, sum(f["weight"] for f in flags))
    level = "High concern" if score >= 50 else "Medium concern" if score >= 20 else "Low concern"
    return {"score": score, "level": level, "flags": flags,
            "disclaimer": "This check cannot prove a listing is safe."}
