import { describe, expect, it } from "vitest";
import { SCHOLARSHIPS } from "./data";
import { checkScam, matchAll, matchScholarship } from "./logic";
import type { Profile } from "./types";

const nigerianDiploma: Profile = {
  age: 21,
  citizenship: "Nigeria",
  residence: "Nigeria",
  qualification: "diploma",
  field: "Computer Science",
  gradesBand: "excellent",
  workExperienceYears: 0,
  englishTest: "det",
  englishScore: "110",
  passport: "yes",
  transcript: "both",
  canPayFees: false,
  fundingNeed: "full",
  targetRegions: [],
};

const indianBachelor: Profile = {
  ...nigerianDiploma,
  age: 24,
  citizenship: "India",
  residence: "India",
  qualification: "bachelor",
  workExperienceYears: 3,
  englishTest: "ielts",
  englishScore: "7.5",
  targetRegions: ["Europe"],
};

const brazilianBachelor: Profile = {
  ...indianBachelor,
  citizenship: "Brazil",
  residence: "Brazil",
};

const doctoralProfile: Profile = {
  ...indianBachelor,
  age: 29,
  qualification: "master",
  field: "Public Health",
};

function byId(id: string) {
  const found = SCHOLARSHIPS.find((s) => s.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
}

describe("worldwide dataset", () => {
  it("has at least 80 routes across every major destination region, all valid", () => {
    expect(SCHOLARSHIPS.length).toBeGreaterThanOrEqual(80);
    const regions = new Set(SCHOLARSHIPS.map((s) => s.region));
    for (const region of ["North America", "Europe", "Asia", "Africa", "Oceania", "Middle East", "Latin America"]) {
      expect(regions.has(region), region).toBe(true);
    }
    expect(new Set(SCHOLARSHIPS.map((s) => s.name)).size).toBe(SCHOLARSHIPS.length);
    expect(new Set(SCHOLARSHIPS.map((s) => s.id)).size).toBe(SCHOLARSHIPS.length);
    for (const s of SCHOLARSHIPS) {
      expect(s.officialUrl, s.name).toMatch(/^https:\/\//);
      expect(s.lastChecked, s.name).toBe("21 December 2026");
      expect(s.provider.length, s.name).toBeGreaterThan(2);
      expect(s.citizenshipType.length, s.name).toBeGreaterThan(2);
      expect(s.citizenshipRule.length, s.name).toBeGreaterThan(20);
      expect(s.qualificationRequired.length, s.name).toBeGreaterThan(2);
      expect(s.fields.length, s.name).toBeGreaterThan(2);
      expect(s.coverage.length, s.name).toBeGreaterThan(2);
      expect(s.documents.length, s.name).toBeGreaterThan(2);
    }
  });
});

describe("matching rules", () => {
  it("honestly says no to Türkiye Bursları undergraduate entry at 21 for a Nigerian diploma holder", () => {
    const result = matchScholarship(nigerianDiploma, byId("turkiye"));
    expect(result.verdict).toBe("Not eligible");
    expect(result.blockers.join(" ")).toContain("under 21");
  });

  it("keeps MEXT and Stipendium Hungaricum open in principle for the same profile", () => {
    expect(matchScholarship(nigerianDiploma, byId("mext")).verdict).not.toBe("Not eligible");
    expect(matchScholarship(nigerianDiploma, byId("stipendium")).verdict).not.toBe("Not eligible");
  });

  it("blocks Chinese Government Scholarship undergraduate entry at 25", () => {
    const result = matchScholarship({ ...nigerianDiploma, age: 25 }, byId("csc"));
    expect(result.verdict).toBe("Not eligible");
    expect(result.blockers.join(" ")).toContain("under 25");
  });

  it("flags a DET score below the Berea minimum", () => {
    const result = matchScholarship({ ...nigerianDiploma, englishScore: "80" }, byId("berea"));
    expect(result.verdict).toBe("Not eligible");
    expect(result.blockers.join(" ")).toContain("95");
  });

  it("gives a non-Nigerian bachelor's graduate Erasmus and Chevening as Possible with country-check reasons", () => {
    for (const profile of [indianBachelor, brazilianBachelor]) {
      const erasmus = matchScholarship(profile, byId("erasmus"));
      expect(erasmus.verdict).toBe("Possible with gaps");
      expect(erasmus.reasons.join(" ")).toContain("worldwide");
      const chevening = matchScholarship(profile, byId("chevening"));
      expect(chevening.verdict).toBe("Possible with gaps");
      expect(chevening.gaps.join(" ")).toContain(profile.citizenship);
      expect(chevening.gaps.join(" ")).toContain("eligible");
    }
  });

  it("handles Australia Awards honestly by citizenship", () => {
    const india = matchScholarship(indianBachelor, byId("australia-awards"));
    expect(india.verdict).toBe("Not eligible");
    expect(india.blockers.join(" ")).toContain("partner countries");
    const vietnam = matchScholarship(
      { ...indianBachelor, citizenship: "Vietnam", residence: "Vietnam" },
      byId("australia-awards"),
    );
    expect(vietnam.verdict).toBe("Possible with gaps");
    expect(vietnam.gaps.join(" ")).toContain("partner-country list");
  });

  it("shows Vanier to a doctoral-level profile and blocks it below master's", () => {
    const vanier = matchScholarship(doctoralProfile, byId("vanier"));
    expect(vanier.verdict).toBe("Possible with gaps");
    expect(vanier.gaps.join(" ")).toContain("nominate");
    expect(matchScholarship(indianBachelor, byId("vanier")).verdict).toBe("Not eligible");
  });

  it("blocks master's routes below bachelor's level", () => {
    expect(matchScholarship(nigerianDiploma, byId("chevening")).verdict).toBe("Not eligible");
    expect(matchScholarship(nigerianDiploma, byId("erasmus")).verdict).toBe("Not eligible");
    expect(matchScholarship(nigerianDiploma, byId("fulbright")).verdict).toBe("Not eligible");
  });

  it("ranks ineligible routes last and keeps every route visible", () => {
    const results = matchAll(nigerianDiploma, SCHOLARSHIPS);
    expect(results).toHaveLength(SCHOLARSHIPS.length);
    expect(results[results.length - 1].verdict).toBe("Not eligible");
  });
});

describe("scam checker, worldwide", () => {
  it("flags fee and guarantee language with explanations", () => {
    const result = checkScam(
      "Fully funded scholarship, guaranteed admission and visa. Pay the processing fee by transfer to our agent today, limited slots left. Message us on Telegram only.",
    );
    const ids = result.flags.map((f) => f.id);
    expect(ids).toContain("fee");
    expect(ids).toContain("guarantee");
    expect(ids).toContain("messaging-only");
    expect(result.level).toBe("High concern");
    for (const flag of result.flags) {
      expect(flag.why.length).toBeGreaterThan(20);
      expect(flag.action.length).toBeGreaterThan(10);
    }
  });

  it("flags government ID, tax ID and free email contact", () => {
    const result = checkScam(
      "Send your government ID, tax ID and bank login to scholarships.help@gmail.com to claim your award.",
    );
    const ids = result.flags.map((f) => f.id);
    expect(ids).toContain("sensitive");
    expect(ids).toContain("free-email");
  });

  it("gives a calm result for an ordinary official sounding notice", () => {
    const result = checkScam(
      "Applications are open on the university portal. Applicants should upload transcripts and a motivation letter before the published deadline.",
    );
    expect(result.flags).toHaveLength(0);
    expect(result.level).toBe("Low concern");
  });
});
