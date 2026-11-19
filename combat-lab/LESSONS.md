# Lessons

One line per mistake: what went wrong → the rule that prevents it. Newest at the top. Read this at the start of every session.

| Date | What went wrong | Rule |
|---|---|---|
| 2026-11-19 | v2/v3: each round's fixes created the next round's top bug (solid dummy blocked the Brute; recall-from-any-state allowed a double-tap recall; poise build-up during stagger allowed stagger-lock; knockback blocked the Brute's attack). | For every fix, ask "what can a masher or a lucky timing do with this now?" and add a probe for the abuse case (mash, double-tap, stand still) before review. |
| 2026-11-19 | v1–v3: the review kept finding degenerate strategies (mashing one mechanic beats every other) that the smoke test never measured. | The smoke test measures each mechanic's mashing DPS and checks that mashing cannot lock an enemy. |
| 2026-11-19 | v1: a mechanic cleared its own state before checking that the dodge could start; when it couldn't, the next frame read `null` and froze the game (smoke test missed it). | Change state only after the action succeeded (`if (g.tryDodge(p)) return;`). The loop catches errors per frame and shows them, so one bad frame never freezes the lab. Fuzz test: random inputs for every mechanic. |
| 2026-11-19 | v1: hit-stop and slow motion were both counted in simulation steps, so slow motion stretched every freeze 3×. | Hit-stop runs on the real clock; slow motion only scales simulation steps, and never ticks during hit-stop. |
| 2026-11-19 | v1: inputs were lost: consumed when the action could not happen, edge-detected releases missed during hit-stop, attack ignored outside the free state. | Consume only on success; read jump-cut from the held state, not the release edge; give every "use while busy" action a generic hook (`onAttackAnyState`). |
| 2026-11-19 | v1: the Brute could be walked through and attacked sooner when hit in its recovery, making the dodge optional and punishing a good punish. | Enemies have bodies (pass only while dodging/dashing); the recovery cannot be interrupted except by a poise break; telegraphs keep tracking until the danger zone shows. |
| 2026-11-19 | v1: the core checked mechanic ids (`if mech.id === "heavy"`) and numbers sat outside the config. | The core never names a mechanic; it calls hooks. Every number lives in `CFG` or the mechanic's `cfg`. |
| 2026-11-19 | v1: the smoke test passed while its screenshots showed the wrong thing (the player hit by the Spitter). | Isolate the enemies for every screenshot and look at each image before the review. |
| 2026-11-19 | The old studio setup (26 roles, gates, reports) spent most of its effort on process and documents before the CEO could feel the combat. | Feel first: build something playable before writing more documents. Docs serve the next build, not the other way round. |
| 2026-11-19 | Decisions about the feel (echo length, etc.) were made on paper and in bot measurements, then changed after one session of play. | Every feel parameter lives in one config object in the code and is tested by playing it, not on paper. |
| 2026-11-19 | Credits ran out fast (91 % mid-week) because many agents ran in parallel on many tasks. | Keep one build loop small: one builder, one independent reviewer, max. 3 review rounds. |
