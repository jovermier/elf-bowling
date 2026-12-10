# QA and release

## Local verification

Use Node 26 as pinned in .nvmrc and the committed lockfile. Run from the repository root.

```sh
npm ci
npm run check
npm run dev
```

The combined check runs Oxfmt in check mode, Oxlint, Node tests and TypeScript/Vite production build. Use `npm run format` to apply formatting. The original GDD, prompt, lockfile, third-party fonts and generated output are excluded from formatting. Review dependency updates by checking latest registry tags with `npm outdated`. Update direct dependencies using `npm install --save-exact <package>@latest` (add `-D` for dev dependencies), commit manifest and lockfile together and rerun the entire gate. The game route includes no Markdown parser payload. Guide dependencies belong to its separate entry.

The development server binds all interfaces on port 3000. The exact Coder proxy hostname is allowlisted in vite.config.js. For a production smoke test, stop the dev process, run `npm run build` then `npm run preview` on the same port. If it is occupied, identify which process owns it before stopping it. Both commands use strictPort. A different listening port would leave Coder pointing to the wrong service.

## Automated regression matrix

| Surface              | Cases and expected results                                                                                                                                                                                                                          |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ledger               | Twenty misses → 0. Ten frames of nine then miss → 90. All 5/spare plus 5 → 150. Twelve strikes → 300. Mixed textbook game → 167. Unresolved bonuses display no cumulative total.                                                                    |
| Tenth                | Open ends after two. Spare earns one full rack. Strike + partial leaves survivors. Double earns a fresh rack. Strike + miss + clear marks X – /. A roll after game end fails.                                                                       |
| Illegal input        | Reject negative, fractional or excessive counts before mutating the ledger. A second ball cannot knock down more than remain.                                                                                                                       |
| Simulation           | Identical rack, aim and release position yields identical fallen IDs. An outward throw from the edge gutters and cannot re-enter play. Retained downed pins cannot score twice. Verify a chain strike is achievable.                                |
| Content              | Unique IDs, ten personalities, valid palette/pose keys, resolvable actors, known trigger, positive weight, integer cooldown and caption. An empty pool is safe. Test selection boundaries and eligible actor filtering with injected random values. |
| Production additions | Extend checks for manifest references, valid frame rectangles/pivots, cue duration/offsets, captions, missing optional media, conflict cleanup and no effect of event selection on scoring. Add at first atlas/timeline handoff.                    |

## Release acceptance runs

Perform these on the **production bundle**. Record build identifier, device, browser version, input method, observed result and defects. Automated Chromium smoke tests complement the real-device runs.

| Test environment                                             | Playthrough and checks                                                                                                                                                                                                                                        |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Current Chrome, Edge and Firefox on desktop, Safari on macOS | Complete ten frames using keyboard only, then mouse. Check synchronized lane and close-up views, between-throw sheets, bonus fills, pause during the arrow sweep and flight, tab away/back, focus on settings close, results and replay.                      |
| Real iPhone/Safari, mid-range Android/Chrome and a tablet    | Cold start in portrait. Aim with a thumb, release, rotate during a throw, change volume, resume after switching apps. Check touch targets, scroll, audio unlock and scorecard legibility.                                                                     |
| Accessibility and device loss                                | Mute, lower effects and music independently, enable system reduced motion, zoom to 200%, tab through controls, listen to the outcome status with a screen reader. Deny storage, corrupt stored JSON and reload. Core play and readable captions must survive. |
| Comedy soak                                                  | Force each beat in development, then play normal-weight games. Log IDs, actors, cooldowns and overlaps. Demand cleanup after interruption, silence when nothing qualifies and legal pin counts after every animation.                                         |
| First visit and replay                                       | Watch five uncoached players. Record time to first shot, whether they can aim at a remaining pin, recognized personalities, funniest and most repetitive beats, and whether they replay voluntarily. Fix failed interactions and re-test.                     |

## Performance budget

Targets from the GDD are under 5 MB compressed initial transfer, approximately three seconds to playable, 60 fps desktop and at least 30 fps mobile. Start the production budget at 0.5 MB code/styles/fonts, 2 MB core images, 1 MB essential audio and 1.5 MB reserve. Lazy-load rare poses, alternate VO and music after the first playable frame. Revise the split with measured assets. Keep an explicit margin below the 5 MB target.

Test with an empty cache on typical broadband (record bandwidth, throttling and RTT; use 20 Mbps/60 ms as a reproducible starting profile). Time navigation to enabled aim/throw and first drawn rack. Count transferred compressed bytes in the network panel at that point. Measure frame time during a full-rack hit with sound and animations, on a representative laptop and phone. Track median and p95 against roughly 16.7 ms desktop and 33.3 ms mobile. Repeat with warm cache and document any degraded path. The generated bundle sizes alone cannot certify these targets.

## Static publication and rollback

1. Push to `main` to deploy to the Jovermier Coolify application `elves-on-strike`. Its signed GitHub webhook starts the production Dockerfile build with Node 26. The build runs `npm ci` and `npm run check`, then serves `dist/`. Compare the deployed [revision](https://elves-on-strike.jovermier.innovativeprospects.com/revision.txt) with the full Git commit SHA. The Coder workspace remains the development environment.
2. Publish a preview build. Open the root and /guide.html by direct navigation. Verify hashed scripts/styles, the font and license load from the same origin. Run one game through results and replay. Verify the browser makes no external gameplay requests. Apply equivalent preview checks to the Coder build on port 3000.
3. Revalidate HTML on each navigation and use long-lived immutable caching on content-hashed assets. Use short caching for stable public paths such as /fonts or version them when changing bytes. CDN compression and cache hits keep seasonal traffic inexpensive. Estimate transfer as cold visits × cold bytes plus uncached expansion assets and check the host's current plan limits before launch.
4. Promote the tested build atomically and retain the preceding artifact/deployment. Record release ID, manifest version, credits audit and tested browser set. On regressions restore the previous deployment as a unit, then check both entry pages and a throw. Keep storage readers tolerant of unknown versions. Never require players to clear their best score to recover.

Ship the first release with local play and no tracking or ad requests. Optional business integrations get a separate design and privacy review after validation. The public launch gate includes the working title/domain check and a ledger for art, code, music, sound and voice rights.
