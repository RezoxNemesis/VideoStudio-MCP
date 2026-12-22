# Two Shorts for 27 Dec 2026: New Light (DNA worm) and Future Peek (Opus 5.6)

Made in a cloud workspace with 2 processors and no graphics card. Paths inside the scripts are the workspace's (`/home/claude/...`).

- `newlight/`: a small 3D renderer in ISPC (`cell.ispc`: DNA helix, worm, embryo, chromosomes, nucleus) and the film (`film.py`). About 3 s a 1440x2560 frame.
- `futurepeek/`: the eagle (`eagle.py`, every feather is geometry), the valley, the woman (MakeHuman body, CMU take 07_01, own cloth solver), Tower Bridge, the gearbox (`cad.ispc`) and the edit (`comp.py`). Eagle and woman are drawn by Blender's Cycles (`pip install bpy`) at 1080x1920 over larger backdrops, then enlarged to 1440x2560.
- `audio/`: voices from this repo's own voice engine (`desktop/voice/worker.mjs`), scores with the GeneralUser GS sampled instruments, effects and the mix (-14 LUFS).

Order for Future Peek: `girl.py` (walk and cloth), `bridge.py`, `road.py`, `rgirl.py 44 160`, `valley.py AB`, `rbird.py B1 B3 B2`, `comp.py render 0 1436`. The road strip was laid into the bridge picture by hand with a mask along the kerb.
