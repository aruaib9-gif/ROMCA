import { free, s1, s2, s3, s4, s5, s6 } from "./emergencies.js";
import { s7, s8, s9, s10, s11, s12, s13, s14 } from "./field.js";
import { s15, s16, s17, s18, s19, s20 } from "./manual.js";

export const SCENARIOS = [free, s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11, s12, s13, s14, s15, s16, s17, s18, s19, s20];
export const SCENARIO = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));

export const READING_SECS = 60;
/** The fixed practical circuit: eight stations, plus diving when chosen. */
export const circuitStations = (diving) => ["s1", "s2", "s4", "s5", "s7", "s8", "s9", "s13", ...(diving ? ["s14"] : [])];
