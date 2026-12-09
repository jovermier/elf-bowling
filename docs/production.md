# Art, animation and audio production

## Approve one complete performance first

Use Pip, the union rep, as the production sample. When his clipboard line is selected at the start of a throw, Pip raises his clipboard, stamps the form and sends the paper fluttering toward the caption in Elf Cam. His caption reads “Filed under falling objects.” The shipped take uses Pip’s brisk union-rep delivery. The prototype reveals the clipboard at 120 ms, plays the stamp sound and caption at 320 ms, and releases the sheet at 500 ms. Cut to the hit pose immediately if the actual ball arrives earlier. Listen and watch in a live throw with all ten characters at their projected sizes before ordering the rest.

The prototype landscape, palette swaps and synthesized tones establish scale and timing. The production pass should deliver distinctive silhouettes, facial acting, Foley, additional performances and music. The GDD's 30% bowling / 70% personality is an experience target. Track actual artist and sound hours separately from engineering.

## Asset inventory and contracts

| Batch            | Planned source and runtime deliverables                                                                                                                                                                        | Review at delivery                                                                                                                        |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Environment      | One shared winter backdrop framed for a 320 × 432 lane and a 320 × 432 close-up with sky, ridges, tree line, workshop, flat ice, gutters and foreground banks. Bake static layers. Keep moving props separate. | Rack and release arrows stay readable over every layer at phone width.                                                                    |
| Elf baseline     | One reusable rig/template with ten costume and face treatments. Each needs idle, entrance, anticipation, direct hit, indirect hit and settle. Share compatible timing and body poses.                          | A silhouette, prop or posture distinguishes each elf even when colors are removed. Feet register to the same rack anchor.                 |
| Bowler           | Five-frame Santa bowling sprite. Anchor the release mitten to the locked lamp and show the ball as it leaves his hand.                                                                                         | The release sound and actor reactions track the simulated delivery in both views.                                                         |
| Signature comedy | Start with the 24 beats below. Reuse baseline motion, props and audio where they read. A different spoken take of the same beat counts as a variant.                                                           | Every credited beat has a recognizable setup or payoff and a tested trigger.                                                              |
| Audio            | One looping original music bed, separate release/roll/impact/gutter/spare/strike cues, hat/prop accents and at least one auditioned short take per personality.                                                | Playback works after first gesture on mobile Safari. Caption, music ducking, independent music/effects controls and master mute all work. |

Draw layered pixel sources in Aseprite, LibreSprite or equivalent. Edit the shared atlas at `src/assets/elves.png`. Each of its ten rows holds one character in eight 64 × 80 cells. The first six show rest, blink, wave, startled, peek and moon. The final two contain the detached head and the body with an empty collar, both registered to the rest pose. Align feet to (32, 78) in each cell, measured from the top left. Keep the face inside the 55 × 55 portrait crop beginning at (5, 0) in the rest pose. Preserve the hat and coat swatches defined in `src/elf-sprites.ts` so catalog colors still apply. Preview at the front and back of the rack and in Elf Cam. Place oversized props using their own anchor offsets. Author shared loops at 6–10 fps, impact accents at 12–16 fps, record durations per frame, and hold the clearest silhouette on the punchline. Archive editable source and export a lossless PNG atlas with pixel rectangles. Disable smoothing and trim only when pivot offsets survive export. Keep idle, approach, hit, recovery and down states explicit so replacing a sprite cannot stand a fallen pin up.

Keep a clean dry master and trim dead air. Export every game sound, including music, dialogue and effects, as a mono WAV with 11,025 samples per second and signed 16-bit little-endian PCM (176.4 kb/s of audio). For a single source file, use `ffmpeg -i take.wav -ar 11025 -ac 1 -c:a pcm_s16le game-take.wav`. Check loop seams in decoded audio and audition with effects on a phone speaker. Measure shipped bytes. Favor a few strong takes over loading every variation up front. Write captions from the approved take. Keep one voice active, duck music under it, cap simultaneous impact effects and stop looped rolling audio on settle, pause or restart.

Use stable keys such as `pip.clipboard`, `pip.falling-objects.01` and `sfx.stamp`. The handoff records actor, beat ID, frames/timing, pivot, trigger, caption, clip duration and loudness review, source path, export path, creator, rights and credit text. Keep editable source outside the published asset directory. For the font license currently shipped, see public/fonts/OFL.txt. Credit original or licensed contributions in the MVP credits screen. Obtain voice-use permission and check music, sound library, font and logo rights before release.

The winter backdrop is painted once at twice the camera’s design resolution. Both views use the same bulb artwork for the suspended strings. Keep the dark socket, tapered glass and highlight readable against snow and the tunnel. The six 20 × 20 release-lamp cells use eight silhouette steps per side. Their three columns show resting, single and paired states. The second row carries the gutter stripes.

## Rendering elf dialogue

The 200 opening gags use ElevenLabs English character voices, rendered in production and shipped as local PCM WAVs. Each line has one speaker, a caption and a short reaction. New takes use the same library voice ID and the model `eleven_v4` so the character stays recognizable across updates.

| Elf    | ElevenLabs library voice | Voice ID               | Delivery      |
| ------ | ------------------------ | ---------------------- | ------------- |
| Pip    | Grimblewood Thornwhisker | `ouL9IsyrSnUkCmfnD02u` | crisp         |
| Wicks  | Elowen                   | `3bMMFnv44fDwVPsFtKwZ` | defiantly     |
| Kip    | Axel                     | `RIxlkEgVTlW2XuYWyYjL` | sleepily      |
| Gus    | Chuck                    | `mgZYFBDKPJGhiZEAcf4X` | warmly        |
| Midge  | Álfwyn                   | `o7bn7T3k6h58H9hn9j3y` | nervous       |
| Brick  | Fjalar                   | `TLS15X9bCEDl1vGoUK57` | confident     |
| Tilt   | Danny                    | `dSX8MUEljgxrFygPwhF5` | wryly         |
| Fig    | Raqib                    | `gRx74ISftP7DlqpP9fia` | breathless    |
| Tinsel | Minty the Holiday Elf    | `1lXLcaBSLzgfQ2dCVmRt` | mischievously |
| Patch  | Emma                     | `dmWfLQZJq7wNPv9WmtiM` | dryly         |

Edit the caption and reaction in `src/content.json`. For a pickup, render just that line in the elf’s voice. Keep delivery directions out of the caption. For a batch, leave a long pause between lines, cut inside those pauses, and check each cut against its caption. Keep the opening consonant and the end of the punchline. Measure the final exported dialogue with FFmpeg’s loudnorm filter. Target −17 LUFS integrated (within 1 LU), with true peak at or below −2 dBTP, and export to `public/voices/<actor>/<event>.wav`. Test the line on a phone with lane effects enabled. Playback fetches only the selected clip, including on spare attempts.

## Release and lane sounds

The short effects and voices in `src/assets/lane-audio.wav` share a clip index in `lane-audio.json`. The ten scream keys match the cast IDs above. Each entry gives the clip start and length in seconds. The ten release voices play once. Each uses one open vowel from that actor’s recording, stretched offline with pitch-synchronous overlap-add. The actors hold roughly the same note, with Gus and Brick an octave lower. At game pitch each take lasts 3.05 seconds, long enough to cut it at first contact even on a back-row spare. The stamp and raspberry use the same indexed PCM bank. The roll and picket chant loop. Each `chant-<actor>` is that elf’s ElevenLabs take of “We’re on strike!”, with character pitch already applied and a short rest padding the phrase to exactly two seconds. Play the stems at unit speed on one clock. New stems must match the same period so a rack can chant indefinitely without drifting apart. Santa uses Mr. Claus – The Classic Jolly Santa (`uDsPstFWFBUXjIBimV7s`). The roll and ball-to-pin crash use previously rendered ElevenLabs effects. The setter and scraper sounds are synthesized locally with `python3 tools/render-pinsetter.py`. Both motion modes play the machine recordings at 0.8× speed. Spare pickup plays the complete empty and loaded motor strokes in pickup order. Replacing the survivors uses the fresh-rack recording. Both placements share the same seating clack and jaw clicks. Reduced motion plays the same short seating accent for either rack. The 2.04-second `set` recording spans 2.55 seconds in play, seating the rack at 1.175 seconds and opening the jaws before the return stroke. During spare service, play the 2.04-second `grip` recording for pickup, then `clear` for the blade, then `set` for replacement. Each sound starts with its own motion. The 1.8-second `clear` bed plays the blade motor and rubber drag through the forward sweep, then falls silent when the blade reaches the pit. The first pin the blade pushes triggers `blade-contact`. The shared sink animation triggers `pit` as the pile drops behind the ice lip. A reduced-motion clear plays the drop when the pins disappear. Reserve ElevenLabs credits for voice work. Santa’s sheet in `src/assets/santa-bowling.png` has three rows of five 96 × 104 cells. The rows show his delivery, spare cap-tip and two-fisted strike jump. Start the result animation on the same scoring cue as his cheer. Reduced motion holds the cap-raised or fists-up pose.

Our live mixer raises elf pitch and vocal resonances by three to seven semitones per character, and narrows voice bandwidth around 4.85 kHz. The lane effects use a 5.1 kHz cutoff. The Web Audio mixer requests 11,025 Hz and mono output. Web Audio processes samples internally as floating point, and the device can resample for its speakers. Santa keeps his original pitch. Each voice has its own transposition in `src/arcade-audio.ts`. Source clips stay editable at their original rate.

## Proposed launch slate

Each row is one proposed beat. This is a production queue, including planned replacements or expansions for prototype lines. Review workload after the first three finished beats.

| #   | Actor and readable trait  | Trigger      | Action and sound or caption                                                 |
| --- | ------------------------- | ------------ | --------------------------------------------------------------------------- |
| 1   | Pip, clipboard            | Approach     | Stamps the incoming-ball form. Dry stamp and “Filed under falling objects.” |
| 2   | Wicks, rebel with placard | Rack         | Flips TODAY ON STRIKE to STILL ON STRIKE. Cardboard flap.                   |
| 3   | Kip, drooping nightcap    | Idle         | Nods off upright. A snore ends in a tiny bell.                              |
| 4   | Gus, bent back and cane   | Outcome      | Prods the ice. “Used to be uphill both ways.”                               |
| 5   | Midge, oversized mittens  | Approach     | Slowly peeks through one mitten. Glove squeak.                              |
| 6   | Brick, broad stance       | Approach     | Flexes, then puts on a tiny helmet. Metallic ping.                          |
| 7   | Tilt, tilted cap          | Rack         | Checks the horizon with a spirit level. “Lane's crooked.”                   |
| 8   | Fig, scarf over eyes      | Approach     | Opens a thimble-sized umbrella. Soft pop.                                   |
| 9   | Tinsel, cookie in sleeve  | Pre-throw    | Slides a cookie forward. “We could settle this.”                            |
| 10  | Patch, unraveling boot    | Impact       | Boot remains standing as Patch tumbles. Delayed squeak.                     |
| 11  | Pip                       | Strike       | Calls the meeting adjourned. One gavel tap.                                 |
| 12  | Wicks                     | Gutter       | Chalks one for the workers. Chalk scratch.                                  |
| 13  | Kip                       | Impact       | Rolls over without waking. Second snore.                                    |
| 14  | Gus                       | Spare        | Folds his spare pair of trousers. “Knew I'd need these.”                    |
| 15  | Midge and Brick           | Idle duo     | Midge sidesteps behind Brick, who sidesteps in time. Foot shuffles.         |
| 16  | Tilt                      | Indirect hit | Spins to a stop, points the wrong way. “That way, boss.”                    |
| 17  | Fig                       | Pre-throw    | Holds up a paper cutout of himself. Paper rustle.                           |
| 18  | Tinsel and Patch          | Rack duo     | Tinsel pins a kick-me note on Patch's hat. Tape rip.                        |
| 19  | Bowler (off-screen)       | Gutter       | A polishing squeak. “Are you on their side?”                                |
| 20  | Bowler (off-screen)       | Strike       | A premature cheer trails off. Bells and a cough.                            |
| 21  | Bowler (off-screen)       | Release      | An off-screen sneeze follows the release.                                   |
| 22  | Environment               | Rare idle    | Reindeer at the edge holds up a judging card. Single hoof clap.             |
| 23  | Ensemble                  | Rare rack    | Placards rise in a ripple from back to front. Staggered taps.               |
| 24  | Patch                     | Rare outcome | Hat returns from the sky after a suspicious silence. Plop.                  |

First batch uses existing triggers. Add idle, pre-throw and impact hooks at their actual lifecycle boundaries when their first approved beat lands. Duo and rare cues depend on reservations and frequency controls in the [content contract](content-engine.md).

## Capacity and approval

For planning, allow 1–2 artist days and half a sound/editor day per **new signature** from storyboard to integrated review. Shared-pose or caption variants should take substantially less. Ten unique signatures alone can consume 10–20 artist days before baseline animation, lane or revision. Record actual hours for the clipboard gag, one shared-pose gag and one duo. Re-estimate the remaining slate by those three classes, including recording sessions, casting, integration and one revision pass. Cut the least readable beats first while preserving ten identities, a coherent sound mix and the GDD's minimum content range.

Move each beat through script, board, timed animatic, recorded take, export, integrated preview and approval. The designer owns the punchline and trigger, artist the silhouette/timing, audio lead the take/mix, engineer the integration and QA the device/interrupt checks. One person may hold multiple roles. Review with three fresh players after each batch. Log remembered lines, missed setups and irritation from repeats alongside technical defects.
