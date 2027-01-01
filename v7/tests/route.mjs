import { play } from "./trip.mjs";
import { Evening } from "../src/game.mjs";
import { makeWorld } from "../../v6/src/world.mjs";
import map from "../../dist/map.json" with { type: "json" };
play(new Evening(makeWorld(map)));
