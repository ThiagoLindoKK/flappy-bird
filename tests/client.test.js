import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {Window} from 'happy-dom';
import * as solo from '../public/engine.js';
import * as multi from '../public/multi-engine.js';
import {renderer,icon} from '../public/art.js';
import {CATALOG} from '../public/catalog.js';
const tick=()=>new Promise(r=>setImmediate(r));
test('menus, nickname, rank hiding, zero-score saving, shop, lobby and race results',async()=>{
 const w=new Window({url:'https://game.test'}),d=w.document;d.write(await readFile(new URL('../public/index.html',import.meta.url),'utf8'));
 const context=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
 w.HTMLCanvasElement.prototype.getContext=()=>context;w.HTMLElement.prototype.scrollIntoView=()=>{};
 const modal=d.getElementById('modal');modal.showModal=()=>modal.setAttribute('open','');modal.close=()=>modal.removeAttribute('open');
 let clock=100000,saved=[],starts=[];const wallet={coins:20,owned:[],ability:null,antlers:false,wins:2};
 const fetch=async(url,options)=>({ok:true,json:async()=>{const a=url.split('action=')[1],b=options.body?JSON.parse(options.body):{};
 if(a==='top')return {entries:[{id:'test',name:'Campeão',score:5}]};
 if(a==='profile')return {profile:wallet,you:'p1'};
 if(a==='start')starts.push(b);
 if(a==='start')return {token:'token',seed:1,version:solo.VERSION,ability:null,ghost:null};
 if(a==='submit'){const state=solo.validateReplay(1,b.flaps,b.ticks);saved.push(b);return {score:state.score,entries:[]};}
 if(a==='buy'){wallet.coins-=20;wallet.owned.push(b.item);return {profile:{...wallet}};}
 if(a==='equip'){Object.assign(wallet,b);return {profile:{...wallet}};}
 throw Error('Unexpected request '+url);
 }});
 let source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');source=source.replace(/^import .*;\n/gm,'');source+='\nglobalThis.inspect={beginSolo,update,render,home,enterLobby,shop,customize,roomsMenu,acceptRoom,raceStep,visualBird,flap,get:()=>({mode,game,world,room,wallet,queue})};';
 class Clock extends Date{static now(){return clock;}}
 const sandbox={console,solo,multi,renderer,icon,CATALOG,window:w,document:d,localStorage:w.localStorage,Math,Date:Clock,performance:{now:()=>clock},AbortController,fetch,structuredClone,requestAnimationFrame(){},setTimeout:()=>1,clearTimeout(){}};
 vm.createContext(sandbox);vm.runInContext(source,sandbox);await tick();const app=sandbox.inspect,el=id=>d.getElementById(id);el('nickname').value='Noel';
 assert.equal(el('nickname').closest('.identity')!==null,true);assert.equal(d.querySelector('#practice'),null);
 assert(el('results-board').hidden);assert(el('results-board').contains(el('rank')));
 await app.beginSolo();assert(el('results-board').hidden);assert(d.body.classList.contains('in-flight'));for(let i=0;i<362;i++)app.update(solo.DT);assert.equal(app.get().mode,'solo');
 for(let i=0;i<1000&&app.get().mode==='solo';i++){app.update(solo.DT);app.render();}
 await tick();assert.equal(app.get().mode,'soloOver');assert(!el('results-board').hidden);assert.equal(el('result-points').textContent,'0');assert.equal(saved.length,1);assert.equal(solo.validateReplay(1,saved[0].flaps,saved[0].ticks).score,0);assert(!d.body.classList.contains('in-flight'));
 await app.beginSolo('previous-record');app.home();el('play').click();await tick();
 assert.deepEqual(starts.slice(-2).map(r=>r.ghostId),['previous-record',null]);
 app.home();
 await app.enterLobby();assert.equal(app.get().mode,'lobby');assert(el('results-board').hidden);assert(!el('lobby-view').classList.contains('hidden'));app.render();app.shop();assert.equal(d.querySelectorAll('.card').length,7);assert.equal(d.querySelectorAll('.tooltip').length,7);
 const buy=[...d.querySelectorAll('.card button')].find(b=>b.textContent==='20 moedas');await buy.onclick();assert.equal(app.get().wallet.coins,0);app.customize();const equip=[...el('modal-body').querySelectorAll('button')].find(b=>b.textContent.includes('Chifres'));await equip.onclick();assert(app.get().wallet.antlers);
 const clear=el('modal-body').querySelector('[aria-label="Retirar todas as roupas"]');await clear.onclick();
 assert.equal(wallet.antlers,false);assert.equal(wallet.outfit.hat,false);
 el('settings-open').click();const brightness=el('modal-body').querySelector('[aria-label="Brilho"]');
 brightness.value='85';brightness.oninput();assert.equal(JSON.parse(w.localStorage.getItem('natal-accessibility')).brightness,85);
 app.roomsMenu();assert(el('modal-body').textContent.includes('Criar sala'));assert(el('modal-body').textContent.includes('Entrar'));
 const r={code:'ABC123',id:'match',owner:'p1',you:'p1',phase:'racing',startAt:clock+4000,serverNow:clock,seed:1,winner:null,players:[{id:'p1',name:'Noel',ability:null,antlers:true,sim:multi.create(1)},{id:'p2',name:'Rena',ability:null,antlers:false,sim:multi.create(1)}]};app.acceptRoom({room:r,profile:wallet});assert.equal(app.get().mode,'race');assert.equal(el('alive').textContent,'2/2');clock+=4500;app.raceStep();app.render();assert(app.get().game.tick>0);
 // The ghost must show the apex even when both network endpoints have equal heights.
 r.players[1].sim.trail=[[0,136,310,0,0],[40,136,245,-.2,0],[80,136,310,.5,0]];
 app.acceptRoom({room:r,profile:wallet});
 assert.equal(app.visualBird('p2',40).y,245);
 assert.equal(app.visualBird('p2',60).y,277.5);
 r.players[1].sim.alive=false;r.serverNow=clock;app.acceptRoom({room:r,profile:wallet});assert.equal(el('alive').textContent,'1/2');assert(d.querySelector('.mini.dead'));assert.equal(app.get().mode,'race');
 r.phase='finished';r.winner='p1';r.players[0].sim.alive=false;app.acceptRoom({room:r,profile:{...wallet,coins:10}});assert.equal(app.get().mode,'result');assert(!el('results-board').hidden);assert(el('title').textContent.includes('VENCEU'));assert.equal(app.get().wallet.coins,10);
 await tick();await w.happyDOM.close();
});
