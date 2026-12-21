export type Qualification =
  | "secondary"
  | "diploma"
  | "bachelor"
  | "master"
  | "doctorate";
export type EnglishTest = "none" | "det" | "ielts" | "toefl" | "pte" | "moi";
export type PassportStatus = "yes" | "no" | "in-progress";
export type TranscriptStatus = "secondary" | "tertiary" | "both" | "neither";
export type FundingNeed = "full" | "partial-ok" | "any";
export type Verdict = "Strong fit" | "Possible with gaps" | "Not eligible";
export type RouteStatus = "Open" | "Expected" | "Check official page";
export type LevelCategory =
  | "Undergraduate"
  | "Master's"
  | "Doctoral"
  | "Postgraduate"
  | "Multiple levels"
  | "Secondary";

export interface Profile {
  age: number;
  citizenship: string;
  residence: string;
  qualification: Qualification;
  field: string;
  gradesBand: string;
  workExperienceYears: number;
  englishTest: EnglishTest;
  englishScore: string;
  passport: PassportStatus;
  transcript: TranscriptStatus;
  canPayFees: boolean;
  fundingNeed: FundingNeed;
  targetRegions: string[];
}

export interface Scholarship {
  id: string;
  name: string;
  provider: string;
  country: string;
  region: string;
  level: string;
  levelCategory: LevelCategory;
  funding: string;
  fundingType: string;
  fields: string;
  coverage: string;
  status: RouteStatus;
  statusNote: string;
  deadlineNote: string;
  ageRule: string;
  maxAgeExclusive: number | null;
  citizenshipRule: string;
  citizenshipType: string;
  qualificationRequired: Qualification;
  workExperienceRequiredYears: number;
  nominationRequired: boolean;
  englishRule: string;
  transcriptRule: string;
  feeRule: string;
  noApplicationFee: boolean;
  summary: string;
  documents: string[];
  officialUrl: string;
  lastChecked: string;
  notes: string;
}

export interface MatchResult {
  scholarship: Scholarship;
  verdict: Verdict;
  reasons: string[];
  blockers: string[];
  gaps: string[];
  missingDocuments: string[];
  nextAction: string;
  preferred: boolean;
}

export interface ScamFlag {
  id: string;
  title: string;
  why: string;
  action: string;
  weight: number;
  evidence: string;
}

export interface ScamResult {
  score: number;
  level: "Low concern" | "Medium concern" | "High concern";
  flags: ScamFlag[];
}
