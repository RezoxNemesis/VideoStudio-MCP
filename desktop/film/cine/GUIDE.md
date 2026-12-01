# Cine 3D — the guide

Cine 3D is the engine inside VideoStudio 2 for **2.5D films with real depth**: painted layers standing at their true
distances, toon bodies driven by captured human motion, and one real lens. It was built for the film
**"The Long Road to VI"** (4:44, 2560×1440, 30 fps, 20 shots) and this guide is the whole recipe of that film: the
files, the functions, every number of light, colour and lens that was used, the camera moves, the checks and the
mistakes already paid for. The film's own source is in `film/cine/films/long_road_vi/` — read it beside this guide; it
is the worked example of everything below.

Any model can make a film of the same level (or better) by following the order of work in section 2.

---

## 1. What is where

```
<app>/resources/film/cine/            the engine (comes with VideoStudio 2)
  GUIDE.md                            this guide (command cine.help)
  web/engine.js                       the renderer: Engine, Actor, Card, all shaders
  web/kit.js                          moods, the road world, props, weather, the neon city, a bedroom, camera helpers
  web/shot.html, lab.html             the pages that draw a shot / a close look at a body
  web/three.module.js                 three.js r170
  tools/mh.py                         bodies: MakeHuman base mesh → dressed, rigged toon character with a painted face
  tools/mocap.py                      performances: captured clips → retargeted, looped, stitched, feet planted, acting layers
  tools/paint.py                      painted textures (ground, trees, grass, clouds, hills, the neon city)
  tools/qa.py                         checks on a finished video (camera steadiness, flashes, joins)
  tools/cli.cjs                       the same engine without the app (a workspace with headless Chrome)
  films/long_road_vi/                 the film: film.js (shots), moves.py (performances), audio.py (score and effects)
  films/starter/                      what cine.new copies

~/Videos/VideoStudio/Cine/            the person's Cine folder
  assets/data/<body>.json|.bin        bodies (shared by all films)
  assets/tex/*.png                    painted textures      assets/fonts/*.woff2
  assets/bvh/*.bvh                    captured clips (only needed to make new performances)
  <Film>/film.js                      the shots
  <Film>/data/mo/<track>.bin          performances          <Film>/data/marks.json   marked moments of performances
  <Film>/audio.wav                    the sound (laid under at -14 LUFS when the film is joined)
  <Film>/out/seg/<shot>_<k>.mp4       five-second pieces already drawn      <Film>/out/<name>.mp4   the film
```

A page asks for a file by a plain name (`engine.js`, `tex/grass.png`, `data/hero23.bin`, `data/mo/s01_hero.bin`).
The server looks in **the film's folder first, then `assets/`, then the engine**. So a film can carry its own
`engine.js` or `kit.js` (a newer one, or one changed for that film) and its own textures.

### Commands (through the VideoStudio 2 connector)

| command | what it does |
|---|---|
| `cine.help` | this guide |
| `cine.list` | films on the PC, whether assets are in place |
| `cine.new {name}` | a new film folder from the starter |
| `cine.open {film}` | shots in order with lengths, files, pieces drawn |
| `cine.read {film, file}` / `cine.write {film, file, text}` | the film's text files; after `film.js` it says whether the code loads |
| `cine.frame {film, shot, t, width?}` | one frame exactly as in the film (everything before it is simulated) |
| `cine.sheet {film, shot, times: […], cols?, cell?}` | several moments in one picture |
| `cine.render {film, shots?, width?, height?, fps?, crf?, force?, maxMB?}` | draw in 5-second pieces on the graphics card, join, add sound; runs on |
| `cine.progress` / `cine.stop` / `cine.join {film, maxMB?}` | watch, stop, join again after new sound |
| `cine.unpack {file}` | unpack a `.tar.gz` lying in the Cine folder (how data made in a workspace arrives) |
| `cine.tool {film?, script, args?}` | run a Python tool on the PC (needs python3 with numpy, scipy, opencv, pillow) |

In a cloud workspace use `node tools/cli.cjs frame|sheet|render|join|open|lab <film dir> …` — the same code, drawn by
headless Chrome in software (1.2–2.3 s a 2K frame). On the PC's graphics card it is many times faster.

---

## 2. The order of work

1. **Story as shots.** Write each shot as one sentence that names what the *lens* does ("rack focus from the stone to
   the runner, then a crane up behind him"). No shot may be "zoom in" or "zoom out". 8–24 s a shot.
2. **Facts.** Look up anything about the real world before it goes on a sign.
3. **Bodies** (`mh.py`): build the cast once; look at face close-ups (`lab.html?views=hero23:face,hero23:face3`).
4. **Performances** (`moves.py` + `mocap.py`): compile per shot; read the gait report (steps a minute, air time, slide).
5. **Stage** each shot in `film.js`; look at `cine.sheet` of 6–12 moments, then full-size `cine.frame` of every face,
   hand and low-angle moment.
6. **Sound** (`audio.py`): score and effects synthesised, footsteps on the real foot strikes.
7. **Render** (`cine.render`), then **check** (`qa.py`), then deliver a copy under the chat's size limit (`maxMB: 340`).
8. **Record** every new mistake as a lesson (section 11).

---

## 3. A film in code

```js
import { THREE, V3, clamp, lerp, sm, sm2, seg, rng } from './engine.js';
import * as K from './kit.js';
export const META = { name: 'My Film', width: 2560, height: 1440, fps: 30, audio: 'audio.wav', order: ['s01', 's02'] };
export const S = {};
S.s01 = { dur: 14, soft: true, about: 'one line',
  async build(E) { /* make the place and the people; return what frame() needs */ },
  frame(t, c, E) { /* move people and things for second t; return the lens */ return { p, t, fov, focus, dof }; } };
```

- `build(E)` runs once per piece. `frame(t, c, E)` runs for **every** frame from 0, also for frames that are skipped
  (a piece that starts at second 5 simulates 0–5 first), so particles, cloth and feet match across pieces. Never use
  `Math.random()` in a shot: use `rng(seed)`.
- The lens: `{ p: [x,y,z], t: [x,y,z] (look-at), fov (degrees, vertical), roll?, up?, focus (m), dof (strength; 0 = all sharp), maxBlur?, line? (outline width, 1.7) }`.
- `soft: true` (or `soft: t0 => bool` per piece) turns on the multi-tap focus blur: needed whenever `dof` > ~5 at 2K;
  it costs about 1.7× the drawing time.
- World: **x is the way forward along the road, y up, z across**; the lens usually stands on +z. A body made by
  `mh.py` faces +z; a performance travels along its own +z, so a runner going along +x is placed with yaw `PI/2`.
- Helpers: `sm` (smoothstep), `sm2` (smootherstep, for camera moves), `seg(t, a, b)` (0→1 between a and b),
  `K.path(points, u)` (Catmull-Rom), `K.keys([[t, v], …], t)`, `K.mix3(a, b, u)`.

### People

```js
const a = await mk(E, 'hero23', PAL.hero, 's09_hero', x, z, yaw);   // body, palette, performance, where
play(a, t);                       // pose for second t (a.rate, a.off shift time)
const [x, y, z] = anc(a, a.f);    // where the body is, smoothed: aim cameras at this, never at the bobbing hips
K.look(a, yawDeg, pitchDeg, torso);          // turn the head on the neck (55 % head, 45 % neck)
a.mat.uniforms.uSmile.value = 0.8; a.blinkHold = 1;  // face
K.placeBy(a, K.MARKS.s11_hero.seat, wx, wz, yaw);   // put a marked moment of the performance on a spot of the world
```

Palette = 11 colours by region: `[skin, top, bottom, shoe, sole, hair, eye-white, dark (lashes), sock, trim, top2]`.
The film's: hero `['#c68e68','#e9a81c','#2b3a5c','#c8402c','#f2ece0','#17131a','#ffffff','#1a1418','#efe9dc','#c98a10','#e9a81c']`.

---

## 4. The engine, with its numbers

**Bodies** — toon shader, two tones with a soft edge: `lit = smoothstep(-0.03, 0.09, N·L)`;
colour = `mix(base·shade, base·light, lit) + base·ambient·(0.5+0.5·N.y)`; rim = `rimColour · fresnel^2.5 ·
smoothstep(-0.1, 0.6, N·rimDir)`; outline = the body drawn again inside-out, pushed out by 1.7 px (never more than
6.5 mm), colour `mix(base·0.30, outline, 0.45)`; loose cloth flutters 1.5 mm.

**Faces** (new in the second cut; all worked out from the head's own shape in `mh.py`, stored per vertex as `paint`):
- `paint.x` blush: two cheeks (24 mm blobs beside the nose), nose tip ×0.22, ears → skin × `(1.03, 0.76, 0.74)` at 50 %.
- `paint.y` placed shadow from the surface's own hollows (smoothed mesh minus mesh, at 2 and 7 smoothing passes) plus
  under the nose and under the lower lip → skin × `(0.60, 0.44, 0.42)` at 85 %, and the light there is halved.
- `paint.z` shine on the nose tip and lower lip, 34 % of the light's colour.
- Lips: skin × `(0.84, 0.56, 0.56)` at 78 %. Blood under the skin where light turns to shade: `+ base·(0.30, 0.07, 0.03)·lit·(1−lit)·0.9`.
- Eyes: white shaded darker under the upper lid; iris (default `#5a3418`) with a dark rim, a lighter lower half, a
  pupil, and two catch-lights (upper-right large, lower-left small); never darker than 82 % lit.
- Hair: strands as stripes round the head (`sin(azimuth·46)`, ±12 %), a zig-zag band of shine at mid height;
  the hairline is slid onto a designed line and smoothed 10 times so it is one clean curve; brows are tapered strokes
  47 mm long laid on the skin; lashes on the upper lid only.
- Head normals lean 50 % towards a ball, so the face takes one clean shadow shape but the nose and brow still turn.
- `uFace` (0–1) fades all face paint (for far crowds).

**Cards** (trees, clouds, hills, mist, glows): textured planes that turn to the lens round the vertical axis
(`mode: 'y'`), fully (`'face'`), or not at all (`ry` given). Fog and focus blur are worked out at the corners.
Sway: `sway` metres at the top, squared with height. `relight: true` cards (clouds) are painted as light amount and
coloured by `lit` / `shd`. Keep `depthTest` on for every card.

**Ground**: a detailed band 9.5 m each side of the road (grass, dirt shoulder, asphalt with dashes every 9 m, wet
reflections, puddles) and cheap outer fields. Road half-width 3.0 m, shoulder 1.6 m.

**Shadows**: every body, prop and card is drawn flattened onto the ground along the light into a half-size picture
(darkest wins) which the ground multiplies in (`uShadowTint`). Indoors there are none: use `K.blob`.

**Focus**: blur (in mip levels) = `log2(1 + dof·fpx/1000 · |d − focus| / (d · focus))`, capped at 5 (2.2 without `soft`).

**Finish**: bloom (threshold 0.78, two blur passes, quarter size), then grade `gain, gamma S-curve, saturation, bloom
amount`, lift, vignette 0.35, grain 0.016, FXAA only over bodies and props. **Clamp before the S-curve.**

**Props that glow by themselves**: a texture loaded `raw` keeps its alpha as "how much this pixel shines"; the prop
option `glow` (≈1.1) shows those pixels at their own brightness whatever the place's light (lit rooms, neon).

---

## 5. Moods — the film's exact light

`K.setMood(E, name)`, `K.mixMood(E, a, b, u)` travels between two inside a shot. Each: zenith / horizon / below
horizon, sun disc, sun glow, `sky [glow tightness, glow amount, stars]`, sun direction, key light, shade, rim,
ambient, outline, fog colour / fog towards the sun, `fogp [density, height falloff, max, sun share]`, ground tint,
road tint, shadow tint, tree tints [top, bottom], grass tints, cloud [lit, shade], `grade [gain, gamma, saturation,
bloom]`, lift, gain colour.

| mood | used for | key light | shade | rim | fog (density) | grade |
|---|---|---|---|---|---|---|
| gold | 2013, the boy sets off | `#ffe6ba` | `#8676ac` | `#ffcf8e` | `#f1d2a4` (0.0026) | 1.04, 0.96, 1.10, 0.55 |
| kite | kites, noon | `#fffaee` | `#8494c2` | `#ffffff` | `#cfe2f0` (0.0011) | 1.03, 0.97, 1.14, 0.35 |
| monsoon | rain | `#c6d0d2` | `#8f9bae` | `#d8e4ea` | `#9eacb0` (0.0075) | 1.00, 1.00, 0.96, 0.25 |
| amber | the fork, the low sun | `#ffc48a` | `#62548c` | `#ffb26a` | `#e9a374` (0.0034) | 1.03, 0.97, 1.12, 0.70 |
| fog | 2020 | `#dcdcd6` | `#a2a8b6` | `#eef0f0` | `#cdd2d3` (0.024) | 1.00, 1.00, 0.72, 0.20 |
| pink | the city appears | `#ffc4ac` | `#6c5c9c` | `#ff9e8a` | `#c98c9c` (0.0032) | 1.04, 0.97, 1.05, 0.60 |
| blue | blue hour | `#aabaea` | `#4c568a` | `#ff8fa0` | `#46588e` (0.0036) | 1.12, 0.97, 1.05, 0.70 |
| night | the wait | `#a9c0f0` | `#465284` | `#b9c8f0` | `#1c2748` (0.0042) | 1.22, 0.97, 1.00, 0.80 |
| neon | the gate, the city at night | `#d2b4ea` | `#584c84` | `#ff8ab8` | `#3a2e64` (0.0034) | 1.20, 0.97, 1.02, 0.85 |
| vice | first light over the city | `#ffd0b0` | `#6a5a9a` | `#ffb090` | `#d090a0` (0.0024) | 1.06, 0.97, 1.12, 0.70 |
| room | a bedroom lit by a lamp and a television | `#ffd9a8` | `#5a4e78` | `#8ab4ff` | none | 1.08, 0.97, 1.06, 0.55 |

The complete sets (sky, sun, tints) are in `kit.js` (`MOODS`). Night moods must be **lifted** until figures separate
from the ground; never stack a dark grade on a cool scene.

---

## 6. The kit

**The road world** — `K.roadSet(E, { mood, x0, x1, seed, clear: (x,z) => bool (no trees here: keep the lens's side
open), trees: { neem, banyan, gulmohar, palm, bare, bush weights }, dens, grass (count), grassz, grassNearMin (no
tufts between a low lens and the road), nearLow, flowers, field: { z, col }, wet, puddle, road2, clouds, cloudv, hills,
half, shoulder, marks, wind })`: ground, a ring of hills and far tree lines, 16 drifting clouds on a dome 3.2 km out,
an avenue 7.5–12.5 m from the road, groves to 200 m, bushes, 2,600 grass tufts that sway.

**Props** — `milestone(x, z, top, number, unit)`, `sign(x, z, w, h, draw, { ry, y0, emis })` (a hoarding painted by a
canvas function), `gate(x, text)` (toll gate with a boom: `.arm(angle)`, `.text('A|B')`), `lamp`, `parapet`, `box`,
`wipeBox` (a dark post close to the lens to cut on), `canvasTex` / `redraw`.

**Living things and weather** — `kites` (with shadows on the ground), `birds`, `mist`, `glow`, `rainFx` (2,600 far
streaks in a 36 m box, 260 near ones in a 9 m box round the lens, 46 splash rings), `bursts` + `footSplash` (drops
thrown at every real foot strike), `fireworks([[t, x, y, z, colour, speed, size]…])`.

**The neon city** (second cut; textures by `paint.py vice`, all original) — `K.viceCity(E, x0, { len, towers })`:
eight art-deco hotel fronts as blocks on both sides of the boulevard (pastel stucco, eyebrow ledges, a fin with a neon
name, lit rooms that glow by themselves), palms along both kerbs, street lamps in pink and cyan, glass towers behind,
two far shores of skyline, water carrying the lights, four searchlights, car lights going down the road.
`K.neonSign(E, x, y, z, w, h, text)` → `.set(n)` lights the first n letters. `K.building`, `K.beams`.

**A room** — `K.room(E, { w, d, screen })`: floor, four walls with posters, a window, a door and a bookshelf, a
ceiling, a bed (`.setBed(height, colour)`), a rug, a television whose picture is a canvas (`.screen.draw(fn)`),
a lamp. `K.gameScreen(t, { label, car, a, b })` is the film's own little driving game for the screen.
Light a face from the screen: `E.L.uLightDir.value.set(0.1, 0.22, -1)`, key colour = the screen's colour × a flicker
`0.8 + 0.2·sin(23t)·sin(5.1t)`, rim warm from the lamp behind.

**Text** — `K.stamp(E, 'JULY 2016', alpha, sub?)` (lower left, Oswald 46 px at 1440p, letter-spacing 7 px),
or `E.text((g, W, H) => …)` for titles (Bebas 210 px for the main title).

---

## 7. Bodies — `tools/mh.py`

`python3 mh.py [names]` builds the cast (`CAST` at the end of the file) into `assets/data`. A body is the open
MakeHuman base mesh (MPFB2, CC0) morphed by age (`child` 1 = ten years, 0 = adult), weight, muscle and gender; a shirt
and trousers cut from the mesh's own "tights" helper and let out into loose tubes; a hair shell grown from the scalp
(styles `short`, `bob`, `bun`); lofted sneakers; brows; the game-engine rig with its weights; and the
painted face of section 4. Output: `<name>.json` (bones, rest positions, size `S` against a 1.75 m adult) and
`<name>.bin` (positions, normals, 4 weights, region, loose, blink, smile, lip, eye, paint, indices). ~11,600 vertices.

The film's cast: `hero10 / hero16 / hero23` (the same person at 1.35 / 1.56 / 1.71 m), friends `frA*` (heavier) and
`frB*` (a girl, bob), crowd `manA, manB, womA, teenC`.

Sources needed (only to build new bodies): `assets/src/mpfb2` = a clone of github.com/makehumancommunity/mpfb2.

---

## 8. Performances — `tools/mocap.py` and a film's `moves.py`

Captured clips are CMU BVH files in `assets/bvh` (github.com/una-dinosauria/cmu-mocap, `data/<subject>/<clip>.bvh`).
Subjects 75, 77, 88, 106, 139, 141, 143 were recorded at half the rate the files say (`HALF`).

```python
ch = Char('hero23'); s = Seq(ch)
s.loop(cycle('16_46', ch), 14.5, speed=1.15)            # a run: one clean stride found in the clip, looped, travelling
s.clip('127_05', 0.1, 2.7, blend=0.25)                  # a one-off action (a stop), crossfaded in
s.loop(cycle('16_58', ch), 5.0, turn=-0.85, face=0.0)   # a walk that curves; face = heading to start on
Q, root = s.done()                                      # feet flat when seated, then heel/ball planting with leg IK
Q = wave(ch, Q, root, 8.6, side='r', swings=7, hz=2.3, amp=21, height=0.12)   # an acting layer (see below)
export(ch, 's15_hero', Q, root, curl=dict(l=0.4, r=0.1))                      # 60 Hz → 30 Hz, fingers curled 0–1
gait_report(ch, Q, root, 's15_hero')
```

- Retargeting: limbs by aligning bone frames, spine and feet by orientation; each clip's usual head pitch is brought
  to `look=(neck 8°, head 5°)` down; `lean` straightens or bends the upper body.
- `cycle` searches the clip for the stride (0.5–1.0 s for runs, 0.8–1.7 s for walks) whose two ends match best in
  pose and velocity, and blends its last 10 frames into the frames before its start.
- Feet: a planted heel or ball stays exactly where it landed (drift limited to 15 cm, released with a 0.07 s time
  constant), the leg is solved again, a foot never goes below ground.
- Read the report: **adult run ≈ 180 steps/min, child ≈ 210**, each with air time; a walk 104–128; slide under 1 cm in
  loops. Children need long-stride clips (`16_46`, `16_45`, `127_08` with `lean=-20`) played about 1.2×.
- Clips that worked: runs `16_46 16_45 127_08 35_22 09_05`; jog `16_35 02_03`; walks `16_58 08_01 08_03 02_01 35_28 82_10`
  (tired); stops `127_05 16_33 16_57 143_02`; standing and looking `139_02 40_10 137_41`; turn round `36_02`;
  joy `142_09`; sit on a low seat `13_05` (seated from 3.4 s); start to run `127_04`.

### Acting layers (second cut) — laid over a finished performance

**`wave(ch, Q, root, t0, side, swings, hz, amp, height, big, towards)`** — a wave as people wave (the first cut's
wave was a raw capture and read as stiff):
1. The body gives first: chest tips 3° away from the raised arm, the shoulder rides up 9–18°, the head tips 5.5°
   towards the hand.
2. The **elbow leads**: its weight starts at 0 s, the hand's 0.13 s later; on the way up the hand hangs 38° from the
   wrist and trails.
3. Upper arm out to the side and 28° forward; 34° below level for a modest wave (`height` 0), 28° above for a child's
   big wave (`height` 0.9).
4. The **forearm swings from the elbow like a wiper** — never the whole arm from the shoulder — ±21° at 2.3 Hz for an
   adult, ±31° at 2.9 Hz for a child; the swings die down (`exp(-t / 1.15·T)`); the elbow answers 1.8 cm.
5. The **wrist follows 1.25 rad late** with 85 % of the swing; the palm faces the person waved at.
6. Lowering: the elbow drops first, the hand comes down last and hangs again.
Export with the waving hand open (`curl` ≈ 0.05–0.1) and the other relaxed (0.45).

**`hold_pad(ch, Q, root, t0, t1, seed, lively)`** — sitting and playing: both hands hold a controller 30 % of body
size before the hips, elbows out and down; the trunk leans in 11° and rolls ±6.5° with the turns while the neck
counters so the eyes stay on the screen; thumbs twitch at 3 Hz; now and then both arms jerk up 3.5 cm.
**`cheer(ch, Q, root, t0)`** — both fists up, pumped at 3.2 Hz, chest back 7°.
**`limb_ik`**, **`hand_aim`**, **`turn_subtree`** are the pieces these are made of (an arm never straightens past 98.5 %).

`data/marks.json` holds marked moments (`marks=dict(seat=4.0)` → position, height and heading at 4.0 s) for `K.placeBy`.

---

## 9. The camera — what was used, with numbers

No shot is a plain zoom. Each move has a reason in the story.

| shot | move | numbers |
|---|---|---|
| s01 | rack focus from a foreground stone to the runner, then a crane from grass height to behind him | focus 1.9 m → runner, dof 11 → 3.5, fov 31 → 36, lens rises 0.66 → 3.1 m along a 5-point path |
| s02 | travel beside the runners, then swing in front of them | lens 7.2 → 2.7 m from the road, fov 30 → 37 |
| s03 | straight down from 17.5 m, rolling over into a low chase, then up into the kites | `up` vector turned from across to vertical over 4 s |
| s04 | puddle height (0.38 m) as they run past the lens | grass kept out between lens and road |
| s05 | crane lifts as the friends wave and take the other road | 1.45 → 5.4 m |
| s06 | a long lens far down the road into a huge low sun | fov 5.2 → 4.6, lens 72 m away, dof 60 |
| s07 | one wide still frame in fog | 6.6 m up, fov 33 |
| s08 | over the shoulder; focus goes to the hoarding and comes back | focus 2.5 → 12.4 → 2.6 m, dof 10 |
| s09 | a full half-orbit round him that ends on the city reveal | radius 4.3 m, 8 s, mood blue → pink |
| s10 | dolly-zoom while the gate itself recedes | lens 3 → 11 m back, fov = 2·atan(tan 29° · 3/d) |
| s11 | long crane in to a seated figure, fade to night | fov 36 → 31 |
| s12 | match-framed day → night; the sky hurries, he only sits | clouds ×14 speed |
| m1 | the lens leaves him and sinks to a puddle; a warm light flickers in it | 0.98 → 0.20 m, focus 4.1 → 1.35 m, fade to warm white |
| m2 | **one turn round the edge of the same bed, and ten years pass**: the screen whites out twice and the people on the bed are older | orbit from -0.14π to 2π in 22 s, radius 1.95 → 1.7 m, height 1.28 → 0.86 m in front of the faces |
| s13 | crane up over the road as everybody comes | 1.3 → 11.5 m |
| s14 | three set-ups at the gate: his face, the clock, the boom going up | fov 27 / 38 / 42 |
| s15 | **the goodbye in four set-ups**: long lens over his shoulder closing on the far boy (fov 34 → 13.5); low behind the boy's waving hand with the neon gate far off, focus going from boy to man; his face with the hand still in the air; a long lens from behind him as the boy walks home and the old board goes dark | focus 1.9 → 38 m, dof 22 |
| s16 | crane over the crowd through the gate | 1.15 → 21 m |
| s16b | the lens walks backwards before them, then climbs as night turns to first light and the sign comes on letter by letter | 0.95 → 15.5 m, mood neon → vice over 7 s |
| s17 | rack focus from the new stone to him and back | focus 1.9 → 5.6 → 1.9 |

Rules: aim at `anc()` (the smoothed body), ease every move with `sm2`, keep the lens ≥ 45 cm from any body, stay on
one side of the line between two people, and measure steadiness afterwards (`qa.py`: the first cut's drift was a
median 0.06–0.4 px a frame at 2K).

---

## 10. Sound — a film's `audio.py`

Everything is synthesised with numpy at 44.1 kHz: Karplus-Strong plucks (`pluck`), detuned saw pads through a low-pass
(`pad`), sine+saw bass, kick, snare, clap, hats, toms; a 13-note motif in D (`MOT`) that returns as plucks, an octave
up, slowed, and as a music box for the memories; chords D–Bm–G–A, one bar = 14/6 s. The world: wind, birds, rain,
crickets, a crowd's murmur, thunder, the gate's motor and bell, countdown beeps, cheers, firework booms with crackle,
and **footsteps placed on the real foot strikes** read from each performance (`strikes`: the ball of the foot crossing
4.5 % of body size on the way down). A short noise reverb on music and effects; high-pass 28 Hz; soft limit;
`cine.render` then normalises to **-14 LUFS, true peak -1.5 dB**.

---

## 11. Checks, and mistakes already paid for

**Before a long render**
- A full-size frame of every face under its mood; every low-angle shot; every contact.
- The first finished piece at full size.

**After** — `python3 tools/qa.py film.mp4`: frames, flashes away from cuts, camera jerk per shot, black frames,
joins between pieces (ratio of change across a join to the change around it; above 1.8 is suspicious).

**Lessons**
- A reused variable name turned the skull centre into an integer: every head's normals pointed one way (white faces
  under the rim, dark under the key). Found by switching rim, key and bloom off one at a time on a crop.
- Far cards drawn without the depth test are painted after the bodies and cut heads off at the horizon.
- An S-curve on values above 1 goes negative: a blue hole in the brightest glow. Clamp first.
- Captured performers carry the head 4° to 47° down in plain walks: bring each clip's usual gaze to ~5° down.
- The seated capture has the feet on a stool's step: when the hips are low, put both feet flat by leg IK.
- After a stop, wait or wave the heading has drifted: give the next walk its heading (`face=0`), or the walker leaves
  the road. A performance that starts with a one-off action is turned to face ahead at its first frame.
- One browser drawing a whole shot stalls (memory grows ~14 MB a frame): draw five-second pieces, a fresh window each.
- Focus blur made only by raising the mip level shows blocks at 2K: 3–4 taps at a lower mip, card edges faded.
- Grass tufts between a low lens and the actors become stair-stepped blades: keep them out (`grassNearMin`).
- A frame server that keeps a job whose encoder died blocks that piece for ever: reset the job on a piece's first frame.
- A wave taken raw from a capture read as "not how people wave": build it (elbow leads, forearm wipes from the elbow,
  wrist late, swings die down) and look at a 15-frame strip.
- A glow card that stands between the lens and a body washes the whole frame out: lower it for that set-up.
- A lens that looks back along a street sees only what has been built behind the walkers: start them far enough in.
- `from mocap import *` does not bring names that start with `_`.
- Chats refuse very large files: make the deliverable under ~350 MB (`maxMB`) and keep the master on the PC.

## CodeScape, the motion library, the deep review and Cine Studio (26 Nov 2026)

**CodeScape films** (stylised real-time 3D, every model and motion written in code) are Cine films whose film.js begins with
`// @engine codescape`. The app then supplies `engine.js`, `kit.js`, `rig.js`, `people.js`, `face2.js`, `sets.js`, `home.js` and
`motion.js` (film/cine/web/codescape); a film may still carry its own newer copy of any of them. Any other engine folder under
`web/` is chosen the same way (`// @engine clay`).

**motion.js — what every film must use** (each rule was paid for with a rejected film):
- *Hands hold things.* `refineHands(p)` gives a person real hands (shaped palm, tapered fingers, three-bone thumb).
  `pinchSheet(p, side, sheet, { at, into, flex, th, open })` holds a letter, envelope, card or note: place the sheet first, then the
  hand takes it — thumb on its front, finger pads solved onto its back — so a hand can never float, slide or pass through.
  `flex 0` is a flat hold (forearm in the sheet's plane), `flex 1` a curled pinch (forearm square to it); avoid 0.45–0.75 (the thumb
  cannot oppose). It returns `{ ratio, bend, gap, far }`: note it in `c.rep[name] = { ...r, t }` and the review checks it.
  Give the elbow's `pole` in the BODY's frame (out to that side, down, a little back), not in world axes.
  To let go: ramp `open` 0→1, then `snap` the pose and `blendHand` to the next one through a `via` point that slides the fingers
  out the way they came. To take: the reverse (pre-shape while travelling, stop 4–5 cm short, close, then move the thing).
- *Staging a hand action.* The camera sees the forearm side-on or three-quarter, never end-on (an arm that points at the lens is a
  blob). A grip on a top edge is filmed LOW and across the hand (lens at the height of the thing, well to one side): from above and
  in front the lens sees only the back of the hand, and any pinch reads as a fist. In a pinch, `rest: 1` leaves the ring and little
  finger open (a hand, not a ball); keep `rest: 0` only where they would touch a neighbouring thing. The thing held stays readable. Nothing passes over a flame. Travel takes a quarter of the time; contact and the action half.
- *Heads talk, cameras do not.* `speechPlan(words)` + `speechHead(plan, T)` + `nodHead(p, sp)`: a small lift before a phrase, a nod
  on its weightiest word, a settle after, a brow flash. Never a sine of the loudness.
  `steady(shot, times, sample)` + `anchorAt(c, name, t)`: the lens aims at REST positions measured at fixed moments. A lens aimed at
  live eyes (or at a trembling prop) shakes the whole picture with every word: 18–28 px in the film that taught this.
- *Faces act.* `blinks(T, [...])` on changes of thought, `saccade` for eyes that search a face, `tremble` for a lip, `breathCatch`
  before a hard line. Eyes lead a head turn by ~0.2 s, covered by a blink.

**The deep review** — `cine.review {film}` (seconds, nothing is drawn; `node tools/review/run.mjs <film dir>` in a workspace):
camera shake per shot (limit 3 px at 720×1280: what a smooth local curve does not explain), the nearest body to the lens (12 cm),
and every hold in `c.rep` (reach ≤ 92 % of the arm, wrist ≤ 60°, pads within 2 mm, thumb long enough). Run it after EVERY change,
before looking at a frame; then look at full-size frames. A film is not rendered until it says `REVIEW: clean`.

**Cine Studio** — `cine.studio {film?}` (or the Cine Studio button on the Code page): a window where the film plays live on the
graphics card with its sound, the code of the current shot beside it; any change to the film's files reloads it by itself, so the
owner watches the work as it is written. Tabs: Shots, Library (every module the film can use and what each offers — click to read
the code). Check film runs the review in the window. A render that is running is shown as it is drawn. Film "Library"
(`@library`) is the CodeScape library itself, live: the people on a turntable, the holds, placing, speech.

## The body, captured motion and editing in Cine Studio (27 Nov 2026)

**body.js — the whole body** (web/codescape; a CodeScape film imports it like motion.js). Every function here keeps three rules that
the review now measures: a planted foot does not move, a knee never locks, and the weight is over the standing foot before the
other one lifts.
- `stand(p, x, z, yaw, t, { weight })` — a person at rest, alive. `weight` −1 … 1 puts them on one leg (the pelvis goes over that
  foot, the free hip drops, the free heel eases up); `idleWeight(t, seed)` changes the leg every 5–9 s. `restArm(p, s, t)` for a
  hanging arm.
- `planWalk(points, { size, speed, step, t0, face })` → a plan: footfalls in time along a path, from a stand to a stand (a first
  short step, full strides, a closing step). `planTurn([x, z], yaw0, yaw1, { size, t0 })` → a turn on the spot, stepped round: the
  foot on the side of the turn opens first; a quarter turn is two steps, a half turn four. `chain(a, b)`. A plan's `footfalls`
  (`{ t, s, p }`) time the footstep sounds.
- `stepper(p, plan, t, { look, arms })` — the body at time t of a plan: heel first, the foot rolls flat, the heel peels up before
  it leaves; the pelvis is midway between the feet at each heel strike and rides over the standing leg between; the chest turns
  against the hips; each arm swings against its own leg, a little late. Before and after the plan it is exactly `stand`, so there
  is no pop. It returns `ground` (the body's place along its path without the bob): aim a following lens at THAT.
- `sit(p, { x, z, yaw, h }, k, t, { up })` — sitting down (k 0 → 1): the hips go back as the chest comes forward, the hands come to
  the thighs. With `up`: the chest goes forward first (nose over toes), then the hips leave the seat. The feet never move.
- `gesture(p, s, kind, k, t, { hit, at })` — a hand that talks, risen by k from the arm at rest: `beat` (marks a word; `hit` drops
  it on the stress), `offer` (an open palm held out), `chest` ("I", "mine"), `point` (`at`: a world point), `stop`.
  `namaste(p, k, t)`.
- `passSheet(giver, gs, taker, ts, sheet, k, { give, take })` — a hand-over. The FILM moves the sheet; this does both hands: she
  holds it, his hand comes in already open to its own edge and closes, both hold for a beat, her fingers open, her hand goes back.
  Stage it side-on, each person holding with the FAR hand, and move the sheet in the plane of those two shoulders: then each
  forearm runs straight to it (with the sheet on the centre line the wrists bend 75°).
- Numbers that matter: a leg at 98.5 % of its length already has its knee bent 20° (a crouch); straight to the eye is 99.6–99.7 %.
  Hips that sink 7 cm a step mean the pelvis is behind the middle of the feet at the heel strike, not that the knees need bending.

**The review measures bodies too** (every person in `c`, on the rig itself): a foot flat on the floor that moves more than 6 mm in
a frame ("slides"), a leg at its whole length (the foot is out of reach), and — for body.js poses — weight standing more than
13 cm off its own feet.

**Captured motion** — `cine.mocap {film, video, name?, from?, to?}` (or "Capture motion…" in Cine Studio): an ordinary video of a
person (no suit, no markers) becomes `<name>.json` in the film's folder. It runs INSIDE the app, with no Python: the video is copied
small at a steady 30 frames a second (any phone or camera format, turned upright), and a page (`web/mocap.html`, MediaPipe's pose
model on the graphics card) finds the body in every frame. The pose model (30 MB) is fetched once into the shared assets.
(`tools/mocap/video2clip.py` does the same with Python + mediapipe, for a workspace; `node tools/cli.cjs mocap <film> <video>` runs
the app's own way with a headless Chrome.) In the film:
`c.clip = clipOf(await (await fetch(new URL('take.json', import.meta.url))).json())` in build, `playClip(p, c.clip, t, { at, yaw,
fist })` in frame. Only DIRECTIONS are taken from the performer (their bones are not the rig's): each limb points as theirs did, on
the rig's own lengths; the palm comes from wrist → index and wrist → little finger; fingers are not seen by a body-pose capture
(`fist` 0 … 1 sets them). Legs the camera did not see are not guessed: the rig stands and its hips turn over planted feet. Film the
whole body, feet in the picture, for the legs. The clip is on the spot (the hips are the origin of every frame): to travel, use a
plan for the legs and `playClip(..., { legs: false })` for the rest.

**Editing in Cine Studio** (the window is the film's own workbench now):
- *Edit* turns the code panel into an editor; *Save* (Ctrl+S) writes the file and the picture reloads with it. Every save first
  keeps the old file in `<film>/.studio/` (the newest 20); *Undo save* puts the last one back.
- *Live numbers*: a film that has `export const TUNE = { name: number, … }` and reads its numbers from it gets a slider for each,
  under the picture; moving one redraws at once; *Write to film.js* puts the values into the code.
- *Inspect* (I): drag on the picture to go round what the shot is looking at, wheel to move in and out, double-click to come
  back: for looking at a hand or a pose from every side without changing the shot.
- *Save frame* keeps the picture on screen as a PNG in the film's `out/`. *Render…* starts a 720p preview or the full-size render
  on the graphics card from the window (and Stop).
- *Library* rows have *copy import*. *Capture motion…* is the motion capture above.
- The Library film (`@library`) now also has: walk, turn, sit, gesture, give, mocap. It cannot be changed from the window: copy
  what you need into a film.

**Live action in a coded world (27 Nov 2026).** A person filmed in front of a plain wall of one colour stands inside a CodeScape scene.
`cine.actor {film, video, name}` makes the take ready (`<name>.frames`: every picture of the take as a picture of its own, one after
another, and `<name>.actor.json` with each picture's place in that file, the wall's colour read from the picture's border, and where
the person's feet and head are: `feet`, `body`). About a quarter of a megabyte a picture at full size: cut the take with `from`/`to`. In `film.js`: `import { liveActor }
from './live.js'`; in build `c.me = await liveActor(E, '<name>', { at: [x, z], tall: 1.72 })` (`tall`: the person's own height in
metres); in frame `c.me.at(x, z); c.me.play(t)`. The person is keyed on the graphics card by colour
without brightness (a shadow on the wall is still wall), stands on the floor, turns to the lens, is hidden by what stands in front
(the outline is written into the depth), throws a shadow of their own outline (a second card turned to the key light), and passes
through the film's lens and grade. A render waits for the take's exact picture before each of its own (`E.waits`); Cine Studio shows
the nearest. Filming: the whole body with the feet in the picture, the camera still and level at chest height, the wall evenly lit, no
clothes of the wall's colour, a little floor under the feet. The outline is drawn one dot in (`choke`), so no thin line of the
wall's colour is left round the person. The Library's `live` shot is the recipe (its take is a stand-in). If a take's size is
written wrong in its `.actor.json` the person stands squeezed: let `cine.actor` write that file.
**Never put a video element in a film's page (27 Nov 2026).** On the owner's PC (RTX 3050, Linux) a `<video>` that only LOADS loses
the page's graphics context for about a second: every picture drawn in that second is black, whole, and the small check sheets made
with software drawing never show it. That is why a take is stored as pictures and read by place (`fetch` with a `Range`, then
`createImageBitmap`). The render page now waits when the context is lost and draws the picture again, and `cine.progress` tells of
a stretch that is wholly black and cut in and out (`picture.black`). To find a fault that shows only on the PC: a small test film
with one suspect per shot (the room alone, each mesh alone, the bare element), `log` from engine.js for what the page knows
(`gl.isContextLost()`), rendered there, and the brightness of every frame read back. Not yet: the person does not turn in depth (a card), and the scene's light does not relight them:
match with `gain` and `tint`.

**How a line comes out, and how to make it come out better (1 Dec 2026).** Measured on two narrations made that day (one reader each): the
middle pitch of neighbouring lines sat up to five semitones apart, their loudness differed by 5 to 6 dB (every line had been brought to one
peak), and a take was kept as soon as its words were right. Now, for the studio voice:
- **Which take is kept** (`studio_judge.ts`): true words first (Whisper), then the pauses the line asks for, then how it is SAID: how wide and
  how restlessly the pitch moves and whether the voice cracks, each against the range of the fourteen real readers; whether a statement ends
  high; and how far the line sits from the level of the same voice's earlier lines (less what its mood adds). A take that is 1 or more off is
  made again while takes remain (3). `voice.say {…, best: 3}` (2 to 5) always makes that many and keeps the best said.
- **A narrator**: `voice.say {…, narration: true}` holds the line to within a semitone of the voice's level; what is still off after the takes
  is moved back, two semitones at most (measured: one semitone costs next to nothing in naturalness, two about a tenth of a point).
  `voice.studio {forget: true}` forgets the remembered levels (another film, another narrator).
- **One loudness**: every studio line is brought to the loudness its tone asks for (−18 dB of speech for a plain line, a hushed one 9 dB
  under), not to a peak; peaks are bent under the ceiling. Lines of one voice are now equally loud without any work in the mix.
- **The answer says how it went**: `said: {takes, heard (0 exact), natural (0 inside every range), why: […], median Hz, verdict}`. Read it
  instead of fetching the sound: "ok", or what is off and what to do.
- **Words said wrong** (`lexicon.ts`): `voice.lexicon {set: {"khana": "खाना", "AI": "A I"}}` writes a word its own way in every line from
  then on. `voice.pronounce {word, tries?: […]}` says each spelling inside a short sentence, listens back and keeps the first one heard
  right. A word that EVERY take of a sentence missed is tried in other spellings by the app itself, and the one heard right is remembered
  (shown as learned). Figures Whisper writes ("2027", "4", "700%", "11") are read out as words before the comparison: a line with a year in
  it used to fail every take.
- What none of this judges is whether a delivery moves a listener. These are measurements; his ear is the last word.

**A recorded performance in a character's voice (27 Nov 2026).** `voice.act {assetId | clipId | path, voice}`: say the line the way it
should be said (any voice, any gender); the timing, stresses and pauses stay yours and the voice becomes the character's (engine
`revoice`: the recording's speech tokens decoded with the character's speaker). The result is as long as the recording to the sample.
The voice is a VolTune voice by name, or the voice of a SAMPLE: `like: <a clip of the character speaking alone, two seconds or more>`
(an earlier line, a cut from a finished film), so a voice that was made anywhere can be kept.
A character's voice is only as natural as its reference clip: a reference that scores low (UTMOS under 3) drags every line down, and
a real reader's clip given the character's voice with `revoice` makes a better reference.

**A body part is one skin through its joints (27 Nov 2026).** Never build a limb as cylinder + ball + cylinder, or a torso as balls
that overlap: every meeting shows as a ring, a ragged line or a box. Build one tube or one ringed surface through the joints, remade
before each draw from where the joints are (`scene.userData.ticks`: people.js trousersSon / shirtSon, motion.js armSkin / fingerSkin),
and begin it INSIDE the part it grows from (a leg inside the seat, a sleeve inside the chest, a finger inside the palm). Where a
surface must follow two bones, give each ring a share of each (the shirt between hips, waist and chest; the seat's underside between
hips and thighs). A turn that a real limb spreads along its length (the forearm) is spread along the tube, not left at one joint.
A point moved by such a tick needs `updateMatrixWorld(true)` there, or it is drawn a frame late. To judge a body, make a lab shot:
one pose and one close camera per second, each joint from the side it shows worst.
Two surfaces that only TOUCH (they cross at a shallow angle: a sleeve tube lying along a shoulder, a neck standing in a chest of its
own width) show a ragged line or a bright ring. Either make them one skin (blouseMaa: the neck is the body's own upper rows, with a
share of the neck's turn), or let one GROW out of the other: its first ring lies on the other's surface, a few millimetres under it
(the sleeve's armhole ring, found on the body at rest), and the next rings become its own shape. A body's ribs are narrower than its
shoulders: a chest as wide as the shoulder joints swallows the hanging arm. A line on a surface (a neckline) is clean when the mesh's
rows follow it; two rows on the line, one a little inside, make a lip.

**Meshes that grow (27 Nov 2026).** When points are added to a mesh that already has normals, throw the old list away first:
`g.deleteAttribute('normal'); g.computeVertexNormals();`. `computeVertexNormals()` alone keeps the old, shorter list; the new point
then has no normal and draws on the GPU as a black block over half the picture (blurred by the bloom), only at the full render size.
`cine.review` now names such a mesh, and `cine.progress` reports `picture.blackBlocks` for every finished render: it must be `[]`.

## Outdoors, children, and the look (27 Nov 2026)

After "the visuals are plain, no life; the children are the man copied; the walk is stiff", CodeScape gained:

- **The look** (engine.js, per shot in what `frame` returns; all off unless asked):
  `ao` 0…1 (+ `aoR` metres): ambient occlusion from the depth, at half size, blurred without crossing depth edges; it darkens shade and creases, not sunlit faces.
  `haze: [start, density, max]` + `hazeCol`: aerial haze by distance (the sky dome is left alone).
  `sun: [x, y, z]` (a far point) + `rays` (strength) + `rayLen`: sun rays from the bright sky round the sun, only when the sun is ahead of the lens.
  `split: [r, g, b, r, g, b]`: a colour in the shadows and one in the light. `ca`: a lens fringe (keep 0 or below 0.0012; it shows on leaves).
- **nature.js**: `sky(E, {sun, cover, env})` a sky dome with sun, glow and clouds that ALSO lights the scene (image-based light from the same sky); `ground(E)` packed earth from tex/ (noise, no photos; tools/textures.py makes them) with a soft edge into a tiling earth; `tree(E, {at, h, spread, seed, leaves})` trunk and limbs with a crown of leaf twigs that move in the wind and cast leafy shadows; `grass(E, place, {n, box, scale})`; `dust(E, {box})` motes in the light; `horizon(E)` a boundary wall, rooftops; `farTrees(E)`; `birds(E)` crows crossing the sky. Wind, clouds and dust follow film time, so every render is the same.
- **school.js**: `schoolBlock(E, {at, rotY, len})` two storeys, verandah, pillars, grilled windows that reflect the sky, doors, jali railing, name board, water tank, bell, pots, bags, benches; `stage(E, {at})` with the flag; `compoundWall(E, {z, x0, x1, pillars, motto})`.
- **makeKid(E, {hair, skin, slim, seed})** (people.js): a child built from the son's body, not the man scaled: the face below the eyes pressed up (children's faces are short there), bigger eyes, a small nose, a small mouth, round cheeks, thin brows, a slender neck, narrower shoulders; hair `fringe | parted | crew | curly | spiky` with locks from the crown whorl; a half-sleeved white cotton shirt (`p.sleeveTo`), tie, no bag; skin with a warm light-through edge (`skinGlow`). Give `refineHands(p, {armFrom: 0.1, armK: 0.82})` so the bare arm starts under the short sleeve.
- **The walk** (body.js stepper): the arm swings freely from the shoulder (nearly straight behind, the elbow folding as it comes forward; `o.swing`, default 0.6), the body rides 2 cm over the foot that is down (the hips' height knows it, so no leg locks), the swing side's hip drops more, the shoulders turn against the hips more, a little more lean with speed. `gesture(p, s, 'wave', k, t, {sway, high})` is a wave.
- Lessons: a big building BEHIND a line of people with the sun behind it puts them all in its shadow (keep it farther than its height ÷ tan(sun elevation)); a tree's crown shadow lands about 2 × its height away along the light; strong bump on ground in a low sun turns it grey; an attribute named `half` breaks a shader (reserved word); the review must skip per-instance lists.

## A whole school, far hills, folds in the cloth (27 Nov 2026, later)

After "a richer scale of this world, more realistic bodies, a more dramatic opening":

- **crowd.js** `assembly(E, {at, cols, rows, dx, dz, seed, skip(c, w), fold, size})`: hundreds of children for a few draw calls (instanced): boys in shirt, tie, belt and trousers, girls in a pinafore with plaits or a ponytail; ears, eyes, brows, nose, mouth; arms down or hands folded; skin per child; the classes further back older and taller. They sway as standing people do. Returns `{kids, update}`; set `kid.walk = {dir, yaw, t0, speed}` to send a child off (legs and arms swing in the vertex shader, shadows follow). Same `t0` and speed down a column keeps the file's spacing (no collisions). Keep a crowd ≥ 3.4 m behind a row whose shadows matter.
- **nature.js** `hills(E, {r, h})`: two rings of low ridges far off that keep their place as the lens moves; the haze makes them blue.
- **school.js** `cycleShed(E, {at, rotY, len, n})`: a tin-roofed stand with children's bicycles.
- **people.js** `clothFolds(p, seed)` (makeKid calls it): soft creases as bump maps on the shirt and trousers; a low sun finds them.
- A sunrise: move the sun light every frame (`sun.position = aim + dir × 70`, shadow `reach` 15–17, far = 2 × 70 + 20), set the sky dome's `uSun`, and lerp the sky's colours from absolute dawn values (gold by the sun, peach horizon, deep blue overhead) to the day's; multiplying the day colours up only turns the sky white.
- Vertex colours (and `Color.setRGB`) are linear: write palettes as sRGB hex and convert, or they come out pale.
- Depth of field: blur radius = `dof` × |d − focus| ÷ (d × focus) × height ÷ 1000 px, so `dof: 1` hardly blurs; ~18 softens people 5 m behind a 4 m focus.

## A truer walk, school-uniform details, golden-hour light (28 Nov 2026)

- body.js walk, measured against gait norms (knee ~60–70° in swing, hip +30/−15°, side sway ~±2 cm, arm swing ±15–20°, elbow 20–40°): the swing foot rises EARLY (heel up behind as the knee folds) then glides forward low (`SWING`); forward travel eases in and out instead of a symmetric arc; each step gets a small seeded jitter in timing (±3.5 %), swing and lift, so no two steps are identical; side sway 0.17, lateral 0.013; the arms swing from the shoulder with the forearm bending forward on the front swing; lean 0.04 + 0.06·speed. Turn steps keep the old arc.
- people.js kids: `kidDetails` — stitched collar points and a breast pocket with the school badge; `hairKid` strands (a jagged hairline and a per-strand shade/roughness in the shader); lips a little darker (#86463f, 0.82).
- Golden hour from a building: put ONE shadow box round the whole chapter (reach big enough to hold the occluder, one aim) or the shade line moves from shot to shot. A low sun only shades the ground near the wall-top's shadow edge — people standing there are lit above the knee. A clean light/shade line for people is the VERTICAL plane thrown by the building's end corner; find it from a top-down debug shot with a marker grid.
- A prop held out to someone reads only when tipped a little towards the lens (a flat slip on a palm seen side-on vanishes).
- Ambient occlusion sized for a room (aoR 0.35) draws a dark halo round small things on a desk in an insert: use aoR ~0.05 for close shots.
- Camera moves the review can pass: smootherstep (sm2) over long spans; smoothstep's jump in acceleration at a span's end reads as a shake.


## Actions, the Director and Recipes (1 Dec 2026)

**Why.** The owner asked for "a system which can create the rig for every situation … if we want our character to write with a pencil, the
character will perform that animation", for a way to spend far fewer tokens on a film, and for one feature both of us use for every kind
of work. These three are that. Nothing here is posed joint by joint in a film.

**Actions — `web/codescape/act.js`.** Say what a person does with a thing; the hands, the arm, the body and the eyes are worked out.
```js
import { actor, pencil, tumbler, paper, layFlat } from './act.js';
// build:
const A = c.A = actor(p, { seat: SEAT, top: DESK_Y });          // or { at: [x, z], yaw } standing; top = the table's height
let t = A.take(pen, { t: 0.5 });                                // → the time it ends
t = A.write(pen, page, 'माँ', { t, size: 0.05 });               // any text, any loaded font, any script
A.put(pen, { t: t + 0.5 }); c.rep = A.rep;                      // the review reads c.rep
// frame:
A.pose(t);                                                      // the WHOLE person, every frame; then the face, then the lens
```
- Verbs: `take(thing)`, `put(thing, { at, quat })`, `write(pen, page, text, { size, at, dur | speed })`, `draw(pen, page, strokes)`,
  `drink(cup)`, `press(point, normal)`, `steady(page)`, `look(point)`. Each returns its end; `SPAN[verb](opts)` gives its length before
  anything is built. `A.sip` and `A.pressed` (0 … 1) are for the face and the button. `A.notes` says what was decided.
- Things have a SHAPE in their own axes, and that is all a grip needs: `stick` (the point at the origin, the shaft up +Y), `cyl` (the base
  at the origin, the axis +Y), `page` (lies in its own XY, front +Z). `pencil()`, `tumbler()`, `paper()` make simple ones; `thing(obj,
  { kind, r, h })` wraps a model of your own. A thing is a direct child of the scene.
- The rules every action keeps: (1) the thing leads and the hand is put round it (the grip measures the hand's own shape: `pinchPencil`,
  `wrapCyl`, `layHand`, `poke`), so nothing floats or slides; if the arm cannot reach, the thing goes with the hand. (2) Eyes first; the
  hand travels on an arc, opens on the way, stops 4–5 cm short already turned, closes. (3) Letting go is the reverse: fingers open, the
  hand backs off, goes home. (4) Before the first frame every action is PREPARED where it will happen: how the hand sits on the thing is
  one choice for all its uses; the elbow is chosen for each use; a round thing may turn in the hand between uses; the body leans and turns
  only as far as the arm needs; no hand goes through the table (`top`), and a writing hand lies on the paper.
- Letters: `strokesOf(text, { size, font })` draws the glyphs, thins them to their centre lines (Zhang–Suen) and follows the lines, so any
  font and script becomes pen strokes (Devanagari's top bar is drawn after what hangs from it). `penPlan` times them; `inkOf` shows them.
- A flat stick is tipped up into the fingers as they close (its point stays on the table), only as far as the wrist needs.
- To add a verb: a grip that lays the hand on the thing (measure the hand's own frame, map it onto the thing's), then a segment in `actor`
  (`add(s, { t0, t1, tin, tout, pose(t), first(), last() })`), a `preps` entry that fits it, a `SPAN` entry, and a Library shot.
- Library shots (the recipes to copy): `write`, `cup`, `press`. Numbers on 1 Dec 2026: write — take 86 % / 32°, write 73 % / 16°, put 85 % /
  31°, pads 1.6 mm; cup — take 85 % / 31°, drink 67 % / 56°; press 64 % / 16°.
- Not yet: two hands on one thing, things with handles (a mug, a bag), a phone, eating, opening a door, carrying while walking, kids' and
  Maa's hands judged close. Each is one grip + one verb away.

**The Director — `web/codescape/director.js`.** A film from a short script (see `films/codescape-director/film.js`: the whole film is 14
lines). `export const { META, S } = film({ name, mark, shots: [{ id, set, cast, things, do, cams, captions }] })`.
- `set`: `desk` (seated at a table) or `wall` (standing at a bell); `cast`: `son | maa | kid`; `things`: `paper | pencil | tumbler` at the
  set's marks (`page`, `right`, `left`, `far`, or `[x, z]`); `do`: `[who, verb, …]` in order (`{ at }` pins a time, `{ gap }` the breath
  before it); `cams`: `[name, when]` with `when` in seconds or the verb it cuts on; `captions`: `[t0, t1, text]` (`*word*` in the accent).
- Every time is known when the file loads (a verb's length is `SPAN`), so `cine.open`, renders and sound can be planned before a build.
- `shots[i].frame(t, c, cam)` may still change the picture after the director has posed it: a script does not close any door.
- A new place is a function in `SETS` that builds itself to the person's size and names its marks and cameras; a new thing one in `THINGS`.
- Not yet: speech (lines with voices and lip movement), walking between marks, two people acting on each other, outdoor sets.

**Recipes — `recipe.save / run / list / remove`.** Any chain of commands under one name, with blanks: `{{film}}` alone keeps its kind (a
number stays a number); inside a longer text it is written in. `recipe.run` answers in short (how many steps ran, the failure, the last
result). Built in: `film.finish {film, width, height, name}` (review → render → wait → look-over) and `film.look`.

**Short answers** (the same day): `help` is an index (a group, one command or a search on request; `all: true` for everything), `state` is
the project in a few lines (`full: true` for every clip), `cine.progress` and `cine.review` say only what matters (`log: true`,
`full: true` for the rest), `cine.wait` waits for a render in one call, and a finished render is compared with the film's own stills
(`picture.differs`; `cine.check` does it again for any video). If the graphics card's encoder will not open, the processor encodes and the
answer says so.

**Three faults that only the PC's render showed** (all found by looking at the rendered file, never by a still):
1. A 2D canvas redrawn every frame (the overlay, a phone's screen) froze after a few frames in the hidden render windows. The engine's
   overlay is now kept in memory (`willReadFrequently`); a film's own live canvas comes from `kit.liveTex(w, h)`.
2. Points that move every frame (a fireball's tail) vanished: three.js kept the bounding sphere of the first picture. `frustumCulled = false`.
3. A sheet lost moments that fall between two frames (1.35 s at 30 a second): the page named the file by the frame it drew.
