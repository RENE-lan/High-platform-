# High School Platform: the phone app (React Native, Expo SDK 58)

Opens in **Expo Go** by scanning a QR code. It uses the accounts, lessons and marks of the platform, so the platform
must be running on the same computer.

## Start

1. Start Docker Desktop and check that http://localhost:8080 opens.
2. Install Node.js (the LTS version) from https://nodejs.org if `node -v` gives an error.
3. In PowerShell, in this folder: `npm install` (only the first time), then `npm start`.
4. If Windows asks about network access for Node.js, allow **private networks**.
5. Connect the phone to the same Wi-Fi as the computer. Android: scan the QR code in Expo Go. iPhone: scan it with the camera.

Stop with Ctrl+C.

## If it does not work

| You see | Do this |
|---|---|
| Project is incompatible with this version of Expo Go | Expo Go on the phone is not version 58. Update Expo Go from Google Play or the App Store |
| The QR code loads for a long time, then fails | Use the same Wi-Fi, not mobile data or a guest network. Set the Wi-Fi in Windows to "Private network" |
| The app cannot reach the platform | Docker Desktop is not running, or Node.js is blocked by the firewall |

## How it works

- `bridge.js` runs with `npm start` on port 8082. It passes requests from the phone to the platform on localhost:8080, only
  for devices on the same network, and never for /admin/. The connection is not encrypted, so use it on your own Wi-Fi
  with demo data only. Real learners need the platform on a server with HTTPS.
- **Every student screen is made with React Native** (0.88, through Expo). Parents have their own React Native screens (`src/Parent.tsx`): children, attendance, results,
  homework, fees, updates, messages, notices, term reports and activity permission. Staff still see the pages of the
  platform inside the app (`src/Web.tsx`).
- **Locked tests:** going to another app once gives a warning, the second time the test locks until the teacher opens it.
  Screenshots are switched off. The app cannot stop a second phone. Tests in Safe Exam Browser, and protected tests with
  a paper as PDF, are written on a computer.
- **Live classes** need video calling, which Expo Go does not contain. Students join those in a browser on a computer.
- Downloaded lessons are in the private storage of the app and open without a connection. Signing out deletes them.
- Expo Go loads the app itself from the computer, so open the app first and then switch off the Wi-Fi to try this.
- An app for Google Play or the App Store is made from this same project later, with EAS Build.

| File | What it holds |
|---|---|
| `src/App.tsx` | Title bar, buttons at the bottom, Home, More |
| `src/Lessons.tsx`, `src/downloads.ts` | My study, Downloaded, lessons |
| `src/Attempt.tsx` | Tests: list, writing, lock, results |
| `src/Work.tsx`, `src/Rene.tsx` | Assignments, Ask Rene |
| `src/Week.tsx`, `src/Board.tsx` | Timetable with changes and reminders; calendar and notice board |
| `src/Practise.tsx`, `src/Mine.tsx`, `src/Clubs.tsx` | Practice; progress and achievements; activities for students and parents |
| `src/Learning.tsx`, `src/School.tsx` | One subject, planner, term report; live classes, feedback, account |
| `src/Pic.tsx` | Photos of subjects, clubs and notices, taken from the platform (version 28 or newer) |
| `src/api.ts`, `src/files.ts`, `src/ui.tsx` | Connection, files, the look |

## Browser version on Render (for trying it on a computer)

`render.yaml` makes a free Render static site from this repository: New > Blueprint > pick it > Apply.
Its `/api` is passed on to the platform, so sign-in works. On the platform (Render > school-platform >
Environment) add the app's address to `CSRF_TRUSTED_ORIGINS` and its host to `ALLOWED_HOSTS`.
In a browser, lessons cannot be downloaded and tests are not locked: use the phone app for those.
