import type { MatchResult, Profile, ScamFlag, ScamResult, Scholarship } from "./types";

const QUAL_LABEL: Record<Profile["qualification"], string> = {
  secondary: "secondary school certificate",
  diploma: "diploma",
  bachelor: "bachelor's degree",
  master: "master's degree",
  doctorate: "doctorate",
};

const QUAL_RANK: Record<Profile["qualification"], number> = {
  secondary: 0,
  diploma: 1,
  bachelor: 2,
  master: 3,
  doctorate: 4,
};

/**
 * Australia Awards partner countries modelled conservatively: clearly
 * Indo-Pacific partner examples only. Anyone else gets an honest no with
 * wording that points them to the official country page.
 */
export const AUSTRALIA_AWARDS_PARTNERS = new Set([
  "bangladesh", "cambodia", "fiji", "indonesia", "kiribati", "laos",
  "mongolia", "myanmar", "nauru", "nepal", "pakistan", "papua new guinea",
  "philippines", "samoa", "solomon islands", "sri lanka", "timor-leste",
  "tonga", "tuvalu", "vanuatu", "vietnam",
]);

const MASTERS_ROUTES = new Set(["chevening", "erasmus"]);
const POSTGRAD_ROUTES = new Set(["fulbright", "daad"]);

export function matchScholarship(profile: Profile, s: Scholarship): MatchResult {
  const reasons: string[] = [];
  const blockers: string[] = [];
  const gaps: string[] = [];
  const missingDocuments: string[] = [];
  const preferred = profile.targetRegions.includes(s.region);
  const rank = QUAL_RANK[profile.qualification];
  const citizenship = profile.citizenship.trim();
  const undergradEntry = rank <= 1;

  // Citizenship and residence rules, modelled honestly.
  if (s.id === "australia-awards") {
    if (AUSTRALIA_AWARDS_PARTNERS.has(citizenship.toLowerCase())) {
      gaps.push(
        `Citizenship: ${citizenship} is in this checker's partner-country list, mainly Indo-Pacific countries. Confirm your country's current status, levels and window on the official page, because partner lists change.`,
      );
    } else {
      blockers.push(
        `Citizenship: Australia Awards are for citizens of partner countries, mainly in the Indo-Pacific. ${citizenship || "Your country"} is not in this checker's partner-country list, so treat this route as not eligible unless the official page lists your country.`,
      );
    }
  }
  if (s.id === "chevening") {
    gaps.push(
      `Citizenship: Chevening requires citizenship of an eligible country, and the eligible list is published on the official page. Check ${citizenship || "your country"} on that list before anything else. This checker will not guess the list.`,
    );
    if (profile.workExperienceYears < 2) {
      gaps.push(
        `Work experience: Chevening expects substantial work experience after your undergraduate degree. You entered ${profile.workExperienceYears} year(s), so check the exact requirement on the official page and count all eligible work, including volunteering and internships if the rules allow them.`,
      );
      missingDocuments.push("Work experience evidence");
    } else {
      reasons.push(
        `Work experience: you entered ${profile.workExperienceYears} years, which is the kind of experience Chevening asks for. Confirm how it must be evidenced on the official page.`,
      );
    }
    gaps.push(
      "Return-home condition: Chevening scholars are expected to return to their home country after the award. Apply only if that condition works for your plans.",
    );
  }
  if (s.id === "fulbright") {
    gaps.push(
      `Citizenship and residence: Fulbright runs through participating countries, and rules vary by country. Check the Fulbright commission or US embassy page for ${citizenship || "your country"} (residence: ${profile.residence.trim() || "not stated"}) to confirm you can apply and which fields and levels are open.`,
    );
  }
  if (s.id === "daad") {
    gaps.push(
      `Citizenship and programme rules: DAAD eligibility varies by programme and country. Search the official DAAD database filtered by ${citizenship || "your country"} and your level before planning around any single programme.`,
    );
  }
  if (s.id === "stipendium") {
    gaps.push(
      `Citizenship and nomination: Stipendium Hungaricum runs through partner-country nomination. Check whether ${citizenship || "your country"} is a partner country and how nomination works there. This checker will not guess the partner list.`,
    );
  }
  if (s.id === "mext") {
    gaps.push(
      `Citizenship: MEXT embassy rounds run through the Japanese embassy in your country of nationality. Confirm the embassy for ${citizenship || "your country"} runs the round and level you want.`,
    );
  }
  if (s.id === "erasmus") {
    reasons.push(
      "Citizenship: Erasmus Mundus Joint Masters are open to applicants worldwide in this dataset, so your citizenship does not close this door.",
    );
    gaps.push(
      "Programme rules: you apply to individual joint programmes, and each sets its own requirements, English proof and funded-place competition. Shortlist programmes in your field and read each page in full.",
    );
  }
  if (s.id === "vanier") {
    reasons.push(
      "Citizenship: Vanier is open to Canadian and international doctoral students in this dataset.",
    );
    gaps.push(
      "Nomination: you cannot apply directly. A Canadian university must nominate you, and its internal deadline comes first. Contact target universities and supervisors early.",
    );
    missingDocuments.push("University nomination, arranged through your target university");
  }

  // Generic worldwide rules for the wider database. Routes with hand-written
  // rules above are excluded so nothing is double counted.
  const SPECIFIC = new Set([
    "berea", "bowdoin", "fulbright", "vanier", "chevening", "erasmus",
    "daad", "stipendium", "turkiye", "mext", "csc", "australia-awards",
  ]);
  if (!SPECIFIC.has(s.id)) {
    if (s.citizenshipType === "worldwide") {
      reasons.push(
        "Citizenship: open to applicants worldwide in this dataset, so your citizenship does not close this door.",
      );
    } else if (s.citizenshipType === "citizens-only-varies") {
      if (citizenship.toLowerCase() === s.country.toLowerCase()) {
        gaps.push(
          `Citizenship: this programme is for citizens of ${s.country}. Confirm the current rules on the official page.`,
        );
      } else {
        blockers.push(
          `Citizenship: this programme is for citizens of ${s.country}. With citizenship of ${citizenship || "another country"}, treat it as not eligible unless the official page says otherwise.`,
        );
      }
    } else {
      gaps.push(
        `Citizenship: eligibility varies by programme and country for ${s.name}. Check the official page for ${citizenship || "your country"} before planning around it. This checker will not guess a country list.`,
      );
    }
    const requiredRank = QUAL_RANK[s.qualificationRequired];
    if (rank < requiredRank) {
      blockers.push(
        `Level: this route requires a ${QUAL_LABEL[s.qualificationRequired]}. Your highest qualification is a ${QUAL_LABEL[profile.qualification]}, so that step comes first.`,
      );
    } else if (requiredRank >= 2) {
      reasons.push(
        `Level: your ${QUAL_LABEL[profile.qualification]} meets the qualification level recorded for this route.`,
      );
    }
    if (s.nominationRequired) {
      gaps.push(
        "Nomination: this route requires nomination by a university, government or partner body. You cannot rely on a direct application alone, so check the nomination route on the official page.",
      );
    }
    if (s.workExperienceRequiredYears > profile.workExperienceYears) {
      gaps.push(
        `Work experience: this route records ${s.workExperienceRequiredYears} years of work experience. You entered ${profile.workExperienceYears}, so check what counts on the official page.`,
      );
    }
    if (profile.englishTest === "none" && requiredRank >= 2) {
      gaps.push(
        "English proof: postgraduate routes usually ask for English proof in some form. Check the accepted tests and scores on the official page.",
      );
      missingDocuments.push("English proof in the form your programme asks for");
    }
  }

  // Age rules that are known exactly, undergraduate entry only.
  if (s.maxAgeExclusive !== null && undergradEntry) {
    if (profile.age >= s.maxAgeExclusive) {
      blockers.push(
        `Age rule: undergraduate applicants must be under ${s.maxAgeExclusive}. At ${profile.age}, you are outside that window for undergraduate entry.`,
      );
    } else {
      reasons.push(
        `Age rule: under ${s.maxAgeExclusive} for undergraduate entry, and you are ${profile.age}. You pass this check.`,
      );
    }
  }
  if (s.maxAgeExclusive !== null && !undergradEntry) {
    reasons.push(
      `Age rule: the under-${s.maxAgeExclusive} rule recorded here is for undergraduate entry. With a ${QUAL_LABEL[profile.qualification]}, check the postgraduate rules on the official page instead.`,
    );
  }
  if (s.id === "mext" && undergradEntry) {
    gaps.push(
      "Age cutoff: an undergraduate age cutoff applies, but the exact birth-date window is published in each round guideline. Check your date of birth against the next guideline before investing in exam preparation.",
    );
  }
  if (s.id === "stipendium") {
    reasons.push(
      "Age rule: no under-21 cap is recorded for this route, so a diploma holder is not locked out on age.",
    );
  }

  // Qualification level fit.
  if (MASTERS_ROUTES.has(s.id) && rank < 2) {
    blockers.push(
      `Level: this is a master's route and it requires an undergraduate degree. Your highest qualification is a ${QUAL_LABEL[profile.qualification]}, so finish a bachelor's degree first.`,
    );
  }
  if (POSTGRAD_ROUTES.has(s.id) && rank < 2) {
    blockers.push(
      `Level: this is a postgraduate route. Your highest qualification is a ${QUAL_LABEL[profile.qualification]}, so an undergraduate degree comes first.`,
    );
  }
  if (s.id === "vanier" && rank < 3) {
    blockers.push(
      `Level: Vanier funds doctoral study. Your highest qualification is a ${QUAL_LABEL[profile.qualification]}, so doctoral admission and a university nomination come first.`,
    );
  }
  if (s.id === "vanier" && rank >= 3) {
    reasons.push(
      `Level: with a ${QUAL_LABEL[profile.qualification]}, doctoral study is the right next level for Vanier.`,
    );
  }
  if (s.id === "bowdoin" && profile.qualification !== "secondary") {
    gaps.push(
      `Entry status: aid is for international first-years and there is no transfer aid. With a ${QUAL_LABEL[profile.qualification]}, confirm in writing whether Bowdoin treats you as a first-year before you apply.`,
    );
  }
  if ((s.id === "berea" || s.id === "bowdoin") && rank >= 3) {
    gaps.push(
      `Level: this is an undergraduate route and you already hold a ${QUAL_LABEL[profile.qualification]}. Confirm you would still be considered before applying.`,
    );
  }
  if (profile.qualification === "diploma") {
    reasons.push(
      "Qualification: a diploma plus your secondary certificate keeps undergraduate routes open, and postgraduate routes open where the level fits.",
    );
  }

  // English test position.
  const detScore = profile.englishTest === "det" ? Number(profile.englishScore) : NaN;
  if (s.id === "berea") {
    if (profile.englishTest === "det") {
      if (Number.isFinite(detScore) && detScore < 95) {
        blockers.push(
          `English test: Berea accepts the Duolingo English Test with a minimum of 95 in this dataset. Your score of ${detScore} is below that. Retake before applying.`,
        );
      } else if (Number.isFinite(detScore) && detScore > 0) {
        reasons.push(
          `English test: your DET score of ${detScore} meets the minimum of 95 recorded for Berea.`,
        );
      } else {
        gaps.push(
          "English test: add your DET score. Berea's recorded minimum is 95, and the checker cannot confirm you pass without the number.",
        );
      }
    } else if (profile.englishTest === "none") {
      gaps.push(
        "English test: you have no test yet. Berea accepts the Duolingo English Test, minimum 95 in this dataset.",
      );
      missingDocuments.push("English test score, DET 95 or above in this dataset");
    } else {
      reasons.push(
        "English test: you already hold an English test or proof. Confirm Berea accepts your exact type and score on the official page.",
      );
    }
  }
  if (s.id === "bowdoin") {
    reasons.push(
      "English test: optional for international applicants in this dataset, so a missing test does not block you here.",
    );
  }
  if (s.id === "mext") {
    reasons.push(
      "English test: selection runs through embassy exams, not the Duolingo English Test, so exam preparation is the work that matters.",
    );
  }
  if (
    profile.englishTest === "none" &&
    ["stipendium", "chevening", "erasmus", "daad", "fulbright", "vanier", "australia-awards"].includes(s.id)
  ) {
    gaps.push(
      "English proof: this route or its host universities will ask for English proof in some form. Pick programmes first, then prepare the exact test or letter they accept.",
    );
    missingDocuments.push("English proof in the form your programme asks for");
  }

  // Transcripts.
  if (profile.transcript === "neither") {
    if (s.id === "mext") {
      blockers.push(
        "Transcripts: required for MEXT, and you marked that you have neither secondary nor tertiary transcripts available. Request them from your school first.",
      );
    } else {
      gaps.push(
        "Transcripts: you marked neither secondary nor tertiary transcripts as available. Most routes will ask, so request them early. Schools can be slow.",
      );
    }
    missingDocuments.push("Transcript from your school");
  } else if (s.id === "berea") {
    reasons.push(
      "Secondary proof: a secondary school leaving certificate is accepted as proof of secondary schooling at Berea in this dataset.",
    );
  } else if (s.id === "mext") {
    reasons.push("Transcripts: required for MEXT, and you have transcripts available. Keep certified copies ready.");
  }

  // Passport.
  if (profile.passport === "no") {
    gaps.push(
      "Passport: you do not have one yet. You can research and prepare now, but enrolment and travel will need it. Start the official application in your country early.",
    );
    missingDocuments.push("International passport");
  } else if (profile.passport === "in-progress") {
    gaps.push(
      "Passport: in progress. Keep the application moving, because several routes ask for passport details before final submission.",
    );
  } else {
    reasons.push("Passport: you already hold one, which removes a common last-minute blocker.");
  }

  // Fees and funding need.
  if (s.noApplicationFee) {
    reasons.push("Application fee: none. You can test this route without spending money first.");
  } else if (!profile.canPayFees) {
    gaps.push(
      "Fees: the fee position is not recorded in this dataset and you marked that application fees are a barrier. Check the official page, and ask about waivers before paying anyone anything.",
    );
  }
  if (profile.fundingNeed === "full" && (s.fundingType === "Varies by programme" || s.fundingType === "Partial or varies")) {
    gaps.push(
      "Funding need: you need full funding and this route is partial or varies by programme. Read what the award actually covers on the official page before counting on it.",
    );
  } else if (profile.fundingNeed === "full" && s.fundingType === "Fully funded") {
    reasons.push("Funding need: this is a fully funded route, which matches your need.");
  }

  if (preferred) {
    reasons.push(
      `Preference: ${s.region} is one of your target regions, so this route is ranked higher for you. Preference changes ranking only, never eligibility.`,
    );
  }
  if (profile.gradesBand === "below-average") {
    gaps.push(
      "Grades: your grades band may make competitive routes harder. It does not automatically disqualify you here, but your essay, references and exam preparation need to carry more weight.",
    );
  }

  const verdict = blockers.length > 0 ? "Not eligible" : gaps.length > 0 ? "Possible with gaps" : "Strong fit";

  let nextAction: string;
  if (verdict === "Not eligible") {
    nextAction =
      "Do not spend money or weeks on this route at this level. Put that effort into a route above that fits, and recheck only if your level or circumstances change.";
  } else if (s.status === "Expected") {
    nextAction =
      "Prepare documents and exam practice now, then watch the official page for the announced round. Expected dates move.";
  } else if (gaps.length > 0) {
    nextAction =
      "Close the gaps listed here first, starting with any country check, then verify every rule on the official page before you submit anything.";
  } else {
    nextAction =
      "Verify the current rules and deadline on the official page, then start the application and tick off the document checklist.";
  }

  return {
    scholarship: s,
    verdict,
    reasons,
    blockers,
    gaps,
    missingDocuments: Array.from(new Set(missingDocuments)),
    nextAction,
    preferred,
  };
}

export function matchAll(profile: Profile, scholarships: Scholarship[]): MatchResult[] {
  const rank = { "Strong fit": 0, "Possible with gaps": 1, "Not eligible": 2 } as const;
  return scholarships
    .map((s) => matchScholarship(profile, s))
    .sort((a, b) => {
      if (rank[a.verdict] !== rank[b.verdict]) return rank[a.verdict] - rank[b.verdict];
      if (a.preferred !== b.preferred) return a.preferred ? -1 : 1;
      return a.gaps.length - b.gaps.length;
    });
}

interface ScamRule {
  id: string;
  title: string;
  why: string;
  action: string;
  weight: number;
  pattern: RegExp;
}

const SCAM_RULES: ScamRule[] = [
  {
    id: "fee",
    title: "Asks for payment to secure the opportunity",
    why: "Real scholarship bodies do not sell slots. Requests for a processing fee, slot fee, agent fee or payment to a personal account are the clearest scam signal anywhere in the world.",
    action: "Do not pay. Find the programme on its official government or university domain and apply there, or walk away.",
    weight: 35,
    pattern:
      /(processing fee|slot fee|agent fee|registration fee|pay(ment)? (to|into|via)|transfer (to|into)|send (money|payment)|bank transfer|personal account|pay now|application fee of|western union|moneygram|gift cards?|cryptocurrency|bitcoin)/i,
  },
  {
    id: "guarantee",
    title: "Guarantees admission, a scholarship or a visa",
    why: "No honest person can guarantee a competitive scholarship or a visa decision. A guarantee is a sales tactic, not a real process.",
    action: "Treat every promise of certainty as a lie until the official body confirms it in writing on an official domain.",
    weight: 30,
    pattern: /(guarantee(d|s)?|100% (sure|guaranteed|success)|assured (admission|visa|scholarship)|sure (admission|visa|slot))/i,
  },
  {
    id: "sensitive",
    title: "Asks for government ID, tax ID, bank login, password or one-time codes",
    why: "A scholarship application never needs your national ID number, tax ID, bank login, password or one-time code at the enquiry stage. Sharing them can empty your account or steal your identity.",
    action: "Never share these. Stop the conversation and report the account or number.",
    weight: 35,
    pattern:
      /(government id|national id|tax id|social security|passport number|bank login|online banking|otp|one[- ]time (code|password)|password|atm pin|card pin)/i,
  },
  {
    id: "pressure",
    title: "Uses pressure and a rushed deadline",
    why: "Scammers rush you so you pay before you can verify. Real deadlines are published on official pages and do not expire in a chat message.",
    action: "Slow down on purpose. Verify the deadline on the official page before doing anything.",
    weight: 15,
    pattern: /(act now|limited slots?|only \d+ slots? (left|remaining)|expires? today|last chance|hurry|offer ends (today|tonight)|deadline is today)/i,
  },
  {
    id: "messaging-only",
    title: "Messaging-app-only contact",
    why: "A real programme has an official website, an institutional email address and a published application portal. Contact only through WhatsApp, Telegram or similar apps leaves no paper trail.",
    action: "Ask for the official website and institutional email. If they refuse or dodge, walk away.",
    weight: 15,
    pattern:
      /((whatsapp|telegram|signal|viber) (only|us|me|now)|chat (us|me) on (whatsapp|telegram|signal|viber)|message (us|me) on (whatsapp|telegram|signal|viber)|wa\.me\/|t\.me\/)/i,
  },
  {
    id: "free-email",
    title: "Contact email is a free personal mailbox",
    why: "Universities and governments write from their own domains. A free mailbox address claiming to represent a foreign government is a strong warning sign.",
    action: "Check the sender domain against the official programme website. Apply through the portal you find yourself, not links in the message.",
    weight: 20,
    pattern: /[\w.+-]+@(gmail|yahoo|hotmail|outlook|protonmail|icloud)\.(com|co\.uk)/i,
  },
  {
    id: "no-requirements",
    title: "Full funding with no requirements at all",
    why: "Fully funded routes still ask for results, transcripts, language proof or exams. No documents, no test and no grades usually means there is no real programme behind the post.",
    action: "Compare the claim with the official requirements page. If the official page asks for documents, the post is lying.",
    weight: 20,
    pattern:
      /(no (ielts|toefl|english test|documents?|transcript|grades?|requirements?|exam|degree)( needed| required)?|without (ielts|toefl|documents?|transcript|any documents?))/i,
  },
  {
    id: "bank-details",
    title: "Asks for bank or card details upfront",
    why: "Stipends are paid after selection through official channels. Nobody needs your card details to consider your application.",
    action: "Do not send bank or card details. A real award letter comes first, from an official domain.",
    weight: 30,
    pattern: /(send (your )?(bank|account|card) details|bank details (to|for)|card number|cvv|account number to receive|iban to receive)/i,
  },
];

export function checkScam(text: string): ScamResult {
  const flags: ScamFlag[] = [];
  for (const rule of SCAM_RULES) {
    const found = text.match(rule.pattern);
    if (found) {
      flags.push({
        id: rule.id,
        title: rule.title,
        why: rule.why,
        action: rule.action,
        weight: rule.weight,
        evidence: found[0],
      });
    }
  }
  const score = Math.min(100, flags.reduce((sum, f) => sum + f.weight, 0));
  const level = score >= 50 ? "High concern" : score >= 20 ? "Medium concern" : "Low concern";
  return { score, level, flags };
}

export function checklistAsText(result: MatchResult, ticked: Record<string, boolean>): string {
  const s = result.scholarship;
  const lines = [
    `${s.name}, ${s.country}`,
    `Verdict: ${result.verdict}`,
    `Status: ${s.status}. ${s.statusNote}`,
    `Official page: ${s.officialUrl}`,
    `Dataset last checked: ${s.lastChecked}. Verify on the official page before applying.`,
    "",
    "Document checklist:",
    ...s.documents.map((d) => `${ticked[d] ? "[x]" : "[ ]"} ${d}`),
    "",
    `Next action: ${result.nextAction}`,
  ];
  return lines.join("\n");
}
