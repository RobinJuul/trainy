# Changelog

Versions follow [Semantic Versioning](https://semver.org). Before a release there are release candidates, like 0.2.0-rc.1, for testing.

## [0.2.0] - unreleased

- **Added:** release candidates. Someone who runs one is told about the next one, and everyone else only about releases. The version is at the bottom of the page.
- **Added:** miles and pounds. Trainy uses the units chosen in Garmin: Metric, Statute or Statute UK.
- **Fixed:** some hard runs were called good easy runs. Zones 4 and 5 now count together, and a run between easy and hard gets its own comment.
- **Fixed:** after midnight, Body Battery, readiness, training load and resting heart rate were empty until the watch synced. Trainy now shows the day before until then, and says so.

## [0.1.0] - 2027-01-02

The first version, for Mac and Windows.

### Download

| Your computer | File |
|---|---|
| Mac with an Apple chip (M1 or newer) | **Trainy-Mac-Apple-silicon.dmg** |
| Mac with an Intel processor | **Trainy-Mac-Intel.dmg** |
| Windows 10 or 11 | **Trainy-Windows.exe** |

The first time you open it, your computer warns that it doesn't know the developer. The [README](https://github.com/RobinJuul/trainy#install) shows what to click.

### What it does

- **Set-up in three steps:** log in to Garmin, get your data, choose when you want to get up.
- **Overview:** last night's sleep, HRV, Body Battery, readiness and training load, what to improve, and a plan for the next seven days.
- **Workouts, Sleep and Targets:** comments on every session, sleep stages through the night, and every target with the study behind it.
- **New data every time you open it,** and a notice when there is a newer version.
