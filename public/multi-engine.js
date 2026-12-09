// Fonte única da física: navegador, fantasma e validação no servidor.
export const LEGACY_VERSION = 'natal-mp-1';
export const VERSION = 'natal-mp-2';
export const HZ = 120, DT = 1 / HZ, MAX_TICKS = HZ * 600;
export const W = 480, H = 720, FLOOR = 662;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function random(s) {
  let n = s.rng; n ^= n << 13; n ^= n >>> 17; n ^= n << 5;
  s.rng = n >>> 0; return s.rng / 4294967296;
}
export function create(seed, ability = null, version = VERSION) {
  if (!Number.isInteger(seed) || seed <= 0 || seed > 0xffffffff) throw Error('Seed inválida.');
  if (![null,'life','wings','dash'].includes(ability)) throw Error('Habilidade inválida.');
  const s = { version, ability, lifeUsed:false, shield:0, dash:0, cooldown:0, seed, rng: seed, tick: 0, score: 0, alive: true, reason: '', spawn: .4,
    previousCenter: 330, nextHigh: false, pipes: [], bird: { x: 136, y: 310, vy: 0, r: 16, angle: 0 } };
  s.nextHigh = random(s) < .5; return s;
}
function center(s) {
  const p = s.previousCenter;
  const lo = s.nextHigh ? Math.max(185, p - 210) : Math.max(385, p + 115);
  const hi = s.nextHigh ? Math.min(285, p - 115) : Math.min(495, p + 210);
  s.previousCenter = lo + random(s) * (hi - lo); s.nextHigh = !s.nextHigh;
  return s.previousCenter;
}
function collision(b, x, y, w, h) {
  return (b.x - clamp(b.x, x, x+w)) ** 2 + (b.y - clamp(b.y, y, y+h)) ** 2 < b.r ** 2;
}
export function step(s, flap = false, dash = false) {
  if (!s.alive) return;
  const b = s.bird;
  s.shield = Math.max(0,s.shield-1);s.cooldown=Math.max(0,s.cooldown-1);s.dash=Math.max(0,s.dash-1);
  if(dash && s.ability==='dash' && s.cooldown===0){s.dash=72;s.cooldown=960;}
  b.x=136+(s.dash?Math.sin((72-s.dash)/72*Math.PI)*120:0);
  if (flap) b.vy = -425;
  const float=s.ability==='wings' && b.vy>0;
  b.vy = Math.min(b.vy + (float?600:1330) * DT, float?300:650); b.y += b.vy * DT;
  b.angle += (clamp(b.vy / 650, -.5, 1.15) - b.angle) * DT * 10;
  const speed = s.version === VERSION ? 180 : 215 + Math.min(s.score * 2.5, 65);
  s.spawn -= DT;
  if (s.spawn <= 0) {
    const gap = 176 - Math.min(s.score * .65, 22), c = center(s);
    s.pipes.push({ x: W+40, top: c-gap/2, bottom: c+gap/2, scored: false });
    s.spawn = 320 / speed;
  }
  for (const p of s.pipes) {
    p.x -= speed * DT;
    if (!s.shield && !s.dash && (collision(b, p.x-6, 0, 78, p.top) || collision(b, p.x-6, p.bottom, 78, FLOOR-p.bottom))) {
      s.alive = false; s.reason = 'collision';
    }
    if (!p.scored && p.x+72 < 136-b.r) { p.scored = true; s.score++; }
  }
  s.pipes = s.pipes.filter(p => p.x > -90);
  if (b.y-b.r <= 0 || b.y+b.r >= FLOOR) { s.alive = false; s.reason = 'collision'; }
  if(!s.alive && s.ability==='life' && !s.lifeUsed){
    s.lifeUsed=true;s.alive=true;s.reason='';s.shield=144;
    const next=s.pipes.find(p=>p.x+78>136);
    b.y=next?(next.top+next.bottom)/2:310;b.vy=-180;
  }
  s.tick++;
  if (s.tick >= MAX_TICKS) { s.alive = false; s.reason = 'limit'; }
}
export function validateReplay(seed, flaps, ticks, ability=null, actions=[], version=VERSION) {
  if (!Number.isInteger(ticks) || ticks < 1 || ticks > MAX_TICKS || !Array.isArray(flaps) || flaps.length > 12000 || flaps[0] !== 0)
    throw Error('Gravação inválida.');
  let prev = -1;
  for (const t of flaps) {
    if (!Number.isInteger(t) || t <= prev || t >= ticks) throw Error('Pulos inválidos.');
    prev = t;
  }
  if(!Array.isArray(actions)||actions.length>1200)throw Error('Ações inválidas.');
  let last=-1;for(const tick of actions){if(!Number.isInteger(tick)||tick<=last||tick>=ticks)throw Error('Ações inválidas.');last=tick;}
  const s = create(seed,ability,version); let i = 0, a=0;
  while (s.alive && s.tick < ticks) {
    const jump = flaps[i] === s.tick;
    if (jump) i++;
    const dash=actions[a]===s.tick;if(dash)a++;step(s, jump, dash);
  }
  if (s.alive || s.tick !== ticks || i !== flaps.length) throw Error('A gravação não termina no fim da partida.');
  return s;
}
