/* =====================================================================
   🎄 Matix Christmas event (1.2.6 build 40 and 1.2.7 build 41, and the website).
   The same file runs in the Android app (js/matix-xmas.js), the Apple app (Web/js/matix-xmas.js)
   and matixthemathclub.com (assets/matix-xmas.js).

   - The owner picks any date and time (Owner → the event page) and everyone sees a countdown on Home.
   - Nothing starts by itself: when the time comes the owner, who has to be there, presses Start.
   - While it is live, every member answers the same 12 Christmas math questions (same seed for all).
   - Rewards are saved in the database and stay forever, after any update:
       a Christmas badge (Badges in My User / My account), points, a Christmas theme (apps),
       Christmas avatar items (Santa hat for everyone, antlers at 6 right, elf hat + snowflake at 9 right)
       and two Christmas games (Tree Trim, Snowball Sums).
   - The snow and the Christmas look moved to matix-season.js in 1.2.9 (they follow the date).

   Database (new paths, nothing old changes; store apps 1.2.4 to 1.2.7 (39) never read them):
     /events/xmas                    {id, title, at, durMin, seed, state: scheduled|live|ended, startedAt, endsAt, by}
     /eventPlays/<id>/<user>         {score, right, total, at}
     /eventRewards/<user>/<id>       {badge, theme, games, items:{hat:[...], extra:[...]}, points, right, at}
   ===================================================================== */
(function(){
'use strict';
var W=window,D=document;
if(W.__mxXmas)return;W.__mxXmas=true;

/* ---------- the same helpers in the apps and on the website ---------- */
function site(){return W.mxSite||null;}
function me(){try{var s=site();return s?s.me():(W.ME||null);}catch(e){return null;}}
function isOwner(){try{var s=site();return s?!!s.isOwner():(typeof W.isOwner==='function'&&!!W.isOwner());}catch(e){return false;}}
function call(fn,args){try{return Promise.resolve(fn.apply(null,args)).then(function(v){return v==null?null:v;},function(){return null;});}catch(e){return Promise.resolve(null);}}
function get(p){var s=site();return call(s?s.fbGet:W.fbGet,[p]);}
function put(p,v){var s=site();return call(s?s.fbPut:W.fbPut,[p,v]);}
/* a read that tells "not there" (null) from "could not read" (rejects), so rewards are never given twice */
function getStrict(p){
  var s=site();
  if(s)return Promise.resolve().then(function(){return s.fbGet(p);}).then(function(v){return v==null?null:v;});
  var u=typeof W.fbU==='function'?W.fbU(p):Promise.resolve(W.FB+p+'.json');
  return u.then(function(x){return fetch(x);}).then(function(r){if(!r.ok)throw new Error('db '+r.status);return r.json();});
}
function toast(m,k){try{var s=site();if(s)s.toast(m,k);else if(W.toast)W.toast(m,k);}catch(e){}}
function T(s){try{return typeof W.tr==='function'?W.tr(s):s;}catch(e){return s;}}
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function enc(s){return encodeURIComponent(s);}
function $(id){return D.getElementById(id);}
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch(e){return null;}}

var EVP='/events/xmas';
var EV=null,EV_AT=0,REW=null,REW_FOR=null,PLAY=null;
var ITEMS={hat:['santa','antlers','elf'],extra:['snowflake']};   /* event-only avatar parts (never in chests) */
var THEME={b:'#C62828',b2:'#14532D',a:'#FBBF24',name:'Christmas'};

/* ---------- event state ---------- */
function state(ev){
  ev=ev||EV;if(!ev||!ev.id)return 'none';
  var now=Date.now();
  if(ev.state==='live'){if(ev.endsAt&&now>ev.endsAt)return 'ended';return 'live';}
  if(ev.state==='ended')return 'ended';
  return now<(ev.at||0)?'soon':'waiting';   /* waiting: the time has come, the owner has not pressed Start yet */
}
function loadEvent(force){
  if(!force&&Date.now()-EV_AT<15000)return Promise.resolve(EV);
  return get(EVP).then(function(v){EV_AT=Date.now();EV=(v&&v.id)?v:null;return EV;});
}
function loadRewards(force){
  var u=me();if(!u){REW=null;REW_FOR=null;return Promise.resolve(null);}
  if(!force&&REW_FOR===u)return Promise.resolve(REW);
  return get('/eventRewards/'+enc(u)).then(function(v){REW=v||{};REW_FOR=u;return REW;});
}
function has(kind){var r=REW||{};return Object.keys(r).some(function(k){return r[k]&&r[k][kind];});}
/* the avatar pickers ask: is this event-only item owned? */
W.mxXmasHas=function(cat,name){
  var r=REW||{};return Object.keys(r).some(function(k){var it=r[k]&&r[k].items;return it&&it[cat]&&it[cat].indexOf(name)>-1;});
};
W.mxXmasEventOnly=function(cat,name){return !!(ITEMS[cat]&&ITEMS[cat].indexOf(name)>-1);};

/* ---------- seeded questions: the same 12 for everybody ---------- */
function rng(seed){var a=(seed>>>0)||1;return function(){a=(a+0x6D2B79F5)>>>0;var t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
function ri(r,a,b){return a+Math.floor(r()*(b-a+1));}
var MAKERS=[
  function(r){var a=ri(r,4,9),b=ri(r,6,12);return ['🎅 Santa has '+a+' sacks with '+b+' presents in each. How many presents is that?',a*b];},
  function(r){var a=ri(r,25,80),b=ri(r,8,24);return ['🍪 There were '+a+' cookies on the plate. Santa ate '+b+'. How many are left?',a-b];},
  function(r){var b=ri(r,3,9),k=ri(r,4,12);return ['🍬 '+(b*k)+' candy canes are shared equally between '+b+' elves. How many does each elf get?',k];},
  function(r){var a=ri(r,120,480),b=ri(r,60,350);return ['🦌 Rudolph flew '+a+' km before midnight and '+b+' km after. How far did he fly?',a+b];},
  function(r){var a=ri(r,5,9),b=ri(r,6,10),c=ri(r,3,12);return ['🎄 The tree has '+a+' rows of '+b+' lights, and '+c+' lights are broken. How many lights still shine?',a*b-c];},
  function(r){var a=ri(r,2,9),b=ri(r,2,6),c=ri(r,2,6);return ['⛄ Work it out: '+a+' + '+b+' × '+c,a+b*c];},
  function(r){var d=[2,3,4,5][ri(r,0,3)],k=ri(r,3,9);return ['✨ 1/'+d+' of '+(d*k)+' ornaments are gold. How many are gold?',k];},
  function(r){var p=[10,20,25,50][ri(r,0,3)],t=ri(r,2,8)*20;return ['🛍️ A sled costs '+t+' coins. In the Christmas sale it is '+p+'% off. How many coins do you save?',t*p/100];},
  function(r){var a=ri(r,3,8);return ['❄️ A snowflake has 6 arms. How many arms do '+a+' snowflakes have?',6*a];},
  function(r){var h=ri(r,1,4),m=[15,30,45][ri(r,0,2)];return ['🕰️ The Christmas film starts at 5:00 and lasts '+h+' h '+m+' min. How many minutes long is it?',h*60+m];},
  function(r){var a=ri(r,11,19);return ['🔔 What is '+a+' squared?',a*a];},
  function(r){var x=ri(r,3,12),b=ri(r,4,15),k=ri(r,2,5);return ['🎁 Solve for x: '+k+'x + '+b+' = '+(k*x+b),x];},
  function(r){var a=ri(r,2,5),b=ri(r,2,5);return ['🧦 Each stocking holds '+a+' toys and '+b+' sweets. How many things are in 8 stockings?',(a+b)*8];},
  function(r){var a=ri(r,100,999);return ['🌟 Round '+a+' to the nearest ten.',Math.round(a/10)*10];}
];
function questions(seed,makers){
  var MK=makers||MAKERS,r=rng(seed),order=MK.map(function(_,i){return i;});
  for(var i=order.length-1;i>0;i--){var j=Math.floor(r()*(i+1)),t=order[i];order[i]=order[j];order[j]=t;}
  return order.slice(0,12).map(function(i){
    var q=MK[i](r),ans=q[1],opts=[ans],tries=0;
    while(opts.length<4&&tries++<50){var d=ans+(ri(r,1,9)*(r()<.5?-1:1))*(ans>40?ri(r,1,3):1);if(d>=0&&opts.indexOf(d)<0)opts.push(d);}
    while(opts.length<4)opts.push(ans+opts.length*7);
    for(var k=opts.length-1;k>0;k--){var m=Math.floor(r()*(k+1)),s=opts[k];opts[k]=opts[m];opts[m]=s;}
    return {q:q[0],a:ans,opts:opts};
  });
}

/* ---------- rewards (once per member per event; kept forever) ---------- */
function grant(right,score){
  var u=me();if(!u||!EV)return Promise.resolve(null);
  var id=EV.id,path='/eventRewards/'+enc(u)+'/'+enc(id);
  return getStrict(path).then(function(old){
    if(old){if(!old.paid)payPoints(path,old);return old;}   /* already given: nothing twice */
    var items={hat:['santa'],extra:[]};
    if(right>=6)items.hat.push('antlers');
    if(right>=9){items.hat.push('elf');items.extra.push('snowflake');}
    var pts=20+right*10;
    var rec={badge:true,theme:true,games:true,items:items,points:pts,paid:false,right:right,score:score,at:Date.now()};
    return put(path,rec).then(function(ok){
      if(!ok)return null;
      REW=REW||{};REW[id]=rec;REW_FOR=u;
      payPoints(path,rec);
      return rec;
    });
  })['catch'](function(){return null;});
}
/* the database adds the points itself, so nothing is overwritten; "paid" stops a second time */
function payPoints(path,rec){
  var u=me();if(!u||!rec||rec.paid||!rec.points)return;
  put('/points/'+enc(u),{'.sv':{increment:rec.points}}).then(function(r){if(r==null)return;rec.paid=true;put(path+'/paid',true);});
}

/* ---------- styles ---------- */
var css=D.createElement('style');
css.textContent=''
 +'.xm-ban{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:12px auto;max-width:860px;padding:14px 16px;border-radius:18px;color:#fff;background:linear-gradient(135deg,#b91c1c,#166534);box-shadow:0 10px 24px -12px rgba(0,0,0,.5);font-weight:700;cursor:pointer;position:relative;overflow:hidden}'
 +'.xm-ban b{font-size:1.05rem}.xm-ban .xm-cd{font-variant-numeric:tabular-nums;background:rgba(0,0,0,.22);padding:4px 10px;border-radius:999px}.xm-ban .xm-go{margin-left:auto;background:#fff;color:#b91c1c;border:0;border-radius:999px;padding:8px 14px;font:inherit;font-weight:900;cursor:pointer}'
 +'.xm-ban .xm-live{background:#facc15;color:#7f1d1d;padding:2px 8px;border-radius:6px;animation:xmPulse 1.2s ease-in-out infinite}@keyframes xmPulse{50%{opacity:.55}}'
 +'.xm-ov{position:fixed;inset:0;z-index:100008;overflow:auto;background:radial-gradient(ellipse at top,#14532d,#0b1f14 70%);color:#fff;padding:16px 16px 60px;font-family:inherit}'
 +'.xm-in{max-width:720px;margin:0 auto}.xm-top{display:flex;align-items:center;gap:10px;margin-bottom:10px}.xm-top button{border:0;background:rgba(255,255,255,.14);color:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-weight:800;cursor:pointer}'
 +'.xm-h{font-size:clamp(1.5rem,5vw,2.2rem);margin:8px 0 4px}.xm-sub{opacity:.85;margin:0 0 14px;line-height:1.45}'
 +'.xm-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;margin:12px 0}'
 +'.xm-card label{display:block;font-weight:700;margin:8px 0 4px}.xm-card input,.xm-card select{width:100%;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:#fff;font:inherit}'
 +'.xm-btn{display:inline-block;border:0;border-radius:999px;padding:12px 20px;font:inherit;font-weight:900;cursor:pointer;background:#facc15;color:#7f1d1d;margin:6px 6px 0 0}.xm-btn.red{background:#ef4444;color:#fff}.xm-btn.ghost{background:rgba(255,255,255,.14);color:#fff}.xm-btn[disabled]{opacity:.5;cursor:default}'
 +'.xm-big{font-size:clamp(2rem,9vw,3.4rem);font-weight:900;font-variant-numeric:tabular-nums;text-align:center;margin:10px 0}'
 +'.xm-q{font-size:clamp(1.15rem,4vw,1.5rem);font-weight:800;line-height:1.4;margin:12px 0}'
 +'.xm-opts{display:grid;grid-template-columns:1fr 1fr;gap:12px}.xm-opts button{border:0;border-radius:16px;padding:18px 10px;font:inherit;font-size:1.3rem;font-weight:900;cursor:pointer;color:#fff;background:#b91c1c;box-shadow:0 5px 0 rgba(0,0,0,.3);-webkit-user-select:none;user-select:none}'
 +'.xm-opts button:nth-child(2){background:#15803d}.xm-opts button:nth-child(3){background:#1d4ed8}.xm-opts button:nth-child(4){background:#a16207}.xm-opts button.ok{outline:5px solid #facc15}.xm-opts button.no{opacity:.45}'
 +'.xm-bar{height:10px;border-radius:99px;background:rgba(255,255,255,.18);overflow:hidden}.xm-bar i{display:block;height:100%;background:#facc15;transition:width .25s linear}'
 +'.xm-lb{list-style:none;padding:0;margin:8px 0}.xm-lb li{display:flex;justify-content:space-between;padding:8px 10px;border-radius:10px}.xm-lb li:nth-child(odd){background:rgba(255,255,255,.06)}.xm-lb li.me{background:rgba(250,204,21,.25)}'
 +'.xm-rw{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}.xm-rw div{background:rgba(255,255,255,.1);border-radius:14px;padding:12px;text-align:center;font-weight:700}.xm-rw span{display:block;font-size:2rem}.xm-rw .off{opacity:.4}'
 +'@media (prefers-reduced-motion:reduce){.xm-ban .xm-live{animation:none}}'
 +'.xm-badges{display:flex;flex-wrap:wrap;gap:10px;margin-top:8px}.xm-badge{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:14px;background:linear-gradient(135deg,#fee2e2,#dcfce7);color:#14532d;font-weight:800}.xm-badge span{font-size:1.8rem}'
 +'.xm-games{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}';
D.head.appendChild(css);

/* ---------- countdown text ---------- */
function two(n){return (n<10?'0':'')+n;}
function left(ms){
  ms=Math.max(0,ms);var s=Math.floor(ms/1000),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),x=s%60;
  return (d?d+' '+T('d')+' ':'')+two(h)+':'+two(m)+':'+two(x);
}
function when(ts){try{return new Date(ts).toLocaleString([], {weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});}catch(e){return new Date(ts).toString();}}

/* ---------- the Home banner ---------- */
function onHome(){
  if(site()){var h=(location.hash||'').replace(/^#\/?/,'').split(/[/?]/)[0];return location.pathname==='/'&&(!h||h==='home');}
  try{var t=W.activeTab&&W.activeTab();return !t||t.kind==='home';}catch(e){return false;}
}
function bannerHtml(){
  var st=state(),title=E((EV&&EV.title)||T('Christmas Math Event'));
  if(st==='soon')return '<b>🎄 '+title+'</b><span>'+E(T('starts in'))+'</span><span class="xm-cd" id="xmCd">'+left(EV.at-Date.now())+'</span><button type="button" class="xm-go">'+E(T('See more'))+'</button>';
  if(st==='waiting')return '<b>🎅 '+title+'</b><span>'+E(T('It starts as soon as the owner is here!'))+'</span><button type="button" class="xm-go">'+E(T('Open'))+'</button>';
  if(st==='live')return '<span class="xm-live">LIVE</span><b>🎄 '+title+'</b><button type="button" class="xm-go">'+E(T('Join now!'))+'</button>';
  if(st==='ended'&&EV&&Date.now()-(EV.endsAt||EV.at||0)<3*86400000)return '<b>🎁 '+title+'</b><span>'+E(T('is over. See the winners and your rewards.'))+'</span><button type="button" class="xm-go">'+E(T('Results'))+'</button>';
  if(st==='none'&&isOwner()&&!(W.mxSeason&&W.mxSeason.now()==='newyear'))return '<b>🎄 '+E(T('Christmas Math Event'))+'</b><span>'+E(T('Owner: pick a date and time for the live event.'))+'</span><button type="button" class="xm-go">'+E(T('Set it up'))+'</button>';
  return '';
}
function paintBanner(){
  var c=$('content'),b=$('xmBan');
  if(!c||!onHome()){if(b)b.remove();return;}
  var h=bannerHtml();
  if(!h){if(b)b.remove();return;}
  if(!b){b=D.createElement('div');b.id='xmBan';b.className='xm-ban';b.setAttribute('role','button');b.tabIndex=0;b.onclick=openEvent;b.onkeydown=function(e){if(e.key==='Enter')openEvent();};c.insertBefore(b,c.firstChild);}
  if(b.dataset.h!==h){b.innerHTML=h;b.dataset.h=h;}
}
function tick(){
  var cd=$('xmCd');if(cd&&EV)cd.textContent=left(EV.at-Date.now());
  var oc=$('xmOvCd');if(oc&&EV)oc.textContent=left(EV.at-Date.now());
  if(EV&&state()==='soon'&&EV.at-Date.now()<=0){paintBanner();if($('xmOv'))drawEvent();}
}

/* ---------- the event page ---------- */
function shell(){
  var ov=$('xmOv');
  if(!ov){ov=D.createElement('div');ov.id='xmOv';ov.className='xm-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');D.body.appendChild(ov);}
  return ov;
}
function closeEvent(){var ov=$('xmOv');if(ov)ov.remove();PLAY=null;paintBanner();}
function openEvent(){
  var ov=shell();ov.innerHTML='<div class="xm-in"><p class="xm-sub">'+E(T('Loading…'))+'</p></div>';
  Promise.all([loadEvent(true),loadRewards(true)]).then(drawEvent);
}
W.mxXmasOpen=openEvent;
function top(){return '<div class="xm-top"><button type="button" id="xmX">← '+E(T('Back'))+'</button></div>';}
function drawEvent(){
  var ov=$('xmOv');if(!ov)return;
  var st=state(),u=me(),title=(EV&&EV.title)||T('Christmas Math Event');
  var h='<div class="xm-in">'+top()+'<div class="xm-big" aria-hidden="true">🎄</div><h1 class="xm-h">'+E(title)+'</h1>';
  if(st==='none')h+='<p class="xm-sub">'+E(T('No Christmas event is planned yet. Check back soon!'))+'</p>';
  if(st==='soon')h+='<p class="xm-sub">'+E(T('Starts'))+' '+E(when(EV.at))+'</p><div class="xm-big" id="xmOvCd">'+left(EV.at-Date.now())+'</div><p class="xm-sub">'+E(T('When it starts, everyone answers the same 12 Christmas math questions. Everybody who finishes wins Christmas rewards that stay with you forever.'))+'</p>';
  if(st==='waiting')h+='<p class="xm-sub">'+E(T('It is time! The event starts as soon as the owner presses Start. Stay on this page.'))+'</p>';
  if(st==='live'||st==='ended')h+='<div id="xmPlay"></div>';
  h+='<div id="xmRewards"></div><div id="xmBoard"></div>';
  if(isOwner())h+=ownerHtml(st);
  h+='</div>';
  ov.innerHTML=h;
  $('xmX').onclick=closeEvent;
  if(isOwner())wireOwner(st);
  if(st==='live'||st==='ended')drawPlay(st);
  drawRewards();drawBoard();
  if(!u&&st!=='none'){var p=$('xmRewards');if(p)p.innerHTML='<div class="xm-card">'+E(T('Sign in to take part and win the rewards.'))+'</div>';}
}
function rewardsHtml(rec){
  var it0=(rec&&rec.items)||{},it={hat:it0.hat||[],extra:it0.extra||[]},r=function(on,e,t){return '<div class="'+(on?'':'off')+'"><span>'+e+'</span>'+E(T(t))+'</div>';};
  return '<div class="xm-rw">'
    +r(rec&&rec.badge,'🏅','Christmas 2026 badge')+r(rec&&rec.points,'⭐',rec&&rec.points?('+'+rec.points+' '+T('points')):T('Points'))
    +r(rec&&rec.theme,'🎨','Christmas theme')+r(rec&&rec.games,'🎮','2 Christmas games')
    +r(it.hat.indexOf('santa')>-1,'🎅','Santa hat')+r(it.hat.indexOf('antlers')>-1,'🦌','Reindeer antlers (6 right)')
    +r(it.hat.indexOf('elf')>-1,'🧝','Elf hat (9 right)')+r(it.extra.indexOf('snowflake')>-1,'❄️','Snowflake (9 right)')+'</div>';
}
function drawRewards(){
  var box=$('xmRewards');if(!box||!EV)return;
  var rec=(REW||{})[EV.id];
  box.innerHTML='<div class="xm-card"><h3 style="margin:0 0 8px">🎁 '+E(T(rec?'Your rewards':'Rewards to win'))+'</h3>'+rewardsHtml(rec||null)
    +(rec&&rec.games?'<div class="xm-games"><button type="button" class="xm-btn" data-g="tree">🎄 '+E(T('Tree Trim'))+'</button><button type="button" class="xm-btn ghost" data-g="snow">❄️ '+E(T('Snowball Sums'))+'</button></div>':'')+'</div>';
  box.querySelectorAll('[data-g]').forEach(function(b){b.onclick=function(){playGame(b.dataset.g);};});
}
function drawBoard(){
  var box=$('xmBoard');if(!box||!EV||state()==='soon'||state()==='waiting')return;
  get('/eventPlays/'+enc(EV.id)).then(function(o){
    var arr=Object.keys(o||{}).map(function(k){var v=o[k]||{};return {u:k,s:Number(v.score)||0,r:Number(v.right)||0};}).sort(function(a,b){return b.s-a.s;});
    if(!$('xmBoard'))return;
    box.innerHTML='<div class="xm-card"><h3 style="margin:0">🏆 '+E(T('Leaderboard'))+'</h3><p class="xm-sub" style="margin:4px 0 0">'+arr.length+' '+E(T('players'))+'</p><ol class="xm-lb">'
      +arr.slice(0,10).map(function(x,i){return '<li class="'+(x.u===me()?'me':'')+'"><span>'+(i<3?['🥇','🥈','🥉'][i]:(i+1)+'.')+' @'+E(x.u)+'</span><b>'+x.s+'</b></li>';}).join('')+'</ol></div>';
  });
}
function drawPlay(st){
  var box=$('xmPlay'),u=me();if(!box||!EV)return;
  if(!u){box.innerHTML='';return;}
  getStrict('/eventPlays/'+enc(EV.id)+'/'+enc(u)).then(function(mine){
    if(!$('xmPlay'))return;
    if(mine){box.innerHTML='<div class="xm-card"><h3 style="margin:0">✅ '+E(T('You played!'))+'</h3><p class="xm-sub" style="margin:6px 0 0">'+E(T('Score'))+': <b>'+(mine.score||0)+'</b> · '+(mine.right||0)+'/'+(mine.total||12)+' '+E(T('right'))+'</p></div>';
      if(!(REW||{})[EV.id])grant(mine.right||0,mine.score||0).then(function(){drawRewards();});   /* finish a reward that did not save */
      return;}
    if(st!=='live'){box.innerHTML='<div class="xm-card">'+E(T('The event is over.'))+'</div>';return;}
    box.innerHTML='<div class="xm-card"><p class="xm-sub" style="margin:0 0 6px">'+E(T('12 questions, 25 seconds each. Right answers give 10 points, fast ones a bonus. You can play once.'))+'</p><button type="button" class="xm-btn" id="xmStart">▶ '+E(T('Start the questions'))+'</button></div>';
    $('xmStart').onclick=function(){runQuiz(box);};
  },function(){box.innerHTML='<div class="xm-card">'+E(T('Could not save. Check your connection.'))+' <button type="button" class="xm-btn ghost" id="xmRe">🔁</button></div>';var b=$('xmRe');if(b)b.onclick=function(){drawPlay(st);};});
}
function runQuiz(box){
  PLAY={};
  quiz(box,questions(EV.seed||12345),function(){return $('xmPlay')&&PLAY;},finish);
  function finish(right,score,total){
    PLAY=null;var u=me();
    box.innerHTML='<div class="xm-card"><p class="xm-sub">'+E(T('Saving…'))+'</p></div>';
    put('/eventPlays/'+enc(EV.id)+'/'+enc(u),{score:score,right:right,total:total,at:Date.now()}).then(function(){
      return grant(right,score);
    }).then(function(rec){
      box.innerHTML='<div class="xm-card"><div class="xm-big">🎉</div><h3 style="margin:0;text-align:center">'+right+' / '+total+' '+E(T('right'))+' · ⭐ '+score+'</h3>'
        +(rec?'<p class="xm-sub" style="text-align:center;margin:8px 0 0">'+E(T('Your Christmas rewards are yours to keep!'))+'</p>':'<p class="xm-sub">'+E(T('Could not save. Check your connection, then open the event again.'))+'</p>')+'</div>';
      try{if(W.lxConfetti)W.lxConfetti();}catch(e){}
      drawRewards();drawBoard();
    });
  }
}
/* the 12 timed questions, shared with the New Year event; alive() says the page is still open */
/* qs: the questions, or {length, make(i), said(q,ok,speed)} to make them one by one (MAT-69) */
function quiz(box,qs,alive,finish){
  var i=0,score=0,right=0,tm=null,t0=0,LIM=25000;
  function next(){
    clearInterval(tm);
    if(!alive())return;
    if(i>=qs.length)return finish(right,score,qs.length);
    var q=qs.make?qs.make(i):qs[i];t0=Date.now();
    box.innerHTML='<div class="xm-card"><p class="xm-sub" style="margin:0">'+E(T('Question'))+' '+(i+1)+' / '+qs.length+' · ⭐ '+score+'</p><div class="xm-bar"><i id="xmT" style="width:100%"></i></div>'
      +'<div class="xm-q">'+E(q.q)+'</div><div class="xm-opts">'+q.opts.map(function(o){return '<button type="button" data-v="'+o+'">'+o+'</button>';}).join('')+'</div></div>';
    var done=false;
    function pick(v,b){
      if(done)return;done=true;clearInterval(tm);
      var ok=v===q.a,ms=Date.now()-t0;
      if(qs.said)qs.said(q,ok,Math.max(0,1-ms/LIM));
      if(ok){right++;score+=10+2*((q.lv||1)-1)+Math.max(0,Math.round(5*(1-ms/LIM)));}
      box.querySelectorAll('[data-v]').forEach(function(x){var n=Number(x.dataset.v);x.classList.add(n===q.a?'ok':'no');});
      setTimeout(function(){i++;next();},ok?700:1300);
    }
    box.querySelectorAll('[data-v]').forEach(function(b){b.onclick=function(){pick(Number(b.dataset.v),b);};});
    tm=setInterval(function(){var p=1-(Date.now()-t0)/LIM,bar=$('xmT');if(bar)bar.style.width=Math.max(0,p*100)+'%';if(p<=0)pick(NaN,null);},200);
  }
  next();
}

/* ---------- owner controls ---------- */
function localInput(ts){var d=new Date(ts),p=function(n){return (n<10?'0':'')+n;};return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes());}
function ownerHtml(st){
  var def=EV&&EV.at?EV.at:new Date(new Date().getFullYear(),11,25,18,0).getTime();
  return '<div class="xm-card"><h3 style="margin:0">👑 '+E(T('Owner'))+'</h3>'
    +'<label for="xmTitle">'+E(T('Name'))+'</label><input id="xmTitle" maxlength="60" value="'+E((EV&&EV.title)||T('Christmas Math Event'))+'">'
    +'<label for="xmAt">'+E(T('Date and time'))+'</label><input id="xmAt" type="datetime-local" value="'+localInput(def)+'">'
    +'<label for="xmDur">'+E(T('Open for'))+'</label><select id="xmDur">'+[[30,'30 min'],[60,'1 hour'],[120,'2 hours'],[180,'3 hours'],[1440,'24 hours']].map(function(o){return '<option value="'+o[0]+'"'+((EV&&EV.durMin||60)===o[0]?' selected':'')+'>'+E(T(o[1]))+'</option>';}).join('')+'</select>'
    +'<div><button type="button" class="xm-btn ghost" id="xmSave">📅 '+E(T(st==='none'||st==='ended'?'Plan the event':'Save changes'))+'</button>'
    +(st==='soon'||st==='waiting'?'<button type="button" class="xm-btn" id="xmGo">▶ '+E(T('Start now'))+'</button>':'')
    +(st==='live'?'<button type="button" class="xm-btn red" id="xmEnd">⏹ '+E(T('End the event'))+'</button>':'')+'</div>'
    +'<p class="xm-sub" style="margin:8px 0 0">'+E(T('The event never starts by itself: you have to be here and press Start. Members see the countdown on Home.'))+'</p><div class="err" id="xmErr" style="color:#fecaca"></div></div>';
}
function wireOwner(st){
  function save(extra){
    var at=new Date($('xmAt').value).getTime();
    if(!at){$('xmErr').textContent=T('Pick a date and time.');return Promise.resolve(null);}
    var ev=Object.assign({},EV&&st!=='ended'?EV:{},{id:(EV&&st!=='ended'&&EV.id)||('xmas-'+Date.now().toString(36)),title:$('xmTitle').value.trim()||T('Christmas Math Event'),at:at,durMin:Number($('xmDur').value)||60,by:me()},extra||{});
    if(!ev.seed)ev.seed=Math.floor(Math.random()*2147483646)+1;
    if(!ev.state)ev.state='scheduled';
    return put(EVP,ev).then(function(ok){if(!ok){$('xmErr').textContent=T('Could not save. Check your connection.');return null;}EV=ev;EV_AT=Date.now();drawEvent();paintBanner();return ev;});
  }
  var s=$('xmSave');if(s)s.onclick=function(){save({state:st==='live'?'live':'scheduled'}).then(function(e){if(e)toast('📅 '+T('Saved'),'ok');});};
  var g=$('xmGo');if(g)g.onclick=function(){var now=Date.now();save({state:'live',startedAt:now,endsAt:now+(Number($('xmDur').value)||60)*60000}).then(function(e){if(e)toast('🎄 '+T('The event is live!'),'ok');});};
  var en=$('xmEnd');if(en)en.onclick=function(){if(!confirm(T('End the event now?')))return;save({state:'ended',endsAt:Date.now()});};
}

/* ---------- the two Christmas games (unlocked by the event) ---------- */
function mathQ(){
  var t=Math.floor(Math.random()*4),a,b;
  if(t===0){a=2+Math.floor(Math.random()*40);b=2+Math.floor(Math.random()*40);return [a+' + '+b,a+b];}
  if(t===1){a=20+Math.floor(Math.random()*60);b=2+Math.floor(Math.random()*a);return [a+' − '+b,a-b];}
  if(t===2){a=2+Math.floor(Math.random()*11);b=2+Math.floor(Math.random()*11);return [a+' × '+b,a*b];}
  b=2+Math.floor(Math.random()*10);a=b*(2+Math.floor(Math.random()*10));return [a+' ÷ '+b,a/b];
}
function opts(ans){var o=[ans];while(o.length<4){var d=ans+(1+Math.floor(Math.random()*9))*(Math.random()<.5?-1:1);if(d>=0&&o.indexOf(d)<0)o.push(d);}return o.sort(function(){return Math.random()-.5;});}
function playGame(kind){
  if(!has('games')){toast('🔒 '+T('Win it in the Christmas event'));return;}
  var ov=shell(),end=Date.now()+60000,score=0,lives=3,tm=null,orn=['🔴','🟡','🔵','🟣','⭐','🎁','🍬','🔔'];
  var tree=kind==='tree';
  function frame(body){ov.innerHTML='<div class="xm-in">'+top()+'<h1 class="xm-h">'+(tree?'🎄 '+E(T('Tree Trim')):'❄️ '+E(T('Snowball Sums')))+'</h1>'+body+'</div>';$('xmX').onclick=function(){clearInterval(tm);openEvent();};}
  function round(){
    var q=mathQ(),left=Math.max(0,Math.ceil((end-Date.now())/1000));
    if((tree&&left<=0)||(!tree&&lives<=0))return over();
    frame('<p class="xm-sub">'+(tree?'⏱ '+left+'s · ':'❤️ '+lives+' · ')+'⭐ '+score+'</p>'
      +(tree?'<div class="xm-big" style="letter-spacing:4px;line-height:1.3">🌟<br>'+treeRows()+'</div>':'')
      +'<div class="xm-q" style="text-align:center">'+E(q[0])+' = ?</div><div class="xm-opts">'+opts(q[1]).map(function(o){return '<button type="button" data-v="'+o+'">'+o+'</button>';}).join('')+'</div>');
    ov.querySelectorAll('[data-v]').forEach(function(b){b.onclick=function(){if(Number(b.dataset.v)===q[1]){score++;}else if(!tree){lives--;}round();};});
  }
  function treeRows(){var h='',n=0;for(var r=1;r<=5;r++){var row='';for(var k=0;k<r*2-1;k++){row+=n<score?orn[(n++)%orn.length]:'🟩';}h+=row+'<br>';}return h+'🟫';}
  function over(){
    clearInterval(tm);var key='mx_xmas_best_'+kind,best=Math.max(score,Number(ls(key))||0);ls(key,String(best));
    frame('<div class="xm-card" style="text-align:center"><div class="xm-big">'+(tree?'🎄':'⛄')+'</div><h3>⭐ '+score+'</h3><p class="xm-sub">'+E(T('Best'))+': '+best+'</p><button type="button" class="xm-btn" id="xmAgain">🔁 '+E(T('Play again'))+'</button></div>');
    $('xmAgain').onclick=function(){playGame(kind);};
    try{if(score>=10&&W.lxConfetti)W.lxConfetti();}catch(e){}
  }
  if(tree)tm=setInterval(function(){if(!$('xmOv')){clearInterval(tm);return;}if(Date.now()>=end)over();},500);
  round();
}
W.mxXmasGame=playGame;
/* what matix-newyear.js needs from here */
W.mxEventKit={site:site,me:me,isOwner:isOwner,get:get,getStrict:getStrict,put:put,toast:toast,T:T,E:E,enc:enc,ri:ri,questions:questions,quiz:quiz,payPoints:payPoints,
  loadRewards:loadRewards,rewards:function(){return REW||{};},addReward:function(u,id,rec){REW=REW||{};REW[id]=rec;REW_FOR=u;var b=$('xmBadges');if(b)b.remove();paintBadges();}};

/* ---------- Badges in My User (apps) and My account (website) ---------- */
function badgesHtml(){
  var r=Object.assign({},REW||{}),any=function(f){return Object.keys(r).some(function(k){return r[k]&&r[k][f];});};
  /* the club owner asked for every badge. Only shown, nothing is saved */
  if(String(me()||'').toLowerCase()==='ghadi'){if(!any('badge'))r['own-xmas']={badge:true,own:true};if(!any('nyFriend'))r['own-friend']={nyFriend:true,own:true};}
  var ids=Object.keys(r).filter(function(k){return r[k]&&(r[k].badge||r[k].ny||r[k].nyFriend);});
  return '<h3 class="mxa-h" style="margin:0">🏅 '+E(T('Badges'))+'</h3>'
    +(ids.length?'<div class="xm-badges">'+ids.map(function(k){var v=r[k];return '<div class="xm-badge"><span>'+(v.nyFriend?'💛':v.nyOwner?'👑':v.ny?['🎆','🥉','🥈','🥇','💎'][v.tier||0]||'🎆':'🎄')+'</span><div>'+(v.nyFriend?E(T('Owner’s friend badge')):v.nyOwner?E(T('Played with the owner')):v.ny?E(T('New Year'))+' '+E(v.ny):E(T('Christmas 2026')))+'<br><small>'+(v.own?'👑 '+E(T('Owner')):(v.ny||v.nyFriend?'':(v.right||0)+'/12 '+E(T('right'))+' · ')+(v.nyOwner||v.nyFriend?'🎆 '+E(T('New Year'))+' '+E(v.ny||''):'⭐ '+(v.score||0)))+'</small></div></div>';}).join('')+'</div>'
      +(has('games')?'<div class="xm-games"><button type="button" class="btn" data-xg="tree">🎄 '+E(T('Tree Trim'))+'</button><button type="button" class="btn ghost" data-xg="snow">❄️ '+E(T('Snowball Sums'))+'</button></div>':'')
    :'<p class="mxa-note" style="margin:6px 0 0">'+E(T('Win badges in live events like the Christmas Math Event.'))+'</p>');
}
function paintBadges(){
  if(!me())return;
  var host=site()?$('acBody'):D.querySelector('.mxa-me');
  if(!host||$('xmBadges'))return;
  var s=D.createElement('section');s.id='xmBadges';s.className=site()?'':'card mxa-sec';s.style.marginTop='16px';
  s.innerHTML=badgesHtml();host.appendChild(s);
  s.querySelectorAll('[data-xg]').forEach(function(b){b.onclick=function(){playGame(b.dataset.xg);};});
}

/* ---------- Christmas theme on the Theme page (apps) ---------- */
function paintTheme(){
  var body=$('thBody');if(!body||$('xmTheme')||!has('theme')||typeof W.applyCustomTheme!=='function')return;
  var d=D.createElement('div');d.id='xmTheme';d.className='card';d.style.marginTop='14px';
  d.innerHTML='<h3 style="margin:0 0 6px">🎄 '+E(T('Christmas theme'))+'</h3><p style="margin:0 0 10px;color:var(--muted)">'+E(T('Your reward from the Christmas event. Yours to keep.'))+'</p><button type="button" class="btn" id="xmThGo">🎨 '+E(T('Use it'))+'</button>';
  body.appendChild(d);
  $('xmThGo').onclick=function(){var t=Object.assign({},THEME);try{W.applyCustomTheme(t);W.ctStore&&W.ctStore(t);W.saveCustomTheme&&W.saveCustomTheme(t);}catch(e){}toast('🎄 '+T('Christmas theme on'),'ok');};
}

/* ---------- keep everything up to date ---------- */
var lastU=null;
function refresh(){
  var u=me();
  if(u!==lastU){lastU=u;REW=null;REW_FOR=null;loadRewards(true);}
  loadEvent(false).then(paintBanner);
}
function boot(){
  refresh();
  setInterval(tick,1000);
  /* every 20 seconds only from one hour before the event until it ends; the rest of the year every 10 minutes (download limit) */
  setInterval(function(){if(D.hidden)return;var st=state(),near=st==='live'||st==='waiting'||(st==='soon'&&EV.at-Date.now()<36e5);if(!near&&!$('xmOv')&&Date.now()-EV_AT<600000)return;refresh();if($('xmOv')&&!PLAY&&state()!=='soon')loadEvent(true).then(function(){if($('xmOv')&&!PLAY&&!$('xmAgain')&&!D.querySelector('.xm-opts'))drawEvent();});},20000);
  var tm=null;
  try{new MutationObserver(function(){if(tm)return;tm=setTimeout(function(){tm=null;paintBanner();paintBadges();paintTheme();},200);}).observe(D.body,{childList:true,subtree:true});}catch(e){}
  W.addEventListener('hashchange',function(){setTimeout(paintBanner,50);});
}

/* ---------- French ---------- */
var FR={'Christmas Math Event':'Événement de maths de Noël','New Year':'Nouvel An','starts in':'commence dans','See more':'Voir plus','It starts as soon as the owner is here!':'Ça commence dès que le propriétaire est là !','Open':'Ouvrir','Join now!':'Rejoins maintenant !','is over. See the winners and your rewards.':'est terminé. Vois les gagnants et tes récompenses.','Results':'Résultats','Owner: pick a date and time for the live event.':'Propriétaire : choisis une date et une heure pour l’événement en direct.','Set it up':'Préparer','Back':'Retour','No Christmas event is planned yet. Check back soon!':'Aucun événement de Noël n’est prévu pour l’instant. Reviens bientôt !','Starts':'Commence','When it starts, everyone answers the same 12 Christmas math questions. Everybody who finishes wins Christmas rewards that stay with you forever.':'Quand ça commence, tout le monde répond aux mêmes 12 questions de maths de Noël. Tous ceux qui finissent gagnent des récompenses de Noël qu’ils gardent pour toujours.','It is time! The event starts as soon as the owner presses Start. Stay on this page.':'C’est l’heure ! L’événement commence dès que le propriétaire appuie sur Démarrer. Reste sur cette page.','Your rewards':'Tes récompenses','Rewards to win':'Récompenses à gagner','Christmas 2026 badge':'Badge Noël 2026','Christmas theme':'Thème de Noël','2 Christmas games':'2 jeux de Noël','Santa hat':'Bonnet de Père Noël','Reindeer antlers (6 right)':'Bois de renne (6 justes)','Elf hat (9 right)':'Bonnet de lutin (9 justes)','Snowflake (9 right)':'Flocon (9 justes)','Tree Trim':'Décore le sapin','Snowball Sums':'Calculs boules de neige','Leaderboard':'Classement','players':'joueurs','You played!':'Tu as joué !','Score':'Score','right':'justes','The event is over.':'L’événement est terminé.','12 questions, 25 seconds each. Right answers give 10 points, fast ones a bonus. You can play once.':'12 questions, 25 secondes chacune. Une bonne réponse donne 10 points, une rapide un bonus. Tu peux jouer une fois.','Start the questions':'Commencer les questions','Question':'Question','Saving…':'Enregistrement…','Your Christmas rewards are yours to keep!':'Tes récompenses de Noël sont à toi pour toujours !','Could not save. Check your connection, then open the event again.':'Impossible d’enregistrer. Vérifie ta connexion, puis rouvre l’événement.','Owner':'Propriétaire','Name':'Nom','Date and time':'Date et heure','Open for':'Ouvert pendant','Plan the event':'Planifier l’événement','Save changes':'Enregistrer','Start now':'Démarrer maintenant','End the event':'Terminer l’événement','The event never starts by itself: you have to be here and press Start. Members see the countdown on Home.':'L’événement ne démarre jamais tout seul : tu dois être là et appuyer sur Démarrer. Les membres voient le compte à rebours sur l’accueil.','Pick a date and time.':'Choisis une date et une heure.','Could not save. Check your connection.':'Impossible d’enregistrer. Vérifie ta connexion.','Saved':'Enregistré','The event is live!':'L’événement est en direct !','End the event now?':'Terminer l’événement maintenant ?','Win it in the Christmas event':'Gagne-le pendant l’événement de Noël','Best':'Record','Play again':'Rejouer','Badges':'Badges','Christmas 2026':'Noël 2026','Win badges in live events like the Christmas Math Event.':'Gagne des badges pendant les événements en direct, comme l’événement de maths de Noël.','Your reward from the Christmas event. Yours to keep.':'Ta récompense de l’événement de Noël. À toi pour toujours.','Use it':'L’utiliser','Christmas theme on':'Thème de Noël activé','Sign in to take part and win the rewards.':'Connecte-toi pour participer et gagner les récompenses.','d':'j','points':'points','Points':'Points','30 min':'30 min','1 hour':'1 heure','2 hours':'2 heures','3 hours':'3 heures','24 hours':'24 heures'};
try{if(typeof W.trAdd==='function')W.trAdd(FR,'fr');}catch(e){}

if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
