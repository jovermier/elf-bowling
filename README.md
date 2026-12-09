# Elves on Strike!

A static browser bowling game about a labor dispute at the North Pole. The playable prototype starts directly on the ice lane. Set the throw direction with the aim slider, its nudge buttons or the arrow keys. Watch the 15 arrows light up across the ice. Click the lane, press **Bowl**, or tap Space to bowl from the lit position. With centered aim the ball goes straight up the lane from that spot. Watch the rack in the live Elf Cam, then choose **Next throw** in the throw controls.

## Run the prototype

Use Node 26 and npm. With nvm, run `nvm install` and `nvm use` from the checkout.

```sh
npm ci
npm run dev
```

Vite binds to `0.0.0.0:3000` and fails if the port is occupied. Open [the Coder app](https://app--elf-bowling--jovermier-apps.jovermier.innovativeprospects.com/) or [localhost](http://localhost:3000/). The **Field Guide** tab serves these implementation documents alongside the game.

## Implementation field guide

| When you are working on…                                         | Start here                                     |
| ---------------------------------------------------------------- | ---------------------------------------------- |
| Product intent, audience and full feature list                   | [Original GDD](GDD.md)                         |
| MVP boundary, technology choices, module ownership and data flow | [Architecture](docs/architecture.md)           |
| Controls, simulation, scoring, HUD and lifecycle                 | [Gameplay](docs/gameplay.md)                   |
| Adding an elf, joke, reaction or content pack                    | [Content engine](docs/content-engine.md)       |
| Commissioning sprites, voice, music and sound effects            | [Art and audio production](docs/production.md) |
| Picking the next task, sequencing people and estimating effort   | [Delivery plan](docs/delivery.md)              |
| Verifying a build, deploying it, and recovering a release        | [QA and release](docs/release.md)              |

## Current build

Ten frames, tenth-frame fill balls, a between-throw scorecard, chained collisions, ten configurable cast entries, 200 captioned and voiced gags (20 per elf), situational voiced taunts and picket chants, six 64 × 80 poses per elf, Santa’s release animation and a retro lane sound mix are playable. Best score and audio preferences use local storage with an in-memory fallback. A clean checkout includes all resources the prototype needs.

Production character sheets, music, additional signature animations, the title/results menu flow and release-device signoff are upcoming work. Pip’s voiced clipboard gag is ready for playtesting. See the [delivery plan](docs/delivery.md).

## Project checks

```sh
npm run format        # Apply Oxfmt
npm run format:check  # Check formatting without editing files
npm run lint          # Run Oxlint with warnings treated as errors
npm test              # Run scoring, simulation and content checks
npm run build         # Type-check and build the static site in dist/
npm run check         # Run all read-only checks and the production build
```

Direct npm dependencies are pinned to the registry's latest stable tags at adoption. Commit the lockfile and use `npm ci` for repeatable builds. Use the version refresh procedure in [QA and release](docs/release.md) when updating them.
