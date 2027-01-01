# V6 prototype test report

**Scope** · Local builds only. The complete playable trip was exercised programmatically with active traffic and a constant 60 Hz simulation step. The automated driver applied the same steering, throttle and brake model as manual controls. Recorded inputs exercised walking between counters. The route test contains no player teleport. It waits before departure to reach a red phase, turns the camera for landmark framing and restores progress between the two kite traders.

## Actual gameplay captures

The images below are 1280 × 720 frames of the game running the [trip replay](tests/trip.mjs) on Medium. The renderer used an offscreen Mesa GLES context with a local Node adapter and a Canvas 2D HUD. Both layers were drawn by V6 and composited at their native dimensions. These are renderer captures without browser chrome or HTML controls. Browser font substitution, antialiasing and shadows can differ. The Manek approach and night market are interpretations.

| Scene | Submitted draws | Triangles |
|---|---:|---:|
| [Jitu’s kitli, west bank](qa/Riverfront.png) | 358 | 182,333 |
| [Waiting at the red light](qa/Signal.png) | 401 | 180,332 |
| [Motorcycle on the eastbound deck](qa/Ellis.png) | 420 | 200,984 |
| [Parked bike and Bhadra Fort](qa/Bhadra.png) | 376 | 230,985 |
| [Parcel on the way to Teen Darwaja](qa/Teen.png) | 241 | 100,049 |
| [Auto at the night market](qa/Manek.png) | 234 | 276,949 |
| [Nisha’s food counter](qa/Supper.png) | 61 | 138,785 |

![Motorcycle crossing the Sabarmati](qa/Ellis.png)

![The night market from the auto](qa/Manek.png)

## Results

| Test | Observed outcome |
|---|---|
| V5 baseline | All eight supplied Node suites passed. [SHA-256 manifest](qa/V5.sha256) matched the standalone V5 file, dist modules, maps and vendors after development. |
| V6 motion | Identical motorcycle state after three seconds at 24, 30, 45, 60, 90, 120 and 144 input frames per second. Braking from 11 m/s covered 6.41 m dry and 8.47 m wet on the bike, 9.08 m dry in the auto. These are controller outputs and have no real-world calibration. |
| Contacts and camera | Tested steering while braking, reverse, handbrake, damage, vehicle contact, recovery, water and street constraints via shared tests, signal fine, jumping, camera-relative walking, first-person height, FOV change, and boom shortening against a stall and parked motorcycle. |
| Full trip | ₹80 starting cash, ₹15 tea, motorcycle mount, red stop, bridge crossing, parking, Reva conversation, save and reload, handoff to Iqbal, ₹145 credited once even after a repeat interaction, auto mount, night market and ₹35 supper. Final balance ₹175. Bhadra at simulation second 262.7 and the square at 387.3. Final save round-trip matched. |
| Traffic variation | Six additional assisted bike runs with staggered signal time and a continuing traffic population parked within two metres of the target. No player vehicle damage or red-light penalties. An earlier pass found impacts at the slip road. Widening turning clearance, moving a walking path off the parking approach and reducing market speed resolved those cases. |
| Packaged UI | Executed the offline bundle in jsdom at 1280 × 720 and 844 × 390. Keyboard and synthetic pointer tests covered the counter, payment, HUD mode changes, map, inventory, phone, key reassignment, save, continue and focus loss. A saved position by the bike exercised touch mount, concurrent steering and acceleration, braking and simulated gamepad buttons, trigger and right stick. The fast DOM suite skips font/OSM download markup and atlas blits. |
| Packaged 3D | Loaded the complete offline HTML separately in jsdom with the software GLES adapter at 844 × 390. Started play, cycled views, switched rain and night, opened the map, saved and reloaded. No captured script errors or GL errors. All seven replay frames also returned GL error zero. |
| Validation | Malformed, negative-balance and out-of-bounds saves rejected. V6 uses a separate key. Node reports a module-type warning for the shared V5 Three.js vendor files, which still load successfully. |

## Performance

The available machine exposed a 12th Gen Intel Core i5-12400 and no hardware graphics device. Local software rendering through Mesa was the available measurement path. A short 960 × 540 Low trace started at the parked motorcycle with live traffic. Each frame included a simulation step, the 3D scene and a GPU finish call. It excluded the DOM, HUD, real-time input and browser presentation. Five warm-up frames were removed, then 60 consecutive render times were sampled.

| Measurement | Initial | After grouping static instances and disabling inactive lights |
|---|---:|---:|
| Mean throughput | 8.6 FPS | 10.1 FPS |
| Median frame | 102.6 ms | 85.8 ms |
| p95 frame | 135.1 ms | 114.3 ms |
| First rendered frame | 4.28 s | 3.41 s |
| World and renderer construction | 9.10 s | 9.65 s |

Last frame after the change submitted 301 draws and 144,099 triangles. The process used approximately 977 MiB RSS including Node, Mesa and the harness. This small, variable-load sample is insufficient to attribute a reliable speedup. V5's static comparison view in the audit differs in location and workload. **No target device has been performance-qualified.** The immediate optimisation priority is to bake district cells offline, stream only needed assets, cap mobile resolution and test on representative GPUs. The current implementation still constructs the whole district at startup.

## Limits and release gates

- Chrome and the installed headless shell both aborted at startup because the sandbox denied local process communication. Permission policy declined the request to run Chrome outside the sandbox. The Vercel site could not be retrieved. The packaged HTML, software renderer and DOM were tested locally. There is no native-browser layout sign-off, physical controller, accelerometer, vibration, audio listening or Android/iOS test. Run the same trip in actual browsers before publishing.
- The main road graph and footprints are from the bundled OSM extract. See the [map plan](AUDIT.md) for IDs. The plaza, props, widths, light cycle, bridge heights and architectural details are approximate. Most of the route east of the extract is illustrative. No local photo survey, turn-restriction audit or resident recognition panel was available.
- Movement is planar with a simplified tyre model, steering slew, limited grip, visual pitch and roll, and scalar damage. No rigid-body suspension, destructive deformation or real gearbox. Collision proxies do not cover every street prop. Recovery moves the current ride to a nearby centreline. Traffic still loops and can queue oddly. Guidance supports two prescribed legs and cannot reroute the whole city.
- Bodies use V5 jointed mesh parts and pose animation. Hands, feet, mount contacts, crowds, car interiors and camera clearance still need art and playtesting. Four merchant interactions, one optional delivery and a partial phone are included. There is no full economy, police AI, interior system, speech, music, continuous day cycle or replacement of the V5 campaign. Engine and horn effects are synthetic.
- Next acceptance run should cover physical keyboard, mouse, multitouch, gamepad, browser file storage and hosted storage, thermal stability, ten-minute rain/night loops, corrupted saves, asset failures, GPU context loss and blind recognition of the three landmarks. Use the [V6–V15 production plan](AUDIT.md) to sequence expansion.

