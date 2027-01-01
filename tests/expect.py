"""Reads the two results of check_app.py and fails if anything is not as it should be."""
import json, os, sys

first, second = (json.load(open(p, encoding="utf-8")) for p in sys.argv[1:3])
print(json.dumps(first, indent=1, ensure_ascii=False), json.dumps(second, indent=1, ensure_ascii=False), sep="\n")
want = [
    (first, "garmin answers", lambda v: v == 200), (first, "versions in order", bool), (first, "first screen", lambda v: v == "Log in to Garmin Connect"),
    (first, "wrong password", lambda v: "did not accept" in v), (first, "usual morning", lambda v: "07:45" in v),
    (first, "plan", lambda v: "23:00" in v), (first, "while refreshing", lambda v: v == "Getting new data…"),
    (first, "refreshed", bool), (first, "new version", lambda v: "99.0.0" in v), (first, "offline", lambda v: "Could not reach Garmin" in v),
    (first, "login ran out", lambda v: v == "Log in to Garmin again"), (first, "no login", bool),
] + [(r, k, t) for r in (first, second) for k, t in (
    ("finished", bool), ("version", lambda v: v == "Trainy " + os.getenv("VERSION", v[7:])), ("headline", lambda v: "asleep by 23:00" in v), ("get up", lambda v: v == "06:30"),
    ("fits the screen", bool), ("sideways scroll", lambda v: v is False), ("panels", lambda v: v == 8))]
bad = [k for r, k, t in want if k not in r or not t(r[k])]
sys.exit(f"Wrong: {bad}" if bad else print(f"{len(want)} checks passed"))
