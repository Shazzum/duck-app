# Halowell Ducks

A duck hunting outlook for the blinds near Halowell Reservoir, Arkansas County, AR.

- Plain static web app: `index.html`, `app.js`, `logic.js`, `config.js`, `style.css`. No build step, no API keys.
- Weather: Open-Meteo (forecast, sunrise/sunset, freeze line inputs) and api.weather.gov (alerts).
- Map: Esri World Imagery tiles with Leaflet (bundled in `vendor/`).
- Blinds and the hunt log are stored on the phone. Setup → Copy setup link moves blinds to another phone. Log → Copy log as CSV backs up the log.
- Each season, update `config.js`: season segments, shooting-hours rule and bag limit, with the AGFC source link.
- Tests for the scoring, sun, WSI and alert logic: `node test/logic.test.js`.
