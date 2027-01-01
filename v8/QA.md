# V8 · Vehicle test report

The local V8 prototype was exercised in the simulation, in a simulated browser DOM and with offscreen Mesa GLES. The 31 images below are actual 1280 × 720 game-renderer captures on Medium. The route replay and driving sequence include the Canvas HUD. Garage, door and cockpit studies show the 3D layer alone. HTML menu panels, subtitles and touch buttons are absent from those images. Each capture returned GL error zero.

## Gallery

| Vehicle | Exterior | Cabin and details |
|---|---|---|
| Raahi 180 | [Front](qa/Bike.png) · [Rear](qa/BikeRear.png) | [Rider view](qa/BikeCabin.png) |
| Savaari | [Front](qa/Auto.png) · [Rear](qa/AutoRear.png) | [Driver view](qa/AutoCabin.png) · [Rain](qa/AutoRain.png) |
| Kesar LX | [Front](qa/Car.png) · [Rear](qa/CarRear.png) | [Driver view](qa/CarCabin.png) · [Rain](qa/CarRain.png) · [Right door](qa/Door.png) |
| Hatchback road check | [Indicator](qa/Drive.png) · [Braking](qa/Brake.png) · [Reversing](qa/Reverse.png) | [Riverfront approach](qa/Approach.png) · [Wet braking](qa/RainBrake.png) |
| West bank | [Kitli](qa/Riverfront.png) · [Jitu](qa/Jitu.png) · [Tea](qa/Chai.png) | [Mount](qa/Mount.png) · [Red light](qa/Signal.png) · [Crossing](qa/Ellis.png) |
| Old city | [Bhadra](qa/Bhadra.png) · [Reva](qa/Reva.png) · [Gate](qa/Teen.png) · [Iqbal](qa/Iqbal.png) | [Manek Chowk](qa/Manek.png) · [Food counter](qa/Supper.png) · [Nisha](qa/Nisha.png) · [Bhaji pav](qa/Bhaji.png) |

![Kesar LX cockpit](qa/CarCabin.png)

![Raahi 180 at Ellis Bridge](qa/Ellis.png)

## Simulation measurements

The [vehicle tests](tests/vehicles.mjs) used a clear straight segment, full brake from 11 m/s and a separate three-second full-throttle launch from rest. The distances omit driver reaction time. These are controller outputs for a game. They have no real-world calibration.

| Vehicle | Dry stop | Wet stop | Speed after 3 s | Gear at 3 s |
|---|---:|---:|---:|---:|
| Auto | 8.54 m | 12.02 m | 31.6 km/h | 3 |
| Motorcycle | 6.16 m | 8.77 m | 50.3 km/h | 3 |
| Hatchback | 6.97 m | 9.95 m | 44.3 km/h | 2 |

Vehicle state after the launch matched across 24, 30, 45, 60, 90, 120 and 144 input updates per second using a 60 Hz physics step. Tests also checked reverse, steering, handbrake slip, roll direction, front and rear height differences, rebound to rest, collision damage, recovery, depleted fuel, repairs, emergency fuel, signal toggles and cancellation, right-side entry, door clearance, exit, re-entry, save validation and migration.

During development a very small positive speed could switch off braking one tick early. The opposing-pedal check now remains active until zero. The first garage framing clipped the nose and the wheel obscured the instrument cluster. The revised camera and gauge positions are shown above.

## Gameplay, storage and regression

- The [continuous replay](tests/trip.mjs) used walking inputs and route assist under live traffic. It waited for a red phase, crossed the river, parked near Bhadra after 262.7 simulation seconds, accepted the errand, saved and restored, paid the delivery reward once and reached Manek Chowk after 387.6 seconds. The final wallet was ₹175 after supper. The route replay never teleports the player. The garage and vehicle studies use separate starting states.
- [Six assisted rides](tests/traffic.mjs) with different traffic and signal timing reached the parking target within two metres, with no vehicle damage or red-light fine. The V6 physics and camera checks and the V7 character tests passed again.
- [Packaged UI tests](tests/ui.cjs) ran in jsdom with desktop keyboard and landscape synthetic touch inputs, simulated gamepad, simultaneous steering and throttle, brake, phone, map, purchases, wardrobe, key rebinding, garage paint, pause and reload. An existing save stayed byte-identical through test drives and loss of focus. Import kept the V7 storage key unchanged. The fast suite omits graphics, some embedded resources and large atlas blits.
- The complete offline HTML ran separately at 844 × 390 in jsdom with a local software GLES adapter. The run opened the garage, changed the paint, toggled door, rain and lights, entered a cockpit, took a test drive, used the left indicator and ended the drive without creating a save. It then exercised wardrobe, a new evening, camera changes, weather, time, map, save and reload. No reported script or GL errors. The hatchback road check also verified lamp material states and wiper movement.
- All 116 [reference checksums](qa/references.sha256) matched. These cover the V5, V6 and V7 standalone HTML files, shared distribution, V6 and V7 directories. Node emits a module-type warning while importing the shared Three.js vendor file.

## Renderer cost

[Benchmark code](tests/bench.mjs) ran in separate Node processes on software Mesa at 960 × 540 on Low. Each sample includes a simulation step, a motorcycle frame at the start of the route and a graphics finish call. Five warm-up frames were followed by 60 timed frames. The HUD, DOM, browser presentation and user input are outside the measurement.

| Sample | Mean throughput | Median frame | 95th percentile | First frame | Process RSS |
|---|---:|---:|---:|---:|---:|
| [V7 follow](qa/v7.json) | 27.1 FPS | 35.3 ms | 45.1 ms | 0.49 s | 936 MiB |
| [V8 follow](qa/v8.json) | 23.2 FPS | 41.1 ms | 59.8 ms | 0.47 s | 944 MiB |
| [V8 cockpit](qa/cockpit.json) | 26.4 FPS | 34.0 ms | 54.1 ms | 1.57 s | 1,026 MiB |

The follow view regressed in this short sample. The cockpit showed a longer first frame and higher memory use. Camera angle, actor visibility and host load vary. The measurements cannot isolate mirror cost or establish a device frame rate. The cockpit samples include the rear camera at its capped refresh rate. Renderer draw counters in the JSON describe the final main pass. The first optimisation targets are distant vehicle detail, cold shader compilation and the extra rear pass. No hardware performance target is qualified.

## Known limits

- The custom controller uses longitudinal engine force, a traction limit and damped chassis motion. There is no general rigid-body engine, individual tyre deformation, crash mesh deformation or physically modelled drivetrain. The bike retains low-speed reverse for accessibility. Suspension follows four authored road features. Damage affects power and adds simple surface marks.
- The three player vehicles have new models. Background traffic uses the previous assets. Only the hatchback driver door opens. The auto has open sides. The mirrors sample regions of one capped rear camera, so parallax can differ from independent mirrors. The rain effect moves wipers without simulating individual droplets. Arm, seat and door intersections remain possible. The motorcycle rider still uses the V7 grip solver.
- The garage is a preview beside the kitli. Test drives start at the vehicles’ in-world locations. Roadside service is a menu transaction. The current game has no full garage interior, fuel-station network or vehicle ownership economy.
- Native Chrome launch was blocked by the workspace sandbox. No physical phone, hardware GPU, gamepad, haptics, tilt, audio listening or native-browser layout sign-off was available. The downloadable build is local. It has not been published to the live site.
