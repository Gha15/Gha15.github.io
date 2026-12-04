/* =====================================================================
   Matix Path Runner (1.2.2) — the "🎮 Let's play" game of Math Learn.
   One game, dressed up for each unit: the owl runs along a themed path,
   gates come with three answer doors, move up or down to run through the
   right one. 10 gates, then a little boss. Questions come from the course's
   own question maker (MXML5), at the chapter's level.
     W.mxRunner.start({topic:'frac', L:2, onDone:function(res){...}})
     res = {right, total, hearts, won}   (onDone(null) if you quit)
   ===================================================================== */
(function(){
'use strict';
var W=window,D=document;
function T(s){try{return typeof W.tr==='function'?W.tr(s):s;}catch(e){return s;}}
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}return a;}

var THEMES={
  arith:{name:'Number Jungle',sky:['#0f5132','#1f8a55'],ground:'#5b3a1e',deco:['🌴','🌿','🦜','🍌'],boss:'🦍',door:'#22c55e'},
  frac:{name:'Pizza Land',sky:['#7c2d12','#f97316'],ground:'#92400e',deco:['🍕','🧀','🍅','🫒'],boss:'👨‍🍳',door:'#f59e0b'},
  dec:{name:'Market Street',sky:['#134e4a','#14b8a6'],ground:'#44403c',deco:['🏪','💰','🛒','🏷️'],boss:'🤑',door:'#10b981'},
  neg:{name:'Frozen Lake',sky:['#0c4a6e','#38bdf8'],ground:'#e0f2fe',deco:['❄️','⛄','🐧','🧊'],boss:'🥶',door:'#0ea5e9'},
  ops:{name:'Puzzle Temple',sky:['#3b0764','#8b5cf6'],ground:'#4c1d95',deco:['🧩','🏛️','🗿','🔮'],boss:'🐉',door:'#a78bfa'},
  alg:{name:'Castle of X',sky:['#1e1b4b','#6366f1'],ground:'#374151',deco:['🏰','🗝️','🛡️','🚩'],boss:'🧙',door:'#818cf8'},
  geo:{name:'Shape City',sky:['#042f2e','#2dd4bf'],ground:'#334155',deco:['🏙️','🔺','🟦','⚪'],boss:'🤖',door:'#14b8a6'},
  pow:{name:'Volcano Peak',sky:['#450a0a','#ef4444'],ground:'#292524',deco:['🌋','🔥','⚡','🪨'],boss:'👹',door:'#f97316'},
  stat:{name:'Space Station',sky:['#020617','#4338ca'],ground:'#1e293b',deco:['🚀','🛰️','🪐','⭐'],boss:'👾',door:'#60a5fa'}
};
var GATES=10,BOSS=3,HEARTS=3,X0=18; /* runner sits at 18% of the width */

/* three answer choices for a question from the course's question maker */
function choices(q){
  if(q.ch&&q.ch.length>=3){
    var wrong=shuffle(q.ch.filter(function(c){return !W.MXML5.same(c,q.a);})).slice(0,2);
    if(wrong.length===2)return shuffle([q.a].concat(wrong));
  }
  var a=String(q.a),out=[a],m=a.match(/^(-?\d+)\/(\d+)$/),n=parseFloat(a);
  function add(x){x=String(x);if(out.indexOf(x)<0&&!W.MXML5.same(x,a))out.push(x);}
  if(m){var t=+m[1],b=+m[2];add((t+1)+'/'+b);add(Math.max(1,t-1)+'/'+b);add(t+'/'+(b+1));add(b+'/'+Math.max(1,t));}
  else if(!isNaN(n)&&/^-?\d*\.?\d+$/.test(a.trim())){
    var dec=(a.split('.')[1]||'').length,f=function(x){return dec?x.toFixed(dec):String(Math.round(x));};
    [1,-1,2,10,-10,n*2-n,-n].forEach(function(d,i){if(out.length<3)add(i===5?f(n*2):(i===6?f(-n):f(n+d)));});
  }
  var k=0;while(out.length<3&&k<6){add(a+' ');k++;} /* very rare: fall back to near-duplicates */
  return shuffle(out.slice(0,3));
}

function start(opt){
  opt=opt||{};
  if(!W.MXML5){if(opt.onDone)opt.onDone(null);return;}
  var topic=THEMES[opt.topic]?opt.topic:'arith',th=THEMES[topic],L=Math.max(1,Math.min(3,opt.L||1));
  var tp=(W.MXML5.BY&&W.MXML5.BY[topic])||{emoji:'🔢',name:topic};
  stop();
  var ov=D.createElement('div');ov.id='mxrnOv';ov.className='mxrn';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label',T(th.name));
  ov.style.setProperty('--sky1',th.sky[0]);ov.style.setProperty('--sky2',th.sky[1]);ov.style.setProperty('--ground',th.ground);ov.style.setProperty('--door',th.door);
  ov.innerHTML='<div class="mxrn-deco" aria-hidden="true">'+th.deco.concat(th.deco).map(function(e,i){return '<span style="left:'+(i*13+4)+'%;top:'+(8+(i*37)%28)+'%;animation-delay:-'+(i*1.7)+'s">'+e+'</span>';}).join('')+'</div>'
    +'<div class="mxrn-top"><button type="button" class="mxrn-x" id="mxrnX" aria-label="'+E(T('Quit'))+'">✕</button>'
    +'<div class="mxrn-tt"><b>'+tp.emoji+' '+E(T(th.name))+'</b><small id="mxrnStep"></small></div>'
    +'<div class="mxrn-hp" id="mxrnHp" aria-label="'+E(T('Hearts'))+'"></div><div class="mxrn-sc">⭐ <b id="mxrnSc">0</b></div></div>'
    +'<div class="mxrn-q" id="mxrnQ" aria-live="polite"></div>'
    +'<div class="mxrn-track" id="mxrnTrack"><div class="mxrn-lane" data-l="0"></div><div class="mxrn-lane" data-l="1"></div><div class="mxrn-lane" data-l="2"></div>'
    +'<div class="mxrn-gate" id="mxrnGate"></div><div class="mxrn-boss" id="mxrnBoss" hidden>'+th.boss+'</div><div class="mxrn-me" id="mxrnMe">'+(function(){var a=W.mxGameAvatar?W.mxGameAvatar():{e:'🦉'};return a.html?a.html:(a.img?'<img src="'+E(a.img)+'" alt="" style="width:1.3em;height:1.3em;border-radius:50%;object-fit:cover">':E(a.e||'🦉'));})()+'</div></div>'
    +'<div class="mxrn-help">'+E(T('Tap a lane (or use ↑ ↓) to run through the right answer.'))+'</div>'
    +'<div class="mxrn-msg" id="mxrnMsg" hidden></div>';
  D.body.appendChild(ov);D.body.classList.add('mxrn-on');

  var S={ov:ov,lane:1,gate:0,boss:0,hearts:HEARTS,score:0,right:0,total:0,q:null,ch:[],t0:0,dur:7000,raf:0,done:false,seen:{},onDone:opt.onDone};
  R=S;
  function $(id){return D.getElementById(id);}
  function paintHp(){$('mxrnHp').textContent='❤️'.repeat(S.hearts)+'🤍'.repeat(HEARTS-S.hearts);}
  function setLane(l){S.lane=Math.max(0,Math.min(2,l));$('mxrnMe').style.top=(S.lane*33.33+16.66)+'%';}
  function nextQ(){
    var inBoss=S.gate>=GATES,lvl=inBoss?Math.min(3,L+1):L;
    S.q=W.MXML5.makeFresh(topic,lvl,S.seen);S.ch=choices(S.q);
    $('mxrnQ').innerHTML='<span class="p">'+(S.q.p||'')+'</span> <span class="b">'+(S.q.q||'')+'</span>';
    $('mxrnStep').textContent=inBoss?('👑 '+T('Boss')+' '+(S.boss+1)+' / '+BOSS):(T('Gate')+' '+(S.gate+1)+' / '+GATES);
    $('mxrnBoss').hidden=!inBoss;
    var g=$('mxrnGate');g.className='mxrn-gate';
    g.innerHTML=S.ch.map(function(c,i){return '<div class="mxrn-door" data-i="'+i+'" style="top:'+(i*33.33)+'%">'+E(c)+'</div>';}).join('');
    S.dur=Math.max(3800,(inBoss?5200:7600)-S.gate*260);S.t0=performance.now();
  }
  function flash(html,cls){var m=$('mxrnMsg');m.className='mxrn-msg '+cls;m.innerHTML=html;m.hidden=false;clearTimeout(S.mt);S.mt=setTimeout(function(){m.hidden=true;},1300);}
  function judge(){
    var pick=S.ch[S.lane],ok=W.MXML5.same(pick,S.q.a);S.total++;
    var g=$('mxrnGate');
    if(ok){S.right++;S.score+=S.gate>=GATES?25:10;g.classList.add('ok');flash('✅ '+E(T('Yes!'))+' +'+(S.gate>=GATES?25:10),'ok');if(S.gate>=GATES)S.boss++;}
    else{S.hearts--;g.classList.add('no');paintHp();flash('❌ '+E(T('It was'))+' <b>'+E(S.q.a)+'</b>','no');}
    $('mxrnSc').textContent=S.score;
    S.gate++;
    if(S.hearts<=0)return setTimeout(function(){end(false);},900);
    if(S.boss>=BOSS)return setTimeout(function(){end(true);},900);
    if(S.gate>=GATES+BOSS+4)return setTimeout(function(){end(S.boss>=BOSS);},900); /* boss gets a few extra tries, then the run ends */
    setTimeout(function(){if(!S.done)nextQ();},700);S.t0=Infinity;
  }
  function loop(now){
    if(S.done)return;
    var p=(now-S.t0)/S.dur; /* 0 → gate at the right edge, 1 → gate reaches the owl */
    var x=100-(100-X0)*Math.max(0,Math.min(1.08,p));
    var g=$('mxrnGate');if(g)g.style.left=x+'%';
    if(p>=1&&S.t0!==Infinity){S.t0=Infinity;judge();}
    S.raf=requestAnimationFrame(loop);
  }
  function end(won){
    S.done=true;cancelAnimationFrame(S.raf);
    var stars=won?(S.hearts>=3?3:S.hearts===2?2:1):0;
    $('mxrnGate').innerHTML='';
    var card=D.createElement('div');card.className='mxrn-end';
    card.innerHTML='<div class="mxrn-big">'+(won?th.boss+' 💥':'💔')+'</div><h2>'+E(won?T('You beat the boss!'):T('Out of hearts!'))+'</h2>'
      +'<p>'+(won?'⭐'.repeat(stars)+'<span class="dim">'+'⭐'.repeat(3-stars)+'</span>':'')+'</p>'
      +'<p>'+S.right+' / '+S.total+' '+E(T('right'))+' · ⭐ '+S.score+'</p>'
      +'<div class="mxrn-bt"><button type="button" class="mxrn-b pri" id="mxrnAgain">↻ '+E(T('Play again'))+'</button><button type="button" class="mxrn-b" id="mxrnOk">'+E(T('Done'))+'</button></div>';
    ov.appendChild(card);
    if(won&&stars===3&&typeof W.lxConfetti==='function'){try{W.lxConfetti();}catch(e){}}
    var res={right:S.right,total:S.total,hearts:S.hearts,won:won,score:S.score};
    $('mxrnAgain').onclick=function(){var f=S.onDone;S.onDone=null;close();start({topic:topic,L:L,onDone:f});};
    $('mxrnOk').onclick=function(){var f=S.onDone;S.onDone=null;close();if(f)f(res);};
    try{$('mxrnOk').focus();}catch(e){}
  }
  $('mxrnX').onclick=function(){var f=S.onDone;S.onDone=null;close();if(f)f(null);};
  $('mxrnTrack').addEventListener('pointerdown',function(e){var r=this.getBoundingClientRect();setLane(Math.floor((e.clientY-r.top)/(r.height/3)));});
  ov.addEventListener('keydown',function(e){
    if(e.key==='ArrowUp'||e.key==='w'){setLane(S.lane-1);e.preventDefault();}
    else if(e.key==='ArrowDown'||e.key==='s'){setLane(S.lane+1);e.preventDefault();}
    else if(e.key==='Escape')$('mxrnX').click();
  });
  ov.tabIndex=-1;try{ov.focus();}catch(e){}
  paintHp();setLane(1);nextQ();S.raf=requestAnimationFrame(loop);
}
var R=null;
function close(){if(!R)return;R.done=true;cancelAnimationFrame(R.raf);clearTimeout(R.mt);if(R.ov&&R.ov.parentNode)R.ov.remove();D.body.classList.remove('mxrn-on');R=null;}
function stop(){close();}

var css=D.createElement('style');
css.textContent='body.mxrn-on{overflow:hidden}'
 +'.mxrn{position:fixed;inset:0;z-index:100002;display:flex;flex-direction:column;color:#fff;font-family:inherit;outline:none;overflow:hidden;'
 +'background:linear-gradient(180deg,var(--sky1),var(--sky2) 70%,var(--ground) 70%);padding:calc(8px + env(safe-area-inset-top,0px)) 12px calc(10px + env(safe-area-inset-bottom,0px))}'
 +'.mxrn-deco span{position:absolute;font-size:2rem;opacity:.35;animation:mxrnDrift 9s linear infinite}'
 +'@keyframes mxrnDrift{from{transform:translateX(30vw)}to{transform:translateX(-40vw)}}'
 +'.mxrn-top{position:relative;display:flex;align-items:center;gap:10px}'
 +'.mxrn-x{width:44px;height:44px;border-radius:50%;border:0;background:rgba(0,0,0,.3);color:#fff;font-size:1.1rem;cursor:pointer}'
 +'.mxrn-tt{flex:1;display:flex;flex-direction:column;min-width:0}.mxrn-tt small{opacity:.85}'
 +'.mxrn-hp{font-size:1.1rem;letter-spacing:2px}.mxrn-sc{font-weight:800;background:rgba(0,0,0,.3);padding:6px 12px;border-radius:99px}'
 +'.mxrn-q{position:relative;margin:12px auto 8px;max-width:720px;width:100%;text-align:center;background:rgba(255,255,255,.95);color:#14151a;border-radius:18px;padding:12px 16px;font-weight:900;font-size:clamp(1.15rem,4.4vw,1.8rem);box-shadow:0 8px 0 rgba(0,0,0,.2)}'
 +'.mxrn-q .p{display:block;font-size:.65em;font-weight:700;opacity:.7}'
 +'.mxrn-track{position:relative;flex:1;min-height:220px;margin-top:6px;touch-action:none;cursor:pointer}'
 +'.mxrn-lane{position:absolute;left:0;right:0;height:33.33%;border-top:2px dashed rgba(255,255,255,.25)}.mxrn-lane[data-l="0"]{top:0;border:0}.mxrn-lane[data-l="1"]{top:33.33%}.mxrn-lane[data-l="2"]{top:66.66%}'
 +'.mxrn-me{position:absolute;left:'+X0+'%;transform:translate(-50%,-50%);font-size:clamp(2.6rem,9vw,4rem);transition:top .18s ease;animation:mxrnBob .4s ease-in-out infinite alternate;filter:drop-shadow(0 6px 4px rgba(0,0,0,.35))}'
 +'@keyframes mxrnBob{to{margin-top:-8px}}'
 +'.mxrn-gate{position:absolute;top:0;bottom:0;width:min(30vw,190px);transform:translateX(-50%)}'
 +'.mxrn-door{position:absolute;left:0;right:0;height:30%;margin-top:1.5%;display:flex;align-items:center;justify-content:center;border-radius:16px;background:var(--door);border:3px solid rgba(255,255,255,.8);font-weight:900;font-size:clamp(1.05rem,4vw,1.6rem);text-shadow:0 2px 2px rgba(0,0,0,.35);box-shadow:0 6px 0 rgba(0,0,0,.25);overflow-wrap:anywhere;padding:0 6px;text-align:center}'
 +'.mxrn-gate.ok .mxrn-door{opacity:.25}.mxrn-gate.no .mxrn-door{filter:grayscale(1)}'
 +'.mxrn-boss{position:absolute;right:2%;top:50%;transform:translateY(-50%);font-size:clamp(3.5rem,14vw,6rem);animation:mxrnBob .6s ease-in-out infinite alternate}'
 +'.mxrn-help{position:relative;text-align:center;opacity:.9;font-size:.9rem;margin-top:6px;text-shadow:0 1px 3px rgba(0,0,0,.75)}'
 +'.mxrn-msg{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);padding:12px 20px;border-radius:16px;font-weight:900;font-size:1.3rem;background:rgba(0,0,0,.75)}.mxrn-msg.ok{color:#86efac}.mxrn-msg.no{color:#fecaca}'
 +'.mxrn-end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;background:rgba(0,0,0,.6);padding:20px}'
 +'.mxrn-big{font-size:4rem}.mxrn-end .dim{opacity:.3}.mxrn-bt{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:8px}'
 +'.mxrn-b{min-height:48px;padding:0 22px;border-radius:999px;border:2px solid #fff;background:transparent;color:#fff;font:inherit;font-weight:800;cursor:pointer}.mxrn-b.pri{background:#fff;color:#14151a}';
D.head.appendChild(css);
if(W.trAdd)W.trAdd({'Number Jungle':'Jungle des nombres','Pizza Land':'Pays des pizzas','Market Street':'Rue du marché','Frozen Lake':'Lac gelé','Puzzle Temple':'Temple des énigmes',
  'Castle of X':'Château de X','Shape City':'Ville des formes','Volcano Peak':'Pic du volcan','Space Station':'Station spatiale','Quit':'Quitter','Hearts':'Cœurs',
  'Tap a lane (or use ↑ ↓) to run through the right answer.':'Touche une voie (ou ↑ ↓) pour passer par la bonne réponse.','Boss':'Boss','Gate':'Porte','Yes!':'Oui !','It was':'C’était',
  'You beat the boss!':'Tu as battu le boss !','Out of hearts!':'Plus de cœurs !','right':'justes','Play again':'Rejouer','Done':'Fini'});
W.mxRunner={start:start,stop:stop,themes:THEMES};
})();
