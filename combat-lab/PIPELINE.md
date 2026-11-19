# Combat Lab pipeline

The Combat Lab is a single test room for trying out ways to attack and dodge. The Combat Lab is separate from the old studio setup in this repo (`studio/`, `game/`), which is paused.

Every change to the lab follows the same seven stages. Do them in order and skip none. A stage that fails sends you back, as described in that stage.

## 0. Read first (every session)

1. `LESSONS.md`: mistakes made before, and the rule each one became.
2. `MECHANICS.md`: what already exists and the spec card template.
3. `REVIEW_RUBRIC.md`: how the work is scored.

## 1. Brief

Write down in one paragraph what the CEO asked for, in the CEO's words. If the camera, the controls or the feel are unclear, ask before building (max. 4 short multiple-choice questions).

## 2. Spec card (per mechanic)

Fill in the template in `MECHANICS.md`: fantasy, input, frame data (startup / active / recovery), damage, knockback, cancel rules, how it interacts with the dodge, the risk/reward, and how it should feel. Numbers go in the card **and** in one config object in the code, never in two places in the code.

## 3. Pre-review (before writing code)

Check every card against the pre-review checklist in `REVIEW_RUBRIC.md`. Write the result in `reviews/<date>-<version>-pre.md`. If a point fails, fix the card first.

## 4. Build

- One file: `src/combat-lab.html`. It is published as an Artifact (no `<!doctype>`/`<html>`/`<body>`; the Artifact wraps it).
- A new mechanic = **one object in the `MECHANICS` array**, implementing the mechanic interface (see the comment above the array in the code). The core (movement, dodge, enemies, hit, FX) does not change for a new mechanic, unless the card says it needs a new core hook. Add that hook once, generically.
- Keep `window.lab` (the test hook) working.

## 5. Automated checks

Run `node tests/smoke.mjs` (Playwright, headless Chromium). It must:
- load the page without console errors;
- run each mechanic against the dummy and land at least one hit;
- let the Brute hit an idle player, and let a timed dodge avoid that hit;
- keep the frame time under 8 ms per step on average.

If the checks fail, return to stage 4.

## 6. Post-review (independent)

An **independent reviewer** (a fresh sub-agent that did not build it) scores the build with `REVIEW_RUBRIC.md`, using the code, the test output and screenshots. Save the review in `reviews/<date>-<version>-post.md`.

**Pass mark: 8.5 / 10 overall, and no criterion below 7.** Below that, fix the points from the review and run stages 5–6 again. Each round is a new review file. If the score has not passed after 3 rounds, report to the CEO what is blocking.

## 7. Publish and log

- Publish `src/combat-lab.html` with the Artifact tool, to the same URL as before (see `README.md`).
- Add every mistake found in stages 3–6 to `LESSONS.md` as one line, with the rule that prevents it.
- Commit on the `combat-lab` branch.

## Adding a new combat option later (short version)

1. Spec card in `MECHANICS.md` → 2. pre-review → 3. one new object in `MECHANICS` → 4. `node tests/smoke.mjs` (the test loops over all mechanics on its own) → 5. independent review ≥ 8.5 → 6. publish + lessons.
