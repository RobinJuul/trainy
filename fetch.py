"""Pull the dashboard's data from Garmin Connect (read-only) into data.js.

Nothing is sent anywhere but Garmin.
GPS positions and account ids are left out of the saved file.
"""
import datetime as dt, json, os, time
from garminconnect import Garmin, GarminConnectAuthenticationError

warnings = []


class LoginNeeded(Exception):
    """There is no saved login, or Garmin no longer accepts it."""


def get(label, fn, default=None):
    """One failed reading leaves a gap in the dashboard instead of stopping it."""
    try:
        return fn() or default
    except Exception as e:
        warnings.append(f"{label}: {type(e).__name__}")
        return default
    finally:
        time.sleep(0.25)


def minute(ts, offset, day):
    """Milliseconds GMT -> minutes from local midnight of `day` (can be negative)."""
    base = dt.datetime.fromisoformat(day).replace(tzinfo=dt.timezone.utc).timestamp() * 1000
    return round((ts + offset - base) / 60000)


def gmt_ms(text):
    return dt.datetime.fromisoformat(text.split(".")[0]).replace(tzinfo=dt.timezone.utc).timestamp() * 1000


def first_device(block, key):
    return next(iter(((block or {}).get(key) or {}).values()), {}) or {}


def save(folder, login):
    """Reads everything with the login in `login` and writes `folder`/data.js."""
    warnings.clear()
    TODAY = dt.date.today()
    NOW, ago = TODAY.isoformat(), lambda n: (TODAY - dt.timedelta(days=n)).isoformat()
    g = Garmin()
    try:
        g.login(str(login))
    except GarminConnectAuthenticationError as e:
        raise LoginNeeded from e
    offset = dt.datetime.now().astimezone().utcoffset().total_seconds() * 1000

    # --- today, or the day before while the watch has sent nothing for the new day yet
    synced = lambda day: day.get("bodyBatteryMostRecentValue") is not None or day.get("totalSteps")
    st = get("daily summary", lambda: g.get_stats(NOW), {})
    if not synced(st) and not warnings:
        before = get("daily summary", lambda: g.get_stats(ago(1)), {})
        if synced(before):
            st, NOW = before, ago(1)
            TODAY -= dt.timedelta(days=1)

    # --- last night
    sleep, sday = {}, NOW
    for day in (NOW, ago(1)):
        raw = get("sleep", lambda: g.get_sleep_data(day), {})
        d = raw.get("dailySleepDTO") or {}
        if d.get("sleepTimeSeconds"):
            sday = day
            off = d["sleepStartTimestampLocal"] - d["sleepStartTimestampGMT"]
            sc = d.get("sleepScores") or {}
            sleep = {
                "date": day, "score": (sc.get("overall") or {}).get("value"),
                "quality": (sc.get("overall") or {}).get("qualifierKey"),
                "seconds": d["sleepTimeSeconds"], "need": (d.get("sleepNeed") or {}).get("actual"),
                "deep": d.get("deepSleepSeconds"), "light": d.get("lightSleepSeconds"),
                "rem": d.get("remSleepSeconds"), "awake": d.get("awakeSleepSeconds"),
                "start": minute(d["sleepStartTimestampGMT"], off, day),
                "end": minute(d["sleepEndTimestampGMT"], off, day),
                "levels": [[minute(gmt_ms(x["startGMT"]), off, day), minute(gmt_ms(x["endGMT"]), off, day),
                            int(x["activityLevel"])] for x in raw.get("sleepLevels") or []],
                "ideal": {k: [round((sc.get(s) or {}).get("idealStartInSeconds") or 0),
                              round((sc.get(s) or {}).get("idealEndInSeconds") or 0)]
                          for k, s in (("deep", "deepPercentage"), ("light", "lightPercentage"), ("rem", "remPercentage"))},
                "rated": {k: (sc.get(s) or {}).get("qualifierKey") for k, s in (
                    ("deep", "deepPercentage"), ("light", "lightPercentage"), ("rem", "remPercentage"), ("stress", "stress"))},
                "spo2": [d.get("averageSpO2Value"), d.get("lowestSpO2Value")], "resp": d.get("averageRespirationValue"),
                "stress": d.get("avgSleepStress"), "hrvAvg": raw.get("avgOvernightHrv"), "hrAvg": d.get("avgHeartRate"),
                "charged": raw.get("bodyBatteryChange"), "restless": raw.get("restlessMomentsCount"),
                "hr": [[minute(x["startGMT"], off, day), x["value"]] for x in raw.get("sleepHeartRate") or [] if x.get("value")],
                "hrv": [[minute(x["startGMT"], off, day), round(x["value"])] for x in raw.get("hrvData") or [] if x.get("value")],
            }
            break

    # --- the day itself
    allday = get("body battery", lambda: g.get_all_day_stress(NOW), {})
    series, last = [], -99
    for row in allday.get("bodyBatteryValuesArray") or []:
        m = minute(row[0], offset, NOW)
        if row[2] is not None and m - last >= 6:
            series.append([m, row[2]]); last = m
    for day in (NOW, ago(1)):  # a new day gets these after the first night's sleep
        ready = (get("training readiness", lambda: g.get_training_readiness(day), []) or [{}])[0]
        if ready.get("score") is not None:
            break
    for day in (NOW, ago(1)):
        status = get("training status", lambda: g.get_training_status(day), {})
        ts = first_device(status.get("mostRecentTrainingStatus"), "latestTrainingStatusData")
        if ts:
            break
    al = ts.get("acuteTrainingLoadDTO") or {}
    lb = first_device(status.get("mostRecentTrainingLoadBalance"), "metricsTrainingLoadBalanceDTOMap")
    bal = lambda k: [lb.get(f"monthlyLoad{k}"), lb.get(f"monthlyLoad{k}TargetMin"), lb.get(f"monthlyLoad{k}TargetMax")]

    # --- trends
    hr = (get("HRV", lambda: g.connectapi(f"/hrv-service/hrv/daily/{ago(27)}/{NOW}"), {}) or {}).get("hrvSummaries") or []
    nights = []
    for x in (get("sleep history", lambda: g.connectapi(f"/sleep-service/stats/sleep/daily/{ago(27)}/{NOW}"), {}) or {}).get("individualStats") or []:
        v, day = x.get("values") or {}, x["calendarDate"]
        if v.get("localSleepStartTimeInMillis") and v.get("totalSleepTimeInSeconds"):
            nights.append({"d": day, "start": minute(v["localSleepStartTimeInMillis"], 0, day), "end": minute(v["localSleepEndTimeInMillis"], 0, day),
                           "min": round(v["totalSleepTimeInSeconds"] / 60), "awake": round((v.get("awakeTime") or 0) / 60),
                           **{k: round((v.get(f"{k}Time") or 0) / 60) for k in ("deep", "light", "rem")}, "need": v.get("sleepNeed"),
                           "score": v.get("sleepScore"), "hrv": v.get("avgOvernightHrv"), "rhr": v.get("restingHeartRate")})
    nights.sort(key=lambda n: n["d"])
    me = get("profile", lambda: g.get_user_profile(), {})
    ud, us = me.get("userData") or {}, me.get("userSleep") or {}
    born = dt.date.fromisoformat(ud["birthDate"]) if ud.get("birthDate") else None
    hz = get("heart rate zones", lambda: g.connectapi("/biometric-service/heartRateZones"), [])
    hz = next((z for z in hz if z.get("sport") == "DEFAULT"), {})
    lt = get("lactate threshold", lambda: g.get_lactate_threshold(), {})
    en = get("endurance score", lambda: g.get_endurance_score(ago(83), NOW), {})
    ed = en.get("enduranceScoreDTO") or {}
    vo = get("VO2 max", lambda: g.connectapi(f"/metrics-service/metrics/maxmet/daily/{ago(90)}/{NOW}"), [])
    race = get("race predictions", lambda: g.get_race_predictions(), {})
    age = get("fitness age", lambda: g.get_fitnessage_data(NOW), {})

    # --- workouts
    acts, runs = [], 0
    for a in get("workouts", lambda: g.get_activities_by_date(ago(90), NOW), []):
        kind = (a.get("activityType") or {}).get("typeKey") or "other"
        w = {
            "name": a.get("activityName"), "type": kind, "start": a.get("startTimeLocal"),
            "dist": a.get("distance"), "dur": a.get("duration"), "hr": a.get("averageHR"), "maxHr": a.get("maxHR"),
            "te": a.get("aerobicTrainingEffect"), "ana": a.get("anaerobicTrainingEffect"),
            "label": a.get("trainingEffectLabel"), "load": a.get("activityTrainingLoad"), "kcal": a.get("calories"),
            "up": a.get("elevationGain"), "zones": [round(a.get(f"hrTimeInZone_{i}") or 0) for i in range(1, 6)],
            "battery": a.get("differenceBodyBattery"), "sets": a.get("activeSets"), "reps": a.get("totalReps"),
            # Garmin stores weights in grams
            "lifts": [[(s.get("subCategory") or s.get("category") or "Exercise").replace("_", " ").capitalize(),
                       s.get("sets"), s.get("reps"), s["maxWeight"] / 1000]
                      for s in a.get("summarizedExerciseSets") or [] if (s.get("maxWeight") or 0) > 0],
        }
        if "running" in kind and (a.get("distance") or 0) > 1000 and runs < 8:
            runs += 1
            laps = get("splits", lambda: g.get_activity_splits(a["activityId"]), {}).get("lapDTOs") or []
            w["splits"] = [[round(l.get("distance") or 0), round(l.get("duration") or 0), l.get("averageHR"), l.get("elevationGain")] for l in laps]
        acts.append(w)

    if {"daily summary", "sleep history", "workouts"} <= {w.split(":")[0] for w in warnings}:
        raise ConnectionError("Garmin stopped answering")  # keep the last good data
    data = {
        "synced": dt.datetime.now().isoformat(timespec="minutes"), "day": NOW,
        "battery": {"now": st.get("bodyBatteryMostRecentValue"), "wake": st.get("bodyBatteryAtWakeTime"),
                    "high": st.get("bodyBatteryHighestValue"), "low": st.get("bodyBatteryLowestValue"),
                    "charged": st.get("bodyBatteryChargedValue"), "drained": st.get("bodyBatteryDrainedValue"), "series": series},
        "sleep": sleep,
        "hrv": {"last": hr[-1].get("lastNightAvg"), "week": hr[-1].get("weeklyAvg"), "status": hr[-1].get("status"),
                "days": [[h["calendarDate"], h.get("lastNightAvg"), h.get("weeklyAvg"),
                          (h.get("baseline") or {}).get("balancedLow"), (h.get("baseline") or {}).get("balancedUpper")] for h in hr]} if hr else {},
        "readiness": {"score": ready.get("score"), "level": ready.get("level"), "at": ready.get("timestampLocal"),
                      "recovery": ready.get("recoveryTime"),
                      "factors": [[n, ready.get(f"{k}FactorPercent"), ready.get(f"{k}FactorFeedback")] for n, k in (
                          ("HRV", "hrv"), ("Training load", "acwr"), ("Last night's sleep", "sleepScore"),
                          ("Recovery time", "recoveryTime"), ("Recent sleep", "sleepHistory"), ("Recent stress", "stressHistory"))]},
        "load": {"acute": al.get("dailyTrainingLoadAcute"), "chronic": al.get("dailyTrainingLoadChronic"),
                 "ratio": al.get("dailyAcuteChronicWorkloadRatio"), "level": al.get("acwrStatus"),
                 "phrase": ts.get("trainingStatusFeedbackPhrase"), "since": ts.get("sinceDate"),
                 "low": bal("AerobicLow"), "high": bal("AerobicHigh"), "ana": bal("Anaerobic")},
        "stress": {"avg": st.get("averageStressLevel")}, "steps": [st.get("totalSteps"), st.get("dailyStepGoal")],
        "kcal": st.get("totalKilocalories"),
        "intensity": (st.get("moderateIntensityMinutes") or 0) + 2 * (st.get("vigorousIntensityMinutes") or 0),
        "rhr": {"now": st.get("restingHeartRate"), "week": st.get("lastSevenDaysAvgRestingHeartRate")},
        "nights": nights,
        "me": {"age": (TODAY.year - born.year - ((TODAY.month, TODAY.day) < (born.month, born.day))) if born else None,
               "sex": ud.get("gender"), "units": ud.get("measurementSystem"), "kg": ud["weight"] / 1000 if ud.get("weight") else None,
               "kgDate": ((lt.get("power") or {}).get("weightCreateTime") or "")[:10] or None,
               "maxHr": hz.get("maxHeartRateUsed"), "floors": [hz.get(f"zone{i}Floor") for i in range(1, 6)] if hz.get("zone5Floor") else None,
               "lthr": ud.get("lactateThresholdHeartRate"),
               "bed": us["sleepTime"] // 60 if us.get("sleepTime") is not None else None,
               "wake": us["wakeTime"] // 60 if us.get("wakeTime") is not None else None},
        "endurance": {"score": ed.get("overallScore"), "min": ed.get("gaugeLowerLimit"), "max": ed.get("gaugeUpperLimit"),
                      "tiers": [["Recreational", ed.get("gaugeLowerLimit")]] + [[n, ed.get(f"classificationLowerLimit{k}")] for n, k in (
                          ("Intermediate", "Intermediate"), ("Trained", "Trained"), ("Well trained", "WellTrained"),
                          ("Expert", "Expert"), ("Superior", "Superior"), ("Elite", "Elite"))],
                      "weeks": [[k, v.get("groupAverage")] for k, v in sorted((en.get("groupMap") or {}).items())]},
        "vo2": [[(x.get("generic") or {}).get("calendarDate"), (x.get("generic") or {}).get("vo2MaxPreciseValue")] for x in vo if x.get("generic")],
        "race": [[n, race.get(k)] for n, k in (("5K", "time5K"), ("10K", "time10K"), ("Half marathon", "timeHalfMarathon"), ("Marathon", "timeMarathon"))],
        "age": [age.get("fitnessAge"), age.get("chronologicalAge")],
        "workouts": acts, "warnings": sorted(set(warnings)),
    }
    path = os.path.join(folder, "data.js")
    fd = os.open(path + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write("window.GARMIN = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    os.replace(path + ".tmp", path)
