import routes from "../server/scholarships.json";
import type { Scholarship } from "./types";

/**
 * One dataset, two runtimes. The routes live in server/scholarships.json;
 * the Python backend seeds SQLite from that file and this frontend imports
 * the same file, so the worldwide dataset can never drift between them.
 * Facts are deliberately conservative: anything unconfirmed is labelled
 * expected or check official page, never a fixed deadline or amount.
 */
export const LAST_CHECKED = "21 December 2026";

export const SCHOLARSHIPS = routes as Scholarship[];

export const REGIONS = Array.from(new Set(SCHOLARSHIPS.map((s) => s.region))).sort();

export const LEVELS = Array.from(
  new Set(SCHOLARSHIPS.map((s) => s.levelCategory)),
).sort();

/** Suggestions for the country inputs. Any country can be typed, listed or not. */
export const COUNTRY_SUGGESTIONS = [
  "Afghanistan", "Algeria", "Argentina", "Australia", "Bangladesh", "Brazil",
  "Cambodia", "Cameroon", "Canada", "Chile", "China", "Colombia", "Egypt",
  "Ethiopia", "Fiji", "France", "Germany", "Ghana", "India", "Indonesia",
  "Iran", "Iraq", "Italy", "Japan", "Jordan", "Kazakhstan", "Kenya",
  "Laos", "Lebanon", "Malaysia", "Mexico", "Mongolia", "Morocco", "Myanmar",
  "Nepal", "Netherlands", "New Zealand", "Nigeria", "Pakistan",
  "Papua New Guinea", "Peru", "Philippines", "Poland", "Romania", "Russia",
  "Rwanda", "Saudi Arabia", "Senegal", "Solomon Islands", "South Africa",
  "South Korea", "Spain", "Sri Lanka", "Sudan", "Tanzania", "Thailand",
  "Timor-Leste", "Türkiye", "Uganda", "Ukraine", "United Arab Emirates",
  "United Kingdom", "United States", "Uzbekistan", "Vietnam", "Yemen",
  "Zambia", "Zimbabwe",
];
