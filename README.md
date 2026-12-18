# Halowell Ducks

A duck hunting outlook for the blinds near Halowell Reservoir, Arkansas County, AR.

- Plain static web app: `index.html`, `app.js`, `logic.js`, `config.js`, `style.css`. No build step, no API keys.
- Weather: Open-Meteo (forecast, sunrise/sunset, freeze line inputs) and api.weather.gov (alerts).
- Map: Esri World Imagery tiles with Leaflet (bundled in `vendor/`).
- Blinds and the hunt log are stored on the phone. Setup → Copy setup link moves blinds to another phone. Log → Copy log as CSV backs up the log.
- Each season, update `config.js`: season segments, shooting-hours rule and bag limit, with the AGFC source link.
- Tests for the scoring, sun, WSI and alert logic: `node test/logic.test.js`.

## Version 2

- **Outlook tab:** a 1 to 10 migration pressure score built from four visible parts: where the WSI 8 freeze line sits, where the forecast takes it, any cold front in the next three days, and the time of season from AGFC long-term Delta averages. Below it, AGFC Delta mallard surveys since 2015 (`data/agfc-surveys.js`, every number linked to its AGFC source; add each new survey there) and a past-winters comparison rebuilt on the phone from Open-Meteo historical weather.
- **Patterns in your log** (Log tab): which blinds, winds, temperatures and skies have produced, with hunt counts and a sample-size warning.
- **Morning briefing** (Hunt tab): a plain-English summary of the next morning, with Share and Copy.
- **AI helper** (optional, `worker/`, OpenAI or Anthropic key): rewords the briefing and explains the score from the same facts. Not deployed; see `worker/README.md`.
- Duck listening with the Arlo camera and BirdNET: plan in `docs/duck-listening.md`.
- Tests: `node test/insights.test.js`.
