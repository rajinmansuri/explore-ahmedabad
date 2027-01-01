# Amdavad Diaries • V5 review and V6 production plan

## 1. What the player experiences

The best moment in V5 is the view of the iron spans next to the road deck. It works even with the map closed. At the eastern end the player needs that same certainty about where to park, who is waiting and what the market is doing. Build one evening around a person who knows the tea seller, a small errand with a visible parcel and a shop that changes after dark. Let players leave at any time, finish on foot, return to their parked vehicle and hear a different greeting. Measure how many first-time players can complete this without reading a guide. Ask residents to identify the route in unlabelled stills.

**Evidence.** Compared local Git blob hashes against [amdavad-v5](https://github.com/rajinmansuri/explore-ahmedabad/tree/amdavad-v5) for README, NEXT-PHASE, dist/index.html, map.json, game, camera, sim, render and open. All nine matched. The default branch describes a smaller Riverfront chapter. This workspace is an unpacked snapshot. The live Vercel URL could not be retrieved. Reviewed the seven supplied previews, source, OSM conversion and licences, eight Node suites and a fresh offscreen 3D frame. The conclusions below concern that V5 snapshot.

- Open City gives players meaningful manual steering, walkable streets, three rides, six repeatable jobs, map pins, fast travel and a workshop. Fast travel moves the fleet. Switching vehicles from a list weakens the connection to the street. The wallet persists while the errand and parked vehicles disappear on exit. Give the world a separate, versioned save that restores all of them together.
- The Last Kite has a much stronger reason to keep moving. Its 36 jobs, branching decisions, puzzles and separate save slots are valuable. Its fictional lane-following grid and the free-drive map express different rules. Preserve that campaign as a separate experience. Transfer its structure of recurring people, questions and consequences gradually.
- V5 assigns multiple meanings to E, F, H, R and Escape depending on mode. The menus, square inset map, controls and environment buttons compete with the street. Give one action to each button, limit prompts to the nearest usable person or ride, move configuration into pause and explain each change of task in-world.
- The first local session should pay for a second choice. Buy tea, learn about a stall, reach the square, deliver something and spend the proceeds or explore. Track first conversation, missed turns, blocked seconds, route abandonment and voluntary returns in consented playtests. No live analytics are needed for development.

## 2. Architecture and root causes

| V5 subsystem | Observed mechanism and consequence | First engineering change |
|---|---|---|
| game.mjs, open.mjs, sim.mjs | The frame loop caps elapsed time and subdivides at 25 ms with a variable last step. Movement reads mutable button flags. Short taps can be lost. On foot A/D rotate the actor and speed changes instantly. | Accumulate a constant step, interpolate presentation, queue discrete actions, normalise axes, damp velocity and separate view yaw from body yaw. Flush held inputs on focus loss. |
| stepVehicle | Input adds speed, exponential drag removes it, and steering adds a fixed angular rate. Braking bypasses steering. Contact checks the centre and multiplies speed by 0.2. Rear wheels, lateral grip and reaction forces have no state. | Use wheelbase, steering slew, speed-dependent lock, drive and brake curves, grip-limited yaw, lateral velocity and distinct vehicle footprints. Test stopping distance, reverse, coasting, impacts, wet grip and frame cadence. |
| camera.mjs | Drag, damping, first person, transfer framing and facade probes already exist. Follow yaw is tied to actor heading, first person snaps, field of view is largely fixed. Only buildings and a hard-coded stall shorten the boom. | Independent walk orbit, filtered follow yaw, acceleration and turn response, speed-based field of view, reverse view, obstruction checks for parked traffic and props, slow boom return. |
| sim.mjs, streets.mjs | 64 traffic slots cycle around individual road records. Cars wrap from end to start. Yield scans peers. The router penalises some wrong-way links instead of excluding them. Building tiles and segment bins are useful. | Audit route direction, separate lane paths from global routing, stop at signals and queue behind other users. Later add intersection reservations, grade levels and spatial neighbour queries. |
| actors.mjs, people.mjs, open.mjs | Articulated meshes use periodic limb angles with abrupt pose switches. Walkers turn around at endpoints. Short proximity replies lack persistent motivation. | Author vendor and customer beats, transitions, return dialogue and saved state. Follow with skinning, planted feet, scheduled destinations, local avoidance and relationships. |
| plots.mjs, district.mjs | 513 clipped building records and 2,460 deterministic infill plots. Road gaps set placement. A few facade textures, storey intervals and repeated signs drive nearly every district. | Protect public squares from infill. Make street sections, frontage families and plot use explicit. Replace hero blocks from survey outward. |
| render.mjs, build.cjs | WebGL 2, ACES, physical materials, shadow maps, near/far figures, instanced details and merged static meshes already exist. Construction, geometry duplication, per-frame visibility scans and shader compilation are front-loaded. The offline file bundles modular sources. | Keep a modular source tree and a reproducible optional bundle. Partition asset ownership, build asynchronously, cull before simulation and track cost by scene. |

## 3. Realism gaps in the frames

The on-foot preview exposes uniformly clean paved surfaces and equal window reveals. The Bhadra frame has an identifiable clock and gateway, but the broad empty foreground, flat dark arch and modern repeated neighbour lose scale. Ellis has a good silhouette, uniform water and little traffic. The auto has real model work in bodywork.mjs including a fork, panels and instruments. The scooter and hatch rely heavily on primitives, hard specular bands, simplified wheels and generic glass. In the driver view the cockpit conveys scale better than the distant street. Small repeated figures, identical gait timing, limited skin detail and a uniformly lit sky make everything read as miniature. Mobile UI covers a large fraction of the available lower screen.

Prioritise accurate silhouettes, correctly sized kerbs and hands, wheel contact, material variation and shadows before expensive post effects. Build measured sun/shade pairs and night references. Use linear lighting, calibrated albedo, normal and roughness maps, local baked occlusion, reflection probes, rain masks, lit shop interiors and contact shadows. Grade the river and bazaar independently against matched photos. Keep motion blur and depth of field optional for photo mode. Verify legibility, skin tones and stability at handset resolution.

## 4. Engine decision

Keep the bundled Three.js r181 WebGL 2 renderer for this route. Ship a browser build without a service dependency. Test WebGPU in a parallel renderer once material and shader parity is measurable. The highest-risk gaps are street evidence, art, motion, simulation and budgets. Changing render APIs alone remedies none of those.

| Candidate | Image and asset pipeline | World, animation, NPCs and physics | Delivery, effort and scale |
|---|---|---|---|
| [Three.js](https://threejs.org/manual/pages/webgpurenderer) | PBR, glTF and animation mixing. WebGPU renderer has a WebGL 2 fallback. Existing custom GLSL needs parity work. | Own streaming, navigation, IK, simulation and physics integration. Reuse mapped geometry and gameplay code. | Lowest immediate cost. Direct browser and mobile. High ceiling for a curated route, large custom tooling cost at city scale. Limit CPU work and GPU bandwidth. |
| [Babylon.js](https://www.babylonjs.com/specifications/) | PBR, glTF, WebGPU, WebGL, inspector and scene tooling. | Integrated animation and physics options including Havok. Gameplay AI and district streaming still need design. | Strong browser alternative. Medium to high port cost across materials, scene building and controls. Similar mobile asset limits. |
| [Godot](https://docs.godotengine.org/en/stable/tutorials/rendering/renderers.html) | Editor scenes, imported resources, animation trees. Forward+ offers richer native lighting. | Navigation, rigid bodies and scene loading. Own district lifecycle and handling tuning. | High gameplay rewrite cost. Native mobile attractive. [Web export](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) uses Compatibility with fewer effects. |
| [Unity](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/WheelCollider.html) | URP for scalable native/mobile, HDRP for high-end. Prefabs, Animator, Addressables. | Additive scene loading, navigation, C# behaviours, wheel suspension and slip model. Bikes need balancing. | High port and pipeline cost. Strong native/mobile candidate. Profile WebAssembly download, memory, threads and browser input separately. |
| [Unreal Engine 5](https://dev.epicgames.com/documentation/en-us/unreal-engine/world-partition-in-unreal-engine) | Highest native fidelity candidate with Nanite, Lumen, HLOD, Control Rig and editor workflows. | World Partition, Chaos Vehicles, behaviour trees and crowd tools. Still needs local driving behaviour and content. | Highest staffing, build and GPU cost. [Mobile Lumen](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-lumen-global-illumination-on-mobile-in-unreal-engine) is hardware constrained. [Pixel Streaming](https://dev.epicgames.com/documentation/en-us/unreal-engine/getting-started-with-pixel-streaming-in-unreal-engine) requires a GPU host and adds latency. |

**Physics decision.** Start with an inspectable, deterministic planar controller on V5's flat road strips. A [Rapier raycast vehicle](https://www.rapier.rs/docs/user_guides/javascript/vehicle_controller/) is worth a separate V8 comparison for suspension, ramps and impacts. It needs continuous ground colliders, correct deck heights, tyre tuning, two-wheel stabilisation and a WASM startup budget. Compare against the same input recording on a kerb, wet turn, speed breaker, three-wheel emergency stop and congested bridge. Adopt if it improves contact without destabilising the step budget. Babylon plus Havok entails an additional scene port. No physics library benchmark has been run.

**Migration gate.** If reference-quality characters and night lighting exceed the native browser budget even at hero-only detail, prototype a native 250 m block in UE5 and, for mobile, Unity URP. Export metre-based meshes, sockets, lane data, dialogue IDs and save fixtures. Compare the same actor, ride, market, camera trace, loading time, p95 frame time, memory and resident recognition. Keep web and native side by side until a funded platform decision. No replacement is justified at present.

## 5. Asset order and acceptance

1. Survey kitli counter, burner, kettles, glass rack, bench, price board, fabric roof, drain and poles. Then a textile stall, parcel, cart, food griddle, ingredient tins, jewellery shutters, carved pol frontage and balcony kit.
2. Build the road deck, historic iron spans, abutments, junction, stop line, kerbs, traffic signal, railings, median, footways, lamps, overhead wiring, fort masonry and clock, triple gateway, market canopies and lane-specific signs. Record the approach from both directions.
3. Supply player, tea seller, textile trader, courier recipient, auto driver, market families, students, walkers, workers and traffic police. Provide garment layers, hair cards, shoes, helmets, accessories and handheld props.
4. Prioritise an Indian commuter motorcycle, CNG auto and hatchback. Add scooter, cycle, taxi, delivery van, city bus, police and heavy truck kits in traffic-density order. Each needs interior, lights, damage states, wheels, attachment points, collision proxies and clean distant meshes.
5. Add local trees, weathered concrete, asphalt patch and puddle decals, river normals, food steam, birds and time-specific crowds. Record consenting speech, footsteps, drive loops by RPM, bridge wind, horns and market beds. Commission original music separately.

## 6. Character and vehicle production

Use original Blender masters, metre scale, shared naming and glTF exports. Bind a common skeleton with twist bones, tested joint weights, facial shapes and hand sockets. Obtain consent and retain rights for scans, voices and motion. Establish walk/run blend spaces by velocity, phase-match footfalls, solve foot IK against contact and use hand targets for cups, throttles, handlebars and the auto frame. Review sit, mount and exit from both sides with tall and short bodies. Budget initially 35–55k triangles for the player, 12–20k close pedestrians and 1–3k distant figures. Atlas skin and garment variants. Adjust after profiling.

Measure wheelbase, track, saddle height, door clearance, turning circle and sight lines. Name axles, fork, gauges, mirrors, pedals, wipers, lights, driver and passenger sockets. Separate sprung and unsprung masses. Validate silhouettes at 1, 10 and 60 m. Start with 45–80k triangles for the occupied ride and 3–12k for traffic. Bake high-detail normals and wear into compressed maps. Use fictional plates and original body designs. Approve dimensions and seating before adding paint upgrades.

## 7. Map provenance and growth

The [OSM extract](../dist/map-source.osm) spans 72.5645–72.5860 E and 23.0080–23.0250 N. Keep its source and [ODbL notice](../dist/MAP-LICENSE.txt) with builds. V5 import-osm.py uses east-positive x and south-positive z in metres from 23.0164, 72.57556. Preserve source IDs. Mapped indicates a database feature, with no field verification implied. Class-based widths, generated roofs, facades, actors and signal timing are creative estimates.

Use the west bank and eastbound way 172926521 beside the historic spans. Preserve Bhadra footprints 843168356 and 1136222353, the plaza polygon 323895537, Teen Darwaza node 2377178507 and Gandhi Road 323895531. The clipped lane ends before [Manek Chowk](https://en.wikipedia.org/wiki/Manek_Chowk_%28Ahmedabad%29). Use a separately marked illustrative connection to its approximate square for testing. [AMC’s evening walk](https://heritage.ahmedabadcity.gov.in/details/97/heritage_site/evening-walk/en) informs the night market. Validate the three openings against [gateway references](https://en.wikipedia.org/wiki/Teen_Darwaza). No survey or street photography is supplied.

Before expansion acquire adjoining licensed extracts and original geotagged photos. Store feature ID, source date, licence, confidence, dimensions and review history. Import lanes, turns, layer, access, direction, BRTS, metro, stops and pedestrian crossings. Resolve grade-separated junctions in a lane graph with distinct walking edges. Survey widths, openings, parking, shop boundaries, bridge rise, lane use and travel time. Build matched camera pairs. Use the project's gate of four out of five local recognitions at each of three unlabelled views. Expand by contiguous routes through the old city, transport hubs, lake and university districts, then western corridors and northern landmarks. Avoid isolated named facades.

## 8. Performance and infrastructure plan

V5 offscreen baseline on i5-12400, Mesa software GLES through a Node WebGL adapter, 960×540 Low, static Riverfront view, no UI or MSAA. Preparation took 565 ms, construction 2,895 ms, cold frame 3,013 ms. Warm median was 48 ms over 21 frames. Last frame submitted 410 calls and 203,985 triangles. Process RSS was about 980 MiB including Mesa and the test harness. This cannot predict phone or GPU frame rates.

- Instrument p50/p95/p99 frame times, worst stall, time to control, resident memory, physics steps and draw calls by route section. Compare cold launch and warm return on the same trace. Test at 16.7 ms for 60 Hz, 22.2 ms for 45 Hz and 33.3 ms for 30 Hz. Profile ten minutes of thermal load and repeated district crossings.
- Pre-bake 64–128 m cells, immutable mesh/material IDs and collider bins. Stream a near ring plus route look-ahead. Decode compressed glTF and KTX2 in workers. Keep distant skyline proxies. Unload unused geometry and textures by ownership and cap per-frame uploads.
- Instance repeated props, simplify distant avatars, pool traffic, tick distant decisions at lower rates and deactivate off-route physics. Measure frustum rejection before adding conservative block occlusion. Scale shadows, reflections, resolution and then crowd detail. Keep simulation cadence independent.
- Use a static CDN with versioned content, Git plus LFS or an asset depot, automated mesh/licence checks, CI for saves, input traces, browser captures and performance deltas. Maintain Android mid/high tiers, iOS, an integrated laptop and a discrete desktop. Reserve 1–3 TB for raw captures and revisions initially. No multiplayer servers assumed.

## 9. Priorities and 10. effort

Planning ranges in person-months for a polished route assume experienced staff, cleared assets and one offline player. These are production estimates, independent of this prototype. Each phase ships its own runnable build, save compatibility check, replay of the previous route and measured capture.

| Phase | Exit test | Person-months |
|---|---|---:|
| V6 | Drive, stop, walk, trade, reload. Reproduce controls and collision across frame rates. | 4–8 |
| V7 | Foot placement, tea and mount contacts survive close-up and outfit changes. | 8–16 |
| V8 | Bike, auto and car pass handling, seating, light and ramp traces. | 8–16 |
| V9 | Surveyed route passes blind recognition and junction checks. | 15–30 |
| V10 | Queues, crossings, schedules, horns and density survive rush-hour replay. | 8–16 |
| V11 | Two interiors, persistent vendors, multilingual interactions and accessibility. | 5–10 |
| V12 | Careers, prices, reputation and ownership balance through repeated sessions. | 6–12 |
| V13 | Branches, cancellation and random encounters restore without double payouts. | 8–16 |
| V14 | Day, rain and night pass image, positional audio and thermal tests. | 8–16 |
| V15 | Streaming, QA and release for the reference district. Estimate each new district after this. | 12–24 |

Total 82–164 person-months for this production district, around 12–24 months with an overlapping team of eight to ten including engineering, technical art, environment, animation, local design and QA. Budget additional field work, performers, localisation and device costs. A full surveyed city requires its own multi-year staffing and content plan. Estimate from measured artist-days per kilometre, unique landmarks, interiors and target density after the first kilometre is accepted.
