import { database, limit } from '../server/db.js';
import { secret, player, normalizeName, ipKey } from '../server/security.js';
import { profile,buy,equip,roomAction,createRoom,fault } from '../server/rooms.js';
export function createMultiHandler({getDatabase=database,clock=()=>Date.now()}={}){return async function(req,res){
 res.setHeader('Cache-Control','no-store');
 try{
  if(req.method!=='POST'){res.setHeader('Allow','POST');throw fault('Use POST.',405);}
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)throw fault('Origem inválida.',403);
  if(!String(req.headers['content-type']||'').startsWith('application/json'))throw fault('Envie JSON.',415);
  secret();const sql=getDatabase(),id=player(req,res);
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(!b||JSON.stringify(b).length>30000)throw fault('Pedido inválido.');
  const action=new URL(req.url,'https://local').searchParams.get('action');
  if(action==='profile'){res.status(200).json({you:id,profile:await profile(sql,id)});return;}
  if(action==='buy'){await limit(sql,'buy:'+id,20);res.status(200).json({profile:await buy(sql,id,b.item)});return;}
  if(action==='equip'){res.status(200).json({profile:await equip(sql,id,b.ability??null,b.antlers,b.outfit)});return;}
  const p=['create','join','ready'].includes(action)?await profile(sql,id):null;let room;
  if(action==='create'){await limit(sql,'rooms:'+ipKey(req),20);room=await createRoom(sql,id,normalizeName(b.name),p,clock());}
  else if(['join','sync','ready','start','leave'].includes(action)){
   if(action==='join'){await limit(sql,'join:'+ipKey(req),40);b.name=normalizeName(b.name);}
   room=await roomAction(sql,String(b.code||'').toUpperCase(),id,action,b,p,clock());
  }else throw fault('Rota não encontrada.',404);
  res.status(200).json({room,profile:room.phase==='finished'?await profile(sql,id):p});
 }catch(e){if(!e.status)console.error('Multiplayer:',e.code||e.name);res.status(e.status||503).json({error:e.status?e.message:'Multiplayer indisponível. Confira se executou migration-multiplayer.sql no Neon.'});}
};}
export default createMultiHandler();
