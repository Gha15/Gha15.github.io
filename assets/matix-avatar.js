/* Matix 3D avatar on the website (same avatar as the app, saved in /profiles/<you>).
   The Account page shows it with a Customize button; parts are unlocked by chests in the app's Math Learn. */
(function(){
'use strict';
var W=window,D=document;
function S(){return W.mxSite;}
function T(s){try{return typeof W.tr==='function'?W.tr(s):s;}catch(e){return s;}}
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
/* ---------- 🎮 3D avatar builder (My User); Math Learn chests unlock new parts ---------- */
function A3(){return W.mxAvatar3D;}
function IC(n,z){return W.mxIcon?W.mxIcon(n,z||18):'';}   /* MAT-60: drawn icons, no emoji */
var START={face:[0,1,2],skin:[0,1,2,3,4,5],hair:[0,1,2,7,8],hairColor:[0,1,2],shirt:[0,1,2],shirtStyle:[0,1,6],pants:[0,1],pantsStyle:[0,1],shoes:[0,1],hat:[0],extra:[0],held:[0,3,5]};
var AV={b:null,own:null};
function cfg(){return AV.b||(A3()?JSON.parse(JSON.stringify(A3().DEF)):{});}
function ownedDefault(){return JSON.parse(JSON.stringify(START));}
function loadAv(){
  if(!S()||!S().me())return;
  S().fbGet('/profiles/'+encodeURIComponent(S().me())).then(function(pr){pr=pr||{};
    if(pr.avatar3d)AV.b=Object.assign({},A3()?A3().DEF:{},pr.avatar3d);AV.own=pr.avatarItems3d||ownedDefault();
    Object.keys(START).forEach(function(k){if(!AV.own[k])AV.own[k]=START[k].slice();});
    AV.pr=pr;if(A3()&&A3().heal){var hl=A3().heal(AV.own,pr);AV.own=hl.own;if(hl.added)saveItems();}   /* MAT-61: bought items are always owned */
    var c=D.getElementById('content'),card=c&&c.querySelector('#mhAvCard');if(card){card.remove();addCard(c);}
    var cb=D.getElementById('mhCBody');if(cb&&cb.querySelector('#mhAvp')){cb.querySelector('#mhAvp').remove();addPicker(cb);}
  })['catch'](function(){});   /* refused or offline: the avatar stays as it is (MAT-46) */
}
W.mxGameAvatar=function(){var src=A3()?A3().snapshot(cfg()):'';return src?{html:'<img class="mh-av3" alt="" src="'+src+'">',img:src}:{e:'🦉'};};
/* MAT-61: never save an old list of owned parts over a newer one (another page or device may have added items):
   read the saved list first and keep the union */
function withLatest(f){try{S().fbGet('/profiles/'+encodeURIComponent(S().me())+'/avatarItems3d').then(function(it){if(A3()&&A3().mergeOwn)AV.own=A3().mergeOwn(it,AV.own);f();},function(){f();});}catch(e){f();}}
function saveItems(){withLatest(function(){try{S().fbPatch('/profiles/'+encodeURIComponent(S().me()),{avatarItems3d:AV.own});}catch(e){}});}
function save(){var c0=cfg();try{S().fbPatch('/profiles/'+encodeURIComponent(S().me()),{avatar3d:c0});}catch(e){}saveItems();}
var lastU=null;setInterval(function(){var u=S()&&S().me();if(u!==lastU){lastU=u;loadAv();}},2000);
var CAT=[['face','face','Face'],['skin','skin','Skin'],['hair','hair','Hair'],['hairColor','color','Hair colour'],['shirtStyle','top','Top'],['shirt','color','Top colour'],['pantsStyle','bottoms','Bottoms'],['pants','color','Bottoms colour'],['shoes','shoes','Shoes'],['hat','hat','Hat'],['extra','extra','Extra'],['held','held','Held item']],cur='hair',VIEW=null;
var NAMES={matixcap:'Matix hat',matixtee:'Matix shirt',matixsuit:'Matix costume',matixbook:'Matix handbook',matixcape:'Matix cape',matixtrophy:'Matix trophy',pi:'π hero top',graph:'Graph paper top',symbols:'+ − × ÷ top',protractor:'Protractor crown',geohelm:'Geometry helmet',sliderule:'Slide-rule visor',abacus:'Abacus',setsquare:'Set square',eqstaff:'Equation staff',sigmahat:'Σ beanie',barhat:'Bar-chart cap',piehat:'Pie-chart beanie',axesband:'x–y axes band',pointer:'Pointer',whiteboard:'Mini whiteboard',chalk:'Chalk',numberline:'Number line',mathbook:'Math book',tape:'Measuring tape',dice:'Dice',pencil:'Pencil',ruler:'Ruler',compass:'Compass',magnifier:'Magnifier',santa:'Santa hat',antlers:'Antlers',elf:'Elf hat',snowflake:'Snowflake',none:'None',short:'Short',spiky:'Spiky',long:'Long',bun:'Bun',curly:'Curly',mohawk:'Mohawk',cap:'Cap',tophat:'Top hat',crown:'Crown',party:'Party',wizard:'Wizard',beanie:'Beanie',helmet:'Helmet',glasses:'Glasses',headphones:'Headphones',cape:'Cape',backpack:'Backpack',star:'Star',smile:'Smile',happy:'Happy',wink:'Wink',cool:'Cool',surprised:'Surprised',tongue:'Silly',afro:'Afro',ponytail:'Ponytail',pigtails:'Pigtails',buzz:'Buzz cut',sidepart:'Side part',tshirt:'T-shirt',hoodie:'Hoodie',jacket:'Jacket',striped:'Striped',tank:'Tank top',sweater:'Sweater',long:'Long',shorts:'Shorts',skirt:'Skirt',cowboy:'Cowboy',pirate:'Pirate',headband:'Headband',bunny:'Bunny ears',scarf:'Scarf',wings:'Wings',sunglasses:'Sunglasses',bowtie:'Bow tie'};
/* MAT-60: math classes: one tap puts on a whole math look (only the parts you own; the rest are shown as locked) */
function classMissing(cl,own){var O=A3().OPT,miss=0;Object.keys(cl.set).forEach(function(k){var i=O[k].indexOf(cl.set[k]);if(i>-1&&(own[k]||[]).indexOf(i)<0)miss++;});return miss;}
function classesHtml(own,c){if(!A3()||!A3().CLASSES)return '';
  return '<div class="mh-cls"><b>'+IC('classes',16)+' '+E(T('Math classes'))+'</b><div class="mh-clrow">'+A3().CLASSES.map(function(cl){var miss=classMissing(cl,own);
    return '<button type="button" data-cls="'+cl.id+'"><img alt="" src="'+A3().snapshot(A3().classCfg(cl,c),160)+'"><small>'+E(T(cl.name))+'</small>'+(miss?'<i>'+IC('lock',12)+' '+miss+'</i>':'')+'</button>';}).join('')+'</div></div>';}
function withOpt(c,i){var o=JSON.parse(JSON.stringify(c));o[cur]=i;return o;}
function pickerHtml(){
  var own=AV.own||(AV.own=ownedDefault()),opts=A3()?A3().OPT[cur]:[],c=cfg();
  return '<div class="mh-avp" id="mhAvp"><div class="mh-avtop"><div class="mh-3d" id="mh3d"></div><div><h3>'+IC('avatar',20)+' '+E(T('Your avatar'))+'</h3><p>'+E(T('You in every Matix game. Win chests in Math Learn to unlock more.'))+'</p><small>'+E(T('Drag to turn it around'))+'</small></div></div>'
    +classesHtml(own,c)+'<div class="mh-cats">'+CAT.map(function(k){return '<button type="button" data-cat="'+k[0]+'" class="'+(k[0]===cur?'on':'')+'">'+IC(k[1])+' '+E(T(k[2]))+'</button>';}).join('')+'</div>'
    +'<div class="mh-avs">'+opts.map(function(v,i){var have=own[cur].indexOf(i)>-1||!!(W.mxXmasHas&&W.mxXmasHas(cur,v)),col=v.charAt(0)==='#';
      return '<button type="button" data-i="'+i+'" class="'+(c[cur]===i?'on':'')+(have?'':' lock')+(col?' sw':'')+'"'+(col?' style="background:'+v+'"':'')+'>'+(have?(col?'':'<img alt="" src="'+A3().snapshot(withOpt(c,i),112)+'"><small>'+E(T(NAMES[v]||v))+'</small>'):IC('lock',22))+'</button>';}).join('')+'</div></div>';
}
function addCard(c){
  if(!c||c.querySelector('#mhAvCard')||!A3())return;
  var d=D.createElement('div');d.innerHTML='<div class="mh-avcard" id="mhAvCard"><img alt="" class="mh-avimg'+(A3().frameCls?A3().frameCls(AV.pr):'')+'" src="'+A3().snapshot(cfg())+'"><div><h3>'+IC('avatar',20)+' '+E(T('Your avatar'))+'</h3><p>'+E(T('You in every Matix game.'))+'</p>'+(A3().rewardsHtml?A3().rewardsHtml(AV.pr,T):'')+'</div><button type="button" class="mh-go" id="mhCust">'+IC('brush',18)+' '+E(T('Customize'))+'</button></div>';
  var card=d.firstChild;c.insertBefore(card,c.firstChild);card.querySelector('#mhCust').onclick=openCustom;
}
function openCustom(){
  var pg=D.getElementById('mhCustom');if(pg)pg.remove();
  pg=D.createElement('div');pg.id='mhCustom';pg.className='mh-custom';
  pg.innerHTML='<div class="mh-ctop"><button type="button" class="mh-back" id="mhBack">← '+E(T('Account'))+'</button><b>'+IC('brush',18)+' '+E(T('Customize'))+'</b></div><div class="mh-cbody" id="mhCBody"></div>';
  D.body.appendChild(pg);addPicker(pg.querySelector('#mhCBody'));
  pg.querySelector('#mhBack').onclick=function(){if(VIEW){VIEW.stop();VIEW=null;}pg.remove();var c=D.getElementById('content'),old=c&&c.querySelector('#mhAvCard');if(old){old.remove();addCard(c);}};
}
W.mxOpenCustomize=openCustom;
W.mxAvatarCfg=function(){return cfg();};   /* MAT-66: the New Year game builds the member's avatar in 3D */
function addPicker(c){
  if(!c||c.querySelector('#mhAvp')||!A3())return;
  var d=D.createElement('div');d.innerHTML=pickerHtml();var box=d.firstChild;c.insertBefore(box,c.firstChild);
  if(VIEW)VIEW.stop();VIEW=A3().mount(box.querySelector('#mh3d'),cfg());
  box.querySelectorAll('[data-cls]').forEach(function(b){b.onclick=function(){
    var cl=A3().CLASSES.filter(function(x){return x.id===b.dataset.cls;})[0];if(!cl)return;var own=AV.own||(AV.own=ownedDefault()),O=A3().OPT,nc=cfg(),miss=0;
    Object.keys(cl.set).forEach(function(k){var i=O[k].indexOf(cl.set[k]);if(i<0)return;if((own[k]||[]).indexOf(i)>-1||(W.mxXmasHas&&W.mxXmasHas(k,cl.set[k])))nc[k]=i;else miss++;});
    AV.b=nc;save();VIEW.set(nc);
    try{S().toast(miss?T('Put on what you own. Win chests or use the Rewards shop for the rest.'):T('New look!'));}catch(e){}
    box.remove();addPicker(c);};});
  box.querySelectorAll('[data-cat]').forEach(function(b){b.onclick=function(){cur=b.dataset.cat;box.remove();addPicker(c);};});
  box.querySelectorAll('[data-i]').forEach(function(b){b.onclick=function(){
    if(b.classList.contains('lock')){var lv=A3().OPT[cur][+b.dataset.i];if(W.mxXmasEventOnly&&W.mxXmasEventOnly(cur,lv)){try{S().toast(T('Win it in the Christmas event'));}catch(e){}return;}if(W.mxShopOnly&&W.mxShopOnly(cur,lv)){try{S().toast(T('Get it in the Rewards shop (Points, in the app)'));}catch(e){}return;}try{S().toast(T('Win a chest in Math Learn (in the app) to unlock this'));}catch(e){}return;}
    var nc=cfg();nc[cur]=+b.dataset.i;AV.b=nc;save();VIEW.set(nc);box.querySelectorAll('[data-i]').forEach(function(x){x.classList.toggle('on',x===b);});};});
}

function onRoute(){if(/^#\/account/.test(location.hash)&&S()&&S().me())setTimeout(function(){var c=D.getElementById('content');if(c)addCard(c);},400);}
W.addEventListener('hashchange',onRoute);setTimeout(onRoute,1200);
var css=D.createElement('style');
css.textContent='.mh{max-width:760px;margin:0 auto;padding:16px 16px 120px}'
 +'.mh-hero{padding:26px 22px;border-radius:28px;color:#fff;background:linear-gradient(135deg,#f97316,#ec4899 60%,#8b5cf6);box-shadow:0 18px 40px -18px rgba(236,72,153,.6)}'
 +'.mh-hi{opacity:.9;font-weight:700}.mh-hero h1{margin:6px 0 10px;font-size:clamp(1.6rem,6vw,2.2rem);line-height:1.15}.mh-hero p{margin:0 0 14px;opacity:.92;line-height:1.45}'
 +'.mh-prog{display:flex;align-items:center;gap:12px;margin:6px 0}.mh-bar{flex:1;height:12px;border-radius:99px;background:rgba(255,255,255,.3);overflow:hidden}.mh-bar i{display:block;height:100%;background:#fff;border-radius:99px;transition:width .6s ease}'
 +'.mh-prog span{font-weight:800;white-space:nowrap}.mh-stats{display:flex;gap:16px;flex-wrap:wrap;margin:6px 0 14px;font-weight:700}'
 +'.mh-go{width:100%;min-height:60px;border:0;border-radius:999px;background:#fff;color:#c2410c;font:inherit;font-size:1.2rem;font-weight:900;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.15);transition:transform .18s cubic-bezier(.3,1.4,.5,1)}'
 +'.mh-go:hover{transform:translateY(-2px)}.mh-go:active{transform:scale(.97)}'
 +'.mh-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin-top:18px}'
 +'.mh-tile{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:16px;border-radius:22px;border:1px solid var(--border,rgba(0,0,0,.08));background:var(--card,#fff);color:var(--text,inherit);font:inherit;text-align:left;cursor:pointer;transition:transform .18s cubic-bezier(.3,1.4,.5,1),box-shadow .2s}'
 +'.mh-tile:hover{transform:translateY(-3px);box-shadow:0 12px 24px -14px rgba(0,0,0,.35)}.mh-tile:active{transform:scale(.97)}'
 +'.mh-ic{font-size:2rem}.mh-tile small{opacity:.65}.mh-foot{text-align:center;opacity:.6;margin-top:22px}';
css.textContent+='.mh-avcard{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:0 0 16px;padding:16px;border-radius:24px;background:linear-gradient(135deg,rgba(139,92,246,.18),rgba(236,72,153,.14))}.mh-avcard img{width:96px;height:96px}.mh-avcard h3{margin:0}.mh-avcard p{margin:4px 0 0;opacity:.75}.mh-avcard .mh-go{width:auto;margin-left:auto;padding:0 24px;min-height:52px;background:linear-gradient(135deg,#f97316,#ec4899);color:#fff}'
 +'.mh-custom{position:fixed;inset:0;z-index:100006;overflow:auto;background:var(--bg,#f8f6f2);color:var(--text,#14151a);padding:calc(12px + env(safe-area-inset-top,0px)) 16px 40px}.mh-ctop{display:flex;align-items:center;gap:12px;max-width:760px;margin:0 auto 12px}.mh-ctop b{font-size:1.3rem}.mh-back{border:0;border-radius:999px;padding:10px 16px;background:var(--card,#fff);font:inherit;font-weight:800;cursor:pointer}.mh-cbody{max-width:760px;margin:0 auto}'
 +'.mh-custom .mh-3d{width:min(320px,80vw);height:min(320px,80vw)}.mh-custom .mh-avtop{flex-direction:column;text-align:center}'
 +'.mx-ic{display:inline-block;vertical-align:-.18em;flex:none}.mh-cats button .mx-ic{margin-right:2px}.mh-avs button.lock{display:grid;place-items:center;color:#a8a29e}'
 +'.mh-cls{margin:10px 0 6px}.mh-cls>b{display:flex;align-items:center;gap:6px;font-size:.95rem;margin-bottom:6px}.mh-clrow{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;scroll-snap-type:x mandatory}'
 +'.mh-clrow button{position:relative;flex:0 0 104px;scroll-snap-align:start;border:0;border-radius:18px;padding:6px 4px;background:linear-gradient(#fff,#ede9fe);box-shadow:0 4px 14px -6px rgba(76,29,149,.35);cursor:pointer;font-family:inherit}'
 +'.mh-clrow img{width:92px;height:92px;object-fit:contain}.mh-clrow small{display:block;font-weight:800;font-size:.72rem;color:#4c1d95}.mh-clrow i{position:absolute;top:6px;right:6px;display:flex;align-items:center;gap:2px;font-style:normal;font-size:.7rem;font-weight:900;color:#78716c;background:#fff;border-radius:99px;padding:1px 6px}'
 +'.mh-3d{width:180px;height:180px;flex:none;border-radius:24px;background:radial-gradient(circle at 50% 35%,rgba(255,255,255,.7),rgba(139,92,246,.15));touch-action:none}.mh-avs button.sw{border:3px solid rgba(255,255,255,.7)}.mh-avs button.sw.on{border-color:#8b5cf6}.mh-avs{grid-template-columns:repeat(auto-fill,minmax(92px,1fr))!important}.mh-avs button{font-size:.72rem!important;font-weight:800;height:auto!important;min-height:64px;padding:4px!important}.mh-avs button img{width:76px;height:76px;object-fit:contain}.mh-avs button small{display:block}.mh-av3{width:100%;height:100%;object-fit:contain}'
 +'.mh-av{position:relative;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;flex:none;transform-style:preserve-3d;animation:mhTilt 4s ease-in-out infinite;background-image:radial-gradient(circle at 32% 26%,rgba(255,255,255,.75) 0,rgba(255,255,255,.18) 22%,transparent 45%),radial-gradient(circle at 70% 85%,rgba(0,0,0,.35),transparent 60%)!important;box-shadow:inset -6px -10px 18px rgba(0,0,0,.35),inset 6px 8px 14px rgba(255,255,255,.35),0 14px 18px -8px rgba(0,0,0,.45);text-shadow:0 4px 6px rgba(0,0,0,.3)}'
 +'.mh-av::after{content:"";position:absolute;left:15%;right:15%;bottom:-18%;height:12%;border-radius:50%;background:rgba(0,0,0,.25);filter:blur(4px);transform:translateZ(-1px)}'
 +'.mh-av i{text-shadow:0 3px 4px rgba(0,0,0,.35)}@keyframes mhTilt{0%,100%{transform:perspective(300px) rotateY(-10deg) rotateX(4deg)}50%{transform:perspective(300px) rotateY(10deg) rotateX(-4deg)}}'+'.mh-av i{position:absolute;font-style:normal;font-size:.55em}.mh-av i.h{top:-.35em;left:50%;transform:translateX(-50%)}.mh-av i.a{right:-.15em;bottom:-.1em}'
 +'.mh-avtop{display:flex;gap:16px;align-items:center;margin-bottom:12px}.mh-cats{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.mh-cats button{border:0;border-radius:999px;padding:8px 14px;background:var(--card,#fff);font:inherit;font-weight:800;cursor:pointer}.mh-cats button.on{background:#8b5cf6;color:#fff}'
 +'.mh-avs button.lock{opacity:.45}'
 +'.mh-chest{position:fixed;inset:0;z-index:100005;display:flex;align-items:center;justify-content:center;background:rgba(10,8,30,.7);padding:16px}.mh-chbox{width:min(380px,100%);padding:26px;border-radius:28px;text-align:center;background:linear-gradient(160deg,#fde68a,#f97316);color:#3b1a00}'
 +'.mh-chi{font-size:5rem}.mh-chi.shake{animation:tgOops .8s ease infinite}.mh-reveal{display:flex;flex-direction:column;align-items:center;gap:8px;margin:8px 0}.mh-later{display:block;margin:10px auto 0;border:0;background:none;font:inherit;font-weight:800;cursor:pointer;color:#3b1a00}'
 +'.mh-avp{margin:0 0 16px;padding:18px;border-radius:22px;background:linear-gradient(135deg,rgba(139,92,246,.16),rgba(236,72,153,.14))}.mh-avp h3{margin:0}.mh-avp p{margin:4px 0 12px;opacity:.75}'
 +'.mh-avs{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px}.mh-avs button{height:64px;border-radius:18px;border:2px solid transparent;background:var(--card,#fff);font-size:1.8rem;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:transform .15s}'
 +'.mh-avs button small{font-size:.6rem;font-weight:800}.mh-avs button.on{border-color:#8b5cf6;transform:scale(1.06)}'
 /* Math Learn: the "Find your level" screen, modern */
 +'.mlv-intro .mlv-hero{border-radius:28px!important;background:linear-gradient(135deg,#f97316,#ec4899 60%,#8b5cf6)!important;color:#fff!important;box-shadow:0 18px 40px -18px rgba(236,72,153,.6)}'
 +'.mlv-intro .mlv-hero *{color:#fff!important}.mlv-lvb{border-radius:20px!important;transition:transform .18s cubic-bezier(.3,1.4,.5,1)}.mlv-lvb:hover{transform:translateY(-3px)}.mlv-lvb.on{box-shadow:0 0 0 3px #f97316}'
 +'.mlv-chip{border-radius:999px!important;transition:transform .15s}.mlv-chip.on{background:#f97316!important;color:#fff!important}.mlv-go{border-radius:999px!important;background:linear-gradient(135deg,#f97316,#ec4899)!important;color:#fff!important;min-height:56px}'
 +'.mh-h{margin:26px 4px 10px;font-size:1.2rem;display:flex;align-items:center;gap:8px}.mh-h small{font-size:.8rem;opacity:.6;font-weight:600}.mh-add{margin-left:auto;border:0;background:var(--card,#fff);border-radius:999px;width:36px;height:36px;cursor:pointer}'
 +'.mh-quick{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:16px}.mh-q{display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 6px;border:0;border-radius:20px;background:var(--card,#fff);color:var(--text,inherit);font:inherit;cursor:pointer;box-shadow:inset 0 0 0 2px var(--qc);transition:transform .18s cubic-bezier(.3,1.4,.5,1)}'
 +'.mh-q span{width:48px;height:48px;border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:1.6rem;background:var(--qc)}.mh-q b{font-size:.85rem;text-align:center}.mh-q:hover{transform:translateY(-3px)}'
 +'.mh-club{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}'
 +'.mh-units{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}'
 +'.mh-unit{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:16px;border:0;border-radius:22px;color:#fff;font:inherit;text-align:left;cursor:pointer;background:var(--uc);box-shadow:0 10px 22px -14px var(--uc);transition:transform .18s cubic-bezier(.3,1.4,.5,1)}'
 +'.mh-unit:hover{transform:translateY(-3px)}.mh-uic{font-size:1.8rem}.mh-unit small{opacity:.85}.mh-ubar{width:100%;height:8px;border-radius:99px;background:rgba(255,255,255,.3);overflow:hidden;margin-top:6px}.mh-ubar i{display:block;height:100%;background:#fff}'
 +'.mh-row{display:flex;gap:12px;overflow-x:auto;padding:4px 2px 10px;scroll-snap-type:x mandatory;scrollbar-width:none}.mh-row::-webkit-scrollbar{display:none}'
 +'.mh-game{flex:0 0 140px;height:150px;scroll-snap-align:start;display:flex;flex-direction:column;justify-content:space-between;padding:14px;border:0;border-radius:22px;color:#fff;font:inherit;text-align:left;cursor:pointer;transition:transform .18s cubic-bezier(.3,1.4,.5,1)}'
 +'.mh-game span{font-size:2.4rem}.mh-game:hover{transform:translateY(-3px) rotate(-1deg)}'
 +'.mh-vid{flex:0 0 220px;scroll-snap-align:start;padding:0;border:0;border-radius:20px;overflow:hidden;background:var(--card,#fff);color:var(--text,inherit);font:inherit;text-align:left;cursor:pointer;box-shadow:0 8px 20px -14px rgba(0,0,0,.4);transition:transform .18s}'
 +'.mh-vid img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}.mh-vid b{display:block;padding:10px 12px}.mh-vid:hover{transform:translateY(-3px)}'
 +'.mh-tip{display:flex;gap:14px;align-items:flex-start;margin-top:22px;padding:18px;border-radius:22px;background:linear-gradient(135deg,rgba(250,204,21,.25),rgba(249,115,22,.18))}.mh-tip>span{font-size:2rem}.mh-tip p{margin:4px 0 0;opacity:.85}'
 /* modern look for every page */
 +'#content .card,#content .lx-card,#content .mlv-card,#content .ds-card,#content .pg-card{border-radius:22px!important;box-shadow:0 10px 30px -18px rgba(0,0,0,.35)}'
 +'#content button,#content .btn,.mxm-btn{transition:transform .18s cubic-bezier(.3,1.4,.5,1),box-shadow .2s,background-color .2s,filter .2s}'
 +'#content .btn:hover,.mxm-btn:hover{transform:translateY(-2px)}#content button:active,#content .btn:active,.mxm-btn:active{transform:scale(.97)}'
 +'#content .btn,.mxm-btn{border-radius:999px}'
 +'#content input:not([type=checkbox]):not([type=radio]),#content textarea,#content select{border-radius:14px}'
 +'#content input:focus,#content textarea:focus,#content select:focus{outline:none;box-shadow:0 0 0 3px rgba(249,115,22,.35)}'
 +'#content h1{letter-spacing:-.02em}'
 +'#content{animation:mhIn .25s ease}@keyframes mhIn{from{opacity:.6;transform:translateY(6px)}}';
D.head.appendChild(css);
})();
