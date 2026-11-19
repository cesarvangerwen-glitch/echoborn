# Mechanics

All frame counts are at 60 fps. All numbers here are also in the `CFG` object or in the mechanic's own `cfg` in `src/combat-lab.html`. If they differ, the code wins, and this file gets updated.

## Shared core

**Movement**: run 4.2 px/frame (accelerates in 4 frames), jump with variable height (release early = short hop), coyote time 6 frames, jump buffer 8 frames. One-way platforms: hold down and jump to drop through.

**Dodge** (the same for every mechanic, so the comparison is fair):
- Ground: **roll**, 20 frames, i-frames on frames 2–15, a lower hurtbox, then 8 frames cooldown.
- Air: **air dash**, 14 frames, i-frames on frames 1–10, once per jump.
- **Perfect dodge**: an enemy attack that meets your **dodge** i-frames within the first 10 frames of the dodge → a 3-frame freeze, then **the enemies** run at 30 % speed for 45 frames while you move at full speed, "PERFECT", and your next hit within 90 frames deals **double damage**. Leftover invulnerability from being hit does not count.

**Input buffer**: attack and dodge presses are kept for 8 frames, so a press slightly early is not lost. A press is only used up when the action really starts, and presses made during hit-stop do not expire.

**Timing**: hit-stop is counted in real frames; it is never stretched by slow motion.

**Poise** recovers when an enemy has not been hit for 90 frames. A crit (after a perfect dodge) also doubles poise damage. While staggered, and for 40 frames after, poise damage does not count, so nothing can stagger-lock an enemy.

**Cancels**: a recovery can be cancelled into a **dodge or a jump** from the frame each card names. Exception by design: the Charged Heavy swing cannot be cancelled.

**Readability**: you are drawn dimmer during attack recovery (you are vulnerable). Bars under you: dodge cooldown, ×2 crit time left, and the mechanic's own (dash cooldown, riposte window). A diamond above you = air dash available.

**Bodies**: you cannot walk through the Brute or the Spitter; rolling, air-dashing, the Dash Strike and being knocked back let you pass. Enemies do not stack.

**Enemies**:
- **Dummy**: it does not attack and it does not die. It shows damage numbers and your live DPS. It is a target, not a wall: you and the enemies walk through it.
- **Brute** (melee): walks to you. Wind-up 34 frames (lights up, "!", a tell sound; it keeps turning towards you until the red danger zone shows in the last 14 frames), swing 6 frames active with a small lunge, 36 frames recovery (it looks slumped: that is your punish window) and 40 frames cooldown. It has **armour**: hits never make it flinch (knockback only pauses its walk); only a poise break staggers it. 14 HP. **Poise 4**: after 4 points of poise damage it is staggered for 40 frames.
- **Spitter** (ranged): stands at a distance. Wind-up 28 frames (glow), then a slow projectile, 30 frames recovery, 90 frames cooldown. 6 HP, poise 2. A projectile can be hit away by some attacks and reflected by a parry.

Enemies come back 3 s after they die. `R` resets the room. Each enemy can be switched off in the panel.

**Sound**: a small built-in synth (hit tick, heavy thump, parry ting, whoosh, throw, hurt). `M` mutes.

## Spec card template

```
### <n>. <Name>
Fantasy: one sentence.
Input: which buttons, tap/hold.
Frame data: startup / active / recovery (per hit).
Damage / poise / knockback / hit-stop / shake:
Cancel rules: when can you dodge, chain or move?
vs. Brute: …   vs. Spitter: …
Risk/reward: where are you vulnerable, what do you gain from a good read?
Feel target: what it should feel like.
New core hook: none / <name>.
```

## The five mechanics (v1)

### 1. Combo Chain
Fantasy: quick, flowing three-hit sword combo; the third hit is the finisher.
Input: tap Attack; tap again during or just after a hit to chain (buffered).
Frame data: hit 1 4/3/10 · hit 2 5/3/12 · finisher 7/4/18 · air slash 3/4/10.
Damage / poise / knockback: 1 · 1 · 2 (finisher: big knockback, launch). Hit-stop 4 · 5 · 8. Shake 1 · 1.5 · 4. The hit sound rises in pitch per step.
Cancel rules: dodge- or jump-cancel after the active frames of any hit; a dodge always wins over a queued hit. Each press queues the next hit at once (a dot above you), so three fast taps always give the full chain. You cannot turn around mid-hit.
vs. Brute: three hits break its poise exactly (1+1+2 = 4), so a full combo in its recovery staggers it. vs. Spitter: slashes destroy projectiles.
Risk/reward: the finisher has the longest recovery (18 frames); committing to the full chain is the risk.
Feel target: fast and rhythmic, "tak-tak-BOEM".
New core hook: none.

### 2. Charged Heavy
Fantasy: one big, slow, devastating blow that you build up yourself.
Input: hold Attack to charge, release to strike. Level 1 at 28 frames, level 2 at 60 frames (flash + burst at each level).
Frame data: tap 5/3/12 · level 1 7/5/20 · level 2 9/6/26.
Damage / poise / knockback: 1 · 3 · 6; poise 1 · 3 · 10. Hit-stop 4 · 8 · 13. Shake 0 · 5 · 10. Level 2 launches and steps forward.
Cancel rules: dodge cancels the charge (the charge is lost, but only if the dodge really starts); getting hit also cancels it. You can also charge in the air (gravity keeps working). You walk at 35 % speed while charging. No cancel during the swing.
vs. Brute: a full charge staggers it instantly; you have to charge **before** its wind-up ends, or dodge and punish. vs. Spitter: level 1+ swings destroy projectiles.
Risk/reward: you are slow and committed for up to 1 s, but one hit does the work of six.
Feel target: tension → release; the screen should shake.
New core hook: none (uses `held`).

### 3. Parry & Riposte
Fantasy: a duelist; read the enemy, deflect at the right moment and answer with a crushing counter.
Input: tap Attack = **parry-slash**. Its first 10 frames are a parry window; after that it is a small slash.
Frame data: parry window 0–9 · slash 6/4/14 (total 24 frames) · riposte 3/5/14 (poise 10: it always breaks).
Damage / poise / knockback: slash 1; riposte 5 (crit), big knockback, hit-stop 12, shake 7.
On a successful parry: a 10-frame freeze, a ring and a "ting", the enemy is staggered for 80 frames, the parry recovery is cancelled and your next Attack within 45 frames (a white bar under you) is the **riposte**. A parried projectile is **reflected** (3 damage).
Cancel rules: no dodge during the parry window (that is the commitment); dodge-cancel after frame 10. During the window the slash does not destroy shots, so a shot is always parried, not lost.
vs. Brute: the main way to fight it. vs. Spitter: reflect its shots.
Risk/reward: a wrong guess leaves you open for 14 frames; a good read gives the strongest hit in the lab.
Feel target: "TING!" — a crisp freeze, then a satisfying counter.
New core hook: `onPlayerHitBy` (the mechanic can claim an incoming enemy hit).

### 4. Dash Strike
Fantasy: a blur; you flash through enemies and cut everything in your path.
Input: tap Attack = a dash attack in the facing direction; hold Up for a rising diagonal dash.
Frame data: 5 frames wind-up, 13 frames dash (12 px/frame), 12 frames recovery. 22 frames cooldown (10 when the dash hit something), shown as a bar under the player; a press during the cooldown stays buffered for 8 frames.
Damage / poise / knockback: 2 per enemy passed (+2 poise on an enemy in its wind-up, swing or recovery), hit-stop 4 per hit, knockback backwards (away from where you end up).
Cancel rules: **i-frames during the whole dash**, so it is also an evasive move. No dodge during the dash itself; dodge-cancel in the recovery. In the air, once per jump, but a hit gives the air dash back.
vs. Brute: dash **through** its swing to its back. vs. Spitter: close the distance in one move; the i-frames take you through its projectile (the dash does not destroy it).
Risk/reward: the recovery behind the enemy is the risk. The cooldown stops spam.
Feel target: speed and afterimages; "zip—slash".
New core hook: none.

### 5. Boomerang Blade
Fantasy: you throw your blade, it comes back, and you control the space in between.
Input: tap Attack = throw (hold Up to throw upwards). While the blade is out, tap Attack = **recall** (it flies straight back, faster, 2 damage). A press in the blade's first 10 frames is ignored (a double-tap does not waste the throw). A **recall** never re-hits an enemy the blade hit in the last 16 frames, and after a catch you wait 10 frames before the next throw.
Frame data: throw 4/–/8. The blade flies out for 22 frames, then curves back to you. You catch it automatically.
Damage / poise / knockback: 1 on the way out, 1 on the way back, recall 2. Hit-stop 3, sparks on every hit, shake 2 on a recall hit, a ring around you when you catch the blade. It hits each enemy once per direction.
Cancel rules: you can move, jump and dodge freely while the blade is out; you cannot attack again until you catch it. **Recall works from any state**, also mid-roll or while hurt.
New core hook: `onAttackAnyState`.
vs. Brute: hit it from range, then pull the blade back through it while you dodge away. vs. Spitter: the blade destroys projectiles.
Risk/reward: without the blade you have no attack; a missed throw costs time. Hitting with both directions is the skill.
Feel target: spatial and tactical; "throw, dance, recall".
Also uses `worldUpdate` (the blade is its own object in the world).
