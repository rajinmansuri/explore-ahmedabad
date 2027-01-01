# Amdavad Diaries V7 · Faces of the Riverfront

Open [Amdavad-Diaries-V7.html](../Amdavad-Diaries-V7.html) and choose **Character & clothing**. Select Neel, Kavya or Mihir. Try the indigo shirt, madder kurta and mint sports top. Turn the model or switch to Portrait, then choose **Apply** and **Start at the kitli**. The same wardrobe is available from Pause.

This local prototype builds on the [V6 district](../v6/README.md). V7 focuses on character movement, close interactions and continuity between walking and driving. All 3D character geometry, clothing patterns and pose calculations in this version are original procedural work. The game needs WebGL 2 for the character view. If that context is unavailable it opens the existing playable top-down view.

![Kavya outside the Riverfront kitli](qa/Kavya.png)

## A first trip

- Walk forward to Jitu. Press **E** or tap **Talk**, then buy chai for ₹15. Stand on the promenade side of either red stool. Press **E** to sit and **E** again to rise. Moving will also get you up. Press **P** in third person for a phone close-up where there is room.
- Follow the gold cue west to the motorcycle. Press **F** and ride north. **WASD** moves or drives, **Shift** sprints and **Space** jumps or applies the handbrake. Drag to look around, use **C** to change camera and **M** to open the map.
- Stop at the red light. Take the slip road towards Ashram Road and cross the eastbound deck alongside the old Ellis Bridge. **G** can drive and park this leg for you. Steer or brake to take control.
- At Bhadra Fort stop and press **F**. Walk to Reva and take the kite paper. Carry it to Iqbal near the three arches of Teen Darwaja. His ₹145 payment starts the evening market sequence.
- Walk through the central arch and get into the auto. Continue east to Manek Chowk. **G** works on this leg too. Try Nisha’s bhaji pav for ₹35. With no fines, the original ₹80 becomes ₹175.
- **Esc** opens Pause. Save, change clothing, toggle rain or night, or enter photo mode. **I** shows inventory. On a touch screen use the left stick, drag to look, and use the labelled buttons on the right. See the [complete shared control list](../v6/README.md#controls).

## Keeping an evening

The game saves to a separate V7 local storage key. If a valid V6 save is visible to the same browser origin and no V7 save exists, **Bring in V6 save** copies it to V7. Browsers can isolate local HTML files from one another. Applying a new look on the title screen also updates an existing V7 save. Cancel discards preview changes.

Money, progression, clothing, vehicle positions and settings survive a reload when storage is available. Resume starts at rest. Sitting resumes standing at the approach point. Transient poses, traffic and camera transitions can change. V5 and V6 remain independently playable.

## Source and tests

The standalone file embeds its resources. To run the modular source, serve the repository root and open [the V7 entry point](http://localhost:8080/v7/).

    python3 -m http.server 8080 --bind 127.0.0.1

Development uses Node 24. Run the following from the project root.

    npm --prefix v7 install
    npm --prefix v7 run build
    npm --prefix v7 test
    npm --prefix v7 run test:ui
    npm --prefix v7 run test:traffic
    sha256sum -c v7/qa/references.sha256

The [browser benchmark](http://localhost:8080/v7/tests/bench.html?v=7) renders the same 60-frame test for either version. [QA.md](QA.md) includes test conditions, actual gameplay captures, known limitations and readiness criteria. The [V5 audit and roadmap](../v6/AUDIT.md) remains the project-level reference.

## How the characters work

| Source | Responsibility |
|---|---|
| [wardrobe](src/wardrobe.mjs), [human](src/human.mjs), [face](src/face.mjs), [surface](src/surface.mjs) | Character profiles, clothing, facial contours, fabric atlas, indexed mesh construction and joint weights |
| [rig](src/rig.mjs), [animation](src/animation.mjs), [curves](src/curves.mjs) | Shared skeleton, two-link arm and leg solvers, stride curves, action blending and expressions |
| [game](src/game.mjs) | Fixed-step gait, impact and landing state, seat interaction, purchases and validated save upgrades |
| [cast](src/cast.mjs), [props](src/props.mjs) | Placement, detail selection, pool of 36 street actors, helmet, cup, parcel, food and phone |
| [view](src/view.mjs), [main](src/main.mjs) | District integration, camera framing, wardrobe preview, keyboard and touch menus, browser storage and offline startup |

The V6 modules supply the district, HUD, input, sound, camera boom, traffic and vehicle simulation. The V5 distribution supplies the underlying environment and Three.js. Keep those directories together when moving the source. See the [map licence](../dist/MAP-LICENSE.txt), [OpenStreetMap source](../dist/map-source.osm), [Three.js licence](../dist/vendor/THREE-LICENSE.txt) and [Noto licence](../dist/vendor/NOTO-LICENSE.txt). © OpenStreetMap contributors. Map data is available under ODbL 1.0. The character designs and reconstructed stalls are fictional. The final approach to Manek Chowk extends beyond the street extract and remains an artistic interpretation.
