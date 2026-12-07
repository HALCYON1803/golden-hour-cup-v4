// TIDE CURVE — The Saltworks Derby. config.js: every constant that names the
// world. One job: hold the facts (teams, players, pitch, rule, brands) so no
// other file hard-codes a name or a number.
export const GAME_TITLE = 'TIDE CURVE';
export const GAME_SUBTITLE = 'The Saltworks Derby';
export const LEAGUE = 'TIDE LEAGUE';
export const MATCHDAY = 'MATCHDAY 38 · FINAL DAY';
export const STADIUM = 'THE SALTWORKS BOWL';
export const CROWD = 24312;
export const CAPACITY = 26000;

// The one rule, in one line, shown on every screen.
export const RULE_LINE = '3 PASSES IN A ROW CHARGE THE TIDE CURVE — NEXT SHOT BENDS';
export const RULE_SHORT = '3 PASSES = CURVE SHOT';
export const CURVE_PER_PASS = 34; // 3 completed passes reach 100
export const RAIN_MINUTE = 60; // rain starts at 60:00, the one twist
export const MATCH_MINUTES = 90;
export const STOPPAGE_MINUTES = 3;

export const PITCH = { length: 105, width: 68, goalWidth: 7.32, goalHeight: 2.44 };

// Home: Coral Coast. Away: Ironhill Utd.
export const HOME = {
  code: 'COR', name: 'CORAL COAST', short: 'Coral Coast',
  shirt: '#0f766e', shirtDark: '#0b5a54', trim: '#fb7185', shorts: '#f8fafc',
  socks: '#0f766e', skin: ['#f2c89b', '#e8b07e', '#c98d5f', '#8d5a3b'],
};
export const AWAY = {
  code: 'IRN', name: 'IRONHILL UTD', short: 'Ironhill Utd',
  shirt: '#b3352b', shirtDark: '#8c271f', trim: '#fbbf24', shorts: '#1f2937',
  socks: '#b3352b', skin: ['#f2c89b', '#e8b07e', '#c98d5f', '#8d5a3b'],
};

// Named players. The hero is #10 Milo Reef; everyone else has a job on the pitch.
export const HOME_PLAYERS = [
  { num: 1, name: 'KIP ANSEL', pos: 'GK', x: 0, y: 4 },
  { num: 4, name: 'TOMAS BRINE', pos: 'CB', x: -12, y: 26 },
  { num: 8, name: 'SARA KELP', pos: 'CM', x: 10, y: 44 },
  { num: 7, name: 'FINN DUNE', pos: 'RW', x: 24, y: 62 },
  { num: 10, name: 'MILO REEF', pos: 'ST', x: 0, y: 58, hero: true },
];
export const AWAY_PLAYERS = [
  { num: 1, name: 'BRAM IRON', pos: 'GK', x: 0, y: 101 },
  { num: 6, name: 'PETR SLAG', pos: 'DM', x: -8, y: 78 },
  { num: 11, name: 'RUDI FURNACE', pos: 'LW', x: -24, y: 66 },
  { num: 9, name: 'DARA VOSS', pos: 'ST', x: 6, y: 84 },
];

// Own brands on the ad boards — invented, never a real sponsor.
export const AD_BOARDS = [
  'CORAL COLA', 'SALTWORKS FERRY', 'TIDE LEAGUE',
  'IRONHILL STEEL', 'KELP & CO', 'NORTH PIER PIES',
];

export const COMMENTARY = {
  kickoff: 'Milo Reef kicks off — the Saltworks Bowl is shaking!',
  goalHome: 'GOAL! Milo Reef bends it home — the Bowl erupts!',
  goalAway: 'GOAL! Dara Voss levels it — silence in the Coral end!',
  curveReady: 'CURVE READY — three passes, one bending shot!',
  rain: 'Rain sweeps in off the sea — the ball will skid from here!',
  fullTime: 'FULL TIME — Coral Coast take the Tide League!',
};

// Locked final numbers for the staged screenshots (see SPEC-V4.md). The live
// match keeps its own tally; the staged shots show this one true story.
export const LOCKED = {
  score: [2, 1],
  goals: [
    { team: 'COR', scorer: 'MILO REEF', minute: 23 },
    { team: 'IRN', scorer: 'DARA VOSS', minute: 61 },
    { team: 'COR', scorer: 'MILO REEF', minute: 79, curve: true },
  ],
  shots: [14, 9], onTarget: [7, 4],
  passesAtt: [412, 298], passesComp: [361, 231],
  possession: [58, 42], saves: [5, 3], corners: [6, 3], fouls: [8, 11], offsides: [2, 1],
  chains: [11, 4], curveShots: [2, 0], curveGoals: [1, 0],
  crowd: 24312, capacity: 26000,
  milo: { goals: 2, shots: 5, onTarget: 3, passes: 41, passesComp: 38, keyPasses: 4 },
  rating: { base: 6.0, goals: 2.4, curve: 0.6, keyPasses: 0.4, total: 9.4 },
};
