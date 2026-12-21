/* =====================================================================
   Matix unit games (1.2.2) — every Math Learn unit has its own game.
   🔢 Banana Catch · 🍕 Pizza Maker · 💯 Cash Register · 🌡️ Thermometer
   🧩 Path Runner (matix-runner.js) · 🔍 Balance Scale · 📐 Grid Builder
   ⚡ Lava Jump · 📊 Asteroid Blaster
   Same rules everywhere: 10 rounds, 3 hearts, stars for hearts left.
   W.mxRunner.start({topic, L, onDone}) picks the unit's game.
   ===================================================================== */
(function(){
'use strict';
var W=window,D=document;
if(!W.mxRunner)return;
var IMGB=W.MX_IMG||'arcade/img/';
/* 1.3.1: Matix's own pictures instead of emojis. Every emoji the games use has a drawing in arcade/img/story/
   (made by tools/make-story-art.py on the website) or uses existing arcade art. A watcher swaps any emoji
   that ends up in a game screen, story scene or end card for its picture. */
var EMO={'☀️':'sun','☁️':'cloud','☄️':'comet','⚖️':'scale','⚡':'bolt','⚪':'pearl','⛄':'snowman','⛷️':'skier','⛽':'fuel','✂️':'scissors','✅':'ok','✦':'sparkle','✨':'sparkle',
  '❄️':'snow','❌':'no','❤️':'heart','⭐':'star','⭕':'ring','⏱️':'stopwatch','🌋':'volcano','🌙':'moon','🌡️':'thermo','🌩️':'storm','🌬️':'wind','🌳':'tree','🌴':'palm','🌿':'leaf',
  '🍅':'tomato','🍌':'banana','🍎':'apple','🍕':'pizza','🍫':'choc','🎈':'balloon','🎣':'rod','🎮':'gamepad','🏆':'trophy','🏔️':'mountain','🏗️':'crane','🏙️':'city','🏛️':'temple',
  '🏝️':'island','🏠':'house','🏢':'office','🏪':'shop','🏰':'castle.png','🏴‍☠️':'pirateflag','🏷️':'tag','🐉':'dragon','🐍':'snake','🐒':'monkey','🐟':'fish','🐠':'tropfish','🐧':'penguin',
  '👑':'crown','👨‍🍳':'chef','👹':'ogre','👾':'alien','💎':'gem.png','💔':'heartbreak','💣':'bomb.png','💥':'boom','💯':'hundred','💰':'moneybag','📊':'chart','📏':'ruler','📐':'setsquare',
  '📒':'notebook','🔍':'magnifier','🔒':'lock','🔢':'numbers','🔥':'fire','🔮':'crystal','🔺':'triangle','🖍️':'crayon','🗝️':'key','🗿':'moai','🚀':'rocket','🚩':'flag','🛒':'cart',
  '🛡️':'shield','🛰️':'satellite','🟦':'bluesquare','🤍':'heartoff','🤑':'rich','🤖':'robot','🥖':'bread','🥛':'milk','🥶':'cold','🦇':'bat','🦉':'owl','🦍':'gorilla','🦜':'parrot',
  '🧀':'cheese','🧃':'juice','🧊':'ice','🧍':'person','🧑‍💼':'mayor','🧙':'wizard','🧩':'puzzle','🧺':'basket','🧾':'receipt','🪐':'planet','🪨':'rock','🫒':'olive','🧭':'magnifier'};
Object.keys(EMO).forEach(function(k){var b=k.replace(/\uFE0F/g,'');if(b!==k&&!EMO[b])EMO[b]=EMO[k];});
var EMO_RE=new RegExp(Object.keys(EMO).sort(function(a,b){return b.length-a.length;}).map(function(k){return k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}).join('|')+'|\uFE0F','g');
function emoSrc(e){var n=EMO[e]||EMO[String(e).replace(/\uFE0F/g,'')];return n?IMGB+(n.indexOf('.')>0?n:'story/'+n+'.png'):'';}
function emoHtml(s){return String(s).replace(EMO_RE,function(m){var u=emoSrc(m);return u?'<img class="mx-e" alt="" draggable="false" src="'+u+'">':'';});}
function emoNode(root){
  var w=D.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),list=[],n;
  while((n=w.nextNode())){EMO_RE.lastIndex=0;if(EMO_RE.test(n.nodeValue))list.push(n);}
  list.forEach(function(t){if(!t.parentNode)return;var sp=D.createElement('span');sp.className='mx-et';sp.innerHTML=emoHtml(t.nodeValue.replace(/[&<>]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c];}));
    var f=D.createDocumentFragment();while(sp.firstChild)f.appendChild(sp.firstChild);t.parentNode.replaceChild(f,t);});
}
if(W.MutationObserver&&!W.mxEmoWatch){W.mxEmoWatch=new MutationObserver(function(ms){ms.forEach(function(m){
    var el=m.target.nodeType===3?m.target.parentNode:m.target;if(!el||!el.closest||!el.closest('.mxrn'))return;
    if(m.type==='characterData')emoNode(el);else m.addedNodes.forEach(function(a){if(a.nodeType===3)emoNode(el);else if(a.nodeType===1)emoNode(a);});});});
  W.mxEmoWatch.observe(D.documentElement,{childList:true,subtree:true,characterData:true});}
var RUN=W.mxRunner.start,THEMES=W.mxRunner.themes,ROUNDS=10,HEARTS=3;
function T(s){try{return typeof W.tr==='function'?W.tr(s):s;}catch(e){return s;}}
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ri(a,b){return a+Math.floor(Math.random()*(b-a+1));}
function pick(a){return a[Math.floor(Math.random()*a.length)];}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}return a;}
function same(a,b){return W.MXML5?W.MXML5.same(a,b):String(a)===String(b);}
function money(x){return (Math.round(x*100)/100).toFixed(2);}

/* answer choices for a question from the course's question maker (n choices, right one at a random spot) */
function choices(q,n){
  n=n||3;var out=[String(q.a)];
  function add(x){x=String(x);if(out.length<n&&out.every(function(o){return !same(o,x);}))out.push(x);}
  (q.ch||[]).forEach(function(c){if(!same(c,q.a))add(c);});
  var a=String(q.a),m=a.match(/^(-?\d+)\/(\d+)$/),v=parseFloat(a);
  if(m){add((+m[1]+1)+'/'+m[2]);add(Math.max(1,+m[1]-1)+'/'+m[2]);add(m[1]+'/'+(+m[2]+1));}
  else if(!isNaN(v)){var d=(a.split('.')[1]||'').length,f=function(x){return d?x.toFixed(d):String(Math.round(x));};[1,-1,2,-2,10,v,-v].forEach(function(k,i){add(i===5?f(v*2):i===6?f(-v):f(v+k));});}
  return shuffle(out);
}

/* ---------- the shared game frame: top bar, question, stage, hearts, end screen ---------- */
function frame(opt,topic,game,help){
  var th=THEMES[topic],tp=(W.MXML5&&W.MXML5.BY[topic])||{emoji:''};
  close();
  var ov=D.createElement('div');ov.id='mxrnOv';ov.className='mxrn mxtg mxtg-'+game.id;ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label',T(game.name));
  ov.style.setProperty('--sky1',th.sky[0]);ov.style.setProperty('--sky2',th.sky[1]);ov.style.setProperty('--ground',th.ground);ov.style.setProperty('--door',th.door);
  ov.innerHTML='<div class="mxrn-deco" aria-hidden="true">'+th.deco.concat(th.deco).map(function(e,i){return '<span style="left:'+(i*13+4)+'%;top:'+(8+(i*37)%28)+'%;animation-delay:-'+(i*1.7)+'s">'+e+'</span>';}).join('')+'</div>'
    +'<div class="mxrn-top"><button type="button" class="mxrn-x" id="tgX" aria-label="'+E(T('Quit'))+'">✕</button>'
    +'<div class="mxrn-tt"><b>'+game.icon+' '+E(T(game.name))+'</b><small id="tgStep">'+tp.emoji+' '+E(T(th.name))+'</small></div>'
    +'<div class="mxrn-hp" id="tgHp"></div><div class="mxrn-sc">⭐ <b id="tgSc">0</b></div></div>'
    +'<div class="mxrn-q" id="tgQ" aria-live="polite"></div><div class="mxtg-stage" id="tgStage"></div>'
    +'<div class="mxrn-help">'+E(T(help))+'</div><div class="mxrn-msg" id="tgMsg" hidden></div>';
  if(ART[game.id]){var bg=bgOf(game.id);ov.style.background='linear-gradient(rgba(0,0,0,.2),rgba(0,0,0,.4)),url('+IMGB+bg+') center/cover';ov.dataset.art=bg;}
  D.body.appendChild(ov);D.body.classList.add('mxrn-on');ov.tabIndex=-1;try{ov.focus();}catch(e){}
  var G={ov:ov,stage:ov.querySelector('#tgStage'),round:0,hearts:HEARTS,score:0,right:0,busy:false,timers:[],raf:0,done:false,onDone:opt.onDone,L:Math.max(1,Math.min(3,opt.L||1)),topic:topic};
  CUR=G;
  G.$=function(id){return ov.querySelector('#'+id);};
  G.later=function(f,ms){var t=setTimeout(function(){if(!G.done)f();},ms);G.timers.push(t);return t;};
  G.q=function(html){G.$('tgQ').innerHTML=html;};
  function paint(){G.$('tgHp').textContent='❤️'.repeat(G.hearts)+'🤍'.repeat(HEARTS-G.hearts);G.$('tgSc').textContent=G.score;G.$('tgStep').textContent=T('Round')+' '+Math.min(G.round+1,ROUNDS)+' / '+ROUNDS;}
  function flash(html,cls){var m=G.$('tgMsg');m.className='mxrn-msg '+cls;m.innerHTML=html;m.hidden=false;G.later(function(){m.hidden=true;},1300);}
  /* every game calls this once per round */
  G.answer=function(ok,rightText){
    if(G.busy||G.done)return;G.busy=true;cancelAnimationFrame(G.raf);
    if(ok){G.right++;G.score+=10+G.L*5;flash('✅ '+E(T('Yes!'))+' +'+(10+G.L*5),'ok');}
    else{G.hearts--;flash('❌ '+E(T('It was'))+' <b>'+E(rightText)+'</b>','no');}
    if(G.me){G.me.classList.remove('hop','oops');void G.me.offsetWidth;G.me.classList.add(ok?'hop':'oops');}
    G.round++;paint();
    G.later(function(){
      G.busy=false;
      if(G.hearts<=0)return end(false);
      if(G.round>=ROUNDS)return end(true);
      next();
    },ok?850:1500);
  };
  function next(){G.stage.innerHTML='';G.stage.onpointerdown=G.stage.onpointermove=null;G.key=null;game.round(G);}
  function end(won){
    G.done=true;cancelAnimationFrame(G.raf);G.timers.forEach(clearTimeout);
    var stars=won?(G.hearts>=3?3:G.hearts===2?2:1):0;
    var card=D.createElement('div');card.className='mxrn-end';
    card.innerHTML='<div class="mxrn-big">'+(won?game.icon+' 🏆':'💔')+'</div><h2>'+E(won?T('You won!'):T('Out of hearts!'))+'</h2>'
      +'<p>'+(won?'⭐'.repeat(stars)+'<span class="dim">'+'⭐'.repeat(3-stars)+'</span>':'')+'</p><p>'+G.right+' / '+G.round+' '+E(T('right'))+' · ⭐ '+G.score+'</p>'
      +'<div class="mxrn-bt"><button type="button" class="mxrn-b pri" id="tgAgain">↻ '+E(T('Play again'))+'</button><button type="button" class="mxrn-b" id="tgOk">'+E(T('Done'))+'</button></div>';
    ov.appendChild(card);
    if(won&&stars===3&&typeof W.lxConfetti==='function'){try{W.lxConfetti();}catch(e){}}
    var res={right:G.right,total:G.round,hearts:G.hearts,won:won,score:G.score};
    G.$('tgAgain').onclick=function(){var f=G.onDone;G.onDone=null;start({topic:topic,L:G.L,onDone:f});};
    G.$('tgOk').onclick=function(){var f=G.onDone;G.onDone=null;close();if(f)f(res);};
    try{G.$('tgOk').focus();}catch(e){}
  }
  G.$('tgX').onclick=function(){var f=G.onDone;G.onDone=null;close();if(f)f(null);};
  ov.addEventListener('keydown',function(e){if(e.key==='Escape')G.$('tgX').click();else if(G.key)G.key(e);});
  paint();
  /* the player's own avatar (from My User), reacting to every answer */
  G.me=D.createElement('div');G.me.className='tg-me';var av=W.mxGameAvatar?W.mxGameAvatar():{e:'🦉'};
  if(av.html){G.me.innerHTML=av.html;G.me.style.background='none';G.me.style.boxShadow='none';}else if(av.img)G.me.style.backgroundImage='url('+av.img+')';else G.me.textContent=av.e||'🦉';
  ov.appendChild(G.me);
  var lore=LORE[game.id];
  if(lore)playScenes(G,game.id,lore,next);else next();
  return G;
}
var CUR=null;
function close(){if(!CUR)return;var G=CUR;CUR=null;G.done=true;cancelAnimationFrame(G.raf);G.timers.forEach(clearTimeout);if(G.ov.parentNode)G.ov.remove();D.body.classList.remove('mxrn-on');}
function qHtml(q){return '<span class="p">'+(q.p||'')+'</span> <span class="b">'+(q.q||'')+'</span>';}
function gen(G){return W.MXML5.makeFresh(G.topic,G.L,G.seen||(G.seen={}));}

/* ---------- 🔢 Banana Catch: catch the falling right answer in the basket ---------- */
var CATCH={id:'catch',icon:'🐒',name:'Banana Catch',help:'Drag or tap to move the basket, or use ← →. Catch the right answer!',round:function(G){
  var q=gen(G),ch=choices(q,3),xs=shuffle([18,50,82]),bx=50,y=-12,t0=performance.now(),dur=Math.max(3800,7000-G.round*250);
  G.q(qHtml(q));
  G.stage.innerHTML=ch.map(function(c,i){return '<div class="tg-fall" style="left:'+xs[i]+'%"><span>🍌</span><b>'+E(c)+'</b></div>';}).join('')+'<div class="tg-basket" id="tgBasket">🧺</div>';
  var items=[].slice.call(G.stage.querySelectorAll('.tg-fall')),bk=G.$('tgBasket');
  function setB(x){bx=Math.max(8,Math.min(92,x));bk.style.left=bx+'%';}
  function fromEvent(e){var r=G.stage.getBoundingClientRect();setB((e.clientX-r.left)/r.width*100);}
  G.stage.onpointerdown=fromEvent;G.stage.onpointermove=function(e){if(e.buttons||e.pointerType==='touch')fromEvent(e);};
  G.key=function(e){if(e.key==='ArrowLeft'){setB(bx-12);e.preventDefault();}if(e.key==='ArrowRight'){setB(bx+12);e.preventDefault();}};
  setB(50);
  (function fall(now){
    y=-12+((now-t0)/dur)*90;
    items.forEach(function(it){it.style.top=y+'%';});
    if(y>=74){
      var best=-1,dist=99;xs.forEach(function(x,i){var d=Math.abs(x-bx);if(d<dist){dist=d;best=i;}});
      if(dist<=16){items[best].classList.add('got');G.answer(same(ch[best],q.a),q.a);}
      else G.answer(false,q.a);
      return;
    }
    G.raf=requestAnimationFrame(fall);
  })(t0);
}};

/* ---------- 🍕 Pizza Maker: top exactly the fraction asked ---------- */
var PIZZA={id:'pizza',icon:'🍕',name:'Pizza Maker',help:'Tap slices to add toppings, then serve the pizza.',round:function(G){
  var d,n,k=1,ask;
  if(G.L===1){d=pick([2,3,4,6,8]);n=ri(1,d-1);ask=T('Put toppings on')+' <b>'+n+'/'+d+'</b> '+T('of the pizza');}
  else if(G.L===2){d=pick([2,3,4]);n=ri(1,d-1);k=pick([2,3]);ask=T('This pizza has')+' '+(d*k)+' '+T('slices. Top')+' <b>'+n+'/'+d+'</b> '+T('of it');}
  else{d=pick([4,6,8]);var a=ri(1,d-2),b=ri(1,d-1-a);n=a+b;ask=T('Top')+' <b>'+a+'/'+d+' + '+b+'/'+d+'</b> '+T('of the pizza');}
  var slices=d*k,need=n*k,on={};
  G.q('🍕 '+ask);
  var svg='<svg viewBox="0 0 200 200" class="tg-pizza"><circle cx="100" cy="100" r="96" fill="#b45309"/>';
  for(var i=0;i<slices;i++){
    var a0=i/slices*2*Math.PI-Math.PI/2,a1=(i+1)/slices*2*Math.PI-Math.PI/2,big=(a1-a0)>Math.PI?1:0;
    var x0=100+88*Math.cos(a0),y0=100+88*Math.sin(a0),x1=100+88*Math.cos(a1),y1=100+88*Math.sin(a1),am=(a0+a1)/2;
    svg+='<g class="tg-slice" data-i="'+i+'"><path d="M100,100 L'+x0.toFixed(1)+','+y0.toFixed(1)+' A88,88 0 '+big+',1 '+x1.toFixed(1)+','+y1.toFixed(1)+' Z"/><text x="'+(100+55*Math.cos(am)).toFixed(1)+'" y="'+(100+55*Math.sin(am)+7).toFixed(1)+'" text-anchor="middle">🍅</text></g>';
  }
  svg+='</svg>';
  G.stage.innerHTML='<div class="tg-col">'+svg+'<div class="tg-count" id="tgCnt">0 / '+slices+'</div><button type="button" class="mxrn-b pri" id="tgServe">🍕 '+E(T('Serve!'))+'</button></div>';
  G.stage.querySelectorAll('.tg-slice').forEach(function(s){s.onclick=function(){var i=s.getAttribute('data-i');on[i]=!on[i];s.classList.toggle('on',on[i]);G.$('tgCnt').textContent=Object.keys(on).filter(function(x){return on[x];}).length+' / '+slices;};});
  G.$('tgServe').onclick=function(){var c=Object.keys(on).filter(function(x){return on[x];}).length;G.answer(c===need,need+' '+T('slices')+' ('+n+'/'+d+')');};
}};

/* ---------- 💯 Cash Register: type the answer on the till ---------- */
var TILL={id:'till',icon:'🧾',name:'Cash Register',help:'Type the amount on the keypad, then press OK.',round:function(G){
  var ask,ans,items=['🍎','🥖','🧃','🍫','🧀','🥛','📒','🖍️'];
  if(G.L===1){var a=ri(10,995)/100,b=ri(10,995)/100,ia=pick(items),ib=pick(items);ask=ia+' $'+money(a)+' + '+ib+' $'+money(b)+' = ?';ans=money(a+b);}
  else if(G.L===2){var p=pick([10,20,40,50,80,120,200]),pc=pick([10,20,25,50]);ask=pick(items)+' $'+p+' — '+pc+'% '+T('off')+'. '+T('New price?');ans=money(p*(100-pc)/100);}
  else{var c=ri(105,1895)/100,pay=c<5?5:c<10?10:20;ask=T('It costs')+' $'+money(c)+'. '+T('You pay')+' $'+pay+'. '+T('Change?');ans=money(pay-c);}
  var typed='';
  G.q('🛒 '+ask);
  G.stage.innerHTML='<div class="tg-col"><div class="tg-till">$<span id="tgTyped">0</span></div><div class="tg-keys">'
    +['7','8','9','4','5','6','1','2','3','.','0','⌫'].map(function(k){return '<button type="button" data-k="'+k+'">'+k+'</button>';}).join('')
    +'</div><button type="button" class="mxrn-b pri" id="tgOkBtn">✓ OK</button></div>';
  function show(){G.$('tgTyped').textContent=typed||'0';}
  function press(k){if(k==='⌫')typed=typed.slice(0,-1);else if(k==='.'){if(typed.indexOf('.')<0)typed+=(typed?'':'0')+'.';}else if(typed.length<7)typed+=k;show();}
  G.stage.querySelectorAll('[data-k]').forEach(function(b){b.onclick=function(){press(b.getAttribute('data-k'));};});
  G.$('tgOkBtn').onclick=function(){G.answer(typed!==''&&Math.abs(parseFloat(typed)-parseFloat(ans))<0.001,'$'+ans);};
  G.key=function(e){if(/^[0-9.]$/.test(e.key))press(e.key);else if(e.key==='Backspace')press('⌫');else if(e.key==='Enter')G.$('tgOkBtn').click();};
}};

/* ---------- 🌡️ Thermometer: slide to the right temperature ---------- */
var THERMO={id:'thermo',icon:'🌡️',name:'Thermometer',help:'Drag the thermometer (or use ↑ ↓) to the answer, then check.',round:function(G){
  var ask,ans;
  if(G.L===1){var t=ri(-8,8),k=ri(2,9),up=Math.random()<.5;ans=up?t+k:t-k;ask=T('It is')+' '+t+'°C. '+T('It gets')+' '+k+'° '+T(up?'warmer':'colder')+'. '+T('Now?');}
  else if(G.L===2){var a=ri(-12,6),b=ri(-9,9),minus=Math.random()<.5;ans=minus?a-b:a+b;ask='('+a+') '+(minus?'−':'+')+' ('+b+') = ?';}
  else{var hi=ri(-3,12),lo=ri(-15,hi-3);ans=hi-lo;ask=T('Day')+': '+hi+'°C, '+T('night')+': '+lo+'°C. '+T('How many degrees colder is the night?');}
  if(ans<-20||ans>20)return THERMO.round(G);
  var val=0;
  G.q('❄️ '+ask);
  var ticks='';for(var v=20;v>=-20;v-=5)ticks+='<span style="top:'+((20-v)/40*100)+'%">'+v+'</span>';
  G.stage.innerHTML='<div class="tg-row"><div class="tg-thermo" id="tgTh"><div class="tg-ticks">'+ticks+'</div><div class="tg-tube"><i id="tgMerc"></i></div><div class="tg-bulb"></div></div>'
    +'<div class="tg-col"><div class="tg-read" id="tgRead">0°C</div><button type="button" class="mxrn-b pri" id="tgChk">✓ '+E(T('Check'))+'</button></div></div>';
  function set(v){val=Math.max(-20,Math.min(20,Math.round(v)));G.$('tgMerc').style.height=((val+20)/40*100)+'%';G.$('tgRead').textContent=val+'°C';}
  var th=G.$('tgTh');
  function fromEvent(e){var r=th.querySelector('.tg-tube').getBoundingClientRect();set(20-(e.clientY-r.top)/r.height*40);}
  th.onpointerdown=function(e){fromEvent(e);th.setPointerCapture&&th.setPointerCapture(e.pointerId);};th.onpointermove=function(e){if(e.buttons||e.pointerType==='touch')fromEvent(e);};
  G.key=function(e){if(e.key==='ArrowUp'){set(val+1);e.preventDefault();}if(e.key==='ArrowDown'){set(val-1);e.preventDefault();}if(e.key==='Enter')G.$('tgChk').click();};
  G.$('tgChk').onclick=function(){G.answer(val===ans,ans+'°C');};
  set(0);
}};

/* ---------- 🔍 Balance Scale: which weight is x? ---------- */
var SCALE={id:'scale',icon:'⚖️',name:'Balance Scale',help:'Pick the weight that makes the scale balance.',round:function(G){
  var x=ri(1,12),a=G.L===1?1:ri(2,5),b=ri(1,15),left,right;
  if(G.L===3&&Math.random()<.5){right=a*x-b;if(right<1)return SCALE.round(G);left=(a>1?a:'')+'x − '+b;}else{right=a*x+b;left=(a>1?a:'')+'x + '+b;}
  var ch=shuffle([x].concat(shuffle([x+1,x-1,x+2,x-2,x+3].filter(function(v){return v>0&&v!==x;})).slice(0,3)));
  G.q('🏰 '+T('Balance the scale')+': <b>'+left+' = '+right+'</b>');
  G.stage.innerHTML='<div class="tg-col"><div class="tg-scale" id="tgSc2"><div class="tg-beam" id="tgBeam"><div class="tg-pan l">'+left+'</div><div class="tg-pan r">'+right+'</div></div><div class="tg-post"></div></div>'
    +'<div class="tg-weights">'+ch.map(function(v){return '<button type="button" data-v="'+v+'">⚖️ x = '+v+'</button>';}).join('')+'</div></div>';
  G.stage.querySelectorAll('[data-v]').forEach(function(btn){btn.onclick=function(){
    var v=+btn.getAttribute('data-v'),lv=(left.indexOf('−')>-1)?a*v-b:a*v+b,tilt=lv===right?0:(lv>right?-12:12);
    G.$('tgBeam').style.transform='rotate('+tilt+'deg)';G.stage.querySelectorAll('[data-v]').forEach(function(x){x.disabled=true;});
    G.later(function(){G.answer(v===x,'x = '+x);},600);
  };});
}};

/* ---------- 📐 Grid Builder: draw a rectangle with the right area / perimeter ---------- */
var GRID={id:'grid',icon:'🏗️',name:'Grid Builder',help:'Tap one corner, then the opposite corner, to draw a building. Then build it.',round:function(G){
  var COLS=8,ROWS=6,w=ri(2,6),h=ri(2,5),A=w*h,P=2*(w+h),mode=G.L===1?'area':G.L===2?'per':'both',ask;
  ask=mode==='area'?T('Build a rectangle with area')+' <b>'+A+'</b>':mode==='per'?T('Build a rectangle with perimeter')+' <b>'+P+'</b>':T('Area')+' <b>'+A+'</b> '+T('and perimeter')+' <b>'+P+'</b>';
  G.q('🏙️ '+ask);
  var c1=null,c2=null,cells='';for(var r=0;r<ROWS;r++)for(var c=0;c<COLS;c++)cells+='<button type="button" class="tg-cell" data-r="'+r+'" data-c="'+c+'"></button>';
  G.stage.innerHTML='<div class="tg-col"><div class="tg-grid" style="grid-template-columns:repeat('+COLS+',1fr)">'+cells+'</div><div class="tg-read sm" id="tgGr">'+T('Tap two corners')+'</div><button type="button" class="mxrn-b pri" id="tgBuild">🏗️ '+E(T('Build'))+'</button></div>';
  var all=[].slice.call(G.stage.querySelectorAll('.tg-cell'));
  function paint(){
    all.forEach(function(el){var r=+el.dataset.r,c=+el.dataset.c,on=false;
      if(c1&&c2)on=r>=Math.min(c1.r,c2.r)&&r<=Math.max(c1.r,c2.r)&&c>=Math.min(c1.c,c2.c)&&c<=Math.max(c1.c,c2.c);else if(c1)on=r===c1.r&&c===c1.c;
      el.classList.toggle('on',on);});
    if(c1&&c2){var ww=Math.abs(c1.c-c2.c)+1,hh=Math.abs(c1.r-c2.r)+1;G.$('tgGr').textContent=ww+' × '+hh+' · '+T('area')+' '+(ww*hh)+' · '+T('perimeter')+' '+(2*(ww+hh));}
  }
  all.forEach(function(el){el.onclick=function(){var p={r:+el.dataset.r,c:+el.dataset.c};if(!c1||c2){c1=p;c2=null;}else c2=p;paint();};});
  G.$('tgBuild').onclick=function(){
    if(!c1||!c2)return;var ww=Math.abs(c1.c-c2.c)+1,hh=Math.abs(c1.r-c2.r)+1,a=ww*hh,p=2*(ww+hh);
    var ok=mode==='area'?a===A:mode==='per'?p===P:(a===A&&p===P);
    G.answer(ok,mode==='per'?(w+' × '+h+' ('+T('perimeter')+' '+P+')'):(w+' × '+h+' ('+T('area')+' '+A+')'));
  };
}};

/* ---------- ⚡ Lava Jump: tap the rock with the right answer before it sinks ---------- */
var LAVA={id:'lava',icon:'🌋',name:'Lava Jump',help:'Rocks pop out of the lava. Tap the one with the right answer!',round:function(G){
  var q=gen(G),ch=choices(q,4),holes='',k=0;
  G.q(qHtml(q));
  for(var i=0;i<6;i++)holes+='<div class="tg-hole" data-h="'+i+'"><button type="button" class="tg-rock" hidden></button></div>';
  G.stage.innerHTML='<div class="tg-holes">'+holes+'</div><div class="tg-bar"><i id="tgLava"></i></div>';
  var mine=G.round,hs=[].slice.call(G.stage.querySelectorAll('.tg-hole')),LIMIT=Math.max(6000,10000-G.round*300),t0=performance.now();
  function pop(){
    if(G.busy||G.done||G.round!==mine)return;
    var free=hs.filter(function(h){return h.firstChild.hidden;});if(!free.length)return G.later(pop,400);
    var h=pick(free),b=h.firstChild,val=k%3===2?q.a:ch[k%ch.length];k++;
    b.textContent=val;b.hidden=false;b.className='tg-rock up';
    b.onclick=function(){if(b.hidden)return;b.className='tg-rock hit';
      if(G.me){var r=b.getBoundingClientRect(),o=G.ov.getBoundingClientRect();G.me.style.left=(r.left-o.left+r.width/2)+'px';G.me.style.top=(r.top-o.top-30)+'px';G.me.classList.add('jumped');}
      var ok=same(val,q.a);G.answer(ok,q.a);
      if(!ok&&G.me)setTimeout(function(){G.me.classList.add('sink');},300);
      setTimeout(function(){if(G.me){G.me.classList.remove('jumped','sink');G.me.style.left='';G.me.style.top='';}},1300);};
    G.later(function(){b.hidden=true;},Math.max(1300,2100-G.round*60));
    G.later(pop,Math.max(500,900-G.round*30));
  }
  pop();
  (function tick(now){var p=(now-t0)/LIMIT;G.$('tgLava').style.width=Math.max(0,100-p*100)+'%';if(p>=1)return G.answer(false,q.a);G.raf=requestAnimationFrame(tick);})(t0);
}};

/* ---------- 📊 Asteroid Blaster: blast the drifting asteroid with the right answer ---------- */
var SPACE={id:'space',icon:'🚀',name:'Asteroid Blaster',help:'Tap the asteroid with the right answer to blast it!',round:function(G){
  var q=gen(G),ch=choices(q,4),t0=performance.now(),LIMIT=Math.max(6500,11000-G.round*300);
  G.q(qHtml(q));
  G.stage.innerHTML=ch.map(function(c){return '<button type="button" class="tg-ast"><span>☄️</span><b>'+E(c)+'</b></button>';}).join('')+'<div class="tg-ship">🚀</div><div class="tg-bar"><i id="tgFuel"></i></div>';
  var rocks=[].slice.call(G.stage.querySelectorAll('.tg-ast')).map(function(el,i){
    var r={el:el,x:ri(8,80),y:ri(6,60),vx:(Math.random()<.5?-1:1)*ri(4,9)/100,vy:(Math.random()<.5?-1:1)*ri(3,7)/100,v:ch[i]};
    el.onclick=function(){el.classList.add('boom');G.answer(same(r.v,q.a),q.a);};
    return r;
  });
  var last=t0;
  (function fly(now){
    var dt=Math.min(50,now-last);last=now;
    rocks.forEach(function(r){r.x+=r.vx*dt;r.y+=r.vy*dt;if(r.x<2||r.x>84)r.vx=-r.vx;if(r.y<2||r.y>66)r.vy=-r.vy;r.el.style.left=r.x+'%';r.el.style.top=r.y+'%';});
    var p=(now-t0)/LIMIT;G.$('tgFuel').style.width=Math.max(0,100-p*100)+'%';
    if(p>=1)return G.answer(false,q.a);
    G.raf=requestAnimationFrame(fly);
  })(t0);
}};


/* =====================================================================
   1.3.0: nine more story games, one more for every chapter. Same rules as the others:
   a story first, then 10 rounds, 3 hearts, stars for the hearts you keep.
   ===================================================================== */
function pic(n,cls,st){return '<img class="'+(cls||'')+'" alt="" draggable="false" src="'+IMGB+n+'"'+(st?' style="'+st+'"':'')+'>';}
function timer(G,ms,bar,onEnd){var t0=performance.now();(function tick(now){var p=(now-t0)/ms,el=G.$(bar);if(el)el.style.width=Math.max(0,100-p*100)+'%';if(p>=1)return onEnd();G.raf=requestAnimationFrame(tick);})(t0);}
function lim(G,base){return Math.max(base*0.55,base-G.round*base*0.04-(G.L-1)*base*0.12);}

/* 🎈 Balloon Party: balloons float up, pop the one with the right answer */
var PARTY={id:'party',topic:'arith',icon:'🎈',name:'Balloon Party',help:'Tap the balloon with the right answer before they float away!',round:function(G){
  var q=gen(G),ch=choices(q,G.L>=2?4:3),cols=['red','blue','green','yellow','purple','pink'],xs=shuffle([12,36,60,84]).slice(0,ch.length),t0=performance.now(),dur=lim(G,8000);
  G.q(qHtml(q));
  G.stage.innerHTML=ch.map(function(c,i){return '<button type="button" class="tg-bal" style="left:'+xs[i]+'%">'+pic('balloon_'+pick(cols)+'.png')+'<b>'+E(c)+'</b></button>';}).join('');
  var bs=[].slice.call(G.stage.querySelectorAll('.tg-bal')),off=bs.map(function(){return Math.random()*18;});
  bs.forEach(function(b,i){b.onclick=function(){b.classList.add('pop');G.answer(same(ch[i],q.a),q.a);};});
  (function up(now){var p=(now-t0)/dur;bs.forEach(function(b,i){b.style.bottom=(-8+p*112-off[i]*.5)+'%';b.style.marginLeft=(Math.sin(now/600+i)*14)+'px';});
    if(p>=1)return G.answer(false,q.a);G.raf=requestAnimationFrame(up);})(t0);
}};

/* 🐟 Fraction Fishing: fish swim past, catch the one with the right answer */
var FISHING={id:'fishing',topic:'frac',icon:'🎣',name:'Fraction Fishing',help:'Tap the fish carrying the right answer to hook it!',round:function(G){
  var q=gen(G),ch=choices(q,G.L>=2?4:3),n=ch.length,t0=performance.now(),dur=lim(G,10000),last=t0;
  G.q(qHtml(q));
  G.stage.innerHTML='<div class="tg-pond">'+ch.map(function(c,i){return '<button type="button" class="tg-fish">'+pic(i%2?'fish_blue.png':'fish_orange.png')+'<b>'+E(c)+'</b></button>';}).join('')+'</div><div class="tg-bar"><i id="tgTime"></i></div>';
  var fish=[].slice.call(G.stage.querySelectorAll('.tg-fish')).map(function(el,i){var d=i%2?-1:1;return {el:el,x:d>0?ri(0,40):ri(55,90),y:8+i*(80/n),d:d,v:ri(5,9)/1000*(1+G.L*.25)};});
  fish.forEach(function(f,i){f.el.classList.toggle('flip',f.d<0);f.el.onclick=function(){f.el.classList.add('hooked');G.answer(same(ch[i],q.a),q.a);};});
  (function swim(now){var dt=Math.min(50,now-last);last=now;fish.forEach(function(f){f.x+=f.d*f.v*dt;if(f.x>92){f.x=92;f.d=-1;f.el.classList.add('flip');}if(f.x<0){f.x=0;f.d=1;f.el.classList.remove('flip');}f.el.style.left=f.x+'%';f.el.style.top=(f.y+Math.sin(now/400+f.y)*2)+'%';});
    var p=(now-t0)/dur;G.$('tgTime').style.width=Math.max(0,100-p*100)+'%';if(p>=1)return G.answer(false,q.a);G.raf=requestAnimationFrame(swim);})(t0);
}};

/* 💎 Treasure Chests: open the chest whose lock shows the right answer */
var CHESTS={id:'chests',topic:'dec',icon:'💎',name:'Treasure Chests',help:'Pick the chest with the right answer to find the gems!',round:function(G){
  var q=gen(G),ch=choices(q,G.L>=2?4:3);
  G.q(qHtml(q));
  G.stage.innerHTML='<div class="tg-col"><div class="tg-chests">'+ch.map(function(c,i){return '<button type="button" class="tg-chest" style="animation-delay:'+(i*.15)+'s"><span class="lid"></span><span class="box"></span><b>'+E(c)+'</b>'+pic('gem.png','gem')+'</button>';}).join('')+'</div></div><div class="tg-bar"><i id="tgTime"></i></div>';
  G.stage.querySelectorAll('.tg-chest').forEach(function(b,i){b.onclick=function(){var ok=same(ch[i],q.a);b.classList.add(ok?'open':'trap');G.stage.querySelectorAll('.tg-chest').forEach(function(x){x.disabled=true;});G.later(function(){G.answer(ok,q.a);},450);};});
  timer(G,lim(G,12000),'tgTime',function(){G.answer(false,q.a);});
}};

/* ⛷️ Number Line Ski: ski the penguin to the right spot on the number line */
var SKI={id:'ski',topic:'neg',icon:'⛷️',name:'Number Line Ski',help:'Tap the right spot on the number line to ski the penguin there.',round:function(G){
  var ans,ask,t,k;
  for(var tries=0;tries<20;tries++){
    if(G.L===1){t=ri(-6,6);k=ri(1,6);var up=Math.random()<.5;ans=up?t+k:t-k;ask=T('Start at')+' '+t+'. '+T(up?'Go right':'Go left')+' '+k+'.';}
    else if(G.L===2){var a=ri(-9,9),b=ri(-9,9),m=Math.random()<.5;ans=m?a-b:a+b;ask='('+a+') '+(m?'−':'+')+' ('+b+') = ?';}
    else{var x=ri(-5,5),y=ri(-4,4);ans=x*2+y;ask='2 × ('+x+') + ('+y+') = ?';}
    if(ans>=-10&&ans<=10)break;}
  G.q('❄️ '+ask);
  var ticks='';for(var v=-10;v<=10;v++)ticks+='<button type="button" class="tg-tick'+(v===0?' zero':'')+'" data-v="'+v+'" style="left:'+((v+10)*5)+'%"><i></i><span>'+v+'</span></button>';
  G.stage.innerHTML='<div class="tg-slope"><div class="tg-line">'+ticks+'</div>'+pic('sp_arctic.png','tg-skier','left:50%')+'</div><div class="tg-bar"><i id="tgTime"></i></div>';
  var sk=G.stage.querySelector('.tg-skier');
  G.stage.querySelectorAll('.tg-tick').forEach(function(b){b.onclick=function(){var v=+b.dataset.v;sk.style.left=((v+10)*5)+'%';b.classList.add(v===ans?'good':'bad');G.stage.querySelectorAll('.tg-tick').forEach(function(x){x.disabled=true;});G.later(function(){G.answer(v===ans,String(ans));},600);};});
  timer(G,lim(G,14000),'tgTime',function(){G.answer(false,String(ans));});
}};

/* 💣 Bomb Squad: cut the wire with the right answer before the timer runs out */
var DEFUSE={id:'defuse',topic:'ops',icon:'💣',name:'Bomb Squad',help:'Cut the wire with the right answer before the clock hits zero!',round:function(G){
  var q=gen(G),ch=choices(q,G.L>=2?4:3),cols=['#ef4444','#3b82f6','#22c55e','#eab308'];
  G.q(qHtml(q));
  G.stage.innerHTML='<div class="tg-col"><div class="tg-bombbox">'+pic('bomb.png','tg-bomb')+'<div class="tg-clock" id="tgClock">10</div></div><div class="tg-wires">'+ch.map(function(c,i){return '<button type="button" class="tg-wire" style="--wc:'+cols[i]+'"><i></i><b>'+E(c)+'</b></button>';}).join('')+'</div></div>';
  var ms=lim(G,10000),t0=performance.now();
  G.stage.querySelectorAll('.tg-wire').forEach(function(b,i){b.onclick=function(){var ok=same(ch[i],q.a);b.classList.add('cut');if(!ok)G.stage.querySelector('.tg-bombbox').classList.add('boom');G.answer(ok,q.a);};});
  (function tick(now){var left=Math.max(0,(ms-(now-t0))/1000),c=G.$('tgClock');if(c){c.textContent=left.toFixed(1);c.classList.toggle('hot',left<3);}if(left<=0){G.stage.querySelector('.tg-bombbox').classList.add('boom');return G.answer(false,q.a);}G.raf=requestAnimationFrame(tick);})(t0);
}};

/* 🧙 Wizard Duel: cast the spell with the right answer at the monster */
var WIZARD={id:'wizard',topic:'alg',icon:'🧙',name:'Wizard Duel',help:'Pick the spell with the right answer to zap the monster!',round:function(G){
  var q=gen(G),ch=choices(q,4),mon='monster'+(Math.floor(G.round/4)%3)+'.png';
  G.q(qHtml(q));
  G.stage.innerHTML='<div class="tg-col"><div class="tg-arena"><div class="tg-zap" id="tgZap"></div>'+pic(mon,'tg-mon')+'</div><div class="tg-spells">'+ch.map(function(c){return '<button type="button" class="tg-spell">✦ '+E(c)+'</button>';}).join('')+'</div></div><div class="tg-bar"><i id="tgTime"></i></div>';
  var mn=G.stage.querySelector('.tg-mon');
  G.stage.querySelectorAll('.tg-spell').forEach(function(b,i){b.onclick=function(){var ok=same(ch[i],q.a);G.$('tgZap').className='tg-zap '+(ok?'hit':'miss');mn.classList.add(ok?'hurt':'attack');G.stage.querySelectorAll('.tg-spell').forEach(function(x){x.disabled=true;});G.later(function(){G.answer(ok,q.a);},450);};});
  timer(G,lim(G,13000),'tgTime',function(){mn.classList.add('attack');G.answer(false,q.a);});
}};

/* 🦉 Owl Flight: fly the owl through the ring with the right answer */
var OWL={id:'owlflight',topic:'geo',icon:'🦉',name:'Owl Flight',help:'Tap a ring (or use ↑ ↓) to fly the owl through the right answer.',round:function(G){
  var q=gen(G),ch=choices(q,3),lane=1,t0=performance.now(),dur=lim(G,7500);
  G.q(qHtml(q));
  G.stage.innerHTML='<div class="tg-sky3">'+ch.map(function(c,i){return '<button type="button" class="tg-ring" data-l="'+i+'" style="top:'+(3+i*29)+'%"><b>'+E(c)+'</b></button>';}).join('')+pic('owl1.png','tg-owl')+'</div>';
  var owl=G.stage.querySelector('.tg-owl'),rings=[].slice.call(G.stage.querySelectorAll('.tg-ring'));
  function set(l){lane=Math.max(0,Math.min(2,l));owl.style.top=(3+lane*29)+'%';}
  rings.forEach(function(r){r.onclick=function(){set(+r.dataset.l);};});
  G.key=function(e){if(e.key==='ArrowUp'){set(lane-1);e.preventDefault();}if(e.key==='ArrowDown'){set(lane+1);e.preventDefault();}};
  set(1);
  (function fly(now){var p=(now-t0)/dur,x=95-p*80;rings.forEach(function(r){r.style.left=x+'%';});
    if(p>=1){rings[lane].classList.add(same(ch[lane],q.a)?'pass':'miss');return G.answer(same(ch[lane],q.a),q.a);}G.raf=requestAnimationFrame(fly);})(t0);
}};

/* 🚀 Rocket Launch: fuel the rocket with the right answer to climb higher */
var ROCKET={id:'rocket',topic:'pow',icon:'🚀',name:'Rocket Launch',help:'Pick the fuel can with the right answer. Every right one sends the rocket higher!',round:function(G){
  var q=gen(G),ch=choices(q,G.L>=2?4:3),h=G.right||0;
  G.q(qHtml(q));
  G.stage.innerHTML='<div class="tg-row"><div class="tg-launch"><div class="tg-alt">'+(h*1000)+' m</div>'+pic('ship.png','tg-rk','bottom:'+(6+h*8)+'%')+'<div class="tg-pad"></div></div><div class="tg-cans">'+ch.map(function(c){return '<button type="button" class="tg-can"><i></i><b>'+E(c)+'</b></button>';}).join('')+'</div></div><div class="tg-bar"><i id="tgTime"></i></div>';
  var rk=G.stage.querySelector('.tg-rk');
  G.stage.querySelectorAll('.tg-can').forEach(function(b,i){b.onclick=function(){var ok=same(ch[i],q.a);rk.classList.add(ok?'boost':'fizzle');if(ok)rk.style.bottom=(6+(h+1)*8)+'%';G.stage.querySelectorAll('.tg-can').forEach(function(x){x.disabled=true;});G.later(function(){G.answer(ok,q.a);},550);};});
  timer(G,lim(G,12000),'tgTime',function(){G.answer(false,q.a);});
}};

/* 🐍 Data Snake: guide the snake to the apple with the right answer */
var SNAKE={id:'snake',topic:'stat',icon:'🐍',name:'Data Snake',help:'Tap the apple with the right answer and the snake will eat it!',round:function(G){
  var q=gen(G),ch=choices(q,G.L>=2?4:3),spots=shuffle([[15,18],[50,12],[85,20],[15,78],[85,76],[50,84]]).slice(0,ch.length);
  G.q(qHtml(q));
  G.stage.innerHTML='<div class="tg-garden">'+ch.map(function(c,i){return '<button type="button" class="tg-apple" style="left:'+spots[i][0]+'%;top:'+spots[i][1]+'%">'+pic('fruit_apple.png')+'<b>'+E(c)+'</b></button>';}).join('')+pic('snake.png','tg-snake','left:50%;top:48%')+'</div><div class="tg-bar"><i id="tgTime"></i></div>';
  var sn=G.stage.querySelector('.tg-snake');
  G.stage.querySelectorAll('.tg-apple').forEach(function(b,i){b.onclick=function(){var ok=same(ch[i],q.a);sn.style.left=spots[i][0]+'%';sn.style.top=spots[i][1]+'%';G.stage.querySelectorAll('.tg-apple').forEach(function(x){x.disabled=true;});G.later(function(){b.classList.add(ok?'eaten':'bad');G.answer(ok,q.a);},500);};});
  timer(G,lim(G,12000),'tgTime',function(){G.answer(false,q.a);});
}};

var LORE={
  catch:['The Number Jungle','The monkeys of the jungle dropped their bananas, and only the right numbers keep them strong. Catch the banana with the right answer before it hits the ground!'],
  pizza:['Pizza Land','Chef Tony’s pizzeria is packed tonight. Every order asks for a different fraction of toppings. Top it exactly right and the customers cheer!'],
  till:['Market Street','You run the busiest shop on Market Street. Customers are waiting: ring up the right total, sale price or change before the queue gets too long!'],
  thermo:['The Frozen Lake','A storm is freezing the lake. The penguins need the exact temperature to know when it is safe to skate. Slide the thermometer to save them!'],
  scale:['The Castle of X','The wizard locked the castle gate with a magic scale. Only the weight that makes both sides equal opens it. Find x and walk in!'],
  grid:['Shape City','Shape City needs new buildings. The mayor tells you the area or perimeter, and you draw the plan on the grid. Build the city!'],
  lava:['Volcano Peak','You are climbing Volcano Peak and the lava is rising! Rocks pop up out of the lava. Jump only onto the rock with the right answer, or you will fall in!'],
  space:['The Space Station','Asteroids are heading for the Matix space station. Each one carries a number. Blast the one with the right answer to keep the station safe!'],
  party:['Balloon Party','It is the Number Jungle’s birthday party! The monkeys tied a number to every balloon. Pop only the balloons with the right answer before they float away!'],
  fishing:['The Fraction Pond','Grandpa Owl taught you to fish at the Fraction Pond. Every fish carries a number, but only one is the right catch. Hook it before they swim off!'],
  chests:['Treasure Island','Pirates buried their gems on Treasure Island. Each chest is locked with a number, and the wrong ones are full of traps. Open the right one!'],
  ski:['Frozen Mountain','The penguins are racing down Frozen Mountain. The finish flags are on a number line, below zero and above. Ski the penguin to the right spot!'],
  defuse:['The Puzzle Temple','A trap in the Puzzle Temple started a countdown! Every wire has a number. Cut the one with the right answer before the clock hits zero!'],
  wizard:['The Wizard’s Tower','Monsters guard the stairs of the Wizard’s Tower. Your spells only work when you pick the right answer. Zap them all and reach the top!'],
  owlflight:['Shape Sky','Your owl friend is flying home through the clouds of Shape Sky. Rings float by with numbers on them. Fly through the right one!'],
  rocket:['Launch Day','The Matix rocket is going to the Moon! Every right answer fills the tank and sends it higher. How high can you fly?'],
  snake:['The Data Garden','A hungry snake lives in the Data Garden. Apples grow everywhere, each with a number. Feed it only the apple with the right answer!']};
var SCENES={
  runner:[['Welcome to the Puzzle Temple…',[['🏛️',50,40,'rise',6,0],['✨',25,25,'flash',3,.3],['✨',78,30,'flash',3,.6]]],
          ['Every door hides a number. Only one is right!',[['🚪',30,45,'bounce',4,0],['🚪',55,45,'bounce',4,.2],['🚪',80,45,'bounce',4,.4]]],
          ['Run through the right door and beat the boss!',[['🏃',60,45,'slide',5,0],['👾',85,40,'shake',5,.4]]]],
  catch:[['Deep in the Number Jungle…',[['🌴',15,40,'sway',5,0],['🌴',85,35,'sway',5,.3],['🐒',50,55,'bounce',4,.2]]],
         ['A storm shakes the trees. Bananas everywhere!',[['🌩️',50,20,'flash',4,0],['🍌',25,30,'fall',3,.2],['🍌',55,25,'fall',3,.5],['🍌',80,35,'fall',3,.8]]],
         ['Catch the right ones in your basket!',[['@',50,50,'bounce',4,0],['🧺',50,75,'slide',4,.3],['🍌',50,25,'fall',3,.6]]]],
  pizza:[['Pizza Land opens for dinner…',[['🏠',50,45,'rise',6,0],['🌙',80,20,'drift',3,.3]]],
         ['The orders pile up for Chef Tony!',[['👨‍🍳',30,55,'bounce',5,0],['🧾',60,35,'flyin',3,.3],['🧾',75,45,'flyin',3,.6],['🧾',65,60,'flyin',3,.9]]],
         ['Top each pizza with the exact fraction!',[['@',25,55,'bounce',4,0],['🍕',60,50,'spin',6,.3],['🍅',72,35,'fall',2.5,.7]]]],
  till:[['Morning on Market Street…',[['🏪',50,45,'rise',6,0],['☀️',80,20,'drift',3,.3]]],
        ['The queue is getting long!',[['🧍',20,60,'slide',3.5,0],['🧍',35,60,'slide',3.5,.2],['🧍',50,60,'slide',3.5,.4],['🛒',70,62,'slide',3,.6]]],
        ['Ring up the right amount!',[['@',30,55,'bounce',4,0],['🧾',65,50,'flyin',5,.3],['💰',80,35,'spin',3,.7]]]],
  thermo:[['The Frozen Lake…',[['🧊',30,60,'drift',4,0],['🐧',60,58,'bounce',4,.3],['🐧',75,60,'bounce',3,.5]]],
          ['A storm is freezing everything!',[['❄️',20,20,'fall',3,0],['❄️',50,15,'fall',3,.3],['❄️',80,25,'fall',3,.6],['🌬️',50,50,'slide',5,.4]]],
          ['Find the exact temperature to save them!',[['@',30,55,'bounce',4,0],['🌡️',65,50,'rise',6,.3]]]],
  scale:[['The Castle of X…',[['🏰',50,45,'rise',7,0],['🦇',75,20,'drift',2.5,.4]]],
         ['The wizard locks the gate with magic!',[['🧙',35,55,'bounce',5,0],['✨',60,40,'spin',3,.3],['🔒',70,55,'flash',4,.6]]],
         ['Balance the scale to find x and walk in!',[['@',25,55,'bounce',4,0],['⚖️',62,50,'sway',6,.3]]]],
  grid:[['Shape City is growing…',[['🏙️',50,45,'rise',7,0],['🏗️',80,40,'sway',4,.4]]],
        ['The mayor needs new buildings!',[['🧑‍💼',35,55,'bounce',5,0],['📐',65,40,'spin',3.5,.3],['📏',75,55,'flyin',3,.6]]],
        ['Draw each plan on the grid!',[['@',25,55,'bounce',4,0],['🏢',62,52,'rise',6,.3]]]],
  lava:[['You reach Volcano Peak…',[['🌋',50,50,'rise',8,0],['☁️',20,20,'drift',3,.2],['☁️',80,25,'drift',3,.5]]],
        ['The ground shakes. The lava is rising!',[['🌋',50,55,'shake',7,0],['🔥',30,75,'rise',4,.2],['🔥',50,80,'rise',4,.4],['🔥',70,75,'rise',4,.6]]],
        ['Jump onto the rock with the right answer!',[['🪨',30,65,'rise',4,0],['🪨',70,65,'rise',4,.2],['@',30,40,'jump',4,.5]]]],
  space:[['The Matix Space Station…',[['🛰️',50,45,'drift',6,0],['⭐',20,20,'flash',2,.2],['⭐',80,30,'flash',2,.5]]],
         ['Asteroids incoming!',[['☄️',20,20,'flyin',4,0],['☄️',75,15,'flyin',4,.3],['☄️',50,30,'flyin',4,.6]]],
         ['Blast the one with the right answer!',[['@',30,60,'bounce',4,0],['🚀',55,50,'flyin',5,.3],['💥',75,30,'flash',4,.8]]]],
  party:[['A party in the Number Jungle…',[['🐒',30,55,'bounce',5,0],['🎈',60,40,'rise',4,.3],['🎈',75,35,'rise',4,.6]]],
         ['Oh no, the balloons are floating away!',[['🎈',25,30,'drift',4,0],['🎈',50,20,'drift',4,.2],['🎈',75,28,'drift',4,.4]]],
         ['Pop the one with the right answer!',[['@',35,60,'bounce',4,0],['🎈',65,40,'flash',5,.3]]]],
  fishing:[['A calm morning at the Fraction Pond…',[['🦉',30,50,'bounce',5,0],['🌴',80,40,'sway',5,.2]]],
           ['The fish are jumping!',[['🐟',30,60,'slide',4,0],['🐠',60,55,'slide',4,.3],['🐟',80,65,'slide',4,.6]]],
           ['Hook the fish with the right answer!',[['@',30,50,'bounce',4,0],['🐠',65,60,'drift',5,.3]]]],
  chests:[['You land on Treasure Island…',[['🏝️',50,50,'rise',7,0],['☀️',80,20,'drift',3,.3]]],
          ['Pirates hid gems in locked chests!',[['🏴‍☠️',30,50,'sway',5,0],['💎',65,45,'spin',4,.3],['💎',78,55,'spin',3,.6]]],
          ['Open only the right chest!',[['@',30,55,'bounce',4,0],['💎',65,45,'flash',5,.3]]]],
  ski:[['The top of Frozen Mountain…',[['🏔️',50,45,'rise',8,0],['❄️',20,20,'fall',3,.2],['❄️',80,25,'fall',3,.5]]],
       ['The penguin race is starting!',[['🐧',30,55,'bounce',4,0],['🐧',55,55,'bounce',4,.2],['🐧',78,55,'bounce',4,.4]]],
       ['Ski to the right number!',[['@',30,55,'bounce',4,0],['🐧',65,55,'slide',5,.3]]]],
  defuse:[['Deep inside the Puzzle Temple…',[['🏛️',50,45,'rise',7,0],['🗿',20,55,'sway',4,.3]]],
          ['A trap starts ticking!',[['💣',50,50,'shake',6,0],['⏱️',75,30,'flash',3,.3]]],
          ['Cut the right wire, fast!',[['@',30,55,'bounce',4,0],['✂️',65,50,'spin',4,.3]]]],
  wizard:[['The Wizard’s Tower rises into the clouds…',[['🏰',50,45,'rise',7,0],['🦇',75,20,'drift',2.5,.4]]],
          ['Monsters block the stairs!',[['👾',30,55,'bounce',5,0],['👾',65,50,'bounce',5,.3]]],
          ['Cast the spell with the right answer!',[['@',25,55,'bounce',4,0],['✨',55,45,'spin',4,.3],['👾',78,52,'shake',5,.6]]]],
  owlflight:[['High above Shape Sky…',[['☁️',25,30,'drift',4,0],['☁️',75,25,'drift',4,.3],['🦉',50,55,'bounce',5,.4]]],
             ['Rings float through the clouds!',[['⭕',30,40,'flyin',4,0],['⭕',55,50,'flyin',4,.3],['⭕',80,45,'flyin',4,.6]]],
             ['Fly through the right ring!',[['@',30,55,'bounce',4,0],['🦉',65,45,'flyin',5,.3]]]],
  rocket:[['Launch day at Matix base…',[['🚀',50,55,'rise',7,0],['⭐',20,20,'flash',2,.3],['⭐',80,25,'flash',2,.6]]],
          ['The tank is empty!',[['⛽',35,55,'bounce',5,0],['🚀',65,55,'shake',6,.3]]],
          ['Every right answer is fuel. Blast off!',[['@',25,55,'bounce',4,0],['🚀',62,40,'rise',6,.3],['🔥',62,70,'flash',3,.6]]]],
  snake:[['Welcome to the Data Garden…',[['🌳',25,45,'sway',6,0],['🌳',75,45,'sway',6,.3]]],
         ['The snake is SO hungry!',[['🐍',45,55,'shake',6,0],['🍎',75,45,'bounce',3,.3]]],
         ['Feed it the apple with the right answer!',[['@',25,55,'bounce',4,0],['🐍',55,55,'slide',5,.3],['🍎',78,50,'flash',3,.6]]]]};
/* MAT-58: the player's own 3D avatar is the hero of every intro: the same spot, size and moves in
   every game (website and apps). It stays on screen through all the scenes and hops at each one. */
function heroHtml(){
  var av=W.mxGameAvatar?W.mxGameAvatar():{e:'🦉'};
  var pic=av.img?'<img alt="" src="'+E(av.img)+'">':'<span class="tg-hero-e">'+E(av.e||'🦉')+'</span>';
  return '<div class="tg-hero" id="tgHero" aria-hidden="true"><div class="tg-hero-av">'+pic+'</div><span class="tg-hero-tag">'+E(T('You'))+'</span></div>';
}
function playScenes(G,id,lore,done){
  var sc=SCENES[id]||[[lore[1],[]]],k=0,box=D.createElement('div');box.className='tg-cut';
  box.innerHTML='<div class="tg-cut-main"><div class="tg-cut-stage" id="tgCut"></div>'+heroHtml()+'</div><div class="tg-cut-cap" id="tgCap"></div><div class="tg-cut-bt"><button type="button" class="mxrn-b" id="tgSkip">'+E(T('Skip'))+'</button><button type="button" class="mxrn-b pri" id="tgNext">'+E(T('Next'))+' ▶</button></div><div class="tg-cut-dots" id="tgDots"></div>';
  if(G.ov.dataset.art)box.style.background='linear-gradient(rgba(0,0,0,.1),rgba(0,0,0,.35)),url('+IMGB+G.ov.dataset.art+') center/cover';
  G.ov.appendChild(box);var tm=0;
  function end(){clearTimeout(tm);box.remove();done();}
  function show(){
    if(k>=sc.length)return end();
    G.$('tgCut').innerHTML=sc[k][1].filter(function(a){return a[0]!=='@';}).map(function(a){var em=a[0];   /* the hero takes the place of '@' */
      var sz=a[4],src=emoSrc(em);if(src){em='<img alt="" src="'+src+'" style="width:1em;height:1em;object-fit:contain">';sz*=1.6;}
      return '<span class="tg-act a-'+a[3]+'" style="left:'+a[1]+'%;top:'+a[2]+'%;font-size:'+sz+'rem;animation-delay:'+a[5]+'s">'+em+'</span>';}).join('');
    var cap=G.$('tgCap'),txt=T(sc[k][0]),n=0;cap.textContent='';
    (function type(){if(n<=txt.length){cap.textContent=txt.slice(0,n++);tm=setTimeout(type,28);}})();
    var h=G.$('tgHero');if(h){h.classList.remove('hop');void h.offsetWidth;h.classList.add('hop');}
    G.$('tgDots').innerHTML=sc.map(function(_,i){return '<i class="'+(i===k?'on':'')+'"></i>';}).join('');
    G.$('tgNext').textContent=k===sc.length-1?'▶ '+T('Start'):T('Next')+' ▶';
  }
  G.$('tgNext').onclick=function(){k++;show();};G.$('tgSkip').onclick=end;
  show();
}
/* real game art instead of emojis in the cutscenes, and a picture background for every world */
var PIC={'🐒':'sp_jungle.png','🧺':'basket.png','🍌':'fruit_lemon.png','🍕':'pizza.png','💰':'coin.png','🛒':'fruit_watermelon.png','🐧':'sp_arctic.png','🏰':'castle.png','🔒':'gate.png',
  '🏗️':'sp_robot.png','🌋':'sp_volcano.png','🪨':'stone.png','☄️':'asteroid0.png','🚀':'ship.png','🛰️':'ship.png','🌴':'sp_jungle.png','⭐':'star.png','🔥':'bolt.png','💥':'bomb.png','🎈':'balloon_red.png','🐟':'fish_blue.png','🐠':'fish_orange.png','🦉':'owl1.png','💎':'gem.png','🐍':'snake.png','🍎':'fruit_apple.png','💣':'bomb.png','👾':'monster0.png','⛽':'coin.png'};
var ART={catch:'jungle',pizza:'kitchen',till:'market',thermo:'arctic',scale:'haunted',grid:'city',lava:'volcano',space:'space',
  party:'party',fishing:'ocean',chests:'island',ski:'arctic',defuse:'lab',wizard:'haunted',owlflight:'forest',rocket:'space',snake:'jungle'};
function bgOf(id,wide){var n=ART[id];return n?'story/bg/'+n+(!wide&&W.innerHeight>W.innerWidth?'_p':'_w')+'.webp':'';}
var GAMES={arith:CATCH,frac:PIZZA,dec:TILL,neg:THERMO,alg:SCALE,geo:GRID,pow:LAVA,stat:SPACE};
/* MAT-58: the Path Runner gets the same intro (with the player's avatar) before it starts */
function runIntro(opt){
  if(!W.MXML5||opt.noIntro)return RUN(opt);
  var th=(THEMES&&(THEMES[opt.topic]||THEMES.arith))||{sky:['#7dd3fc','#bae6fd'],ground:'#65a30d'};
  var ov=D.createElement('div');ov.className='mxrn';ov.id='tgRunIntro';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
  ov.style.setProperty('--sky1',th.sky[0]);ov.style.setProperty('--sky2',th.sky[1]);ov.style.setProperty('--ground',th.ground);
  D.body.appendChild(ov);D.body.classList.add('mxrn-on');
  var G={ov:ov,$:function(i){return ov.querySelector('#'+i);}};
  playScenes(G,'runner',['Puzzle Temple',''],function(){if(ov.parentNode)ov.remove();RUN(opt);});
}
function start(opt){
  opt=opt||{};
  var g=GAMES[opt.topic];
  if(!g||!W.MXML5)return runIntro(opt); /* 🧩 order of operations keeps the Path Runner */
  close();frame(opt,opt.topic,g,g.help);
}
W.mxRunner.start=start;
var stop0=W.mxRunner.stop;W.mxRunner.stop=function(){close();var ri=D.getElementById('tgRunIntro');if(ri){ri.remove();D.body.classList.remove('mxrn-on');}stop0();};
W.mxRunner.games=GAMES;
/* every story game (the chapter games first, then the 1.3.0 ones), for game lists in the app and on the website */
var MORE=[PARTY,FISHING,CHESTS,SKI,DEFUSE,WIZARD,OWL,ROCKET,SNAKE],TOPIC_OF={catch:'arith',pizza:'frac',till:'dec',thermo:'neg',scale:'alg',grid:'geo',lava:'pow',space:'stat'};
W.mxRunner.list=[CATCH,PIZZA,TILL,THERMO,{id:'runner',icon:'🧩',name:'Path Runner',topic:'ops'},SCALE,GRID,LAVA,SPACE].concat(MORE).map(function(g){var lo=LORE[g.id]||['Puzzle Temple','Run along the path and through the door with the right answer, then beat the boss!'];
  return {id:g.id,icon:g.icon,img:emoSrc(g.icon),name:g.name,topic:g.topic||TOPIC_OF[g.id],world:lo[0],story:lo[1],art:bgOf(g.id,1)||'bg_road.jpg'};});
W.mxRunner.emoSrc=emoSrc;W.mxRunner.emoHtml=emoHtml;
W.mxRunner.play=function(id,opt){opt=opt||{};var g=[CATCH,PIZZA,TILL,THERMO,SCALE,GRID,LAVA,SPACE].concat(MORE).filter(function(x){return x.id===id;})[0];
  if(!g)return runIntro({topic:'ops',L:opt.L,onDone:opt.onDone});var tp=g.topic||TOPIC_OF[g.id];close();frame({topic:tp,L:opt.L,onDone:opt.onDone},tp,g,g.help);};

var css=D.createElement('style');
css.textContent='.tg-me{position:absolute;left:14px;bottom:calc(30px + env(safe-area-inset-bottom,0px));z-index:3;width:84px;height:84px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:2.4rem;background:#fff center/cover no-repeat;box-shadow:0 6px 16px rgba(0,0,0,.35);transition:left .35s cubic-bezier(.3,1.4,.5,1),top .35s cubic-bezier(.3,1.4,.5,1)}'
 +'.tg-me.hop{animation:tgHop .5s ease}.tg-me.oops{animation:tgOops .5s ease}.tg-me.jumped{transform:translate(-50%,0)}.tg-me.sink{transition:top .6s ease-in;top:110%!important;opacity:.4}'
 +'@keyframes tgHop{40%{transform:translateY(-40px) scale(1.1)}}@keyframes tgOops{20%,60%{transform:translateX(-10px) rotate(-8deg)}40%,80%{transform:translateX(10px) rotate(8deg)}}'
 +'.tg-cut{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;background:linear-gradient(180deg,var(--sky1),var(--sky2) 70%,var(--ground) 70%)}'
 +'.tg-cut-stage{position:relative;flex:1;overflow:hidden}.tg-act{position:absolute;transform:translate(-50%,-50%);opacity:0;animation-fill-mode:both;animation-duration:1s;line-height:1}'
 +'.tg-cut-main{position:relative;flex:1;display:flex;flex-direction:column;min-height:0}'
 +'.tg-hero{position:absolute;left:4%;bottom:2%;z-index:2;display:flex;flex-direction:column;align-items:center;pointer-events:none;animation:tgHeroIn .6s cubic-bezier(.3,1.5,.5,1) both}'
 +'.tg-hero-av{width:clamp(120px,30vw,200px);height:clamp(150px,38vw,250px);display:flex;align-items:flex-end;justify-content:center;filter:drop-shadow(0 10px 12px rgba(0,0,0,.35));animation:tgHeroIdle 2.4s ease-in-out infinite}'
 +'.tg-hero-av img{width:100%;height:100%;object-fit:contain;object-position:bottom}.tg-hero-e{font-size:5rem;line-height:1}'
 +'.tg-hero-tag{margin-top:-6px;padding:3px 12px;border-radius:99px;background:#fff;color:#4c1d95;font-weight:900;font-size:.82rem;line-height:1.2;box-shadow:0 4px 0 rgba(0,0,0,.2)}'
 +'.tg-hero.hop .tg-hero-av{animation:tgHeroHop .55s cubic-bezier(.3,1.5,.5,1),tgHeroIdle 2.4s .55s ease-in-out infinite}'
 +'@keyframes tgHeroIn{0%{opacity:0;transform:translateX(-60px) scale(.8)}100%{opacity:1;transform:none}}'
 +'@keyframes tgHeroIdle{0%,100%{transform:translateY(0) rotate(-1.5deg)}50%{transform:translateY(-8px) rotate(1.5deg)}}'
 +'@keyframes tgHeroHop{0%{transform:translateY(0) scale(1,1)}30%{transform:translateY(4px) scale(1.08,.92)}60%{transform:translateY(-26px) scale(.96,1.05)}100%{transform:translateY(0) scale(1,1)}}'
 +'@media (prefers-reduced-motion:reduce){.tg-hero,.tg-hero-av,.tg-hero.hop .tg-hero-av{animation:none!important}}'
 +'.tg-act .mh-av{width:1.4em!important;height:1.4em!important;font-size:.7em!important}'
 +'.a-rise{animation-name:aRise}.a-fall{animation-name:aFall;animation-duration:1.4s}.a-bounce{animation:aIn .5s both,aBounce .8s .5s infinite alternate}.a-sway{animation:aIn .5s both,aSway 2s .5s infinite alternate ease-in-out}'
 +'.a-flash{animation:aIn .3s both,aFlash .9s .3s infinite}.a-drift{animation:aIn .6s both,aDrift 4s .6s infinite alternate ease-in-out}.a-slide{animation-name:aSlide}.a-flyin{animation-name:aFly}.a-spin{animation:aIn .5s both,aSpin 3s .5s infinite linear}'
 +'.a-shake{animation:aIn .3s both,aShake .25s .3s infinite}.a-jump{animation:aIn .3s both,aJump 1.2s .3s infinite}'
 +'@keyframes aIn{from{opacity:0;transform:translate(-50%,-50%) scale(.4)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}'
 +'@keyframes aRise{from{opacity:0;transform:translate(-50%,30%)}to{opacity:1;transform:translate(-50%,-50%)}}@keyframes aFall{from{opacity:0;transform:translate(-50%,-300%) rotate(-30deg)}to{opacity:1;transform:translate(-50%,-50%) rotate(10deg)}}'
 +'@keyframes aBounce{to{transform:translate(-50%,-70%)}}@keyframes aSway{from{transform:translate(-50%,-50%) rotate(-6deg)}to{transform:translate(-50%,-50%) rotate(6deg)}}@keyframes aFlash{50%{opacity:.3}}'
 +'@keyframes aDrift{to{transform:translate(-30%,-50%)}}@keyframes aSlide{from{opacity:0;transform:translate(-250%,-50%)}to{opacity:1;transform:translate(-50%,-50%)}}@keyframes aFly{from{opacity:0;transform:translate(150%,-250%) scale(.6)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}'
 +'@keyframes aSpin{to{transform:translate(-50%,-50%) rotate(360deg)}}@keyframes aShake{0%,100%{transform:translate(-50%,-50%)}25%{transform:translate(-54%,-48%)}75%{transform:translate(-46%,-52%)}}'
 +'@keyframes aJump{0%,100%{transform:translate(-50%,-50%)}40%{transform:translate(80%,-160%)}70%{transform:translate(150%,-30%)}}'
 +'.tg-cut-cap{min-height:3.2em;margin:0 16px;padding:14px 18px;border-radius:18px;background:rgba(0,0,0,.6);color:#fff;font-weight:800;font-size:1.15rem;text-align:center}'
 +'.tg-cut-bt{display:flex;justify-content:center;gap:10px;margin:12px 0 6px}.tg-cut-dots{display:flex;justify-content:center;gap:6px;margin-bottom:calc(14px + env(safe-area-inset-bottom,0px))}.tg-cut-dots i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.4)}.tg-cut-dots i.on{background:#fff;width:22px;border-radius:99px}'
 +'.tg-story{z-index:5}.tg-lore{max-width:460px;line-height:1.55;font-size:1.05rem;opacity:.95}'
 +'.mxtg-stage{position:relative;flex:1;min-height:260px;margin-top:6px;display:flex;align-items:center;justify-content:center;touch-action:none}'
 +'.tg-col{display:flex;flex-direction:column;align-items:center;gap:12px;width:100%}.tg-row{display:flex;align-items:center;justify-content:center;gap:28px;width:100%}.tg-row .tg-col{width:auto}'
 /* catch */
 +'.tg-fall{position:absolute;top:-12%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;font-size:2.2rem;pointer-events:none}.tg-fall b{font-size:1.15rem;background:#fde047;color:#3f2d00;border-radius:12px;padding:2px 10px;box-shadow:0 3px 0 rgba(0,0,0,.25)}'
 +'.tg-fall.got{transform:translateX(-50%) scale(1.3)}.tg-basket{position:absolute;bottom:2%;transform:translateX(-50%);font-size:3.4rem;transition:left .08s linear}'
 /* pizza */
 +'.tg-pizza{width:min(66vw,300px);height:auto;filter:drop-shadow(0 8px 0 rgba(0,0,0,.25))}.tg-slice path{fill:#fbbf24;stroke:#b45309;stroke-width:2;cursor:pointer}.tg-slice text{font-size:22px;opacity:0;pointer-events:none}.tg-slice.on path{fill:#f97316}.tg-slice.on text{opacity:1}'
 +'.tg-count,.tg-read{font-weight:900;font-size:1.4rem;background:rgba(0,0,0,.35);padding:6px 16px;border-radius:99px}.tg-read.sm{font-size:1rem}'
 /* till */
 +'.tg-till{font:900 2.2rem/1 ui-monospace,monospace;background:#052e16;color:#4ade80;padding:12px 20px;border-radius:14px;min-width:220px;text-align:right;border:3px solid #14532d}'
 +'.tg-keys{display:grid;grid-template-columns:repeat(3,64px);gap:8px}.tg-keys button{height:56px;border-radius:14px;border:0;background:#fff;color:#14151a;font:900 1.4rem inherit;font-family:inherit;box-shadow:0 4px 0 rgba(0,0,0,.25);cursor:pointer}'
 /* thermometer */
 +'.tg-thermo{position:relative;height:min(46vh,320px);width:90px;display:flex;justify-content:center;touch-action:none;cursor:ns-resize}.tg-ticks{position:absolute;left:0;top:0;bottom:30px;width:34px}.tg-ticks span{position:absolute;right:0;transform:translateY(-50%);font-size:.75rem;font-weight:800}'
 +'.tg-tube{position:relative;margin-left:30px;width:22px;height:calc(100% - 30px);border-radius:12px;background:rgba(255,255,255,.85);overflow:hidden;display:flex;align-items:flex-end}.tg-tube i{display:block;width:100%;background:#ef4444;transition:height .05s}'
 +'.tg-bulb{position:absolute;bottom:0;left:calc(50% + 15px);transform:translateX(-50%);width:40px;height:40px;border-radius:50%;background:#ef4444;border:4px solid rgba(255,255,255,.85)}'
 /* scale */
 +'.tg-scale{position:relative;width:min(84vw,420px);height:150px}.tg-beam{position:absolute;left:0;right:0;top:20px;height:10px;background:#e5e7eb;border-radius:6px;transition:transform .5s cubic-bezier(.3,1.6,.5,1)}'
 +'.tg-pan{position:absolute;top:14px;width:42%;padding:10px 4px;border-radius:0 0 40px 40px;background:rgba(255,255,255,.92);color:#1e1b4b;text-align:center;font-weight:900;font-size:1.3rem}.tg-pan.l{left:0}.tg-pan.r{right:0}'
 +'.tg-post{position:absolute;left:50%;top:26px;bottom:0;width:12px;transform:translateX(-50%);background:#9ca3af;border-radius:6px}'
 +'.tg-weights{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}.tg-weights button{min-height:52px;padding:0 18px;border-radius:14px;border:3px solid #fff;background:var(--door);color:#fff;font:900 1.15rem inherit;font-family:inherit;cursor:pointer;box-shadow:0 4px 0 rgba(0,0,0,.25)}'
 /* grid */
 +'.tg-grid{display:grid;gap:4px;width:min(90vw,440px)}.tg-cell{aspect-ratio:1;border-radius:6px;border:0;background:rgba(255,255,255,.22);cursor:pointer;padding:0}.tg-cell.on{background:#fde047;box-shadow:inset 0 -4px 0 rgba(0,0,0,.2)}'
 /* lava */
 +'.tg-holes{display:grid;grid-template-columns:repeat(3,1fr);gap:18px 14px;width:min(92vw,460px)}.tg-hole{position:relative;height:88px;border-radius:50%/40%;background:radial-gradient(#fb923c,#b91c1c 70%);box-shadow:inset 0 6px 12px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center}'
 +'.tg-rock{min-width:78px;min-height:58px;padding:0 10px;border-radius:40% 45% 38% 42%;border:0;background:#57534e;color:#fff;font:900 1.15rem inherit;font-family:inherit;cursor:pointer;box-shadow:0 6px 0 #292524}.tg-rock.up{animation:tgUp .25s ease-out}.tg-rock.hit{background:#fde047;color:#14151a}'
 +'@keyframes tgUp{from{transform:translateY(30px) scale(.6)}}'
 +'.tg-bar{position:absolute;left:8%;right:8%;bottom:0;height:8px;border-radius:99px;background:rgba(0,0,0,.35);overflow:hidden}.tg-bar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#fde047,#f97316)}'
 /* space */
 +'.tg-ast{position:absolute;display:flex;flex-direction:column;align-items:center;border:0;background:none;color:#fff;cursor:pointer;font-family:inherit;padding:0}.tg-ast span{font-size:3rem}.tg-ast b{margin-top:-14px;font-size:1.15rem;background:rgba(15,23,42,.85);border:2px solid #93c5fd;border-radius:12px;padding:2px 10px}'
 +'.tg-ast.boom span{transform:scale(1.6);opacity:.3}.tg-ship{position:absolute;bottom:6%;left:50%;transform:translateX(-50%) rotate(-45deg);font-size:2.8rem}';
css.textContent+='.mx-e{width:1.15em;height:1.15em;object-fit:contain;vertical-align:-.22em;display:inline-block}.tg-act img.mx-e{width:1em;height:1em}'
 /* 1.3.0 games */
 +'.tg-bal{position:absolute;bottom:-30%;transform:translateX(-50%);border:0;background:none;padding:0;cursor:pointer;display:flex;flex-direction:column;align-items:center}.tg-bal img{width:clamp(64px,16vw,96px);height:auto;pointer-events:none}.tg-bal b{position:absolute;top:24%;font:900 1.15rem inherit;font-family:inherit;color:#fff;text-shadow:0 2px 3px rgba(0,0,0,.7)}.tg-bal.pop{transform:translateX(-50%) scale(1.5);opacity:0;transition:.25s}'
 +'.tg-pond{position:absolute;inset:0 0 10px;border-radius:24px;background:linear-gradient(rgba(14,165,233,.15),rgba(3,105,161,.45))}.tg-fish{position:absolute;border:0;background:none;padding:0;cursor:pointer;display:flex;align-items:center;gap:4px}.tg-fish img{width:clamp(60px,14vw,90px);transition:transform .2s}.tg-fish.flip img{transform:scaleX(-1)}.tg-fish b{font:900 1.1rem inherit;font-family:inherit;background:#fff;color:#0c4a6e;border-radius:10px;padding:2px 8px}.tg-fish.hooked{transform:translateY(-40px);transition:.3s}'
 +'.tg-chests{display:flex;gap:14px;flex-wrap:wrap;justify-content:center}.tg-chest{position:relative;width:110px;height:100px;border:0;background:none;cursor:pointer;padding:0;animation:tgWob 1.6s ease-in-out infinite}.tg-chest .box{position:absolute;left:0;right:0;bottom:0;height:58%;border-radius:8px;background:linear-gradient(#a16207,#713f12);border:3px solid #fbbf24}.tg-chest .lid{position:absolute;left:0;right:0;top:8%;height:36%;border-radius:40px 40px 6px 6px;background:linear-gradient(#ca8a04,#854d0e);border:3px solid #fbbf24;transform-origin:10% 100%;transition:transform .35s}.tg-chest b{position:absolute;left:50%;bottom:16%;transform:translateX(-50%);background:#fde047;color:#422006;border-radius:10px;padding:2px 8px;font:900 1.05rem inherit;font-family:inherit;white-space:nowrap}.tg-chest .gem{position:absolute;left:50%;top:10%;width:46px;transform:translate(-50%,20px) scale(.3);opacity:0;transition:.4s}.tg-chest.open .lid{transform:rotate(-70deg)}.tg-chest.open .gem{opacity:1;transform:translate(-50%,-40px) scale(1)}.tg-chest.trap{animation:tgOops .5s}.tg-chest:disabled{cursor:default}'
 +'@keyframes tgWob{50%{transform:rotate(2deg)}}'
 +'.tg-slope{position:relative;width:min(94vw,640px);height:200px}.tg-line{position:absolute;left:4%;right:4%;top:60%;height:6px;background:#e0f2fe;border-radius:3px}.tg-tick{position:absolute;top:-14px;transform:translateX(-50%);border:0;background:none;padding:0;cursor:pointer;display:flex;flex-direction:column;align-items:center;color:#fff;font-weight:900;font-family:inherit}.tg-tick i{width:4px;height:32px;background:#fff;border-radius:2px}.tg-tick.zero i{height:42px;background:#fde047}.tg-tick span{font-size:.8rem;margin-top:4px;text-shadow:0 1px 3px #000}.tg-tick.good i{background:#22c55e;width:8px}.tg-tick.bad i{background:#ef4444;width:8px}.tg-skier{position:absolute;top:8%;width:64px;transform:translateX(-50%);transition:left .55s cubic-bezier(.3,1.4,.6,1);pointer-events:none;left:calc(4% + 46%)}'
 +'.tg-bombbox{position:relative;display:flex;align-items:center;gap:12px}.tg-bomb{width:110px;animation:tgWob .5s infinite}.tg-clock{font:900 2.4rem/1 ui-monospace,monospace;background:#111;color:#4ade80;padding:8px 14px;border-radius:12px;border:3px solid #374151;min-width:96px;text-align:center}.tg-clock.hot{color:#f87171}.tg-bombbox.boom .tg-bomb{transform:scale(1.6);filter:brightness(2);transition:.2s}'
 +'.tg-wires{display:flex;flex-direction:column;gap:10px;width:min(90vw,420px)}.tg-wire{display:flex;align-items:center;gap:10px;border:0;background:rgba(0,0,0,.35);border-radius:14px;padding:8px 12px;cursor:pointer;color:#fff;font:900 1.15rem inherit;font-family:inherit}.tg-wire i{flex:1;height:10px;border-radius:5px;background:var(--wc)}.tg-wire.cut i{background:linear-gradient(90deg,var(--wc) 45%,transparent 45% 55%,var(--wc) 55%)}'
 +'.tg-arena{position:relative;height:170px;width:min(90vw,420px);display:flex;justify-content:center;align-items:flex-end}.tg-mon{width:140px;animation:mxrnBob .6s ease-in-out infinite alternate}.tg-mon.hurt{animation:tgOops .4s;filter:brightness(1.8) hue-rotate(-40deg)}.tg-mon.attack{animation:tgHop .5s}.tg-zap{position:absolute;left:10%;bottom:30%;width:24px;height:24px;border-radius:50%;opacity:0;background:radial-gradient(#fff,#a855f7)}.tg-zap.hit{animation:tgZap .4s forwards}.tg-zap.miss{animation:tgFizz .4s forwards;background:radial-gradient(#fff,#6b7280)}'
 +'@keyframes tgZap{0%{opacity:1;transform:translate(0,0)}100%{opacity:1;transform:translate(220px,-20px) scale(2.5)}}@keyframes tgFizz{0%{opacity:1}100%{opacity:0;transform:translate(80px,40px) scale(.3)}}'
 +'.tg-spells{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:min(90vw,420px)}.tg-spell{min-height:54px;border-radius:14px;border:3px solid #c4b5fd;background:linear-gradient(#6d28d9,#4c1d95);color:#fff;font:900 1.15rem inherit;font-family:inherit;cursor:pointer}'
 +'.tg-sky3{position:absolute;inset:0}.tg-ring{position:absolute;width:96px;height:96px;margin-left:-48px;border-radius:50%;border:10px solid #fbbf24;background:rgba(255,255,255,.08);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}.tg-ring b{background:#fff;color:#1f2937;border-radius:10px;padding:2px 8px;font:900 1.05rem inherit;font-family:inherit}.tg-ring.pass{border-color:#22c55e}.tg-ring.miss{border-color:#ef4444}.tg-owl{position:absolute;left:12%;width:78px;transform:translateY(-50%);transition:top .2s;pointer-events:none;margin-top:48px}'
 +'.tg-launch{position:relative;width:120px;height:min(48vh,330px);border-radius:16px;background:linear-gradient(rgba(255,255,255,.05),rgba(255,255,255,.15))}.tg-rk{position:absolute;left:50%;width:70px;transform:translateX(-50%) rotate(-45deg);transition:bottom .6s cubic-bezier(.3,1.3,.6,1)}.tg-rk.fizzle{animation:tgOops .5s}.tg-pad{position:absolute;left:10%;right:10%;bottom:0;height:10px;background:#9ca3af;border-radius:4px}.tg-alt{position:absolute;top:6px;left:0;right:0;text-align:center;font-weight:900}'
 +'.tg-cans{display:flex;flex-direction:column;gap:10px}.tg-can{display:flex;align-items:center;gap:10px;border:0;border-radius:14px;padding:8px 14px;background:#fff;color:#1f2937;font:900 1.15rem inherit;font-family:inherit;cursor:pointer}.tg-can i{width:22px;height:30px;border-radius:5px;background:linear-gradient(#ef4444,#b91c1c)}'
 +'.tg-garden{position:absolute;inset:0 0 10px;border-radius:24px;background:rgba(22,101,52,.35)}.tg-apple{position:absolute;transform:translate(-50%,-50%);border:0;background:none;padding:0;cursor:pointer;display:flex;flex-direction:column;align-items:center}.tg-apple img{width:58px}.tg-apple b{background:#fff;color:#14532d;border-radius:10px;padding:1px 8px;font:900 1.05rem inherit;font-family:inherit}.tg-apple.eaten{opacity:0;transition:.3s}.tg-apple.bad{animation:tgOops .5s}.tg-snake{position:absolute;width:80px;transform:translate(-50%,-50%);transition:left .45s ease,top .45s ease;pointer-events:none}';
D.head.appendChild(css);
if(W.trAdd)W.trAdd({'Banana Catch':'Attrape-banane','Pizza Maker':'Pizzaïolo','Cash Register':'Caisse','Thermometer':'Thermomètre','Balance Scale':'Balance','Grid Builder':'Bâtisseur','Lava Jump':'Saut de lave','Asteroid Blaster':'Chasse aux astéroïdes','Skip':'Passer','Next':'Suivant','You':'Toi',
  'Round':'Manche','You won!':'Gagné !','Serve!':'Servir !','slices':'parts','Check':'Vérifier','Build':'Construire','Tap two corners':'Touche deux coins','area':'aire','perimeter':'périmètre','Area':'Aire','and perimeter':'et périmètre',
  'Put toppings on':'Garnis','of the pizza':'de la pizza','This pizza has':'Cette pizza a','slices. Top':'parts. Garnis','of it':'de celle-ci','Top':'Garnis','off':'de réduction','New price?':'Nouveau prix ?','It costs':'Ça coûte','You pay':'Tu paies','Change?':'Monnaie ?',
  'It is':'Il fait','It gets':'Il fait','warmer':'de plus','colder':'de moins','Now?':'Maintenant ?','Day':'Jour','night':'nuit','How many degrees colder is the night?':'De combien de degrés la nuit est-elle plus froide ?',
  'Balance the scale':'Équilibre la balance','Build a rectangle with area':'Construis un rectangle d’aire','Build a rectangle with perimeter':'Construis un rectangle de périmètre',
  'Drag or tap to move the basket, or use ← →. Catch the right answer!':'Glisse ou touche pour bouger le panier, ou ← →. Attrape la bonne réponse !','Tap slices to add toppings, then serve the pizza.':'Touche les parts pour les garnir, puis sers la pizza.',
  'Type the amount on the keypad, then press OK.':'Tape le montant puis appuie sur OK.','Drag the thermometer (or use ↑ ↓) to the answer, then check.':'Glisse le thermomètre (ou ↑ ↓) jusqu’à la réponse, puis vérifie.',
  'Pick the weight that makes the scale balance.':'Choisis le poids qui équilibre la balance.','Tap one corner, then the opposite corner, to draw a building. Then build it.':'Touche un coin, puis le coin opposé, pour dessiner un bâtiment. Puis construis-le.',
  'Rocks pop out of the lava. Tap the one with the right answer!':'Des rochers sortent de la lave. Touche celui avec la bonne réponse !','Tap the asteroid with the right answer to blast it!':'Touche l’astéroïde avec la bonne réponse pour le détruire !'});
})();
