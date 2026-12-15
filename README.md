# Student Examination Portal

Static site, no build step. Serve the `site/` folder from any web host, or open `index.html`.

## Data (`site/data/`)
- `site.js` – announcements, header text and retake wording; edit by hand.
- `exam-data.js` – real student names, generated. Keep local and do not deploy it.
- `exam-data.sample.js` – same schedule with fictional names; the site falls back to it when `exam-data.js` is missing.

## Refresh the data
    cd tools && npm i && node build-data.js
    node build-data.js --from raw.json   # reuse a saved raw dump instead of opening Chrome

Needs Google Chrome (set `CHROME=/path` if it is installed elsewhere).
