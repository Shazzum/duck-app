const I = require("../insights.js"), assert = require("assert");
// Old raw counts convert to the 1-5 score; new scores pass through.
assert.strictEqual(I.seenScore({ seen: 0 }), 1);
assert.strictEqual(I.seenScore({ seen: 40 }), 3);
assert.strictEqual(I.seenScore({ seen: 400 }), 5);
assert.strictEqual(I.seenScore({ seenScore: 2, seen: 400 }), 2);
assert.strictEqual(I.seenScore({}), null);
// Patterns: Blind 3 in NW wind stands out.
const H = (blind, dir, mph, taken, extra) => Object.assign({ blind, taken, seenScore: 3, cond: { windFrom: dir, windMph: mph, tempF: 35, sky: "Overcast", wsiLine: 40.5 } }, extra);
const log = [H("Blind 3", 315, 12, 6), H("Blind 3", 320, 14, 5), H("Blind 3", 300, 10, 6), H("Blind 1", 180, 8, 1), H("Blind 1", 170, 9, 0), H("Blind 2", 90, 6, 2), H("Blind 2", 95, 7, 1)];
const p = I.findPatterns(log);
assert.strictEqual(p.hunts, 7);
assert.ok(p.best[0].label.startsWith("Blind 3"), p.best[0].label);
assert.ok(p.worst.some(g => g.label.startsWith("Blind 1")));
assert.ok(/ducks taken a hunt over 3 hunts/.test(p.best[0].text), p.best[0].text);
// Similar hunts
const sim = I.similarHunts(log, "Blind 3", { windFrom: 330, windMph: 12 });
assert.strictEqual(sim.length, 3);
assert.ok(I.similarText(sim, "Blind 3", { windFrom: 330, windMph: 12 }).includes("a northwest wind averaged 5.7"));
// Season day and calendar share: peak in early January.
assert.strictEqual(I.seasonDay("2026-11-01"), 0);
assert.strictEqual(I.seasonDay("2027-01-01"), 61);
const avgs = { dec: { mallards: 533318 }, mws: { mallards: 761612 }, jan: { mallards: 680700 } };
assert.ok(Math.abs(I.calendarShare("2027-01-06", avgs) - 1) < 1e-9);
assert.ok(I.calendarShare("2026-12-18", avgs) > 0.7 && I.calendarShare("2026-12-18", avgs) < 1);
// Migration score: line in Missouri, pushing south, front, mid-December -> high. Line in Canada in November -> low.
const hi = I.migrationScore({ ymd: "2026-12-18", lineNow: 40, lineEnd: 37.5, front: "Thu night.", averages: avgs });
assert.ok(hi.score >= 8, JSON.stringify(hi));
const lo = I.migrationScore({ ymd: "2026-11-05", lineNow: null, lineEnd: null, front: null, averages: avgs });
assert.ok(lo.score <= 2, JSON.stringify(lo));
assert.strictEqual(hi.parts.length, 4);
// Surveys
const data = { averages: { dec: { mallards: 500000 } }, surveys: [{ season: "x", kind: "dec", end: "2025-12-23", mallards: 250000 }, { season: "y", kind: "dec", end: "2026-12-23", mallards: 1 }] };
const s = I.latestSurvey(data, "2026-12-18");
assert.strictEqual(s.pctOfAvg, 50);
assert.ok(I.surveyLine(s).includes("250,000 mallards, 50%"));
// Correlation
assert.ok(Math.abs(I.correlate([1, 2, 3, 4], [2, 4, 6, 8]) - 1) < 1e-9);
const hs = I.historySummary([38, 39, 40, 42, 43, 44].map((line, i) => ({ line, survey: { pctOfAvg: 120 - i * 10 } })));
assert.ok(hs.r < -0.9 && hs.text.includes("farther north"), JSON.stringify(hs));
// Briefing text
const b = I.briefing({ dayLabel: "Sat, Dec 19", place: "Halowell", seasonOpen: true, legal: "6:31 AM", sunrise: "7:01 AM", wind: "NW 12 mph, gusts 20", weather: "31°F, clear.", best: { name: "Blind 3", reason: "Wind at your backs.", logNote: "" }, alerts: ["Hard freeze."], outlook: { score: 7, word: "High", line: "Line over Missouri." }, survey: "" });
assert.ok(b.includes("Best bet: Blind 3") && b.includes("7/10 (high)") && b.includes("not a promise"));
console.log("insights tests passed");
// Duplicate groups (same hunts) show once, most specific first.
const p2 = I.findPatterns(log);
assert.strictEqual(p2.best.filter(g => g.label.includes("Blind 3") || g.label === "NW wind").length, 1, JSON.stringify(p2.best.map(g => g.label)));
assert.ok(p2.best[0].label === "Blind 3 with a northwest wind", p2.best[0].label);
const fav = I.logFavorite(log, ["Blind 1", "Blind 2", "Blind 3"], { windFrom: 315, windMph: 12 });
assert.strictEqual(fav.name, "Blind 3");
console.log("pattern dedupe ok");
