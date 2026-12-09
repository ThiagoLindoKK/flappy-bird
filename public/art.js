import { W,H,FLOOR } from './engine.js';
const creatures={
 reindeer:['..B.B....B.B....','..BBB....BBB....','...BB....BB.....','.YYBBBBBBBBYYY..','..YBYTTTTTYBY...','...BTTTTTTTB....','...BTTWKTTWKB...','...BTWWKTTWKB...','...BTTTAAAAARR..','...BTTAAAAARRR..','....BAAAAAAAB...','....BRRRRRRB....','...BTTGTTTTB....','...BTTTTTTTB....','....BB...BB.....'],
 yeti:['...W.......W....','..WNW.....WNW...','..WNNWWWWWNNW...','...WWIWWWIWW....','..WIWWWWWWWIW...','.WIICCCCCCCIIW..','.WWCCKCCCKCCWW..','..WCCCNNNCCCW...','.WIWCCCCCWCWIW..','WIWWWWIWWWWWIWW.','WWIWIWWWIWIWIWW.','.IWWIIIIIIIWWI..','..IWWWIWIWWWI..','...WWWWWWWWW....','...NNNW.WNNN....']
};
const fur={B:'#603940',T:'#bc7950',Y:'#e8ac71',A:'#ffda9c',R:'#df394b',G:'#edc35b',W:'#fff9ec',K:'#242c40',I:'#addbed',N:'#527993',C:'#80bace'};
export function renderer(canvas){const ctx=canvas.getContext('2d');canvas.width=240;canvas.height=360;ctx.setTransform(.5,0,0,.5,0,0);ctx.imageSmoothingEnabled=false;let time=0,runTime=0;
const sweets=Array.from({length:14},(_,i)=>({x:(i*97)%480,y:(i*137)%720,rot:i,s:.8,kind:i%3}));
const ink='#303b31';
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);}
function sprite(rows,palette,x,y,size=3){for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++){const color=palette[rows[r][c]];if(color)rect(x+c*size,y+r*size,size,size,color);}}
const birdPixels=[
'.......KKKKKK.......',
'......KRRRRRRK......',
'.....KRRRRRRRRKK....',
'....KRRRRRRRRKWWK...',
'....KRRRRRRRKWWWWK..',
'...KWWWWWWWWKKWWK...',
'...KWWWWWWWWK.KK....',
'...KKYYYYKKKKK......',
'..KYYYYYKWWWWWK.....',
'.KYYYYYYKWWWKWK.....',
'KYYYYYYYKWWWKWK.....',
'KYYKKKKYYKWWWWK.....',
'KYKWWWWKYYKKKKKKKK..',
'KKWWWWWKYYKOOOOOOOK.',
'.KWWWWKYYYKKKKKKKK..',
'..KKKKYYYYYKOOOOOK..',
'...KYYYYYYYYKKKKK...',
'....KKYYYYYKK.......',
'......KKKKK.........'];
const bareBird = [
  '....................','....................','....................','....................',
  '.......KKKK.........','.....KKYYYYKK.......','....KYYYYYYYYK......',
  ...birdPixels.slice(7)
];
function drawSleigh(t,skin) {
  const deer = [
    '........B.B..','........BBB..','.........KBB.','........KYYYR',
    '..KKKKKKYYY..','BKYYYYYYYYK..','..KYYYYYYK...','...KKKKKK....'
  ];
  for (let i=0;i<2;i++) {
    const phase=t*10+i*Math.PI, x=27+i*27, y=1-i*9+Math.round(Math.sin(phase)*2);
    for(let n=0;n<13;n++){
      const fraction=n/12;
      const sag=Math.sin(fraction*Math.PI)*(5+2*Math.cos(phase));
      rect(9+(x+15-9)*fraction,15+(y+8-15)*fraction+sag,4,2,'#6c3c3a');
    }
    if(creatures[skin]){
      const ice=skin==='yeti';
      sprite(birdPixels.slice(7),{K:ice?'#426482':ink,Y:ice?'#afe8ff':'#ffd44c',W:'#fffdeb',O:ice?'#7fb6db':'#ff8749'},x,y,1.5);
      rect(x+1,y+6+Math.round(Math.sin(phase)*3),9,4,ice?'#f3ffff':'#fff1ab');
      if(ice){rect(x+8,y+17,2,4,'#c8f3ff');rect(x+15,y+16,2,3,'#defaff');}
      continue;
    }
    sprite(deer,{B:'#674437',K:'#56373a',Y:'#c58251',R:'#e6434e'},x,y,2);
    for(let leg=0;leg<2;leg++){
      const foot=x+7+leg*9, stride=Math.round(Math.sin(phase+leg*Math.PI)*4);
      rect(foot,y+14,3,4,'#82513c');rect(foot+stride/2,y+17,3,3,'#82513c');
      rect(foot+stride,y+19,4,2,'#493349');
    }
    rect(x+17,y+9,2,4,'#bf304a');rect(x+16,y+12,3,2,'#ffd86a');
  }
  sprite(['KK..............KK','KRG............KGG','KRRKKKKKKKKKKKKGRK',
    '.KRRRRRRRRRRRRRRK.','..KRRHHHHHHRRRRK..','...KRRRRRRRRRRK...',
    '....KKKKKKKKKK....','.....G......G...G.','..GGGGGGGGGGGGGG..'],
    {K:'#582c41',R:'#bd344b',H:'#fa6a56',G:'#eab84d'},-31,7,3);
}
function drawBird(bird,ghost=false,antlers=false,outfit={}){ctx.save();if(ghost)ctx.globalAlpha=.48;ctx.translate(Math.round(bird.x),Math.round(bird.y));ctx.rotate(Math.round(bird.angle*8)/8);const creature=creatures[outfit.skin];
if(creature){
 sprite(creature,fur,-24,-27,3);
 if(outfit.hat!==false)sprite(birdPixels.slice(0,7),{K:ink,R:'#cc3348',W:'#fff9eb'},-24,-44,2.5);
}else sprite(outfit.hat===false?bareBird:birdPixels,{K:ink,R:ghost?'#55a8e8':'#ed4945',W:'#fff9e8',Y:ghost?'#9bf6ec':'#ffd747',O:ghost?'#5dc4e6':'#f26b3e'},-28,-36,3);if(antlers){rect(-20,-54,4,22,'#78482b');rect(-29,-49,13,4,'#78482b');rect(-29,-57,4,12,'#78482b');rect(12,-54,4,22,'#78482b');rect(12,-49,13,4,'#78482b');rect(21,-57,4,12,'#78482b');}if(!creature){let wingY=Math.sin(time*17)>0?0:5;rect(-24,wingY,15,3,ink);rect(-27,wingY+3,18,6,'#fff3aa');rect(-24,wingY+9,12,3,ink);}ctx.restore();if(outfit.sled){ctx.save();ctx.translate(bird.x,bird.y);if(ghost)ctx.globalAlpha=.48;drawSleigh(time,outfit.skin);ctx.restore();}}
function tree(x,y,s=1){ctx.save();ctx.translate(x,y);ctx.scale(s,s);rect(-3,-2,6,14,'#a66e46');for(let i=0;i<4;i++){let w=12+i*12,yy=-66+i*16;rect(-w/2,yy,w,7,'#fffbed');rect(-w/2-5,yy+7,w+10,10,i%2?'#3a9e66':'#55b86c');}rect(-3,-76,6,10,'#ffda58');rect(-6,-73,12,4,'#ffda58');for(let i=0;i<5;i++)rect(-16+i*8,-20-(i%2)*15,4,4,i%2?'#ffdc55':'#ef6052');ctx.restore();}
function candy(c){ctx.save();ctx.globalAlpha=.27;ctx.translate(Math.round(c.x),Math.round(c.y));ctx.rotate(Math.round(c.rot*4)/4);if(c.kind===0)sprite(['RR.....RR','RRWWWWW RR'.replace(' ',''),'..WRRWW..','RRWWWWWRR','RR.....RR'],{R:'#ed5952',W:'#fffdf1'},-13,-7,3);else if(c.kind===1)sprite(['..BBB..','..BWB..','BBBBBBB','..BBB..','..BWB..','.BB.BB.','.B...B.'],{B:'#bc7944',W:'#fff5e1'},-10,-10,3);else sprite(['.WWWW.','WWRRWW','WR..RW','....WW','....RR','....WW','....RR','....WW'],{W:'#fffdf1',R:'#ee5a55'},-9,-12,3);ctx.restore();}
function cloud(x,y){rect(x+18,y,42,10,'#eafff7');rect(x+6,y+10,78,10,'#eafff7');rect(x,y+20,102,13,'#eafff7');rect(x+9,y+33,84,5,'#c7f0f0');}
function background(){rect(0,0,W,H,'#83d6eb');
for(const [y,c] of [[192,'#a0e3ed'],[344,'#c4eeea'],[464,'#ffe6c7']])rect(0,y,W,H-y,c);
for(let x=0;x<W;x+=8){const ridge=8*Math.floor((443+Math.abs((x+64)%208-104)*.74)/8);rect(x,ridge,8,H-ridge,'#b0c6dd');rect(x,ridge,8,16,'#eef4ff');}rect(353,89,36,48,'#ffed92');rect(347,95,48,36,'#ffed92');rect(350,98,42,30,'#fff4b0');rect(359,107,3,6,'#d5a458');rect(377,107,3,6,'#d5a458');rect(365,121,9,3,'#d5a458');for(let i=0;i<4;i++)cloud(((i*158+40-time*6)%(W+150)+W+150)%(W+150)-110,145+(i%3)*63);sweets.forEach(candy);
// Collines en marches et village enneigé, avec parallaxe.
for(let x=0;x<W;x+=8){let yy=Math.round((525+Math.sin(x/85)*28)/8)*8;rect(x,yy,8,H-yy,'#d1f4ef');rect(x,yy,8,8,'#f7fff3');}
for(let i=0;i<7;i++){const x=((i*94-runTime*12)%(W+110)+W+110)%(W+110)-60,yy=554+(i%3)*13;rect(x,yy,50,59,['#eeb5a0','#9dcbc6','#d4c49a'][i%3]);rect(x-4,yy-7,58,9,'#fffdf1');rect(x+8,yy-17,34,10,'#fffdf1');rect(x+7,yy+12,10,13,'#fff4b1');rect(x+30,yy+12,10,13,'#fff4b1');rect(x+20,yy+37,12,22,'#8db5a4');}
for(let i=0;i<8;i++){const x=((i*77-runTime*22)%(W+90)+W+90)%(W+90)-40;tree(x,636,.8+(i%2)*.2);}for(let x=0;x<W;x+=12){const yy=642+Math.round(Math.sin(x/50)*2)*3;rect(x,yy,12,H-yy,'#f8fff0');}}
function pillar(x,y,h,top){x=Math.round(x);y=Math.round(y);h=Math.round(h);if(h<=0)return;rect(x,y,66,h,ink);rect(x+3,y,60,h,'#fffbee');ctx.save();ctx.beginPath();ctx.rect(x+3,y,60,h);ctx.clip();for(let k=-90;k<h+90;k+=42){for(let j=0;j<60;j+=6)rect(x+3+j,y+k+j/2,6,19,'#ed5350');}rect(x+3,y,6,h,'#ffffff');rect(x+57,y,6,h,'#c6b8a3');ctx.restore();const cap=top?y+h-24:y;rect(x-6,cap,78,24,ink);rect(x-3,cap+3,72,18,'#329263');rect(x,cap+3,66,5,'#8ed27b');rect(x+3,cap+12,60,6,'#217951');rect(x-3,top?cap+18:cap+3,72,3,'#fffceb');rect(x+25,cap+6,7,9,'#f25a52');rect(x+36,cap+6,7,9,'#f25a52');rect(x+31,cap+9,6,6,'#ffcf4d');}

function flakes(){for(let i=0;i<60;i++){const x=(i*79+Math.sin(time+i)*9)%480,y=(i*113+time*(10+i%20))%720;rect(x,y,3,3,'#ffffff');}}
return {scene(t,travel=0){time=t;runTime=travel;for(let i=0;i<sweets.length;i++){sweets[i].y=(i*137+t*12)%720;sweets[i].rot=i+t*.1;}background();},
pipe: pillar,bird:drawBird,
ground(){rect(0,FLOOR,480,58,'#e5d4a0');rect(0,FLOOR,480,3,ink);rect(0,FLOOR+3,480,10,'#fffdf0');rect(0,FLOOR+13,480,6,'#8dd2b9');},flakes,
dash(b){for(let i=0;i<7;i++)rect(b.x-80-i%3*12,b.y-20+i*7,25+i%2*12,3,'#f7ffff');},
label(text,x,y,color='#253b35'){ctx.font='bold 12px monospace';ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(text,x,y);},
lobby(t,antlers,outfit={}){time=t;runTime=0;rect(0,0,480,720,'#888dcc');rect(0,140,480,580,'#b2a8d6');rect(0,235,480,485,'#f0c5ba');
for(let i=0;i<20;i++){const x=i*47%480,y=18+i*73%212;rect(x,y,2,6,'#fff2be');rect(x-2,y+2,6,2,'#fff2be');}
for(let i=0;i<12;i++){const x=i*43,y=285+(i%4)*12;rect(x,y,36,130,'#938ab4');rect(x+8,y-9,20,9,'#e9dfee');}
cloud(30,90);cloud(310,150);rect(359,80,34,34,'#fff0a3');
for(let i=0;i<7;i++){const x=i*80-25,y=315+(i%3)*25;rect(x,y,70,250,['#ad536d','#4b8790','#ad7850','#776887','#ba6654','#597c91','#99644f'][i%3]);for(let j=0;j<6;j++){rect(x-8+j*8,y+20-j*5,86-j*16,6,'#fffaf0');}for(let r=0;r<4;r++)for(let c=0;c<2;c++){rect(x+12+c*29,y+42+r*42,17,25,'#395f69');rect(x+15+c*29,y+45+r*42,11,18,'#ffdc83');}rect(x+27,y+211,20,39,'#40595c');for(let k=0;k<7;k++){rect(x+k*10,y+197,10,9,k%2?'#fff2ca':'#cf4b60');rect(x+k*10,y+206,8,3,k%2?'#e4ca98':'#a63250');}}
rect(0,555,480,165,'#e8f7ed');rect(0,567,480,6,'#a1d4d2');for(let i=0;i<5;i++)tree(i*117-10,580,1.1);for(let x=24;x<480;x+=100){rect(x,410,5,170,'#345b58');rect(x-6,398,17,22,'#fff2a3');rect(x-9,395,23,4,'#345b58');}
for(let i=0;i<18;i++){const x=i*28;rect(x,235+Math.round(Math.sin(i/3)*12),5,7,i%3===0?'#f26060':i%3===1?'#ffe682':'#fff');}
ctx.save();ctx.translate(outfit.sled?198:240,468);const scale=outfit.sled?1.9:2.4;ctx.scale(scale,scale);drawBird({x:0,y:Math.sin(t*2)*4,angle:0},false,antlers,outfit);ctx.restore();flakes();}
};}
const maps={...creatures,
coin:['....KKKK....','..KKYYYYKK..','.KYYWWYYYYK.','KYYWYKKYYYYK','KYYWYKYYYYYK','KYYWYKYYYYYK','KYYWYKYYYYYK','.KYYYYYYYYK.','..KKYYYYKK..','....KKKK....'],
life:['..........GG....','..RR..RR..GG....','.RRRRRRRGGGGGG..','RRRRRRRRGGGGGG..','RRRRRRRR..GG....','.RRRRRRR..GG....','..RRRRRRRR......','...RRRRRR.......','....RRRR........','.....RR.........'],
wings:['.NN..........NN.','NWNN........NNWN','NWWN........NWWN','NWWUN......NUWWN','NWWWUN....NUWWWN','.NUWWUN..NUWWUN.','..NUWWUNNUWWUN..','...NWWUNNUWWN...','....NUUNNUUN....','.....NN..NN.....'],
shirt:['.....RRRR....','....RRRRRW...','...WWWWWWW...','....NN.NN....','..RRRRWRRRR..','.RRRRRWRRRRR.','RRRRRRWRRRRRR','RR.RRRGRRR.RR','...RRRWRRR...','...RRRGRRR...','...WWWWWWW...'],
hat:['....RRR....','...RRRRR...','..RRRRRWW..','.RRRRRRWW..','WWWWWWWW...','WWWWWWWW...'],
gear:['....NNNN....','..NNNUUNNN..','.NUUUUUUUUN.','NNUUUNNUUUNN','NUUUN..NUUUN','NUUUN..NUUUN','NNUUUNNUUUNN','.NUUUUUUUUN.','..NNNUUNNN..','....NNNN....'],
remove:['NN......NN','NRN....NRN','.NRN..NRN.','..NRNNRN..','...NRRN...','...NRRN...','..NRNNRN..','.NRN..NRN.','NRN....NRN','NN......NN'],
sled:['...........GG..','RR.........GR..','RRR.......GRR..','.RRRRRRRRRRR...','..RWWWWWWWR....','...RRRRRRR.....','....G...G....G.','..GGGGGGGGGGG..'],
dash:['........KKKK....','.......KBBBBK...','WWWW...KBBBBK...','.......KBBBBK...','..WWW..KBBBBKK..','.......KBBBBBBK.','WWWW...KBBBBBBK.','.......KKKKKKKK.','........YYYYYY..'],
check:['..........GG','.........GG.','........GG..','GG.....GG...','.GG...GG....','..GG.GG.....','...GGG......','....G.......'],
antlers:['.B........B.','.B........B.','BB.B....B.BB','.BBB....BBB.','...B....B...','...B....B...','...BBBBBB...']
};
export function icon(canvas,type){const map=maps[type]||maps.coin,c=canvas.getContext('2d');canvas.width=48;canvas.height=48;c.clearRect(0,0,48,48);const palette=creatures[type]?fur:{N:'#36416b',U:'#92c4df',K:'#304137',Y:'#ffd045',W:'#fffbea',R:'#ec514d',G:'#38bb69',B:'#925c38'},s=Math.floor(42/Math.max(map.length,...map.map(r=>r.length))),left=Math.floor((48-map[0].length*s)/2),top=Math.floor((48-map.length*s)/2);map.forEach((row,y)=>[...row].forEach((v,x)=>{if(palette[v]){c.fillStyle=palette[v];c.fillRect(left+x*s,top+y*s,s,s);}}));}
