# Homework (the weekly film of 6 Dec 2026)

A man at 2 a.m. and the boy he was at ten write to each other on one notebook page, fifteen years apart.
"Are we happy?" – "I forgot how." – HOMEWORK: 1. Make a plane. 2. Throw it. 3. SMILE. – 10/10.
110.6 s, 1920x1080, 24 fps, 13 shots, three spoken lines. Made in the cloud workspace with no PC (see `tools/workspace/SETUP.md`, "Cine without the app").

## Files
- `film.js` – the film (`// @engine codescape`). Two rooms built by `room()`, every desk shot by `deskShot(id, spec)`; the throw (`a6`) and the landing (`k5`) are written out by hand.
- `cues.mjs` – runs the film in node and writes `cues.json` (every write, ghost line, cut, press, throw, landing with its film time). The sound, the captions and the Shorts are all timed from this file, never by hand.
- `audio.py` – score, room tones, pencil, paper, the switch, the plane; lays in `vo/n1.wav n3.wav n4.wav` (voice am_adam from the app's `voice.say`). Then one limiter pass to -14 LUFS / -1.5 dBTP.
- `meta.py` – English and Hindi caption tracks (the handwriting is captioned where it can be read) and the upload details for the film and both Shorts.
- `shorts.py` – two 1080x1920 Shorts cut from the finished master: a 1080-wide window moved per camera set-up, a blurred copy behind it, one headline plate.
- `thumb.py` – the thumbnail from two frames of the film.

## Build
```
cp ../../web/codescape/*.js ../../web/three.module.js .      # the film carries its own engine files; fonts/ and tex/ from web/ too
node cues.mjs .                                             # cues.json
python3 audio.py && ffmpeg -i audio_raw.wav -af "volume=6.9dB,alimiter=level_in=1:level_out=1:limit=0.74:attack=4:release=80:level=disabled" audio.wav
node ../../tools/review/run.mjs .                           # must end "REVIEW: clean"
node ../../tools/cli.cjs render . && node ../../tools/cli.cjs join .
python3 shorts.py <master.mp4> audio.wav && python3 meta.py
```

## What the review of the first cut changed (keep these)
- A face is filmed from across the desk a little under eye level, chest and head (`CAMS.face`). A lens at page height looking up made a column of the neck, an adult's jaw on the boy and shoulders as wide as the frame.
- The page's glow comes from in front at chin height. A light from under the face lit the floor of each eye socket: pale boxes under the eyes.
- The desk lamp stands beside the notebook with its head over its own foot. A head hung over the page stood between every wide lens and the sitter's chest.
- Cut from a face to the writing hand as the lean begins (the head dives out of a held frame half a second later).
- An end line sits in headroom the shot was framed to have (`wide {ty}`), never on hair.
- A pencil lying on a desk points across the lens, not along it (along it, it reads as a pencil standing on its tip).
- `LOOKCLK.now` / `LOOKCLK.id` are set every frame of every shot (or heads snap); gaze targets are never behind the sitter.

## What the second review changed
- The boy is filmed at his desk from the window side (`CAMS.kmed`), never chest-up. In a chest-up the model's long face and wide neck read as a tired adult; in his room, with his lamp, his bed and his things, he is ten.
- What the other one wrote before the cut is already on the page (`pre`); only the end of the last line is still arriving (`ghosts […, from]`). "Ye" used to appear on the boy's page after most of "I forgot" was there.
- A warm smile has open eyes, lifted brows and a lifted head (`FX.warm`, gaze `think`). A smile with lowered lids over a lowered head read as a smirk.
- A thing that was used up is gone from the set afterwards (`R.pileTop.visible = false` once the report is a plane).
- A drawing on the wall is either whole in the frame or out of it (behind his head only "IG)" of "ME (BIG)" showed).
