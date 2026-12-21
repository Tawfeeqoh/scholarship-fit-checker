from fastapi.testclient import TestClient

from main import app

client = TestClient(app)

NIGERIAN_DIPLOMA = {
    "age": 21, "citizenship": "Nigeria", "residence": "Nigeria",
    "qualification": "diploma", "field": "Computer Science",
    "gradesBand": "excellent", "workExperienceYears": 0,
    "englishTest": "det", "englishScore": "110", "passport": "yes",
    "transcript": "both", "canPayFees": False, "fundingNeed": "full",
    "targetRegions": [],
}
INDIAN_BACHELOR = {
    **NIGERIAN_DIPLOMA, "age": 24, "citizenship": "India", "residence": "India",
    "qualification": "bachelor", "workExperienceYears": 3,
    "englishTest": "ielts", "englishScore": "7.5", "targetRegions": ["Europe"],
}


def results_for(profile):
    response = client.post("/api/match", json=profile)
    assert response.status_code == 200
    return {r["scholarship"]["id"]: r for r in response.json()["results"]}


def test_health_and_worldwide_dataset():
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["routes"] >= 80

    listing = client.get("/api/scholarships")
    assert listing.status_code == 200
    routes = listing.json()["scholarships"]
    assert len(routes) >= 80
    assert len({s["name"] for s in routes}) == len(routes)
    regions = {s["region"] for s in routes}
    assert {"North America", "Europe", "Asia", "Africa", "Oceania",
            "Middle East", "Latin America"} <= regions
    for s in routes:
        assert s["officialUrl"].startswith("https://")
        assert s["provider"] and s["citizenshipType"] and s["qualificationRequired"]
        assert s["fields"] and s["coverage"] and s["documents"]


def test_match_says_no_to_turkiye_and_keeps_mext_open():
    results = results_for(NIGERIAN_DIPLOMA)
    assert results["turkiye"]["verdict"] == "Not eligible"
    assert "under 21" in " ".join(results["turkiye"]["blockers"])
    assert results["mext"]["verdict"] != "Not eligible"
    assert results["stipendium"]["verdict"] != "Not eligible"


def test_non_nigerian_bachelor_worldwide_routes():
    results = results_for(INDIAN_BACHELOR)
    assert results["erasmus"]["verdict"] == "Possible with gaps"
    assert results["chevening"]["verdict"] == "Possible with gaps"
    assert "India" in " ".join(results["chevening"]["gaps"])
    assert results["australia-awards"]["verdict"] == "Not eligible"
    assert "partner countries" in " ".join(results["australia-awards"]["blockers"])


def test_doctoral_profile_sees_vanier():
    results = results_for({**INDIAN_BACHELOR, "age": 29, "qualification": "master"})
    assert results["vanier"]["verdict"] == "Possible with gaps"
    assert "nominate" in " ".join(results["vanier"]["gaps"])


def test_match_validates_profile():
    assert client.post("/api/match", json={**NIGERIAN_DIPLOMA, "age": 9}).status_code == 422
    assert client.post("/api/match", json={**NIGERIAN_DIPLOMA, "citizenship": ""}).status_code == 422


def test_scam_check_flags_global_signals():
    response = client.post(
        "/api/scam-check",
        json={"text": "Guaranteed admission. Pay the processing fee by transfer to our agent today. Send your government ID and bank login. Message us on Telegram only."},
    )
    assert response.status_code == 200
    body = response.json()
    ids = {f["id"] for f in body["flags"]}
    assert {"fee", "guarantee", "sensitive", "messaging-only"} <= ids
    assert body["level"] == "High concern"
    assert "cannot prove" in body["disclaimer"]
