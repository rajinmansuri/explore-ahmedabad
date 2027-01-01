# Amdavad Diaries V8 · Riverfront Garage

Open [Amdavad-Diaries-V8.html](../Amdavad-Diaries-V8.html) in a WebGL 2 browser. The single offline build includes the game, district data, font and attribution. V8 focuses on the three vehicles people can already use along the playable route. It preserves the V7 wardrobe, the four merchants, the delivery and the evening save system.

## Try the vehicles

1. Choose **Garage & test drive** on the title screen. Select Auto, Bike or Car. The numbered swatches preview paint. The turn buttons orbit the vehicle. Try the cockpit, night lighting, rain and the hatchback door.
2. Choose **Test drive**. The vehicle starts on its own street with the selected paint, camera and weather. Use **C** for cockpit, wide and follow views. Try braking on the same straight with and without rain.
3. Use **Esc → End test drive** to return to the garage. Test drives use a temporary player session. They do not replace an evening save. The shared live traffic continues to move. To keep a colour, select the swatch and choose **Apply paint** outside the test drive.
4. Start or resume an evening. You can change the paint again from **Pause → Garage**. Stop and use **Repair & refuel** in Pause to request roadside service. The button shows the price before purchase. The game charges ₹5 per litre and ₹0.40 per point of damage, rounded up together. If you cannot pay and have less than 0.3 L, **Emergency 1 L** provides a free reserve. These are fictional gameplay prices.

![Hatchback on Riverfront Road](qa/Drive.png)

| Vehicle | Find it during an evening | What to try |
|---|---|---|
| Raahi 180 motorcycle | West of Jitu’s kitli, on the northbound road | Lean into a turn, watch the fork and front brake dive, cross the marked speed hump |
| Savaari auto | East of Teen Darwaja | Check the handlebar, three wheel contacts and side mirrors, then take Gandhi Road towards the night market |
| Kesar LX hatchback | South of the bike on Riverfront Road | Approach the right front door, use the cockpit instruments, then try the wipers and reversing lights |

## Driving controls

| Action | Keyboard or mouse | Touch |
|---|---|---|
| Enter or leave at rest | F | Ride or Exit |
| Accelerate, brake, hold to reverse | W, S | Go, Brake |
| Steer, handbrake | A or D, Space | Stick, Skid |
| Left indicator, right indicator, hazards | Q, X, B | ◀, ▶, △ |
| Change camera, look around | C, drag | View, drag |
| Lights, horn, recovery | L, H, R | Pause menu, Horn, Pause menu |
| Route assist on the two marked legs | G | Assist |
| Pause, time, weather, garage and service | Esc | Pause |

Press a signal control again to turn it off. The wipers run when rain is enabled. The small driving display shows litres remaining, engine speed in thousands of RPM and indicator arrows. The lower bar tracks vehicle condition. The instrument cluster also shows distance in kilometres. A car door needs clearance on the right. If blocked, reposition the car before exiting.

For the full Riverfront → Ellis Bridge → Bhadra Fort → Teen Darwaja → Manek Chowk trip, follow the [story and controls guide](../v7/README.md#a-first-trip). Drivers can explore away from the route. Assist works near the gold guidance path, facing the intended direction. The street extract is partial. The eastern night market is a reconstruction. The road humps and depressions are authored test features and have no surveyed location claim.

## Saves and source

V8 uses its own local browser storage key. **Bring in V7 save** appears when the same browser origin exposes a valid V7 save and V8 has no current evening. Browser profiles and different local HTML files may isolate their storage. Fuel, distance, paint, damage, headlamps, positions, character and story progress persist. Vehicles resume at rest. Indicator phase, suspension, gear changes, temporary poses and test drives do not persist.

Use the offline file directly or serve the extracted project root to open [the modular game](http://localhost:8080/v8/) and [the renderer benchmark](http://localhost:8080/v8/tests/bench.html). Keep dist, v6, v7 and v8 together.

    python3 -m http.server 8080 --bind 127.0.0.1

The build and test scripts use Node 24. From the project root run

    npm --prefix v8 install
    npm --prefix v8 run build
    npm --prefix v8 test
    npm --prefix v8 run test:ui
    npm --prefix v8 run test:traffic
    sha256sum -c v8/qa/references.sha256

| Modules | Responsibility |
|---|---|
| [chassis](src/chassis.mjs), [drive](src/drive.mjs), [game](src/game.mjs) | Tuning, road samples, fixed-step powertrain, traction, suspension, fuel, signals, recovery and persistence |
| [coachwork](src/coachwork.mjs), [vehicle](src/vehicle.mjs), [cabin](src/cabin.mjs) | Original geometry, rigid mesh batching, wheel pivots, functional lamps, glass, dashboard and seats |
| [bike](src/bike.mjs), [auto](src/auto.mjs), [hatch](src/hatch.mjs) | Hand-authored vehicle assemblies and moving components |
| [occupant](src/occupant.mjs), [view](src/view.mjs), [mirrors](src/mirrors.mjs) | Driver placement, visible arms, door animation, cameras and a shared rear render target |
| [garage](src/garage.mjs), [main](src/main.mjs), [hud](src/hud.mjs), [sound](src/sound.mjs) | Preview and test-drive sessions, UI, instrumentation and procedural engine and tyre effects |

[QA results and 31 captures](QA.md) · [Earlier technical audit and roadmap](../v6/AUDIT.md) · [Map licence](../dist/MAP-LICENSE.txt) · [OSM extract](../dist/map-source.osm) · [Three.js licence](../dist/vendor/THREE-LICENSE.txt) · [Noto licence](../dist/vendor/NOTO-LICENSE.txt)

© OpenStreetMap contributors. OSM data is provided under ODbL 1.0. Vehicle designs, names and registration markings are fictional.
