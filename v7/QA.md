# V7 test report

**Build** · Local standalone HTML and modular source, version 7.0.0-alpha.1. The shared environment, map and handling are inherited from V5 and V6. [Reference checksums](qa/references.sha256) cover both earlier standalone builds, the distribution and the V6 source and tests.

## What the game actually rendered

These 1280 × 720 Medium captures came from the game on an offscreen Mesa GLES context through a local Node adapter. Canvas HUD graphics were composited at native size for the trip. Portraits, conversations and action studies show the game renderer on its own. Browser menus, HTML subtitles and touch controls are absent. No concept art or replacement scenes were used. All 21 frames returned GL error zero.

| Sequence | Frames |
|---|---|
| Wardrobe | [Neel](qa/Portrait.png) · [Kavya](qa/Kavya.png) · [Mihir](qa/Mihir.png) |
| Pose checks | [Sit at the kitli](qa/Kitli.png) · [Phone](qa/Phone.png) · [Sprint](qa/Run.png) · [Jump](qa/Jump.png) |
| Riverfront | [First view](qa/Riverfront.png) · [Jitu](qa/Jitu.png) · [Drink chai](qa/Chai.png) · [Mount](qa/Mount.png) |
| Road | [Red light](qa/Signal.png) · [Ellis Bridge](qa/Ellis.png) · [Bhadra Fort](qa/Bhadra.png) |
| Delivery | [Reva](qa/Reva.png) · [Teen Darwaja](qa/Teen.png) · [Iqbal](qa/Iqbal.png) |
| Manek Chowk | [Auto at night](qa/Manek.png) · [Counter](qa/Supper.png) · [Nisha](qa/Nisha.png) · [Bhaji pav](qa/Bhaji.png) |

![Chai beside the Sabarmati](qa/Chai.png)

![An evening drive through the reconstructed night market](qa/Manek.png)

## Automated checks

| Coverage | Evidence |
|---|---|
| Geometry | [Character tests](tests/characters.mjs) checked all nine playable combinations plus eight residents at two detail levels. All 25 meshes had finite attributes, valid indices and normalised weights, including blended vertices. Each skeleton contains 23 joints. |
| Animation | The measured gap between the lip marker and cup rim stayed under 0.5 mm at full lift in 101 samples. The palm markers met both rotating motorcycle grips within numerical precision across 101 angles from −0.55 to +0.55 radians. A separate 61-sample lift checked elbow and hand clearance. These are rig measurements. They do not measure skin contact or finger closure. |
| Physical response | Checked gait state at 30, 60 and 144 display updates per second, contact targets over four speeds, terrain offset, jump tuck, blinking, speaking, parcel, phone, two stools, getting on and off the motorcycle, collision recoil and recovery. Shared V6 physics and camera tests passed. |
| Playthrough | [Replay](tests/trip.mjs) used walking inputs and vehicle assist without teleporting. ₹80 → ₹65 after chai → ₹210 on delivery → ₹175 after supper. It stopped at red, crossed the bridge, parked at Bhadra at simulation second 262.7 and reached Manek Chowk at 387.3. Switching to the auto, loading mid-job, preventing duplicate payment and final save round-trip all passed. The replay aims the camera for selected shots. Wardrobe and pose studies use separate starting positions. |
| Traffic | [Six runs](tests/traffic.mjs) through staggered signal timing and continuing traffic parked within two metres of the Bhadra goal without player damage or fines. |
| Saves | Reject malformed appearance values and invalid versions. Restore a valid V6 save into an independent V7 key. Verified the original remained byte-identical. Confirmed appearance persists through starting, wardrobe cancellation, changing outfits, saving and resuming. |
| Packaged interface | [jsdom checks](tests/ui.cjs) used keyboard at 1280 × 720 and synthetic pointer events at 844 × 390. Tested wardrobe selection, talking, buying tea, map, inventory, phone, rebinding, pause, focus loss, touch mount, steering with throttle, braking and simulated gamepad axes and buttons. This fast suite skips WebGL, font embedding and atlas blits. |
| Packaged 3D | A separate full HTML run used jsdom with the software GLES adapter at 844 × 390. Checked the wardrobe preview, turn and portrait buttons, start, view changes, rain, night, map, save and load. No reported JavaScript or GL errors. Node emits a module-type warning for the shared Three.js files. |

## Paired rendering measurement

The same [benchmark](tests/bench.mjs) ran in separate Node processes with software GLES at 960 × 540 on Low. Each sample includes one fixed simulation step, traffic, the motorcycle scene and a graphics finish call. Five frames warmed the renderer. The next 60 were timed. HUD, browser page layout and presentation were excluded.

| Measurement | [V6](qa/benchmark-v6.json) | [V7](qa/benchmark-v7.json) |
|---|---:|---:|
| Average throughput | 27.1 FPS | 26.5 FPS |
| Median frame | 35.1 ms | 36.0 ms |
| 95th percentile | 45.1 ms | 54.7 ms |
| World and renderer setup | 3.93 s | 3.83 s |
| First frame | 594 ms | 543 ms |
| Final submitted draws | 301 | 290 |
| Final triangles | 144,099 | 145,083 |
| Process RSS including Node and Mesa | 948 MiB | 934 MiB |

V7 submitted fewer draws and had a slower 95th-percentile frame in this pair. Short traces on this host vary considerably. Another paired run measured 26.6 and 26.8 FPS. A separate V7 run reached 33.1 FPS. These measurements cannot establish a reliable speed difference or qualify a target device. The earlier V6 report used a different run. An optional [browser entry point](tests/bench.html) exercises the same measurement function on a host with WebGL 2.

## Remaining work

- The bodies are stylised procedural meshes with a common skeleton. Facial animation uses gaze, jaw motion and blinking. Hair, hands, skin shading and clothing need authored production assets, corrective shapes and more joint limits. High bends and seated poses can intersect fabric. Pose blending is procedural. There are no motion-capture clips, detailed fingers, voice synchronisation, climbing or bicycle animations.
- Only the player, four merchants and the visible street pool use this rig. Background vehicle occupants retain older assets. Crowd logic and traffic schedules come from V6. The rig pool is capped at 36 street actors. At high density distant people can pop in and out.
- The district is built at startup. Full-city streaming and a photorealistic environment remain future work. The V6 map limitations, including the artistic old-city market extension, still apply. The next vehicle pass needs measured seat, grip, door and pedal positions for each model, animated entry through openings and hardware profiling.
- Chrome could not launch under the workspace sandbox restrictions. Desktop and mobile browser layout, physical gamepads, touch latency, audio, vibration and tilt require device validation. The optional benchmark page was not opened in a native browser. No live deployment was made.
