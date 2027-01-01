# Training Dashboard

Turns your Garmin data into plain advice: what to improve, how, and what to change in your day. It runs on your own Mac.

![Overview with example data](docs/overview.png)

## What you get

- **Overview:** last night's sleep, HRV, Body Battery, training readiness and load, with today's cut-off times for coffee, training and bed.
- **What to improve:** the few changes that matter most, each with your number now and the number to aim for.
- **Next seven days:** a simple plan of easy runs, one hard session, strength and rest that follows your recovery.
- **Workouts, Sleep and Targets:** comments on every session, last night's sleep stages, and every target with the study behind it.

![Sleep page with example data](docs/sleep.png)

The pictures show a made-up person.

## Install

You need a Mac and a Garmin Connect account. Open Terminal, paste this line and press Return:

```sh
mkdir -p ~/training-dashboard && curl -fsSL https://github.com/RobinJuul/training-dashboard/archive/refs/heads/main.tar.gz | tar xz --strip-components=1 -C ~/training-dashboard && ~/training-dashboard/install
```

It asks for your Garmin email and password, and for a code if you use two-step login. Then it puts **Training Dashboard** on your desktop. If your Mac asks whether Terminal may use the Desktop folder, allow it.

## Use it every day

1. Sync your watch with the Garmin Connect app on your phone.
2. Double-click **Training Dashboard**. It gets your latest data, then opens the page in your browser.

The advice works best after about four weeks of wearing the watch at night.

## Your data

- Everything stays on your Mac. The dashboard talks only to Garmin and only reads, so it can't change anything in your account.
- Your password goes to Garmin and is never saved. The login Garmin gives back is kept in `~/.garminconnect`, readable only by your user account but not encrypted. Anyone with that file can get into your Garmin data, so don't share it.
- Your health data is in `data.js` in the `training-dashboard` folder. Don't share that file either.

## Good to know

- This project is not made or supported by Garmin. It uses an unofficial library, [garminconnect](https://github.com/cyberjunky/python-garminconnect), so it can stop working if Garmin changes something.
- Simpler watches don't measure everything. Missing readings are left out.
- The plan is made for people who run and lift. Distances are in kilometres.
- This is training guidance, not medical advice. Studies are quoted from their published summaries.

## Update or remove

To update, paste the install line again. Your login and data stay.

To remove it, delete the `training-dashboard` folder in your home folder and the app on your desktop. To remove the saved login too, delete `~/.garminconnect`. If you use another Garmin tool, it may share that login.

## Change the advice

All the rules are in `coach.js`, apart from the page itself in `index.html`. `fetch.py` gets the data.

## License

MIT
