# Content engine and authoring

## A joke from script to lane

Treat the cast and event catalog as game content. The author supplies a speaker, circumstance, performance and line. The engine knows about triggers, conditions and a few presentation actions. A writer can add a line for an existing performance by editing one JSON array, rendering its voice takes, running the catalog checks and playing the trigger. Physics and score code have no dependency on the catalog.

The playable catalog in `src/content.json` gives each of the ten elves 20 gags. Each combines a short spoken line with a reaction. Write for the half-second after the rack opens, when Santa can still be lining up his shot. A gag can draw on the elf’s work, betray a private worry or heckle Santa directly. It must make sense on the first throw and with that elf standing alone on a spare attempt.

The current gags have equal weight and a 19-throw cooldown. A lone survivor can deliver their whole repertoire before repeating a line.

The character list lives alongside the events. Every fresh rack shuffles the catalog indices across the ten slots. The same mapping drives sprites, props and cue eligibility until that rack clears. Character IDs survive renames. Keep all ten unique. A character record supplies id, display name, role, coat/hat hex colors, a zero-based `spriteRow` in `src/assets/elves.png` and an idle key (bob, sway, doze or peek). Keep the row with its character when reordering the rack. The portrait and both cameras share the same cast sprites. For a new personality in the existing rack, replace one character's definition and update references to that ID.

### Example event

This example reuses Kip's existing art and a registered movement. Append a gag to the events array, export its voice take and run `npm test`. Kip is eligible whenever he stands at the start of a throw.

```json
{
  "id": "lunch-bell",
  "trigger": "turn",
  "actors": ["kip"],
  "weight": 2,
  "cooldown": 3,
  "reaction": "sway",
  "line": "Was that the lunch bell?"
}
```

| Field           | Contract                                                                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id              | Unique stable lowercase ID used for repetition history and QA. Preserve it when editing copy.                                                                             |
| trigger         | `turn` opens once per delivery after the deck is ready, including spare attempts and tenth-frame fill balls.                                                              |
| actors          | Nonempty list of character IDs. Intersect this list with the standing rack at the moment the opening cue fires.                                                           |
| weight          | Positive finite relative likelihood among eligible events on the same trigger. Weight 2 beside weight 1 gives a two-thirds chance. With one candidate its chance is 100%. |
| cooldown        | Prefer other eligible lines for this many subsequent throws. If every standing elf’s line is cooling, use the least recently heard eligible line.                         |
| reaction        | wave, duck, sway or stamp. The presenter plays one short beat for the selected actor. Common idle resumes when its timer expires.                                         |
| durationSeconds | Optional minimum performance time, in seconds. An opening gag also holds through its voice clip. The throw can interrupt any gag.                                         |
| line            | Short, original, single-speaker caption. Keep under 100 characters in the prototype and test at the smallest supported width.                                             |

### Selection and conflicts

1. When aiming opens, start a half-second timer for one opening gag. Pause and Settings freeze it. A quick release cancels the opening line.
2. Choose one weighted line and one of its standing actors. The speaker stays attached to that physical pin for this throw. The voice and caption start together, including the 320 ms stamp beat when Pip uses his clipboard.
3. When “We’re on strike!” wins the opening slot, loop the standing cast’s individual chant recordings until release. Other openings play once. At ball release, stop the chant and commentary, invalidate pending dialogue and hide the caption. Then only elves this shot will knock down join the sustained scream. First contact cuts the chorus off for the pin crash. Full-rack clearing and the next throw clear the previous performance.
4. Open a new slot on each throw, including ball two, fills and replay. A spare attempt draws only from the surviving rack. An empty rack stays silent. Playback never holds the arrows or delays a shot.

### Lane heckles and picket routines

The 20 base gags per elf live in `src/content.json`. Additional situational lines live in `src/taunts.json`. The opening draw favors character gags and individual heckles. “We’re on strike!” has a weight of 3 in a fresh full-rack draw of 98, and sits out the next eight throws after selection. Every picket opening leaves at least three subsequent throws free of picket gags. Solo speakers rotate when multiple elves are standing. A group record names the performers in `chorus` and uses a premixed take in `public/voices/crew/`. Full-rack eligibility ensures those voices are all present.

At settle, the engine can choose one surviving heckler. Deck clearing waits through the audio fetch and playback. Muted, missing or timed-out clips use the caption timing. Missed spares, genuine zero-pin gutters, poor throws and heavy pinfalls have separate pools. A dodge line belongs to the elf who sidestepped. On first-ball contact, a surviving Pip or Brick can deliver a recorded impact line over the pin crash. That line fills the result speech slot. Spare attempts keep their dedicated result taunts. Clearing the rack gives Santa the result audio. The end-of-game dance is a curtain call on the final scorecard.

An undisturbed visit lasts three bowling frames. Frame 1 opens with a clear bank. The rabbit visits in frames 2–4, the frog in 5–7 and the reindeer in 8–10, including tenth-frame fill balls. Each new visitor enters from offscreen during the rack setup. The rabbit bounds in from the left, the frog hops in from the right and the reindeer walks in from the left. The entrance plays once per visit. A miss leaves the visitor on screen through the scorecard and pin reset. A hit ends its visit early. The rabbit and reindeer flee after their hit reactions. A bird carries away the fallen frog. Each departure ends the visit, leaving any spare attempts, fill balls and remaining frames in its slot clear. The next species arrives in its scheduled frame. At the end of its last frame it walks or hops past the edge of the camera before another visitor arrives. Pausing freezes the exit.

On each approach the rabbit or frog waits on the bank for 4.5 seconds before its cue and hop routine. The rabbit taps its hind foot and the frog puffs its throat. The animal signals for about 1.4 seconds, settles, then waits another second before jumping. Once the taps or puff stop, release straight on the next center lamp, about three quarters of a second later, to meet the landing at depth 10. While aiming, the tell repeats from alternating banks. Rendering and collision use the same pose across windup and flight. On contact the rabbit squeaks and tumbles or the frog croaks and splays. The ball keeps rolling. The rabbit bounds off the nearest edge. The frog lies still where the ball hit it. A bird swoops in from the left, pauses to take hold, then flies off the right edge with the frog in its talons.

The reindeer walks up and waits on the left snowbank. It raises its antlers as the lamps pass center heading right. The far-left release comes 1.35 seconds later at normal speed and 2.25 seconds later with reduced motion. An ice lip marks depth 14 in the left gutter. A spot-1 release that reaches it in the gutter springs up into the antlers. The antler knock and snort start at contact. The deer buckles, then gets up and runs off the left edge as the ball settles in the snow. The rack records a miss. An inward aim can save the throw. [DS reindeer encounter](https://www.youtube.com/shorts/EiEaZhmzQVU)

Starting in frame 2, each fresh rack has a 7% chance of the setter catching one randomly chosen elf’s head. It can happen once per match and takes that delivery’s opening gag slot. The clamp stays shut and carries the head into the tunnel. Reduced motion holds a single pose with the head in the jaws. The body still counts as an ordinary pin. Track the character across rack shuffles through the end of the match. Exclude its voice from lines, chants, screams and premixed choruses. Skip rack-wide mooning whenever the headless elf is standing. Replay restores the full cast. Tune the chance and incompatible rack reactions in `content.json` under `pinsetterGag`. Keep scores and release timing independent of these routines.

### First production pack

Extend the catalog as part of the first voiced gag. Author a single static pack containing characters, events, animation definitions, line variants, sound keys and environment assets. Keep version 1 flat and reviewable in Git. Scope IDs to one pack until another environment actually ships. Build-time checks must resolve references before publishing. The runtime consumes the validated records.

| Addition                   | Implement when                  | Required semantics                                                                                                                                                                                                           |
| -------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Multi-frame animation keys | First timed signature animation | Manifest maps a key to image, pixel rectangles, frame durations in ms, pivot and loop/once. Character pose maps select signatures or shared fallback.                                                                        |
| Timed actions              | First prop and voiced line      | A cue can schedule pose, caption, voice, SFX or prop at offsets from cue start. Define an end time and cleanup. Restrict actions to this vocabulary. No code strings in JSON.                                                |
| Line variants and audio    | First voice take                | Bundle text and optional clip ID in one variant. Sample from recent-unused variants within an event. Missing audio preserves text.                                                                                           |
| Frequency and rarity       | First multi-game tuning pass    | Apply one configurable occurrence chance per trigger before the weighted draw. Record an explicit silent outcome. Start around 1-in-3 approaches and 1-in-2 results. Tune weights inside that budget.                        |
| Conditions and conflicts   | First duo or prop gag           | Add optional partner, minimum standing count and necessary outcome/actor state. Reserve participants and one speech slot atomically. Cancel idle/approach on impact, release reservations on cancel, completion and restart. |
| Rare appearances           | Content expansion batch         | Group variants of the same gag into one repetition family. Use cooldowns plus game-scoped max uses for rarities. Log local seeded previews so QA can reproduce them.                                                         |

Give score feedback and physical impacts priority over commentary, then results over approach, then approach over idle. Silent animation may coexist with speech on another actor if neither needs the same actor or prop. MVP comedy runs on presentation time and never pauses an input window. Do not delay release for a voice line. For a missing optional sheet, use the baseline pose and log the missing key during development.

### Handoff and acceptance

A content change includes the affected records, source and optimized assets, credits/rights entry, intended frame window, actual byte cost, and a reproducible trigger setup. Unit-test empty pools, stale IDs, boundary weights, cooldown expiry and reset. During preview, force each new cue in a local fixture or seeded test, then restore production weights. Watch with sound, muted, reduced motion, and at phone size. Sign off when the joke reads on the lane, leaves the next action usable, and an identical throw produces the same pinfall with the cue enabled and disabled.
