/* Numbers for the 172S. "POH" = Information Manual Rev. 5; the rest are published 172-class values tuned until test/performance.mjs matches the POH tables. */
export const LB = .45359237, KT = .514444, FT = .3048, GAL_KG = 2.721;   // 6 lb per US gallon
export const D = {
  S: 16.17, b: 11.0, c: 1.494,
  emptyKg: 1663 * LB, maxKg: 2550 * LB,           // POH: 2550 lb max takeoff
  I: [1285, 2667, 1825],                          // about x (pitch) uses I[2]; roll I[0]; yaw I[1], kg m2
  cg: [0, -.22, .3],                              // body frame, metres (x right, y up, z aft)
  gear: [ // contact point (already includes static sag), spring, damper, steer, brake
    { p: [0, -1.42, -1.12], k: 36000, c: 3200, steer: 1 }, { p: [-1.12, -1.405, .53], k: 62000, c: 6200, brake: 1 }, { p: [1.12, -1.405, .53], k: 62000, c: 6200, brake: 1 }],
  hard: [[-5.6, .32, .4], [5.6, .32, .4], [0, -.67, 4.7], [0, -.86, -1.7], [0, .55, .4], [0, 1.0, 5.6]],
  CL0: .3, CLa: 5.05, CLde: .43, CLq: 3.9, aStall: .288, stallK: 55,
  dCLf: [0, .2, .33, .44], dCDf: [0, .006, .02, .046], dCmf: [0, .012, .022, .03], dAsf: [0, -.012, -.02, -.028],
  CD0: .0325, k: .061, CDb: .17,
  Cm0: .035, Cma: -.95, Cmq: -14, Cmad: -5, Cmde: -1.2,
  CYb: -.35, CYdr: .187, Clb: -.092, Clp: -.48, Clr: .1, Clda: .17, Cldr: .012, Cnb: .068, Cnp: -.028, Cnr: -.105, Cnda: -.012, Cndr: -.068,
  de: [-28, 23], da: 18, dr: 16.5,                // control travel, degrees
  prop: 1.93, je: 2.0, torque: 496, friction: 22,   // 76 in propeller (POH); 180 BHP at 2700 (POH)
  Vne: 163, usable: 53
};
/* KCAS -> KIAS, POH Figure 5-1 */
const CAL = [[[0, 0], [46, 36], [56, 50], [62, 60], [70, 70], [78, 80], [87, 90], [97, 100], [107, 110], [117, 120], [127, 130], [137, 140], [147, 150], [157, 160], [190, 194]], [[0, 0], [44, 30], [51, 40], [57, 50], [63, 60], [71, 70], [80, 80], [89, 90], [99, 100], [109, 110], [140, 141]], [[0, 0], [43, 30], [50, 40], [56, 50], [63, 60], [72, 70], [81, 80], [86, 85], [120, 119]]];
const lerp = (t, v) => { for (let i = 1; i < t.length; i++) if (v <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; return p + (q - p) * (v - a) / (b - a); } return t[t.length - 1][1]; };
export const kias = (kcas, flap) => { const f = Math.min(2, flap / 10), i = Math.min(1, Math.floor(f)), u = f - i; return lerp(CAL[i], kcas) * (1 - u) + lerp(CAL[i + 1], kcas) * u; };
/* International standard atmosphere */
export const isa = h => { const T = 288.15 - .0065 * h, p = 101325 * (T / 288.15) ** 5.2559; return { T, p, rho: p / (287.05 * T) }; };
