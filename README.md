# strong-like-workout-app

Lift log: a personal workout tracker. Set a goal, log sets with a rest timer, get a target for every lift, and see whether each lift is going up, flat or down. Imports a Strong CSV export.

- `index.html`: page and styles
- `lib.js`: exercises, presets, targets, trends and CSV import (no page code)
- `app.js`: screens, logging, rest timer, storage and sync

There is no build step. The app runs as a Claude artifact, which provides sync between devices, sign-in and CSV export. Opened anywhere else, it saves in that browser only. Workout data is never stored in this repository.

## Tests

`node test/targets.test.js` checks that following the plan never reads as a decline.

`node test/app.test.js` runs the whole app in a browser with made-up data. It needs Playwright and Chromium.
