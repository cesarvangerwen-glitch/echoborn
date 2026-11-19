// Combat Lab smoke test (pipeline stage 5).
// Run: node combat-lab/tests/smoke.mjs [--shots <dir>]
// Uses the Playwright + Chromium that is installed globally.
import { createRequire } from "module";
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require("playwright"); } catch { playwright = require(require.resolve("playwright", { paths: [process.execPath + "/../../lib/node_modules"] })); }
const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "../src/combat-lab.html"), "utf8");
const shotsDir = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;

// The Artifact wraps the fragment in a document skeleton; do the same here.
const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>${src}</body></html>`;
const tmp = join(here, ".smoke.html"); writeFileSync(tmp, html);

const results = []; let failed = 0;
const check = (name, ok, info = "") => { results.push(`${ok ? "PASS" : "FAIL"}  ${name}${info ? "  — " + info : ""}`); if (!ok) failed++; };

const browser = await playwright.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1100 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", e => errors.push(String(e)));
page.on("console", m => { if (m.type() === "error" && !/fonts\.g/.test(m.text())) errors.push(m.text()); });
await page.goto("file://" + tmp);
await page.waitForFunction(() => window.lab && window.lab.g.p);
await page.evaluate(() => { lab.paused = true; lab.headless = true; document.getElementById("focus").hidden = true; });

// helper running inside the page: isolate one enemy type, position the player
const setup = (mechIndex, keep, px, facing) => page.evaluate(([mechIndex, keep, px, facing]) => {
  lab.resetRoom(); lab.setMech(mechIndex);
  for (const e of lab.g.enemies) if (!keep.includes(e.type)) { e.dead = true; e.respawn = 1e9; }
  const p = lab.g.p; p.x = px; p.facing = facing; lab.Input.virtual = {};
  for (const k in lab.g.stat) delete lab.g.stat[k];
  lab.run(2);
}, [mechIndex, keep, px, facing]);
const frames = (n) => page.evaluate(n => lab.run(n), n);
const press = (a, n = 1) => page.evaluate(([a, n]) => { lab.press(a, true); lab.run(n); lab.press(a, false); lab.run(1); }, [a, n]);
const stat = (id) => page.evaluate(id => lab.g.stat[id] || { hits: 0, dmg: 0, taken: 0, perfect: 0, parries: 0, kills: 0 }, id);

check("page loads without errors", errors.length === 0, errors.join(" | "));

// 1. every mechanic lands a hit on the dummy (dummy at x 330)
const plans = {
  combo: async () => { await press("attack"); await frames(4); await press("attack"); await frames(4); await press("attack"); await frames(40); },
  heavy: async () => { await press("attack", 65); await frames(40); },
  parry: async () => { await press("attack"); await frames(30); },
  dash: async () => { await press("attack"); await frames(40); },
  boomerang: async () => { await press("attack"); await frames(70); },
};
const ids = await page.evaluate(() => lab.MECHANICS.map(m => m.id));
for (let i = 0; i < ids.length; i++) {
  const id = ids[i];
  await setup(i, ["dummy"], id === "dash" || id === "boomerang" ? 200 : 290, 1);
  if (plans[id]) await plans[id](); else { await press("attack", 2); await frames(80); }
  const s = await stat(id);
  check(`mechanic ${i + 1} (${id}) hits the dummy`, s.hits > 0, `hits ${s.hits}, dmg ${s.dmg}`);
}
// combo does 3 hits, heavy full charge does 6
await setup(0, ["dummy"], 290, 1);
await plans.combo(); let s = await stat("combo"); check("combo chains 3 hits (1+1+2)", s.hits === 3 && s.dmg === 4, `hits ${s.hits}, dmg ${s.dmg}`);
await setup(1, ["dummy"], 290, 1);
await plans.heavy(); s = await stat("heavy"); check("full charge deals 6", s.dmg === 6, `dmg ${s.dmg}`);

// 2. the brute hits an idle player
await setup(0, ["brute"], 520, 1);
await frames(160); s = await stat("combo"); check("brute hits an idle player", s.taken > 0, `taken ${s.taken}`);

// helper: run until the brute is n frames before its swing
const untilSwing = (before) => page.evaluate(before => {
  const b = lab.g.enemies.find(e => e.type === "brute");
  for (let i = 0; i < 400; i++) { if (b.state === "windup" && b.t === lab.CFG.brute.windup - before) return true; lab.run(1); }
  return false;
}, before);

// 3. a timed dodge avoids the swing and is a perfect dodge
await setup(0, ["brute"], 520, 1);
await untilSwing(4); await press("dodge"); await frames(60);
s = await stat("combo"); check("timed dodge avoids the brute", s.taken === 0, `taken ${s.taken}`);
check("timed dodge counts as PERFECT", s.perfect === 1, `perfect ${s.perfect}`);
// 4. a late dodge does not avoid it
await setup(0, ["brute"], 520, 1);
await page.evaluate(() => { const b = lab.g.enemies.find(e => e.type === "brute"); for (let i = 0; i < 400 && !(b.state === "active" && b.t >= 2); i++) lab.run(1); });
await press("dodge"); await frames(40);
s = await stat("combo"); check("a too-late dodge gets hit", s.taken > 0, `taken ${s.taken}`);

// 5. parry the brute, then riposte
await setup(2, ["brute"], 520, 1);
await untilSwing(3); await press("attack"); await frames(6); await press("attack"); await frames(30);
s = await stat("parry"); check("parry works on the brute", s.parries === 1 && s.taken === 0, `parries ${s.parries}, taken ${s.taken}`);
check("riposte deals 5", s.dmg >= 5, `dmg ${s.dmg}`);

// 6. parry reflects a spitter shot
await setup(2, ["spitter"], 560, 1);
const reflected = await page.evaluate(() => {
  const p = lab.g.p;
  for (let i = 0; i < 400; i++) {
    const shot = lab.g.shots.find(s => s.owner === "enemy");
    if (shot && Math.abs(shot.x - (p.x + p.w / 2)) < 26) { lab.press("attack", true); lab.run(1); lab.press("attack", false); lab.run(60); return lab.g.stat.parry; }
    lab.run(1);
  }
  return null;
});
check("parry reflects a projectile", reflected && reflected.parries === 1 && reflected.hits >= 1, JSON.stringify(reflected));

// 7. dash passes through the brute's swing without damage
await setup(3, ["brute"], 520, 1);
await untilSwing(8); await press("attack"); await frames(40);
s = await stat("dash"); check("dash strike goes through the swing", s.taken === 0 && s.hits >= 1, `taken ${s.taken}, hits ${s.hits}`);

// 8. boomerang hits twice (out + back) on the dummy
await setup(4, ["dummy"], 160, 1);
await press("attack"); await frames(80);
s = await stat("boomerang"); check("boomerang hits on the way out and back", s.hits >= 2, `hits ${s.hits}`);

// ---- regression tests from review v1 ----
// R1. no freeze: roll → heavy charge → dodge during cooldown (and air dash variant)
const r1 = await page.evaluate(() => {
  lab.resetRoom(); lab.setMech(1); for (const e of lab.g.enemies) e.off = true; lab.g.error = null;
  const P = (a, n = 1) => { lab.press(a, true); lab.run(n); lab.press(a, false); };
  P("dodge"); lab.run(20); lab.press("attack", true); lab.run(2); P("dodge"); lab.run(5); lab.press("attack", false); lab.run(40);
  P("jump"); lab.run(3); P("dodge"); lab.run(16); lab.press("attack", true); lab.run(3); P("dodge"); lab.press("attack", false); lab.run(60);
  return { err: lab.g.error, state: lab.g.p.state };
});
check("R1 dodge out of a charge during cooldown does not freeze", !r1.err && r1.state === "free", JSON.stringify(r1));
// R2. hitting the brute in its recovery does not make it attack sooner
const r2 = await page.evaluate(() => {
  lab.resetRoom(); lab.setMech(0); for (const e of lab.g.enemies) if (e.type !== "brute") e.off = true;
  const b = lab.g.enemies.find(e => e.type === "brute"); lab.g.p.x = 520; lab.g.p.hurtInv = 9999;
  for (let i = 0; i < 400 && b.state !== "recover"; i++) lab.run(1);
  const t0 = lab.g.frame; lab.press("attack", true); lab.run(1); lab.press("attack", false);
  for (let i = 0; i < 400 && b.state !== "windup"; i++) lab.run(1);
  return lab.g.frame - t0;
});
check("R2 brute hit in recovery waits its full recovery + cooldown", r2 >= 70, r2 + " frames to next wind-up");
// R3. hit-stop runs on the real clock: a parry freeze lasts parryHitstop real frames
const r3 = await page.evaluate(() => {
  lab.resetRoom(); lab.setMech(2); for (const e of lab.g.enemies) if (e.type !== "brute") e.off = true;
  const b = lab.g.enemies.find(e => e.type === "brute"); lab.g.p.x = 520;
  for (let i = 0; i < 400 && !(b.state === "windup" && b.t === lab.CFG.brute.windup - 3); i++) lab.run(1);
  lab.press("attack", true); lab.run(1); lab.press("attack", false);
  for (let i = 0; i < 20 && lab.g.hitstop === 0; i++) lab.run(1);
  let n = 0; while (lab.g.hitstop > 0 && n < 200) { lab.run(1); n++; } return n;
});
check("R3 parry freeze lasts ~10 real frames", r3 >= 8 && r3 <= 12, r3 + " frames");
// R4. the player cannot walk through the brute
const r4 = await page.evaluate(() => {
  lab.resetRoom(); lab.setMech(0); for (const e of lab.g.enemies) if (e.type !== "brute") e.off = true;
  const b = lab.g.enemies.find(e => e.type === "brute"); b.x = 600; lab.g.p.x = 480; lab.g.p.hurtInv = 9999;
  lab.press("right", true); lab.run(90); lab.press("right", false);
  return { p: lab.g.p.x + lab.g.p.w / 2, b: b.x + b.w / 2 };
});
check("R4 walking into the brute does not pass through it", r4.p < r4.b, JSON.stringify(r4));
// R5. boomerang recall works while rolling
const r5 = await page.evaluate(() => {
  lab.resetRoom(); lab.setMech(4); for (const e of lab.g.enemies) e.off = true;
  lab.press("attack", true); lab.run(1); lab.press("attack", false); lab.run(12);
  lab.press("dodge", true); lab.run(1); lab.press("dodge", false); lab.run(4);
  const st = lab.g.p.state; lab.press("attack", true); lab.run(1); lab.press("attack", false);
  return { st, phase: lab.g.p.m.blade && lab.g.p.m.blade.phase };
});
check("R5 boomerang recall during a roll", r5.st === "dodge" && r5.phase === "recall", JSON.stringify(r5));
// R6. a shot in parry frames 6–9 is parried, not destroyed
const r6 = await page.evaluate(() => {
  let ok = 0;
  for (const lead of [7, 8, 9]) {
    lab.resetRoom(); lab.setMech(2); for (const e of lab.g.enemies) if (e.type !== "spitter") e.off = true;
    for (const k in lab.g.stat) delete lab.g.stat[k];
    const p = lab.g.p; p.x = 560; p.facing = 1;
    for (let i = 0; i < 400; i++) {
      const s = lab.g.shots.find(s => s.owner === "enemy");
      if (s && (s.x - s.r) - (p.x + p.w) <= Math.abs(s.vx) * lead) break; lab.run(1);
    }
    lab.press("attack", true); lab.run(1); lab.press("attack", false); lab.run(30);
    if ((lab.g.stat.parry || {}).parries === 1) ok++;
  }
  return ok;
});
check("R6 shots during parry frames 7–9 are parried", r6 === 3, r6 + "/3");
// R7. a dodge pressed during the dodge cooldown is not eaten
const r7 = await page.evaluate(() => {
  lab.resetRoom(); lab.setMech(0); for (const e of lab.g.enemies) e.off = true;
  lab.press("dodge", true); lab.run(1); lab.press("dodge", false); lab.run(20);   // roll ends, cooldown 8
  lab.press("dodge", true); lab.run(1); lab.press("dodge", false);                // press during cooldown
  let rolled = false; for (let i = 0; i < 10; i++) { lab.run(1); if (lab.g.p.state === "dodge") rolled = true; }
  return rolled;
});
check("R7 dodge pressed in cooldown comes out (buffered)", r7, String(r7));
// R8. a buffered short tap gives a short hop
const r8 = await page.evaluate(() => {
  lab.resetRoom(); lab.setMech(0); for (const e of lab.g.enemies) e.off = true;
  const p = lab.g.p, y0 = p.y; let top = y0;
  p.y -= 20; p.onGround = false; p.coyote = 0; p.vy = 2;      // falling just above the floor
  lab.press("jump", true); lab.run(1); lab.press("jump", false);
  for (let i = 0; i < 60; i++) { lab.run(1); top = Math.min(top, p.y); }
  return y0 - top;
});
check("R8 buffered tap = short hop (< 50 px)", r8 < 50, r8.toFixed(0) + " px");
// R9. no perfect dodge from leftover hurt invulnerability on roll frames 0–1
const r9 = await page.evaluate(() => {
  lab.resetRoom(); lab.setMech(0); const p = lab.g.p; p.hurtInv = 30; p.state = "dodge"; p.t = 0; p.dodge = { type: "roll", dir: 1 }; p.invuln = false;
  for (const k in lab.g.stat) delete lab.g.stat[k];
  lab.g.hurtPlayer(p, lab.g.enemies.find(e => e.type === "brute"), 1);
  return (lab.g.stat.combo || {}).perfect || 0;
});
check("R9 no perfect dodge without dodge i-frames", r9 === 0, String(r9));
// R10. fuzz: random inputs for every mechanic, no errors
const r10 = await page.evaluate(() => {
  const acts = ["left", "right", "up", "down", "jump", "attack", "dodge"]; let errs = [];
  for (let m = 0; m < lab.MECHANICS.length; m++) {
    lab.resetRoom(); lab.setMech(m); lab.g.error = null;
    let seed = 1234 + m; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 3000; i++) {
      for (const a of acts) if (r() < 0.08) lab.press(a, !lab.Input.virtual[a]);
      if (i % 500 === 250) lab.setMech((m + 1) % lab.MECHANICS.length), lab.setMech(m);
      lab.frame();
      const p = lab.g.p; if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) { errs.push(m + ": NaN"); break; }
    }
    lab.Input.virtual = {}; if (lab.g.error) errs.push(m + ": " + lab.g.error);
  }
  return errs;
});
check("R10 fuzz 3000 random frames × 5 mechanics, no errors", r10.length === 0, r10.join(" | "));

// ---- regression tests from review v2 ----
const v = await page.evaluate(() => {
  const out = {};
  // V1. default room: an idle player at spawn gets hit by the brute (the dummy no longer blocks it)
  lab.resetRoom(); lab.setMech(0); lab.g.noDamage = false; for (const k in lab.g.stat) delete lab.g.stat[k];
  lab.run(1200); out.v1 = (lab.g.stat.combo || {}).taken || 0;
  // V2. switching mechanic does not hand over dummy DPS
  lab.resetRoom(); lab.setMech(0); for (const e of lab.g.enemies) if (e.type !== "dummy") e.off = true; for (const k in lab.g.stat) delete lab.g.stat[k];
  lab.g.p.x = 290; for (let i = 0; i < 6; i++) { lab.press("attack", true); lab.run(1); lab.press("attack", false); lab.run(7); }
  lab.setMech(1); lab.run(2); out.v2 = (lab.g.stat.heavy || { dps: 0 }).dps;
  // V3. three fast taps (4 frames apart) give the full combo
  lab.resetRoom(); lab.setMech(0); for (const e of lab.g.enemies) if (e.type !== "dummy") e.off = true; for (const k in lab.g.stat) delete lab.g.stat[k];
  lab.g.p.x = 290; for (let i = 0; i < 3; i++) { lab.press("attack", true); lab.run(1); lab.press("attack", false); lab.run(3); } lab.run(60);
  out.v3 = (lab.g.stat.combo || {}).hits || 0;
  // V4. a boomerang double-tap still throws the blade
  lab.resetRoom(); lab.setMech(4); for (const e of lab.g.enemies) e.off = true;
  const x0 = lab.g.p.x; lab.press("attack", true); lab.run(1); lab.press("attack", false); lab.run(2); lab.press("attack", true); lab.run(1); lab.press("attack", false);
  let far = 0; for (let i = 0; i < 30; i++) { lab.run(1); const b = lab.g.p.m.blade; if (b) far = Math.max(far, b.x - x0); } out.v4 = far;
  // V5. poise recovers after a pause
  lab.resetRoom(); lab.setMech(0); for (const e of lab.g.enemies) if (e.type !== "brute") e.off = true;
  const b = lab.g.enemies.find(e => e.type === "brute"); lab.g.p.hurtInv = 99999; lab.g.p.x = 520;
  for (let i = 0; i < 300 && b.state !== "walk" && b.state !== "idle"; i++) lab.run(1);
  b.poiseDmg = 2; b.lastHitAt = lab.g.frame; lab.run(lab.CFG.brute.poiseRegen + 5); out.v5 = b.poiseDmg;
  // V6. jump-cancel out of combo recovery
  lab.resetRoom(); lab.setMech(0); for (const e of lab.g.enemies) e.off = true;
  lab.press("attack", true); lab.run(1); lab.press("attack", false); lab.run(8); lab.press("jump", true); lab.run(2); lab.press("jump", false);
  out.v6 = lab.g.p.vy < 0 && lab.g.p.state === "free";
  return out;
});
check("V1 brute reaches an idle player in the default room", v.v1 > 0, "taken " + v.v1);
check("V2 switching mechanic does not hand over dummy DPS", v.v2 === 0, "heavy dps " + v.v2);
check("V3 three taps 4 frames apart = 3 combo hits", v.v3 === 3, "hits " + v.v3);
check("V4 boomerang double-tap still throws", v.v4 > 100, "blade travel " + v.v4.toFixed(0) + " px");
check("V5 poise recovers after a pause", v.v5 === 0, "poise " + v.v5);
check("V6 jump cancels attack recovery", v.v6, String(v.v6));

// ---- regression tests from review v3 ----
const w = await page.evaluate(() => {
  const out = {};
  // W1. no stagger-lock: mashing the boomerang at the brute, it still winds up
  lab.resetRoom(); lab.setMech(4); lab.g.noDamage = true; for (const e of lab.g.enemies) if (e.type !== "brute") e.off = true;
  const b = lab.g.enemies.find(e => e.type === "brute"); b.hp = 1e9; b.maxHp = 1e9; lab.g.p.x = 470; let winds = 0, prev = b.state;
  for (let i = 0; i < 1800; i++) { lab.press("attack", i % 6 < 1); lab.run(1); if (b.state === "windup" && prev !== "windup") winds++; prev = b.state; }
  lab.press("attack", false); lab.g.noDamage = false; out.w1 = winds;
  // W2. point-blank boomerang DPS stays near the other mechanics
  lab.resetRoom(); lab.setMech(4); for (const e of lab.g.enemies) if (e.type !== "dummy") e.off = true; for (const k in lab.g.stat) delete lab.g.stat[k];
  lab.g.p.x = 250; for (let i = 0; i < 600; i++) { lab.press("attack", i % 4 === 0); lab.run(1); } lab.press("attack", false);
  out.w2 = lab.g.stat.boomerang.dps;
  // W3. tap, tap, dodge: the dodge comes out
  lab.resetRoom(); lab.setMech(0); for (const e of lab.g.enemies) e.off = true;
  lab.press("attack", true); lab.run(1); lab.press("attack", false); lab.run(1); lab.press("attack", true); lab.run(1); lab.press("attack", false);
  lab.press("dodge", true); lab.run(1); lab.press("dodge", false); let d = false; for (let i = 0; i < 20; i++) { lab.run(1); if (lab.g.p.state === "dodge") d = true; } out.w3 = d;
  // W4. double-tap 5–12 frames apart: the throw keeps its full range
  let worst = 1e9;
  for (const gap of [5, 8, 12]) {
    lab.resetRoom(); lab.setMech(4); for (const e of lab.g.enemies) e.off = true; const x0 = lab.g.p.x;
    lab.press("attack", true); lab.run(1); lab.press("attack", false); lab.run(gap - 1); lab.press("attack", true); lab.run(1); lab.press("attack", false);
    let far = 0; for (let i = 0; i < 40; i++) { lab.run(1); const bl = lab.g.p.m.blade; if (bl) far = Math.max(far, bl.x - x0); } worst = Math.min(worst, far);
  }
  out.w4 = worst;
  return out;
});
check("W1 no stagger-lock (brute still winds up while mashed)", w.w1 >= 5, "wind-ups in 30 s: " + w.w1);
check("W2 point-blank boomerang DPS ≤ 5", w.w2 <= 5, w.w2.toFixed(2));
check("W3 tap-tap-dodge gives a dodge", w.w3, String(w.w3));
check("W4 double-tap keeps the full throw (≥ 180 px)", w.w4 >= 180, w.w4.toFixed(0) + " px");

// 9. frame time: step + render
const ms = await page.evaluate(() => {
  lab.resetRoom(); lab.press("right", true); lab.press("attack", true);
  const t0 = performance.now(); for (let i = 0; i < 600; i++) { lab.frame(); if (i % 20 === 0) lab.press("attack", i % 40 === 0); }
  lab.Input.virtual = {}; return (performance.now() - t0) / 600;
});
check("average step+render < 8 ms", ms < 8, ms.toFixed(2) + " ms");
check("no errors during the run", errors.length === 0, errors.join(" | "));

if (shotsDir) {
  mkdirSync(shotsDir, { recursive: true });
  await page.evaluate(() => { lab.resetRoom(); lab.setMech(1); for (const e of lab.g.enemies) if (e.type !== "dummy") e.off = true; lab.g.p.x = 250; lab.g.p.facing = 1; lab.run(5); lab.press("attack", true); lab.run(70); lab.render(); });
  await page.locator(".stage").screenshot({ path: join(shotsDir, "charge.png") });
  await page.evaluate(() => { lab.press("attack", false); for (let i = 0; i < 40 && lab.g.hitstop === 0; i++) lab.run(1); lab.run(2); lab.render(); });
  await page.locator(".stage").screenshot({ path: join(shotsDir, "heavy-hit.png") });
  await page.evaluate(() => { lab.resetRoom(); lab.setMech(0); for (const e of lab.g.enemies) if (e.type === "spitter") e.off = true; lab.g.p.x = 470; lab.run(1);
    const b = lab.g.enemies.find(e => e.type === "brute"); for (let i = 0; i < 400 && !(b.state === "windup" && b.t > 26); i++) lab.run(1); lab.g.showHit = true; lab.render(); });
  await page.locator(".stage").screenshot({ path: join(shotsDir, "brute-telegraph.png") });
  await page.evaluate(() => { lab.g.showHit = false; lab.resetRoom(); lab.setMech(4); for (const e of lab.g.enemies) if (e.type !== "dummy") e.off = true; lab.g.p.x = 200; lab.run(1); lab.press("attack", true); lab.run(2); lab.press("attack", false); lab.run(14); lab.render(); });
  await page.locator(".stage").screenshot({ path: join(shotsDir, "boomerang.png") });
  await page.screenshot({ path: join(shotsDir, "page.png"), fullPage: true });
  const phone = await browser.newPage({ viewport: { width: 400, height: 900 } });
  await phone.goto("file://" + tmp); await phone.waitForTimeout(300);
  await phone.screenshot({ path: join(shotsDir, "phone.png"), fullPage: true });
}

await browser.close();
console.log(results.join("\n"));
console.log(failed ? `\n${failed} check(s) FAILED` : "\nALL CHECKS PASSED");
process.exit(failed ? 1 : 0);
