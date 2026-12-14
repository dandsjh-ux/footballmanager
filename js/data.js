// Players, cards, drills and match moments for Hawks Manager.
// Pitch units: x 0..60 (left to right), y 0..100. The Hawks attack UP the screen:
// the other team's goal is at the top (y = 0), our goal is at the bottom (y = 100).
window.FM = window.FM || {};
FM.DATA = (() => {
  const PLAYERS = {
    kai:  { name: 'Kai',  num: 1, role: 'keeper', pos: 'Goalkeeper', skill: 'Saving',    skin: '#8d5a3b', hair: '#1d120b' },
    sam:  { name: 'Sam',  num: 4, role: 'def',    pos: 'Defender',   skill: 'Tackling',  skin: '#f1c7a1', hair: '#c0782f' },
    mia:  { name: 'Mia',  num: 8, role: 'mid',    pos: 'Midfielder', skill: 'Passing',   skin: '#d9a273', hair: '#2b1a10' },
    leo:  { name: 'Leo',  num: 7, role: 'wing',   pos: 'Winger',     skill: 'Dribbling', skin: '#f6d2b5', hair: '#e2b04a' },
    zara: { name: 'Zara', num: 9, role: 'att',    pos: 'Striker',    skill: 'Shooting',  skin: '#6b3f26', hair: '#120a05' },
  };
  const ORDER = ['kai', 'sam', 'mia', 'leo', 'zara'];

  // Card text. type: who (name) / do (bossy verb) / where / how (adverb)
  const CARDS = {
    who: { kai: 'Kai', sam: 'Sam', mia: 'Mia', leo: 'Leo', zara: 'Zara' },
    do: { pass: 'pass', shoot: 'shoot', dribble: 'dribble', run: 'run', tackle: 'tackle', save: 'save', dance: 'dance', sleep: 'sleep' },
    where: { to_kai: 'to Kai', to_sam: 'to Sam', to_mia: 'to Mia', to_leo: 'to Leo', to_zara: 'to Zara',
             forward: 'forward', back: 'back', left: 'left', right: 'right', goal: 'at the goal' },
    how: { quickly: 'quickly', carefully: 'carefully' },
  };
  const ICON = { forward: '⬆', back: '⬇', left: '⬅', right: '➡', goal: '🥅', pass: '👟', shoot: '💥', dribble: '⚽', run: '🏃', tackle: '🦵', save: '🧤', dance: '💃', sleep: '😴', quickly: '⚡', carefully: '🛡️' };
  const ALL = {
    who: ORDER.slice(),
    do: ['pass', 'shoot', 'dribble', 'run', 'tackle', 'save'],
    where: ['to_kai', 'to_sam', 'to_mia', 'to_leo', 'to_zara', 'forward', 'back', 'left', 'right', 'goal'],
    how: ['quickly', 'carefully'],
  };

  const K = { id: 'k', role: 'keeper', at: [30, 3] };
  const opp = (id, x, y) => ({ id, role: 'out', at: [x, y] });

  const drills = [
    {
      id: 'd1', title: 'Bossy Verbs', icon: '📣', intro: 'd1_intro',
      lesson: 'Every instruction needs a <b class="t-do">bossy verb</b>. It tells the player what to <b>do</b>.',
      example: [['who', 'Zara,'], ['do', 'shoot'], ['where', 'at the goal!']],
      rounds: [
        { prompt: 'd1_r1', home: { zara: [30, 14] }, away: [], ball: 'zara', goal: { type: 'goal' },
          fixed: { who: 'zara' }, slots: ['do'], cards: { do: ['sleep', 'shoot', 'dance'] },
          solution: [{ who: 'zara', do: 'shoot' }] },
        { prompt: 'd1_r2', home: { mia: [30, 62] }, away: [], ball: 'mia', goal: { type: 'zone', who: 'mia', x: 30, y: 46, r: 6 },
          fixed: { who: 'mia', where: 'forward' }, slots: ['do'], cards: { do: ['shoot', 'dribble', 'sleep'] },
          solution: [{ who: 'mia', do: 'dribble', where: 'forward' }] },
        { prompt: 'd1_r3', home: { sam: [30, 82] }, away: [opp('a1', 30, 70)], ball: 'a1', goal: { type: 'win' },
          fixed: { who: 'sam' }, slots: ['do'], cards: { do: ['pass', 'tackle', 'dance'] },
          solution: [{ who: 'sam', do: 'tackle' }] },
        { prompt: 'd1_r4', home: { kai: [30, 96] }, away: [opp('a1', 34, 78)], ball: 'a1', shot: true, goal: { type: 'save' },
          fixed: { who: 'kai' }, slots: ['do'], cards: { do: ['save', 'sleep', 'run'] },
          solution: [{ who: 'kai', do: 'save' }] },
      ],
    },
    {
      id: 'd2', title: 'Call Their Name', icon: '🗣️', intro: 'd2_intro',
      lesson: 'Start with the player\'s <b class="t-who">name</b>, so they know you mean <b>them</b>. Then add the <b class="t-do">bossy verb</b>.',
      example: [['who', 'Sam,'], ['do', 'tackle!']],
      rounds: [
        { prompt: 'd2_r1', home: { mia: [30, 58], leo: [14, 36], zara: [36, 18] }, away: [K], ball: 'zara', goal: { type: 'goal' },
          slots: ['who', 'do'], cards: { who: ['mia', 'leo', 'zara'], do: ['pass', 'shoot', 'tackle'] },
          solution: [{ who: 'zara', do: 'shoot' }] },
        { prompt: 'd2_r2', home: { kai: [30, 96], sam: [22, 80], mia: [42, 42], leo: [12, 40] }, away: [opp('a1', 20, 68)], ball: 'a1', goal: { type: 'win' },
          slots: ['who', 'do'], cards: { who: ['kai', 'sam', 'mia', 'leo'], do: ['tackle', 'save', 'pass'] },
          solution: [{ who: 'sam', do: 'tackle' }] },
        { prompt: 'd2_r3', home: { kai: [30, 96], sam: [46, 90] }, away: [opp('a1', 24, 76)], ball: 'a1', shot: true, goal: { type: 'save' },
          slots: ['who', 'do'], cards: { who: ['kai', 'sam'], do: ['save', 'tackle', 'dance'] },
          solution: [{ who: 'kai', do: 'save' }] },
      ],
    },
    {
      id: 'd3', title: 'Where To?', icon: '🧭', intro: 'd3_intro',
      lesson: 'Say <b class="t-where">where</b>: to a player, or a direction like forward, left or right.',
      example: [['who', 'Mia,'], ['do', 'pass'], ['where', 'to Zara!']],
      rounds: [
        { prompt: 'd3_r1', home: { mia: [30, 60], leo: [15, 35], zara: [45, 35] }, away: [opp('d1', 22, 46)], ball: 'mia', goal: { type: 'ballTo', who: 'zara' },
          fixed: { who: 'mia' }, slots: ['do', 'where'], cards: { do: ['pass', 'shoot', 'dribble'], where: ['to_leo', 'to_zara', 'forward'] },
          solution: [{ who: 'mia', do: 'pass', where: 'to_zara' }] },
        { prompt: 'd3_r2', home: { leo: [15, 50] }, away: [opp('d1', 15, 40)], ball: 'leo', goal: { type: 'zone', who: 'leo', x: 31, y: 50, r: 6 },
          fixed: { who: 'leo' }, slots: ['do', 'where'], cards: { do: ['dribble', 'pass', 'shoot'], where: ['forward', 'left', 'right'] },
          solution: [{ who: 'leo', do: 'dribble', where: 'right' }] },
        { prompt: 'd3_r3', home: { mia: [30, 60], zara: [40, 30] }, away: [opp('d1', 38, 34)], ball: 'mia', goal: { type: 'zone', who: 'zara', x: 24, y: 30, r: 6 },
          fixed: { who: 'zara', do: 'run' }, slots: ['where'], cards: { where: ['forward', 'back', 'left', 'right'] },
          after: ['mia', 'zara'],
          solution: [{ who: 'zara', do: 'run', where: 'left' }] },
        { prompt: 'd3_r4', home: { kai: [30, 96], sam: [20, 75], mia: [35, 60] }, away: [opp('d1', 14, 62)], ball: 'sam', goal: { type: 'ballTo', who: 'mia' },
          slots: ['who', 'do', 'where'], cards: { who: ['kai', 'sam', 'mia'], do: ['pass', 'dribble', 'shoot'], where: ['to_kai', 'to_mia', 'forward'] },
          solution: [{ who: 'sam', do: 'pass', where: 'to_mia' }] },
      ],
    },
    {
      id: 'd4', title: 'How? Adverbs', icon: '⚡', intro: 'd4_intro',
      lesson: 'An <b class="t-how">adverb</b> says <b>how</b>. <b class="t-how">quickly</b> beats defenders to the ball. <b class="t-how">carefully</b> keeps the ball safe.',
      example: [['who', 'Leo,'], ['do', 'dribble'], ['where', 'forward'], ['how', 'carefully!']],
      rounds: [
        { prompt: 'd4_r1', home: { mia: [30, 55], zara: [30, 30] }, away: [opp('d1', 32.6, 43)], ball: 'mia', goal: { type: 'ballTo', who: 'zara' },
          fixed: { who: 'mia' }, slots: ['do', 'where', 'how'], needHow: true,
          cards: { do: ['pass', 'dribble'], where: ['to_zara', 'forward'], how: ['quickly', 'carefully'] },
          solution: [{ who: 'mia', do: 'pass', where: 'to_zara', how: 'quickly' }] },
        { prompt: 'd4_r2', home: { leo: [20, 40] }, away: [opp('d1', 21, 30)], ball: 'leo', goal: { type: 'zone', who: 'leo', x: 20, y: 28, r: 5 },
          fixed: { who: 'leo' }, slots: ['do', 'where', 'how'], needHow: true,
          cards: { do: ['dribble', 'shoot'], where: ['forward', 'left', 'right'], how: ['quickly', 'carefully'] },
          solution: [{ who: 'leo', do: 'dribble', where: 'forward', how: 'carefully' }] },
        { prompt: 'd4_r3', home: { zara: [30, 32] }, away: [K], ball: 'zara', goal: { type: 'goal' },
          fixed: { who: 'zara' }, slots: ['do', 'where', 'how'], needHow: true,
          cards: { do: ['shoot', 'pass', 'dribble'], where: ['goal', 'forward', 'left'], how: ['quickly', 'carefully'] },
          solution: [{ who: 'zara', do: 'shoot', where: 'goal', how: 'quickly' }] },
        { prompt: 'd4_r4', home: { kai: [30, 96], sam: [30, 85] }, away: [opp('a1', 40, 62)], ball: 'a1', goal: { type: 'win' },
          fixed: { who: 'sam' }, slots: ['do', 'how'], needHow: true,
          cards: { do: ['tackle', 'save', 'pass'], how: ['quickly', 'carefully'] },
          solution: [{ who: 'sam', do: 'tackle', how: 'quickly' }] },
      ],
    },
    {
      id: 'd5', title: 'First... Then...', icon: '🔢', intro: 'd5_intro',
      lesson: 'Some plans need <b>two steps</b>. Use <b class="t-then">First</b> and <b class="t-then">Then</b> to put them in order.',
      example: [['then', 'First,'], ['who', 'Mia,'], ['do', 'pass'], ['where', 'to Zara.'], ['then', 'Then,'], ['who', 'Zara,'], ['do', 'shoot!']],
      rounds: [
        { prompt: 'd5_r1', home: { mia: [30, 60], zara: [40, 25] }, away: [K], ball: 'mia', goal: { type: 'goal' }, steps: 2,
          slots: ['who', 'do', 'where'], cards: { who: ['mia', 'zara'], do: ['pass', 'shoot', 'dribble'], where: ['to_mia', 'to_zara', 'goal', 'forward'] },
          solution: [{ who: 'mia', do: 'pass', where: 'to_zara' }, { who: 'zara', do: 'shoot', where: 'goal' }] },
        { prompt: 'd5_r2', home: { sam: [25, 80], mia: [40, 55], leo: [15, 35] }, away: [opp('d1', 20, 58)], ball: 'sam', goal: { type: 'ballTo', who: 'leo' }, steps: 2,
          slots: ['who', 'do', 'where'], cards: { who: ['sam', 'mia', 'leo'], do: ['pass', 'dribble'], where: ['to_sam', 'to_mia', 'to_leo', 'forward'] },
          solution: [{ who: 'sam', do: 'pass', where: 'to_mia' }, { who: 'mia', do: 'pass', where: 'to_leo' }] },
        { prompt: 'd5_r3', home: { mia: [30, 60], zara: [45, 38] }, away: [opp('d1', 40, 47)], ball: 'mia', goal: { type: 'ballTo', who: 'zara' }, steps: 2,
          slots: ['who', 'do', 'where'], cards: { who: ['mia', 'zara'], do: ['pass', 'run'], where: ['to_zara', 'forward', 'left', 'right'] },
          solution: [{ who: 'zara', do: 'run', where: 'forward' }, { who: 'mia', do: 'pass', where: 'to_zara' }] },
      ],
    },
    {
      id: 'd6', title: 'Match Practice', icon: '🏆', intro: 'd6_intro', full: true,
      lesson: 'Use <b>every card</b>. <b class="t-who">Who</b> + <b class="t-do">bossy verb</b> + <b class="t-where">where</b> + <b class="t-how">how</b>. Tap <b class="t-then">+ Then</b> for a two-step plan.',
      example: [['who', 'Leo,'], ['do', 'pass'], ['where', 'to Zara'], ['how', 'quickly!']],
      rounds: [
        { prompt: 'd6_r1', home: { mia: [30, 62], zara: [22, 26], leo: [48, 40] }, away: [K, opp('d1', 38, 48)], ball: 'mia', goal: { type: 'goal' },
          solution: [{ who: 'mia', do: 'pass', where: 'to_zara' }, { who: 'zara', do: 'shoot', where: 'goal' }] },
        { prompt: 'd6_r2', home: { kai: [30, 96], sam: [34, 86], mia: [18, 60] }, away: [opp('a1', 26, 64)], ball: 'a1', goal: { type: 'win' },
          solution: [{ who: 'mia', do: 'tackle' }] },
        { prompt: 'd6_r3', home: { zara: [30, 20], leo: [50, 16] }, away: [K, opp('d1', 30, 12)], ball: 'zara', goal: { type: 'goal' },
          solution: [{ who: 'zara', do: 'pass', where: 'to_leo' }, { who: 'leo', do: 'shoot', where: 'goal' }] },
        { prompt: 'd6_r4', home: { kai: [30, 96], sam: [20, 84] }, away: [opp('a1', 38, 80)], ball: 'a1', shot: true, goal: { type: 'win' },
          solution: [{ who: 'kai', do: 'save' }] },
      ],
    },
  ];

  // Keep training short so players reach match day fast: two rounds per drill.
  // (Drill 6, Match Practice, is left out: the match itself is the practice.)
  const KEEP = { d1: [0, 3], d2: [0, 1], d3: [0, 3], d4: [0, 1], d5: [0, 2] };
  for (let i = drills.length - 1; i >= 0; i--) {
    const k = KEEP[drills[i].id];
    if (!k) drills.splice(i, 1); else drills[i].rounds = k.map(n => drills[i].rounds[n]);
  }

  // Match moments. Players not listed stand in the team's shape for that moment.
  const ATT_SHAPE = { kai: [30, 96], sam: [30, 72], mia: [30, 55], leo: [12, 40], zara: [46, 30] };
  const DEF_SHAPE = { kai: [30, 96], sam: [30, 82], mia: [30, 64], leo: [12, 55], zara: [46, 45] };
  const attacks = [
    { id: 'ma1', prompt: 'ma1', home: { mia: [30, 60], zara: [40, 25] }, away: [K, opp('d1', 20, 40)], ball: 'mia', goal: { type: 'goal' },
      solution: [{ who: 'mia', do: 'pass', where: 'to_zara' }, { who: 'zara', do: 'shoot', where: 'goal' }] },
    { id: 'ma2', prompt: 'ma2', home: { zara: [28, 20], leo: [46, 16] }, away: [K, opp('d1', 30, 12)], ball: 'zara', goal: { type: 'goal' },
      solution: [{ who: 'zara', do: 'pass', where: 'to_leo' }, { who: 'leo', do: 'shoot', where: 'goal' }] },
    { id: 'ma3', prompt: 'ma3', home: { leo: [12, 35], zara: [36, 18] }, away: [K, opp('d1', 12, 27)], ball: 'leo', goal: { type: 'goal' },
      solution: [{ who: 'leo', do: 'pass', where: 'to_zara' }, { who: 'zara', do: 'shoot', where: 'goal' }] },
    { id: 'ma4', prompt: 'ma4', home: { zara: [30, 12] }, away: [K], ball: 'zara', goal: { type: 'goal' },
      solution: [{ who: 'zara', do: 'shoot', where: 'goal' }] },
    { id: 'ma5', prompt: 'ma5', home: { leo: [20, 50], zara: [40, 24] }, away: [K, opp('d1', 24, 40)], ball: 'leo', goal: { type: 'goal' },
      solution: [{ who: 'leo', do: 'pass', where: 'to_zara', how: 'quickly' }, { who: 'zara', do: 'shoot', where: 'goal' }] },
  ];
  const defends = [
    { id: 'md1', prompt: 'md1', home: { sam: [28, 80] }, away: [opp('a1', 25, 70)], ball: 'a1', goal: { type: 'win' },
      solution: [{ who: 'sam', do: 'tackle' }] },
    { id: 'md2', prompt: 'md2', home: { kai: [30, 96], sam: [16, 84] }, away: [opp('a1', 35, 78)], ball: 'a1', shot: true, goal: { type: 'win' },
      solution: [{ who: 'kai', do: 'save' }] },
    { id: 'md3', prompt: 'md3', home: { sam: [30, 85], mia: [20, 50], zara: [52, 30], leo: [8, 40] }, away: [opp('a1', 40, 60)], ball: 'a1', goal: { type: 'win' },
      solution: [{ who: 'sam', do: 'tackle', how: 'quickly' }] },
    { id: 'md4', prompt: 'md4', home: { mia: [22, 65], sam: [38, 88] }, away: [opp('a1', 20, 75), opp('a2', 40, 80)], ball: 'a1', goal: { type: 'win' },
      solution: [{ who: 'mia', do: 'tackle' }] },
  ];

  const OPPONENTS = [
    { name: 'Riverside Rockets', short: 'ROCKETS', color: '#e04848', dark: '#9e2525', vs: 'm_vs_1', keeper: 0.08, tips: 5 },
    { name: 'Northside Knights', short: 'KNIGHTS', color: '#4a4f5c', dark: '#24272e', vs: 'm_vs_2', keeper: 0.16, tips: 3 },
    { name: 'Eastwood Eagles',   short: 'EAGLES',  color: '#2e9e5b', dark: '#1c6638', vs: 'm_vs_3', keeper: 0.22, tips: 2 },
    { name: 'Valley Vipers',     short: 'VIPERS',  color: '#8a4fd1', dark: '#5a2f93', vs: 'm_vs_4', keeper: 0.28, tips: 2 },
  ];

  const QUIZ = [
    { q: 'ht_q1', text: 'Which instruction will help the team the most?',
      options: ['Do better!', 'Zara, shoot at the goal quickly!', 'Um... go over there and stuff.'], answer: 1 },
    { q: 'ht_q2', text: 'Which instruction is clear and exact?',
      options: ['Someone get the ball!', 'Tackle!', 'Sam, tackle the striker quickly!'], answer: 2 },
    { q: 'ht_q3', text: 'Which instruction is missing the player\'s name?',
      options: ['Pass to Leo!', 'Mia, pass to Leo!', 'Leo, run forward!'], answer: 0 },
    { q: 'ht_q4', text: 'Which word is the bossy verb?  "Mia, pass to Leo quickly!"',
      options: ['Mia', 'pass', 'quickly'], answer: 1 },
    { q: 'ht_q5', text: 'Which word is the adverb?  "Leo, dribble forward carefully!"',
      options: ['carefully', 'Leo', 'dribble'], answer: 0 },
    { q: 'ht_q6', text: 'Mia is far from goal. To score, what should happen FIRST?',
      options: ['Zara shoots.', 'Mia passes to Zara.', 'Everyone sleeps.'], answer: 1 },
  ];

  const KITS = {
    kit_blue:   { name: 'Hawks Blue',  color: '#1f6fd1', dark: '#123f7a', price: 0 },
    kit_orange: { name: 'Sunset Orange', color: '#f07a1a', dark: '#a34a05', price: 60 },
    kit_teal:   { name: 'Ocean Teal',  color: '#13a3a3', dark: '#0a6363', price: 60 },
    kit_pink:   { name: 'Hot Pink',    color: '#e8489a', dark: '#99205d', price: 80 },
    kit_gold:   { name: 'Golden Kit',  color: '#f2b705', dark: '#9c7400', price: 200 },
  };
  const EXTRAS = {
    banner:   { name: 'GO HAWKS banner', icon: '🚩', price: 50, desc: 'A giant banner on the stands.' },
    ball_gold:{ name: 'Golden ball',     icon: '🟡', price: 120, desc: 'Play with a shiny golden ball.' },
    mascot:   { name: 'Hawk mascot',     icon: '🦅', price: 150, desc: 'Harry the Hawk cheers by the bench.' },
    lights:   { name: 'Stadium lights',  icon: '💡', price: 100, desc: 'Big floodlights glow over the pitch.' },
  };

  return { PLAYERS, ORDER, CARDS, ICON, ALL, drills, attacks, defends, ATT_SHAPE, DEF_SHAPE, OPPONENTS, QUIZ, KITS, EXTRAS };
})();
