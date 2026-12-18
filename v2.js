// Version 2 screens: migration outlook, patterns in the hunt log, morning briefing, optional AI helper.
// Facts come from Open-Meteo, the National Weather Service, AGFC surveys and the hunt log.
// The AI helper (if set up) only rewrites or explains those facts; it never adds numbers.
{
const A = window.DuckApp, C = window.DUCK_CONFIG, L = window.DuckLogic, I = window.DuckInsights, AG = window.AGFC_SURVEYS;
const $ = s => document.querySelector(s);
const esc = A.esc;
const TZ = C.place.tz;
const HIST_V = 1; // bump to throw away cached history after a logic change
const fmtN = n => Math.round(n).toLocaleString("en-US");
const fMd = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
const mdOf = ymd => { const [y, m, d] = ymd.split("-").map(Number); return fMd.format(Date.UTC(y, m - 1, d)); };

// ---------- shared facts ----------
function freezeFacts() {
  const wsi = A.wsi;
  if (!wsi) return null;
  const lines = A.wsiLines(wsi), ti = A.todayIndex(wsi);
  const last = lines[lines.length - 1];
  return { lineNow: lines[ti] ? lines[ti].corridor : null, lineEnd: last.corridor, endDay: A.fDay.format(new Date(last.t * 1000)) };
}
function frontFlag() {
  const wx = A.wx; if (!wx) return null;
  const f = L.weatherFlags(wx.hourly, new Date(), d => A.whenWord(d)).find(x => x.title === "Cold front coming");
  return f ? f.text.split(". ")[0] + "." : null;
}
function outlook() {
  const ff = freezeFacts();
  if (!ff) return null;
  return I.migrationScore(Object.assign({ ymd: A.ymd(new Date()), front: frontFlag(), averages: AG.averages, where: A.where }, ff));
}

// ---------- outlook view ----------
function renderOutlook() {
  const box = $("#outlookScore");
  const o = outlook();
  if (!o) { box.innerHTML = `<p class="lead">${A.offline() ? "No signal, and no saved freeze line yet." : "Loading the freeze line…"}</p>`; }
  else {
    box.className = `card outlook-card lvl-${o.score <= 3 ? "low" : o.score <= 6 ? "mid" : "high"}`;
    box.innerHTML = `<div class="ol-head"><div class="ol-num"><b>${o.score}</b><span>/10</span></div><div><div class="ol-word">${esc(o.word)} migration pressure</div><div class="fine">Outlook for birds moving toward the Delta this week. Not a count, and not a promise.</div></div></div>
      <div class="ol-bar" aria-hidden="true"><i style="width:${o.score * 10}%"></i></div>
      <ul class="ol-parts">${o.parts.map(p => `<li><span class="ol-pts">${p.pts.toFixed(1)}<small> of ${p.max}</small></span><span>${esc(p.text)}</span></li>`).join("")}</ul>
      <p class="fine">The score adds up these four parts and rounds. Freeze line and forecast: Open-Meteo, the weather severity index of Schummer et al. 2010. Front: Open-Meteo hourly forecast. Season timing: AGFC Delta survey averages.</p>
      <div id="olAi"></div>`;
    renderAiButton($("#olAi"), "Explain this score in plain words", () => ({ kind: "outlook", facts: outlookFacts(o) }));
  }
  renderSurveys();
  renderHistory();
}
function outlookFacts(o) {
  const s = I.latestSurvey(AG, A.ymd(new Date()));
  return [`Migration pressure score ${o.score} out of 10 (${o.word}).`, ...o.parts.map(p => `${p.pts.toFixed(1)} of ${p.max} points: ${p.text}`), s ? I.surveyLine(s) : "", histLineForAi()].filter(Boolean).join("\n");
}

function renderSurveys() {
  const today = A.ymd(new Date());
  const s = I.latestSurvey(AG, today);
  const seasons = [...new Set(AG.surveys.map(x => x.season))].reverse();
  const cell = (season, kind) => {
    const x = AG.surveys.find(y => y.season === season && y.kind === kind);
    if (!x) return `<td class="na">–</td>`;
    if (x.mallards == null) return `<td class="na"><a href="${esc(x.src)}" target="_blank" rel="noopener" title="${esc(x.note || "")}">see report</a></td>`;
    const pct = AG.averages[kind] ? Math.round(x.mallards / AG.averages[kind].mallards * 100) : null;
    return `<td><a href="${esc(x.src)}" target="_blank" rel="noopener">${x.approx ? "~" : ""}${fmtN(x.mallards / 1000)}k</a>${pct != null ? `<small class="${pct >= 100 ? "up" : "down"}">${pct}%</small>` : ""}</td>`;
  };
  const cur = currentSeason(today);
  const hasCur = AG.surveys.some(x => x.season === cur);
  $("#surveyBox").innerHTML = `${s ? `<p>${esc(I.surveyLine(s))} <a href="${esc(s.src)}" target="_blank" rel="noopener">Source</a></p>` : ""}
    ${hasCur ? "" : `<p class="fine">No ${esc(cur)} survey posted yet. AGFC usually flies the December survey in the first half of December and posts results a week or two later on its <a href="${esc(AG.page)}" target="_blank" rel="noopener">surveys page</a>.</p>`}
    <div class="scroll"><table class="survey-tbl"><tr><th>Season</th><th>December</th><th>Early Jan</th><th>Late Jan</th></tr>
    ${seasons.map(se => `<tr><td>${esc(se)}</td>${cell(se, "dec")}${cell(se, "mws")}${cell(se, "jan")}</tr>`).join("")}
    <tr class="avg"><td>Average</td>${["dec", "mws", "jan"].map(k => `<td>${fmtN(AG.averages[k].mallards / 1000)}k<small>${esc(AG.averages[k].years)}</small></td>`).join("")}</tr></table></div>
    <p class="fine">Mallards estimated in the Arkansas Delta by AGFC aerial transect surveys, with the share of the long-term average for that survey. Tap a number for the AGFC report. ~ means AGFC gave only a rounded figure; "see report" means the report gave no clear mallard number. Last checked ${esc(AG.updated)}.</p>`;
}
function currentSeason(ymd) { const [y, m] = ymd.split("-").map(Number); const s = m >= 7 ? y : y - 1; return `${s}–${String(s + 1).slice(2)}`; }

// ---------- history: freeze line in past seasons vs AGFC counts ----------
// Built on the phone from the Open-Meteo historical weather API (ERA5), once, then kept.
let histBusy = false;
function seasonsWithSurveys() { return [...new Set(AG.surveys.map(x => +x.season.slice(0, 4)))].sort(); }
async function loadHistory() {
  if (histBusy) return; histBusy = true;
  const S = A.S, out = (S.cache.hist && S.cache.hist.v === HIST_V) ? S.cache.hist : { v: HIST_V, seasons: {} };
  const years = seasonsWithSurveys().filter(y => !out.seasons[y]);
  const lats = [], lons = [];
  for (const a of C.wsi.lats) for (const o of [-95, -92.5, -90]) { lats.push(a); lons.push(o); }
  try {
    for (let k = 0; k < years.length; k++) {
      const y = years[k];
      $("#histStatus").textContent = `Loading past weather: winter ${y}–${String(y + 1).slice(2)} (${k + 1} of ${years.length})…`;
      const p = new URLSearchParams({ latitude: lats.join(","), longitude: lons.join(","), start_date: `${y}-11-01`, end_date: `${y + 1}-02-05`, daily: "temperature_2m_max,temperature_2m_min", hourly: "snow_depth", timezone: TZ, timeformat: "unixtime" });
      const j = await A.getJSON("https://archive-api.open-meteo.com/v1/archive?" + p);
      const lines = A.wsiLines(A.buildWsi(j));
      out.seasons[y] = lines.map(l => [A.ymd(new Date(l.t * 1000)), l.corridor == null ? null : Math.round(l.corridor * 100) / 100]);
      S.cache.hist = out; A.save();
    }
    $("#histStatus").textContent = "";
  } catch (e) {
    $("#histStatus").textContent = `Could not load past weather (${e.message}). Try again with a better signal.`;
  }
  histBusy = false;
  renderHistory();
}
function lineOn(seasonLines, ymd) { const r = seasonLines.find(x => x[0] === ymd); return r ? (r[1] == null ? 48.5 : r[1]) : undefined; }
function lineBefore(seasonLines, ymd, days) {
  const i = seasonLines.findIndex(x => x[0] === ymd); if (i < 0) return undefined;
  const vals = seasonLines.slice(Math.max(0, i - days), i).map(x => x[1] == null ? 48.5 : x[1]);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : undefined;
}
let histSummaryCache = null;
function historyRows() {
  const h = A.S.cache.hist; if (!h || h.v !== HIST_V) return null;
  const rows = [];
  for (const s of AG.surveys) {
    const y = +s.season.slice(0, 4), sl = h.seasons[y]; if (!sl || s.mallards == null) continue;
    const a = AG.averages[s.kind];
    rows.push({ season: s.season, line: lineBefore(sl, s.start, 14), survey: Object.assign({}, s, { pctOfAvg: a ? Math.round(s.mallards / a.mallards * 100) : null }) });
  }
  return rows;
}
function histLineForAi() { return histSummaryCache ? [histSummaryCache.text, histSummaryCache.strength].filter(Boolean).join(" ") : ""; }
function renderHistory() {
  const box = $("#histBox");
  const h = A.S.cache.hist;
  const have = h && h.v === HIST_V ? Object.keys(h.seasons).length : 0, want = seasonsWithSurveys().length;
  if (!have) {
    box.innerHTML = `<p>Compare this week with past winters: where the freeze line sat on this date each year since 2015, and what AGFC counted in the Delta after that.</p><button type="button" class="ghost wide" id="histLoad">Load past winters (one time, about 2 MB)</button><p id="histStatus" class="fine"></p>`;
    $("#histLoad").onclick = loadHistory;
    return;
  }
  const today = A.ymd(new Date()), md = today.slice(5);
  const ff = freezeFacts();
  const rows = [];
  for (const y of Object.keys(h.seasons).map(Number).sort((a, b) => b - a)) {
    const d = `${md >= "07" ? y : y + 1}-${md}`;
    const line = lineOn(h.seasons[y], d);
    const next = AG.surveys.filter(s => +s.season.slice(0, 4) === y && s.start >= d && s.mallards != null).sort((a, b) => a.start.localeCompare(b.start))[0];
    rows.push({ y, line, next });
  }
  const sum = I.historySummary(historyRows() || []);
  histSummaryCache = sum;
  box.innerHTML = `${ff && ff.lineNow != null ? `<p>This year on ${esc(mdOf(today))} the line sits at <b>${ff.lineNow.toFixed(1)}°N</b> (${esc(A.where(ff.lineNow))}).</p>` : ""}
    <div class="scroll"><table class="survey-tbl"><tr><th>Winter</th><th>Freeze line on ${esc(mdOf(today))}</th><th>Next AGFC survey</th></tr>
    ${rows.map(r => `<tr><td>${r.y}–${String(r.y + 1).slice(2)}</td><td>${r.line === undefined ? "–" : r.line >= 48.5 ? "north of map" : r.line.toFixed(1) + "°N"}</td><td>${r.next ? `${esc(mdOf(r.next.start))}: ${r.next.approx ? "~" : ""}${fmtN(r.next.mallards / 1000)}k mallards${AG.averages[r.next.kind] ? ` (${Math.round(r.next.mallards / AG.averages[r.next.kind].mallards * 100)}%)` : ""}` : "–"}</td></tr>`).join("")}
    </table></div>
    ${sum.text ? `<p>${esc(sum.text)}</p>` : ""}${sum.strength ? `<p class="fine">${esc(sum.strength)}</p>` : ""}
    <p class="fine">Past freeze lines are rebuilt from Open-Meteo historical weather (ERA5) with the same index as the Freeze line tab, over Missouri, Iowa and Illinois. Percent is the share of AGFC's long-term average for that survey.${have < want ? "" : ""}</p>
    ${have < want ? `<button type="button" class="ghost wide" id="histLoad">Load the remaining winters</button>` : ""}<p id="histStatus" class="fine"></p>`;
  const b = $("#histLoad"); if (b) b.onclick = loadHistory;
}

// ---------- patterns in the log ----------
function renderPatterns() {
  let box = $("#patterns");
  if (!box) {
    box = document.createElement("div"); box.id = "patterns";
    $("#copyLog").after(box);
  }
  const p = I.findPatterns(A.S.log);
  if (!p.hunts) { box.innerHTML = ""; return; }
  const li = g => `<li><span>${esc(g.text)}</span></li>`;
  box.innerHTML = `<h2>Patterns in your log</h2>
    <div class="card patterns-card">
      ${p.best.length ? `<h3>What has worked</h3><ul class="pat good">${p.best.map(li).join("")}</ul>` : ""}
      ${p.worst.length ? `<h3>What has not</h3><ul class="pat bad">${p.worst.map(li).join("")}</ul>` : ""}
      ${!p.best.length && !p.worst.length ? `<p>Nothing stands out yet. Each condition needs at least 2 hunts before it shows up here.</p>` : ""}
      ${p.byBlind.length ? `<h3>By blind</h3><div class="scroll"><table class="survey-tbl"><tr><th>Blind</th><th>Hunts</th><th>Taken a hunt</th><th>Seen (1–5)</th></tr>${p.byBlind.map(g => `<tr><td>${esc(g.label)}</td><td>${g.n}</td><td>${g.taken.toFixed(1)}</td><td>${g.seen == null ? "–" : g.seen.toFixed(1)}</td></tr>`).join("")}</table></div>` : ""}
      <p class="fine">${esc(p.caveat)} Older hunts that saved a count of ducks seen are turned into the 1 to 5 score (5 or fewer = 1, up to 20 = 2, up to 50 = 3, up to 150 = 4, more = 5).</p>
    </div>`;
}

// ---------- morning briefing ----------
function briefFacts() {
  const wx = A.wx, S = A.S;
  if (!wx) return null;
  const now = new Date();
  // Next morning still worth planning for: today's until an hour after sunrise, then tomorrow's.
  const day = wx.days.find(d => d.sunrise.getTime() + 3600e3 > now.getTime());
  if (!day) return null;
  const h = wx.hourly;
  let i = 0; h.time.forEach((t, k) => { if (Math.abs(t - day.sunrise) < Math.abs(h.time[i] - day.sunrise)) i = k; });
  const sun = L.sunPos(day.sunrise, C.place.lat, C.place.lon);
  const cond = { windFrom: h.dir[i], windMph: h.speed[i], sunAz: sun.az, sunAlt: sun.alt, morning: true };
  const ymd = A.ymd(day.sunrise);
  const season = L.seasonStatus(ymd, C.regs.duckSegments);
  const ranked = L.rankBlinds(S.blinds, cond);
  const legalAt = new Date(day.sunrise.getTime() - C.regs.shootStartMinBeforeSunrise * 60e3);
  const alerts = [];
  A.alertsNWS().forEach(a => alerts.push(`${a.event}.`));
  L.weatherFlags(h, now, d => A.whenWord(d)).forEach(f => alerts.push(`${f.title}: ${f.text.split(". ")[0]}.`));
  const o = outlook(), ff = freezeFacts();
  let best = null, runnerUp = null;
  if (ranked.length) {
    const top = ranked[0];
    const sim = I.similarHunts(S.log, top.b.name, cond);
    let logNote = I.similarText(sim, top.b.name, cond);
    const fav = I.logFavorite(S.log, S.blinds.map(b => b.name), cond);
    if (fav && fav.name !== top.b.name && fav.taken > 0) logNote = (logNote ? logNote + " " : "") + `Your log favors ${fav.name} in wind like this: ${fav.taken.toFixed(1)} ducks taken a hunt over ${fav.n} hunts.`;
    best = { name: top.b.name, reason: L.reasonFor(top), logNote };
    if (ranked[1] && ranked[1].s.color !== "red") runnerUp = ranked[1].b.name;
  }
  const dw = A.dayWord(day.sunrise);
  return {
    dayLabel: `${dw === "today" ? "this morning" : dw === "tomorrow" ? "tomorrow morning" : dw + " morning"}, ${A.fDate.format(day.sunrise)}`,
    place: C.place.name,
    seasonOpen: season.open, nextOpen: season.next ? mdOf(season.next) : null,
    legal: A.tm(legalAt), sunrise: A.tm(day.sunrise),
    wind: `${L.dir16(cond.windFrom)} wind ${Math.round(cond.windMph)} mph, gusts ${Math.round(h.gust[i])}`,
    weather: `${Math.round(h.temp[i])}°F, ${L.sky(h.code[i]).toLowerCase()}${h.pop[i] ? `, ${h.pop[i]}% chance of rain` : ""}. High ${Math.round(day.hi)}°F.`,
    best, runnerUp, alerts: [...new Set(alerts)].slice(0, 4),
    outlook: o ? { score: o.score, word: o.word, line: ff && ff.lineNow != null ? `Freeze line over ${A.where(ff.lineNow)}${ff.lineEnd != null && ff.lineNow - ff.lineEnd >= 0.5 ? `, forecast to reach ${A.where(ff.lineEnd)} by ${ff.endDay}` : ""}.` : "Freeze line still north of the map." } : null,
    survey: I.surveyLine(I.latestSurvey(AG, A.ymd(now)))
  };
}
let briefOpen = false, aiText = null;
function renderBrief() {
  let box = $("#brief");
  if (!box) { box = document.createElement("div"); box.id = "brief"; $("#pick").after(box); }
  const f = briefFacts();
  if (!f) { box.innerHTML = ""; return; }
  const text = aiText && aiText.day === f.dayLabel ? aiText.text : I.briefing(f);
  box.className = "card brief";
  box.innerHTML = `<button type="button" class="brief-head ghost" id="briefToggle" aria-expanded="${briefOpen}"><span><b>Morning briefing</b><small>${esc(f.dayLabel)}, ready to share</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${briefOpen ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"}"/></svg></button>
    <div ${briefOpen ? "" : "hidden"}><pre class="brief-text" id="briefText">${esc(text)}</pre>
    <div class="row"><button type="button" class="primary" id="briefShare">Share</button><button type="button" class="ghost" id="briefCopy">Copy</button></div>
    <div id="briefAi"></div>${aiText && aiText.day === f.dayLabel ? `<p class="fine">Reworded by AI from the facts above. <a href="#" id="briefPlain">Show the plain version</a></p>` : ""}</div>`;
  $("#briefToggle").onclick = () => { briefOpen = !briefOpen; renderBrief(); };
  $("#briefCopy").onclick = () => A.copy($("#briefText").textContent);
  $("#briefShare").onclick = async () => {
    const t = $("#briefText").textContent;
    if (navigator.share) { try { await navigator.share({ text: t }); } catch (e) { /* closed the share sheet */ } }
    else A.copy(t);
  };
  const plain = $("#briefPlain"); if (plain) plain.onclick = e => { e.preventDefault(); aiText = null; renderBrief(); };
  if (briefOpen) renderAiButton($("#briefAi"), "Reword it with AI", () => ({ kind: "briefing", facts: I.briefing(f) }), t => { aiText = { day: f.dayLabel, text: t }; renderBrief(); });
}

// ---------- optional AI helper ----------
// Calls Sam's small helper server (worker/ in the repo), which holds the API key. Nothing runs until it is set up.
const aiUrl = () => (A.S.ai && A.S.ai.url) || (C.ai && C.ai.url) || "";
function renderAiButton(el, label, getBody, onText) {
  if (!el) return;
  if (!aiUrl()) { el.innerHTML = ""; return; }
  el.innerHTML = `<button type="button" class="ghost wide">${esc(label)}</button><div class="ai-out"></div>`;
  const btn = el.querySelector("button"), out = el.querySelector(".ai-out");
  btn.onclick = async () => {
    btn.disabled = true; btn.textContent = "Asking…";
    try {
      const r = await fetch(aiUrl().replace(/\/$/, "") + "/v1/write", { method: "POST", headers: { "Content-Type": "application/json", "X-App-Code": (A.S.ai && A.S.ai.code) || "" }, body: JSON.stringify(getBody()) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.text) throw new Error(j.error || `error ${r.status}`);
      if (onText) onText(j.text);
      else { out.innerHTML = `<p class="ai-text"></p><p class="fine">Written by AI from the facts above; check anything that matters against them.</p>`; out.querySelector(".ai-text").textContent = j.text; btn.remove(); }
    } catch (e) { btn.disabled = false; btn.textContent = label; A.toast(`The AI helper did not answer (${e.message}).`); }
  };
}
function renderAiSetup() {
  let box = $("#aiSetup");
  if (!box) {
    box = document.createElement("div"); box.id = "aiSetup";
    $("#v-setup").append(box);
  }
  const ai = A.S.ai || {};
  box.innerHTML = `<h2>AI helper <small>(optional)</small></h2>
    <p class="fine">Lets the app reword the morning briefing and explain the migration score. It needs a small helper server that keeps the API key off this phone. Leave blank to skip.</p>
    <label for="aiUrl">Helper address</label><input id="aiUrl" type="text" inputmode="url" placeholder="https://duck-helper.example.workers.dev" value="${esc(ai.url || "")}">
    <label for="aiCode">Access code</label><input id="aiCode" type="text" autocomplete="off" value="${esc(ai.code || "")}">
    <button type="button" class="ghost wide" id="aiSave">Save AI helper</button>`;
  $("#aiSave").onclick = () => { A.S.ai = { url: $("#aiUrl").value.trim(), code: $("#aiCode").value.trim() }; A.save(); A.toast("Saved"); };
}

// ---------- hooks from app.js ----------
function render(view) {
  try {
    if (view === "outlook") renderOutlook();
    else if (view === "log") renderPatterns();
    else if (view === "setup") renderAiSetup();
    else if (view === "hunt") renderBrief();
  } catch (e) { console.error(e); }
}
window.DuckV2 = { render, outlook };
render(location.hash.slice(1) || "hunt");
}
