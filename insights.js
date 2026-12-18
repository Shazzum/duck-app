// Version 2 logic: hunt-log patterns, migration outlook score, morning briefing text.
// Pure functions: no DOM, no network. Tested with node (test/insights.test.js).
(function (root) {
  const L = typeof module !== "undefined" ? require("./logic.js") : root.DuckLogic;

  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const r1 = x => Math.round(x * 10) / 10;
  const windName = d => { const w = L.WORDS[L.dir8(d)]; return `${/^[aeiou]/.test(w) ? "an" : "a"} ${w} wind`; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ---------- hunt log ----------
  // Ducks-seen score 1 to 5. Older hunts saved a raw count; convert it so they still count.
  function seenScore(h) {
    if (h.seenScore) return h.seenScore;
    if (h.seen == null) return null;
    const n = h.seen;
    return n <= 5 ? 1 : n <= 20 ? 2 : n <= 50 ? 3 : n <= 150 ? 4 : 5;
  }
  const speedBand = mph => mph == null ? null : mph < 5 ? "calm (under 5 mph)" : mph < 12 ? "light wind (5–11 mph)" : mph < 20 ? "moderate wind (12–19 mph)" : "strong wind (20+ mph)";
  const tempBand = f => f == null ? null : f < 32 ? "below freezing" : f < 45 ? "cold (32–44°F)" : f < 60 ? "cool (45–59°F)" : "warm (60°F+)";
  function skyBand(s) {
    if (!s) return null;
    if (/rain|drizzle|shower|thunder|snow/i.test(s)) return "rain or snow";
    if (/fog/i.test(s)) return "fog";
    if (/overcast|partly/i.test(s)) return "cloudy";
    return "clear";
  }
  const lineBand = lat => lat == null ? null : lat < 40 ? "freeze line in Missouri or farther south" : lat < 42.5 ? "freeze line in Iowa or northern Missouri" : "freeze line far north";

  // Each factor turns a hunt into a group label (or null to skip it).
  const FACTORS = [
    { key: "blind", name: "Blind", get: h => h.blind || null },
    { key: "wind", name: "Wind direction", get: h => h.cond && h.cond.windFrom != null && h.cond.windMph >= 5 ? `${L.dir8(h.cond.windFrom)} wind` : null },
    { key: "speed", name: "Wind speed", get: h => speedBand(h.cond && h.cond.windMph) },
    { key: "temp", name: "Temperature", get: h => tempBand(h.cond && h.cond.tempF) },
    { key: "sky", name: "Sky", get: h => skyBand(h.cond && h.cond.sky) },
    { key: "line", name: "Freeze line", get: h => lineBand(h.cond && h.cond.wsiLine) },
    { key: "blindwind", name: "Blind and wind", get: h => h.blind && h.cond && h.cond.windFrom != null && h.cond.windMph >= 5 ? `${h.blind} with ${windName(h.cond.windFrom)}` : null }
  ];

  // Find what stands out in the log. Facts only: averages, counts and how far each sits from the overall average.
  function findPatterns(log, opts) {
    opts = Object.assign({ minHunts: 2 }, opts);
    const hunts = log.filter(h => h && h.taken != null);
    const overallTaken = avg(hunts.map(h => h.taken || 0));
    const seenAll = hunts.map(seenScore).filter(x => x != null);
    const overallSeen = avg(seenAll);
    const groups = [];
    for (const f of FACTORS) {
      const by = {};
      for (const h of hunts) { const k = f.get(h); if (k) (by[k] = by[k] || []).push(h); }
      for (const [label, hs] of Object.entries(by)) {
        if (hs.length < opts.minHunts) continue;
        const taken = avg(hs.map(h => h.taken || 0));
        const seen = avg(hs.map(seenScore).filter(x => x != null));
        // Weight by sample size so one lucky hunt does not top the list.
        const lift = (taken - overallTaken) * Math.sqrt(hs.length);
        groups.push({ factor: f.key, factorName: f.name, label, n: hs.length, taken, seen, lift, ids: hs.map(h => hunts.indexOf(h)).sort((a, b) => a - b) });
      }
    }
    const describe = g => {
      let t = `${cap(g.label)}: ${r1(g.taken)} ducks taken a hunt over ${plural(g.n, "hunt")}`;
      if (g.seen != null) t += `, ducks seen ${r1(g.seen)} out of 5`;
      return t + ` (your average is ${r1(overallTaken)}).`;
    };
    // Most specific first on ties, and drop a group that holds exactly the same hunts as one already listed.
    const spec = g => g.factor === "blindwind" ? 0 : g.factor === "blind" ? 1 : 2;
    const ranked = groups.slice().sort((a, b) => (b.lift - a.lift) || (spec(a) - spec(b)));
    const seenSets = new Set();
    const uniq = list => list.filter(g => { const k = g.ids.join(","); if (seenSets.has(k)) return false; seenSets.add(k); return true; });
    const best = uniq(ranked.filter(g => g.taken > overallTaken + 0.25)).slice(0, 5).map(g => Object.assign(g, { text: describe(g) }));
    const worst = uniq(ranked.slice().sort((a, b) => (a.lift - b.lift) || (spec(a) - spec(b))).filter(g => g.taken < overallTaken - 0.25)).slice(0, 3).map(g => Object.assign(g, { text: describe(g) }));
    const byBlind = groups.filter(g => g.factor === "blind").sort((a, b) => b.taken - a.taken);
    return {
      hunts: hunts.length,
      overallTaken, overallSeen,
      best, worst, byBlind, groups,
      enough: hunts.length >= 6,
      caveat: hunts.length < 6
        ? `Only ${plural(hunts.length, "hunt")} logged so far. Patterns start to mean something after about 10 hunts; until then treat these as hints.`
        : `Based on ${plural(hunts.length, "hunt")}. A pattern from 2 or 3 hunts is a hint, not proof.`
    };
  }

  // Past hunts at this blind in conditions like these (wind within 45° and similar speed).
  function similarHunts(log, blindName, cond) {
    if (!cond) return [];
    return log.filter(h => h.blind === blindName && h.cond && h.cond.windFrom != null &&
      (cond.windMph < 5 ? h.cond.windMph < 5 : L.angDiff(h.cond.windFrom, cond.windFrom) <= 45 && Math.abs(h.cond.windMph - cond.windMph) <= 8));
  }
  function similarText(hs, blindName, cond) {
    if (!hs.length) return "";
    const t = avg(hs.map(h => h.taken || 0)), s = avg(hs.map(seenScore).filter(x => x != null));
    const wind = cond.windMph < 5 ? "light wind" : windName(cond.windFrom);
    return `Your log: ${plural(hs.length, "past hunt")} at ${blindName} in ${wind} averaged ${r1(t)} ducks taken${s != null ? `, seen ${r1(s)} out of 5` : ""}.`;
  }

  // ---------- migration outlook ----------
  // Long-term Delta mallard averages by survey, placed on the calendar (day of season counted from Nov 1).
  function seasonDay(ymd) {
    const [y, m, d] = ymd.split("-").map(Number);
    const startY = m >= 7 ? y : y - 1;
    return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(startY, 10, 1)) / 864e5);
  }
  // Expected Delta mallards on this date from AGFC long-term averages, as a share of the midwinter peak.
  function calendarShare(ymd, averages) {
    const peak = averages.mws.mallards;
    const pts = [[0, 0.25], [17, 0.4], [seasonDay("2026-12-10"), averages.dec.mallards / peak], [seasonDay("2027-01-06"), 1], [seasonDay("2027-01-21"), averages.jan.mallards / peak], [seasonDay("2027-02-15"), 0.5]];
    const x = seasonDay(ymd);
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
    return pts[pts.length - 1][1];
  }

  // Migration pressure 1 to 10. in: {ymd, lineNow, lineEnd, endDay, front, averages}
  // Every part is shown with its points so the reasoning is visible.
  function migrationScore(inp) {
    const parts = [];
    const where = inp.where || (x => x.toFixed(1) + "°N");
    // 1. Where the WSI 8 freeze line sits now (0 to 3.5).
    let p1 = 0, t1;
    if (inp.lineNow == null) t1 = "The freeze line is still north of the map (Canada), so little is pushing birds south yet.";
    else { p1 = clamp((46 - inp.lineNow) / 9 * 3.5, 0, 3.5); t1 = `The WSI 8 freeze line sits over ${where(inp.lineNow)} (${inp.lineNow.toFixed(1)}°N).`; }
    parts.push({ key: "line", pts: p1, max: 3.5, text: t1 });
    // 2. Where the forecast takes it this week (0 to 2).
    let p2 = 0, t2;
    if (inp.lineEnd == null) t2 = "The 7-day forecast keeps it north of the map.";
    else {
      const from = inp.lineNow == null ? 48.5 : inp.lineNow, d = from - inp.lineEnd;
      p2 = clamp(d / 3 * 2, 0, 2);
      t2 = d >= 0.5 ? `The forecast pushes it ${d.toFixed(1)}° south to ${where(inp.lineEnd)} by ${inp.endDay || "the end of the week"}.`
        : d <= -0.5 ? `The forecast pulls it back north to ${where(inp.lineEnd)}.` : "The forecast keeps it about where it is this week.";
    }
    parts.push({ key: "push", pts: p2, max: 2, text: t2 });
    // 3. A cold front in the next three days (0 or 1.5).
    const p3 = inp.front ? 1.5 : 0;
    parts.push({ key: "front", pts: p3, max: 1.5, text: inp.front ? `A cold front is forecast: ${inp.front}` : "No strong cold front in the next three days." });
    // 4. Time of season from AGFC long-term Delta averages (0 to 3).
    const share = calendarShare(inp.ymd, inp.averages);
    const p4 = clamp(share * 3, 0, 3);
    parts.push({ key: "calendar", pts: p4, max: 3, text: `On average since 2009, Delta mallard numbers at this point in the season run about ${Math.round(share * 100)}% of their early-January peak (AGFC survey averages).` });
    const raw = parts.reduce((a, p) => a + p.pts, 0);
    const score = clamp(Math.round(raw), 1, 10);
    const word = score <= 3 ? "Low" : score <= 6 ? "Moderate" : score <= 8 ? "High" : "Very high";
    return { score, word, raw: r1(raw), parts };
  }

  // Latest survey on or before a date, and how it compares to the long-term average for that survey type.
  function latestSurvey(data, ymd) {
    const s = data.surveys.filter(x => x.end <= ymd && x.mallards != null).sort((a, b) => a.end.localeCompare(b.end)).pop();
    if (!s) return null;
    const a = data.averages[s.kind];
    return Object.assign({}, s, { pctOfAvg: a ? Math.round(s.mallards / a.mallards * 100) : null, avg: a || null });
  }
  const KIND = { nov: "November", dec: "December", mws: "midwinter (early January)", jan: "late-January" };

  // ---------- history: freeze line vs AGFC counts ----------
  // rows: [{season, lineOnDate, survey}] built in the app from Open-Meteo history.
  // Pearson correlation between the freeze line latitude and the share of average mallards counted.
  function correlate(xs, ys) {
    const n = xs.length; if (n < 4) return null;
    const mx = avg(xs), my = avg(ys);
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
    return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
  }
  function historySummary(rows) {
    const ok = rows.filter(r => r.line != null && r.survey && !r.survey.approx && r.survey.pctOfAvg != null);
    const r = correlate(ok.map(x => x.line), ok.map(x => x.survey.pctOfAvg));
    const south = ok.filter(x => x.line < 41), north = ok.filter(x => x.line >= 41);
    let text = "";
    if (south.length >= 2 && north.length >= 2) {
      text = `In the ${plural(south.length, "survey")} where the freeze line had reached 41°N (northern Missouri) or farther south in the two weeks before, the Delta averaged ${Math.round(avg(south.map(x => x.survey.pctOfAvg)))}% of normal mallards. With the line farther north (${plural(north.length, "survey")}), it averaged ${Math.round(avg(north.map(x => x.survey.pctOfAvg)))}%.`;
    }
    let strength = "";
    if (r != null) {
      const a = Math.abs(r);
      strength = `Correlation ${r.toFixed(2)} over ${ok.length} surveys: ${a < 0.2 ? "almost no link" : a < 0.4 ? "a weak link" : a < 0.6 ? "a moderate link" : "a strong link"}${r < -0.2 ? " (a farther-south line goes with more mallards)" : r > 0.2 ? " (oddly, the other way round)" : ""}. Water, food and hunting pressure matter too, so this is context, not a forecast.`;
    }
    return { n: ok.length, r, text, strength };
  }

  // ---------- morning briefing ----------
  // f: plain facts gathered by the app. Returns plain text, ready to share.
  function briefing(f) {
    const out = [];
    out.push(`Duck report for ${f.dayLabel} at ${f.place}`);
    if (!f.seasonOpen) out.push(`Duck season is closed that day${f.nextOpen ? `; it reopens ${f.nextOpen}` : ""}.`);
    if (f.legal) out.push(`Shooting time ${f.legal} (sunrise ${f.sunrise}).`);
    if (f.wind) out.push(`At sunrise: ${f.wind}. ${f.weather}`);
    if (f.best) {
      out.push(`Best bet: ${f.best.name}. ${f.best.reason}`);
      if (f.best.logNote) out.push(f.best.logNote);
      if (f.runnerUp) out.push(`Next best: ${f.runnerUp}.`);
    }
    if (f.alerts && f.alerts.length) out.push(`Watch for: ${f.alerts.join(" ")}`);
    if (f.outlook) out.push(`Migration outlook: ${f.outlook.score}/10 (${f.outlook.word.toLowerCase()}). ${f.outlook.line}`);
    if (f.survey) out.push(f.survey);
    out.push("An outlook from the forecast and AGFC data, not a promise.");
    return out.join("\n");
  }
  function surveyLine(s) {
    if (!s) return "";
    const n = s.mallards.toLocaleString("en-US");
    return `Latest AGFC Delta survey (${KIND[s.kind]}, ${s.season}): ${s.approx ? "about " : ""}${n} mallards${s.pctOfAvg != null ? `, ${s.pctOfAvg}% of the long-term average` : ""}.`;
  }

  // The blind your log likes best in conditions like these (at least 2 similar hunts).
  function logFavorite(log, blindNames, cond) {
    let best = null;
    for (const name of blindNames) {
      const hs = similarHunts(log, name, cond);
      if (hs.length < 2) continue;
      const t = avg(hs.map(h => h.taken || 0));
      if (!best || t > best.taken) best = { name, n: hs.length, taken: t };
    }
    return best;
  }

  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const api = { seenScore, findPatterns, similarHunts, similarText, logFavorite, seasonDay, calendarShare, migrationScore, latestSurvey, correlate, historySummary, briefing, surveyLine, KIND };
  if (typeof module !== "undefined") module.exports = api; else root.DuckInsights = api;
})(this);
