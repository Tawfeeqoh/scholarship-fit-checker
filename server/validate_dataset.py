"""Validate the canonical scholarship dataset.

Run: python3 server/validate_dataset.py
Fails on fewer than 80 routes, duplicate names or ids, missing official
URL, or missing eligibility fields. Use it whenever adding scholarships.
"""
import json
import pathlib
import sys

REQUIRED = [
    "id", "name", "provider", "country", "region", "level", "levelCategory",
    "fields", "funding", "fundingType", "coverage", "citizenshipType",
    "citizenshipRule", "qualificationRequired", "englishRule", "ageRule",
    "feeRule", "documents", "officialUrl", "status", "lastChecked", "notes",
]

def main() -> int:
    path = pathlib.Path(__file__).parent / "scholarships.json"
    routes = json.loads(path.read_text(encoding="utf-8"))
    errors = []
    if len(routes) < 80:
        errors.append(f"only {len(routes)} routes, need at least 80")
    for key in ("name", "id"):
        seen = [r.get(key) for r in routes]
        dupes = sorted({x for x in seen if seen.count(x) > 1})
        if dupes:
            errors.append(f"duplicate {key}: {dupes}")
    for r in routes:
        for field in REQUIRED:
            if field not in r or r[field] in ("", None, []):
                errors.append(f"{r.get('name', '?')}: missing {field}")
        if not str(r.get("officialUrl", "")).startswith("https://"):
            errors.append(f"{r.get('name', '?')}: officialUrl must be https")
    if errors:
        print("Dataset invalid:")
        for e in errors:
            print("-", e)
        return 1
    from collections import Counter
    print(f"Dataset valid: {len(routes)} routes")
    print("By region:", dict(Counter(r['region'] for r in routes)))
    print("By level:", dict(Counter(r['levelCategory'] for r in routes)))
    return 0

if __name__ == "__main__":
    sys.exit(main())
