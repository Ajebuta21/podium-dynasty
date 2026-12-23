// The sport's rules as data, so races and the career read them from one place. Sources: career-guide.md
export const POINTS = { race: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], sprint: [8, 7, 6, 5, 4, 3, 2, 1],
  short: [[.25, [6, 4, 3, 2, 1]], [.5, [13, 10, 8, 6, 5, 4, 3, 2, 1]], [.75, [19, 14, 12, 9, 8, 6, 5, 3, 2, 1]]] }; // below this share of the distance
export const QUALIFYING = [{ name: 'Q1', min: 18, out: 6 }, { name: 'Q2', min: 15, out: 6 }, { name: 'Q3', min: 13, out: 0 }];
export const TRACK_LIMITS = { warnAt: 3, penalty: 5 };     // 3rd strike: black and white flag. 4th and each one after: 5 s
export const KIND = { away: .55, warnings: 5, penalty: 3, quali: .2 }; // the relaxed rules this game starts with: seconds off the road before it counts, warnings, and what comes after
export const PIT = { limit: 140, small: 6, stop: 2.3 };     // km/h, km/h over that is still a small offence, seconds stationary
export const ONE_TYPE = 30;                                // seconds added for using only one tyre type in a full race. The real sport disqualifies you
export const JUMP_START = 5;                               // seconds, for a small movement before the lights go out
export const LICENCE = { ban: 12, months: 12, needed: 40, f2: [40, 40, 40, 30, 20, 10, 8, 6, 4, 3], f3: [30, 25, 20, 15, 12, 9, 7, 5, 3, 2], f4: [12, 10, 7, 5, 3, 2, 1] };
export const OFFENCES = { // race penalties in seconds; sg = stop-and-go, dt = drive-through, dsq = disqualified; pts = licence points
  collision: { pen: 10, pts: 3 }, collisionMinor: { pen: 5, pts: 1 }, reckless: { pen: 'sg', pts: 4 }, forcedOff: { pen: 10, pts: 2 }, gainedOffTrack: { pen: 10, pts: 0 }, unsafeRejoin: { pen: 5, pts: 2 },
  twoMoves: { pen: 5, pts: 3 }, movedBraking: { pen: 5, pts: 3 }, pitSpeedSmall: { pen: 5, pts: 0 }, pitSpeedLarge: { pen: 'sg', pts: 0 }, unsafeRelease: { pen: 5, pts: 0 }, yellow: { pen: 10, pts: 3 },
  doubleYellow: { pen: 'sg', pts: 3 }, redFlag: { pen: 'sg', pts: 4 }, passedUnderSafetyCar: { pen: 10, pts: 2 }, oneTyreType: { pen: 'dsq', pts: 0 } };
export const MONEY = { cap: 215e6, engineCap: 190e6, frontWing: 225e3, floor: 175e3, gearbox: 650e3 }; // part prices are press estimates
export const ENGINE = { 2026: { combustion: 4, electric: 3 }, 2027: { combustion: 3, electric: 2 }, firstExtra: 10, nextExtra: 5 };
export const WIND_TUNNEL = pos => .70 + .05 * (Math.min(10, pos) - 1);
