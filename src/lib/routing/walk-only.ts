import { WALK_ONLY_THRESHOLD_M } from "./config";
import { haversineM } from "./haversine";
import type { Point } from "./types";

/** SPEC F8: suggest walking only when the straight-line distance is below the threshold (the metro Journey is still offered). */
export const suggestWalkOnly = (origin: Point, destination: Point): boolean => haversineM(origin, destination) < WALK_ONLY_THRESHOLD_M;
