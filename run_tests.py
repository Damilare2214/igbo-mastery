"""Run the verification suite for Igbo Mastery (no accounts: everything is public, progress lives in the browser).
Usage:  python run_tests.py        (safe to run any time; uses a temporary database)"""
import os, sys, tempfile

os.environ.setdefault("JWT_SECRET", "test-jwt-secret-for-verification-only")
os.environ.pop("DATABASE_URL", None)
os.environ["BREVO_API_KEY"] = ""  # email disabled during tests

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
TEST_DB = os.path.join(tempfile.gettempdir(), "igbo_mastery_test.db")
if os.path.exists(TEST_DB):
    os.remove(TEST_DB)

import backend
backend.SQLITE_PATH = TEST_DB  # keep the real database untouched
backend.init_db()
c = backend.app.test_client()
P = []
def check(name, cond, extra=""):
    P.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{extra}]" if extra and not cond else ""))

r = c.get("/api/health"); check("health", r.status_code == 200 and r.get_json()["database"] == "sqlite")

r = c.get("/api/content"); j = r.get_json()
check("12 lessons", len(j["lessons"]) == 12)
check("8 quizzes", len(j["quizzes"]) == 8)
check("72 flashcards", j["flashcard_count"] == 72)
check("6 dialogues + 12 proverbs", j["dialogue_count"] == 6 and j["proverb_count"] == 12)

r = c.get("/api/quiz/quiz-foundation-tones")
check("quiz hides answers", len(r.get_json()["questions"]) == 5 and "answer" not in r.get_json()["questions"][0])
r = c.post("/api/quiz/submit", json={"quiz_id": "quiz-foundation-tones", "answers": [0, 3, 0, 1, 1]})
j = r.get_json(); check("quiz marked without an account", r.status_code == 200 and j.get("score") == 5 and j.get("passed") is True, j)
r = c.post("/api/quiz/submit", json={"quiz_id": "quiz-foundation-tones", "answers": [1, 1, 1, 0, 0]})
j = r.get_json(); check("wrong answers fail", j.get("passed") is False and len(j.get("review", [])) == 5, j)
r = c.post("/api/quiz/submit", json={"quiz_id": "quiz-greetings", "answers": []})
check("any quiz open, missing answers count as wrong", r.status_code == 200 and r.get_json()["score"] == 0, r.data)
r = c.post("/api/quiz/submit", json={"quiz_id": "nope", "answers": []}); check("unknown quiz 404", r.status_code == 404)

r = c.get("/api/flashcards"); cards = r.get_json()["cards"]
check("full flashcard deck, no account", r.status_code == 200 and len(cards) == 72 and all({"id", "front", "back", "group"} <= set(x) for x in cards))
for ep, key, n in [("/api/dialogues", "dialogues", 6), ("/api/proverbs", "proverbs", 12), ("/api/writing-practice", "items", None)]:
    r = c.get(ep); check(f"{ep} open", r.status_code == 200 and (n is None or len(r.get_json()[key]) == n), r.status_code)
check("writing prompts hide answers", all("answer" not in w for w in c.get("/api/writing-practice").get_json()["items"]))

r = c.post("/api/writing-practice/check", json={"id": "wp-5", "answer": "ụlọ"})
check("writing check exact", r.get_json().get("correct") and r.get_json().get("dotted"), r.data)
r = c.post("/api/writing-practice/check", json={"id": "wp-5", "answer": "ulo"})
check("writing check accepts undotted", r.get_json().get("correct") and not r.get_json().get("dotted"), r.data)
r = c.post("/api/writing-practice/check", json={"id": "wp-5", "answer": "akpu"})
check("writing check rejects wrong", not r.get_json().get("correct"))

for p in ["/backend.py", "/.env", "/render.yaml", "/requirements.txt", "/.git/config", "/../backend.py"]:
    r = c.get(p)
    check(f"404 for {p}", r.status_code == 404, r.status_code)

print(f"\n=== {sum(1 for _, ok in P if ok)}/{len(P)} passed ===")
fails = [n for n, ok in P if not ok]
if fails:
    print("FAILED:", fails); sys.exit(1)
print("ALL CHECKS PASSED")
