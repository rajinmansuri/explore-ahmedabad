# explore-ahmedabad

## Amdavad Diaries · Riverfront Chapter
Original WebGL 2 / Three.js browser game vertical slice. 0.90 × 0.87 km district using actual OpenStreetMap geometry, with original procedural 3D assets; approximate non-surveyed facade and landmark art. Independent from Amdavad ni Moj.

## Play
Serve `dist/` using a static HTTP server. Three.js is bundled, not fetched from a CDN. WASD/arrows; Shift to run when walking; E to interact or enter/exit; C camera. Touch controls also available. Modes: Free Exploration, City Courier, Auto Driver, Explorer and Daily Life (short sample activities). Each mode uses the same district. Four time-of-day presets, clear/rain visual presets, optional synthesized engine sound, local progress. No server required. WebGL2 fallback map mode runs the same gameplay simulation without 3D.

## Geography / art
OSM source extracts and projected derivatives included under ODbL; 491 mapped buildings in the non-playable skyline, attribution in game. See `dist/MAP-LICENSE.txt`. Atal Bridge is pedestrian only in the simulation; the original approximate truss model follows mapped endpoints, with a simplified elevation profile. Not a surveyed replica. Building heights use OSM values where recorded and bounded assumptions otherwise. Road widths illustrative. Original procedural texture and art generation; no reference game assets. Three.js MIT license in vendor.

## Architecture
- `dist/sim.mjs`: pure deterministic movement, traffic path simulation, road/building/water collision boundaries and bridge elevation.
- `dist/render.mjs`: original Three.js meshes, materials, lighting, animated characters, cameras and traffic rendering.
- `dist/game.mjs`: objectives, controls, UI, map fallback, local progression, engine SFX.
- `import-osm.py`: reproducible raw data transformation. `node test.mjs`: mechanics and map regression.
- Future releases: commissioned or licensed detailed GLTF models, PBR art passes, improved physically based vehicle suspension/collisions and animation, road graph and traffic signals, traffic occupancy management, dynamic weather/time, NPC interaction dialogue, streamed city tiles, mobile GPU QA, optional multiplayer backend.
 
This is an initial playable district, not the completed whole-city production game.
