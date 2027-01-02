<div align="center">

<img src="docs/icon.png" width="128" alt="Trainy icon: a letter t shaped like a barbell">

# Trainy

**Know what to do today.** Trainy turns your Garmin data into plain advice: what to improve, how, and what to change in your day.

For Mac and Windows. Your data stays on your computer.

[**Mac, Apple chip**](https://github.com/RobinJuul/trainy/releases/latest/download/Trainy-Mac-Apple-silicon.dmg) ·
[**Mac, Intel**](https://github.com/RobinJuul/trainy/releases/latest/download/Trainy-Mac-Intel.dmg) ·
[**Windows**](https://github.com/RobinJuul/trainy/releases/latest/download/Trainy-Windows.exe)

<a href="docs/demo.mp4"><img src="docs/demo.gif" width="860" alt="Trainy demo: today's dial, what to improve, the next seven days, last night's sleep and a workout"></a>

<sub>Click the animation for the full video.</sub>

</div>

## What you get

- **Overview:** last night's sleep, HRV, Body Battery, training readiness and load, with today's cut-off times for coffee, training and bed.
- **What to improve:** the few changes that matter most, each with your number now and the number to aim for.
- **Next seven days:** a simple plan of easy runs, one hard session, strength and rest that follows your recovery.
- **Workouts, Sleep and Targets:** comments on every session, last night's sleep stages, and every target with the study behind it.

![Overview with example data](docs/overview.png)

![Sleep page with example data](docs/sleep.png)

The pictures and the video show a made-up person.

## Install

You need a Garmin watch and a Garmin Connect account.

**Mac** (macOS 13 or newer)

1. Download the file for your Mac. Apple menu → About This Mac shows which one: "Chip: Apple M…" means Apple chip.
2. Open it and drag Trainy to Applications.
3. Open the app. The first time, macOS says it can't check the developer. Close that message, go to System Settings → Privacy & Security, scroll down and click **Open Anyway**.

**Windows** (10 or 11)

1. Download the file and open it.
2. The first time, Windows may say it protected your PC. Click **More info**, then **Run anyway**.
3. It installs without an administrator password and adds an icon to your desktop.

The warnings appear because the app isn't registered with Apple or Microsoft, which costs money every year.

**Set-up** takes about a minute: log in to Garmin, wait while it gets your data, and choose when you want to get up.

## Use it every day

1. Sync your watch with the Garmin Connect app on your phone.
2. Open Trainy. It gets your latest data by itself, and **Refresh** gets it again.

The advice works best after about four weeks of wearing the watch at night.

## Your data

- Everything stays on your computer. The app only reads from Garmin, so it can't change anything in your account. It also asks GitHub if there is a newer version when it opens, and sends nothing about you.
- Your password goes to Garmin and is not saved. The login Garmin gives back is kept in the `.garminconnect` folder in your home folder. It isn't encrypted, and anyone with that file can get into your Garmin data, so don't share it.
- Your health data is kept in `~/Library/Application Support/Trainy` on a Mac and `%LOCALAPPDATA%\Trainy` on Windows.
- **Log out of Garmin**, at the bottom of the page, deletes the saved login and data. Do that before you remove the app, because removing it leaves them behind.

## Good to know

- This app is not made or supported by Garmin. It uses an unofficial library, [garminconnect](https://github.com/cyberjunky/python-garminconnect), so it can stop working if Garmin changes something.
- Simpler watches don't measure everything. Missing readings are left out.
- The plan is made for people who run and lift. Distances and weights are in the units you chose in Garmin.
- This is training guidance, not medical advice. Studies are quoted from their published summaries.

## For developers

You need [uv](https://docs.astral.sh/uv/), and [Node](https://nodejs.org) for the example data.

```sh
uv run app.py                                                      # run it
uv run --group build pyinstaller --noconfirm packaging/app.spec    # build it for this computer, into dist/
```

`app.py` uses the same data folder and Garmin login as the installed app. To keep them apart, set `TRAINY_FOLDER` and `GARMINTOKENS` to two empty folders.

To see the pages with a made-up person, without a Garmin account:

```sh
node tests/people.js build/try
cp page/* build/try/
cp build/try/anna.js build/try/data.js     # or basic.js, or teen.js
open build/try/index.html                  # on Windows: start build/try/index.html
```

- `app.py` is the window, the login and the refresh. `fetch.py` reads from Garmin.
- `page/` is what you see. All the advice is in `page/coach.js`.
- `tests/` has the made-up people, and a self-test that runs inside the finished app. GitHub runs it for every pull request, and `tests/check_app.py` says how to run it yourself.
- `packaging/` makes the Mac disk image, the Windows installer and the release notes. `.github/workflows/release.yml` puts it all together.
- `film/` makes the demo video from the app's real pages, one frame at a time, with [GSAP](https://gsap.com), [Playwright](https://playwright.dev) and ffmpeg. The first time, run `npm install` and `npx playwright install chromium-headless-shell` in that folder. Then `node render.mjs --stills 20,44` makes pictures of single moments in `film/out/`, and `node render.mjs` makes the whole video and the animation in `docs/`.

### From idea to release

1. **Issue.** Every bug and idea starts as an [issue](https://github.com/RobinJuul/trainy/issues). Leave your own health data and screenshots of it out, because everyone can read them.
2. **Pull request.** Work on a branch like `fix/12-short-name` or `feature/12-short-name`, and write "Closes #12" in the pull request. GitHub builds and tests it on Mac and Windows in about two minutes, and `main` only takes what passed. To try that build, open the run under Checks and download it from Artifacts at the bottom. A merged pull request becomes one line in the history, the title of the pull request. If people will notice the change, add it to the "unreleased" section of `CHANGELOG.md`. `pyproject.toml` has the number of that release.
3. **Release candidates.** When there is something to try, tag an up-to-date `main`: `git switch main && git pull && git tag v0.2.0-rc.1 && git push origin v0.2.0-rc.1`. GitHub publishes it as a pre-release. The downloads above and the update notice stay on the latest release.
4. **Release.** When a candidate is good, put the date in `CHANGELOG.md` with a pull request, then tag `main` the same way as `v0.2.0`. The next pull request sets the next number in `pyproject.toml` and starts its section in `CHANGELOG.md`.

To help with testing, take the newest pre-release from [Releases](https://github.com/RobinJuul/trainy/releases). It tells you when the next one is out.

## License

MIT
