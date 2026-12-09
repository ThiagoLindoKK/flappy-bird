import { migrateOutfits } from '../scripts/migrate-outfits.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { createHandler } from '../api/game.js';
import { create, step, VERSION } from '../public/multi-engine.js';
import { verify, sign } from '../server/security.js';
import { top, limit } from '../server/db.js';
process.env.GAME_SECRET='test-secret-only-12345678901234567890';
function record(seed){const s=create(seed),flaps=[];while(s.alive){const p=s.pipes.find(p=>p.x+78>=s.bird.x-16),target=p?(p.top+p.bottom)/2:310;const jump=s.tick===0||s.score<2&&(s.bird.y>target+10&&s.bird.vy>-160);if(jump)flaps.push(s.tick);step(s,jump);}return {s,flaps};}
test('PostgreSQL: ranking, rate limit, complete API flow and replay integrity',async()=>{
 const db=new PGlite();await db.exec(await readFile(new URL('../schema.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../migration-multiplayer.sql',import.meta.url),'utf8'));
 const sql=async(strings,...values)=>(await db.query(strings.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;await migrateOutfits(sql);
 const handler=createHandler({getDatabase:()=>sql});
 let cookie='';
 async function call(action,body){let code=200,output,headers={};const req={method:body?'POST':'GET',url:'/api/game?action='+action,headers:{host:'localhost',origin:'http://localhost',cookie,'content-type':'application/json'},body,socket:{remoteAddress:'127.0.0.1'}};const res={setHeader:(k,v)=>headers[k]=v,status:n=>{code=n;return res;},json:v=>output=v};await handler(req,res);if(headers['Set-Cookie'])cookie=headers['Set-Cookie'].split(';')[0];return {code,data:output};}
 assert.deepEqual((await call('top')).data.entries,[]);
 const start=await call('start',{name:'João Noel'});assert.equal(start.code,200);assert.ok(cookie.includes('natal_player='));
 const session=verify(start.data.token);
 let fixture;for(let seed=1;seed<100;seed++){const r=record(seed);if(r.s.score>0){fixture=r;break;}}
 session.seed=fixture.s.seed;session.issued-=600000; // Test-only clock and route fixture; sign with test key.
 const token=sign(session),payload={token,ticks:fixture.s.tick,flaps:fixture.flaps};
 const saved=await call('submit',payload);assert.equal(saved.code,200);assert.equal(saved.data.score,fixture.s.score);
 const duplicate=await call('submit',payload);assert.equal(duplicate.code,200);assert.equal(Number((await db.query('SELECT count(*) FROM natal_runs')).rows[0].count),1);
 const race=await call('start',{name:'João Noel',ghostId:saved.data.entries[0].id});assert.equal(race.code,200);assert.equal(race.data.seed,fixture.s.seed);assert.deepEqual(race.data.ghost.flaps,fixture.flaps);
 assert.equal((await call('submit',{...payload,token:token+'x'})).code,400);
 assert.equal((await call('submit',{...payload,ticks:fixture.s.tick+1})).code,400);
 const otherCookie=cookie;cookie='';assert.equal((await call('submit',payload)).code,400);cookie=otherCookie;
 // Several people may share one browser. Each nickname keeps its own replay.
 for(const [name,score] of [['Lua',5],['Estrela',5],['Noel',1],['Neve',0],['lua',3]]){
   await sql`INSERT INTO natal_runs(id,player_id,name,score,seed,ticks,flaps,version)
     VALUES(${randomUUID()},${session.playerId},${name},${score},1,200,'[0]'::jsonb,${VERSION})`;
 }
 const shared=await top(sql);
 assert.equal(shared.length,5);
 for(const [name,points] of [['Lua',5],['Estrela',5],['Noel',1],['Neve',0]])assert(shared.some(row=>row.name===name&&row.score===points));
 for(let i=0;i<7;i++){let id=randomUUID(),player=randomUUID();await sql`INSERT INTO natal_runs(id,player_id,name,score,seed,ticks,flaps,version,created_at) VALUES(${id},${player},${'Player '+i},${100+i},1,200,'[0]'::jsonb,${VERSION},${new Date(1700000000000+i*1000).toISOString()})`;if(i===6)await sql`INSERT INTO natal_runs(id,player_id,name,score,seed,ticks,flaps,version,created_at) VALUES(${randomUUID()},${player},'Player 6',105,1,200,'[0]'::jsonb,${VERSION},now())`;}
 const ranking=await top(sql);assert.equal(ranking.length,5);assert.deepEqual(ranking.map(r=>r.score),[106,105,104,103,102]);assert.equal(ranking[0].name,'Player 6');
 await sql`INSERT INTO natal_runs(id,player_id,name,score,seed,ticks,flaps,version,created_at) VALUES(${randomUUID()},${randomUUID()},'Later tie',106,1,200,'[0]'::jsonb,${VERSION},now())`;
 assert.equal((await top(sql))[0].name,'Player 6');
 await limit(sql,'test',1);await assert.rejects(()=>limit(sql,'test',1),{status:429});
 await db.close();
});
