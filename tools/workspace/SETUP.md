# VideoStudio 2 in a Claude workspace (no PC needed)

When the owner's PC is off, Claude runs the real VideoStudio 2 desktop app inside its own Linux workspace, on a
virtual screen, and drives it with the same commands the PC's connector takes. This is how films are built, checked
and rendered without the PC. It is slow (2 cores, no GPU): about 3.5 frames a second for a half-size draft, about one a
second at 1080p, and a spoken line takes minutes — plan short films with few lines.

**Steps 1–4 were run again on an empty machine on 5 Dec 2026 (the weekly film "Homework") and corrected where they
failed. If a step fails, fix it and correct this file.**

## 1. The repository
    git clone --depth 1 -b desktop https://github.com/RezoxNemesis/VideoStudio-MCP /home/claude/videostudio-mcp
    cd /home/claude/videostudio-mcp && ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci && (cd desktop && npm ci) && (cd desktop/film && npm install)
`ONNXRUNTIME_NODE_INSTALL_CUDA=skip`: without it onnxruntime-node's install script fetches the graphics-card build from a
GitHub release, the workspace's proxy refuses that, and `npm ci` fails.

## 2. The app (the newest desktop release, unpacked)
    mkdir -p /home/claude/ws && cd /home/claude/ws
    TAG=$(gh api "repos/RezoxNemesis/VideoStudio-MCP/releases?per_page=30" --jq '[.[] | select(.tag_name | startswith("desktop-v"))][0].tag_name')
    ID=$(gh api "repos/RezoxNemesis/VideoStudio-MCP/releases/tags/$TAG" --jq '.assets[] | select(.name | endswith(".AppImage")) | .id')
    gh api "repos/RezoxNemesis/VideoStudio-MCP/releases/assets/$ID" -H "Accept: application/octet-stream" > VideoStudio.AppImage   # 1.07 GB, about a minute (`gh release download` is refused in a cloud session)
    chmod +x VideoStudio.AppImage && ./VideoStudio.AppImage --appimage-extract > /dev/null                           # → squashfs-root/

## 3. Wire the unpacked app to the working tree (so engine changes are live)
    cd /home/claude/ws/squashfs-root/resources
    mv app.asar app.asar.orig && ln -s /home/claude/videostudio-mcp/desktop app
    mv film film.pkg && ln -s /home/claude/videostudio-mcp/desktop/film film
    (cd /home/claude/videostudio-mcp/desktop && npm run web)        # the window bundle (30 s); again after any src/** change
stage-assets (the motion library), ffmpeg and the voices stay the release's own.

## 4. Start it and drive it
    cp /home/claude/videostudio-mcp/tools/workspace/{relay.mjs,start.sh} /home/claude/ws/ && chmod +x /home/claude/ws/start.sh
    /home/claude/ws/start.sh                       # the relay on 127.0.0.1:8787 + the app under xvfb (a small screen, Vulkan off); prints the app's status
    cd /home/claude/ws
    node relay.mjs run '[{"op":"help"}]' --wait 55
    node relay.mjs run '[{"op":"code.new","name":"My Film","template":"starter","width":1920,"height":1080,"fps":30,"langs":["hi"]}]' --wait 90
    node relay.mjs run '[{"op":"code.open","film":"My Film"},{"op":"code.build","draft":true,"only":["__none__"],"sound":false,"subs":"none","sensei":false}]' --wait 280   # solve the motion only
    node relay.mjs run '[{"op":"code.open","film":"My Film"},{"op":"code.build","draft":true,"subs":"none","sensei":false}]' --wait 285                                    # draw a draft
    node relay.mjs status ; node relay.mjs result <job>                                                                                                               # a build still running
Needs `xvfb-run` and `node`. Background processes stop between turns: run start.sh again. A relay call returns after
about five minutes even if the build goes on: poll `status` / `result`. Stop the app with
`pkill -f squashfs-root/videostudio` when done. Films live in /root/Videos/VideoStudio/Code/<Name>/ (film.js, seq/*.js,
script.json, cues.json, project.json, vs.js); finished files in its .vs/out/.

### Voices here (learnt 5 Dec 2026: three lines cost an hour before these were known)
- start.sh sets `VSD_NO_VULKAN=1`. With Vulkan "on" the app listens back to every take through WebGPU drawn in software: the
  line sits at "Acting the line… 0%" for good and the window is killed after some minutes. With it off the takes are heard
  on the processor (Whisper small / turbo) and a line of ten words takes 3 to 5 minutes (the first one longer: the models load).
- While a line is spoken the app's own drawing process (software GL) takes both cores and the voice worker (niced +10) gets a
  tenth of one. Give the worker the processor:
      for t in $(ls /proc/$(pgrep -f voice/worker.mjs)/task); do renice -n -5 -p $t; done
      G=$(ps -eo pid,pcpu,args --sort=-pcpu | awk '/squashfs-root\/videostudio --type=/ {print $1; exit}'); for t in $(ls /proc/$G/task); do renice -n 19 -p $t; done
- `voice.studio {install: true}` first (1.5 GB from Hugging Face, two minutes). `voice.say {…, file}` must name a file under the
  app's own folders (`/root/Videos/VideoStudio/…`): anywhere else the line is spoken, then refused ("Outside your folders") and lost.
- One heavy job at a time (8 GB): a review, picture sheets and a voice together got the app's window killed.

### A Cine / CodeScape film needs no app at all
    cd /home/claude/videostudio-mcp/desktop/film/cine
    node tools/cli.cjs sheet <film dir> <shot> 1.0,2.5,4.0 4 480 270     # moments of a shot in one picture (headless Chrome is already installed)
    node tools/cli.cjs frame <film dir> <shot> 3.4 1920 1080             # one frame at full size
    node tools/review/run.mjs <film dir> [shot]                          # the deep review (the film folder carries its own copy of web/codescape/*.js + three.module.js)
    node tools/cli.cjs render <film dir> all 1920 1080                   # pieces of 150 frames in <film>/out/seg, then joined
Measured on 5 Dec 2026 (a lit room, one person, shadows, ambient occlusion, 1920×1080): 0.6–0.7 frames a second for one render,
about 0.5 each for two side by side. Two side by side: copy the film folder (links to the modules, its own film.js with only
the later shots in `META.order`), render both, move the second's `out/seg/*.mp4` into the first's and `join` (pieces are named
by shot, so they fit). film.js is read again for every piece: a later shot may still be corrected while the early ones draw.
What the review cannot see: how long a line of writing takes in the picture (it has no glyphs). Give every `A.draw` / ghost
line its `dur` (act.js keeps it exactly since 5 Dec 2026) and look at a sheet of the last second of every shot.
To draw single pieces again after a correction: move just those files out of `out/seg` and run `render` again (pieces that
are there are kept; `render` ends with the join). A list of shots in place of `all` did not hold the render to those shots on
5 Dec 2026 (it went on into the next shot; not looked into): use the folder copy with a shorter `META.order`. A render that is
killed leaves its Chrome drawing: `pkill -f cine-chrome-<pid of the killed node>`. The app, a voice job and two renders
together ran the container out of memory (a render's Chrome was killed in the middle of a piece): voices first, then renders.
A finished film with its sound, captions, Shorts and thumbnail scripts: `desktop/film/cine/films/homework/` (read its README).

## 5. Checking without the app (fast)
    cd /home/claude/videostudio-mcp/desktop/film
    node devtests/frame.mjs <film dir> out.jpg seq_shot@1.0 seq_shot@2.0 --scale 0.5 --cols 2   # frames (t = seconds into the shot)
    node devtests/sensei.mjs <film dir> <seq>                 # the judge;  SHOW=foot-slide node devtests/sensei.mjs … prints each finding
    node devtests/gait.mjs <film dir> <seq> <actor> [from] [to]   # a walk or a run by numbers
    node devtests/steps.mjs <film dir> <seq> <actor> <bpm>        # steps and bounce against a tempo
    node devtests/where.mjs <film dir> seq_shot@t actor:wrist.L   # where a joint is
    node devtests/moves.mjs pick up a bag                         # the code collection: proven moves with rules, clips, code, checks
    python3 tools/workspace/sheet.py video.mp4 out.jpg 0 10 --n 24 --w 300   # a strip of frames from a finished video
The handbook is desktop/film/API.md. Things learnt the hard way: a long box is sorted by its middle (cut trains and
walls into short pieces); surface detail (DET.marks) is not drawn on a face that reaches behind the lens (short pieces
again); never speak many lines here; `pose: 'sit'` is a seat on the GROUND.
