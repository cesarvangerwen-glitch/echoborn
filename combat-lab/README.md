# Combat Lab

A fresh start, separate from the paused studio setup in this repo: one 2D side-view room for comparing ways to attack and dodge.

- **Play it**: https://claude.ai/artifact/LxG63VAe4PrF44DSYdvxGw (publish `src/combat-lab.html` to this same URL on every update)
- **How we work**: `PIPELINE.md` (brief → spec card → pre-review → build → automated checks → independent review ≥ 8.5 → publish + lessons)
- **What exists**: `MECHANICS.md` (shared core + one spec card per mechanic)
- **Mistakes not to repeat**: `LESSONS.md`
- **Reviews**: `reviews/`
- **Checks**: `NODE_PATH=$(npm root -g) node combat-lab/tests/smoke.mjs [--shots <dir>]` (from the repo root)

## Status

| Version | Date | Review | Notes |
|---|---|---|---|
| v3.1 | 2026-11-19 | 7.60 (v3), fixes after it not yet re-reviewed | 5 mechanics, 39 automated checks |
