const L = require("../logic.js"), assert = require("assert");
// Wind at the back of an east-facing blind is a west wind.
assert.strictEqual(L.windRel(90, 270), 0);
assert.strictEqual(L.windRel(90, 90), 180);
const blind = { facing: 90, bestWinds: [], flightPath: false };
const cond = w => ({ windFrom: w, windMph: 12, sunAz: 120, sunAlt: 2, morning: true });
assert.strictEqual(L.scoreBlind({ facing: 270 }, cond(90)).color, "green");   // facing W, E wind at backs, sun at backs
assert.strictEqual(L.scoreBlind(blind, cond(90)).color, "red");              // facing E into wind and sun
const q = L.scoreBlind({ facing: 0 }, cond(225)); // facing N, SW wind quartering from behind
assert.ok(q.score >= 3, "quartering should be good: " + q.score);
// Best winds boost
assert.ok(L.scoreBlind({ facing: 0, bestWinds: ["SW"] }, cond(225)).score > q.score);
// Calm wind
assert.ok(L.scoreBlind({ facing: 90 }, { ...cond(90), windMph: 2 }).parts[0].text.includes("light wind"));
// Sun near Halowell at a Dec sunrise is in the southeast.
const sun = L.sunPos(new Date("2026-12-18T13:05:00Z"), 34.31, -91.64);
assert.ok(sun.az > 110 && sun.az < 125 && Math.abs(sun.alt) < 2, JSON.stringify(sun));
// WSI: 3 days at -5C with 3 inches of snow: day 3 = 5 + 3 + 3 + 3 = 14
assert.deepStrictEqual(L.wsiSeries([2, -5, -5, -5], [0, 3, 3, 3]), [-2, 10, 12, 14]);
assert.strictEqual(Math.round(L.crossLat([36, 38, 40], [2, 6, 10], 8) * 10) / 10, 39);
// Season
assert.ok(L.seasonStatus("2026-12-24", [["2026-12-10","2026-12-23"],["2026-12-26","2027-01-31"]]).next === "2026-12-26");
// Shooting window
const days = [{ sunrise: new Date("2026-12-18T13:05:00Z"), sunset: new Date("2026-12-18T23:00:00Z") }];
const w = L.shootingWindow(new Date("2026-12-18T12:40:00Z"), days, 30);
assert.ok(w.legal && w.start.toISOString() === "2026-12-18T12:35:00.000Z");
// Weather flags: a front
const t0 = Date.parse("2026-12-18T12:00:00Z"), H = { time: [], temp: [], dir: [], speed: [], code: [], pres: [] };
for (let i = 0; i < 72; i++) { H.time.push(new Date(t0 + i * 3600e3)); H.temp.push(i < 20 ? 60 : 30); H.dir.push(i < 20 ? 190 : 320); H.speed.push(10); H.code.push(i === 30 ? 66 : 3); H.pres.push(1015); }
const f = L.weatherFlags(H, new Date(t0), d => d.toISOString());
assert.deepStrictEqual(f.map(x => x.title).sort(), ["Cold front coming", "Freezing rain possible", "Ice likely"].sort());
console.log("all logic tests pass");
// Two-way blind picks the better side.
const two = L.scoreBlind({ facing: 90, facing2: 270 }, { windFrom: 90, windMph: 12, sunAz: 120, sunAlt: 2, morning: true });
assert.strictEqual(two.facing, 270); assert.strictEqual(two.color, "green");
console.log("two-way blind ok");
