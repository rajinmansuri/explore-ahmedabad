# Amdavad Diaries V5 | Open City

Open the standalone **Amdavad-Diaries-V5.html** on a computer with WebGL 2. It includes the engine, game and map. A top-down mode runs when WebGL is unavailable. For phones, serve the dist folder from a static host.

## Open City

Choose the yellow **Open City** button to start on Riverfront Road. Use the auto, go on foot or switch to a scooter or hatchback. The three vehicles have different acceleration and steering. You can visit either bank of the Sabarmati. Take the road decks beside Old Ellis Bridge or use Sardar Bridge to cross by vehicle. Atal Bridge is for walking.

| Action | Keyboard or mouse | Touch |
| --- | --- | --- |
| Accelerate, reverse, steer | W, S, A, D or arrows | Direction buttons |
| Brake | Space | Brake |
| Run | Shift while walking | Hold Brake while walking |
| Get in, get out, talk, board or deliver | E | Action button |
| Open vehicle selector | F | Vehicles |
| City map, workshop, jobs and controls | M or Escape | City map or minimap |
| Look around | Drag | Drag |
| Zoom | Wheel | Pinch |
| Switch view | C | Camera |
| Reset view | R | Double tap the scene |
| Photo mode | H to enter, H or Escape to leave | City map → Photo mode, double tap scene to leave |

### A first trip

1. Open the map and choose **Find work**. Accept Mira’s ₹145 fare. The auto starts beside the pickup.
2. Press E while stopped to board the passenger. Drive north. Use the gold line to follow the bends in Riverfront Road and stop at the drop-off marker.
3. Press E to drop Mira off. Wait for the handoff to finish. Open **City map → Workshop** to unlock a paint colour for ₹120. Your remaining balance is ₹25.
4. Press F to switch to a different vehicle while stopped. You can also get out and walk up to another parked vehicle.
5. Open the map to pin a street or pick one of ten named stops. **Pin** keeps you where you are and suggests a route. **Travel** moves you and all three vehicles to that stop. Cancel an active job to use Travel. On foot, the marker indicates the direction of the goal. Buildings and water can require a detour.

Fares, deliveries and discoveries share the Riverfront wallet. Six repeatable jobs are available. Completed trips, money, discovered locations, car paint unlocks and shirt colour save locally when the browser allows it. Leaving Open City resets the current job, vehicle positions and map pin. The three story slots remain separate. **Photo mode** hides the controls and pauses street simulation for framing a screenshot. Use the screenshot controls on your device to capture it.

## What the map represents

The playable rectangle is approximately 2.20 km by 1.89 km, including the river. The game uses 778 mapped road and path records and 513 mapped building records. There are 2,460 additional generated plots. Some records describe parts of the same feature. Kitli Lane is a fictional shopfront stop. The coordinates and outlines come from OpenStreetMap, while the architecture, props, shop names, people and vehicles are original interpretations. The story campaign has a separate fictional road layout.

The game simplifies elevation, flyovers, traffic movement and collision. Some small props can be walked through, traffic follows short routes, and map guidance can suggest turns against real-world traffic rules. Treat the game as an illustration. It covers part of central Ahmedabad. It does not simulate the whole city or support navigation in real streets. The buildings are exteriors.

## The Last Kite

An old auto, a film can tied with blue kite string and a city that remembers the night the projector stopped. Get the crew back together for a screening on Uttarayan.

Select **Start The Last Kite**, read Hina’s message and choose **Drive to River Steps**. Accelerate or tap **Cruise**, then switch lanes to collect the gold diamonds. At the first stop, wait for the auto to park and press **Drop off**.

The campaign has six chapters, 36 jobs and 102 destination stops. The 25 named locations share a compressed fictional street grid inspired by Ahmedabad. The cumulative driving distance across the whole campaign is 75.498 km. Two simulated runs with different vehicle choices recorded 83 and 100 minutes of driving. Reading, puzzles, replays and the Riverfront activities take additional time.

### Story driving

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | W or Up | Hold up |
| Select lane | A / D or arrows | Left / right |
| Brake and cancel cruise | Space or S | Brake or down |
| Toggle cruise | F | Cruise |
| Interact after parking | E | Highlighted action |
| Change map scale | M | Tap minimap |
| Change camera | C | Camera |
| Look around | Drag | Drag |
| Zoom in third person | Wheel | Pinch |
| Reset camera | R | Double-tap with supported browser input or switch views |
| Pause | Escape | Pause |

Routes handle the turns and final parking. Cruise holds speed. Watch the next obstacle and its distance. Move into the lane with a ticket to earn ₹5 or pick up a green fuel can to restore 12%. Switch lanes or slow below 16 km/h near cones and damaged roads. Crossing a red light costs ₹25 from the current fare. Brake before the line and resume on green. You can finish a job even if you miss its time goal. The timer stops while parked and during activities.

Each completed mission earns one star. Beat the time and avoid driving faults to earn two more. The diary keeps your best time and star count. Replays start with a full tank and cannot overwrite the campaign’s choices or spend its money.

### Story activities

- **Chai** • Prepare each cup in the order shown. If you make a mistake, restart that cup.
- **Kite flying** • Tap Pull or press Space inside the gold zone. The target moves after a successful pull.
- **Lighting** • Switch on all nine lights. Each switch flips its four immediate neighbours too. Reset and use the hint if stuck.
- **Frame matching** • Reveal matching pairs from the hidden cards.
- **Reels** • Arrange the surviving reels from lowest to highest number.
- **Change** • Return the exact difference between the customer’s payment and the fare.
- **Story choices** • The diary records six decisions. The final choice selects one of two endings, and earlier choices affect the closing text.

### Story garage and saves

The garage offers an electric auto and an express auto in addition to your starter vehicle. Change the body paint or driver’s shirt, upgrade the brakes, suspension and tank, or invest in the tea cart and kite stall for extra mission income. Refilling costs game currency. Roadside assistance keeps you moving when energy runs out.

The three story slots save locally after each stop and purchase. Returning home mid-drive restarts that leg from the last completed stop. Browser storage can be tied to a local filename or site address. Use **Save slots → Export JSON** before moving the game to another computer, domain or browser. **Import JSON** restores a valid story to an empty slot. Keep an empty slot available if you plan to import. If browser storage is unavailable, export from the session before closing. The original Riverfront rewards and discovery stamps are stored separately.

## Riverfront free play

Riverfront drive, Auto-Rickshaw Driver, City Courier, Ahmedabad Explorer and Daily City Life retain the mapped Riverfront district. WASD or the arrows steer freely. E enters or exits the auto when stopped, or interacts at a nearby marker. Shift runs on foot. The two original driving jobs offer Follow road on their northbound route. Explore Atal Bridge on foot.

## Development and static hosting

Run this command from the extracted folder and open http://localhost:8080 in the browser.

    python3 -m http.server 8080 --directory dist

For a static host such as Vercel, serve the contents of dist with index.html at the root. Preserve the vendor and map files. No runtime server, external APIs or build step are needed for the hosted version.

Open City uses open.mjs for controls and jobs, streets.mjs for street routing, heritage.mjs for landmark studies, bodywork.mjs for the three-wheeler, and people.mjs for articulated figures. Other source modules in dist include story.mjs for the script, campaign.mjs for progression and screens, trip.mjs for driving, activities.mjs for puzzles, atlas.mjs for the route map, and circuit.mjs for the city geometry. The free-play renderer and simulation are shared with the Riverfront game.

To update the offline copy after editing source files, run these commands with Node.js installed.

    npm install --no-save --no-package-lock esbuild@0.25.12
    node build.cjs

## Test

Run the simulation, geometry, route and input tests with a recent Node.js release.

    node test.mjs
    node district-test.mjs
    node camera-test.mjs
    node route-test.mjs
    node scene-test.mjs
    node trip-test.mjs
    node city-test.mjs
    node drive-test.mjs

The optional Playwright browser test runs the offline file with WebGL disabled, uses a controlled frame clock and skips map drawing during the long simulation. It exercises the actual game controls, all activities, a reload, vehicle purchases, the ending, replay isolation and save-slot switching.

    npm install --no-save --no-package-lock playwright esbuild@0.25.12
    npx playwright install chromium
    node browser-test.cjs
    node city-browser-test.cjs

The city browser test includes one fare from pickup to payment with active traffic, purchases, switching rides and persistence. The driving test traverses all six job paths with simulated keyboard controls and no traffic.

Set BROWSER to an existing Chromium executable to use that instead. WebGL visuals were checked separately in Chromium using software rendering and emulated mobile dimensions. Physical-device performance has not been measured.

Map credit goes to OpenStreetMap contributors. See dist/MAP-LICENSE.txt for extracts and ODbL terms, and dist/vendor for the Three.js and Noto Sans Gujarati licences.
