# Amdavad Diaries V6 · An evening in the old city

Open **[Amdavad-Diaries-V6.html](../Amdavad-Diaries-V6.html)** in a recent desktop browser. It includes the district, fonts and engine. Choose **Start at the kitli**. A WebGL 2 context enables the 3D view. The overhead view supports the same walk, drive and mission logic when the browser cannot create that context.

This is a playable V6 prototype. The route connects the west bank to a night market in one world. [V5](../Amdavad-Diaries-V5.html) remains the reference for Open City and The Last Kite, with independent saves. The [audit and engine decision](AUDIT.md) covers the production plan and estimates. See the [test report and real game captures](QA.md) for measured results and known gaps.

## First evening

1. Walk to the counter directly ahead. Talk to Jitu and buy masala chai for ₹15. You start with ₹80. Conversations have Romanised Gujarati lines with English text. You can decline the purchase.
2. Turn west and follow the gold cue about 98 metres across the promenade to the red motorcycle. Wait for passing traffic, walk up to the bike and press F. It starts as you mount.
3. Ride north. Brake before the white line at the signal and take the left slip road towards Ashram Road. Follow the road round to the eastbound deck beside the old iron bridge. **G** lets the game steer, accelerate, brake and park on this route. Steering or braking returns control to you. The guide works close to the gold path and facing forward. A red light violation costs up to ₹10.
4. Get off at Bhadra Fort. Walk to Reva’s counter and accept the kite-paper errand. Carry the parcel east through the stalls. Give it to Iqbal, immediately west of the three arches. He pays ₹145 once and the market lights come on.
5. Walk through the centre arch to the green and yellow auto. Take it east along Gandhi Road. G also works on this second leg. Stop in the night market and try Nisha’s bhaji pav for ₹35. With no fines the wallet should show ₹175. The vehicles remain where you left them.
6. Use **Esc → Save & title → Continue evening** to resume. The game also saves purchases, handoffs, vehicle changes and state at roughly ten-second intervals in local browser storage. Saves include parked vehicle positions, damage, lights, money, parcel, visits, clock, weather and viewpoint. Vehicles resume at rest. Traffic and mid-animation poses can change. File location, browser profile and private browsing settings affect storage. A new evening replaces this single V6 slot after confirmation.

The route is optional. You can leave the markers and explore, including in the hatchback parked south of the motorcycle. Gold lines on foot show the direction to a goal. Use the walkable side of a counter, away from the solid back wall. GPS is an in-game aid only. On the full map the orange boundary marks the edge of the V5 street extract. The final market approach is an artistic interpretation.

## Controls

| Action | Default keyboard / mouse | Touch or controller |
|---|---|---|
| Walk or steer | WASD or arrows | Left stick |
| Sprint | Shift | Full touch deflection or left stick click |
| Look / change view | Drag, wheel to zoom, C | Drag or right stick, View or Y |
| Jump or handbrake | Space | Jump / Skid or A |
| Enter or exit at rest | F | Ride / Exit or B |
| Talk or accept | E | Talk and tap a reply, or X |
| Accelerate / brake, then reverse | W / S | Go / Brake or right / left trigger |
| Route assist | G | Assist or right stick click |
| Horn / headlamp | H / L | Horn / pause menu or bumpers |
| Recover on a nearby road | R | Pause menu |
| Map, phone and inventory | M, P and I | Map and pause menu |
| Pause, time, rain, graphics, bindings and photo mode | Esc | Pause or Start |

Settings include camera sensitivity, analogue steering sensitivity, touch vibration and opt-in tilt steering. Device support varies. The simulated gamepad uses the standard mapping and menus are easiest with a pointer. Photo mode freezes the world and hides the HUD while you drag to frame a shot.

## Source and build

Serve the **project root** to use the modular source directly. Open [the local V6 entry point](http://localhost:8080/v6/) after starting the server.

    python3 -m http.server 8080 --bind 127.0.0.1

For a static host, publish the bundled V6 HTML as index.html in its own directory, or host v6/ alongside dist/. Keep the V5 distribution intact. No runtime web service, account or key is needed. For the build and automated tests use Node 24 and the pinned development packages.

    npm --prefix v6 install
    npm --prefix v6 run build
    npm --prefix v6 test
    npm --prefix v6 run test:ui
    npm --prefix v6 run test:traffic
    sha256sum -c v6/qa/V5.sha256

The optional bundler embeds the two JSON resources, Gujarati font, OSM extract, credits and dependencies. The source modules remain authoritative.

- **world.mjs** prepares a copy of the extract, preserves the old-city plaza, projects landmarks, builds paths and updates street actors. **motion.mjs** owns the simulation clock, walking, vehicle parameters, collision and route-following inputs.
- **game.mjs** owns the evening, merchant choices, transition timing, checkpoints and save validation. **input.mjs** converts keys, tracked pointers and gamepad states into common actions. **main.mjs** handles storage, loading, menus and presentation timing.
- **view.mjs** extends the shared V5 environment, composes the final camera transform before frustum culling and applies character actions. **visibility.mjs** groups static instances. **market.mjs** and **motorcycle.mjs** build original geometry. **camera.mjs**, **hud.mjs** and **sound.mjs** handle their respective presentation layers.
- The original **dist/** modules and vendors are shared read-only dependencies. [OSM source](../dist/map-source.osm), [map licence](../dist/MAP-LICENSE.txt), [Three.js licence](../dist/vendor/THREE-LICENSE.txt) and [Noto licence](../dist/vendor/NOTO-LICENSE.txt) accompany the source. © OpenStreetMap contributors. The OSM database and projected geometry are provided under ODbL 1.0. See [world.mjs](src/world.mjs) for the extra source-node projection and separately marked fictional polyline.

