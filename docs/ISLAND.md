# The 3D island: details

Open this only for the part you are working on. The state of things and the to-do list are in `../HANDOFF.md`.

## Files
| File | What it does |
|---|---|
| `components/island/spots.ts` | Every stop: position (metres from the island's middle, x east, z south), camera angle, height, distance, light |
| `components/island/Flight.tsx` | Ties the page's scroll to the camera; clicked flights, place names, arrows, small map |
| `components/island/world.ts` | The 3D scene: ground, trees, houses, boats, both Eids, quality levels, camera path |
| `components/island/opening.ts` | The openings: from which object, into which mood (`OPENINGS`), edge, dusk, old photo, night |
| `components/island/hero.ts` | The mangrove that lifts out of the forest |
| `scripts/island/mangrove/`, `palm/`, `plants/` | Sources, licences and slimming of the real trees; `plants/place.mjs` decides where they stand |
| `components/island/shaders.ts` | The look: water, waves, wind, light, underwater |
| `components/island/shapes.ts`, `trees.ts`, `people.ts`, `reef.ts` | Hand-built shapes: jetties, mosque, Kalhuohfummi's hull; trees; people and Maali; the reef dive |
| `components/island/boats.ts` | Fishing dhoni, passenger dhoni, speedboat (built after photos), loader for the sport fishing boat |
| `app/page.tsx`, `components/island/Stop.tsx` | The stops' text and order |
| `public/island/` | Files the scene loads. Made by the scripts below, do not edit by hand |
| `scripts/island/fetch.mjs`, `bake.mjs` | Download satellite, street and house data, then make the ground, trees and houses |
| `scripts/island/reef/` | Sources, licences and slimming of the sea animals and corals |
| `scripts/island/boat/` | Source, licence and slimming of the sport fishing boat (`boat.bin`) |
| `scripts/island/check/` | Test tools (below) |

## The openings and the new trees (branch `text-reveal`)
- **Why:** the white boxes scroll like a teleprompter, look out of place and shake on the owner's iPhone. The owner wants a UI that makes people curious.
- **The reference is https://shader.se** (screen recording from the owner): a point of light tears open with a ragged, sparkling edge, the next scene and its words are already inside. Follow the scroll both ways. Not the same colours, and it need not be a box.
- **The owner loves the mosque's opening** ("even better than I imagined"). Changes asked on 26 Dec, all built: never close it again (text and mood fade back to daylight), start from an object instead of a bright circle, a different mood per place, night at the end.
- **Step 1 (built, waiting for the owner):** mosque from the minaret into dusk; Kalhuohfummi from the half-built hull into an old photograph; mangroves: a tree lifts out of the forest and turns beside the text while scrolling (the camera angle stays); the last view turns to night with the village lights on.
- **Step 2 (planned, send a plan first):** harbour from the speedboat into deep turquoise; the people from a house into a warm evening; Kamanaa Magu from the road into golden afternoon; wetland from a Rhizophora mucronata into morning mist; reef from the turtle into light beams; Dhigu Baiypen from the long table, festive; Koadi Kendun from the drummers, the edge pulsing. These stops still have the old boxes.
- **The mangrove tree** is a real Rhizophora model the owner downloaded (scripts/island/mangrove/, slimmed from 365,000 to about 60,000 triangles, loads after the island). A hand-built Bruguiera was rejected: "looks like a chilli tree". The owner's photos show stilt roots standing in water and a full round crown. The original GLB was only in /tmp/rhiz; ask the owner to download it again if it has to be baked anew.
- **Coconut palm:** the palms close to the camera are a real model the owner sent (evolveduk, CC BY; scripts/island/palm/, 592 triangles, 95 KB, `realPalm` in trees.ts). Distant palms are a light version of the same model (83 triangles). If the file doesn't load, the hand-built close palm is used.
- **Page and camera move together (26 Dec):** people swipe fast and skipped the openings. Swipes and the wheel are taken over (`steer`, `take` in Flight.tsx) and move the page at the camera's pace, at most `LEAD` ahead; a hard swipe carries on for about one place. The camera waits at every told stop until the opening has played (`HOLD`). Keys, links, the scroll bar and screen readers scroll as usual and the camera follows; long jumps fly straight there. **Don't let the page run free ahead of a slow camera:** that hid all text boxes and jumped to the end (found by the owner; the old test swiped the wrong way and missed it).
- **Trees changing from light to detailed (owner saw them "grow and shrink"):** never scale trees in or out. Both versions stand still and cross-fade; distant palms are made from the same model as the close ones; every tree has one fixed rank (`rankOf`, carried in the instance matrix) so that both versions leave out the same trees.
- **More real trees from the owner (26 Dec, scripts/island/plants/):** 10 frangipani around the old mosque, about 580 pandanus on both banks of the mangrove lagoons plus 9 at the hidden lagoon, 26 banana patches in the forest. `place.mjs` turns existing trees in `placements.bin` into these, so positions and painted shadows stay; run it again after every `scripts/island/bake.mjs`. Detailed only within 130 m of the camera (`plantNear` in world.ts), as the owner asked.
- **To confirm with the owner:** "hidden lagoon" is taken to be the small one alone in the western arm (x -866, z 136; `HIDDEN` in place.mjs). The other mosques' positions are unknown (`FRANGIPANI` in place.mjs has only the old one).
- **Pine NOT used:** the owner's "Pine Tree (FBX 4K)" has the Sketchfab Standard licence, which forbids making the model available as a file, and this repository is public; it is also a conifer like a Christmas tree. The Maldivian beach pine is Casuarina equisetifolia. Suggested instead: "Forest Sheoak" by revenorror (CC BY, sketchfab 367bb672dc6742a5809534c82f952f9c), a close relative. A few, near the beaches.
- **Mangrove species are the owner's word** (Bruguiera gymnorrhiza, Rhizophora mucronata). Surveys of Baarah disagree about which Bruguiera grows there. The page doesn't name them.
- **The night had disappeared by accident:** it belonged to the north beach stop, which vanished from the live site when the Eid entry was filtered out of "Island events".
- **Rejected on 26 Dec:** a wave over the harbour text ("looks like a mistake"), burning paper ("help box of an RPG game"; it was only an example), blurry underwater text (unreadable), and waits that were too long. Effects belong on the edge and the scene, never on the words.
- **How:** `components/island/opening.ts`, `OPENINGS` says what each stop opens from and into. Layers over the finished 3D picture: mood (multiplies) and light (adds). Sepia needs the picture's own brightness, so it is done in every material (`aged` in shaders.ts). `hero.ts` loads and draws the mangrove tree. It plays by itself on arrival (`open` in Flight.tsx). `<Stop clear>`: scrolls as usual but without a box (last stop). The words are normal page text, cut to the same outline with `clip-path`. `<Stop told>` turns it on; the section's height is only reading time. Opens in about a second at most speed. Reduced motion: dusk and text without the edge. Without 3D: the old box.
- **Check:** `bash eng.sh mid.mjs webkit 390x844 mosque 0.2 0.5 1` holds the opening at given sizes (0.2 the object is lit, 1 open). `bash eng.sh end.mjs webkit 390x844` shows the night ending.
- The live site was left as it is on purpose ("we are still building it"); its auto scroll is rough on the owner's iPhone. The pixel-carrying fix made that worse and is removed on this branch.

- **Leaving a stop (owner, 26 Dec: "camera flies off too fast"):** the camera starts from rest and gathers speed over more than half of the flight (`smooth` in world.ts); after a swipe a flight takes about 2 seconds (`SPEED`) and speeds up gently (`PUSH`, Flight.tsx). `bash eng.sh exit.mjs webkit mosque` prints how fast the picture moves: it should start near 0.

## Decisions and why
- **Data:** ground from Copernicus Sentinel-2 (10 m pixels, so close-up detail is invented), streets and jetties from OpenStreetMap, 932 real house outlines from Google Open Buildings (CC BY 4.0). All credited on the page. Google Earth pictures are not allowed.
- **House and village look** follows photos on maldivesvirtualtour.com, used only as reference.
- **Stops, in order:** sky, harbour, village ("The people"), Kamanaa Magu, old mosque, Kalhuohfummi's building site, mangrove lagoons, wetland, reef, Dhigu Baiypen, Koadi, north beach (only when the admin has tours, food, photos or reviews), leaving.
- **From the owner:** positions of Kamanaa Magu, the mosque and the ship site; Eid al-Adha has Dhigu Baiypen by the old jetty, Koadi Kendun and Bodu Beru by the new jetty (the page says only "Eid", see below), about 90% of residents join; no Bodu Mas on Baarah; no Rehendhi Khadeeja stop; Hanimaadhoo is 10 minutes by boat.
- **Trees** change from light to detailed once, at a fixed distance, by fading. Earlier versions flickered.
- **Quality** is chosen in the first seconds and only ever goes down (`measure()` in world.ts). Switching back and forth caused stutter.
- **The ground is a grid**, not one huge sheet: a single sheet was imprecise and swallowed feet and shadows.
- **Still mode** (animations off) draws only when something changes: after late loading, force a redraw (`seen = -1`).
- **Mangrove lagoons are still water:** no waves there.
- **Flights:** the camera starts from rest, rises, crosses, then comes down; long flights get more scrolling (`flight()` in Stop.tsx) and more seconds when clicked. The owner found fast, sudden departures unpleasant.
- **Camera angles:** a version where the camera only ever turned one way around the island (commit `b5a46ae`) was tried and rejected; the owner preferred the earlier angles (`d7b80de`), which are back. Don't change the viewing angles without asking.
- **Reef balance (owner's wish):** fewer small fish, big close sharks, turtles more than half the size of the mantas.
- **Reef on phones** has its own arrangement: a phone sees a strip about 9 m wide, so corals and shoals are gathered there and the view looks a little higher.
- **Only two Eids exist.** Each has its own stop. Culture entries from the admin that mention Eid are filtered out of "Island events" (north beach stop), or they look like a third Eid; the live admin has one, "Eid Celebrations".
- **Eid names:** Eid al-Adha and Eid al-Fitr are the primary names (owner's wish). The local names Bodu Eid and Kuda Eid are not on the page: the owner said Bodu Eid is al-Fitr, but Wikipedia's Maldives holiday list, Maldives Insider and others say Bodu Eid is al-Adha and Kuda Eid is al-Fitr. Ask before adding them.
- **Koadi Kendun is an event.** The owner: name it, never explain it as a decorated pole; Maldivians know it. Eid customs differ by island and atoll, so reports from other atolls prove nothing about Baarah. The heading says only "Eid"; name a specific Eid only if the owner does.
- **Boats (owner's wish):** few, blue with a soft, slightly grey white. Six: two speedboats (one arrives with the visitor), two sport fishing boats, a fishing dhoni and a passenger dhoni. The old sailing ship was removed (too big); Kalhuohfummi's half-built hull on the beach stays. A more detailed navy sport boat (sketchfab d0a524da…) needs a Sketchfab login to download; the owner may send it.
- **Auto scroll (owner's wish):** starts 3 s after the island is up, about 90 s to the end, lets go at any scroll, touch or key and goes on from there 4 s later. It waits for the menu, keyboard focus, selected text, the pause button and clicked flights; off for reduced motion and without 3D. Reading time follows the number of words, flying time the distance (`readTime`, `flyTime` in Flight.tsx). It ends with the last text box in full view, not at the footer. **iPhone Safari reports the scroll position late**: never treat a small difference between `scrollY` and the tour's own position as a person scrolling (it got stuck on the owner's phone); touches, wheel and keys decide. Browsers scroll in whole pixels, which shook at slow speed, so the text boxes carry the rest of each pixel (`carry` in Flight.tsx).
- **Back to top** (last stop and homepage footer) cuts to the opening view behind a short fade: no scrolling back, no reverse flight.
- **Flying is about 78% of the page's scroll length** (measured 26 Dec), so one steady speed would mostly show travel. The longest flights are mangroves > wetland > reef > Eid beach.
- **Check sources** for anything about religion, customs or history before writing it.
- Maali faces are plain on purpose, so they don't look like caricatures.

## Checking changes
`setup.sh` puts the tools in `/tmp/iw`; run the `bash …` commands below from there. All run under a memory cap: an uncapped 3D test once used up the whole PC's memory, which also runs Jarvis and Home Assistant.
- `bash go.sh 1600x900 8` draws stop number 8 (counting from 0) to `out/1600-8.png`; `390x780` for a phone.
- `bash gocam.sh name,x,y,z,turn,tilt,far,time` draws any view to `out/cam-name.png`.
- `bash serve.sh` rebuilds and serves the site.
- `bash eng.sh eng.mjs webkit 390x844 w reef mosque` photographs stops of the real page (`webkit` or `chromium`).
- `bash eng.sh engm.mjs …` is the same with animations on. `bash cap.sh speed.mjs` compares how fast the camera leaves the reef with an older build (`b-old.js`).
- Text from the database is cached for an hour: after changing test data, delete `.next/cache/fetch-cache` and serve again.
- `bash eng.sh auto.mjs webkit 390x844` tests auto scroll and "Back to top" and times every stop and flight (use `T=290` in front).
- `bash eng.sh even.mjs chromium` measures how evenly the text moves at slow speed (0.01 px is good, 0.46 px visibly shook).
- **See unpublished work away from home:** push only `island-flight` (with the owner's yes); Vercel builds https://visitbaarah-git-island-flight-ahmedsaamihs-projects.vercel.app (Vercel login, uses the live database).
- `bash eng.sh late.mjs webkit 90` imitates the iPhone's late scroll position; the tour must not get stuck.
- `bash eng.sh live.mjs webkit` looks at the published site without changing anything.
- `bash eng.sh flow.mjs webkit` checks links, scrolling, headings and the page without 3D. Update its stop numbers when stops change.
- **Before every push, build a clean copy in another folder** (`git clone . /tmp/clean`, link `node_modules`, `npx next build`). The first publish of the island failed because a test tool pointed at a path that exists only on this PC.
- Never use `pkill -f` with a pattern that is also in your own command: it stops your own shell.

- `bash eng.sh real.mjs webkit` real finger swipes to the end: every text shown, page and camera together, no jumps. `exit.mjs` how gently the camera leaves.
- `T=290 bash eng.sh auto.mjs webkit 390x844` can take 5 minutes. Before serving again after a break use `setup.sh`, not `serve.sh`: the test database may be off.

## Known, accepted for now
- Reef: check smoothness on the owner's phone (about 0.7 million triangles there); loading can be optimised later.
- Laptop Chrome is still a bit rough; the owner's laptop draws on its Intel chip, not the RTX 3060. Accepted for now, optimise later.
- Kamanaa Magu: the owner knows it is significant, but not why. Nothing published was found. Don't invent a reason.
- The mosque's date differs between sources (1690s or about 1500), and which side its minaret stands on is a guess.
- The reef text mentions eagle rays, but there is none in the scene. The owner said to keep the text (26 Dec).
- Not tested: a real phone or laptop by me; the owner reports iPhone Safari is smooth.


## History (newest first)
- 26 Dec: published: new boats, auto scroll (smoothed for slow parts), "Back to top", Koadi Kendun text.
- 26 Dec: auto scroll, "Back to top", sailing ship removed, still pictures redrawn.
- 26 Dec: new boats, fewer of them; Koadi Kendun text; one more sentence for Kamanaa Magu.
- 26 Dec: published to production. Extra "Bodu Eid" entry removed.
- 26 Dec: one-way camera tried and reverted at the owner's request; reef keeps fewer small fish, bigger sharks and turtles.
- 26 Dec: reef filled with much more life, wider view, gentler flights; handoff started.
- 26 Dec: reef rebuilt with real animal models and coral scans; four kinds of Maali.
- 25 Dec: both Eids on the harbour beach; Kamanaa Magu, old mosque and Kalhuohfummi stops; real houses, jetties, palms, waves, wind.
- 25 Dec: first version of the island flight.


- 26 Dec: Vercel logs checked: no crashes. One harmless warning from the database driver about `sslmode`; it matters only when upgrading `pg` to version 9.
