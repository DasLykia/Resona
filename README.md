<p align="center">
  <img src="assets/logo.svg" alt="Resona logo" width="112" height="112">
</p>

<h1 align="center">Resona</h1>

<p align="center">
  A Windows app for daily voice training.<br>
  Run your routine, see your pitch and resonance live, and hear your voice change over the months.
</p>

<p align="center">
  <a href="https://github.com/DasLykia/Resona/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/DasLykia/Resona?label=release&sort=semver"></a>
  <img alt="Windows 10 and 11" src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6">
</p>

![Resona's Today page: today's routine with a Start button, this week's days, your pitch over time, today's exercises and recent sessions](docs/images/today.png)

Resona was made for gender-affirming voice training, in either direction, and works for any voice practice where pitch and consistency matter. Everything stays on your computer: no account, no server, and it works offline.

## Install

Download `Resona-win-Setup.exe` from the [latest release](https://github.com/DasLykia/Resona/releases/latest) and run it. Resona installs for your Windows user only, so no administrator rights are needed.

Resona checks for updates when it starts (you can turn this off in Settings). When one is ready, a button in the sidebar installs it and restarts the app. Your sessions, recordings and settings are kept.

The first time you open it, Resona asks for your goal, your training days and your microphone, then takes you on a short tour. You can repeat the tour from Settings.

## What it does

### Today

The start page greets you and shows the routine planned for today with one big Start button. Next to it are this week's days, a chart of how your median pitch has moved since you started, and your recent sessions. On a rest day it tells you what's planned next, and you can still train if you want to.

### Sessions

![A session: the current exercise with its timer, the resonance meter and the live pitch line inside the target range](docs/images/session.png)

A session fills the window, so nothing else competes for attention:

- The current exercise with its instructions, and a timer inside a ring that fills as the exercise runs.
- A live pitch line drawn against your target range (for example 165–255 Hz). It turns thick and coloured while you're inside the range.
- A resonance meter that shows, and says in words, whether your voice is brighter or darker than usual. It estimates this from the formants, the frequencies your throat and mouth amplify.
- A breathing guide for breathing exercises: a circle that grows and shrinks with your in-breath, hold and out-breath, in the seconds you set.
- Phrases to read aloud, a reference tone to match, and a soft chime between exercises.
- Keyboard control: Space pauses, the arrow keys move between exercises, and holding R plays the reference tone.

Afterwards you get a summary with time in range, your median and the change since last time, the recording, and a one-tap check of how much strain you felt. A new personal best gets a badge. Two more things help you decide what to work on:

- **Results per exercise:** time in range and median pitch for each exercise, and which one to practise more.
- **Speech melody:** how much your pitch moves while you talk, from flat to lively.

### Weekly voice check

![Then and now: an early and a recent voice check drawn over each other, with the change in pitch, time in range and speech melody](docs/images/then-and-now.png)

Once a week, Resona asks you to read the same short text, about 30 seconds. Because the words never change, you can play an early check against a recent one and hear what really changed in your voice. You can use your own text, or skip a week.

### Routines and the week plan

![The Routines page: a week plan with a routine per weekday, and the routine editor with coloured exercise icons](docs/images/routines.png)

Routines are lists of timed exercises, open-ended exercises and rests. Templates for feminization, masculinization and androgynous training are included. Write your own, reorder exercises by dragging, give each exercise its own icon, and duplicate routines. A click on the microphone next to an exercise leaves it out of the recording, for example for breathing.

The week plan gives each weekday a routine or a rest day. You can run a different routine for just one day without changing the plan.

### Progress

![The Progress overview: number tiles with small trend charts, pitch over time, your target range and goals](docs/images/progress.png)

- **Overview:** your last session, time in range, days trained this month and total training at a glance; pitch, time in range, resonance and strain over time; your target range, goals, and a calendar of the last two months.
- **Then and now:** play an early recording or voice check against a recent one, switching between them at the same moment.
- **Sessions:** every saved session with its pitch line, notes and recording. Search, export, mark milestones or delete.
- **Journey:** each month's key numbers with a small pitch line, your milestones and achievements.

### Rest and vocal health

Rest is part of training. Rest days and planned days off never break your streak, untrained days are never marked as failures, and if you're ill or away you can mark a whole stretch of days at once. When your strain ratings stay high for a week, Resona suggests a rest day or a shorter session.

### Background and reminders

All optional and off by default:

- **Start with Windows**, hidden in the notification area.
- **Keep running in the tray** when the window is closed. The window is unloaded while hidden, so Resona uses very little memory.
- **Training reminder** at a time you choose, only on days your week plan has a routine. It is skipped on rest days and once you have trained.

### Look and feel

![The Sessions list in light mode with the selected session's pitch line beside it](docs/images/sessions-light.png)

Light and dark mode follow Windows, or pick one yourself. Choose an accent colour, unlock more as you level up, or set your own with the colour picker. The interface size can be changed with Ctrl + and Ctrl −. Resona opens maximized, remembers its window size, and has its own window buttons.

### Your data

- Export one recording or all of them as WAV files.
- Back up everything (optionally including recordings) to a single file and restore it on another computer.
- Automatic backups, off by default: daily, weekly or monthly into a folder you choose, while Resona is open. Old ones can be deleted after two weeks, a month or three months. The newest one and backups you made yourself always stay.
- Deletes ask for confirmation and can be undone for a few seconds afterwards.

## Privacy

Resona has no account and sends nothing about you anywhere. Sessions, settings and recordings are stored in your Windows user profile (`%APPDATA%\Resona`). The only network request is the update check against this repository's releases, and that can be switched off.

## Versions

Versions are named after their release date: `2026.12.22` is the release from 22 December 2026. Releases before November 2026 used `1.0.x`. Installs from 1.0.5 onwards update automatically.

## Development

You need [Node.js](https://nodejs.org/) 20 or newer.

```sh
git clone https://github.com/DasLykia/Resona.git
cd Resona
npm install
npm run dev
```

`npm run dev` starts Vite and opens the app in Electron with live reload.

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run format` | Formats the code with Prettier |
| `npm run check` | Checks the types and runs the tests |
| `npm run build` | Builds the interface into `dist/` |
| `npm run pack:win` | Builds and packages an unpacked app in `Releases/win-unpacked/` |
| `npm run make:release` | Turns the packaged app into a Velopack release (installer, full and delta packages) in `Releases/` |

Releases need the [Velopack CLI](https://docs.velopack.io/) (`dotnet tool install -g vpk`). Set the date version in `package.json`, run `npm run pack:win` and `npm run make:release`, and upload the files from `Releases/` to a GitHub release with the same tag.

Run `npm run format` and `npm run check` before you commit.

### Where things are

| Folder | What's in it |
| --- | --- |
| `App.tsx` | Puts the pages, the session and the shared data together |
| `components/` | The interface, one folder per page (`today`, `progress`, `routines`, `session`, `settings`) plus `shell` and `onboarding`. Shared parts like buttons are at the top level |
| `hooks/` | App state and behavior: loading and saving, a training session, undo, updates, reminders |
| `services/` | Logic without any interface: pitch, streaks, levels, backups, storage. Tests sit next to the code as `*.selftest.ts` |
| `electron/` | The desktop side: window, tray, reminders, files and updates |

### Built with

[Electron](https://www.electronjs.org/), [React](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Vite](https://vite.dev/), [Tailwind CSS](https://tailwindcss.com/), [Motion](https://motion.dev/), [Pitchy](https://github.com/ianprime0509/pitchy) for pitch detection and [Velopack](https://velopack.io/) for installing and updating.

## Feedback

Found a bug or have an idea? [Open an issue](https://github.com/DasLykia/Resona/issues).

## License

Resona is open source under the [MIT License](LICENSE). The Geist font in `assets/fonts` has its own license, the [SIL Open Font License](assets/fonts/OFL-Geist.txt).
