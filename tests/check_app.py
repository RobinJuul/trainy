"""Tests the finished app on the computer it runs on: "Trainy" --check result.json

The first start goes through set-up with a pretend Garmin, then tries the page and its buttons.
A second start with the same folder checks that settings were kept. Needs these set:
TRAINY_FOLDER and GARMINTOKENS (empty folders) and TRAINY_EXAMPLE
(a file made by tests/people.js). TRAINY_PAUSE gives time to look or take a picture.
"""
import json, os, pathlib, shutil, sys, time


def run(app, folder, out):
    done, pause = {}, float(os.getenv("TRAINY_PAUSE") or 0)
    try:
        (second if (folder / "data.js").exists() else first)(app, folder, done, pause)
        done["finished"] = True
    except Exception as e:
        done["stopped"] = f"{type(e).__name__}: {e}"
    pathlib.Path(out).write_text(json.dumps(done, indent=1, ensure_ascii=False), encoding="utf-8")
    app._window.destroy()


def tools(app):
    js = app._window.evaluate_js

    def until(script, what, seconds=25):
        end = time.time() + seconds
        while time.time() < end:
            try:
                if js(script):
                    return True
            except Exception:
                pass  # between two pages
            time.sleep(.2)
        raise AssertionError(f"waited too long: {what}. On screen: {(js('document.body.innerText') or '')[:300]}")
    return js, until


def first(app, folder, done, pause):
    import fetch
    from curl_cffi import requests as web
    main, example = sys.modules["__main__"], os.environ["TRAINY_EXAMPLE"]
    order = ["0.1.0", "0.2.0-rc.1", "0.2.0-rc.2", "0.2.0-rc.10", "0.2.0", "0.2.1-rc.1", "0.10.0"]
    done["versions in order"] = all(main.newer("v" + b, a) and not main.newer("v" + a, b) for a, b in zip(order, order[1:]))
    js, until = tools(app)
    # the real way out to Garmin works from inside the packaged app
    done["garmin answers"] = web.get("https://sso.garmin.com/sso/signin", impersonate="chrome", timeout=30).status_code

    class Pretend:
        def __init__(self, email=None, password=None, prompt_mfa=None):
            self.password, self.code = password, prompt_mfa

        def login(self, where):
            if self.password != "right" or self.code() != "123456":
                raise main.GarminConnectAuthenticationError("no")
            os.makedirs(where, exist_ok=True)
            pathlib.Path(where, "garmin_tokens.json").write_text("{}")

    def save(*_):
        time.sleep(1 + pause)
        shutil.copyfile(example, folder / "data.js")
    main.Garmin, real_save, fetch.save = Pretend, fetch.save, save

    until("window.pywebview && pywebview.api.login && !document.querySelector('#s1').hidden", "the set-up page")
    done["first screen"] = js("document.querySelector('#s1 h2').textContent")
    time.sleep(pause)
    log_in = "document.querySelector('#email').value='a@example.com';document.querySelector('#password').value='%s';document.querySelector('#login button').click()"
    js(log_in % "wrong")
    until("document.querySelector('#bad').textContent", "the message about a wrong password")
    done["wrong password"] = js("document.querySelector('#bad').textContent")
    js(log_in % "right")
    until("!document.querySelector('#code').hidden", "the question for a code")
    js("document.querySelector('#digits').value='123456';document.querySelector('#code button').click()")
    until("!document.querySelector('#s2').hidden", "step 2")
    time.sleep(pause)
    until("!document.querySelector('#s3').hidden", "step 3")
    done["usual morning"] = js("document.querySelector('#usual').textContent")
    js("document.querySelector('#wake').value='06:30';document.querySelector('#wake').oninput()")
    done["plan"] = js("document.querySelector('#plan').textContent")
    time.sleep(pause)
    js("document.querySelector('#done button').click()")
    look(js, until, done)
    time.sleep(pause)
    for name in ("sleep", "workouts", "targets"):
        js(f"location.hash='{name}'")
        until(f"!document.querySelector('#{name}').hidden", name)
        time.sleep(pause)
    # refresh
    (folder / "data.js").write_text("old")
    js("window.before=1;document.querySelector('#again').click()")
    until("document.querySelector('#again').disabled", "the busy refresh button")
    done["while refreshing"] = js("document.querySelector('#sync').textContent")
    until("!window.before && document.querySelector('#verdict').textContent.includes('asleep')", "the page after a refresh")
    done["refreshed"] = (folder / "data.js").stat().st_size > 1000
    # a new version, no internet, and a login that ran out
    until("document.querySelector('#again') && !document.querySelector('#again').hidden", "the refresh button")
    app._set(update="99.0.0")
    done["new version"] = js("document.querySelector('#news').hidden ? '' : document.querySelector('#news span').textContent")

    def offline(*_):
        raise ConnectionError
    fetch.save = offline
    js("document.querySelector('#again').click()")
    until("document.querySelector('#sync').textContent.includes('Could not reach')", "the message about no connection")
    done["offline"] = js("document.querySelector('#sync').textContent")

    def expired(*_):
        raise fetch.LoginNeeded
    fetch.save = expired
    js("document.querySelector('#again').click()")
    until("document.querySelector('#title')", "set-up after the login ran out")
    done["login ran out"] = js("document.querySelector('#title').textContent")
    # what really happens without a login
    try:
        real_save(folder, folder / "nowhere")
    except fetch.LoginNeeded:
        done["no login"] = "asks to log in"


def second(app, folder, done, pause):
    js, until = tools(app)
    look(js, until, done)


def look(js, until, done):
    until("document.querySelector('#verdict') && document.querySelector('#verdict').textContent.includes('asleep')", "the dashboard")
    until("document.querySelectorAll('#dial path').length > 20 && !document.querySelector('#again').hidden", "the dial and the refresh button")
    done["version"] = js("document.querySelector('#ver').textContent")
    done["headline"] = js("document.querySelector('#verdict').textContent")
    done["get up"] = js("document.querySelector('#wake').value")
    fits = "innerWidth <= screen.availWidth && innerHeight <= screen.availHeight"
    if sys.platform == "win32":  # a Mac places the window by itself, and tells the page a wrong position
        fits += " && screenX > -12 && screenY > -12 && screenX + innerWidth < screen.availWidth + 12 && screenY + innerHeight < screen.availHeight + 12"
    done["fits the screen"] = js(fits)
    done["window"] = js("[screenX, screenY, innerWidth, innerHeight, screen.availWidth, screen.availHeight].join(' ')")
    done["sideways scroll"] = js("document.documentElement.scrollWidth > document.documentElement.clientWidth")
    done["updated"] = js("document.querySelector('#sync').textContent")
    done["panels"] = js("[...document.querySelectorAll('#overview .p')].filter(p => p.textContent.trim()).length")
