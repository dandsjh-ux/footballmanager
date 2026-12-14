// Hawks Manager: a football manager game about giving clear instructions.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const L = FM.LINES, D = FM.DATA, P = D.PLAYERS;
const CLIPS = new Set(window.FM_CLIPS || []);
const rnd = Math.random;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(rnd() * a.length)];
let lastPick = null;
const pickFresh = a => { const b = a.filter(x => x !== lastPick); lastPick = pick(b.length ? b : a); return lastPick; };
function seg(p, a, b) { // distance from p to the line a→b, and how far along it (t)
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l;
  const tc = clamp(t, 0, 1);
  return { d: Math.hypot(p.x - (a.x + dx * tc), p.y - (a.y + dy * tc)), t, x: a.x + dx * tc, y: a.y + dy * tc };
}
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const ABORT = 'abort';

// ------------------------------------------------------------------ save
const SAVE = 'hawksManager_v1';
const fresh = () => ({ v: 1, started: false, drills: {}, results: [], coins: 0, earned: 0, streak: 0, bestStreak: 0,
  xp: { kai: 0, sam: 0, mia: 0, leo: 0, zara: 0 }, owned: { kit_blue: true }, kit: 'kit_blue', seen: {}, muted: false });
let G = (() => { try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && s.v === 1) return Object.assign(fresh(), s); } catch (e) {} return fresh(); })();
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(G)); } catch (e) {} };
function lvl(xp) { let l = 1, need = 3; while (xp >= need) { xp -= need; l++; need += 2; } return l; }
function lvlProgress(xp) { let need = 3; while (xp >= need) { xp -= need; need += 2; } return xp / need; }
const fans = () => 40 + Math.floor(G.earned / 3);
const totalStars = () => D.drills.reduce((a, d) => a + (G.drills[d.id] || 0), 0);
const kit = () => D.KITS[G.kit] || D.KITS.kit_blue;

// ------------------------------------------------------------------ sound effects (WebAudio, no files)
let AC = null, master = null, crowdGain = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = G.muted ? 0 : 0.5; master.connect(AC.destination);
  // gentle crowd murmur, louder on match day
  const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (rnd() * 2 - 1);
  const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
  const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
  crowdGain = AC.createGain(); crowdGain.gain.value = 0.015;
  src.connect(bp); bp.connect(crowdGain); crowdGain.connect(master); src.start();
}
function tone(f, dur, type = 'sine', vol = 0.3, when = 0, slideTo) {
  if (!AC) return; const t = AC.currentTime + when;
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, freq, vol = 0.3, when = 0, type = 'lowpass', attack = 0.005) {
  if (!AC) return; const t = AC.currentTime + when, n = Math.floor(AC.sampleRate * dur);
  const b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = rnd() * 2 - 1;
  const s = AC.createBufferSource(); s.buffer = b; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}
function whistle(long) {
  if (!AC) return; const t = AC.currentTime, d = long ? 0.9 : 0.35;
  const o = AC.createOscillator(), lfo = AC.createOscillator(), lg = AC.createGain(), g = AC.createGain();
  o.frequency.value = 2900; lfo.frequency.value = 28; lg.gain.value = 180; lfo.connect(lg); lg.connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.setValueAtTime(0.12, t + d - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + d + 0.05); lfo.stop(t + d + 0.05);
}
const SFX = {
  click: () => tone(900, 0.06, 'square', 0.08),
  kick: () => { noise(0.08, 1800, 0.35); tone(140, 0.12, 'sine', 0.4, 0, 60); },
  trap: () => tone(220, 0.08, 'sine', 0.2, 0, 120),
  tackle: () => { noise(0.18, 600, 0.4); tone(90, 0.2, 'sine', 0.4); },
  catch: () => { noise(0.1, 900, 0.3); tone(180, 0.1, 'triangle', 0.3); },
  good: () => { [784, 988, 1175].forEach((f, i) => tone(f, 0.18, 'triangle', 0.22, i * 0.09)); },
  bad: () => { tone(260, 0.22, 'sawtooth', 0.12); tone(196, 0.3, 'sawtooth', 0.12, 0.18); },
  coin: () => { tone(1320, 0.07, 'square', 0.08); tone(1760, 0.12, 'square', 0.08, 0.07); },
  silly: () => tone(300, 0.4, 'sine', 0.25, 0, 900),
  level: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'triangle', 0.2, i * 0.08)); },
  goal: () => { noise(2.4, 1200, 0.5, 0, 'bandpass', 0.25); [523, 659, 784].forEach(f => tone(f, 0.9, 'sawtooth', 0.06, 0.1)); },
  groan: () => noise(1.4, 400, 0.35, 0, 'lowpass', 0.2),
  cheer: () => noise(1.5, 1400, 0.35, 0, 'bandpass', 0.2),
};
const sfx = n => { try { SFX[n] && SFX[n](); } catch (e) {} };

// ------------------------------------------------------------------ narration (HeyGen clips, device voice if a clip is missing)
const narrEl = new Audio(); narrEl.preload = 'auto';
let voice = null, sayTok = null, lastSay = null;
function pickVoice() { const v = speechSynthesis.getVoices(); voice = v.find(x => /en-(GB|AU)/i.test(x.lang) && /female|libby|sonia|natasha|serena|kate/i.test(x.name)) || v.find(x => /en-(GB|AU)/i.test(x.lang)) || v.find(x => /^en/i.test(x.lang)) || null; }
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speakTTS(text, tok) {
  return new Promise(res => {
    if (!('speechSynthesis' in window) || !text) return setTimeout(res, 300 + text.length * 40);
    const u = new SpeechSynthesisUtterance(text.replace(/[^\w\s,.!?'’-]/g, ''));
    if (voice) u.voice = voice; u.rate = 1.0; u.pitch = 1.08;
    let done = false; const fin = () => { if (!done) { done = true; clearTimeout(tm); res(); } };
    u.onend = fin; u.onerror = fin; const tm = setTimeout(fin, 2500 + text.length * 90);
    tok.stopFns.push(fin);
    speechSynthesis.speak(u);
  });
}
function playClip(id, tok) {
  return new Promise(res => {
    const text = L[id] || '';
    if (G.muted) return setTimeout(res, Math.min(2200, 250 + text.length * 28));
    if (!CLIPS.has(id)) return speakTTS(text, tok).then(res);
    let done = false; const fin = () => { if (!done) { done = true; res(); } };
    tok.stopFns.push(fin);
    narrEl.onended = fin; narrEl.onerror = () => { if (!done) speakTTS(text, tok).then(fin); };
    narrEl.src = 'audio/' + id + '.mp3';
    narrEl.play().catch(() => { if (!done) speakTTS(text, tok).then(fin); });
  });
}
function stopSay() {
  if (!sayTok) return; const t = sayTok; sayTok = null; t.stopped = true;
  try { narrEl.pause(); } catch (e) {} if ('speechSynthesis' in window) speechSynthesis.cancel();
  t.stopFns.forEach(f => f()); t.resolve && t.resolve();
  $('coach').querySelector('.avatar').classList.remove('talk');
}
// say(ids, caption): plays clips one after another. caption=false keeps the bubble text.
function say(ids, caption = true) {
  ids = [].concat(ids).filter(Boolean);
  stopSay();
  const tok = { stopped: false, stopFns: [] }; sayTok = tok;
  if (caption) { setCoach(ids.map(i => L[i] || '').join(' ')); lastSay = ids; }
  const av = $('coach').querySelector('.avatar'); av.classList.add('talk');
  return new Promise(resolve => {
    tok.resolve = resolve;
    (async () => {
      for (const id of ids) { if (tok.stopped) return; await playClip(id, tok); }
      if (sayTok === tok) { sayTok = null; av.classList.remove('talk'); }
      resolve();
    })();
  });
}
const sayCap = (ids, ms) => Promise.race([say(ids), sleep(ms)]);
function setCoach(text) { $('coachText').textContent = text; }

// ------------------------------------------------------------------ scene
const S = {
  mode: 'idle', flow: 0, actors: [], home: {}, away: [], ball: { x: 30, y: 50, owner: null }, sc: null,
  rows: [], active: 0, fixed: {}, slots: [], cards: {}, canThen: false, needHow: false, waiting: null, busy: false,
  shotOn: false, zone: null, ambient: false, ambTeam: 'home', ambNext: 0, cheer: 0, netTop: 0, netBot: 0, coachShout: 0,
  score: [0, 0], tips: 0, opp: null, clock: 0, idleT: null,
};
const tweens = [];
const easeIO = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
function tw(o, x, y, dur, ease = easeIO) {
  return new Promise(res => {
    for (const t of tweens) if (t.o === o && !t.dead) { t.dead = true; t.res(); }
    tweens.push({ o, fx: o.x, fy: o.y, x, y, t0: performance.now(), dur: Math.max(60, dur), res, ease });
  });
}
function stepTweens(now) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const t = tweens[i];
    if (t.dead) { tweens.splice(i, 1); continue; }
    const k = Math.min(1, (now - t.t0) / t.dur), e = t.ease(k);
    t.o.x = t.fx + (t.x - t.fx) * e; t.o.y = t.fy + (t.y - t.fy) * e; t.o.moving = k < 1;
    if (k >= 1) { tweens.splice(i, 1); t.o.moving = false; t.res(); }
  }
}
function mkHome(id, x, y) { const p = P[id]; return { id, team: 'home', role: p.role, num: p.num, name: p.name, skin: p.skin, hair: p.hair, x, y, sx: x, sy: y, ax: x, ay: y }; }
const AWAY_SKIN = ['#f0c8a0', '#a8714a', '#e2b48c', '#5a3520', '#f6d6bd'];
function mkAway(id, role, x, y, i) { return { id, team: 'away', role, num: role === 'keeper' ? 1 : [5, 6, 10, 11, 3][i % 5], name: '', skin: AWAY_SKIN[i % 5], hair: '#2a1a0e', x, y, sx: x, sy: y, ax: x, ay: y }; }
const ballPos = a => ({ x: a.x + 1.9, y: a.y + 1.8 });
const homeList = () => Object.values(S.home);
const oppList = () => S.away.filter(a => !a.inactive);
const actorById = id => S.home[id] || S.away.find(a => a.defId === id && !a.inactive) || null;
function emote(a, txt, ms = 1500) { a.emote = txt; a.emoteUntil = performance.now() + ms; }

// Training: only the players in the drill are on the pitch.
function setupDrillScene(sc) {
  S.home = {}; S.away = [];
  for (const id in sc.home) S.home[id] = mkHome(id, sc.home[id][0], sc.home[id][1]);
  sc.away.forEach((a, i) => { const o = mkAway('o' + i, a.role, a.at[0], a.at[1], i); o.defId = a.id; S.away.push(o); });
  S.actors = [...homeList(), ...S.away];
  commonSetup(sc);
}
function commonSetup(sc) {
  S.sc = sc; S.shotOn = !!sc.shot;
  S.zone = sc.goal.type === 'zone' ? sc.goal : null;
  S.ball.owner = actorById(sc.ball); S.ball0 = S.ball.owner;
  for (const a of S.actors) { a.sx = a.x; a.sy = a.y; a.emote = null; a.spin = 0; a.sleep = false; }
  if (S.shotOn && S.ball.owner) emote(S.ball.owner, '⚡', 99999);
}
async function resetScene() {
  const ps = [];
  for (const a of S.actors) { a.emote = null; a.sleep = false; a.spin = 0; ps.push(tw(a, a.sx, a.sy, 650)); }
  S.ball.owner = null; ps.push(tw(S.ball, ballPos({ x: S.ball0.sx, y: S.ball0.sy }).x, ballPos({ x: S.ball0.sx, y: S.ball0.sy }).y, 650));
  await Promise.all(ps);
  S.ball.owner = S.ball0; S.shotOn = !!S.sc.shot;
  if (S.shotOn) emote(S.ball0, '⚡', 99999);
}

// ------------------------------------------------------------------ the simulation: players do exactly what you say
const DIRS = { forward: [0, -1], back: [0, 1], left: [-1, 0], right: [1, 0] };
const R = (ok, reason, ev) => ({ ok, reason, ev: ev || reason });
const cP = p => ({ x: clamp(p.x, 2, 58), y: clamp(p.y, 2, 98) });
async function moveTo(a, x, y, speed = 1) { const d = Math.hypot(x - a.x, y - a.y); await tw(a, x, y, Math.max(220, d * 50 / speed)); }
async function kick(to, speed = 1) {
  const b = S.ball; if (b.owner) { const p = ballPos(b.owner); b.x = p.x; b.y = p.y; } b.owner = null; sfx('kick');
  const d = Math.hypot(to.x - b.x, to.y - b.y);
  await tw(b, to.x, to.y, Math.max(200, d * 22 / speed), k => 1 - Math.pow(1 - k, 2));
}
async function confused(a, txt, reason) { emote(a, txt, 1700); sfx('silly'); await sleep(1100); return R(false, reason); }

async function passTo(a, t, how) {
  const rad = how === 'quickly' ? 2.0 : 3.2, sp = how === 'quickly' ? 1.8 : 1;
  let cut = null, ct = 2;
  for (const o of oppList()) { const s = seg(o, a, t); if (s.t > 0.08 && s.t < 1 && s.d < rad && s.t < ct) { ct = s.t; cut = o; } }
  if (cut) {
    const p = { x: a.x + (t.x - a.x) * ct, y: a.y + (t.y - a.y) * ct };
    const mv = moveTo(cut, p.x, p.y + 0.5, 2.2);
    await kick(p, sp); await mv; S.ball.owner = cut; emote(cut, '😎'); emote(t, '😩'); sfx('trap');
    return R(false, 'intercepted');
  }
  await kick(ballPos(t), sp); S.ball.owner = t; sfx('trap'); emote(t, '👍', 1000);
  return R(true, 'passed');
}
async function shootGoal(a, how) {
  const gx = clamp(a.x, 25, 35), d = Math.hypot(a.x - gx, a.y), sp = how === 'quickly' ? 2.4 : 1.6;
  for (const o of oppList()) {
    if (o.role === 'keeper') continue;
    const s = seg(o, a, { x: gx, y: 0 });
    if (s.t > 0.05 && s.t < 1 && s.d < 3) { await kick({ x: s.x, y: s.y + 1 }, sp); S.ball.owner = o; emote(o, '💪'); sfx('tackle'); return R(false, 'blocked'); }
  }
  const keeper = oppList().find(o => o.role === 'keeper');
  if (d > 40) {
    if (keeper) { await kick({ x: gx, y: 5 }, 0.9); S.ball.owner = keeper; sfx('catch'); emote(keeper, '🥱'); }
    else { await kick({ x: a.x + (gx - a.x) * 0.5, y: a.y * 0.45 }, 0.8); }
    return R(false, 'too_far');
  }
  let saved = keeper && d > (how === 'quickly' ? 34 : 28), lucky = false;
  if (!saved && keeper && S.mode === 'match') {
    const chance = Math.max(0.02, S.opp.keeper - 0.04 * (lvl(G.xp[a.id] || 0) - 1));
    if (rnd() < chance) { saved = true; lucky = true; }
  }
  if (saved) {
    const mv = moveTo(keeper, gx, 3.6, 3); await kick({ x: gx, y: 4.4 }, sp); await mv; S.ball.owner = keeper; sfx('catch'); emote(keeper, '🧤');
    return R(false, lucky ? 'lucky_save' : 'keeper_save');
  }
  if (keeper) { keeper.dive = performance.now(); moveTo(keeper, clamp(keeper.x + (gx >= 30 ? -6 : 6), 20, 40), keeper.y + 1, 2.5); }
  await kick({ x: gx + (rnd() * 2 - 1), y: -1.8 }, sp); S.netTop = performance.now() + 700;
  return R(true, 'goal');
}
async function exec(ins) {
  const a = S.home[ins.who]; if (!a) return R(false, 'missed_target');
  const has = S.ball.owner === a, w = ins.where, how = ins.how;
  a.emote = null;
  switch (ins.do) {
    case 'dance': a.spin = performance.now() + 1700; sfx('silly'); emote(a, '🎵', 1700); await sleep(1700); return R(false, 'silly');
    case 'sleep': a.sleep = true; emote(a, '💤', 1900); sfx('silly'); await sleep(1900); a.sleep = false; return R(false, 'silly');
    case 'save': {
      if (a.role !== 'keeper') return confused(a, '🙅', 'not_keeper');
      const h = S.ball.owner;
      if (!S.shotOn || !h || h.team !== 'away') { await moveTo(a, a.x + 6, a.y, 3); await moveTo(a, a.sx, a.sy, 2); return confused(a, '❓', 'nothing_to_save'); }
      h.emote = null; S.shotOn = false;
      const tx = clamp(h.x, 25, 35) + (h.x < 30 ? 2 : -2);
      const t = (a.y - 1.5 - h.y) / (99 - h.y), ix = h.x + (tx - h.x) * t;
      const mv = moveTo(a, ix, a.y - 0.5, 3.2); a.dive = performance.now();
      await kick({ x: ix + 1, y: a.y - 1.5 }, 1.3); await mv; S.ball.owner = a; sfx('catch'); emote(a, '🧤');
      return R(true, 'saved');
    }
    case 'tackle': {
      const h = S.ball.owner;
      if (h && h.team === 'home') return confused(a, h === a ? '🤔' : '❓', 'tackle_teammate');
      if (!h) return confused(a, '❓', 'missed_target');
      const reach = how === 'quickly' ? 30 : 20, d = dist(a, h);
      if (d <= reach) {
        const sp = how === 'quickly' ? 1.9 : 1.3;
        await moveTo(a, h.x + (a.x > h.x ? 2 : -2), h.y + (a.y > h.y ? 1.5 : -1.5), sp);
        sfx('tackle'); S.ball.owner = a; S.shotOn = false; h.emote = null; emote(h, '😵', 1400);
        tw(h, h.x + (h.x - a.x) * 1.2, h.y + (h.y - a.y) * 1.2, 450);
        await sleep(350); return R(true, 'won');
      }
      await moveTo(a, a.x + (h.x - a.x) * 0.55, a.y + (h.y - a.y) * 0.55, 1.3); emote(a, '😓');
      return R(false, 'too_far_tackle');
    }
    case 'pass': {
      if (!has) return confused(a, '❓', 'no_ball');
      if (!w) return confused(a, '🤷', 'need_where');
      if (w === 'goal') {
        const k = oppList().find(o => o.role === 'keeper');
        await kick({ x: clamp(a.x, 26, 34), y: k ? 5 : a.y * 0.5 }, 0.7); if (k) { S.ball.owner = k; sfx('catch'); }
        return R(false, 'use_shoot');
      }
      if (w.startsWith('to_')) {
        const t = S.home[w.slice(3)];
        if (!t) return confused(a, '❓', 'missed_target');
        if (t === a) return confused(a, '🤔', 'pass_self');
        return passTo(a, t, how);
      }
      const v = DIRS[w], p = cP({ x: a.x + v[0] * 18, y: a.y + v[1] * 18 });
      let best = null, bd = 9; for (const m of homeList()) if (m !== a) { const dd = dist(m, p); if (dd < bd) { bd = dd; best = m; } }
      if (best) return passTo(a, best, how);
      let o = null, od = 12; for (const m of oppList()) { const dd = dist(m, p); if (dd < od) { od = dd; o = m; } }
      const mv = o ? moveTo(o, p.x, p.y + 1, 1.6) : null;
      await kick(p, 1); if (o) { await mv; S.ball.owner = o; emote(o, '😎'); }
      return R(false, 'pass_space');
    }
    case 'shoot': {
      if (!has) return confused(a, '❓', 'no_ball');
      if (w && w.startsWith('to_')) { const t = S.home[w.slice(3)]; if (t && t !== a) await passTo(a, t, 'quickly'); if (t) emote(t, '😖'); return R(false, 'shoot_to_player'); }
      if (w === 'left' || w === 'right' || w === 'back') { const v = DIRS[w]; await kick(cP({ x: a.x + v[0] * 26, y: a.y + v[1] * 26 }), 1.7); return R(false, 'wide'); }
      return shootGoal(a, how);
    }
    case 'dribble': case 'run': {
      if (ins.do === 'dribble' && !has) return confused(a, '❓', 'no_ball');
      if (!w) return confused(a, '🤷', 'need_where');
      const len = how === 'quickly' ? 22 : how === 'carefully' ? 12 : 16;
      let p;
      if (DIRS[w]) p = cP({ x: a.x + DIRS[w][0] * len, y: a.y + DIRS[w][1] * len });
      else if (w === 'goal') { const g = { x: 30, y: 8 }, dd = dist(a, g), k = Math.min(1, len / dd); p = cP({ x: a.x + (g.x - a.x) * k, y: a.y + (g.y - a.y) * k }); }
      else {
        if (has) return confused(a, '🤔', 'dribble_to');
        const t = S.home[w.slice(3)]; if (!t || t === a) return confused(a, '🤔', 'missed_target');
        const dd = dist(a, t), k = Math.max(0, (dd - 5) / dd); p = { x: a.x + (t.x - a.x) * k, y: a.y + (t.y - a.y) * k };
      }
      if (!has) { await moveTo(a, p.x, p.y, how === 'quickly' ? 1.9 : 1.2); return R(true, 'moved'); }
      const blockers = oppList().filter(o => { const s = seg(o, a, p); return s.d < 5 && s.t > 0.02; });
      if (blockers.length && !(how === 'carefully' && blockers.length === 1)) {
        const o = blockers.sort((m, n) => dist(a, m) - dist(a, n))[0], s = seg(o, a, p);
        await moveTo(a, s.x + (a.x - o.x) * 0.3, s.y + (a.y - o.y) * 0.35 + 1.5, 1);
        sfx('tackle'); S.ball.owner = o; emote(a, '😵'); emote(o, '😎');
        return R(false, 'tackled');
      }
      if (blockers.length) { // careful dribble: weave round the defender
        const o = blockers[0], side = o.x <= a.x ? 1 : -1;
        await moveTo(a, o.x + side * 4.5, o.y + 1, 0.85); emote(o, '😲'); tw(o, o.x - side * 2, o.y + 1, 400);
        await moveTo(a, p.x, p.y, 0.85);
      } else await moveTo(a, p.x, p.y, how === 'quickly' ? 1.7 : 1);
      return R(true, 'moved');
    }
  }
  return R(false, 'missed_target');
}
function goalMet(sc, ev) {
  const g = sc.goal;
  if (g.type === 'goal') return ev === 'goal';
  if (g.type === 'save') return ev === 'saved';
  if (g.type === 'win') return !!(S.ball.owner && S.ball.owner.team === 'home');
  if (g.type === 'ballTo') return S.ball.owner === S.home[g.who];
  if (g.type === 'zone') { const a = S.home[g.who]; return !!a && Math.hypot(a.x - g.x, a.y - g.y) <= g.r + 0.6; }
  return false;
}
async function runPlan(rows, sc) {
  let ev = null;
  for (let i = 0; i < rows.length; i++) {
    const r = await exec(rows[i]);
    if (!r.ok) return { ok: false, reason: r.reason, step: i };
    ev = r.ev; await sleep(300);
  }
  if (goalMet(sc, ev)) return { ok: true, ev };
  if (rows.length < sc.solution.length) return { ok: false, reason: S.canThen ? 'need_then' : 'missed_target' };
  return { ok: false, reason: rows.length > 1 ? 'try_order' : 'missed_target' };
}
async function oppScores() { // the other team runs in and scores
  const h = S.ball.owner; if (!h || h.team !== 'away') return false;
  h.emote = null;
  if (!S.shotOn) await moveTo(h, clamp(h.x, 22, 38), Math.max(h.y, 82), 1.5);
  const kp = S.home.kai, tx = clamp(h.x, 26, 34) + (rnd() * 4 - 2);
  if (kp) { kp.dive = performance.now(); moveTo(kp, clamp(kp.x + (tx < 30 ? 7 : -7), 20, 40), kp.y, 2.4); }
  await kick({ x: tx, y: 101.8 }, 1.7); S.netBot = performance.now() + 700; sfx('groan');
  return true;
}

// ------------------------------------------------------------------ drawing the high school stadium
const cv = $('pitch'), cx = cv.getContext('2d');
const fxc = $('fx'), fx = fxc.getContext('2d');
let W = 0, H = 0, DPR = 1, SC = 1, OX = 0, OY = 0;
const px = x => OX + x * SC, py = y => OY + y * SC;
function resize() {
  const r = cv.parentElement.getBoundingClientRect(); DPR = Math.min(2, window.devicePixelRatio || 1);
  W = r.width; H = r.height; cv.width = W * DPR; cv.height = H * DPR;
  SC = Math.min(W / 108, H / 128); OX = W / 2 - 30 * SC; OY = H / 2 - 50 * SC;
  fxc.width = innerWidth * DPR; fxc.height = innerHeight * DPR;
}
addEventListener('resize', resize);
// fixed random crowd and trees
const CROWD = []; { let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const cols = ['#e74c3c', '#f1c40f', '#ecf0f1', '#9b59b6', '#e67e22', '#1abc9c', '#34495e', '#ff8fb1'];
  for (let i = 0; i < 360; i++) { const tier = Math.floor(r() * 5); CROWD.push({ x: -25 + tier * 2.5 + 0.6 + r() * 1.3, y: 6 + r() * 88, c: r() < 0.45 ? 'team' : cols[Math.floor(r() * cols.length)], ph: r() * 6 }); }
  CROWD.sort((a, b) => a.y - b.y); }
const TREES = []; { let s = 3; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 40; i++) TREES.push({ x: r() < 0.5 ? -60 + r() * 32 : 88 + r() * 40, y: -30 + r() * 170, r: 3 + r() * 3 });
  for (let i = 0; i < 14; i++) TREES.push({ x: -30 + r() * 120, y: r() < 0.5 ? -30 + r() * 12 : 118 + r() * 14, r: 3 + r() * 3 }); }

function rr(x, y, w, h, r) { cx.beginPath(); cx.roundRect ? cx.roundRect(x, y, w, h, r) : cx.rect(x, y, w, h); }
function wr(x, y, w, h, r) { rr(px(x), py(y), w * SC, h * SC, r * SC); }
function draw(now) {
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx.fillStyle = '#6aa84f'; cx.fillRect(0, 0, W, H);
  // trees and paths around the school
  for (const t of TREES) { cx.fillStyle = 'rgba(0,0,0,.15)'; cx.beginPath(); cx.arc(px(t.x + 0.8), py(t.y + 0.8), t.r * SC, 0, 7); cx.fill();
    cx.fillStyle = '#3f7d31'; cx.beginPath(); cx.arc(px(t.x), py(t.y), t.r * SC, 0, 7); cx.fill(); cx.fillStyle = '#4f9440'; cx.beginPath(); cx.arc(px(t.x - t.r * 0.3), py(t.y - t.r * 0.3), t.r * 0.55 * SC, 0, 7); cx.fill(); }
  // running track
  cx.fillStyle = '#c4553a'; wr(-9, -13, 78, 126, 20); cx.fill();
  cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = Math.max(1, 0.25 * SC);
  for (let i = 1; i <= 3; i++) { wr(-9 + i * 1.5, -13 + i * 1.5, 78 - i * 3, 126 - i * 3, 20 - i * 1.5); cx.stroke(); }
  cx.fillStyle = '#4c9a3d'; wr(-3, -6, 66, 112, 12); cx.fill();
  // stands, scoreboard, bench, school
  drawStands(now); drawRightSide(now);
  // pitch stripes
  for (let i = 0; i < 10; i++) { cx.fillStyle = i % 2 ? '#58ad47' : '#4fa33f'; cx.fillRect(px(0), py(i * 10), 60 * SC, 10 * SC + 1); }
  cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(1.5, 0.4 * SC);
  cx.strokeRect(px(0), py(0), 60 * SC, 100 * SC);
  cx.beginPath(); cx.moveTo(px(0), py(50)); cx.lineTo(px(60), py(50)); cx.stroke();
  cx.beginPath(); cx.arc(px(30), py(50), 9 * SC, 0, 7); cx.stroke();
  for (const top of [true, false]) {
    const y0 = top ? 0 : 100, s = top ? 1 : -1;
    cx.strokeRect(px(14), py(top ? 0 : 84), 32 * SC, 16 * SC);
    cx.strokeRect(px(22), py(top ? 0 : 94), 16 * SC, 6 * SC);
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(px(30), py(y0 + s * 11), 0.5 * SC, 0, 7); cx.fill();
    cx.beginPath(); cx.arc(px(30), py(y0 + s * 11), 7 * SC, top ? 0.25 * Math.PI : 1.25 * Math.PI, top ? 0.75 * Math.PI : 1.75 * Math.PI); cx.stroke();
  }
  cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(px(30), py(50), 0.5 * SC, 0, 7); cx.fill();
  for (const [x, y] of [[0, 0], [60, 0], [0, 100], [60, 100]]) { cx.strokeStyle = '#ddd'; cx.beginPath(); cx.moveTo(px(x), py(y)); cx.lineTo(px(x), py(y) - 3 * SC); cx.stroke(); cx.fillStyle = '#f5b82e'; cx.beginPath(); cx.moveTo(px(x), py(y) - 3 * SC); cx.lineTo(px(x) + 1.6 * SC, py(y) - 2.4 * SC); cx.lineTo(px(x), py(y) - 1.8 * SC); cx.fill(); }
  drawGoal(true, now); drawGoal(false, now);
  drawZone(now);
  drawPlan(now);
  const list = S.actors.slice().sort((a, b) => a.y - b.y);
  for (const a of list) if (a.inactive) drawActor(a, now);
  for (const a of list) if (!a.inactive) drawActor(a, now);
  drawBall(now);
  for (const a of list) drawEmote(a, now);
  drawCoach(now);
  if (G.owned.lights) { const g = cx.createRadialGradient(px(30), py(50), 10 * SC, px(30), py(50), 80 * SC); g.addColorStop(0, 'rgba(255,255,220,.10)'); g.addColorStop(1, 'rgba(255,255,220,0)'); cx.fillStyle = g; cx.fillRect(0, 0, W, H); }
}
function drawStands(now) {
  // five stepped tiers of bleachers
  for (let i = 0; i < 5; i++) { cx.fillStyle = i % 2 ? '#9aa4b1' : '#aeb7c3'; cx.fillRect(px(-25 + i * 2.5), py(4), 2.5 * SC, 92 * SC); }
  cx.fillStyle = '#7d8794'; cx.fillRect(px(-12.6), py(4), 0.6 * SC, 92 * SC);
  const n = Math.min(CROWD.length, fans()), cheering = now < S.cheer;
  for (let i = 0; i < n; i++) {
    const c = CROWD[i], j = cheering ? Math.abs(Math.sin(now / 120 + c.ph)) * 0.9 : Math.sin(now / 900 + c.ph) * 0.12;
    cx.fillStyle = c.c === 'team' ? kit().color : c.c; cx.beginPath(); cx.arc(px(c.x), py(c.y - j), 0.62 * SC, 0, 7); cx.fill();
    cx.fillStyle = '#e8c39e'; cx.beginPath(); cx.arc(px(c.x), py(c.y - j - 0.55), 0.38 * SC, 0, 7); cx.fill();
  }
  if (G.owned.banner) {
    cx.fillStyle = kit().color; cx.fillRect(px(-12.4), py(28), 2.4 * SC, 44 * SC);
    cx.save(); cx.translate(px(-11.2), py(50)); cx.rotate(-Math.PI / 2); cx.fillStyle = '#fff'; cx.font = `bold ${2 * SC}px Trebuchet MS`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('GO HAWKS!', 0, 0); cx.restore();
  }
  for (const [x, y] of [[-11, -16], [71, -16], [-11, 116], [71, 116]]) {
    cx.fillStyle = '#6b7380'; cx.fillRect(px(x) - 0.4 * SC, py(y) - 0.4 * SC, 0.8 * SC, 0.8 * SC);
    cx.fillStyle = G.owned.lights ? '#fffbd0' : '#c9ced6'; wr(x - 2.2, y - 1.2, 4.4, 2.4, 0.5); cx.fill();
    if (G.owned.lights) { const g = cx.createRadialGradient(px(x), py(y), 0, px(x), py(y), 9 * SC); g.addColorStop(0, 'rgba(255,250,200,.65)'); g.addColorStop(1, 'rgba(255,250,200,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(px(x), py(y), 9 * SC, 0, 7); cx.fill(); }
  }
}
function drawRightSide(now) {
  // scoreboard
  cx.fillStyle = '#5b636e'; cx.fillRect(px(78.5), py(14), 0.8 * SC, 8 * SC);
  cx.fillStyle = '#111a2b'; wr(72, -1, 15, 15, 1); cx.fill(); cx.strokeStyle = '#f5b82e'; cx.lineWidth = Math.max(1, 0.35 * SC); cx.stroke();
  cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillStyle = '#9fc8ff'; cx.font = `bold ${1.7 * SC}px Trebuchet MS`; cx.fillText('HAWKS', px(76), py(2));
  cx.fillStyle = '#ffaaaa'; cx.fillText('GUEST', px(83), py(2));
  cx.fillStyle = '#ffd23f'; cx.font = `bold ${4.6 * SC}px Courier New`;
  cx.fillText(S.mode === 'match' ? S.score[0] : 0, px(76), py(7)); cx.fillText(S.mode === 'match' ? S.score[1] : 0, px(83), py(7));
  cx.fillStyle = '#f5b82e'; cx.font = `bold ${1.4 * SC}px Trebuchet MS`; cx.fillText('HILLCREST', px(79.5), py(11.7));
  // team bench
  cx.fillStyle = '#20406f'; wr(71, 40, 5, 20, 1); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.25)'; wr(71.6, 40.6, 3.8, 18.8, 0.8); cx.fill();
  for (let i = 0; i < 3; i++) { cx.fillStyle = kit().color; cx.beginPath(); cx.arc(px(73.5), py(44 + i * 6), 1.2 * SC, 0, 7); cx.fill(); cx.fillStyle = '#e0b48c'; cx.beginPath(); cx.arc(px(73.5), py(43 + i * 6), 0.7 * SC, 0, 7); cx.fill(); }
  // school building
  cx.fillStyle = '#a4523a'; cx.fillRect(px(74), py(70), 30 * SC, 40 * SC);
  cx.fillStyle = '#7a3a28'; cx.fillRect(px(74), py(70), 30 * SC, 2 * SC);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { cx.fillStyle = '#cfe6f5'; cx.fillRect(px(76 + c * 6.5), py(75 + r * 5.5), 3 * SC, 3 * SC); }
  cx.save(); cx.translate(px(75.3), py(90)); cx.rotate(-Math.PI / 2); cx.fillStyle = '#f5b82e'; cx.font = `bold ${1.6 * SC}px Trebuchet MS`; cx.textAlign = 'center'; cx.fillText('HILLCREST HIGH', 0, 0); cx.restore();
  if (G.owned.mascot) {
    const b = Math.abs(Math.sin(now / 300)) * 1.2, x = 70, y = 66 - b;
    cx.fillStyle = '#7a4a22'; cx.beginPath(); cx.arc(px(x), py(y), 2 * SC, 0, 7); cx.fill();
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(px(x), py(y - 1.6), 1.3 * SC, 0, 7); cx.fill();
    cx.fillStyle = '#f5b82e'; cx.beginPath(); cx.moveTo(px(x - 0.4), py(y - 1.4)); cx.lineTo(px(x + 0.4), py(y - 1.4)); cx.lineTo(px(x), py(y - 0.4)); cx.fill();
    cx.fillStyle = '#000'; cx.beginPath(); cx.arc(px(x - 0.5), py(y - 2), 0.2 * SC, 0, 7); cx.arc(px(x + 0.5), py(y - 2), 0.2 * SC, 0, 7); cx.fill();
    cx.fillStyle = '#7a4a22'; const f = Math.sin(now / 150) * 0.8; cx.beginPath(); cx.ellipse(px(x - 2.4), py(y - f), 1.4 * SC, 0.6 * SC, 0.4, 0, 7); cx.ellipse(px(x + 2.4), py(y + f), 1.4 * SC, 0.6 * SC, -0.4, 0, 7); cx.fill();
  }
}
function drawGoal(top, now) {
  const y = top ? -3 : 100, shake = (top ? S.netTop : S.netBot) > now ? Math.sin(now / 25) * 0.4 : 0;
  cx.fillStyle = 'rgba(255,255,255,.22)'; cx.fillRect(px(24), py(y + (top ? shake : 0)), 12 * SC, 3 * SC);
  cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = 1;
  for (let i = 0; i <= 12; i += 1.5) { cx.beginPath(); cx.moveTo(px(24 + i), py(y)); cx.lineTo(px(24 + i), py(y + 3) + shake * SC); cx.stroke(); }
  for (let j = 0; j <= 3; j += 1) { cx.beginPath(); cx.moveTo(px(24), py(y + j) + shake * SC); cx.lineTo(px(36), py(y + j) + shake * SC); cx.stroke(); }
  cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(2, 0.7 * SC); cx.beginPath();
  if (top) { cx.moveTo(px(24), py(0)); cx.lineTo(px(24), py(-3)); cx.lineTo(px(36), py(-3)); cx.lineTo(px(36), py(0)); }
  else { cx.moveTo(px(24), py(100)); cx.lineTo(px(24), py(103)); cx.lineTo(px(36), py(103)); cx.lineTo(px(36), py(100)); }
  cx.stroke();
}
function drawZone(now) {
  const z = S.zone; if (!z) return;
  const p = 1 + Math.sin(now / 250) * 0.08;
  cx.save(); cx.setLineDash([0.9 * SC, 0.7 * SC]); cx.strokeStyle = '#ffe14d'; cx.lineWidth = Math.max(2, 0.4 * SC);
  cx.beginPath(); cx.arc(px(z.x), py(z.y), z.r * SC * p, 0, 7); cx.stroke(); cx.restore();
  cx.fillStyle = 'rgba(255,225,77,.18)'; cx.beginPath(); cx.arc(px(z.x), py(z.y), z.r * SC * p, 0, 7); cx.fill();
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, x = px(z.x + Math.cos(a) * z.r), y = py(z.y + Math.sin(a) * z.r);
    cx.fillStyle = '#ff7a1a'; cx.beginPath(); cx.moveTo(x, y - 1.4 * SC); cx.lineTo(x + 1 * SC, y + 0.8 * SC); cx.lineTo(x - 1 * SC, y + 0.8 * SC); cx.fill(); cx.fillStyle = '#fff'; cx.fillRect(x - 0.6 * SC, y - 0.3 * SC, 1.2 * SC, 0.35 * SC); }
}
function arrow(x1, y1, x2, y2, col, now) {
  const a1 = px(x1), b1 = py(y1), a2 = px(x2), b2 = py(y2), ang = Math.atan2(b2 - b1, a2 - a1);
  cx.save(); cx.strokeStyle = col; cx.lineWidth = Math.max(2, 0.55 * SC); cx.setLineDash([1.2 * SC, 0.8 * SC]); cx.lineDashOffset = -now / 40;
  cx.beginPath(); cx.moveTo(a1, b1); cx.lineTo(a2 - Math.cos(ang) * 1.2 * SC, b2 - Math.sin(ang) * 1.2 * SC); cx.stroke(); cx.setLineDash([]);
  cx.fillStyle = col; cx.beginPath(); cx.moveTo(a2, b2); cx.lineTo(a2 - Math.cos(ang - 0.45) * 2.2 * SC, b2 - Math.sin(ang - 0.45) * 2.2 * SC); cx.lineTo(a2 - Math.cos(ang + 0.45) * 2.2 * SC, b2 - Math.sin(ang + 0.45) * 2.2 * SC); cx.fill(); cx.restore();
}
function drawPlan(now) { // dotted arrows preview what your instruction will do
  if (!S.waiting) return;
  const virt = {};
  S.rows.forEach((row, i) => {
    const r = Object.assign({}, row, S.fixed); const a = S.home[r.who]; if (!a) return;
    const from = virt[r.who] || a;
    if (r.do === 'pass' && r.where && r.where.startsWith('to_')) { const t = S.home[r.where.slice(3)]; if (t && t !== a) arrow(from.x, from.y, t.x, t.y, '#ffffff', now); }
    else if (r.do === 'shoot') arrow(from.x, from.y, clamp(from.x, 25, 35), 0, '#ffe14d', now);
    else if ((r.do === 'dribble' || r.do === 'run' || r.do === 'pass') && DIRS[r.where]) { const len = r.do === 'pass' ? 18 : r.how === 'quickly' ? 22 : r.how === 'carefully' ? 12 : 16, v = DIRS[r.where], p = cP({ x: from.x + v[0] * len, y: from.y + v[1] * len }); arrow(from.x, from.y, p.x, p.y, '#7ff0ff', now); if (r.do !== 'pass') virt[r.who] = p; }
    else if (r.do === 'tackle' && S.ball.owner && S.ball.owner.team === 'away') arrow(from.x, from.y, S.ball.owner.x, S.ball.owner.y, '#ff8a8a', now);
  });
}
function drawActor(a, now) {
  const X = px(a.x), Y = py(a.y), r = 2.6 * SC;
  const home = a.team === 'home';
  const col = home ? (a.role === 'keeper' ? '#2ecc71' : kit().color) : (a.role === 'keeper' ? '#f1c40f' : S.oppColor || '#e04848');
  const dark = home ? (a.role === 'keeper' ? '#1e8a4c' : kit().dark) : (a.role === 'keeper' ? '#b7900b' : S.oppDark || '#9e2525');
  cx.save(); cx.globalAlpha = a.inactive ? 0.35 : 1;
  cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(X, Y + r * 0.95, r * 0.95, r * 0.4, 0, 0, 7); cx.fill();
  const sel = !a.inactive && S.waiting && home && S.rows.some(rw => (rw.who || S.fixed.who) === a.id);
  if (sel) { cx.strokeStyle = '#ffe14d'; cx.lineWidth = Math.max(2, 0.5 * SC); cx.beginPath(); cx.ellipse(X, Y + r * 0.9, r * (1.4 + Math.sin(now / 150) * 0.1), r * 0.6, 0, 0, 7); cx.stroke(); }
  cx.translate(X, Y);
  if (a.spin > now) cx.rotate(Math.sin(now / 90) * 0.6);
  if (a.sleep) cx.rotate(Math.PI / 2);
  if (a.dive && now - a.dive < 500) cx.rotate(Math.sin((now - a.dive) / 500 * Math.PI) * 0.9 * (a.x < 30 ? -1 : 1));
  const bob = a.moving ? Math.abs(Math.sin(now / 70)) * 0.35 * SC : 0;
  // legs
  cx.fillStyle = '#222'; const step = a.moving ? Math.sin(now / 70) * 0.5 * SC : 0;
  cx.fillRect(-0.9 * SC, r * 0.55 + step, 0.7 * SC, 1.1 * SC); cx.fillRect(0.25 * SC, r * 0.55 - step, 0.7 * SC, 1.1 * SC);
  // body (shirt)
  cx.fillStyle = col; cx.strokeStyle = dark; cx.lineWidth = Math.max(1, 0.3 * SC);
  cx.beginPath(); cx.arc(0, -bob, r, 0, 7); cx.fill(); cx.stroke();
  cx.fillStyle = '#fff'; cx.font = `bold ${2.2 * SC}px Trebuchet MS`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(a.num, 0, -bob + 0.35 * SC);
  // head
  cx.fillStyle = a.skin; cx.beginPath(); cx.arc(0, -r * 1.05 - bob, r * 0.6, 0, 7); cx.fill();
  cx.fillStyle = a.hair; cx.beginPath(); cx.arc(0, -r * 1.15 - bob, r * 0.6, Math.PI * 1.05, Math.PI * 1.95); cx.fill();
  cx.fillStyle = '#111'; cx.beginPath(); cx.arc(-0.35 * SC, -r * 1.0 - bob, 0.13 * SC, 0, 7); cx.arc(0.35 * SC, -r * 1.0 - bob, 0.13 * SC, 0, 7); cx.fill();
  cx.restore();
  if (home && a.name && !a.inactive) {
    cx.font = `bold ${Math.max(11, 1.9 * SC)}px Trebuchet MS`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    const tw_ = cx.measureText(a.name).width + 0.9 * SC, ly = Y + r + 2.0 * SC;
    cx.fillStyle = sel ? '#ffe14d' : 'rgba(10,25,50,.78)'; rr(X - tw_ / 2, ly - 0.95 * SC, tw_, 1.9 * SC, 0.9 * SC); cx.fill();
    cx.fillStyle = sel ? '#12305a' : '#fff'; cx.fillText(a.name, X, ly + 0.05 * SC);
  }
}
function drawBall(now) {
  const b = S.ball; if (b.owner) { const p = ballPos(b.owner); b.x = p.x; b.y = p.y; }
  if (b.hidden) return;
  const X = px(b.x), Y = py(b.y), r = 1.05 * SC;
  cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(X + 0.3 * SC, Y + 0.6 * SC, r, r * 0.5, 0, 0, 7); cx.fill();
  cx.fillStyle = G.owned.ball_gold && G.useGold !== false ? '#ffd23f' : '#fff'; cx.strokeStyle = '#333'; cx.lineWidth = 1;
  cx.beginPath(); cx.arc(X, Y, r, 0, 7); cx.fill(); cx.stroke();
  cx.fillStyle = '#222'; cx.beginPath(); cx.arc(X + Math.sin(now / 100) * 0.2 * SC, Y, r * 0.38, 0, 7); cx.fill();
}
function drawEmote(a, now) {
  if (!a.emote || now > a.emoteUntil) return;
  const X = px(a.x), Y = py(a.y) - 7 * SC;
  cx.fillStyle = '#fff'; cx.strokeStyle = '#12305a'; cx.lineWidth = 1.5;
  cx.beginPath(); cx.arc(X, Y, 1.9 * SC, 0, 7); cx.fill(); cx.stroke();
  cx.font = `${2.2 * SC}px Segoe UI Emoji, Apple Color Emoji, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(a.emote, X, Y + 0.15 * SC);
}
function drawCoach(now) { // you, on the touchline
  const x = 65.5, y = 50, X = px(x), Y = py(y), r = 1.8 * SC;
  cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(X, Y + r, r, r * 0.4, 0, 0, 7); cx.fill();
  cx.fillStyle = '#12305a'; cx.beginPath(); cx.arc(X, Y, r, 0, 7); cx.fill();
  cx.fillStyle = '#c98a5a'; cx.beginPath(); cx.arc(X, Y - r * 1.05, r * 0.6, 0, 7); cx.fill();
  cx.fillStyle = '#f5b82e'; cx.beginPath(); cx.arc(X, Y - r * 1.2, r * 0.62, Math.PI, 0); cx.fill();
  cx.fillStyle = '#fff'; cx.fillRect(X - 1.6 * SC, Y - 0.3 * SC, 1.2 * SC, 1.5 * SC);
  cx.font = `bold ${Math.max(10, 1.4 * SC)}px Trebuchet MS`; cx.textAlign = 'center'; cx.fillStyle = '#f5b82e'; cx.fillText('YOU', X, Y + r + 1.6 * SC);
  if (S.coachShout > now) { cx.font = `${3 * SC}px Segoe UI Emoji, sans-serif`; cx.fillText('📣', X - 3.5 * SC, Y - 4 * SC + Math.sin(now / 60) * 0.3 * SC); }
}

// confetti and floating text on the overlay canvas
const parts = [];
function confetti(n = 90, x = innerWidth * 0.3, y = innerHeight * 0.4) {
  const cols = ['#f5b82e', '#2f7de1', '#23a55a', '#f07a1a', '#e8489a', '#fff'];
  for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, s = 4 + rnd() * 9; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 6, c: pick(cols), r: rnd() * 6, vr: rnd() - 0.5, life: 90 + rnd() * 50, w: 6 + rnd() * 6 }); }
}
function drawFx() {
  fx.setTransform(DPR, 0, 0, DPR, 0, 0); fx.clearRect(0, 0, innerWidth, innerHeight);
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.vy += 0.35; p.vx *= 0.98; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life--;
    if (p.life <= 0 || p.y > innerHeight + 20) { parts.splice(i, 1); continue; }
    fx.save(); fx.translate(p.x, p.y); fx.rotate(p.r); fx.fillStyle = p.c; fx.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2); fx.restore(); }
}
const fieldCenter = () => { const r = cv.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.35]; };

// ambient play: players jog about and pass the ball while nothing important happens
function ambientTick(now) {
  if (!S.ambient || now < S.ambNext) return;
  S.ambNext = now + 650 + rnd() * 550;
  for (const a of S.actors) if (!a.moving && rnd() < 0.5) {
    const j = a.role === 'keeper' ? 2 : 6;
    tw(a, clamp(a.ax + (rnd() * 2 - 1) * j, 3, 57), clamp(a.ay + (rnd() * 2 - 1) * j, 3, 97), 900 + rnd() * 700);
  }
  const b = S.ball;
  if (b.owner && !b.flying && rnd() < 0.7) {
    const team = S.actors.filter(a => a.team === S.ambTeam && a !== b.owner && !a.inactive && (a.role !== 'keeper' || rnd() < 0.15));
    if (!team.length) return;
    const t = pick(team), p = ballPos(b.owner); b.x = p.x; b.y = p.y; b.owner = null; b.flying = true;
    const to = ballPos(t);
    tw(b, to.x, to.y, Math.max(250, dist(b, to) * 22)).then(() => { b.flying = false; if (!b.owner && S.ambient) b.owner = t; });
  }
}

let lastT = 0;
// keep the action moving even if the browser pauses animation frames (hidden tab)
setInterval(() => { const now = performance.now(); if (now - lastT > 250) { stepTweens(now); ambientTick(now); } }, 50);
function frame(now) {
  lastT = now;
  stepTweens(now); ambientTick(now);
  try { draw(now); } catch (e) { console.error(e); }
  drawFx();
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ top bar, toast, pointer
function refreshBar() {
  $('cStars').textContent = totalStars(); $('cCoins').textContent = G.coins; $('cFans').textContent = fans(); $('cStreak').textContent = G.streak;
  $('streakChip').classList.toggle('hot', G.streak >= 3);
  $('muteBtn').textContent = G.muted ? '🔇' : '🔊';
}
function bump(id) { const c = $(id).parentElement; c.classList.add('bump'); setTimeout(() => c.classList.remove('bump'), 350); }
function addCoins(n) { if (!n) return; G.coins += n; G.earned += n; save(); refreshBar(); bump('cCoins'); bump('cFans'); sfx('coin'); }
let toastT = null;
function toast(msg, ms = 2200) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms); }
function pointAt(elm) {
  const p = $('pointer'); if (!elm) { p.classList.add('hidden'); return; }
  const r = elm.getBoundingClientRect(); if (!r.width) { p.classList.add('hidden'); return; }
  p.style.left = (r.left + r.width / 2) + 'px'; p.style.top = (r.bottom - 6) + 'px'; p.classList.remove('hidden');
  if (elm.scrollIntoView) elm.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
const hidePointer = () => $('pointer').classList.add('hidden');
function banner(txt, ms = 1500) { const b = $('bigBanner'); b.textContent = txt; b.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; return sleep(ms).then(() => b.classList.add('hidden')); }
function giveXP(id, n) {
  if (!G.xp.hasOwnProperty(id)) return; const before = lvl(G.xp[id]); G.xp[id] += n; const after = lvl(G.xp[id]);
  if (after > before) { setTimeout(() => { toast(`⬆️ ${P[id].name} is now Level ${after}! (${P[id].skill})`, 2600); sfx('level'); }, 900); if (!G.seen.levelup) { G.seen.levelup = 1; setTimeout(() => say('levelup', false), 1200); } }
  save();
}

// ------------------------------------------------------------------ instruction builder
const TYPES = ['who', 'do', 'where', 'how'];
const PH = { who: 'WHO?', do: 'DO WHAT?', where: 'WHERE?', how: 'HOW?' };
const cardText = (t, v) => D.CARDS[t][v];
const visTypes = () => TYPES.filter(t => S.slots.includes(t) || S.fixed[t]);
const fullRow = row => Object.assign({}, row, S.fixed);
function setupBuilder(sc) {
  S.canThen = !sc.slots;
  S.slots = sc.slots || TYPES.slice();
  S.fixed = sc.fixed || {};
  S.cards = sc.slots ? sc.cards : availableCards();
  S.needHow = !!sc.needHow;
  S.rows = sc.steps === 2 ? [{}, {}] : [{}];
  S.active = 0;
  $('builderBox').classList.remove('hidden');
  renderBuilder(); renderTrays();
}
function availableCards() { // match day: only players on the pitch
  const c = JSON.parse(JSON.stringify(D.ALL));
  c.who = c.who.filter(id => S.home[id]); c.where = c.where.filter(w => !w.startsWith('to_') || S.home[w.slice(3)]);
  return c;
}
function whereNeeded(row) { return ['pass', 'dribble', 'run'].includes(row.do); }
function renderBuilder() {
  const box = $('rows'); box.innerHTML = '';
  S.rows.forEach((row, i) => {
    const div = el('div', 'row' + (i === S.active && S.rows.length > 1 ? ' active' : ''));
    if (S.rows.length > 1) div.append(el('span', 'rowLbl', i === 0 ? 'First,' : 'Then,'));
    for (const t of visTypes()) {
      const fv = S.fixed[t], v = fv || row[t];
      const s = el('span', `slot t-${t} ${fv ? 'fixed' : v ? 'filled' : 'empty'}`);
      s.dataset.type = t; s.dataset.row = i;
      if (v) s.textContent = cardText(t, v) + (t === 'who' ? ',' : '');
      else s.innerHTML = PH[t] + (t === 'how' && !S.needHow ? '<small>(optional)</small>' : '');
      if (v && !fv) s.onclick = e => { e.stopPropagation(); if (S.busy || !S.waiting) return; delete row[t]; S.active = i; sfx('click'); renderBuilder(); renderTrays(); };
      div.append(s);
    }
    if (i === 1 && S.canThen) { const x = el('button', 'rowX', '✕ remove'); x.onclick = e => { e.stopPropagation(); if (S.busy) return; S.rows.pop(); S.active = 0; renderBuilder(); renderTrays(); }; div.append(x); }
    div.onclick = () => { if (S.active !== i) { S.active = i; renderBuilder(); } };
    box.append(div);
  });
  $('sentence').innerHTML = sentenceHTML(S.rows.map(fullRow), true);
}
function sentenceHTML(rows, blanks) {
  const parts = rows.map((r, i) => {
    let s = rows.length > 1 ? `<span class="w-then">${i === 0 ? 'First,' : 'Then,'}</span> ` : '';
    s += r.who ? `<span class="w-who">${cardText('who', r.who)},</span> ` : (blanks ? '___, ' : '');
    s += r.do ? `<span class="w-do">${cardText('do', r.do)}</span>` : (blanks ? '___' : '');
    if (r.where) s += ` <span class="w-where">${cardText('where', r.where)}</span>`;
    if (r.how) s += ` <span class="w-how">${cardText('how', r.how)}</span>`;
    return s;
  });
  return '📣 ' + parts.join('. ') + '!';
}
const sentenceText = rows => sentenceHTML(rows, false).replace(/<[^>]+>/g, '').replace('📣 ', '');
function renderTrays() {
  const box = $('trays'); box.innerHTML = '';
  for (const t of TYPES) {
    if (!S.slots.includes(t) || S.fixed[t] || !S.cards[t] || !S.cards[t].length) continue;
    const tray = el('div', 'tray'); tray.append(el('span', `trayLbl t-${t}`, { who: 'Who', do: 'Bossy verb', where: 'Where', how: 'How (adverb)' }[t]));
    const row = S.rows[S.active] || {};
    for (const v of S.cards[t]) {
      const ic = D.ICON[v] ? D.ICON[v] + ' ' : '';
      const b = el('button', `card t-${t}` + (row[t] === v ? ' used' : ''), ic + cardText(t, v));
      b.dataset.type = t; b.dataset.val = v; b.onclick = () => put(t, v);
      tray.append(b);
    }
    box.append(tray);
  }
  if (S.canThen && S.rows.length < 2) {
    const tray = el('div', 'tray'); tray.append(el('span', 'trayLbl', 'Two steps?'));
    const b = el('button', 'card t-then', '➕ Then...'); b.id = 'thenCard';
    b.onclick = () => { if (S.busy || !S.waiting) return; S.rows.push({}); S.active = 1; sfx('click'); renderBuilder(); renderTrays(); if (!G.seen.then) { G.seen.then = 1; save(); say('then_tip'); } };
    tray.append(b); box.append(tray);
  }
}
function put(t, v) {
  if (S.busy || !S.waiting) return;
  hidePointer(); document.querySelectorAll('.glow').forEach(e => e.classList.remove('glow'));
  const row = S.rows[S.active]; if (S.fixed[t]) return;
  row[t] = v; sfx('click');
  const fr = fullRow(row);
  const done = fr.who && fr.do && (!whereNeeded(fr) || !visTypes().includes('where') || fr.where);
  if (done && S.active < S.rows.length - 1 && t !== 'how' && (t === 'where' || !whereNeeded(fr) || fr.where)) S.active++;
  renderBuilder(); renderTrays();
  const s = document.querySelector(`.slot[data-row="${S.rows.indexOf(row)}"][data-type="${t}"]`); if (s) s.classList.add('pop');
  armIdle();
}
function armIdle() {
  clearTimeout(S.idleT);
  const sc = S.sc; if (!sc || !S.waiting) return;
  const early = S.mode === 'drill' && S.drillIdx <= 1;
  if (S.mode === 'match' && S.matchIdx > 0) return;
  S.idleT = setTimeout(() => { if (S.waiting && !S.busy) { if (S.hintSaid !== S.flow) { S.hintSaid = S.flow; say('hint_idle'); } showHint(true); } }, early ? 9000 : 17000);
}
function showHint(free) {
  if (!S.waiting || S.busy) return;
  if (S.mode === 'match' && !free) {
    if (S.tips <= 0) { toast('No tips left this match. You can do it!'); return; }
    S.tips--; updateHelp();
  }
  document.querySelectorAll('.glow').forEach(e => e.classList.remove('glow'));
  const sol = S.sc.solution;
  for (let i = 0; i < sol.length; i++) {
    if (i >= S.rows.length) { const b = $('thenCard'); if (b) { b.classList.add('glow'); pointAt(b); } return; }
    const row = fullRow(S.rows[i]);
    for (const t of TYPES) {
      if (!visTypes().includes(t) || S.fixed[t]) continue;
      const want = sol[i][t], have = row[t];
      if (want && have !== want) {
        if (S.active !== i) { S.active = i; renderBuilder(); renderTrays(); }
        const c = document.querySelector(`.card[data-type="${t}"][data-val="${want}"]`); if (c) { c.classList.add('glow'); pointAt(c); } return;
      }
      if (!want && have && !(t === 'where' && have === 'goal')) { const s = document.querySelector(`.slot[data-row="${i}"][data-type="${t}"]`); if (s) { s.classList.add('glow'); pointAt(s); toast('Tap the glowing box to take that card out.'); } return; }
    }
  }
  if (S.rows.length > sol.length) { const x = document.querySelector('.rowX'); if (x) { x.classList.add('glow'); pointAt(x); } return; }
  $('shoutBtn').classList.add('glow'); pointAt($('shoutBtn'));
}
function updateHelp() { $('helpBtn').textContent = S.mode === 'match' ? `💡 Tips (${S.tips})` : '💡 Help'; }
function waitShout() { return new Promise(res => { S.waiting = res; S.busy = false; setBuilderEnabled(true); armIdle(); }); }
function setBuilderEnabled(on) { ['shoutBtn', 'helpBtn', 'clearBtn'].forEach(id => $(id).disabled = !on); $('trays').style.opacity = on ? 1 : 0.5; }
function onShout() {
  if (S.busy || !S.waiting) return;
  hidePointer(); document.querySelectorAll('.glow').forEach(e => e.classList.remove('glow'));
  if (S.canThen && S.rows.length === 2 && !Object.keys(S.rows[1]).length) S.rows.pop();
  const rows = S.rows.map(fullRow);
  const bad = rows.findIndex(r => !r.who || !r.do);
  if (bad >= 0) {
    say('incomplete'); sfx('bad');
    document.querySelectorAll(`.slot.empty[data-row="${bad}"]`).forEach(s => { if (s.dataset.type === 'who' || s.dataset.type === 'do') s.classList.add('glow'); });
    renderBuilder(); return;
  }
  clearTimeout(S.idleT);
  const w = S.waiting; S.waiting = null; S.busy = true; setBuilderEnabled(false); w(rows);
}
async function shoutOut(rows) {
  const ids = [];
  rows.forEach((r, i) => { if (rows.length > 1) ids.push(i ? 'w_then' : 'w_first'); ids.push('w_' + r.who, 'w_' + r.do); if (r.where) ids.push('w_' + r.where); if (r.how) ids.push('w_' + r.how); });
  setCoach('📣 "' + sentenceText(rows) + '"');
  S.coachShout = performance.now() + 2500;
  await Promise.race([say(ids, false), sleep(5500)]);
}

// ------------------------------------------------------------------ flow helpers
function newFlow() { S.flow++; stopSay(); clearTimeout(S.idleT); if (S.waiting) { const w = S.waiting; S.waiting = null; w(null); } if (S.nextRes) { const n = S.nextRes; S.nextRes = null; n(null); } return S.flow; }
const chk = f => { if (f !== S.flow) throw ABORT; };
function hideOverlays() { ['titleScreen', 'hub', 'modal'].forEach(id => $(id).classList.add('hidden')); hidePointer(); }
function panelMode(m) {
  $('taskBox').classList.toggle('hidden', m === 'idle');
  $('builderBox').classList.toggle('hidden', m !== 'build');
  $('nextBox').classList.add('hidden');
  $('commentary').classList.toggle('hidden', S.mode !== 'match');
  $('feedback').classList.add('hidden');
}
function feedback(kind, text) { const f = $('feedback'); f.className = kind; f.textContent = text; f.classList.remove('hidden'); }
function waitNext(label = 'Next ▶') {
  $('nextBtn').textContent = label; $('nextBox').classList.remove('hidden');
  return new Promise(res => { S.nextRes = res; });
}
function modal(html, buttons, opts = {}) {
  return new Promise(res => {
    const card = $('modalCard'); card.innerHTML = html;
    const bb = el('div', 'mBtns');
    (buttons || []).forEach(b => { const btn = el('button', 'btn ' + (b.cls || 'big go'), b.label); btn.onclick = () => { sfx('click'); if (!opts.keep) $('modal').classList.add('hidden'); res(b.v); }; bb.append(btn); });
    card.append(bb); $('modal').classList.remove('hidden'); card.scrollTop = 0;
    if (opts.onOpen) opts.onOpen(card, v => { $('modal').classList.add('hidden'); res(v); });
  });
}
function dots(i, n, stars) { const d = $('roundDots'); d.innerHTML = ''; for (let k = 0; k < n; k++) d.append(el('span', 'rdot' + (k < i ? ' done' : k === i ? ' now' : ''))); }
function exampleHTML(ex) { return '<div class="example">' + ex.map(([t, w]) => `<span class="e-${t}">${w}</span>`).join('') + '</div>'; }

// ------------------------------------------------------------------ title and season map
function idleScene() {
  S.mode = 'idle'; S.opp = null; S.oppColor = null; S.sc = null; S.zone = null; S.shotOn = false;
  S.home = {}; const spots = { kai: [30, 95], sam: [22, 74], mia: [36, 60], leo: [16, 44], zara: [42, 34] };
  for (const id of D.ORDER) S.home[id] = mkHome(id, spots[id][0], spots[id][1]);
  S.away = []; S.actors = homeList(); S.ball.owner = S.home.mia; S.ambTeam = 'home'; S.ambient = true;
  $('scoreboard').classList.add('hidden'); if (crowdGain) crowdGain.gain.value = 0.015;
  panelMode('idle'); $('commentary').classList.add('hidden');
}
function showTitle() {
  idleScene(); $('titleScreen').classList.remove('hidden');
  $('startBtn').textContent = G.started ? '▶ Continue my season' : '▶ Start as Manager';
  $('resetBtn').classList.toggle('hidden', !G.started);
  setCoach(L.title);
}
async function begin() {
  initAudio(); hideOverlays();
  const f = newFlow();
  if (!G.started) {
    G.started = true; save();
    say('welcome');
    await modal(`<h2>🦅 Welcome, Coach!</h2>
      <p>You are the new <b>manager</b> of the <b>Hillcrest Hawks</b>, the school football team.</p>
      <p>Your players will do <b>exactly</b> what you tell them. So your instructions must be <b>clear</b>!</p>
      ${exampleHTML([['who', 'Mia,'], ['do', 'pass'], ['where', 'to Zara'], ['how', 'quickly!']])}
      <p>🟦 <b class="t-who">who</b> &nbsp; 🟧 <b class="t-do">bossy verb</b> &nbsp; 🟩 <b class="t-where">where</b> &nbsp; 🟪 <b class="t-how">how</b></p>
      <p>Train the team in <b>5 quick drills</b>, then play your <b>first match</b>!</p>`, [{ label: "Let's go! ⚽", v: 1 }]);
    chk(f);
  }
  showHub();
}
function showHub() {
  const f = newFlow(); idleScene(); hideOverlays();
  $('hub').classList.remove('hidden'); refreshBar();
  const tp = $('trainPath'); tp.innerHTML = '';
  let nextNode = null;
  D.drills.forEach((dr, i) => {
    const unlocked = i === 0 || G.drills[D.drills[i - 1].id] != null, st = G.drills[dr.id];
    const n = el('button', 'node' + (unlocked ? ' open' : ' locked'), `<span class="ic">${dr.icon}</span>${i + 1}. ${dr.title}<div class="st">${st != null ? '★'.repeat(st) + '☆'.repeat(3 - st) : ''}</div>`);
    if (unlocked) n.onclick = () => { sfx('click'); startDrill(i); }; else n.onclick = () => toast('Finish the drill before this one first!');
    if (unlocked && st == null && !nextNode) nextNode = n;
    tp.append(n);
  });
  const mp = $('matchPath'); mp.innerHTML = '';
  const trained = D.drills.every(d => G.drills[d.id] != null);
  D.OPPONENTS.forEach((o, i) => {
    const unlocked = trained && (i === 0 || G.results[i - 1]), r = G.results[i];
    const res = r ? `<div class="res">${r.h > r.a ? '🏆 Won' : r.h === r.a ? '🤝 Draw' : '❌ Lost'} ${r.h}–${r.a}</div>` : '<div class="res">&nbsp;</div>';
    const n = el('button', 'node match' + (unlocked ? ' open' : ' locked'), `<span class="ic">${i === 3 ? '🏆' : '⚽'}</span>${i === 3 ? 'Final' : 'Match ' + (i + 1)}<div class="res">vs ${o.name}</div>${res}`);
    n.style.borderColor = unlocked ? o.color : '';
    if (unlocked) n.onclick = () => { sfx('click'); startMatch(i); }; else n.onclick = () => toast(trained ? 'Play the match before this one first!' : 'Finish all 5 training drills to unlock match day!');
    if (unlocked && !r && !nextNode) nextNode = n;
    mp.append(n);
  });
  if (nextNode) nextNode.classList.add('next');
  const done = Object.keys(G.drills).length;
  const line = done === 0 ? 'hub_first' : !trained ? 'hub_next' : !G.results.length ? 'hub_match' : 'hub_after';
  $('hubHint').textContent = '👉 ' + L[line];
  if (G.seen.hubLine !== line) { G.seen.hubLine = line; save(); say(line); } else setCoach(L[line]);
  if (nextNode && (done === 0 || (trained && !G.results.length))) setTimeout(() => { if (f === S.flow && !$('hub').classList.contains('hidden')) pointAt(nextNode); }, 600);
}

// ------------------------------------------------------------------ training drills
async function startDrill(i) {
  const f = newFlow(); hideOverlays(); initAudio();
  const dr = D.drills[i]; S.mode = 'drill'; S.drillIdx = i; S.ambient = false;
  $('taskTitle').textContent = `${dr.icon} Drill ${i + 1}: ${dr.title}`; panelMode('task');
  try {
    if (!G.seen['intro_' + dr.id]) { G.seen['intro_' + dr.id] = 1; save(); say(dr.intro); } else setCoach(L[dr.intro]);
    await modal(`<h2>${dr.icon} Drill ${i + 1}: ${dr.title}</h2><p>${dr.lesson}</p>${exampleHTML(dr.example)}
      <p style="font-size:16px;color:#4a5872">Tip: dotted arrows on the pitch show what your instruction will do. 💡 Help shows the next card.</p>`, [{ label: 'Start drill ▶', v: 1 }]);
    chk(f);
    const stars = [];
    for (let r = 0; r < dr.rounds.length; r++) {
      dots(r, dr.rounds.length);
      stars.push(await playRound(dr.rounds[r], f, r === 0 && i === 0));
      chk(f);
    }
    dots(dr.rounds.length, dr.rounds.length);
    const avg = Math.max(1, Math.round(stars.reduce((a, b) => a + b, 0) / stars.length));
    const prev = G.drills[dr.id]; G.drills[dr.id] = Math.max(prev || 0, avg); save();
    const bonus = avg * 10; addCoins(bonus); refreshBar();
    confetti(140, innerWidth / 2, innerHeight / 3); sfx('cheer'); S.cheer = performance.now() + 2500;
    say(avg === 3 ? 'drill_done_3' : 'drill_done');
    const nextOne = D.drills[i + 1];
    const btns = [{ label: '🗺️ Season map', v: 'hub', cls: 'big ghost' }];
    if (nextOne) btns.push({ label: `Next: ${nextOne.title} ▶`, v: 'next' }); else btns.push({ label: '⚽ Go to match day!', v: 'hub2' });
    if (avg < 3) btns.splice(1, 0, { label: '↺ Replay for 3★', v: 'again', cls: 'big ghost' });
    const v = await modal(`<h2>🎉 Drill complete!</h2><div class="bigStars">${[0, 1, 2].map(k => `<span class="${k < avg ? '' : 'off'}" style="animation-delay:${k * 0.25}s">⭐</span>`).join('')}</div>
      <div class="rewards"><span>🪙 +${bonus} bonus</span><span>⭐ ${totalStars()} / ${D.drills.length * 3} stars</span></div>
      <p style="text-align:center">${avg === 3 ? 'Perfect coaching!' : 'Tip: get it right first time for 3 stars.'}</p>`, btns);
    chk(f);
    if (v === 'next') startDrill(i + 1); else if (v === 'again') startDrill(i); else showHub();
  } catch (e) { if (e !== ABORT) throw e; }
}
async function playRound(sc, f, firstEver) {
  setupDrillScene(sc); panelMode('build'); setupBuilder(sc); updateHelp();
  $('feedback').classList.add('hidden');
  const twoTip = sc.steps === 2 && !G.seen.twoRows; if (twoTip) { G.seen.twoRows = 1; save(); }
  say(twoTip ? [sc.prompt, 'then_tip'] : sc.prompt);
  if (firstEver && !G.seen.builder) {
    G.seen.builder = 1; save();
    setTimeout(() => { if (f === S.flow && S.waiting) { const c = document.querySelector('.card'); if (c) pointAt(c); setCoach(L[sc.prompt] + '  👉 ' + L.builder_tip); } }, 3500);
  }
  let attempts = 0, lastReason = null;
  for (;;) {
    const rows = await waitShout(); chk(f);
    attempts++;
    await shoutOut(rows); chk(f);
    const res = await runPlan(rows, sc); chk(f);
    if (res.ok) {
      if (sc.after) { await sleep(300); await passTo(S.home[sc.after[0]], S.home[sc.after[1]]); }
      const stars = attempts === 1 ? 3 : attempts === 2 ? 2 : 1;
      rows.forEach(r => giveXP(r.who, 1));
      G.streak = attempts === 1 ? G.streak + 1 : 0; G.bestStreak = Math.max(G.bestStreak, G.streak);
      addCoins(5 + stars * 5 + (G.streak >= 3 ? 5 : 0));
      const goodLine = res.ev === 'goal' ? pickFresh(['goal_1', 'goal_2']) : res.ev === 'saved' ? 'saved_ok' : res.ev === 'won' ? 'won_ok' : pickFresh(['ok_1', 'ok_2', 'ok_3', 'ok_4', 'ok_5']);
      const lines = [goodLine]; if (G.streak === 3) lines.push('streak_3'); if (G.streak === 5) lines.push('streak_5');
      sfx(res.ev === 'goal' ? 'goal' : 'good'); S.cheer = performance.now() + 1800;
      const [cxp, cyp] = fieldCenter(); confetti(res.ev === 'goal' ? 120 : 60, cxp, cyp);
      if (res.ev === 'goal') banner('GOAL! ⚽', 1300);
      feedback('good', `${'⭐'.repeat(stars)}  ${L[goodLine]}`);
      say(lines); refreshBar();
      await waitNext(); chk(f);
      return stars;
    }
    // it didn't work: show why, then reset so they can change the instruction
    G.streak = 0; refreshBar(); sfx('bad');
    let reason = res.reason;
    const scored = sc.shot && S.ball.owner && S.ball.owner.team === 'away' ? await oppScores() : false;
    feedback('bad', '❌ ' + L[reason] + (attempts >= 2 ? '  💡 Look for the glowing card.' : ''));
    if (reason !== lastReason) await sayCap(scored ? [reason, 'conceded_training'] : [reason], 7000); else { setCoach(L[reason]); await sleep(1500); }
    lastReason = reason; chk(f);
    await sleep(400); await resetScene(); chk(f);
    if (attempts >= 2) setTimeout(() => { if (f === S.flow && S.waiting) showHint(true); }, 300);
  }
}

// ------------------------------------------------------------------ match day
const KICKOFF_H = { kai: [30, 96], sam: [30, 80], mia: [30, 64], leo: [14, 58], zara: [42, 54] };
const KICKOFF_A = [[30, 4], [30, 22], [16, 34], [44, 34], [30, 44]];
function mirror(sc) {
  const m = JSON.parse(JSON.stringify(sc));
  for (const id in m.home) m.home[id][0] = 60 - m.home[id][0];
  m.away.forEach(a => a.at[0] = 60 - a.at[0]);
  if (m.goal.x != null) m.goal.x = 60 - m.goal.x;
  m.solution.forEach(r => { if (r.where === 'left') r.where = 'right'; else if (r.where === 'right') r.where = 'left'; });
  return m;
}
function setupMatchTeams(O) {
  S.home = {}; for (const id of D.ORDER) S.home[id] = mkHome(id, KICKOFF_H[id][0], KICKOFF_H[id][1]);
  S.away = KICKOFF_A.map((p, i) => { const o = mkAway('r' + i, i === 0 ? 'keeper' : 'out', p[0], p[1], i); return o; });
  S.actors = [...homeList(), ...S.away]; S.oppColor = O.color; S.oppDark = O.dark;
}
async function placeForMoment(sc, attack) {
  const shape = attack ? D.ATT_SHAPE : D.DEF_SHAPE, ps = [];
  for (const id of D.ORDER) { const p = sc.home[id] || shape[id]; const a = S.home[id]; a.inactive = false; a.ax = p[0]; a.ay = p[1]; ps.push(moveTo(a, p[0], p[1], 2.2)); }
  const outs = sc.away.filter(a => a.role !== 'keeper');
  let k = 1;
  S.away.forEach(o => { o.inactive = true; o.defId = null; });
  sc.away.forEach(a => { const o = a.role === 'keeper' ? S.away[0] : S.away[k++]; o.inactive = false; o.defId = a.id; o.ax = a.at[0]; o.ay = a.at[1]; ps.push(moveTo(o, a.at[0], a.at[1], 2.2)); });
  if (!sc.away.some(a => a.role === 'keeper')) { const o = S.away[0]; ps.push(moveTo(o, 30, 4, 2)); }
  const far = attack ? [[6, 70], [54, 70], [6, 84], [54, 84]] : [[6, 20], [54, 20], [6, 34], [54, 34]];
  let fi = 0; S.away.forEach((o, i) => { if (o.inactive && i > 0) { const p = far[fi++ % far.length]; o.ax = p[0]; o.ay = p[1]; ps.push(moveTo(o, p[0], p[1], 2)); } });
  S.ball.owner = null; S.ball.flying = false;
  const holderPos = sc.home[sc.ball] || (sc.away.find(a => a.id === sc.ball) || {}).at;
  if (holderPos) ps.push(tw(S.ball, holderPos[0] + 1.5, holderPos[1] + 1.4, 900));
  await Promise.all(ps);
  for (const a of S.actors) { a.sx = a.x; a.sy = a.y; }
  commonSetup(sc);
}
function comment(min, text) { const c = $('commentary'); const d = el('div', null, `<span class="min">${min}'</span>${text}`); c.prepend(d); }
function setScore() { $('sbHome').textContent = S.score[0]; $('sbAway').textContent = S.score[1]; $('sbClock').textContent = Math.floor(S.clock) + "'"; }
async function ambientUntil(minute, team, f, ms = 3200) {
  S.ambTeam = team; S.ambient = true; S.zone = null;
  for (const a of S.actors) { a.emote = null; if (!a.inactive) { a.ax = a.x; a.ay = a.y; } }
  if (!S.ball.owner) { const t = S.actors.find(a => a.team === team && a.role !== 'keeper'); S.ball.owner = t; }
  const start = S.clock, t0 = performance.now();
  while (performance.now() - t0 < ms) { await sleep(100); chk(f); S.clock = start + (minute - start) * Math.min(1, (performance.now() - t0) / ms); setScore(); }
  S.ambient = false; await sleep(450); chk(f);
}
function pickMoments(tactic) {
  const nA = { attack: 5, balanced: 4, defend: 3 }[tactic], nD = 8 - nA;
  const A = shuffle(D.attacks).slice(0, nA), Dd = shuffle(D.defends); while (Dd.length < nD) Dd.push(pick(D.defends));
  const Ds = Dd.slice(0, nD);
  const out = []; while (A.length || Ds.length) { if (A.length) out.push(A.shift()); if (Ds.length) out.push(Ds.shift()); }
  return out.map(sc => rnd() < 0.5 ? mirror(sc) : JSON.parse(JSON.stringify(sc)));
}
async function startMatch(mi) {
  const f = newFlow(); hideOverlays(); initAudio();
  const O = D.OPPONENTS[mi]; S.opp = O; S.mode = 'match'; S.matchIdx = mi; S.ambient = false; S.zone = null; S.sc = null;
  setupMatchTeams(O); S.ball.owner = null; S.ball.x = 31.5; S.ball.y = 51.4;
  S.score = [0, 0]; S.clock = 0; S.tips = O.tips; S.mvp = {};
  $('commentary').innerHTML = ''; $('sbAwayName').textContent = O.short; setScore(); $('scoreboard').classList.remove('hidden');
  $('taskTitle').textContent = `⚽ Hawks vs ${O.name}`; panelMode('task'); dots(0, 8);
  if (crowdGain) crowdGain.gain.value = 0.04;
  try {
    say([O.vs, 'm_tactic']);
    const tactic = await modal(`<h2>⚽ Match day: Hawks vs ${O.name}</h2>
      <p>Choose a <b>tactic</b>. It changes how many attacking and defending <b>big moments</b> you get.</p>
      <div class="tactics">
        <button class="tactic" data-v="attack"><span class="ic">⚔️</span>Attack<small>5 attacking moments, 3 defending</small></button>
        <button class="tactic" data-v="balanced"><span class="ic">⚖️</span>Balanced<small>4 attacking, 4 defending</small></button>
        <button class="tactic" data-v="defend"><span class="ic">🛡️</span>Defend<small>3 attacking, 5 defending</small></button>
      </div>
      <p style="font-size:16px;color:#4a5872">You have <b>${O.tips} tips</b> 💡 this match. In a match there are no second tries, so think carefully!</p>`, [], {
      onOpen: (card, done) => card.querySelectorAll('.tactic').forEach(b => b.onclick = () => { sfx('click'); done(b.dataset.v); }),
    });
    chk(f);
    say('m_' + tactic); await sleep(2200); chk(f);
    const moments = pickMoments(tactic);
    whistle(true); say('m_kickoff'); comment(0, `Kick off! The Hawks play a <b>${tactic}</b> game.`);
    S.ball.owner = S.home.zara;
    const minutes = [6, 12, 16, 19, 26, 31, 35, 39];
    for (let i = 0; i < moments.length; i++) {
      if (i === 4) { await halfTime(f); chk(f); }
      const sc = moments[i], attack = sc.id.startsWith('ma');
      await ambientUntil(minutes[i], attack ? 'home' : 'away', f, i === 0 ? 4200 : 3000);
      dots(i, 8);
      await bigMoment(sc, attack, f); chk(f);
    }
    dots(8, 8);
    await fullTime(f);
  } catch (e) { if (e !== ABORT) throw e; }
}
async function bigMoment(sc, attack, f) {
  whistle(false); banner(attack ? '⚡ BIG CHANCE!' : '🚨 DANGER!', 1300);
  comment(Math.floor(S.clock), attack ? 'The Hawks are on the attack!' : `${S.opp.name} are attacking!`);
  await placeForMoment(sc, attack); chk(f);
  panelMode('build'); setupBuilder(sc); updateHelp(); $('feedback').classList.add('hidden');
  say(sc.prompt);
  const rows = await waitShout(); chk(f);
  await shoutOut(rows); chk(f);
  comment(Math.floor(S.clock), `📣 Coach: "${sentenceText(rows)}"`);
  const res = await runPlan(rows, sc); chk(f);
  const lastWho = rows[rows.length - 1].who;
  if (res.ok) {
    G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak);
    rows.forEach(r => giveXP(r.who, 1));
    if (attack) {
      S.score[0]++; setScore(); giveXP(lastWho, 1); S.mvp[lastWho] = (S.mvp[lastWho] || 0) + 3;
      sfx('goal'); S.cheer = performance.now() + 3000; const [x, y] = fieldCenter(); confetti(160, x, y);
      banner('GOAL! ⚽', 1700); const line = pickFresh(['m_goal_us', 'm_goal_us2']);
      feedback('good', '⚽ ' + L[line]); comment(Math.floor(S.clock), `<b>GOAL!</b> ${P[lastWho].name} scores! Hawks ${S.score[0]}–${S.score[1]}`);
      addCoins(20); await sayCap([line], 6000);
    } else {
      S.mvp[lastWho] = (S.mvp[lastWho] || 0) + 2;
      const line = res.ev === 'saved' ? 'm_kai_save' : 'm_stopped';
      sfx('good'); S.cheer = performance.now() + 1500; feedback('good', '🛡️ ' + L[line]);
      comment(Math.floor(S.clock), res.ev === 'saved' ? 'Brilliant save by Kai!' : `${P[lastWho].name} wins the ball back!`);
      addCoins(12); await sayCap([line], 5000);
    }
  } else {
    G.streak = 0; sfx('bad');
    feedback('bad', '❌ ' + (res.reason === 'lucky_save' ? L.m_lucky_save : L[res.reason]));
    if (attack) {
      comment(Math.floor(S.clock), res.reason === 'lucky_save' ? `Great save by the ${S.opp.short.toLowerCase()} keeper!` : 'The chance is gone.');
      await sayCap(res.reason === 'lucky_save' ? ['m_lucky_save'] : [res.reason, 'm_miss'], 9000);
    } else {
      await sayCap([res.reason], 6000); chk(f);
      if (await oppScores()) {
        S.score[1]++; setScore(); banner(`${S.opp.short} SCORE`, 1500);
        comment(Math.floor(S.clock), `Goal for ${S.opp.name}. ${S.score[0]}–${S.score[1]}`);
        await sayCap(['m_goal_them'], 6000);
      }
    }
  }
  refreshBar(); chk(f);
  await waitNext(); chk(f);
  $('nextBox').classList.add('hidden'); panelMode('task'); $('builderBox').classList.add('hidden');
}
async function halfTime(f) {
  whistle(true); await sleep(400); whistle(true);
  S.clock = 20; setScore(); comment(20, '<b>Half time.</b> Hawks ' + S.score[0] + '–' + S.score[1]);
  say('m_halftime'); await sleep(1500); chk(f);
  const Q = pick(D.QUIZ);
  say(Q.q);
  const right = await modal(`<h2>🗣️ Half-time team talk</h2><p><b>Hawks ${S.score[0]} – ${S.score[1]} ${S.opp.name}</b></p>
    <p>${Q.text}</p><div class="opts">${Q.options.map((o, i) => `<button class="opt" data-i="${i}">${o}</button>`).join('')}</div>`, [], {
    keep: true,
    onOpen: (card, done) => card.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      const i = +b.dataset.i, ok = i === Q.answer;
      card.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (+x.dataset.i === Q.answer) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      sfx(ok ? 'good' : 'bad'); say(ok ? 'ht_right' : 'ht_wrong');
      setTimeout(() => done(ok), 2600);
    }),
  });
  chk(f);
  if (right) { S.tips++; addCoins(20); toast('💡 +1 tip for the second half!'); }
  updateHelp();
  for (const id of D.ORDER) { const a = S.home[id]; a.inactive = false; moveTo(a, KICKOFF_H[id][0], KICKOFF_H[id][1], 2); }
  S.away.forEach((o, i) => { o.inactive = false; moveTo(o, KICKOFF_A[i][0], KICKOFF_A[i][1], 2); });
  await sleep(1300); chk(f);
  S.ball.owner = S.away[4]; whistle(true); say('m_second_half'); comment(20, 'Second half! Come on, Hawks!');
}
async function fullTime(f) {
  whistle(true); await sleep(300); whistle(true); await sleep(300); whistle(true);
  S.clock = 40; setScore();
  const [h, a] = S.score, res = h > a ? 'win' : h === a ? 'draw' : 'lose';
  const coins = { win: 100, draw: 50, lose: 25 }[res] + h * 10;
  const mi = S.matchIdx, first = !G.results[mi];
  if (!G.results[mi] || (h - a) > (G.results[mi].h - G.results[mi].a)) G.results[mi] = { h, a };
  addCoins(coins); save();
  const mvpId = Object.keys(S.mvp).sort((x, y) => S.mvp[y] - S.mvp[x])[0] || 'zara';
  giveXP(mvpId, 2);
  comment(40, `<b>Full time:</b> Hawks ${h}–${a} ${S.opp.name}`);
  const champs = D.OPPONENTS.every((o, i) => G.results[i] && G.results[i].h > G.results[i].a);
  if (res === 'win') { sfx('goal'); confetti(220, innerWidth / 2, innerHeight / 3); S.cheer = performance.now() + 4000; } else sfx(res === 'draw' ? 'good' : 'groan');
  say(champs && mi === 3 && res === 'win' ? ['ft_win', 'season_win'] : ['ft_' + res]);
  const nextO = D.OPPONENTS[mi + 1];
  const btns = [{ label: '🗺️ Season map', v: 'hub' }];
  if (res !== 'win') btns.unshift({ label: '↺ Play again', v: 'again', cls: 'big ghost' });
  const v = await modal(`<h2>${res === 'win' ? '🏆 You won!' : res === 'draw' ? '🤝 A draw!' : '💪 Unlucky!'}</h2>
    <p style="text-align:center;font-size:30px;font-weight:bold">Hawks ${h} – ${a} ${S.opp.name}</p>
    <div class="rewards"><span>🪙 +${coins} coins</span><span>🌟 Player of the match: ${P[mvpId].name}</span></div>
    <p>${res === 'win' ? 'Brilliant managing! Clear instructions win matches.' : 'Tip: replay training drills to practise, then try again. Players also get better as they level up!'}</p>
    ${nextO && G.results[mi] ? `<p>🔓 Next up: <b>${nextO.name}</b>. Spend your coins in the <b>Club Shop</b> first!</p>` : ''}
    ${champs && mi === 3 ? '<p style="font-size:24px;text-align:center">🏆 <b>CHAMPIONS!</b> 🏆</p>' : ''}`, btns);
  chk(f);
  if (crowdGain) crowdGain.gain.value = 0.015;
  if (v === 'again') startMatch(mi); else showHub();
}

// ------------------------------------------------------------------ squad and shop
function showSquad() {
  if (!G.seen.squad) { G.seen.squad = 1; save(); say('squad_intro'); }
  const cards = D.ORDER.map(id => { const p = P[id], xp = G.xp[id], l = lvl(xp);
    return `<div class="pcard"><span class="num" style="background:${id === 'kai' ? '#2ecc71' : kit().color}">${p.num}</span>
      <div class="nm">${p.name}</div><div class="ps">${p.pos}</div><div class="lv">Level ${l} · ${p.skill}</div>
      <div class="xpbar"><i style="width:${Math.round(lvlProgress(xp) * 100)}%"></i></div></div>`; }).join('');
  modal(`<h2>👕 Your squad</h2><p>Players earn ⭐ XP when your instructions help them. Higher levels help in matches (for example, better shooters beat the keeper more often).</p><div class="squad">${cards}</div>`, [{ label: 'Back', v: 1 }]);
}
function showShop() {
  if (!G.seen.shop) { G.seen.shop = 1; save(); say('shop_intro'); }
  const render = (card, done) => {
    const kits = Object.entries(D.KITS).map(([k, it]) => {
      const own = G.owned[k], on = G.kit === k;
      return `<div class="sitem ${own ? 'owned' : ''} ${on ? 'on' : ''}"><div class="sw" style="background:${it.color}"></div><div class="nm">${it.name}</div>
        <button class="btn ${own ? 'ghost' : 'go'}" data-k="${k}" data-kind="kit">${on ? '✔ Wearing' : own ? 'Wear' : '🪙 ' + it.price}</button></div>`; }).join('');
    const ex = Object.entries(D.EXTRAS).map(([k, it]) => {
      const own = G.owned[k];
      return `<div class="sitem ${own ? 'owned on' : ''}"><div class="sw" style="background:#fff">${it.icon}</div><div class="nm">${it.name}</div><div class="ds">${it.desc}</div>
        <button class="btn ${own ? 'ghost' : 'go'}" data-k="${k}" data-kind="extra" ${own ? 'disabled' : ''}>${own ? '✔ Owned' : '🪙 ' + it.price}</button></div>`; }).join('');
    card.innerHTML = `<h2>🛒 Club Shop <span style="margin-left:auto;font-size:20px">🪙 ${G.coins}</span></h2>
      <p>Earn coins in training and matches. New things show up on the pitch!</p>
      <div class="pathLbl">Team kits</div><div class="shop">${kits}</div><div class="pathLbl">Stadium</div><div class="shop">${ex}</div>
      <div class="mBtns"><button class="btn big go" id="shopClose">Back</button></div>`;
    card.querySelector('#shopClose').onclick = () => { sfx('click'); done(1); };
    card.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      const k = b.dataset.k, it = b.dataset.kind === 'kit' ? D.KITS[k] : D.EXTRAS[k];
      if (G.owned[k]) { if (b.dataset.kind === 'kit') { G.kit = k; sfx('click'); save(); render(card, done); } return; }
      if (G.coins < it.price) { sfx('bad'); toast(`You need ${it.price - G.coins} more coins. Keep coaching!`); return; }
      G.coins -= it.price; G.owned[k] = true; if (b.dataset.kind === 'kit') G.kit = k; save(); refreshBar(); sfx('level');
      confetti(80, innerWidth / 2, innerHeight / 2); toast(`🎉 You got: ${it.name}!`); render(card, done);
    });
  };
  modal('', [], { onOpen: render });
}

// ------------------------------------------------------------------ wiring
$('startBtn').onclick = () => { sfx('click'); begin(); };
$('resetBtn').onclick = () => { if (confirm('Start a brand new season? This clears your stars, coins and results.')) { const m = G.muted; G = fresh(); G.muted = m; save(); refreshBar(); showTitle(); } };
$('homeBtn').onclick = () => { initAudio(); if (!$('titleScreen').classList.contains('hidden')) return; showHub(); };
$('muteBtn').onclick = () => { G.muted = !G.muted; save(); refreshBar(); if (master) master.gain.value = G.muted ? 0 : 0.5; if (G.muted) stopSay(); };
$('replayBtn').onclick = () => { if (lastSay) say(lastSay); };
$('shoutBtn').onclick = onShout;
$('helpBtn').onclick = () => showHint(false);
$('clearBtn').onclick = () => { if (S.busy || !S.waiting) return; S.rows = S.rows.map(() => ({})); S.active = 0; sfx('click'); renderBuilder(); renderTrays(); };
$('nextBtn').onclick = () => { sfx('click'); hidePointer(); $('nextBox').classList.add('hidden'); if (S.nextRes) { const n = S.nextRes; S.nextRes = null; n(true); } };
$('squadBtn').onclick = () => { sfx('click'); showSquad(); };
$('shopBtn').onclick = () => { sfx('click'); showShop(); };
cv.addEventListener('pointerdown', e => { // tap a player on the pitch to choose WHO (or WHERE: to that player)
  if (!S.waiting || S.busy) return;
  const r = cv.getBoundingClientRect(), x = (e.clientX - r.left - OX) / SC, y = (e.clientY - r.top - OY) / SC;
  let best = null, bd = 5.5;
  for (const a of homeList()) { const d = Math.hypot(a.x - x, a.y - 1 - y); if (d < bd) { bd = d; best = a; } }
  if (!best) return;
  const row = fullRow(S.rows[S.active]);
  if (!row.who && S.slots.includes('who') && !S.fixed.who && S.cards.who && S.cards.who.includes(best.id)) put('who', best.id);
  else if (S.slots.includes('where') && !S.fixed.where && S.cards.where && S.cards.where.includes('to_' + best.id) && row.who !== best.id) put('where', 'to_' + best.id);
});
addEventListener('keydown', e => { if (e.key === 'Enter' && S.waiting) onShout(); });

resize(); refreshBar(); showTitle(); requestAnimationFrame(frame);
})();
