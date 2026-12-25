{
const C = window.DUCK_CONFIG, L = window.DuckLogic;
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TZ = C.place.tz;
const KEY = "duckapp.v1";
const SPECIES = ["Mallard","Gadwall","Green-winged teal","Blue-winged teal","Wood duck","Pintail","Shoveler","Wigeon","Ring-necked duck","Scaup","Canvasback","Redhead","Bufflehead","Hooded merganser","Black duck","Coot","Snow goose","Specklebelly","Canada goose"];

// ---------- storage ----------
function fresh() { return { v: 1, blinds: [], restArea: { lat: C.restArea.lat, lon: C.restArea.lon }, log: [], cache: {}, when: "auto", theme: "auto", draft: null }; }
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return moveSeeds(Object.assign(fresh(), s)); } catch (e) {}
  const f = fresh(); f.blinds = JSON.parse(JSON.stringify(C.seedBlinds || [])); f.seedVersion = C.seedVersion || 1; return f;
}
// When the starting spots in config.js are corrected, move this phone's matching blinds to them once.
// Only positions change: names, facings, notes, best winds and the hunt log stay as they are.
function moveSeeds(s) {
  const want = C.seedVersion || 1;
  if ((s.seedVersion || 1) >= want) return s;
  (C.seedBlinds || []).forEach(seed => {
    const b = s.blinds.find(x => x.id === seed.id) || s.blinds.find(x => x.name === seed.name);
    if (b) { b.lat = seed.lat; b.lon = seed.lon; }
  });
  s.restArea = { lat: C.restArea.lat, lon: C.restArea.lon };
  s.seedVersion = want;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  return s;
}
let S = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("This phone would not save. Storage may be full."); } }
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

// ---------- formatting ----------
const fTime = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
const fHour = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric" });
const fDay = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short" });
const fDate = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" });
const fYmd = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const fLocalHour = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false });
const ymd = d => fYmd.format(d);
const tm = d => fTime.format(d);
const dayWord = d => { const t = ymd(new Date()), x = ymd(d), tmw = ymd(new Date(Date.now() + 864e5)); return x === t ? "today" : x === tmw ? "tomorrow" : fDay.format(d); };
const whenWord = d => `${dayWord(d)} ${tm(d)}`.replace(/^today /, "").replace(/^tomorrow (.*)$/, "$1 tomorrow");
const pretty = s => { const [y, m, d] = s.split("-").map(Number); return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(Date.UTC(y, m - 1, d)); };
const pad = n => String(n).padStart(2, "0");
function countdown(ms) {
  const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return h ? `${h}:${pad(m)}:${pad(x)}` : `${m}:${pad(x)}`;
}
const ARROW = deg => `<svg class="mini" viewBox="-10 -10 20 20" aria-hidden="true"><path transform="rotate(${Math.round(deg + 180)})" d="M0,-8 L5,0 L1.6,0 L1.6,8 L-1.6,8 L-1.6,0 L-5,0Z"/></svg>`;

let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3500); }
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast("Copied"); return true; }
  catch (e) { const ta = $("#pasteCode"); ta.value = text; ta.select(); toast("Copy was blocked. The text is selected in the box below; copy it by hand."); return false; }
}

// ---------- data ----------
async function getJSON(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`);
  return r.json();
}
function wxUrl() {
  const p = new URLSearchParams({
    latitude: C.place.lat, longitude: C.place.lon,
    current: "temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,pressure_msl",
    hourly: "temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation_probability,weather_code,pressure_msl",
    daily: "sunrise,sunset,temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant",
    temperature_unit: "fahrenheit", wind_speed_unit: "mph", timezone: TZ, timeformat: "unixtime", past_days: 1, forecast_days: 8
  });
  return "https://api.open-meteo.com/v1/forecast?" + p;
}
function wsiUrl() {
  const lats = [], lons = [];
  for (const a of C.wsi.lats) for (const o of C.wsi.lons) { lats.push(a); lons.push(o); }
  const p = new URLSearchParams({
    latitude: lats.join(","), longitude: lons.join(","),
    daily: "temperature_2m_max,temperature_2m_min", hourly: "snow_depth",
    timezone: TZ, timeformat: "unixtime", past_days: C.wsi.pastDays, forecast_days: 7
  });
  return "https://api.open-meteo.com/v1/forecast?" + p;
}

function parseWx(j) {
  const h = j.hourly, d = j.daily;
  return {
    cur: j.current,
    hourly: { time: h.time.map(t => new Date(t * 1000)), temp: h.temperature_2m, speed: h.wind_speed_10m, dir: h.wind_direction_10m, gust: h.wind_gusts_10m, pop: h.precipitation_probability, code: h.weather_code, pres: h.pressure_msl },
    days: d.time.map((t, i) => ({ date: new Date(t * 1000), sunrise: new Date(d.sunrise[i] * 1000), sunset: new Date(d.sunset[i] * 1000), hi: d.temperature_2m_max[i], lo: d.temperature_2m_min[i], code: d.weather_code[i], pop: d.precipitation_probability_max[i], wmax: d.wind_speed_10m_max[i], gmax: d.wind_gusts_10m_max[i], wdir: d.wind_direction_10m_dominant[i] }))
  };
}

// Turn the multi-point Open-Meteo answer into a small WSI grid that fits in storage.
function buildWsi(arr) {
  if (!Array.isArray(arr)) arr = [arr];
  const days = arr[0].daily.time;
  const pts = arr.map(p => {
    const tmean = p.daily.temperature_2m_max.map((x, i) => x == null || p.daily.temperature_2m_min[i] == null ? null : (x + p.daily.temperature_2m_min[i]) / 2);
    const snow = days.map((t0, i) => {
      let sum = 0, n = 0;
      p.hourly.time.forEach((t, k) => { if (t >= t0 && t < t0 + 86400 && p.hourly.snow_depth[k] != null) { sum += p.hourly.snow_depth[k]; n++; } });
      return n ? sum / n * 39.37 : 0;
    });
    return { lat: p.latitude, lon: p.longitude, w: L.wsiSeries(tmean, snow).map(v => v == null ? null : Math.round(v * 10) / 10) };
  });
  return { days, pts };
}

// The WSI line, by day, over the Missouri-Iowa-Illinois corridor and for each column.
function wsiLines(g) {
  const lats = C.wsi.lats, out = [];
  const near = (a, b) => Math.abs(a - b) < 0.3;
  for (let di = 0; di < g.days.length; di++) {
    const cols = C.wsi.lons.map(lon => {
      const vals = lats.map(lat => { const p = g.pts.find(q => near(q.lat, lat) && near(q.lon, lon)); return p ? p.w[di] : null; });
      return { lon, lat: L.crossLat(lats, vals, C.wsi.line) };
    });
    const corr = cols.filter(c => c.lon >= -95.1 && c.lon <= -89.9 && c.lat != null).map(c => c.lat);
    const corridor = corr.length ? corr.reduce((a, b) => a + b, 0) / corr.length : null;
    out.push({ t: g.days[di], cols, corridor });
  }
  return out;
}
function where(lat) {
  if (lat == null) return "north of the map (Canada)";
  if (lat < 37) return "the Missouri–Arkansas line";
  if (lat < 38.5) return "southern Missouri";
  if (lat < 40) return "central Missouri";
  if (lat < 41) return "northern Missouri";
  if (lat < 42.5) return "central Iowa and northern Illinois";
  if (lat < 44) return "northern Iowa and southern Wisconsin";
  if (lat < 46) return "southern Minnesota and central Wisconsin";
  return "northern Minnesota";
}

let wx = null, alertsNWS = [], wsi = null, offline = false;
if (S.cache.wx) try { wx = parseWx(S.cache.wx); } catch (e) {}
if (S.cache.wsi) wsi = S.cache.wsi;
if (S.cache.alerts) alertsNWS = S.cache.alerts;

async function refresh(force) {
  $("#updated").textContent = "Updating…";
  const tasks = [
    getJSON(wxUrl()).then(j => { S.cache.wx = j; S.cache.wxAt = Date.now(); wx = parseWx(j); }),
    getJSON(`https://api.weather.gov/alerts/active?point=${C.place.lat},${C.place.lon}`, { headers: { Accept: "application/geo+json" } })
      .then(j => { alertsNWS = (j.features || []).map(f => ({ event: f.properties.event, headline: f.properties.headline, ends: f.properties.ends || f.properties.expires, desc: f.properties.description, severity: f.properties.severity })); S.cache.alerts = alertsNWS; })
  ];
  if (force || !S.cache.wsiAt || Date.now() - S.cache.wsiAt > 3 * 3600e3) {
    tasks.push(getJSON(wsiUrl()).then(j => { wsi = buildWsi(j); S.cache.wsi = wsi; S.cache.wsiAt = Date.now(); }));
  }
  const res = await Promise.allSettled(tasks);
  offline = res[0].status === "rejected";
  save();
  renderAll();
  if (res.some(r => r.status === "rejected")) console.warn(res.filter(r => r.status === "rejected").map(r => r.reason));
}
function renderUpdated() {
  const at = S.cache.wxAt;
  $("#updated").textContent = !at ? "No data yet" : offline ? `No signal. Showing ${whenWord(new Date(at))} data` : `Updated ${tm(new Date(at))}`;
  $("#updated").className = offline ? "stale" : "";
}

// ---------- hunt view ----------
function nearestHour(t) {
  const h = wx.hourly; let best = 0;
  h.time.forEach((x, i) => { if (Math.abs(x - t) < Math.abs(h.time[best] - t)) best = i; });
  return best;
}
function huntWindow(now) { return wx ? L.shootingWindow(now, wx.days, C.regs.shootStartMinBeforeSunrise) : null; }
function target() {
  const now = new Date(), w = huntWindow(now);
  let mode = S.when;
  if (mode === "auto") mode = w && now >= w.start - 2 * 3600e3 && now < w.sunrise.getTime() + 5 * 3600e3 ? "now" : "next";
  if (mode === "now" || !w) return { mode, t: now };
  // Next sunrise that is still ahead.
  const d = wx.days.find(x => x.sunrise > now);
  return { mode, t: d ? d.sunrise : w.sunrise };
}
function conditions() {
  if (!wx) return null;
  const { mode, t } = target();
  let windFrom, windMph, gust, temp;
  if (mode === "now" && wx.cur && Date.now() - S.cache.wxAt < 3 * 3600e3) {
    windFrom = wx.cur.wind_direction_10m; windMph = wx.cur.wind_speed_10m; gust = wx.cur.wind_gusts_10m; temp = wx.cur.temperature_2m;
  } else {
    const i = nearestHour(t), h = wx.hourly;
    windFrom = h.dir[i]; windMph = h.speed[i]; gust = h.gust[i]; temp = h.temp[i];
  }
  const sun = L.sunPos(t, C.place.lat, C.place.lon);
  const localHour = +fLocalHour.format(t);
  return { mode, t, windFrom, windMph, gust, temp, sunAz: sun.az, sunAlt: sun.alt, morning: localHour < 12 };
}

function renderClock() {
  if (!wx) { $("#clockBig").textContent = "--:--"; $("#clockSub").textContent = "Waiting for sunrise times"; return; }
  const now = new Date(), w = huntWindow(now);
  if (!w) return;
  const season = L.seasonStatus(ymd(w.sunrise), C.regs.duckSegments);
  const lab = $("#clockLabel"), big = $("#clockBig"), sub = $("#clockSub"), box = $("#clock");
  const times = `Sunrise ${tm(w.sunrise)} · sunset ${tm(w.end)}`;
  if (!season.open) {
    box.className = "clock closed";
    lab.textContent = `Duck season is closed ${dayWord(w.sunrise)}`;
    big.textContent = season.next ? `Opens ${pretty(season.next)}` : "Season over";
    sub.textContent = times;
    return;
  }
  if (!w.legal) {
    box.className = "clock wait";
    lab.textContent = `Shooting time ${dayWord(w.start) === "today" ? "in" : dayWord(w.start) + " in"}`;
    big.textContent = countdown(w.start - now);
    sub.textContent = `Legal at ${tm(w.start)} · ${times}`;
  } else {
    box.className = "clock legal";
    lab.textContent = "Legal shooting now";
    big.textContent = `${countdown(w.end - now)} left`;
    sub.textContent = `Ends at sunset, ${tm(w.end)} · started ${tm(w.start)}`;
  }
}

let map, markers = [], restMarker, flightLines = [];
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ESRI_ATTR = "Imagery © Esri, Maxar, Earthstar Geographics";
function baseMap(el, opts) {
  const m = L_.map(el, Object.assign({ zoomControl: true, attributionControl: true, tap: true }, opts)).setView([C.place.lat, C.place.lon], C.place.zoom);
  L_.tileLayer(ESRI, { maxZoom: 20, maxNativeZoom: 18, attribution: ESRI_ATTR }).addTo(m);
  return m;
}
const L_ = window.L;
function pinIcon(b, color, setup) {
  const html = `<div class="pin pin-${color}"><svg viewBox="-22 -22 44 44" width="44" height="44" aria-hidden="true"><path class="wedge" transform="rotate(${Math.round(b.facing)})" d="M0,-21 L9,-7 L-9,-7Z"/>${b.facing2 != null ? `<path class="wedge" transform="rotate(${Math.round(b.facing2)})" d="M0,-21 L9,-7 L-9,-7Z"/>` : ""}<circle r="10"/></svg><span>${esc(b.name || "Blind")}</span></div>`;
  return L_.divIcon({ html, className: "pinwrap", iconSize: [44, 44], iconAnchor: [22, 22] });
}
const restIcon = () => L_.divIcon({ html: `<div class="rest"><span>Rest area</span></div>`, className: "pinwrap", iconSize: [20, 20], iconAnchor: [10, 10] });

function renderHunt() {
  renderClock();
  const c = conditions();
  $$("[data-when]").forEach(b => b.setAttribute("aria-pressed", String(!!c && c.mode === b.dataset.when)));
  if (!c) { $("#windBig").textContent = "No forecast yet"; return; }
  $("#windArrowG").setAttribute("transform", `rotate(${Math.round(c.windFrom + 180)})`);
  $("#windBig").textContent = `${L.dir16(c.windFrom)} ${Math.round(c.windMph)} mph`;
  $("#windSub").textContent = `${c.mode === "now" ? "Now" : "At sunrise " + dayWord(c.t)} · gusts ${Math.round(c.gust)} · ${Math.round(c.temp)}°F · wind from the ${L.WORDS[L.dir8(c.windFrom)]}`;
  $("#mapWind").innerHTML = `<svg viewBox="-50 -50 100 100"><g transform="rotate(${Math.round(c.windFrom + 180)})"><path d="M0,-40 L16,-12 L6,-12 L6,38 L-6,38 L-6,-12 L-16,-12Z"/></g></svg><span>${esc(L.dir8(c.windFrom))} ${Math.round(c.windMph)}</span>`;

  const ranked = L.rankBlinds(S.blinds, c);
  const pick = $("#pick");
  if (!ranked.length) {
    pick.className = "pick empty";
    pick.innerHTML = `<div class="pick-label">No blinds yet</div><p>Open <a href="#setup">Setup</a> and tap the map to drop a pin for each blind.</p>`;
  } else {
    const top = ranked[0];
    pick.className = `pick ${top.s.color}`;
    pick.innerHTML = `<div class="pick-label">Best bet ${c.mode === "now" ? "right now" : "at sunrise " + esc(dayWord(c.t))}</div><div class="pick-name">${esc(top.b.name)}</div><p>${esc(L.reasonFor(top))}</p><p class="fine">An outlook from wind and sun, not a promise. ${top.s.color === "red" ? "No blind sets up well in this wind." : ""}</p>`;
  }
  $("#blindList").innerHTML = ranked.map(r => `<li class="${r.s.color}" data-id="${esc(r.b.id)}"><span class="dot"></span><div><b>${esc(r.b.name)}</b><small>${r.b.facing2 == null ? `Faces ${esc(L.dir16(r.b.facing))}. ` : ""}${esc(L.reasonFor(r))}</small></div></li>`).join("");

  if (map) {
    markers.forEach(m => m.remove()); markers = [];
    flightLines.forEach(m => m.remove()); flightLines = [];
    ranked.forEach(r => {
      const m = L_.marker([r.b.lat, r.b.lon], { icon: pinIcon(r.b, r.s.color), keyboard: true, title: r.b.name }).addTo(map);
      const pop = document.createElement("div");
      const h = document.createElement("b"); h.textContent = r.b.name; pop.append(h);
      const p = document.createElement("p"); p.textContent = L.reasonFor(r); pop.append(p);
      if (r.b.notes) { const n = document.createElement("p"); n.className = "fine"; n.textContent = r.b.notes; pop.append(n); }
      m.bindPopup(pop);
      markers.push(m);
      if (r.b.flightPath) flightLines.push(L_.polyline([[S.restArea.lat, S.restArea.lon], [r.b.lat, r.b.lon]], { color: "#9cc7ff", weight: 2, dashArray: "6 6", interactive: false }).addTo(map));
    });
    if (restMarker) restMarker.setLatLng([S.restArea.lat, S.restArea.lon]);
  }

  renderAlerts(c);
  renderHours(c);
  renderDays();
  $("#regsLine").innerHTML = `Shooting hours here: ${C.regs.shootStartMinBeforeSunrise} minutes before sunrise to sunset on private land (WMAs close at noon). ${esc(C.regs.bag)} Source: <a href="${C.regs.sourceUrl}" target="_blank" rel="noopener">${esc(C.regs.sourceName)}, ${esc(C.regs.season)}</a>. Weather: Open-Meteo and the National Weather Service.`;
}

function renderAlerts(c) {
  const fmt = d => whenWord(d);
  const list = [];
  alertsNWS.forEach(a => list.push({ level: /Extreme|Severe/.test(a.severity) ? "bad" : "warn", title: a.event, text: (a.headline || "") + (a.ends ? ` Until ${whenWord(new Date(a.ends))}.` : ""), more: a.desc, src: "National Weather Service" }));
  if (wx) L.weatherFlags(wx.hourly, new Date(), fmt).forEach(f => list.push(f));
  if (wsi) {
    const lines = wsiLines(wsi), ti = todayIndex(wsi);
    const now = lines[ti] && lines[ti].corridor, later = lines[lines.length - 1].corridor;
    if (later != null && (now == null || now - later >= 1) && later < 42.5)
      list.push({ level: "info", title: "Freeze line pushing south", text: `The WSI 8 line is forecast to reach ${where(later)} within a week. That often starts mallards moving toward Arkansas.`, link: "#freeze" });
  }
  if (c && c.gust >= 25) list.push({ level: "warn", title: "Strong gusts", text: `Gusts near ${Math.round(c.gust)} mph. Rough water on open stretches.` });
  $("#alerts").innerHTML = list.length ? list.map(a => `<div class="alert ${a.level}"><b>${esc(a.title)}</b><p>${esc(a.text)}${a.link ? ` <a href="${a.link}">See the freeze line</a>` : ""}</p>${a.more ? `<details><summary>Full text${a.src ? " from the " + esc(a.src) : ""}</summary><p class="pre">${esc(a.more)}</p></details>` : ""}</div>`).join("") : `<div class="alert ok"><b>No alerts</b><p>No warnings from the National Weather Service and no freeze, ice or front in the next three days.</p></div>`;
}

function renderHours(c) {
  if (!wx) return;
  const w = L.shootingWindow(c.mode === "now" ? new Date() : new Date(c.t.getTime() - 3600e3), wx.days, C.regs.shootStartMinBeforeSunrise);
  if (!w) return;
  const h = wx.hourly, start = w.start.getTime() - 3600e3, end = w.sunrise.getTime() + 5 * 3600e3;
  const idx = h.time.map((t, i) => i).filter(i => h.time[i] >= start && h.time[i] <= end);
  $("#hoursTitle").textContent = dayWord(w.sunrise) === "today" ? "This morning" : `${dayWord(w.sunrise) === "tomorrow" ? "Tomorrow" : fDate.format(w.sunrise)} morning`;
  const nowI = nearestHour(new Date());
  $("#hours").innerHTML = `<tr><th></th>${idx.map(i => `<th class="${i === nowI ? "now" : ""}">${fHour.format(h.time[i]).replace(" ", "")}</th>`).join("")}</tr>
    <tr><td>Wind</td>${idx.map(i => `<td>${ARROW(h.dir[i])}<b>${L.dir8(h.dir[i])}</b> ${Math.round(h.speed[i])}</td>`).join("")}</tr>
    <tr><td>Gusts</td>${idx.map(i => `<td>${Math.round(h.gust[i])}</td>`).join("")}</tr>
    <tr><td>Temp</td>${idx.map(i => `<td>${Math.round(h.temp[i])}°</td>`).join("")}</tr>
    <tr><td>Rain</td>${idx.map(i => `<td>${h.pop[i] == null ? "–" : h.pop[i] + "%"}</td>`).join("")}</tr>
    <tr><td>Sky</td>${idx.map(i => `<td class="sky">${esc(L.sky(h.code[i]))}</td>`).join("")}</tr>`;
}

function renderDays() {
  if (!wx) return;
  const today = ymd(new Date());
  const ds = wx.days.filter(d => ymd(d.sunrise) >= today).slice(0, 7);
  const lo = Math.min(...ds.map(d => d.lo)), hi = Math.max(...ds.map(d => d.hi)), span = Math.max(1, hi - lo);
  $("#days").innerHTML = ds.map(d => {
    const s = L.seasonStatus(ymd(d.sunrise), C.regs.duckSegments);
    return `<div class="day${s.open ? "" : " off"}"><div class="dname">${ymd(d.sunrise) === today ? "Today" : fDay.format(d.sunrise)}<small>${s.open ? "" : "closed"}</small></div>
      <div class="dsky">${esc(L.sky(d.code))}${d.pop ? ` · ${d.pop}%` : ""}</div>
      <div class="drange"><span>${Math.round(d.lo)}°</span><i><em style="margin-left:${(d.lo - lo) / span * 100}%;width:${Math.max(4, (d.hi - d.lo) / span * 100)}%"></em></i><span>${Math.round(d.hi)}°</span></div>
      <div class="dwind">${ARROW(d.wdir)}${L.dir8(d.wdir)} ${Math.round(d.wmax)}<small> g${Math.round(d.gmax)}</small></div></div>`;
  }).join("");
}

// ---------- freeze line view ----------
let wsiMap, wsiLayer;
function todayIndex(g) { const t = ymd(new Date()); const i = g.days.findIndex(d => ymd(new Date(d * 1000)) === t); return i < 0 ? g.days.length - 8 : i; }
const wsiColor = v => v == null ? "#666" : v < 0 ? "#3d6f86" : v < 4 ? "#7fb8cf" : v < 8 ? "#f2c94c" : v < 12 ? "#f2994a" : v < 20 ? "#e5534b" : "#b02e6b";
function renderFreeze() {
  $("#links").innerHTML = C.links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)}</a></li>`).join("");
  if (!wsi) { $("#wsiHeadline").textContent = offline ? "No signal, and no saved freeze line yet." : "Loading the weather severity index…"; return; }
  const lines = wsiLines(wsi), ti = todayIndex(wsi);
  const sl = $("#wsiDay");
  sl.min = Math.max(0, ti - 7); sl.max = wsi.days.length - 1;
  if (!sl.dataset.set) { sl.value = ti; sl.dataset.set = "1"; }
  const di = +sl.value, day = new Date(wsi.days[di] * 1000);
  $("#wsiDayLabel").textContent = di === ti ? `Today, ${fDate.format(day)}` : `${fDate.format(day)}${di > ti ? " (forecast)" : ""}`;
  const now = lines[ti].corridor, end = lines[lines.length - 1].corridor;
  let head = `Today the WSI 8 line sits over ${where(now)}.`;
  if (end != null && (now == null || now - end >= 0.75)) head += ` The forecast pushes it south to ${where(end)} by ${fDay.format(new Date(wsi.days[wsi.days.length - 1] * 1000))}, which often gets mallards moving.`;
  else if (now != null && end != null && end - now >= 0.75) head += ` It is forecast to pull back north to ${where(end)}.`;
  else head += " The forecast keeps it about there for the week.";
  $("#wsiHeadline").textContent = head;

  if (wsiMap) {
    if (wsiLayer) wsiLayer.remove();
    wsiLayer = L_.layerGroup().addTo(wsiMap);
    const dLat = 0.75, dLon = 1.25;
    wsi.pts.forEach(p => {
      const v = p.w[di];
      L_.rectangle([[p.lat - dLat, p.lon - dLon], [p.lat + dLat, p.lon + dLon]], { stroke: false, fillColor: wsiColor(v), fillOpacity: 0.55, interactive: false }).addTo(wsiLayer);
      L_.marker([p.lat, p.lon], { interactive: false, icon: L_.divIcon({ className: "wsi-num", html: v == null ? "" : String(Math.round(v)), iconSize: [30, 16], iconAnchor: [15, 8] }) }).addTo(wsiLayer);
    });
    const pts = lines[di].cols.filter(c => c.lat != null).map(c => [c.lat, c.lon]);
    if (pts.length > 1) L_.polyline(pts, { color: "#fff", weight: 4, opacity: 0.95 }).addTo(wsiLayer);
    if (pts.length > 1) L_.polyline(pts, { color: "#e5534b", weight: 2, dashArray: "8 6" }).addTo(wsiLayer);
    L_.circleMarker([C.place.lat, C.place.lon], { radius: 6, color: "#fff", fillColor: "#f28c28", fillOpacity: 1 }).bindTooltip("Halowell", { permanent: true, direction: "right" }).addTo(wsiLayer);
  }
  $("#wsiLegend").innerHTML = [["below 0", -1], ["0–4", 2], ["4–8", 6], ["8–12", 10], ["12–20", 15], ["20+", 25]].map(([t, v]) => `<span><i style="background:${wsiColor(v)}"></i>${t}</span>`).join("") + `<span><i class="line"></i>WSI 8 line</span>`;

  const top = 48.5, bot = 36.5;
  $("#wsiTrack").innerHTML = lines.slice(Math.max(0, ti - 3)).map((l, k) => {
    const i = Math.max(0, ti - 3) + k, d = new Date(l.t * 1000);
    const pct = l.corridor == null ? 0 : Math.max(2, (top - l.corridor) / (top - bot) * 100);
    return `<div class="trow${i === ti ? " today" : ""}${i > ti ? " fc" : ""}"><span>${i === ti ? "Today" : fDay.format(d) + " " + d.toLocaleDateString("en-US", { timeZone: TZ, day: "numeric" })}</span><i><em style="width:${pct}%"></em></i><small>${l.corridor == null ? "north of map" : l.corridor.toFixed(1) + "° " + where(l.corridor)}</small></div>`;
  }).join("") + `<p class="fine">Bars grow as the line moves south toward Arkansas. Dates after today are forecast. Updated ${S.cache.wsiAt ? whenWord(new Date(S.cache.wsiAt)) : "never"}.</p>`;
}

// ---------- log ----------
const SEEN_WORDS = ["", "Very few", "Few", "Some", "Many", "Lots"];
let draft = Object.assign({ seenScore: 0, taken: 0, species: {}, blindId: "", notes: "" }, S.draft || {});
function saveDraft() { S.draft = draft; save(); }
function renderLogForm() {
  const c = conditions();
  const ranked = c ? L.rankBlinds(S.blinds, c) : S.blinds.map(b => ({ b }));
  if (!draft.blindId && ranked[0]) draft.blindId = ranked[0].b.id;
  $("#logBlind").innerHTML = S.blinds.map(b => `<option value="${esc(b.id)}"${b.id === draft.blindId ? " selected" : ""}>${esc(b.name)}</option>`).join("") + `<option value="other"${draft.blindId === "other" ? " selected" : ""}>Somewhere else</option>`;
  $$("#seenScore [data-score]").forEach(b => b.setAttribute("aria-checked", String(+b.dataset.score === draft.seenScore)));
  $("#takenOut").textContent = draft.taken;
  $("#species").innerHTML = SPECIES.map(s => `<button type="button" class="chip${draft.species[s] ? " on" : ""}" data-sp="${esc(s)}">${esc(s)}${draft.species[s] ? ` <b>${draft.species[s]}</b>` : ""}</button>`).join("");
  if (document.activeElement !== $("#logNotes")) $("#logNotes").value = draft.notes || "";
}
function snapshotConditions() {
  const out = {};
  if (wx && wx.cur) Object.assign(out, { windFrom: wx.cur.wind_direction_10m, windMph: wx.cur.wind_speed_10m, gust: wx.cur.wind_gusts_10m, tempF: wx.cur.temperature_2m, pressure: wx.cur.pressure_msl, sky: L.sky(wx.cur.weather_code), dataAt: S.cache.wxAt });
  if (wsi) { const lines = wsiLines(wsi); out.wsiLine = lines[todayIndex(wsi)].corridor; }
  return out;
}
function renderLog() {
  renderLogForm();
  const log = S.log.slice().sort((a, b) => b.at.localeCompare(a.at));
  const taken = log.reduce((a, h) => a + (h.taken || 0), 0);
  const by = {};
  log.forEach(h => { const k = h.blind || "?"; by[k] = by[k] || { n: 0, t: 0 }; by[k].n++; by[k].t += h.taken || 0; });
  const best = Object.entries(by).filter(([, v]) => v.n >= 2).sort((a, b) => b[1].t / b[1].n - a[1].t / a[1].n)[0];
  $("#logSummary").textContent = log.length ? `${log.length} hunt${log.length > 1 ? "s" : ""}, ${taken} birds taken.${best ? ` Best average so far: ${best[0]}, ${(best[1].t / best[1].n).toFixed(1)} birds a hunt.` : ""}` : "No hunts logged yet.";
  $("#logList").innerHTML = log.map(h => {
    const c = h.cond || {};
    const sp = Object.entries(h.species || {}).map(([k, v]) => `${v} ${k}`).join(", ");
    const cond = [c.windFrom != null ? `${L.dir8(c.windFrom)} ${Math.round(c.windMph)} mph` : "", c.tempF != null ? `${Math.round(c.tempF)}°F` : "", c.sky || "", c.pressure ? `${Math.round(c.pressure)} hPa` : "", c.wsiLine != null ? `freeze line ${c.wsiLine.toFixed(1)}°N` : ""].filter(Boolean).join(" · ");
    return `<article class="hunt" data-id="${esc(h.id)}"><header><b>${esc(fDate.format(new Date(h.at)))}</b> <span>${esc(h.blind)}</span></header>
      <div class="nums"><span><b>${h.taken}</b> taken</span>${h.seenScore ? `<span><b>${h.seenScore}</b>/5 seen · ${SEEN_WORDS[h.seenScore]}</span>` : h.seen != null ? `<span><b>${h.seen}</b> seen</span>` : ""}</div>
      ${sp ? `<p>${esc(sp)}</p>` : ""}${h.notes ? `<p class="fine">${esc(h.notes)}</p>` : ""}<p class="cond">${esc(cond)}</p>
      <button type="button" class="ghost small" data-del="${esc(h.id)}">Delete</button></article>`;
  }).join("");
}
function csv() {
  const q = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  const rows = [["Date", "Time", "Blind", "Ducks seen (1-5)", "Taken", "Species", "Wind from", "Wind mph", "Gusts", "Temp F", "Pressure hPa", "Sky", "WSI 8 line lat", "Notes"]];
  S.log.forEach(h => { const c = h.cond || {}, d = new Date(h.at); rows.push([ymd(d), tm(d), h.blind, h.seenScore || (h.seen != null ? h.seen + " birds" : ""), h.taken, Object.entries(h.species || {}).map(([k, v]) => `${v} ${k}`).join("; "), c.windFrom != null ? L.dir16(c.windFrom) : "", c.windMph != null ? Math.round(c.windMph) : "", c.gust != null ? Math.round(c.gust) : "", c.tempF != null ? Math.round(c.tempF) : "", c.pressure != null ? Math.round(c.pressure) : "", c.sky || "", c.wsiLine != null ? c.wsiLine.toFixed(1) : "", h.notes || ""]); });
  return rows.map(r => r.map(q).join(",")).join("\n");
}

// ---------- setup ----------
let setupMap, setupMarkers = [], setupRest, editing = null;
function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function renderSetup() {
  if (setupMap) {
    setupMarkers.forEach(m => m.remove()); setupMarkers = [];
    S.blinds.forEach(b => {
      const m = L_.marker([b.lat, b.lon], { icon: pinIcon(b, editing && editing.id === b.id ? "edit" : "plain"), draggable: true, title: b.name }).addTo(setupMap);
      m.on("click", () => openEditor(b));
      m.on("dragend", () => { const p = m.getLatLng(); b.lat = p.lat; b.lon = p.lng; if (editing && editing.id === b.id) { editing.lat = p.lat; editing.lon = p.lng; } save(); toast("Moved"); });
      setupMarkers.push(m);
    });
    if (editing && !S.blinds.some(b => b.id === editing.id)) {
      setupMarkers.push(L_.marker([editing.lat, editing.lon], { icon: pinIcon(editing, "edit") }).addTo(setupMap));
    }
    setupRest.setLatLng([S.restArea.lat, S.restArea.lon]);
  }
  $("#setupList").innerHTML = S.blinds.length ? S.blinds.map(b => `<li class="plain" data-edit="${esc(b.id)}"><span class="dot"></span><div><b>${esc(b.name)}</b><small>Faces ${esc(L.dir16(b.facing))} (${Math.round(b.facing)}°)${b.facing2 != null ? ` or ${esc(L.dir16(b.facing2))}` : ""}${b.bestWinds && b.bestWinds.length ? ` · best winds ${esc(b.bestWinds.join(", "))}` : " · best winds not set yet"}${b.flightPath ? " · under the flight line" : ""}</small></div></li>`).join("") : `<li class="plain"><div><b>No blinds yet</b><small>Tap the map where a blind sits.</small></div></li>`;
  $$("[data-theme-set]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.themeSet === S.theme)));
}
function openEditor(b) {
  editing = JSON.parse(JSON.stringify(b));
  $("#editor").hidden = false;
  $("#bName").value = editing.name || "";
  $("#bFlight").checked = !!editing.flightPath;
  $("#bBoth").checked = editing.facing2 != null;
  $("#bNotes").value = editing.notes || "";
  $("#bDelete").hidden = !S.blinds.some(x => x.id === b.id);
  renderFace();
  renderSetup();
  $("#editor").scrollIntoView({ behavior: "smooth", block: "start" });
}
function renderFace() {
  if ($("#bBoth").checked) editing.facing2 = L.norm(editing.facing + 180);
  const pos = [[0,2],[0,3],[0,4],[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[4,0],[3,0],[2,0],[1,0],[0,0],[0,1]];
  $("#faceGrid").innerHTML = L.DIRS16.map((d, i) => `<button type="button" style="grid-area:${pos[i][0] + 1}/${pos[i][1] + 1}" data-dir="${i * 22.5}" aria-pressed="${L.dir16(editing.facing) === d}">${d}</button>`).join("") +
    `<div class="compass-mid" style="grid-area:2/2/5/5"><svg viewBox="-30 -30 60 60"><circle r="27"/><g transform="rotate(${editing.facing})"><path d="M0,-25 L9,-6 L3,-6 L3,16 L-3,16 L-3,-6 L-9,-6Z"/></g></svg></div>`;
  $("#faceOut").textContent = `${Math.round(editing.facing)}° ${L.dir16(editing.facing)}`;
  $("#bestGrid").innerHTML = L.DIRS8.map(d => `<button type="button" class="chip${(editing.bestWinds || []).includes(d) ? " on" : ""}" data-best="${d}">${d}</button>`).join("");
}
function encodeSetup() {
  const data = { v: 1, rest: S.restArea, blinds: S.blinds.map(({ id, name, lat, lon, facing, facing2, bestWinds, flightPath, notes }) => ({ id, name, lat: +lat.toFixed(6), lon: +lon.toFixed(6), facing, facing2, bestWinds, flightPath, notes })) };
  return btoa(unescape(encodeURIComponent(JSON.stringify(data)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodeSetup(code) {
  code = code.trim().replace(/^.*#setup=/, "");
  const j = JSON.parse(decodeURIComponent(escape(atob(code.replace(/-/g, "+").replace(/_/g, "/")))));
  if (!j || !Array.isArray(j.blinds)) throw new Error("bad");
  const blinds = j.blinds.filter(b => isFinite(b.lat) && isFinite(b.lon)).map(b => ({ id: String(b.id || newId()), name: String(b.name || "Blind").slice(0, 40), lat: +b.lat, lon: +b.lon, facing: L.norm(+b.facing || 0), ...(b.facing2 != null && isFinite(b.facing2) ? { facing2: L.norm(+b.facing2) } : {}), bestWinds: (b.bestWinds || []).filter(d => L.DIRS8.includes(d)), flightPath: !!b.flightPath, notes: String(b.notes || "").slice(0, 500) }));
  const rest = j.rest && isFinite(j.rest.lat) ? { lat: +j.rest.lat, lon: +j.rest.lon } : S.restArea;
  return { blinds, rest };
}
function offerImport(code) {
  let d;
  try { d = decodeSetup(code); } catch (e) { toast("That setup code did not read correctly."); return; }
  const bar = $("#importBar");
  bar.hidden = false;
  bar.innerHTML = `<p>Load ${d.blinds.length} blind${d.blinds.length === 1 ? "" : "s"} from this link? This replaces the blinds on this phone. The hunt log stays.</p><div class="row"><button class="primary" id="impYes">Load blinds</button><button class="ghost" id="impNo">Not now</button></div>`;
  $("#impYes").onclick = () => { S.blinds = d.blinds; S.restArea = d.rest; save(); bar.hidden = true; toast("Blinds loaded"); renderAll(); fitBlinds(); };
  $("#impNo").onclick = () => { bar.hidden = true; };
}
function fitBlinds() {
  const pts = S.blinds.map(b => [b.lat, b.lon]);
  [map, setupMap].forEach(m => { if (!m) return; if (pts.length > 1) m.fitBounds(pts, { padding: [40, 40], maxZoom: 17 }); else if (pts.length) m.setView(pts[0], 16); });
}

// ---------- routing ----------
const VIEWS = ["hunt", "outlook", "freeze", "log", "setup"];
function route() {
  let h = location.hash.slice(1);
  if (h.startsWith("setup=")) { offerImport(h); history.replaceState(null, "", location.pathname + location.search + "#hunt"); h = "hunt"; }
  if (!VIEWS.includes(h)) h = "hunt";
  VIEWS.forEach(v => { $("#v-" + v).hidden = v !== h; });
  $$("[data-tab]").forEach(a => a.setAttribute("aria-current", a.dataset.tab === h ? "page" : "false"));
  if (h === "hunt" && !map) {
    map = baseMap("map");
    restMarker = L_.marker([S.restArea.lat, S.restArea.lon], { icon: restIcon(), interactive: false }).addTo(map);
    fitMain();
  }
  if (h === "freeze" && !wsiMap) {
    wsiMap = L_.map("wsiMap", { zoomControl: true }).setView([41.5, -92.5], 5);
    L_.tileLayer(ESRI, { maxZoom: 10, attribution: ESRI_ATTR }).addTo(wsiMap);
    L_.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 10 }).addTo(wsiMap);
  }
  if (h === "setup" && !setupMap) {
    setupMap = baseMap("setupMap");
    setupRest = L_.marker([S.restArea.lat, S.restArea.lon], { icon: restIcon(), draggable: true, title: "Rest area" }).addTo(setupMap);
    setupRest.on("dragend", () => { const p = setupRest.getLatLng(); S.restArea = { lat: p.lat, lon: p.lng }; save(); toast("Rest area moved"); });
    setupMap.on("click", e => openEditor({ id: newId(), name: `Blind ${S.blinds.length + 1}`, lat: e.latlng.lat, lon: e.latlng.lng, facing: 90, bestWinds: [], flightPath: false, notes: "" }));
    if (S.blinds.length) fitBlinds();
  }
  [map, wsiMap, setupMap].forEach(m => m && setTimeout(() => m.invalidateSize(), 50));
  renderAll();
  window.scrollTo(0, 0);
}
function fitMain() { if (S.blinds.length > 1) map.fitBounds(S.blinds.map(b => [b.lat, b.lon]), { padding: [50, 50], maxZoom: 17 }); else if (S.blinds.length) map.setView([S.blinds[0].lat, S.blinds[0].lon], 16); }

function renderAll() {
  renderUpdated();
  const h = location.hash.slice(1) || "hunt";
  if (h === "freeze") renderFreeze();
  else if (h === "log") renderLog();
  else if (h === "setup") renderSetup();
  else if (h !== "outlook") renderHunt();
  if (window.DuckV2) window.DuckV2.render(VIEWS.includes(h) ? h : "hunt");
}

// ---------- events ----------
function applyTheme() { if (S.theme === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.dataset.theme = S.theme; }
applyTheme();
addEventListener("hashchange", route);
$("#refresh").addEventListener("click", () => refresh(true));
$$("[data-when]").forEach(b => b.addEventListener("click", () => { S.when = S.when === b.dataset.when ? "auto" : b.dataset.when; save(); renderHunt(); }));
$("#blindList").addEventListener("click", e => {
  const li = e.target.closest("li[data-id]"); if (!li || !map) return;
  const i = S.blinds.findIndex(b => b.id === li.dataset.id);
  const m = markers.find(mk => mk.options.title === (S.blinds[i] || {}).name);
  if (m) { map.setView(m.getLatLng(), Math.max(map.getZoom(), 16)); m.openPopup(); $("#map").scrollIntoView({ behavior: "smooth", block: "center" }); }
});
$("#wsiDay").addEventListener("input", renderFreeze);

// Log form
$("#logForm").addEventListener("click", e => {
  const st = e.target.closest("[data-step]");
  if (st) { const [k, n] = st.dataset.step.split(":"); draft[k] = Math.max(0, draft[k] + +n); saveDraft(); renderLogForm(); }
});
let holdT, held = false;
$("#species").addEventListener("pointerdown", e => { const b = e.target.closest("[data-sp]"); if (!b) return; held = false; holdT = setTimeout(() => { held = true; const s = b.dataset.sp; if (draft.species[s]) { draft.species[s]--; if (!draft.species[s]) delete draft.species[s]; saveDraft(); renderLogForm(); } }, 550); });
["pointerup", "pointerleave", "pointercancel"].forEach(t => $("#species").addEventListener(t, () => clearTimeout(holdT)));
$("#species").addEventListener("contextmenu", e => e.preventDefault());
$("#species").addEventListener("click", e => { const b = e.target.closest("[data-sp]"); if (!b || held) return; const s = b.dataset.sp; draft.species[s] = (draft.species[s] || 0) + 1; const sum = Object.values(draft.species).reduce((a, x) => a + x, 0); if (sum > draft.taken) draft.taken = sum; saveDraft(); renderLogForm(); });
$("#seenScore").addEventListener("click", e => { const b = e.target.closest("[data-score]"); if (!b) return; const v = +b.dataset.score; draft.seenScore = draft.seenScore === v ? 0 : v; saveDraft(); renderLogForm(); });
$("#logBlind").addEventListener("change", e => { draft.blindId = e.target.value; saveDraft(); });
$("#logNotes").addEventListener("input", e => { draft.notes = e.target.value; saveDraft(); });
$("#logForm").addEventListener("submit", e => {
  e.preventDefault();
  if (!draft.seenScore) { toast("Pick how many ducks you saw, 1 to 5"); $("#seenScore").scrollIntoView({ block: "center" }); return; }
  const b = S.blinds.find(x => x.id === draft.blindId);
  S.log.push({ id: newId(), at: new Date().toISOString(), blindId: draft.blindId, blind: b ? b.name : "Somewhere else", seenScore: draft.seenScore || null, taken: draft.taken, species: draft.species, notes: draft.notes, cond: snapshotConditions() });
  draft = { seenScore: 0, taken: 0, species: {}, blindId: draft.blindId, notes: "" };
  S.draft = draft; save(); toast("Hunt saved"); renderLog();
});
$("#logList").addEventListener("click", e => {
  const d = e.target.closest("[data-del]"); if (!d) return;
  if (d.dataset.armed) { S.log = S.log.filter(h => h.id !== d.dataset.del); save(); renderLog(); toast("Hunt deleted"); }
  else { d.dataset.armed = "1"; d.textContent = "Tap again to delete"; d.classList.add("danger"); setTimeout(() => { if (d.isConnected) { delete d.dataset.armed; d.textContent = "Delete"; d.classList.remove("danger"); } }, 4000); }
});
$("#copyLog").addEventListener("click", () => S.log.length ? copy(csv()) : toast("No hunts to copy yet"));

// Setup
$("#setupList").addEventListener("click", e => { const li = e.target.closest("[data-edit]"); if (!li) return; const b = S.blinds.find(x => x.id === li.dataset.edit); if (b) { openEditor(b); setupMap && setupMap.setView([b.lat, b.lon], Math.max(setupMap.getZoom(), 16)); } });
$("#faceGrid").addEventListener("click", e => { const b = e.target.closest("[data-dir]"); if (!b) return; editing.facing = +b.dataset.dir; renderFace(); renderSetup(); });
$$("[data-face]").forEach(b => b.addEventListener("click", () => { editing.facing = L.norm(editing.facing + +b.dataset.face); renderFace(); renderSetup(); }));
$("#bestGrid").addEventListener("click", e => { const b = e.target.closest("[data-best]"); if (!b) return; const d = b.dataset.best, a = editing.bestWinds || (editing.bestWinds = []); const i = a.indexOf(d); i < 0 ? a.push(d) : a.splice(i, 1); a.sort((x, y) => L.DIRS8.indexOf(x) - L.DIRS8.indexOf(y)); renderFace(); });
$("#bSave").addEventListener("click", () => {
  editing.name = $("#bName").value.trim() || "Blind";
  editing.flightPath = $("#bFlight").checked;
  if ($("#bBoth").checked) editing.facing2 = L.norm(editing.facing + 180); else delete editing.facing2;
  editing.notes = $("#bNotes").value.trim();
  const i = S.blinds.findIndex(b => b.id === editing.id);
  if (i < 0) S.blinds.push(editing); else S.blinds[i] = editing;
  save(); editing = null; $("#editor").hidden = true; renderSetup(); if (map) fitMain(); toast("Blind saved");
});
$("#bDelete").addEventListener("click", e => {
  const d = e.currentTarget;
  if (!d.dataset.armed) { d.dataset.armed = "1"; d.textContent = "Tap again to delete"; setTimeout(() => { delete d.dataset.armed; d.textContent = "Delete"; }, 4000); return; }
  delete d.dataset.armed; d.textContent = "Delete";
  S.blinds = S.blinds.filter(b => b.id !== editing.id); save(); editing = null; $("#editor").hidden = true; renderSetup(); toast("Blind deleted");
});
$("#bBoth").addEventListener("change", () => { if (!$("#bBoth").checked) delete editing.facing2; renderFace(); renderSetup(); });
$("#bClose").addEventListener("click", () => { editing = null; $("#editor").hidden = true; renderSetup(); });
$("#copySetup").addEventListener("click", () => S.blinds.length ? copy(location.origin + location.pathname + "#setup=" + encodeSetup()) : toast("Add a blind first"));
$("#copyCode").addEventListener("click", () => S.blinds.length ? copy(encodeSetup()) : toast("Add a blind first"));
$("#loadCode").addEventListener("click", () => { const v = $("#pasteCode").value; if (v.trim()) offerImport(v); });
$$("[data-theme-set]").forEach(b => b.addEventListener("click", () => { S.theme = b.dataset.themeSet; save(); applyTheme(); renderSetup(); }));

// Keep it current.
setInterval(renderClock, 1000);
setInterval(() => { if (!document.hidden) refresh(); }, 15 * 60e3);
document.addEventListener("visibilitychange", () => { if (!document.hidden && (!S.cache.wxAt || Date.now() - S.cache.wxAt > 10 * 60e3)) refresh(); });

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

// What the Version 2 screens (v2.js) read from here.
window.DuckApp = {
  get S() { return S; }, get wx() { return wx; }, get wsi() { return wsi; }, alertsNWS: () => alertsNWS, offline: () => offline,
  save, toast, copy, esc, getJSON, buildWsi, wsiLines, todayIndex, where, ymd, tm, dayWord, whenWord, fDay, fDate
};

route();
refresh();
}
