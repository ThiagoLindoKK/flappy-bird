import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import * as engine from '../public/engine.js';
function fixture(){for(let seed=1;seed<100;seed++){const s=engine.create(seed),flaps=[];while(s.alive){let p=s.pipes.find(p=>p.x+78>=s.bird.x-16),target=p?(p.top+p.bottom)/2:310,jump=s.tick===0||s.bird.y>target+10&&s.bird.vy>-160;if(jump)flaps.push(s.tick);engine.step(s,jump);}if(s.score>0)return {seed,flaps,ticks:s.tick,score:s.score,name:'Noel',id:'fixture',version:engine.VERSION};}}
function element(){return {value:'Jogador',disabled:false,dataset:{},textContent:'',innerHTML:'',classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},append(){},replaceChildren(){},focus(){},scrollIntoView(){},getContext:()=>new Proxy({},{get:()=>()=>{}})};}
test('client: countdown, recorded ghost, pause, end/save, spectator and practice',async()=>{
 const replay=fixture(),nodes={},saved=[];
 let code=await readFile(new URL('../public/game.js',import.meta.url),'utf8');code=code.replace(/^import .*?;\n/,'');
 code+='\nglobalThis.inspect={begin,update,pause,input,render,get:()=>({state,game,ghostGame,flaps,pendingSave}),watch:()=>{state="watching"}};';
 const sandbox={...engine,console,Math,AbortController,setTimeout,clearTimeout,crypto:globalThis.crypto,localStorage:{getItem:()=>null,setItem(){}},window:{addEventListener(){}},requestAnimationFrame(){},document:{hidden:false,getElementById:id=>nodes[id]??=element(),createElement:()=>element(),querySelectorAll:()=>[],addEventListener(){}},fetch:async(url,opts)=>({ok:true,json:async()=>{
 if(url.endsWith('top'))return {entries:[]};const body=JSON.parse(opts.body);
 if(url.endsWith('start'))return {seed:replay.seed,token:'test',version:engine.VERSION,ghost:body.ghostId?replay:null};
 saved.push(body);const checked=engine.validateReplay(replay.seed,body.flaps,body.ticks);return {saved:true,score:checked.score,entries:[]};
 }})};vm.createContext(sandbox);vm.runInContext(code,sandbox);const ui=sandbox.inspect;nodes.nickname.value="Jogador";
 await ui.begin('fixture');assert.equal(ui.get().state,'countdown');for(let i=0;i<361;i++)ui.update(engine.DT);assert.equal(ui.get().state,'playing');
 ui.pause();const tick=ui.get().game.tick;ui.update(engine.DT);assert.equal(ui.get().game.tick,tick);ui.pause();
 while(ui.get().state==='playing'){const t=ui.get().game.tick;if(replay.flaps.includes(t))ui.input();ui.update(engine.DT);ui.render();}
 assert.equal(ui.get().game.score,replay.score);assert.equal(ui.get().ghostGame.tick,replay.ticks);await new Promise(r=>setImmediate(r));assert.equal(saved.length,1);assert.equal(ui.get().pendingSave,null);
 await ui.begin('fixture');for(let i=0;i<361;i++)ui.update(engine.DT);while(ui.get().state==='playing')ui.update(engine.DT);assert(ui.get().ghostGame.alive);ui.watch();while(ui.get().state==='watching'){ui.update(engine.DT);ui.render();}assert.equal(ui.get().ghostGame.score,replay.score);
 await ui.begin(null,true);for(let i=0;i<361;i++)ui.update(engine.DT);while(ui.get().state==='playing')ui.update(engine.DT);assert.equal(saved.length,1);
});
