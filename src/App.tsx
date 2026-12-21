import { useEffect, useMemo, useRef, useState } from "react";
import { COUNTRY_SUGGESTIONS, LAST_CHECKED, LEVELS, REGIONS, SCHOLARSHIPS } from "./data";
import { checkScam, checklistAsText, matchAll } from "./logic";
import type { MatchResult, Profile, ScamResult, Verdict } from "./types";

const PROFILE_KEY = "scholarship-fit-profile-v2";
const CHECKLIST_KEY = "scholarship-fit-checklists-v2";

const DEFAULT_PROFILE: Profile = {
  age: 23,
  citizenship: "India",
  residence: "India",
  qualification: "bachelor",
  field: "Computer Science",
  gradesBand: "strong",
  workExperienceYears: 2,
  englishTest: "ielts",
  englishScore: "7.0",
  passport: "yes",
  transcript: "both",
  canPayFees: false,
  fundingNeed: "full",
  targetRegions: ["Europe", "North America"],
};

function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...(JSON.parse(raw) as Partial<Profile>) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

function loadChecklists(): Record<string, Record<string, boolean>> {
  try {
    return JSON.parse(localStorage.getItem(CHECKLIST_KEY) ?? "{}") as Record<
      string,
      Record<string, boolean>
    >;
  } catch {
    return {};
  }
}

const VERDICT_MARK: Record<Verdict, string> = {
  "Strong fit": "Strong fit",
  "Possible with gaps": "Possible, with gaps to close",
  "Not eligible": "Not eligible",
};

export default function App() {
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const [submitted, setSubmitted] = useState<Profile>(loadProfile);
  const [error, setError] = useState("");
  const [verdictFilter, setVerdictFilter] = useState<string>("all");
  const [fundingFilter, setFundingFilter] = useState<string>("all");
  const [regionFilter, setRegionFilter] = useState<string>("all");
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [sort, setSort] = useState<string>("fit");
  const [search, setSearch] = useState("");
  const [showCount, setShowCount] = useState(12);
  const [detail, setDetail] = useState<MatchResult | null>(null);
  const [checklists, setChecklists] = useState(loadChecklists);
  const [scamText, setScamText] = useState("");
  const [scamResult, setScamResult] = useState<ScamResult | null>(null);
  const [scamError, setScamError] = useState("");
  const [notice, setNotice] = useState("");
  const resultsRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checklists));
  }, [checklists]);

  useEffect(() => {
    if (detail) closeRef.current?.focus();
  }, [detail]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setDetail(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo(() => matchAll(submitted, SCHOLARSHIPS), [submitted]);
  const fundingTypes = useMemo(
    () => Array.from(new Set(SCHOLARSHIPS.map((s) => s.fundingType))),
    [],
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = results.filter(
      (r) =>
        (q === "" ||
          [r.scholarship.name, r.scholarship.provider, r.scholarship.country, r.scholarship.region, r.scholarship.fields, r.scholarship.level]
            .join(" ")
            .toLowerCase()
            .includes(q)) &&
        (verdictFilter === "all" || r.verdict === verdictFilter) &&
        (fundingFilter === "all" || r.scholarship.fundingType === fundingFilter) &&
        (regionFilter === "all" || r.scholarship.region === regionFilter) &&
        (levelFilter === "all" || r.scholarship.levelCategory === levelFilter),
    );
    if (sort === "name") {
      return [...filtered].sort((a, b) => a.scholarship.name.localeCompare(b.scholarship.name));
    }
    if (sort === "status") {
      const rank = { Open: 0, Expected: 1, "Check official page": 2 } as const;
      return [...filtered].sort(
        (a, b) => rank[a.scholarship.status] - rank[b.scholarship.status],
      );
    }
    return filtered;
  }, [results, verdictFilter, fundingFilter, regionFilter, levelFilter, sort, search]);

  const counts = useMemo(
    () => ({
      strong: results.filter((r) => r.verdict === "Strong fit").length,
      possible: results.filter((r) => r.verdict === "Possible with gaps").length,
      no: results.filter((r) => r.verdict === "Not eligible").length,
    }),
    [results],
  );

  useEffect(() => {
    setShowCount(12);
  }, [search, verdictFilter, fundingFilter, regionFilter, levelFilter, sort, submitted]);

  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((p) => ({ ...p, [key]: value }));
    setNotice("");
  }

  function toggleRegion(region: string) {
    setProfile((p) => ({
      ...p,
      targetRegions: p.targetRegions.includes(region)
        ? p.targetRegions.filter((c) => c !== region)
        : [...p.targetRegions, region],
    }));
  }

  function runCheck(event: React.FormEvent) {
    event.preventDefault();
    if (!Number.isFinite(profile.age) || profile.age < 15 || profile.age > 70) {
      setError("Enter your real age, between 15 and 70. Age rules decide several routes, so this number matters.");
      return;
    }
    if (profile.citizenship.trim().length < 2 || profile.residence.trim().length < 2) {
      setError("Enter your country of citizenship and country of residence. Country rules decide several routes, so the checker needs both.");
      return;
    }
    if (profile.englishTest === "det" && profile.englishScore.trim() !== "") {
      const det = Number(profile.englishScore);
      if (!Number.isFinite(det) || det < 10 || det > 160) {
        setError("A DET score runs from 10 to 160. Check the number and try again.");
        return;
      }
    }
    if (!Number.isFinite(profile.workExperienceYears) || profile.workExperienceYears < 0 || profile.workExperienceYears > 50) {
      setError("Enter your years of work experience, between 0 and 50.");
      return;
    }
    setError("");
    setSubmitted(profile);
    setNotice("Fit check updated. Your profile is saved on this device only.");
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function resetAll() {
    localStorage.removeItem(PROFILE_KEY);
    localStorage.removeItem(CHECKLIST_KEY);
    setProfile(DEFAULT_PROFILE);
    setSubmitted(DEFAULT_PROFILE);
    setChecklists({});
    setVerdictFilter("all");
    setFundingFilter("all");
    setRegionFilter("all");
    setLevelFilter("all");
    setSearch("");
    setNotice("Cleared. The starter profile is back and checklist ticks are gone.");
  }

  function runScamCheck(event: React.FormEvent) {
    event.preventDefault();
    if (scamText.trim().length < 20) {
      setScamError("Paste the full listing text first. A title alone is not enough to judge.");
      setScamResult(null);
      return;
    }
    setScamError("");
    setScamResult(checkScam(scamText));
  }

  function downloadChecklist(result: MatchResult) {
    const ticked = checklists[result.scholarship.id] ?? {};
    const blob = new Blob([checklistAsText(result, ticked)], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${result.scholarship.id}-checklist.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page">
      <header className="topbar">
        <p className="brand">Scholarship Fit Checker</p>
        <nav aria-label="Page sections">
          <a href="#check">Fit check</a>
          <a href="#results">Results</a>
          <a href="#scam">Scam checker</a>
        </nav>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-heading">
          <p className="kicker">For students anywhere, applying anywhere</p>
          <h1 id="hero-heading">Know if a scholarship fits before you spend money applying.</h1>
          <p className="lede">
            I am Tawfeeqoh Hamzat, a diploma graduate in Computer Science hunting fully funded
            scholarships myself. I built this because students everywhere lose money and hope
            on routes they were never eligible for, and on listings that were never real.
            A large and growing database of {SCHOLARSHIPS.length} major scholarships across every region, checked honestly
            against your country, qualification and documents, including the no.
          </p>
          <ul className="hero-points">
            <li>No account. Your profile stays on your device.</li>
            <li>{SCHOLARSHIPS.length} major worldwide routes, from government programmes to university and foundation awards.</li>
            <li>Every verdict shows its reasons, not just a score.</li>
            <li>Database last checked {LAST_CHECKED}. Always verify on the official page.</li>
          </ul>
        </section>

        <section id="check" className="panel" aria-labelledby="check-heading">
          <h2 id="check-heading">1. Tell the checker where you stand</h2>
          <p className="section-note">
            The starter profile is an example: a 23-year-old bachelor's graduate from India
            targeting Europe and North America. Change every answer to your own, wherever you
            live, then run the check.
          </p>
          <form onSubmit={runCheck} noValidate>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="age">Your age</label>
                <input id="age" type="number" min={15} max={70} value={profile.age}
                  onChange={(e) => update("age", Number(e.target.value))} required />
                <p className="hint">Age cutoffs quietly end many applications. Be exact.</p>
              </div>

              <div className="field">
                <label htmlFor="citizenship">Country of citizenship</label>
                <input id="citizenship" type="text" list="country-suggestions" autoComplete="country-name"
                  value={profile.citizenship}
                  onChange={(e) => update("citizenship", e.target.value)}
                  placeholder="Start typing, any country" required />
                <p className="hint">Several routes are decided by citizenship lists.</p>
              </div>

              <div className="field">
                <label htmlFor="residence">Country of residence</label>
                <input id="residence" type="text" list="country-suggestions" autoComplete="country-name"
                  value={profile.residence}
                  onChange={(e) => update("residence", e.target.value)}
                  placeholder="Where you live now" required />
                <datalist id="country-suggestions">
                  {COUNTRY_SUGGESTIONS.map((c) => (<option key={c} value={c} />))}
                </datalist>
              </div>

              <div className="field">
                <label htmlFor="qualification">Highest qualification</label>
                <select id="qualification" value={profile.qualification}
                  onChange={(e) => update("qualification", e.target.value as Profile["qualification"])}>
                  <option value="secondary">Secondary school certificate</option>
                  <option value="diploma">Diploma or associate degree</option>
                  <option value="bachelor">Bachelor's degree</option>
                  <option value="master">Master's degree</option>
                  <option value="doctorate">Doctorate</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="field">Field you want to study</label>
                <input id="field" type="text" value={profile.field}
                  onChange={(e) => update("field", e.target.value)}
                  placeholder="For example, Computer Science" />
              </div>

              <div className="field">
                <label htmlFor="grades">Grades band, optional</label>
                <select id="grades" value={profile.gradesBand}
                  onChange={(e) => update("gradesBand", e.target.value)}>
                  <option value="">Prefer not to say</option>
                  <option value="excellent">Excellent, top of my class range</option>
                  <option value="strong">Strong</option>
                  <option value="average">Average</option>
                  <option value="below-average">Below average</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="work">Years of work experience</label>
                <input id="work" type="number" min={0} max={50} value={profile.workExperienceYears}
                  onChange={(e) => update("workExperienceYears", Number(e.target.value))} />
                <p className="hint">Some master's routes, like Chevening, expect real work experience.</p>
              </div>

              <div className="field">
                <label htmlFor="english">English test</label>
                <select id="english" value={profile.englishTest}
                  onChange={(e) => update("englishTest", e.target.value as Profile["englishTest"])}>
                  <option value="none">None yet</option>
                  <option value="ielts">IELTS</option>
                  <option value="toefl">TOEFL</option>
                  <option value="det">Duolingo English Test (DET)</option>
                  <option value="pte">PTE Academic</option>
                  <option value="moi">Medium of instruction letter</option>
                </select>
              </div>

              {profile.englishTest !== "none" && profile.englishTest !== "moi" && (
                <div className="field">
                  <label htmlFor="english-score">Test score, if you have sat it</label>
                  <input id="english-score" type="text" inputMode="decimal" value={profile.englishScore}
                    onChange={(e) => update("englishScore", e.target.value)}
                    placeholder={profile.englishTest === "det" ? "For example, 110" : "For example, 7.0"} />
                </div>
              )}

              <div className="field">
                <label htmlFor="passport">International passport</label>
                <select id="passport" value={profile.passport}
                  onChange={(e) => update("passport", e.target.value as Profile["passport"])}>
                  <option value="yes">Yes, I have one</option>
                  <option value="in-progress">In progress</option>
                  <option value="no">No, not yet</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="transcript">Transcripts you can get</label>
                <select id="transcript" value={profile.transcript}
                  onChange={(e) => update("transcript", e.target.value as Profile["transcript"])}>
                  <option value="both">Secondary and tertiary</option>
                  <option value="secondary">Secondary only</option>
                  <option value="tertiary">Diploma or degree only</option>
                  <option value="neither">Neither right now</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="fees">Can you pay application fees?</label>
                <select id="fees" value={profile.canPayFees ? "yes" : "no"}
                  onChange={(e) => update("canPayFees", e.target.value === "yes")}>
                  <option value="no">No, fees are a barrier</option>
                  <option value="yes">Yes, small fees are possible</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="funding-need">Funding you need</label>
                <select id="funding-need" value={profile.fundingNeed}
                  onChange={(e) => update("fundingNeed", e.target.value as Profile["fundingNeed"])}>
                  <option value="full">Fully funded only</option>
                  <option value="partial-ok">Partial funding could work</option>
                  <option value="any">Any funding level</option>
                </select>
              </div>
            </div>

            <fieldset className="countries">
              <legend>Target regions, optional. Ranking only, never eligibility</legend>
              <div className="chip-row">
                {REGIONS.map((region) => (
                  <label key={region} className="chip">
                    <input type="checkbox" checked={profile.targetRegions.includes(region)}
                      onChange={() => toggleRegion(region)} />
                    {region}
                  </label>
                ))}
              </div>
            </fieldset>

            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="notice" role="status">
                {notice}
              </p>
            )}

            <div className="form-actions">
              <button type="submit" className="primary">
                Check my fit
              </button>
              <button type="button" className="quiet" onClick={resetAll}>
                Clear my saved answers
              </button>
            </div>
          </form>
        </section>

        <section id="results" className="panel" aria-labelledby="results-heading" ref={resultsRef}>
          <h2 id="results-heading">2. Your honest results</h2>
          <p className="section-note">
            {counts.strong} strong fit, {counts.possible} possible with gaps, {counts.no} not
            eligible, out of {results.length} routes checked. Showing {Math.min(showCount, visible.length)} of {visible.length} after filters.
            Ineligible routes stay visible with the blocking reason, because an honest no saves you money.
            This is a large and growing database of major worldwide scholarships, not literally every scholarship on Earth.
          </p>

          <div className="field search-field">
            <label htmlFor="search">Search by scholarship, provider, country or field</label>
            <input id="search" type="search" value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="For example, Chevening, Japan, engineering" />
          </div>

          <div className="filters">
            <div className="field">
              <label htmlFor="verdict-filter">Filter by verdict</label>
              <select
                id="verdict-filter"
                value={verdictFilter}
                onChange={(e) => setVerdictFilter(e.target.value)}
              >
                <option value="all">All verdicts</option>
                <option value="Strong fit">Strong fit</option>
                <option value="Possible with gaps">Possible with gaps</option>
                <option value="Not eligible">Not eligible</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="funding-filter">Filter by funding</label>
              <select
                id="funding-filter"
                value={fundingFilter}
                onChange={(e) => setFundingFilter(e.target.value)}
              >
                <option value="all">All funding types</option>
                {fundingTypes.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="region-filter">Filter by destination region</label>
              <select id="region-filter" value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}>
                <option value="all">All regions</option>
                {REGIONS.map((r) => (<option key={r} value={r}>{r}</option>))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="level-filter">Filter by level</label>
              <select id="level-filter" value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}>
                <option value="all">All levels</option>
                {LEVELS.map((l) => (<option key={l} value={l}>{l}</option>))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="sort">Sort results</label>
              <select id="sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="fit">Best fit first</option>
                <option value="status">Status, expected routes first</option>
                <option value="name">Name, A to Z</option>
              </select>
            </div>
          </div>

          {visible.length === 0 ? (
            <p className="empty">
              No routes match those filters. Clear a filter to see the full picture, including
              the honest no results.
            </p>
          ) : (
            <div className="results-list">
              {visible.slice(0, showCount).map((result) => (
                <article
                  key={result.scholarship.id}
                  className={`result verdict-${result.verdict.replaceAll(" ", "-").toLowerCase()}`}
                >
                  <div className="result-head">
                    <div>
                      <h3>
                        {result.scholarship.name}
                        <span className="country">, {result.scholarship.country}</span>
                      </h3>
                      <p className="meta">
                        {result.scholarship.level} · {result.scholarship.funding} · {result.scholarship.region}
                      </p>
                    </div>
                    <p className="verdict-badge">{VERDICT_MARK[result.verdict]}</p>
                  </div>

                  <p className="summary">{result.scholarship.summary}</p>
                  <p className="meta">
                    Status: {result.scholarship.status}. {result.scholarship.deadlineNote}
                  </p>

                  {result.blockers.length > 0 && (
                    <div className="reason-block blockers">
                      <h4>Why this is a no</h4>
                      <ul>
                        {result.blockers.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {result.gaps.length > 0 && (
                    <div className="reason-block gaps">
                      <h4>Gaps to close</h4>
                      <ul>
                        {result.gaps.map((g) => (
                          <li key={g}>{g}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {result.reasons.length > 0 && (
                    <div className="reason-block reasons">
                      <h4>What works in your favour</h4>
                      <ul>
                        {result.reasons.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className="next">
                    <strong>Next action:</strong> {result.nextAction}
                  </p>

                  <div className="result-actions">
                    <button type="button" className="primary small" onClick={() => setDetail(result)}>
                      Open document checklist
                    </button>
                    <a
                      className="official"
                      href={result.scholarship.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Official page
                    </a>
                  </div>
                  <p className="checked">
                    Dataset last checked {result.scholarship.lastChecked}. Deadlines and rules
                    change, so verify on the official page before applying.
                  </p>
                </article>
              ))}
            </div>
          )}
          {visible.length > showCount && (
            <div className="form-actions">
              <button type="button" className="primary" onClick={() => setShowCount((c) => c + 12)}>
                Show more routes ({visible.length - showCount} remaining)
              </button>
            </div>
          )}
        </section>

        <section id="scam" className="panel scam" aria-labelledby="scam-heading">
          <h2 id="scam-heading">3. Check a listing before you trust it</h2>
          <p className="section-note">
            Paste a scholarship or job listing from a messaging app, social media or email, wherever in the world it found you. The
            checker names each red flag and why it matters. It can warn you, but it cannot
            prove a listing is safe. A clean result means no known flags were found, nothing
            more.
          </p>
          <form onSubmit={runScamCheck} noValidate>
            <div className="field">
              <label htmlFor="scam-text">Listing text</label>
              <textarea
                id="scam-text"
                rows={7}
                value={scamText}
                onChange={(e) => setScamText(e.target.value)}
                placeholder="Paste the full message here, including any fee, contact and deadline claims."
              />
            </div>
            {scamError && (
              <p className="error" role="alert">
                {scamError}
              </p>
            )}
            <div className="form-actions">
              <button type="submit" className="primary">
                Check this listing
              </button>
              <button
                type="button"
                className="quiet"
                onClick={() => {
                  setScamText(
                    "Fully funded scholarship abroad, guaranteed admission and visa. No IELTS needed. Pay the processing fee by transfer to our agent today, limited slots left. Chat us on WhatsApp only.",
                  );
                  setScamResult(null);
                  setScamError("");
                }}
              >
                Load an example scam
              </button>
            </div>
          </form>

          {scamResult && (
            <div className="scam-result" aria-live="polite">
              <p className="scam-score">
                Concern score {scamResult.score} out of 100: <strong>{scamResult.level}</strong>
              </p>
              <div
                className="score-bar"
                role="img"
                aria-label={`Concern score ${scamResult.score} out of 100, ${scamResult.level}`}
              >
                <span style={{ width: `${scamResult.score}%` }} />
              </div>
              {scamResult.flags.length === 0 ? (
                <p className="empty">
                  No known red flags found in that text. That is not proof the listing is real.
                  Still find the programme yourself on its official domain and apply there.
                </p>
              ) : (
                <ul className="flag-list">
                  {scamResult.flags.map((flag) => (
                    <li key={flag.id}>
                      <h3>{flag.title}</h3>
                      <p className="evidence">Found in the text: “{flag.evidence}”</p>
                      <p>{flag.why}</p>
                      <p>
                        <strong>What to do:</strong> {flag.action}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              <p className="checked">
                This tool cannot prove a listing is safe. Never pay for a scholarship slot,
                never share government ID numbers, bank logins, passwords or one-time codes, and always apply through
                the official portal you found yourself.
              </p>
            </div>
          )}
        </section>

        <footer className="footer">
          <p>
            Built by Tawfeeqoh Hamzat with React, TypeScript, Python and SQL. Large and growing worldwide database of {SCHOLARSHIPS.length} major scholarships,
            last checked {LAST_CHECKED}. Rules and deadlines
            change, so the official page always has the final word.
          </p>
        </footer>
      </main>

      {detail && (
        <div className="overlay" role="presentation" onClick={() => setDetail(null)}>
          <div
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-heading"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="quiet close"
              ref={closeRef}
              onClick={() => setDetail(null)}
            >
              Close
            </button>
            <h2 id="detail-heading">
              {detail.scholarship.name}, {detail.scholarship.country}
            </h2>
            <p className="verdict-badge">{VERDICT_MARK[detail.verdict]}</p>
            <dl className="facts">
              <div>
                <dt>Provider</dt>
                <dd>{detail.scholarship.provider}</dd>
              </div>
              <div>
                <dt>Fields</dt>
                <dd>{detail.scholarship.fields}</dd>
              </div>
              <div>
                <dt>Coverage</dt>
                <dd>{detail.scholarship.coverage}</dd>
              </div>
              <div>
                <dt>Level</dt>
                <dd>{detail.scholarship.level}</dd>
              </div>
              <div>
                <dt>Funding</dt>
                <dd>{detail.scholarship.funding}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  {detail.scholarship.status}. {detail.scholarship.statusNote}
                </dd>
              </div>
              <div>
                <dt>Deadline</dt>
                <dd>{detail.scholarship.deadlineNote}</dd>
              </div>
              <div>
                <dt>Citizenship</dt>
                <dd>{detail.scholarship.citizenshipRule}</dd>
              </div>
              <div>
                <dt>Age rule</dt>
                <dd>{detail.scholarship.ageRule}</dd>
              </div>
              <div>
                <dt>English test</dt>
                <dd>{detail.scholarship.englishRule}</dd>
              </div>
              <div>
                <dt>Transcripts</dt>
                <dd>{detail.scholarship.transcriptRule}</dd>
              </div>
              <div>
                <dt>Application fee</dt>
                <dd>{detail.scholarship.feeRule}</dd>
              </div>
            </dl>

            <h3>Document checklist</h3>
            <p className="section-note">
              Tick items off as you gather them. Ticks are saved on this device.
            </p>
            <ul className="checklist">
              {detail.scholarship.documents.map((doc) => {
                const ticked = checklists[detail.scholarship.id]?.[doc] ?? false;
                return (
                  <li key={doc}>
                    <label>
                      <input
                        type="checkbox"
                        checked={ticked}
                        onChange={(e) =>
                          setChecklists((all) => ({
                            ...all,
                            [detail.scholarship.id]: {
                              ...(all[detail.scholarship.id] ?? {}),
                              [doc]: e.target.checked,
                            },
                          }))
                        }
                      />
                      <span className={ticked ? "done" : ""}>{doc}</span>
                    </label>
                  </li>
                );
              })}
            </ul>

            {detail.missingDocuments.length > 0 && (
              <p className="next">
                <strong>Missing right now:</strong> {detail.missingDocuments.join("; ")}.
              </p>
            )}
            <p className="next">
              <strong>Next action:</strong> {detail.nextAction}
            </p>

            <div className="result-actions">
              <button type="button" className="primary small" onClick={() => downloadChecklist(detail)}>
                Download checklist
              </button>
              <button type="button" className="quiet" onClick={() => window.print()}>
                Print this page
              </button>
              <a
                className="official"
                href={detail.scholarship.officialUrl}
                target="_blank"
                rel="noreferrer"
              >
                Official page
              </a>
            </div>
            <p className="checked">
              Dataset last checked {detail.scholarship.lastChecked}. Verify every rule on the
              official page before applying.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
