# Review rubric

## Pre-review checklist (stage 3, per spec card)

Every point is yes/no. All must be yes before building.

1. **Readable fantasy**: can the mechanic be explained in one sentence, and does it differ clearly from the other mechanics?
2. **Frame data complete**: startup, active and recovery are all filled in, and startup is ≤ 8 frames for light actions.
3. **Risk/reward**: is there a moment where the player is vulnerable, and something to gain from a good read?
4. **Dodge interplay**: does the card say when the attack can be cancelled into a dodge (or why not)?
5. **Telegraph-proof**: can the mechanic deal with each enemy type in the room (melee, ranged), or is the gap a deliberate part of the design?
6. **Feedback**: hit-stop, shake, knockback and visual effect are all specified, scaled to the weight of the hit.
7. **Fits the core**: it only needs the existing core hooks, or the card names the one new hook.

## Post-review rubric (stage 6)

Score each criterion 1–10. The total is the weighted average.

| # | Criterion | Weight | What a 9 looks like |
|---|---|---|---|
| 1 | Responsiveness | 20 % | Input is buffered, actions start on the frame you press, there is no input that gets lost, movement feels tight (coyote time, variable jump). |
| 2 | Impact & feedback | 15 % | Every hit is felt: hit-stop, shake, knockback, sparks, numbers; heavier hits feel heavier. |
| 3 | Readability | 15 % | Enemy attacks are telegraphed clearly and fairly; the player's own active frames, i-frames and states are visible. |
| 4 | Distinctness | 15 % | The 5 mechanics play really differently; each one has its own rhythm and its own way of dealing with the enemies. |
| 5 | Attack ↔ dodge interplay | 15 % | Dodging is a real choice with a reward (perfect dodge), and each mechanic has a clear cancel rule. |
| 6 | Test-room usefulness | 10 % | Easy to switch, reset and compare; stats per mechanic; hitbox view; works with keyboard and gamepad. |
| 7 | Code & extensibility | 10 % | A new mechanic is one object; no magic numbers outside the config; no errors; stable 60 fps. |

**Pass: total ≥ 8.5 and no criterion < 7.**

A review lists per criterion: score, one line on why, and the concrete points that would raise it. It ends with `VERDICT: PASS` or `VERDICT: FAIL`.
