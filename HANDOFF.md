# Visit Baarah: handoff

www.visitbaarah.com, a guide to HA. Baarah, Maldives. Next.js 16, TypeScript, three.js, Drizzle, Neon, Vercel. Repository: ahmedsaamih/visitbaarah (public).
**This page is enough to start.** Details, only when needed: [docs/ISLAND.md](docs/ISLAND.md) (3D homepage) and [docs/SITE.md](docs/SITE.md) (admin, database, deployment, end-to-end test).

## Where things stand (26 Dec 2026)

| Branch | What | State |
|---|---|---|
| `main` | The live site | Untouched on purpose: "keep the live as is for now, we are still building it" |
| `text-reveal` | New look for the homepage: **all current work is here** | Pushed. The owner checks it on their iPhone |

Private preview of `text-reveal` (Vercel login, **live database**: no test bookings or messages): https://visitbaarah-git-text-reveal-ahmedsaamihs-projects.vercel.app

**The idea:** white text boxes are being replaced. At each place an object lights up, the view tears open from it with a sparkling edge into another mood of the same place, and the text stands still inside, without a box. Reference: https://shader.se. The owner loves the mosque's version.

**Done on `text-reveal`:** old mosque (minaret, dusk), Kalhuohfummi (hull, old photograph), mangroves (a real mangrove lifts out of the forest and turns), night with village lights at the end; real palms, frangipani, pandanus and bananas; trees no longer pop or shrink; fast swipes can't skip an opening; the camera leaves a place gently.

## To do, in this order

1. **Hear from the owner** about the last round. They reported missing text boxes and a jump to the end of the page; the cause was the page running ahead of the slowed camera. Fixed 26 Dec, **to be confirmed on their iPhone**: are the boxes back, does swiping feel right (or too heavy: `LEAD`, `PACE`, `SPEED` in Flight.tsx), do the trees change unnoticed, is it smooth at the mosque and mangroves?
2. **The remaining seven places** still have the old boxes. Asked the owner, no answer yet. Send a short plan first. Proposed:
   - Harbour: from the arriving speedboat, into clear deep turquoise. Its three steps and price list are long; the list can open from a button.
   - The people: from a house, into a warm evening with lit windows. The cards of places to stay are too long for one screen.
   - Kamanaa Magu: from the road, into golden late afternoon.
   - Wetland: from a mangrove's roots (reuse the model close up), into pale morning mist.
   - Reef: from the turtle, into deep blue with light beams.
   - Dhigu Baiypen: from the long table, bright and festive.
   - Koadi Kendun: from the drummers, evening, the edge pulsing like a drum.
   - How: `<Stop told>` in `app/page.tsx` + an entry in `OPENINGS` (`components/island/opening.ts`) + a glow shape in `world.ts`.
3. **Beach pine:** a few near the beaches. Waiting for the owner to download "Forest Sheoak" (CC BY, https://sketchfab.com/3d-models/none-367bb672dc6742a5809534c82f952f9c) as GLB, 1K. Their first pine can't be used (licence, and it's a conifer).
4. **Confirm with the owner:** is the "hidden lagoon" the small one alone in the western arm? Coordinates of the other mosques, for frangipani there. Both are set in `scripts/island/plants/place.mjs`.
5. **When the owner says "promote":** merge `text-reveal` into `main` and push. It also fixes the rough auto scroll that is live now.
6. Later: faster loading, laptop Chrome.

**For the owner:** add `PLUNK_API_KEY` and `TELEGRAM_BOT_TOKEN` in Vercel (until then bookings and messages show only in the admin); read the waiting inquiry; set Kaaminee Stay to Guesthouse; confirm the rights to the hero photo; test a photo upload from a phone.

## The owner's rules

- **Send a short plan and wait for a yes** before changing anything. An example or link is an idea, not an order.
- **Push only when told**, each time. `main` deploys to the live site. For the private preview, push only `text-reveal`.
- **Check sources** for religion, customs and history; the owner's word on Baarah comes first. Koadi Kendun is an event, never "a decorated pole". There are only two Eids.
- **Effects never on the words**: text stays sharp, still and readable. No long waits; the whole tour takes about 90 seconds.
- **Don't change the camera's viewing angles** without asking.
- Use only models whose licence allows sharing (CC BY, CC0), and credit them at the end of `app/page.tsx`.
- Never delete the Playwright Docker image or other big downloads without asking. One heavy job at a time, tests under a memory cap: this PC also runs the house.
- Say plainly what was not tested. Only the owner can judge smoothness on a real phone.
- Replies: short, simple words, bullets.

## Working on it

```
git checkout text-reveal
bash scripts/island/check/setup.sh        # test site with a throwaway database: http://192.168.100.39:3111 (home Wi-Fi)
cd /tmp/iw                                # the test tools, rebuilt by setup.sh
bash eng.sh flow.mjs webkit               # links, menu, headings; also with chromium
bash eng.sh real.mjs webkit               # finger swipes: every text shown, no jumps. Run it after any scroll change
T=290 bash eng.sh auto.mjs webkit 390x844 # auto scroll, with times
bash eng.sh mid.mjs webkit 390x844 mosque 0.2 0.5 1   # pictures of an opening, in /tmp/iw/out
fuser -k 3111/tcp 55432/tcp               # stop the test site afterwards
```

Before every push: `npx tsc --noEmit`, `npx eslint components app`, and a build in a fresh clone (`git clone . /tmp/clean`, copy `node_modules`, `. /tmp/pt/env.sh`, `npx next build`).
The trees' original GLB files are the owner's uploads in `~/.claude/uploads/`. `/tmp` is wiped on restart.

**At the end of every round:** update "Where things stand" and "To do" here, and put details in `docs/`. Keep this page short.
