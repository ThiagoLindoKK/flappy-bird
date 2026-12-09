import * as solo from './engine.js';
import * as multi from './multi-engine.js';
import {renderer,icon} from './art.js';
import {CATALOG} from './catalog.js';
const $=id=>document.getElementById(id),canvas=$('game'),art=renderer(canvas),lobbyArt=renderer($('lobby-canvas'));
const HZ=120,DT=1/HZ;let mode='home',game=null,engine=solo,ghost=null,ghostRecord=null,ghostIndex=0,ghostActionIndex=0;
let world=null,remoteVisual=new Map(),roomDeathSent=false;
let ownAntlers=false,ownOutfit={};
let token=null,flaps=[],actions=[],jump=true,dash=false,countdown=0,time=0,last=0,acc=0,muted=false,audio=null,best=0;
let wallet={coins:0,owned:[],ability:null,antlers:false,wins:0},room=null,roomBusy=false,pollTimer=null,raceStartsAt=0,ack=0,roomRenderKey='',profileId=null;
let queue=[],sending=false,profileLoaded=false;
try{best=Number(localStorage.getItem('flappy-natal-best-v1'))||0;$('nickname').value=localStorage.getItem('natal-name')||'';queue=JSON.parse(localStorage.getItem('natal-pending')||'[]');if(!Array.isArray(queue))queue=[];}catch{}
$('best').textContent=best;document.querySelectorAll('[data-icon]').forEach(c=>icon(c,c.dataset.icon));
const idle={x:136,y:310,angle:0};
function say(text,error=false){$('message').textContent=text;$('message').style.color=error?'#9c3329':'#345d52';}
function modalSay(text){$('modal-message').textContent=text;}
function remember(){try{localStorage.setItem('natal-name',$('nickname').value.trim());localStorage.setItem('natal-pending',JSON.stringify(queue));}catch{}}
function name(){const n=$('nickname').value.trim().replace(/\s+/g,' ');if(!/^[\p{L}\p{N} _.-]{2,20}$/u.test(n)){$('nickname').focus();throw Error('Escolha um apelido de 2 a 20 caracteres.');}remember();return n;}
async function api(path,action,body){const control=new AbortController(),timer=setTimeout(()=>control.abort(),12000);try{const res=await fetch('/api/'+path+'?action='+action,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:control.signal,...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});let data;try{data=await res.json();}catch{throw Error('O servidor não respondeu. Tente novamente.');}if(!res.ok)throw Error(data.error||'Falha de conexão.');return data;}catch(e){if(e.name==='AbortError'||e instanceof TypeError)throw Error('Sem conexão. Tentando preservar seu voo…');throw e;}finally{clearTimeout(timer);}}
function tone(f,end,t=.1){if(muted||!audio||!preferences.volume)return;const o=audio.createOscillator(),g=audio.createGain(),now=audio.currentTime;o.type='triangle';o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(end,now+t);g.gain.setValueAtTime(.035*preferences.volume/100,now);g.gain.exponentialRampToValueAtTime(.001,now+t);o.connect(g);g.connect(audio.destination);o.start();o.stop(now+t);}
function unlock(){try{const A=window.AudioContext||window.webkitAudioContext;if(!audio&&A)audio=new A();audio?.resume().catch(()=>{});}catch{}}
function panel(title,text,button='Jogar sozinho'){ $('title').innerHTML=title;$('description').textContent=text;$('play').textContent=button;$('overlay').classList.remove('hidden');$('play').disabled=false;}
function flight(on) {
  const results = mode === 'soloOver' || mode === 'result';
  document.body.classList.toggle('in-flight', on);
  document.body.classList.toggle('game-over', results);
  $('results-board').hidden = !results;
  $('rematch').classList.toggle('hidden', !(mode === 'soloOver' && ghostRecord?.id));
  $('nickname').disabled = on;
  $('multiplayer').classList.toggle('hidden', on || results);
  $('pause').classList.toggle('hidden', !on || mode === 'race');
}
function showScore(points) {
  best = Math.max(best, points);
  $('best').textContent = String(best);
  $('result-best').textContent = String(best);
  $('result-points').textContent = String(points);
  $('result-player').textContent = $('nickname').value.trim();
  try { localStorage.setItem('flappy-natal-best-v1', String(best)); } catch {}
}
function rank(entries){$('ranking').replaceChildren();if(!entries.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=4;td.textContent='Seu voo pode inaugurar o Top 5.';tr.append(td);$('ranking').append(tr);}entries.forEach((p,i)=>{const tr=document.createElement('tr');for(const v of [i+1,p.name,p.score]){const td=document.createElement('td');td.textContent=v;tr.append(td);}const td=document.createElement('td'),b=document.createElement('button');b.className='challenge';b.textContent='Desafiar';b.setAttribute('aria-label','Desafiar '+p.name);b.onclick=()=>beginSolo(p.id);td.append(b);tr.append(td);$('ranking').append(tr);});}
async function refresh(){try{rank((await api('game','top')).entries);}catch(e){say(e.message,true);}}
function showGame(){ $('game-view').classList.remove('hidden');$('lobby-view').classList.add('hidden');document.body.classList.remove('lobby');}
function home(){if(room?.phase==='finished')room=null;if(room)return;mode='home';game=null;ghost=null;showGame();flight(false);$('tag').textContent='UM NATAL. MIL NOVOS VOOS.';panel('FLAPPY<br><em>NATAL</em>','Abra as asas. O próximo recorde pode ser seu.');$('back-home').classList.add('hidden');$('watch').classList.add('hidden');$('race-strip').classList.add('hidden');$('race-note').textContent='';$('dash').classList.add('hidden');$('score').textContent=0;}
async function beginSolo(id=null){if(!['home','soloOver','result'].includes(mode))return;if(mode==='result')room=null;try{const n=name();if(queue.length>=20)throw Error('Reenvie as tentativas pendentes antes de iniciar outra.');unlock();ghost=null;ghostRecord=null;game=null;$('race-note').textContent='';mode='preparing';flight(true);$('play').disabled=true;$('watch').classList.add('hidden');$('back-home').classList.add('hidden');say('Preparando a partida…');
const data=await api('game','start',{name:n,ghostId:id});ownOutfit=data.outfit||{};ownAntlers=!!data.antlers;token=data.token;engine=data.version===solo.VERSION?solo:multi;game=engine.create(data.seed,data.ability,data.version);ghostRecord=data.ghost;ghost=ghostRecord?engine.create(data.seed,data.ability,data.version):null;ghostIndex=0;ghostActionIndex=0;flaps=[];actions=[];jump=true;dash=false;countdown=3;mode='soloCountdown';panel('3',ghostRecord?'Na mesma rota de '+ghostRecord.name:'Prepare-se para voar!','Preparar');$('play').disabled=true;$('score').textContent=0;$('tag').textContent='TODA TENTATIVA CONTA';$('race-note').textContent=ghostRecord?'Fantasma: '+ghostRecord.name:'';say('');
}catch(e){mode='home';flight(false);panel('VAMOS<br><em>VOAR?</em>',e.message);say(e.message,true);}}
async function flush(){if(sending||!queue.length)return;sending=true;$('retry').classList.add('hidden');try{while(queue.length){const item=queue[0],out=await api('game','submit',item);queue.shift();remember();rank(out.entries);say('Tentativa registrada: '+out.score+' pontos.');}}catch(e){say(e.message+' Sua tentativa ficou salva neste navegador para reenviar.',true);$('retry').classList.remove('hidden');if(mode==='soloOver')void refresh();}finally{sending=false;}}
function finishSolo(){mode='soloOver';flight(false);tone(170,40,.25);showScore(game.score);panel('GAME <em>OVER</em>','','Jogar de novo');$('tag').textContent='TENTATIVA CONCLUÍDA';$('back-home').classList.remove('hidden');$('watch').classList.toggle('hidden',!ghost?.alive);$('dash').classList.add('hidden');queue.push({token,flaps:flaps.slice(),actions:actions.slice(),ticks:game.tick});remember();void flush();}
function advanceGhost(){if(!ghost?.alive)return;const j=ghostRecord.flaps[ghostIndex]===ghost.tick,d=(ghostRecord.actions||[])[ghostActionIndex]===ghost.tick;if(j)ghostIndex++;if(d)ghostActionIndex++;engine.step(ghost,j,d);}
function pause(){if(mode==='solo'){mode='soloPaused';panel('VOO<br><em>PAUSADO</em>','O seu fantasma também está esperando.','Continuar');}else if(mode==='soloPaused'){mode='solo';$('overlay').classList.add('hidden');canvas.focus({preventScroll:true});}}
function flap(){if(mode==='solo'||mode==='race'){jump=true;unlock();}else if(mode==='soloPaused')pause();}
function updateWallet(p){if(p)wallet=p;document.querySelectorAll('.coins').forEach(el=>el.textContent=wallet.coins);}
async function enterLobby(){try{name();if(!profileLoaded){const p=await api('multi','profile',{});updateWallet(p.profile);profileId=p.you;profileLoaded=true;}mode='lobby';flight(false);$('game-view').classList.add('hidden');$('lobby-view').classList.remove('hidden');document.body.classList.add('lobby');say('10 moedas por vitória. Escolha seu próximo voo.');}catch(e){say(e.message,true);}}
function openModal(title){$('modal-body').className='';$('modal').dataset.screen=title;$('modal-title').textContent=title;$('modal-body').replaceChildren();modalSay('');if(!$('modal').open)$('modal').showModal();}
function button(text,fn,cls=''){const b=document.createElement('button');b.textContent=text;b.className=cls;b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){modalSay(e.message);}finally{b.disabled=false;}};return b;}
function shop(){openModal('LOJA DA VILA');const body=$('modal-body'),p=document.createElement('p');p.textContent=wallet.coins+' moedas • desbloqueios permanentes';body.append(p);const cards=document.createElement('div');cards.className='cards';for(const item of CATALOG){const card=document.createElement('article');card.className='card';const c=document.createElement('canvas');icon(c,item.id);const title=document.createElement('h3');title.textContent=item.name;const detail=document.createElement('p');detail.textContent=item.detail;const tip=document.createElement('div');tip.className='tooltip';tip.id='tip-'+item.id;tip.textContent=item.description;card.setAttribute('aria-describedby',tip.id);card.tabIndex=0;const owned=wallet.owned.includes(item.id);const b=button(owned?'Adquirido':item.price+' moedas',async()=>{updateWallet((await api('multi','buy',{item:item.id})).profile);shop();});b.disabled=owned||wallet.coins<item.price;card.append(tip,c,title,detail,b);cards.append(card);}body.append(cards);const future=document.createElement('p');future.textContent='Cada vitória vale 10 moedas.';body.append(future);}
function customize() {
  openModal('PERSONALIZAÇÃO');
  const body=$('modal-body'), outfit={hat:true,sled:false,...wallet.outfit};
  const gear={ability:wallet.ability,antlers:wallet.antlers,outfit};
  async function change(patch) {
    updateWallet((await api('multi','equip',{...gear,...patch})).profile);
    customize();
  }
  function option(label, picture, active, patch, iconOnly=false) {
    const control=button(iconOnly?'':label,()=>change(patch),active?'green':'');
    control.setAttribute('aria-label',label);
    control.title=label;
    if(!iconOnly)control.setAttribute('aria-pressed',String(active));
    if(picture){const c=document.createElement('canvas');icon(c,picture);control.prepend(c);}
    body.append(control);
  }
  body.classList.add('wardrobe');
  option('Retirar todas as roupas','remove',false,{antlers:false,outfit:{hat:false,sled:false}},true);
  option('Gorro de Natal','hat',outfit.hat,{outfit:{...outfit,hat:!outfit.hat}});
  option('Sem habilidade',null,!gear.ability,{ability:null});
  for(const item of CATALOG.filter(item=>wallet.owned.includes(item.id))){
    if(item.type==='skin')option(item.name,item.id,outfit.skin===item.id,{outfit:{...outfit,skin:outfit.skin===item.id?null:item.id}});
    else if(item.id==='sled')option(item.name,item.id,outfit.sled,{outfit:{...outfit,sled:!outfit.sled}});
    else if(item.id==='antlers')option(item.name,item.id,gear.antlers,{antlers:!gear.antlers});
    else option(item.name,item.id,gear.ability===item.id,{ability:gear.ability===item.id?null:item.id});
  }
}
const preferences={volume:80,brightness:100,colors:'original',text:'normal'};
try{Object.assign(preferences,JSON.parse(localStorage.getItem('natal-accessibility')||'{}'));}catch{}
function applyPreferences(){
  document.body.dataset.colors=preferences.colors;
  document.body.dataset.text=preferences.text;
  document.body.style.setProperty('--brightness',String(preferences.brightness/100));
}
function settings(){
  openModal('CONFIGURAÇÕES');
  const body=$('modal-body');
  function field(key,label,choices,min,max,step){
    const row=document.createElement('label'), text=document.createElement('span');
    const control=document.createElement(choices?'select':'input');
    if(choices){
      for(const [value,caption] of choices){const option=document.createElement('option');option.value=value;option.textContent=caption;control.append(option);}
    }else{control.type='range';control.min=min;control.max=max;control.step=step;}
    control.value=String(preferences[key]);
    control.setAttribute('aria-label',label);
    function caption(){text.textContent=choices?label:label+' · '+control.value+'%';}
    control.oninput=()=>{
      preferences[key]=choices?control.value:Number(control.value);
      caption();applyPreferences();
      try{localStorage.setItem('natal-accessibility',JSON.stringify(preferences));}catch{}
    };
    control.onchange=control.oninput;caption();row.className='setting';row.append(text,control);body.append(row);
  }
  field('volume','Volume',null,0,100,5);
  field('brightness','Brilho',null,65,125,5);
  field('colors','Cores',[['original','Cores da vila'],['contrast','Alto contraste'],['mono','Tons de cinza']]);
  field('text','Tamanho do texto',[['normal','Padrão'],['large','Grande']]);
}
applyPreferences();
$('settings-open').onclick=settings;
function roomsMenu(){if(room){drawRoom(true);return;}openModal('CORRIDAS');$('modal-body').append(button('Criar sala',async()=>{const out=await api('multi','create',{name:name()});acceptRoom(out);drawRoom(true);schedulePoll();},'green'),button('Entrar',()=>{openModal('ENTRAR NA SALA');const input=document.createElement('input');input.className='code-input';input.placeholder='CÓDIGO';input.maxLength=6;input.setAttribute('aria-label','Código da sala');$('modal-body').append(input,button('Entrar na sala',async()=>{const out=await api('multi','join',{code:input.value.trim().toUpperCase(),name:name()});acceptRoom(out);drawRoom(true);schedulePoll();},'green'));input.focus();}));}
function mini(p){const div=document.createElement('span'),c=document.createElement('canvas');div.className='mini'+(p.sim&&!p.sim.alive?' dead':'');div.title=p.name;c.width=240;c.height=360;const a=renderer(c);a.bird({x:136,y:170,angle:0},false,p.antlers,p.outfit); // Crop an independent miniature; no external sprites.
const small=document.createElement('canvas');small.width=48;small.height=48;const ctx=small.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(c,48,52,42,55,0,0,48,48);div.append(small);return div;}
function drawRoom(force=false){if(!room||room.phase!=='waiting')return;const key=JSON.stringify([room.owner,room.players.map(p=>[p.id,p.ready,p.antlers,p.name])]);if(key===roomRenderKey&&!force)return;roomRenderKey=key;openModal('SALA DE NATAL');const body=$('modal-body'),code=document.createElement('div');code.className='room-code';code.textContent=room.code;body.append(code);const count=document.createElement('p');count.textContent=room.players.length+'/10 jogadores • compartilhe o código';body.append(count);const list=document.createElement('ul');list.className='room-list';for(const p of room.players){const li=document.createElement('li'),n=document.createElement('span');n.className='member-name';n.textContent=p.name+(p.id===room.owner?' • dono':'');li.append(mini(p),n);if(p.ready){const check=document.createElement('canvas');icon(check,'check');check.setAttribute('aria-label','Pronto');li.append(check);}list.append(li);}body.append(list);const me=room.players.find(p=>p.id===room.you),bar=document.createElement('div');bar.className='room-actions';bar.append(button(me?.ready?'Cancelar':'Pronto',async()=>{const out=await api('multi','ready',{code:room.code,ready:!me.ready});acceptRoom(out);drawRoom(true);},me?.ready?'red':'green'));if(room.owner===room.you){const start=button('Iniciar corrida',async()=>{acceptRoom(await api('multi','start',{code:room.code}));},'green');start.disabled=room.players.length<2||!room.players.every(p=>p.ready);bar.append(start);}bar.append(button('Sair da sala',leaveRoom));body.append(bar);}
function acceptRoom(out){updateWallet(out.profile);const r=out.room;room=r;profileId=r.you; 
if(r.phase==='racing'&&mode!=='race'){raceStartsAt=performance.now()+(r.startAt-r.serverNow);remoteVisual.clear();raceHudKey='';showGame();mode='race';flight(true);$('race-strip').classList.remove('hidden');$('modal').close();game=multi.create(r.seed,r.players.find(p=>p.id===r.you)?.ability,r.players.find(p=>p.id===r.you)?.sim?.version||multi.LEGACY_VERSION);world=multi.create(r.seed,null,game.version);roomDeathSent=false;engine=multi;flaps=[];actions=[];jump=true;dash=false;ack=0;$('score').textContent=0;$('back-home').classList.add('hidden');$('watch').classList.add('hidden');$('play').disabled=true;canvas.focus({preventScroll:true});say('');}
if(r.phase==='racing'){
 for(const p of r.players){
   if(p.id!==r.you && p.sim?.trail?.length)remoteVisual.set(p.id,p.sim.trail);
 }
 const me=r.players.find(p=>p.id===r.you);if(me?.sim){ack=me.sim.tick;if(!me.sim.alive&&game?.alive){game=structuredClone(me.sim);jump=false;dash=false;}}raceHud();}
if(r.phase==='waiting'){if(!$('modal').open)return;drawRoom();}
if(r.phase==='finished'){$('modal').close();mode='result';showScore(r.players.find(p=>p.id===r.you)?.sim?.score??0);flight(false);clearTimeout(pollTimer);const won=r.winner===r.you;panel(won?'VOCÊ<br><em>VENCEU!</em>':r.winner?'FIM DA<br><em>CORRIDA</em>':'CORRIDA<br><em>EMPATADA</em>',won?'Último no céu! +10 moedas para sua próxima aventura.':r.winner?'A neve guarda espaço para uma revanche.':'Mesmo instante de chegada. Nenhuma moeda foi concedida.','Voltar ao lobby');$('multiplayer').classList.add('hidden');$('back-home').classList.remove('hidden');$('dash').classList.add('hidden');$('race-strip').classList.add('hidden');$('race-note').textContent='';say('Todas as tentativas concluídas foram registradas no ranking.');void refresh();}}
let raceHudKey='';
function raceHud(){if(!room)return;const key=JSON.stringify(room.players.map(p=>[p.id,p.sim?.alive]));if(key===raceHudKey)return;raceHudKey=key;const living=room.players.filter(p=>p.sim?.alive).length;$('alive').textContent=living+'/'+room.players.length;const list=$('racers');list.replaceChildren();room.players.forEach(p=>list.append(mini(p)));const me=room.players.find(p=>p.id===room.you);$('race-note').textContent=!me?.sim?.alive?'Seu voo terminou. Acompanhe quem ainda está no céu.':living===1?'Último no céu! Continue até o fim do seu voo.':'';}
function schedulePoll(){clearTimeout(pollTimer);if(!room||room.phase==='finished')return;pollTimer=setTimeout(poll,room.phase==='waiting'?1000:500);}
async function poll(){if(roomBusy||!room)return;roomBusy=true;const code=room.code;try{let body={code};if(mode==='race'&&game)body={code,ticks:game.tick,flaps:flaps.filter(t=>t>=ack),actions:actions.filter(t=>t>=ack)};const out=await api('multi','sync',body);if(room?.code===code)acceptRoom(out);}catch(e){say(e.message,true);}finally{roomBusy=false;schedulePoll();}}
async function leaveRoom(){if(!room)return;const code=room.code;await api('multi','leave',{code});room=null;clearTimeout(pollTimer);$('modal').close();mode='lobby';say('Você saiu da sala.');}
function dashButton(){const active=game?.ability==='dash'&&['solo','race'].includes(mode)&&game.alive;$('dash').classList.toggle('hidden',!active);if(active){$('dash').disabled=game.cooldown>0;$('dash').querySelector('span').textContent=game.cooldown>0?Math.ceil(game.cooldown/HZ)+'s':'DASH · D';}}
function update(dt){time+=dt;idle.y=310+Math.sin(time*2)*8;
if(mode==='soloCountdown'){countdown-=dt;$('title').textContent=String(Math.max(1,Math.ceil(countdown)));if(countdown<=0){mode='solo';$('overlay').classList.add('hidden');canvas.focus({preventScroll:true});}return;}
if(mode==='solo'){if(jump){flaps.push(game.tick);tone(500,800);}if(dash)actions.push(game.tick);const old=game.score;engine.step(game,jump,dash);jump=false;dash=false;advanceGhost();$('score').textContent=game.score;if(game.score>old)tone(660,990);if(!game.alive)finishSolo();}
if(mode==='watching'){advanceGhost();if(!ghost.alive){mode='soloOver';flight(false);panel('FIM DO<br><em>FANTASMA</em>',ghostRecord.name+' • '+ghost.score+' pontos','Tentar novamente');$('watch').classList.add('hidden');}}
dashButton();}
function raceStep(){if(mode!=='race'||!room||!game)return;const target=Math.max(0,Math.floor((performance.now()-raceStartsAt)*HZ/1000));if(target===0){panel(String(Math.max(1,Math.ceil((raceStartsAt-performance.now())/1000))),'Todos na mesma rota. Boa corrida!','Preparar');$('play').disabled=true;return;}$('overlay').classList.add('hidden');let count=0;while(game.alive&&game.tick<target&&count++<12){if(jump){flaps.push(game.tick);tone(500,800);}if(dash)actions.push(game.tick);multi.step(game,jump,dash);jump=false;dash=false;}const sceneryTarget=Math.min(remoteTick(),world.tick+12);while(world&&world.tick<sceneryTarget&&world.alive){world.bird.y=310;world.bird.vy=0;world.shield=999;multi.step(world,false);}if(game.tick>ack&&(!game.alive)&&!roomBusy&&!roomDeathSent){roomDeathSent=true;clearTimeout(pollTimer);void poll();}$('score').textContent=game.score;dashButton();}
// Both the spectator camera and the birds use the same delayed race clock.
function remoteTick(){return Math.max(0,Math.floor((performance.now()-raceStartsAt)*HZ/1000)-Math.round(HZ*1.4));}
function visualBird(id,tick){
 const trail=remoteVisual.get(id);
 if(!trail?.length)return null;
 const index=trail.findIndex(sample=>sample[0]>=tick);
 const end=index<0?trail.length-1:index;
 const b=trail[end],a=trail[Math.max(0,end-1)];
 const fraction=Math.max(0,Math.min(1,(tick-a[0])/(b[0]-a[0]||1)));
 return {x:a[1]+(b[1]-a[1])*fraction,y:a[2]+(b[2]-a[2])*fraction,angle:a[3]+(b[3]-a[3])*fraction,dash:b[4]};
}
function render(){if(mode==='lobby'){lobbyArt.lobby(time,wallet.antlers,wallet.outfit);return;}const view=mode==='watching'?ghost:mode==='race'&&!game?.alive?world:game;art.scene(time,(view?.tick||0)/HZ);for(const p of view?.pipes||[]){art.pipe(p.x,-12,p.top+12,true);art.pipe(p.x,p.bottom,solo.FLOOR-p.bottom,false);}art.ground();
if(mode==='race'&&room){for(const p of room.players){const tick=game.alive?remoteTick():world.tick;if(p.id===room.you||!p.sim||p.disconnected||(!p.sim.alive&&tick>=p.sim.tick))continue;const pos=visualBird(p.id,tick)||p.sim.bird;if(pos.dash)art.dash(pos);art.bird(pos,true,p.antlers,p.outfit);art.label(p.name,pos.x,pos.y-48);}}
if(ghost?.alive&&mode!=='race')art.bird(ghost.bird,true,ghostRecord?.antlers,ghostRecord?.outfit);if(mode!=='watching'&&(mode!=='race'||game?.alive)){if(game?.dash)art.dash(game.bird);const costume=room && (mode==='race'||mode==='result')?room.players.find(p=>p.id===room.you):game?{antlers:ownAntlers,outfit:ownOutfit}:wallet;art.bird(game?.bird||idle,false,costume?.antlers,costume?.outfit);}art.flakes();}
function frame(now){if(!last)last=now;acc+=Math.min((now-last)/1000,.1);last=now;while(acc>=DT){update(DT);acc-=DT;}raceStep();render();requestAnimationFrame(frame);}
$('play').onclick=()=>{if(mode==='soloPaused')pause();else if(mode==='result'){room=null;void enterLobby();}else void beginSolo();};$('multiplayer').onclick=()=>{if(['home','soloOver'].includes(mode))void enterLobby();};$('rematch').onclick=()=>{if(mode==='soloOver'&&ghostRecord?.id)void beginSolo(ghostRecord.id);};$('back-home').onclick=home;$('lobby-back').onclick=async()=>{try{if(room)await leaveRoom();home();}catch(e){say(e.message,true);}};
$('shop-open').onclick=()=>{if(room){say('Saia da sala antes de visitar a loja.');return;}shop();};$('custom-open').onclick=()=>{if(room){say('Saia da sala antes de mudar sua personalização.');return;}customize();};$('rooms-open').onclick=roomsMenu;$('modal-close').onclick=()=>$('modal').close();$('modal').addEventListener('close',()=>modalSay(''));
$('pause').onclick=pause;$('retry').onclick=flush;$('refresh-rank').onclick=refresh;$('watch').onclick=()=>{if(ghost?.alive){mode='watching';flight(true);$('overlay').classList.add('hidden');}};
$('sound').onclick=()=>{unlock();muted=!muted;$('sound').textContent=muted?'×':'♪';};$('dash').onclick=()=>{dash=true;canvas.focus({preventScroll:true});};canvas.addEventListener('pointerdown',e=>{e.preventDefault();flap();});
window.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,button,summary')||$('modal').open)return;if(e.code==='Space'){e.preventDefault();if(!e.repeat)flap();}if(e.code==='KeyD'&&!e.repeat)dash=true;if(e.code==='KeyP'&&!e.repeat)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='solo')pause();last=0;acc=0;});
void api('multi','profile',{}).then(out=>{updateWallet(out.profile);profileId=out.you;profileLoaded=true;}).catch(()=>{});if(queue.length)void flush();requestAnimationFrame(frame);
