// Pure logic: no DOM, no network. Tested with node (test/logic.test.js).
(function (root) {
  const DIRS16 = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
  const DIRS8 = ["N","NE","E","SE","S","SW","W","NW"];
  const WORDS = { N:"north", NE:"northeast", E:"east", SE:"southeast", S:"south", SW:"southwest", W:"west", NW:"northwest" };

  const norm = d => ((d % 360) + 360) % 360;
  // Smallest angle between two bearings, 0 to 180.
  const angDiff = (a, b) => { const d = Math.abs(norm(a) - norm(b)); return d > 180 ? 360 - d : d; };
  const dir16 = d => DIRS16[Math.round(norm(d) / 22.5) % 16];
  const dir8 = d => DIRS8[Math.round(norm(d) / 45) % 8];
  const dir8deg = name => DIRS8.indexOf(name) * 45;

  // Sun position (after SunCalc / Astronomical Algorithms). Returns compass azimuth and altitude in degrees.
  function sunPos(date, lat, lon) {
    const rad = Math.PI / 180, e = rad * 23.4397;
    const d = date.valueOf() / 864e5 - 0.5 + 2440588 - 2451545;
    const M = rad * (357.5291 + 0.98560028 * d);
    const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    const L = M + C + rad * 102.9372 + Math.PI;
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
    const lw = rad * -lon, phi = rad * lat;
    const H = rad * (280.16 + 360.9856235 * d) - lw - ra;
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
    const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
    return { az: norm(az / rad + 180), alt: alt / rad };
  }

  // How the wind sits on a blind. facing = way the hunters look; windFrom = meteorological direction.
  // rel 0 = wind straight at their backs, 180 = straight in their faces.
  function windRel(facing, windFrom) { return angDiff(windFrom, facing + 180); }
  function windWords(rel) {
    if (rel <= 30) return { pts: 3, text: "at your backs" };
    if (rel <= 70) return { pts: 3.5, text: "quartering from behind" };
    if (rel <= 110) return { pts: 2, text: "across the blind" };
    if (rel <= 145) return { pts: 0.8, text: "quartering in your faces" };
    return { pts: 0, text: "in your faces" };
  }

  // Score one blind. cond: {windFrom, windMph, sunAz, sunAlt, morning}
  // A blind that can be hunted two ways (facing2) is scored both ways and keeps the better one.
  function scoreBlind(b, cond) {
    if (b.facing2 == null) return scoreFacing(b, b.facing, cond);
    const a = scoreFacing(b, b.facing, cond), c = scoreFacing(b, b.facing2, cond);
    const best = c.score > a.score ? c : a;
    best.parts.unshift({ w: 0, text: `facing ${dir8(best.facing)}` });
    return best;
  }
  function scoreFacing(b, facing, cond) {
    b = Object.assign({}, b, { facing });
    const parts = [];
    let score = 0;
    const calm = cond.windMph < 4;
    const rel = windRel(b.facing, cond.windFrom);
    const w = windWords(rel);
    if (calm) {
      score += 2;
      parts.push({ w: 0, text: "light wind, so direction matters little" });
    } else {
      score += w.pts;
      parts.push({ w: w.pts - 2, text: `${dir8(cond.windFrom)} wind ${w.text}` });
    }
    if (!calm && b.bestWinds && b.bestWinds.length) {
      const hit = b.bestWinds.some(n => angDiff(dir8deg(n), cond.windFrom) <= 22.5);
      if (hit) { score += 1.5; parts.push({ w: 1.5, text: "one of its best winds" }); }
      else { score -= 0.5; parts.push({ w: -0.5, text: "not one of its listed best winds" }); }
    }
    // Sun matters from first light until it is well up.
    if (cond.sunAlt > -8 && cond.sunAlt < 25) {
      const sr = angDiff(cond.sunAz, b.facing);
      if (sr >= 120) { score += 1; parts.push({ w: 1, text: "sun at your backs" }); }
      else if (sr <= 50) { score -= 1.5; parts.push({ w: -1.5, text: "sun in your eyes" }); }
    }
    if (b.flightPath && cond.morning) { score += 0.75; parts.push({ w: 0.75, text: "under the flight line from the rest area" }); }
    const color = score >= 3 ? "green" : score >= 1.5 ? "yellow" : "red";
    return { score, color, rel, parts, facing };
  }

  function rankBlinds(blinds, cond) {
    return blinds.map(b => ({ b, s: scoreBlind(b, cond) })).sort((x, y) => y.s.score - x.s.score);
  }

  function reasonFor(r) {
    const good = r.s.parts.filter(p => p.w >= 0).map(p => p.text);
    const bad = r.s.parts.filter(p => p.w < 0).map(p => p.text);
    let t = good.length ? cap(listJoin(good)) + "." : "";
    if (bad.length) t += (t ? " Watch for: " : "Watch for: ") + listJoin(bad) + ".";
    return t;
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const listJoin = a => a.length < 2 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];

  // Shooting window for the hunting day that contains or follows `now`.
  // days: [{sunrise, sunset}] as Date objects, in order.
  function shootingWindow(now, days, minBefore) {
    for (const d of days) {
      const start = new Date(d.sunrise.getTime() - minBefore * 60000);
      if (now < d.sunset) return { start, end: d.sunset, sunrise: d.sunrise, legal: now >= start };
    }
    return null;
  }

  // ymd: "YYYY-MM-DD" local date. segments: [[from,to]] inclusive.
  function seasonStatus(ymd, segments) {
    for (const [a, b] of segments) if (ymd >= a && ymd <= b) return { open: true, endsOn: b };
    const next = segments.find(([a]) => a > ymd);
    return { open: false, next: next ? next[0] : null };
  }

  // Weather severity index for one point. tmeanC[], snowIn[] are daily values, oldest first.
  // WSI = -Tmean(°C) + days in a row with Tmean <= 0 + snow depth (in) + days in a row with snow >= 1 in.
  function wsiSeries(tmeanC, snowIn) {
    let D = 0, A = 0;
    return tmeanC.map((t, i) => {
      const s = snowIn[i] || 0;
      if (t == null) return null;
      D = t <= 0 ? D + 1 : 0;
      A = s >= 1 ? A + 1 : 0;
      return -t + D + s + A;
    });
  }

  // Southernmost latitude where WSI crosses `line`, scanning from south to north in one column.
  function crossLat(lats, vals, line) {
    for (let i = 0; i < lats.length; i++) {
      const v = vals[i];
      if (v == null) continue;
      if (v >= line) {
        if (i === 0) return lats[0];
        const p = vals[i - 1];
        if (p == null) return lats[i];
        return lats[i - 1] + (lats[i] - lats[i - 1]) * (line - p) / (v - p);
      }
    }
    return null;
  }

  // Alerts from an hourly forecast. h: {time:[Date], temp:[F], dir:[deg], speed:[mph], code:[wmo], pres:[hPa]}
  function weatherFlags(h, now, fmtDay) {
    const out = [];
    const idx = [];
    for (let i = 0; i < h.time.length; i++) if (h.time[i] >= now && h.time[i] - now <= 72 * 3600e3) idx.push(i);
    if (!idx.length) return out;
    // Hard freeze: 28°F or colder.
    let lo = Infinity, loI = -1;
    for (const i of idx) if (h.temp[i] < lo) { lo = h.temp[i]; loI = i; }
    if (lo <= 28) out.push({ level: "warn", title: "Hard freeze", text: `Low of ${Math.round(lo)}°F ${fmtDay(h.time[loI])}. Shallow water and decoys can freeze.` });
    // Ice: long run of freezing hours or a very cold night.
    let run = 0, best = 0, runEnd = -1;
    for (const i of idx) { run = h.temp[i] <= 32 ? run + 1 : 0; if (run > best) { best = run; runEnd = i; } }
    if (best >= 12 || lo <= 24) {
      const when = best >= 12 ? h.time[runEnd] : h.time[loI];
      out.push({ level: "warn", title: "Ice likely", text: `${best} hours in a row at or below freezing, ending ${fmtDay(when)}. Expect skim ice on shallow water; bring a way to break it.` });
    }
    // Freezing rain or drizzle.
    const fz = idx.find(i => [56, 57, 66, 67].includes(h.code[i]));
    if (fz !== undefined) out.push({ level: "warn", title: "Freezing rain possible", text: `Starting about ${fmtDay(h.time[fz])}. Roads, ramps and boat decks could ice up.` });
    // Cold front: temp falls 12°F+ within 12 hours while wind swings into the N/NW quadrant.
    for (let k = 0; k < idx.length; k++) {
      const i = idx[k], j = i + 12;
      if (j >= h.time.length) break;
      const drop = h.temp[i] - h.temp[j];
      const nw = angDiff(h.dir[j], 330) <= 60;
      const wasSouth = angDiff(h.dir[i], 180) <= 75;
      if (drop >= 12 && nw && wasSouth) {
        out.push({ level: "info", title: "Cold front coming", text: `Around ${fmtDay(h.time[i + 6])} the wind swings to ${dir8(h.dir[j])} and the temperature falls about ${Math.round(drop)}°F in 12 hours. Fronts like this often bring new birds; the morning after can be good.` });
        break;
      }
    }
    return out;
  }

  const WMO = { 0:"Clear",1:"Mostly clear",2:"Partly cloudy",3:"Overcast",45:"Fog",48:"Freezing fog",51:"Light drizzle",53:"Drizzle",55:"Heavy drizzle",56:"Freezing drizzle",57:"Freezing drizzle",61:"Light rain",63:"Rain",65:"Heavy rain",66:"Freezing rain",67:"Freezing rain",71:"Light snow",73:"Snow",75:"Heavy snow",77:"Snow grains",80:"Showers",81:"Showers",82:"Heavy showers",85:"Snow showers",86:"Snow showers",95:"Thunderstorms",96:"Thunderstorms, hail",99:"Thunderstorms, hail" };
  const sky = c => WMO[c] || "—";

  const api = { DIRS8, DIRS16, WORDS, norm, angDiff, dir16, dir8, dir8deg, sunPos, windRel, windWords, scoreBlind, rankBlinds, reasonFor, shootingWindow, seasonStatus, wsiSeries, crossLat, weatherFlags, sky };
  if (typeof module !== "undefined") module.exports = api; else root.DuckLogic = api;
})(this);
