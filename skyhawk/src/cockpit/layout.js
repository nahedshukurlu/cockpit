/* Panel layout. Positions are read from Figure 7-2 of the 172S Information Manual
   (drawing pixels), so every control sits where the handbook shows it. */
export const K = 0.00103;               // metres per drawing pixel; makes a 3 1/8" instrument the right size
export const TOP = 0.17, FACE = -0.365; // top edge height and depth of the main panel face
export const X = px => (px - 595) * K, Y = py => TOP - (py - 455) * K;

export const GAUGES = [
  ['asi', 292, 526, 38], ['ai', 376, 526, 38], ['alt', 460, 526, 38],
  ['tc', 292, 613, 38], ['dg', 376, 613, 38], ['vsi', 460, 613, 38],
  ['cdi1', 543, 526, 38], ['cdi2', 543, 613, 38], ['adf', 543, 705, 38], ['tach', 460, 705, 38],
  ['fuel', 162, 603, 27], ['egt', 219, 603, 27], ['oil', 162, 671, 27], ['vac', 219, 671, 27], ['clock', 220, 536, 27]
];
export const RADIOS = { x0: 599, x1: 746, kma: [473, 505], gps: [507, 555], nav1: [557, 604], nav2: [606, 653], adf: [655, 685], xpdr: [687, 720], kap: [722, 758] };
export const YOKES = [375, 809], YOKE_Y = 688;
export const LOWER = { top: 763, bottom: 853 };
export const EYE = [-0.215, 0.262, 0.36];
export const REG = '4K-SIM';            // fictional registration
