/* Numbers for the A320 with CFM56 engines. Weights, dimensions, thrust and limits are published values; aerodynamic coefficients are typical for the class and tuned until test/performance.mjs passes. */
export const KT = .514444, FT = .3048;
export const D = {
  S: 122.6, b: 34.1, c: 4.19,
  emptyKg: 42600, maxKg: 78000, pax: 150, paxKg: 100,   // 150 passengers with bags
  I: [1.28e6, 4.4e6, 3.3e6],                            // roll, yaw, pitch, kg m2
  cg: [0, -.22, -.3],                                    // body frame, metres (x right, y up, z aft)
  gear: [ // contact point (with static sag), spring, damper
    { p: [0, -1.56, -12.11], k: 4e5, c: 6e4, steer: 1 }, { p: [-3.8, -1.483, .53], k: 2e6, c: 2.6e5, brake: 1 }, { p: [3.8, -1.483, .53], k: 2e6, c: 2.6e5, brake: 1 }],
  tail: [0, 1.47, 14], hard: [[-17.9, 2.9, 4.5], [17.9, 2.9, 4.5], [-5.75, -.73, -3], [5.75, -.73, -3], [0, .4, -14], [0, .35, 0], [0, 6.5, 4]],
  CL0: .28, CLa: 5.6, CLde: .3, CLq: 5, stallK: 45,
  flap: [0, 10, 15, 20, 35], dCLf: [0, .33, .5, .66, .98], dCDf: [0, .016, .028, .042, .085], dCmf: [0, -.02, -.03, -.04, -.06], as: [.225, .275, .285, .29, .3],   // by flap angle; the slats raise the stall angle
  CD0: .0202, k: .0415, CDgear: .019, CDspoil: .045, CLspoil: .3, CDb: .3,
  Cm0: .02, Cma: -1.15, Cmq: -24, Cmad: -7, Cmde: 1.25, Cmtrim: .6,
  CYb: -.75, CYdr: .19, Clb: -.11, Clp: -.46, Clr: .14, Clda: .13, Cldr: .012, Cnb: .13, Cnp: -.03, Cnr: -.2, Cndr: .1,
  de: .5, da: .35, dr: .44,                             // control travel, radians
  T0: 118e3, arm: 5.75,                                 // newtons per engine at take-off, metres from the centre line
  Vmo: 350, Mmo: .82, Vlo: 220, Vle: 250
};
/* International standard atmosphere, troposphere and lower stratosphere */
export const isa = h => { const low = Math.min(h, 11000), T = 288.15 - .0065 * low; let p = 101325 * (T / 288.15) ** 5.2559; if (h > 11000) p *= Math.exp(-9.80665 * (h - 11000) / (287.05 * T)); return { T, p, rho: p / (287.05 * T), a: Math.sqrt(1.4 * 287.05 * T) }; };
/* True airspeed (m/s) to calibrated airspeed (m/s) and back */
export const casOf = (v, h) => { const s = isa(h), qc = s.p * ((1 + .2 * (v / s.a) ** 2) ** 3.5 - 1); return 340.294 * Math.sqrt(5 * ((qc / 101325 + 1) ** (2 / 7) - 1)); };
export const tasOf = (c, h) => { const s = isa(h), qc = 101325 * ((1 + .2 * (c / 340.294) ** 2) ** 3.5 - 1); return s.a * Math.sqrt(5 * ((qc / s.p + 1) ** (2 / 7) - 1)); };
export const interp = (x, X, Y) => { if (x <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]); return Y[Y.length - 1]; };
/* Share of take-off thrust for a fan speed; how thrust falls with height and Mach number; fuel per newton second */
export const thrustFrac = n1 => interp(n1, [0, 19.4, 40, 60, 84, 88, 92.5], [0, .028, .15, .38, .8, .9, 1]);
export const lapse = (h, M) => { const s = isa(h), d = s.p / 101325 * (1 + .2 * M * M) ** 3.5; return d * (1 - .33 * Math.sqrt(M)) * (1 + .16 * Math.min(1, h / 11000)); };
export const tsfc = M => (9.4 + 9.2 * M) * 1e-6;
