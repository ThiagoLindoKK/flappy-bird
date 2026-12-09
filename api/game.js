import { randomUUID, randomBytes } from 'node:crypto';
import { database, limit, top } from '../server/db.js';
import { sign, verify, player, normalizeName, ipKey, uuid, secret } from '../server/security.js';
import { VERSION, HZ, validateReplay } from '../public/engine.js';
import * as multi from '../public/multi-engine.js';
const fail = (message,status=400) => Object.assign(Error(message),{status});
export function createHandler({ getDatabase = database } = {}) {
return async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  try {
    if (!['GET','POST'].includes(req.method)) {res.setHeader('Allow','GET, POST');throw fail('Método não permitido.',405);}
    const url=new URL(req.url,'https://game.local'),action=url.searchParams.get('action') || 'top';
    if(req.method==='POST') {
      const origin=req.headers.origin;
      if(origin && new URL(origin).host !== req.headers.host) throw fail('Origem inválida.',403);
      if(!String(req.headers['content-type']||'').startsWith('application/json')) throw fail('Envie JSON.',415);
    }
    secret();const sql=getDatabase();
    if(req.method==='GET'&&action==='top') {res.status(200).json({entries:await top(sql)});return;}
    if(req.method!=='POST') throw fail('Rota não encontrada.',404);
    let body=req.body;
    if(typeof body==='string') {if(body.length>100000)throw fail('Gravação muito grande.',413);body=JSON.parse(body);}
    if(!body || typeof body!=='object' || JSON.stringify(body).length>100000) throw fail('Dados inválidos.',413);
    const playerId=player(req,res);
    if(action==='start') {
      const name=normalizeName(body.name);
      await limit(sql,'start:ip:'+ipKey(req),90);
      await limit(sql,'start:player:'+playerId,30);
      let seed=randomBytes(4).readUInt32BE(0)||1, ghost=null,version=multi.VERSION,ability=null;
      if(body.ghostId) {
        if(!uuid(body.ghostId))throw fail('Fantasma inválido.');
        const rows=await sql`SELECT id,name,score,seed,ticks,flaps,version,ability,actions,antlers,outfit FROM natal_runs WHERE id=${body.ghostId} AND version IN (${VERSION},${multi.LEGACY_VERSION},${multi.VERSION})`;
        if(!rows.length) throw fail('Este fantasma não está disponível. Atualize o ranking.',404);
        ghost=rows[0];seed=Number(ghost.seed);ghost.seed=seed;version=ghost.version;ability=ghost.ability;
      }
      const ownProfile=await sql`SELECT antlers,outfit FROM natal_profiles WHERE player_id=${playerId}`;
      const antlers=ownProfile[0]?.antlers||false;
      const outfit=ownProfile[0]?.outfit||{};
      const issued=Date.now(),id=randomUUID();
      const token=sign({kind:'run',id,playerId,name,seed,version,ability,antlers,outfit,issued,expires:issued+3600000});
      res.status(200).json({token,seed,version,ability,antlers,outfit,ghost});return;
    }
    if(action==='submit') {
      await limit(sql,'submit:ip:'+ipKey(req),90);
      let token;try{token=verify(body.token);}catch{throw fail('Partida inválida ou assinatura incorreta.');}
      if(token.kind!=='run'||![VERSION,multi.LEGACY_VERSION,multi.VERSION].includes(token.version)||token.playerId!==playerId||!uuid(token.id)||token.expires<Date.now())throw fail('Partida expirada. Inicie um novo voo.');
      if(!Number.isInteger(body.ticks)||body.ticks/HZ*1000>Date.now()-token.issued+2000)throw fail('A duração da partida não confere.');
      let simulation;try{simulation=token.version===VERSION?validateReplay(token.seed,body.flaps,body.ticks):multi.validateReplay(token.seed,body.flaps,body.ticks,token.ability,body.actions||[],token.version);}catch(e){throw fail(e.message);}
      const inserted=await sql`INSERT INTO natal_runs(id,player_id,name,score,seed,ticks,flaps,version,ability,actions,antlers,outfit)
        VALUES(${token.id},${playerId},${token.name},${simulation.score},${token.seed},${body.ticks},${JSON.stringify(body.flaps)}::jsonb,${token.version},${token.ability||null},${JSON.stringify(body.actions||[])}::jsonb,${token.antlers||false},${JSON.stringify(token.outfit||{})}::jsonb)
        ON CONFLICT(id) DO NOTHING RETURNING score`;
      const stored=inserted.length?inserted:await sql`SELECT score FROM natal_runs WHERE id=${token.id}`;
      res.status(200).json({saved:true,score:stored[0].score,entries:await top(sql)});return;
    }
    throw fail('Rota não encontrada.',404);
  } catch(e) {
    const status=e.status || (e instanceof SyntaxError?400:503);
    if(!e.status && !(e instanceof SyntaxError))console.error('Ranking backend unavailable:',e.code||e.name);
    res.status(status).json({error:e.status?e.message:status===400?'JSON inválido.':'Ranking indisponível. Confira a configuração do banco e tente novamente.'});
  }
}

}
export default createHandler();
