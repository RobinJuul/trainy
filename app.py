"""Trainy: a window that sets up your Garmin login, gets your data and shows the page.

The page and the data sit in one folder on this computer and are opened straight from there.
Only Garmin is contacted, plus GitHub when the app opens, to see if there is a newer version.
"""
import json, os, pathlib, queue, shutil, sys, threading, tomllib, webbrowser

import requests
import webview
from garminconnect import (Garmin, GarminConnectAuthenticationError, GarminConnectConnectionError,
                           GarminConnectTooManyRequestsError)

import fetch

NAME = "Trainy"
REPO = "RobinJuul/trainy"
WINDOWS = sys.platform == "win32"
SOURCE = pathlib.Path(getattr(sys, "_MEIPASS", pathlib.Path(__file__).parent))
VERSION = tomllib.loads((SOURCE / "pyproject.toml").read_text(encoding="utf-8"))["project"]["version"]
HOME = pathlib.Path.home()
FOLDER = pathlib.Path(os.getenv("TRAINY_FOLDER") or
                      ((os.getenv("LOCALAPPDATA") or HOME / "AppData/Local") if WINDOWS else HOME / "Library/Application Support")
                      / pathlib.Path(NAME))
LOGIN = pathlib.Path(os.getenv("GARMINTOKENS") or HOME / ".garminconnect")
SAVED_LOGIN = LOGIN / "garmin_tokens.json"


def page(name):
    return (FOLDER / name).as_uri()


def ready():
    return SAVED_LOGIN.exists() and (FOLDER / "data.js").exists()


def number(version):
    """For comparing: 0.2.0-rc.1 comes before 0.2.0-rc.2, and both before 0.2.0."""
    release, _, candidate = version.lstrip("v").partition("-rc.")
    return [int(x) for x in release.split(".")] + [int(candidate) if candidate else float("inf")]


def newer(theirs, ours):
    try:
        return number(theirs) > number(ours)
    except ValueError:
        return False


class App:
    """The methods without an underscore can be called from the page."""

    def __init__(self):
        self._window = None
        self._busy = threading.Lock()
        self._codes = queue.Queue()
        self._state = {"busy": False, "error": None, "update": None, "version": VERSION}

    # ---- called from the page
    def state(self):
        return self._state

    def login(self, email, password):
        """Set-up, step 1. Returns what went wrong, or nothing when it worked."""
        while not self._codes.empty():
            self._codes.get()
        try:
            Garmin(email, password, prompt_mfa=self._ask_code).login(str(LOGIN))
        except GarminConnectAuthenticationError:
            return "Garmin did not accept that. Check your email, password and code, then try again."
        except GarminConnectTooManyRequestsError:
            return "Garmin is blocking new logins for now. Wait an hour, then try again."
        except GarminConnectConnectionError:
            return "Could not reach Garmin. Check your internet connection, then try again."
        if not SAVED_LOGIN.exists():
            return f"The login worked, but it could not be saved in {LOGIN}."

    def code(self, text):
        self._codes.put(text)

    def first_data(self):
        """Set-up, step 2. Returns "login", what went wrong, or nothing when the data is in."""
        with self._busy:
            try:
                fetch.save(FOLDER, LOGIN)
            except fetch.LoginNeeded:
                return "login"
            except Exception:
                return "Could not get your data from Garmin. Check your internet connection."

    # These two can leave the page, so they answer it first and do the work after.
    def refresh(self):
        threading.Thread(target=self._refresh, daemon=True).start()

    def logout(self):
        threading.Thread(target=self._logout, daemon=True).start()

    def download(self):
        webbrowser.open(f"https://github.com/{REPO}/releases/tag/v{self._state['update']}")

    # ---- behind the page
    def _refresh(self):
        if self._get():
            self._say("location.reload()")

    def _logout(self):
        if self._window.create_confirmation_dialog(
                "Log out?", "This deletes the data and the Garmin login saved on this computer. "
                "Other Garmin tools that use the same login are logged out too. Nothing changes in your Garmin account."):
            with self._busy:
                SAVED_LOGIN.unlink(missing_ok=True)
                (FOLDER / "data.js").unlink(missing_ok=True)
            self._window.load_url(page("setup.html"))

    def _say(self, script):
        try:
            self._window.evaluate_js(script)
        except Exception:
            pass  # the page is changing or the window is closing

    def _set(self, **changes):
        self._state = {**self._state, **changes}
        self._say(f"window.appState && appState({json.dumps(self._state)})")

    def _ask_code(self):
        self._say("askCode()")
        return self._codes.get(timeout=900)

    def _get(self):
        """Gets fresh data. True when there is something new to show."""
        if not self._busy.acquire(blocking=False):
            return False
        try:
            self._set(busy=True, error=None)
            fetch.save(FOLDER, LOGIN)
            self._set(busy=False)
            return True
        except fetch.LoginNeeded:
            self._set(busy=False)
            self._window.load_url(page("setup.html") + "#again")
        except Exception:
            self._set(busy=False, error="Could not reach Garmin")
        finally:
            self._busy.release()
        return False

    def _look_for_update(self):
        # Only someone who already runs a release candidate hears about the next one.
        which = "releases?per_page=30" if "-rc." in VERSION else "releases/latest"
        try:
            r = requests.get(f"https://api.github.com/repos/{REPO}/{which}", timeout=15, headers={"User-Agent": "trainy"})
            r.raise_for_status()
            found = r.json() if isinstance(r.json(), list) else [r.json()]
            best = max((x["tag_name"] for x in found), key=number)
            if newer(best, VERSION):
                self._set(update=best.lstrip("v"))
        except Exception:
            pass

    def _started(self):
        self._window.events.loaded.wait(20)
        threading.Thread(target=self._look_for_update, daemon=True).start()
        if ready():
            self._refresh()


def webview2_missing():
    """Windows shows the page with Microsoft's WebView2, which a few Windows 10 computers lack."""
    import winreg
    key = r"Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
    for root, path in ((winreg.HKEY_LOCAL_MACHINE, rf"SOFTWARE\WOW6432Node\{key}"), (winreg.HKEY_LOCAL_MACHINE, rf"SOFTWARE\{key}"),
                       (winreg.HKEY_CURRENT_USER, rf"Software\{key}")):
        try:
            with winreg.OpenKey(root, path) as k:
                if winreg.QueryValueEx(k, "pv")[0] not in ("", "0.0.0.0"):
                    return False
        except OSError:
            pass
    return True


def window_place():
    """The size we like, or what fits beside the taskbar, in the middle. A Mac does this by itself."""
    place = {"width": 1380, "height": 920}
    if WINDOWS:
        import ctypes
        from ctypes import wintypes
        user32, area = ctypes.windll.user32, wintypes.RECT()
        user32.SetProcessDPIAware()
        if user32.SystemParametersInfoW(0x30, 0, ctypes.byref(area), 0):  # the screen without the taskbar
            scale = user32.GetDpiForSystem() / 96
            left, top, right, bottom = (n / scale for n in (area.left, area.top, area.right, area.bottom))
            width, height = min(1380, int(right - left)), min(920, int(bottom - top))
            place = {"width": width, "height": height,
                     "x": int(left + (right - left - width) / 2), "y": int(top + (bottom - top - height) / 2)}
    return place


def main():
    if WINDOWS and webview2_missing():
        import ctypes
        ctypes.windll.user32.MessageBoxW(0, "This app needs Microsoft Edge WebView2. The download page opens when you press OK. "
                                            "Install it, then open Trainy again.", NAME, 0x40)
        webbrowser.open("https://go.microsoft.com/fwlink/p/?LinkId=2124703")
        return
    FOLDER.mkdir(mode=0o700, parents=True, exist_ok=True)
    for f in (SOURCE / "page").iterdir():
        shutil.copyfile(f, FOLDER / f.name)
    app = App()
    app._window = webview.create_window(
        NAME, page("index.html" if ready() else "setup.html") + ("" if ready() or not SAVED_LOGIN.exists() else "#saved"), js_api=app,
        min_size=(380, 400), **window_place(), text_select=True)
    check = sys.argv[sys.argv.index("--check") + 1] if "--check" in sys.argv else None
    if check:
        import check_app
        webview.start(check_app.run, (app, FOLDER, check), private_mode=False, storage_path=str(FOLDER / "window"))
    else:
        webview.start(app._started, private_mode=False, storage_path=str(FOLDER / "window"))
    os._exit(0)  # don't wait for a download or a login that was under way


if __name__ == "__main__":
    main()
