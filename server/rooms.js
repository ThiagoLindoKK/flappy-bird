import { randomUUID, randomBytes } from 'node:crypto';
import { create, step, HZ, MAX_TICKS, LEGACY_VERSION, VERSION } from '../public/multi-engine.js';
import { CATALOG, WIN_COINS } from '../public/catalog.js';
export const fault=(text,status=400)=>Object.assign(Error(text),{status});
const seed=()=>randomBytes(4).readUInt32BE(0)||1;
export async function profile(sql,id){await sql`INSERT INTO natal_profiles(player_id) VALUES(${id}) ON CONFLICT DO NOTHING`;return (await sql`SELECT coins,owned,ability,antlers,wins,outfit FROM natal_profiles WHERE player_id=${id}`)[0];}
export async function buy(sql,id,itemId){const item=CATALOG.find(i=>i.id===itemId);if(!item)throw fault('Item não disponível.');await profile(sql,id);
 const rows=await sql`UPDATE natal_profiles SET coins=coins-${item.price},owned=owned||${JSON.stringify([itemId])}::jsonb WHERE player_id=${id} AND coins>=${item.price} AND NOT owned @> ${JSON.stringify([itemId])}::jsonb RETURNING coins`;
 if(!rows.length)throw fault('Você já possui este item ou ainda não tem moedas suficientes.');return profile(sql,id);}
export async function equip(sql,id,ability,antlers,outfit){
 if(outfit!==undefined && (typeof outfit?.hat!=='boolean'||typeof outfit?.sled!=='boolean'))throw fault('Roupa inválida.');
 const skin=outfit?.skin;
 if(skin!=null && !['reindeer','yeti'].includes(skin))throw fault('Skin inválida.');
 const selection=outfit===undefined?null:JSON.stringify({hat:outfit.hat,sled:outfit.sled,...(skin?{skin}:{})});if(![null,'life','wings','dash'].includes(ability)||typeof antlers!=='boolean')throw fault('Personalização inválida.');await profile(sql,id);
 const rows=await sql`UPDATE natal_profiles SET ability=${ability},antlers=${antlers},outfit=COALESCE(${selection}::jsonb,outfit) WHERE player_id=${id} AND (${ability}::text IS NULL OR owned @> ${JSON.stringify([ability])}::jsonb) AND (NOT ${antlers} OR owned @> '["antlers"]'::jsonb) AND (NOT ${!!outfit?.sled} OR owned @> '["sled"]'::jsonb) AND (${skin??null}::text IS NULL OR owned @> ${JSON.stringify([skin])}::jsonb) RETURNING player_id`;
 if(!rows.length)throw fault('Compre o item antes de equipar.');return profile(sql,id);}
export function newRoom(id,name,p,now){return {id:randomUUID(),owner:id,phase:'waiting',seed:seed(),startAt:null,winner:null,createdAt:now,players:[member(id,name,p,now)]};}
function member(id,name,p,now){return {id,name,ready:false,seen:now,ability:p.ability,antlers:p.antlers,outfit:p.outfit||{},sim:null,flaps:[],actions:[],runId:randomUUID(),disconnected:false};}
export function sweep(r,now){
 if(r.phase==='waiting') {r.players=r.players.filter(p=>now-p.seen<30000);if(!r.players.some(p=>p.id===r.owner))r.owner=r.players[0]?.id||null;return;}
 if(r.phase!=='racing')return;
 const elapsed=Math.max(0,Math.floor((now-r.startAt)*HZ/1000));
 for(const p of r.players){if(p.sim.alive && elapsed>0 && (now-p.seen>8000||elapsed-p.sim.tick>HZ*8)) {p.sim.alive=false;p.sim.reason='disconnect';p.disconnected=true;}}
 if(r.players.every(p=>!p.sim.alive)) {
   r.phase='finished';
   const sorted=r.players.slice().sort((a,b)=>b.sim.tick-a.sim.tick);
   // Empate no mesmo passo não concede moedas. Desconexões nunca vencem.
   r.winner=sorted[0]&&!sorted[0].disconnected&&(!sorted[1]||sorted[0].sim.tick>sorted[1].sim.tick)?sorted[0].id:null;
 }
}
export function apply(r,id,action,body,p,now){
 sweep(r,now);let me=r.players.find(p=>p.id===id);
 if(action==='join') {
  if(r.phase!=='waiting')throw fault('A corrida já começou.');
  if(!me){if(r.players.length>=10)throw fault('Sala cheia: máximo de 10 jogadores.');me=member(id,body.name,p,now);r.players.push(me);}return;
 }
 if(!me)throw fault('Você não está nesta sala.',403);
 if(action==='leave'){
  if(r.phase==='waiting'){r.players=r.players.filter(p=>p.id!==id);if(r.owner===id)r.owner=r.players[0]?.id||null;}
  else if(r.phase==='racing'&&me.sim.alive){me.sim.alive=false;me.sim.reason='disconnect';me.disconnected=true;sweep(r,now);}return;
 }
 me.seen=now;
 if(action==='ready') {if(r.phase!=='waiting')throw fault('A corrida já começou.');me.ready=!!body.ready;me.ability=p.ability;me.antlers=p.antlers;me.outfit=p.outfit||{};return;}
 if(action==='start') {
  if(r.owner!==id)throw fault('Somente o dono pode iniciar.',403);
  if(r.phase!=='waiting'||r.players.length<2||!r.players.every(p=>p.ready))throw fault('São necessários pelo menos 2 jogadores e todos devem estar prontos.');
  r.phase='racing';r.startAt=now+4000;for(const player of r.players)player.sim=create(r.seed,player.ability);return;
 }
 if(action==='sync'&&r.phase==='racing'&&body.ticks!==undefined&&me.sim.alive){
  const tick=body.ticks,elapsed=Math.max(0,Math.floor((now-r.startAt)*HZ/1000));
  if(!Number.isInteger(tick)||tick<0||tick>MAX_TICKS||tick>elapsed+HZ/2||tick-me.sim.tick>HZ*9)throw fault('Relógio da corrida fora de sincronia.');
  if(tick>me.sim.tick){
   function inputs(values){if(!Array.isArray(values)||values.length>1500)throw fault('Comandos inválidos.');let prev=-1;for(const t of values){if(!Number.isInteger(t)||t<0||t<=prev||t>=tick)throw fault('Comandos inválidos.');prev=t;}return values.filter(t=>t>=me.sim.tick);}
   const jumps=inputs(body.flaps||[]),dashes=inputs(body.actions||[]);
   if(me.sim.tick===0&&jumps[0]!==0)throw fault('Primeiro pulo ausente.');
   let j=0,d=0;
   const trail=me.trail??=[];
   if(!trail.length)trail.push(sampleBird(me.sim));
   while(me.sim.alive&&me.sim.tick<tick){const jump=jumps[j]===me.sim.tick,dash=dashes[d]===me.sim.tick;if(jump){me.flaps.push(me.sim.tick);j++;}if(dash){me.actions.push(me.sim.tick);d++;}step(me.sim,jump,dash);
    if(me.sim.tick%4===0||!me.sim.alive)trail.push(sampleBird(me.sim));
   }
   me.trail=trail.slice(-120);
   if(me.flaps.length>12000||me.actions.length>1200)throw fault('Limite de comandos excedido.');
  }
 }
 sweep(r,now);
}
function sampleBird(sim){const {x,y,angle}=sim.bird;return [sim.tick,x,y,angle,sim.dash];}
export function publicRoom(r,id,code,now){return {code,id:r.id,owner:r.owner,phase:r.phase,startAt:r.startAt,seed:r.seed,winner:r.winner,serverNow:now,you:id,players:r.players.map(p=>({id:p.id,name:p.name,ready:p.ready,ability:p.ability,antlers:p.antlers,outfit:p.outfit||{},disconnected:p.disconnected,sim:p.id===id?p.sim:p.sim?{trail:p.trail||[sampleBird(p.sim)],bird:p.sim.bird,alive:p.sim.alive,tick:p.sim.tick,score:p.sim.score,dash:p.sim.dash,lifeUsed:p.sim.lifeUsed}:null}))};}
export async function settle(sql,r){if(r.phase!=='finished')return;
 // Both the ledger insertion and wallet credit are one atomic SQL statement.
 if(r.winner)await sql`WITH reward AS (INSERT INTO natal_rewards(match_id,player_id) VALUES(${r.id},${r.winner}) ON CONFLICT DO NOTHING RETURNING player_id) UPDATE natal_profiles SET coins=coins+${WIN_COINS},wins=wins+1 WHERE player_id IN (SELECT player_id FROM reward)`;
 for(const p of r.players){
  // A disconnected run is an interrupted attempt, not a replayable record.
  if(p.disconnected)continue;
  await sql`INSERT INTO natal_runs(id,player_id,name,score,seed,ticks,flaps,version,ability,actions,antlers,outfit) VALUES(${p.runId},${p.id},${p.name},${p.sim.score},${r.seed},${p.sim.tick},${JSON.stringify(p.flaps)}::jsonb,${p.sim.version||LEGACY_VERSION},${p.ability},${JSON.stringify(p.actions)}::jsonb,${p.antlers},${JSON.stringify(p.outfit||{})}::jsonb) ON CONFLICT(id) DO NOTHING`;
 }
}
export async function roomAction(sql,code,id,action,body,p,now=Date.now()){
 if(!/^[A-Z0-9]{6}$/.test(code))throw fault('Use o código de 6 caracteres da sala.');
 for(let retry=0;retry<12;retry++){
  const rows=await sql`SELECT revision,data FROM natal_rooms WHERE code=${code} AND expires_at>now()`;
  if(!rows.length)throw fault('Sala não encontrada ou expirada.',404);
  const row=rows[0],r=typeof row.data==='string'?JSON.parse(row.data):structuredClone(row.data);
  apply(r,id,action,body,p,now);
  const changed=await sql`UPDATE natal_rooms SET data=${JSON.stringify(r)}::jsonb,revision=revision+1 WHERE code=${code} AND revision=${row.revision} RETURNING code`;
  if(changed.length){await settle(sql,r);return publicRoom(r,id,code,now);}
 }
 throw fault('Sala ocupada. Tente novamente em instantes.',409);
}
export async function createRoom(sql,id,name,p,now=Date.now()){
 // A brief per-player creation limit lives in the API; collisions are retried.
 for(let i=0;i<5;i++){const code=randomBytes(3).toString('hex').toUpperCase(),r=newRoom(id,name,p,now);
 const rows=await sql`INSERT INTO natal_rooms(code,data) VALUES(${code},${JSON.stringify(r)}::jsonb) ON CONFLICT DO NOTHING RETURNING code`;
 if(rows.length)return publicRoom(r,id,code,now);}
 throw fault('Não foi possível criar a sala. Tente novamente.',503);
}
