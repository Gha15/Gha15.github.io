/* =====================================================================
   🎆 Matix New Year live event (1.2.9, MAT-66). Apps and website, the same file.
   - The owner adds it once, any time before New Year (the New Year banner on Home). Nothing to press on the day.
   - It goes live by itself at midnight on January 1 and stays open that whole day, in each member's own
     time zone (the device's date), matching the countdown in matix-season.js.
   - Members check or change their avatar, then play the 3D New Year game (matix-nygame.js): four modes, 8 questions
     each, the same questions for everybody. The first try of each mode counts for the leaderboard, later tries are
     for fun with new questions. Phones without 3D get the same questions as a normal quiz.
   - Rewards stay forever: points (20 for joining, 4 for every right answer), a New Year badge and theme (apps).
   - The owner can try every mode at any time from the owner card; nothing is saved then.

   Database (same rules as the Christmas event; old store apps never read /events/newyear):
     /events/newyear                 {id: newyear-2027, year, title, seed, off, by, at}
     /eventPlays/<id>/<user>         {score, right, total, at, modes: {run: {s, r, t}, …}}
     /eventRewards/<user>/<id>-<mode> {points, paid, at}   the points of one mode
     /eventRewards/<user>/<id>       {ny: year, nyTheme, points, paid, right, score, at}
                                     (not "badge" or "theme": older apps would show those as Christmas ones)
   Needs matix-xmas.js (questions, quiz, rewards) and matix-season.js (banner, confetti).
   ===================================================================== */
(function(){
'use strict';
var W=window,D=document,K=W.mxEventKit,SE=W.mxSeason;
if(!K||!SE||W.mxNyEvent)return;
var T=K.T,E=K.E,PATH='/events/newyear',EV=null,EV_AT=0,LOADED=false,PLAYING=false,READY=false,MINE=null,MINE_FOR='',GAME=null,LOOK='';
var IDS=['run','rocket','climb','catch'],PER=8;
var THEME={b:'#5B21B6',b2:'#1E1B4B',a:'#FACC15',name:'New Year'};
function $(id){return D.getElementById(id);}

/* ---------- when it is on, by the date on this device ---------- */
function yearNow(){var d=new Date();return d.getMonth()===0?d.getFullYear():d.getFullYear()+1;}
function state(){
  if(!EV||!EV.id||EV.off||Number(EV.year)!==yearNow())return 'none';
  var now=Date.now(),y=Number(EV.year);
  if(now<new Date(y,0,1).getTime())return 'soon';
  return now<new Date(y,0,2).getTime()?'live':'ended';
}
function title(){return (EV&&EV.title)||T('New Year Math Event');}
/* owner: only once the database has answered, so "Add it" never shows by mistake */
W.mxNyEvent=function(){return {state:state(),title:title(),owner:LOADED&&K.isOwner()};};
function load(force){
  if(!force&&Date.now()-EV_AT<300000)return Promise.resolve(EV);
  return K.getStrict(PATH).then(function(v){EV_AT=Date.now();LOADED=true;EV=(v&&v.id)?v:null;return EV;},function(){return EV;});
}

/* ---------- the questions ---------- */
function makers(y){var ri=K.ri;return [
  function(r){var a=ri(r,3,9),b=ri(r,6,12);return ['🎆 '+a+' rockets make '+b+' sparks each. How many sparks is that?',a*b];},
  function(r){var a=ri(r,5,50);return ['📅 What year was it '+a+' years before '+y+'?',y-a];},
  function(r){var a=ri(r,2,9);return ['🕛 How many minutes are there in '+a+' hours?',a*60];},
  function(r){var a=ri(r,2,8);return ['📆 How many days are there in '+a+' weeks?',a*7];},
  function(r){var a=ri(r,3,9),k=ri(r,4,12);return ['🎈 '+(a*k)+' balloons are shared equally between '+a+' tables. How many does each table get?',k];},
  function(r){var a=ri(r,60,150),b=ri(r,15,55);return ['🥳 '+a+' people are at the party and '+b+' go home. How many are left?',a-b];},
  function(r){var a=ri(r,10,55);return ['⏳ It is '+a+' seconds to midnight. How many seconds of that minute have passed?',60-a];},
  function(r){var a=ri(r,2,9),b=ri(r,2,6),c=ri(r,2,6);return ['🧨 Work it out: '+a+' + '+b+' × '+c,a+b*c];},
  function(r){var p=[10,20,25,50][ri(r,0,3)],t=ri(r,2,8)*20;return ['🎉 What is '+p+'% of '+t+' party hats?',t*p/100];},
  function(r){var x=ri(r,3,12),b=ri(r,4,15),k=ri(r,2,5);return ['✨ Solve for x: '+k+'x + '+b+' = '+(k*x+b),x];},
  function(r){var s=0;String(y).split('').forEach(function(c){s+=Number(c);});var a=ri(r,2,9);return ['🔢 Add the digits of '+y+', then add '+a+'.',s+a];},
  function(r){var a=ri(r,11,16);return ['🎇 What is '+a+' squared?',a*a];},
  function(r){var a=ri(r,2,5),b=ri(r,3,7);return ['🥤 Each guest drinks '+a+' juices. There are '+b+' tables of 4 guests. How many juices is that?',a*b*4];},
  function(r){var d=[2,3,4,5][ri(r,0,3)],k=ri(r,4,12);return ['🎊 1/'+d+' of '+(d*k)+' streamers are gold. How many are gold?',k];}
];}

/* short sums for the fast modes */
function quick(y){var ri=K.ri;return [
  function(r){var a=ri(r,3,12),b=ri(r,3,12);return [a+' × '+b+' = ?',a*b];},
  function(r){var a=ri(r,15,89),b=ri(r,12,79);return [a+' + '+b+' = ?',a+b];},
  function(r){var a=ri(r,45,150),b=ri(r,11,44);return [a+' − '+b+' = ?',a-b];},
  function(r){var a=ri(r,3,12),b=ri(r,3,12);return [(a*b)+' ÷ '+a+' = ?',b];},
  function(r){var a=ri(r,4,15);return [a+'² = ?',a*a];},
  function(r){var p=[10,20,25,50][ri(r,0,3)],t=ri(r,1,10)*20;return [p+'% of '+t+' = ?',p*t/100];},
  function(r){var a=ri(r,6,60),b=ri(r,5,40);return [a+' + ? = '+(a+b),b];},
  function(r){var a=ri(r,2,12);return [y+' − '+a+' = ?',y-a];},
  function(r){var a=ri(r,2,9),b=ri(r,2,9),c=ri(r,2,9);return [a+' + '+b+' × '+c+' = ?',a+b*c];},
  function(r){var a=ri(r,2,9),b=ri(r,3,9);return [a+' × ? = '+(a*b),b];},
  function(r){var a=ri(r,2,6);return [a+'³ = ?',a*a*a];},
  function(r){var a=ri(r,11,49);return ['2 × '+a+' = ?',2*a];}
];}
function questionsFor(mode,fresh){
  var y=yearNow(),seed=fresh?Math.floor(Math.random()*1e9)+1:(Number(EV&&EV.seed)||2027)+(IDS.indexOf(mode)+1)*7919;
  return K.questions(seed,(mode==='run'||mode==='catch')?quick(y):makers(y)).slice(0,PER);
}

/* ---------- rewards: once per member and once per mode, kept forever ---------- */
function once(path,rec){
  return K.getStrict(path).then(function(old){
    if(old){if(!old.paid)K.payPoints(path,old);return old;}
    return K.put(path,rec).then(function(ok){if(!ok)return null;K.payPoints(path,rec);return rec;});
  });
}
function grant(mode,right,score){
  var u=K.me();if(!u||!EV)return Promise.resolve(null);
  var id=EV.id,base='/eventRewards/'+K.enc(u)+'/';
  return once(base+K.enc(id),{ny:Number(EV.year),nyTheme:true,points:20,paid:false,score:score,at:Date.now()}).then(function(rec){
    if(!rec)return null;
    if(rec.score!==score){rec.score=score;K.put(base+K.enc(id)+'/score',score);}
    K.addReward(u,id,rec);
    if(!right)return rec;
    return once(base+K.enc(id+'-'+mode),{points:right*4,paid:false,at:Date.now()}).then(function(m){if(m)K.addReward(u,id+'-'+mode,m);return m?rec:null;});
  })['catch'](function(){return null;});
}
function won(){var r=K.rewards(),n=0;Object.keys(r).forEach(function(k){if(EV&&k.indexOf(EV.id)===0&&r[k])n+=Number(r[k].points)||0;});return n;}

/* ---------- the event page (looks come from matix-xmas.js) ---------- */
var css=D.createElement('style');
css.textContent='.xm-ov.ny{background:radial-gradient(ellipse at top,#4c1d95,#0f0a2a 70%)}.xm-ov.ny .xm-opts button{background:#7c3aed}.xm-ov.ny .xm-opts button:nth-child(2){background:#be185d}.xm-ov.ny .xm-opts button:nth-child(3){background:#1d4ed8}.xm-ov.ny .xm-opts button:nth-child(4){background:#b45309}'
 +'.ny-av{display:flex;align-items:center;gap:16px;flex-wrap:wrap}.ny-av img{width:150px;height:150px;border-radius:26px;background:radial-gradient(circle at 50% 35%,rgba(253,224,71,.5),rgba(167,139,250,.25))}.ny-av>div{flex:1;min-width:190px}'
 +'.ny-modes{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin-top:10px}.ny-modes button{border:0;border-radius:20px;padding:16px 12px;font:inherit;font-weight:900;color:#fff;cursor:pointer;text-align:center;box-shadow:0 5px 0 rgba(0,0,0,.3)}.ny-modes button:nth-child(1){background:linear-gradient(160deg,#ec4899,#9d174d)}.ny-modes button:nth-child(2){background:linear-gradient(160deg,#8b5cf6,#4c1d95)}.ny-modes button:nth-child(3){background:linear-gradient(160deg,#0ea5e9,#075985)}.ny-modes button:nth-child(4){background:linear-gradient(160deg,#f97316,#9a3412)}'
 +'.ny-modes span{display:block;font-size:2.4rem;line-height:1.2}.ny-modes small{display:block;font-weight:600;opacity:.9;margin-top:2px}.ny-modes em{display:inline-block;margin-top:8px;font-style:normal;background:rgba(0,0,0,.28);border-radius:99px;padding:3px 10px;font-size:.85rem}'
 +'body.ny-edit .mh-custom{z-index:100012}';
D.head.appendChild(css);
function close(){var o=$('nyOv');if(o)o.remove();PLAYING=false;SHOWN='';LOOK='';SE.paint();}
function open(){
  var o=$('nyOv');
  if(!o){o=D.createElement('div');o.id='nyOv';o.className='xm-ov ny';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label',title());D.body.appendChild(o);}
  o.innerHTML='<div class="xm-in"><p class="xm-sub">'+E(T('Loading…'))+'</p></div>';
  Promise.all([load(true),K.loadRewards(true)]).then(draw);
}
W.mxNyOpen=open;
var SHOWN='';
function draw(){
  var o=$('nyOv');if(!o)return;
  var st=SHOWN=state(),u=K.me(),h='<div class="xm-in"><div class="xm-top"><button type="button" id="nyX">← '+E(T('Back'))+'</button></div><div class="xm-big" aria-hidden="true">🎆</div><h1 class="xm-h">'+E(title())+'</h1>';
  if(st==='none')h+='<p class="xm-sub">'+E(T('No New Year event is planned yet.'))+'</p>';
  if(st==='soon')h+='<div class="xm-big" id="nyOvCd"></div><p class="xm-sub">'+E(T('It opens by itself at midnight and stays open all day on January 1, in your own time zone. Bring your avatar and play four 3D math games: Bridge Run, Firework Launch, Clock Tower Climb and Gift Catch. Everybody who plays wins rewards that stay with you forever.'))+'</p>';
  if(st!=='none'&&!u)h+='<div class="xm-card">'+E(T('Sign in to take part and win the rewards.'))+'</div>';
  h+='<div id="nyPlay"></div><div id="nyRew"></div><div id="nyBoard"></div>'+(K.isOwner()?owner(st):'')+'</div>';
  o.innerHTML=h;$('nyX').onclick=close;
  if(K.isOwner())wire(st);
  if(u&&(st==='live'||st==='ended'))drawPlay(st);
  if(u&&st==='soon')drawAvatar($('nyPlay'),false);
  if(st!=='none'&&u)drawRewards();
  if(st==='live'||st==='ended')drawBoard();
  clock();
}
function drawRewards(){
  var b=$('nyRew');if(!b||!EV)return;
  var r=K.rewards()[EV.id],c=function(e,t){return '<div class="'+(r?'':'off')+'"><span>'+e+'</span>'+E(t)+'</div>';};
  b.innerHTML='<div class="xm-card"><h3 style="margin:0 0 8px">🎁 '+E(T(r?'Your rewards':'Rewards to win'))+'</h3><div class="xm-rw">'+c('🎆',T('New Year badge')+' '+EV.year)+c('⭐',r?'+'+won()+' '+T('points'):T('Points'))+c('🎨',T('New Year theme'))+'</div></div>';
}
function drawBoard(){
  if(!EV)return;
  K.get('/eventPlays/'+K.enc(EV.id)).then(function(o){
    var b=$('nyBoard');if(!b)return;
    var a=Object.keys(o||{}).map(function(k){var v=o[k]||{};return {u:k,s:Number(v.score)||0};}).sort(function(x,y){return y.s-x.s;});
    b.innerHTML='<div class="xm-card"><h3 style="margin:0">🏆 '+E(T('Leaderboard'))+'</h3><p class="xm-sub" style="margin:4px 0 0">'+a.length+' '+E(T('players'))+'</p><ol class="xm-lb">'
      +a.slice(0,10).map(function(x,i){return '<li class="'+(x.u===K.me()?'me':'')+'"><span>'+(i<3?['🥇','🥈','🥉'][i]:(i+1)+'.')+' @'+E(x.u)+'</span><b>'+x.s+'</b></li>';}).join('')+'</ol></div>';
  });
}
/* step 1: your avatar. The editor is the one from My User / My account */
function look(){try{return W.mxAvatarCfg?W.mxAvatarCfg():{};}catch(e){return {};}}
function pic(){try{return W.mxAvatar3D?W.mxAvatar3D.snapshot(look(),320):'';}catch(e){return '';}}
function edit(){
  if(!W.mxOpenCustomize)return;
  D.body.classList.add('ny-edit');W.mxOpenCustomize();
  var b=$('mhBack'),was=b&&b.onclick;if(!b){D.body.classList.remove('ny-edit');return;}
  b.textContent='✓ '+T('Done');
  b.onclick=function(){if(was)was.call(b);D.body.classList.remove('ny-edit');LOOK='';paintLook();};
}
function paintLook(){var i=$('nyPic');if(!i)return;var k=JSON.stringify(look());if(k===LOOK)return;LOOK=k;var p=pic();if(p)i.src=p;}
function drawAvatar(b,join){
  if(!b||!W.mxAvatar3D||!W.mxOpenCustomize)return false;
  b.innerHTML='<div class="xm-card"><div class="ny-av"><img id="nyPic" alt="'+E(T('Your avatar'))+'"><div><h3 style="margin:0">'+E(T(join?'First, your avatar':'Your avatar'))+'</h3><p class="xm-sub" style="margin:6px 0 4px">'+E(T('This is you in the game. Change anything you like.'))+'</p>'
    +(join?'<button type="button" class="xm-btn" id="nyJoin">✓ '+E(T('Looks good, join'))+'</button>':'')+'<button type="button" class="xm-btn ghost" id="nyEdit">🎨 '+E(T('Edit avatar'))+'</button></div></div></div>';
  LOOK='';paintLook();$('nyEdit').onclick=edit;return true;
}
function modesHtml(st,done){
  var M=W.mxNyGame?W.mxNyGame.MODES:{};
  return '<div class="ny-modes">'+IDS.map(function(id){var m=M[id]||{e:'🎆',n:id,d:''},d=done&&done[id];
    return '<button type="button" data-nym="'+id+'"><span>'+m.e+'</span>'+E(T(m.n))+'<small>'+E(T(m.d))+'</small><em>'+(d?'✅ ⭐ '+(Number(d.s)||0)+' · '+(Number(d.r)||0)+'/'+(Number(d.t)||PER):'▶ '+E(T('Play')))+'</em></button>';}).join('')+'</div>';
}
function wireModes(box,f){box.querySelectorAll('[data-nym]').forEach(function(b){b.onclick=function(){f(b.dataset.nym);};});}
/* start one mode: the 3D game, or the same questions as a normal quiz when 3D is not available */
function start(mode,fresh,done){
  if(PLAYING)return;PLAYING=true;
  var qs=questionsFor(mode,fresh),end=function(r){PLAYING=false;GAME=null;done(r);};
  GAME=W.mxNyGame?W.mxNyGame.play(mode,{cfg:look(),year:yearNow(),questions:qs,T:T,done:end,quit:function(){PLAYING=false;GAME=null;draw();}}):null;
  if(!GAME)K.quiz($('nyPlay'),qs,function(){return $('nyPlay')&&PLAYING;},function(right,score,total){end({score:score,right:right,total:total});});
}
W.mxNyGameNow=function(){return GAME;};
function drawPlay(st){
  var u=K.me(),id=EV.id,card=function(h){var b=$('nyPlay');if(b)b.innerHTML='<div class="xm-card">'+h+'</div>';},path='/eventPlays/'+K.enc(id)+'/'+K.enc(u);
  function failed(again){card(E(T('Could not save. Check your connection.'))+' <button type="button" class="xm-btn ghost" id="nyRe" aria-label="'+E(T('Try again'))+'">🔁</button>');var b=$('nyRe');if(b)b.onclick=again;}
  function menu(){
    var b=$('nyPlay');if(!b)return;var m=MINE&&MINE.modes||{},n=IDS.filter(function(k){return m[k];}).length;
    if(st!=='live'){card(MINE?'<h3 style="margin:0">✅ '+E(T('You played!'))+'</h3><p class="xm-sub" style="margin:6px 0 0">'+E(T('Score'))+': <b>'+(Number(MINE.score)||0)+'</b> · '+(Number(MINE.right)||0)+'/'+(Number(MINE.total)||0)+' '+E(T('right'))+'</p>':E(T('The event is over.')));return;}
    if(!READY&&drawAvatar(b,true)){$('nyJoin').onclick=function(){READY=true;menu();};return;}
    card('<h3 style="margin:0">'+E(T(n===4?'You played all four games!':'Pick a game'))+'</h3><p class="xm-sub" style="margin:6px 0 0">'+E(T('8 questions in each. Your first try counts for the leaderboard, then you can play again for fun.'))+(n?' ⭐ '+(Number(MINE.score)||0):'')+'</p>'+modesHtml(st,m)
      +'<button type="button" class="xm-btn ghost" id="nyEdit">🎨 '+E(T('Edit avatar'))+'</button>');
    if($('nyEdit'))$('nyEdit').onclick=edit;
    wireModes(b,function(mode){
      if(state()!=='live')return draw();
      var again=!!m[mode];
      start(mode,again,function(res){
        if(again){K.toast('⭐ '+res.score+' · '+res.right+'/'+res.total,'ok');draw();return;}
        save(mode,res);
      });
    });
  }
  function save(mode,res){
    card('<p class="xm-sub">'+E(T('Saving…'))+'</p>');PLAYING=true;
    /* read again first: another device may have finished a different mode */
    K.getStrict(path).then(function(cur){
      var modes=Object.assign({},cur&&cur.modes||{});if(!modes[mode])modes[mode]={s:res.score,r:res.right,t:res.total};
      var rec={score:0,right:0,total:0,at:Date.now(),modes:modes};Object.keys(modes).forEach(function(k){rec.score+=Number(modes[k].s)||0;rec.right+=Number(modes[k].r)||0;rec.total+=Number(modes[k].t)||0;});
      return K.put(path,rec).then(function(ok){if(!ok)throw new Error('save');MINE=rec;return grant(mode,Number(modes[mode].r)||0,rec.score);});
    }).then(function(rec){PLAYING=false;if(!rec)K.toast(T('Could not save. Check your connection, then open the event again.'));else SE.burst();draw();},
    function(){if($('nyOv'))failed(function(){save(mode,res);});else PLAYING=false;});
  }
  K.getStrict(path).then(function(mine){
    MINE=mine;MINE_FOR=u;if(!$('nyPlay'))return;
    menu();
    /* finish a reward that did not save */
    var m=mine&&mine.modes||{},r=K.rewards(),miss=IDS.filter(function(k){return m[k]&&(!r[id]||(Number(m[k].r)>0&&!r[id+'-'+k]));});
    miss.reduce(function(p,k){return p.then(function(){return grant(k,Number(m[k].r)||0,Number(mine.score)||0);});},Promise.resolve()).then(function(){if(miss.length)drawRewards();});
  },function(){failed(function(){drawPlay(st);});});
}

/* ---------- owner: add it once ---------- */
function owner(st){
  return '<div class="xm-card"><h3 style="margin:0">👑 '+E(T('Owner'))+'</h3><label for="nyTitle">'+E(T('Name'))+'</label><input id="nyTitle" maxlength="60" value="'+E(title())+'">'
    +'<div><button type="button" class="xm-btn" id="nySave">'+(st==='none'?'➕ '+E(T('Add the event')):'💾 '+E(T('Save changes')))+'</button>'+(st==='none'?'':'<button type="button" class="xm-btn ghost" id="nyOff">🗑 '+E(T('Remove the event'))+'</button>')+'</div>'
    +'<p class="xm-sub" style="margin:8px 0 0">'+E(T('It starts by itself at midnight on January 1 and ends when that day ends, in each member’s own time zone. You do not need to be online.'))+'</p><div id="nyErr" style="color:#fecaca"></div></div>'
    +(W.mxNyGame?'<div class="xm-card" id="nyTry"><h3 style="margin:0">🎮 '+E(T('Try the games'))+'</h3><p class="xm-sub" style="margin:6px 0 0">'+E(T('Only you see this. Nothing is saved, and the questions are not the ones of the event.'))+'</p>'+modesHtml('try',null)+'</div>':'');
}
function wire(st){
  function save(off){
    /* read first, so scores and questions are never replaced and an offline page cannot overwrite */
    K.getStrict(PATH).then(function(cur){
      var y=yearNow(),same=cur&&Number(cur.year)===y;
      var ev={id:'newyear-'+y,year:y,title:$('nyTitle').value.trim()||T('New Year Math Event'),seed:(same&&cur.seed)||Math.floor(Math.random()*2147483646)+1,off:!!off,by:K.me(),at:Date.now()};
      return K.put(PATH,ev).then(function(ok){if(!ok)throw new Error('save');EV=ev;EV_AT=Date.now();LOADED=true;draw();SE.paint();K.toast('🎆 '+T(off?'Removed':'Saved'),'ok');});
    })['catch'](function(){var e=$('nyErr');if(e)e.textContent=T('Could not save. Check your connection.');});
  }
  $('nySave').onclick=function(){save(false);};
  if($('nyTry'))wireModes($('nyTry'),function(m){start(m,true,function(r){K.toast('⭐ '+r.score+' · '+r.right+'/'+r.total,'ok');draw();});});
  var o=$('nyOff');if(o)o.onclick=function(){if(W.confirm(T('Remove the New Year event?')))save(true);};
}

/* ---------- the New Year theme on the Theme page (apps) ---------- */
function paintTheme(){
  var b=$('thBody'),r=K.rewards();
  if(!b||$('nyTheme')||typeof W.applyCustomTheme!=='function'||!Object.keys(r).some(function(k){return r[k]&&r[k].nyTheme;}))return;
  var d=D.createElement('div');d.id='nyTheme';d.className='card';d.style.marginTop='14px';
  d.innerHTML='<h3 style="margin:0 0 6px">🎆 '+E(T('New Year theme'))+'</h3><p style="margin:0 0 10px;color:var(--muted)">'+E(T('Your reward from the New Year event. Yours to keep.'))+'</p><button type="button" class="btn" id="nyThGo">🎨 '+E(T('Use it'))+'</button>';
  b.appendChild(d);
  $('nyThGo').onclick=function(){var t=Object.assign({},THEME);try{W.applyCustomTheme(t);W.ctStore&&W.ctStore(t);W.saveCustomTheme&&W.saveCustomTheme(t);}catch(e){}K.toast('🎆 '+T('New Year theme on'),'ok');};
}

/* ---------- keep it up to date: it opens and closes by the clock, no one has to press anything ---------- */
function clock(){
  var c=$('nyOvCd');if(c&&EV)c.textContent=SE.left(new Date(Number(EV.year),0,1).getTime()-Date.now());
  if($('nyOv')&&SHOWN&&!PLAYING&&!D.body.classList.contains('ny-edit')&&state()!==SHOWN)draw();
  if($('nyPic')&&!D.body.classList.contains('ny-edit'))paintLook();   /* the saved avatar can arrive a moment later */
}
function boot(){
  var m=new Date().getMonth();
  if(m===11||m===0){
    load(true).then(function(){SE.paint();});
    setInterval(function(){if(!D.hidden)load(false).then(function(){SE.paint();});},60000);
  }
  setInterval(function(){clock();paintTheme();},1000);
}
try{if(typeof W.trAdd==='function')W.trAdd({'New Year Math Event':'Événement de maths du Nouvel An','No New Year event is planned yet.':'Aucun événement du Nouvel An n’est prévu pour l’instant.','It opens by itself at midnight and stays open all day on January 1, in your own time zone. Bring your avatar and play four 3D math games: Bridge Run, Firework Launch, Clock Tower Climb and Gift Catch. Everybody who plays wins rewards that stay with you forever.':'Il ouvre tout seul à minuit et reste ouvert toute la journée du 1er janvier, dans ton fuseau horaire. Viens avec ton avatar et joue à quatre jeux de maths en 3D : Course du pont, Lancer de feux d’artifice, Montée de l’horloge et Pluie de cadeaux. Tous ceux qui jouent gagnent des récompenses à garder pour toujours.','Bridge Run':'Course du pont','Firework Launch':'Lancer de feux d’artifice','Clock Tower Climb':'Montée de l’horloge','Gift Catch':'Pluie de cadeaux','Run through the right gate':'Passe la bonne porte','Light up the right lantern':'Allume la bonne lanterne','Jump to the right platform':'Saute sur la bonne plateforme','Catch the right gift':'Attrape le bon cadeau','Swipe, tap a side or use the arrow keys':'Glisse, touche un côté ou utilise les flèches','Tap the lantern with the answer (or keys 1 to 4)':'Touche la lanterne avec la réponse (ou touches 1 à 4)','Tap the platform with the answer (or keys 1 to 3)':'Touche la plateforme avec la réponse (ou touches 1 à 3)','Drag left and right or use the arrow keys':'Glisse à gauche et à droite ou utilise les flèches','First, your avatar':'D’abord, ton avatar','This is you in the game. Change anything you like.':'C’est toi dans le jeu. Change ce que tu veux.','Looks good, join':'C’est bon, je joue','Edit avatar':'Modifier l’avatar','Pick a game':'Choisis un jeu','You played all four games!':'Tu as joué aux quatre jeux !','8 questions in each. Your first try counts for the leaderboard, then you can play again for fun.':'8 questions dans chacun. Ton premier essai compte pour le classement, ensuite tu peux rejouer pour le plaisir.','Try the games':'Essaie les jeux','Only you see this. Nothing is saved, and the questions are not the ones of the event.':'Toi seul vois ceci. Rien n’est enregistré, et ce ne sont pas les questions de l’événement.','Yes!':'Oui !','Great!':'Super !','Perfect!':'Parfait !','Leave':'Quitter','Sound':'Son','New Year badge':'Badge du Nouvel An','New Year theme':'Thème du Nouvel An','Your New Year rewards are yours to keep!':'Tes récompenses du Nouvel An sont à toi pour toujours !','Add the event':'Ajouter l’événement','Remove the event':'Retirer l’événement','Remove the New Year event?':'Retirer l’événement du Nouvel An ?','Removed':'Retiré','It starts by itself at midnight on January 1 and ends when that day ends, in each member’s own time zone. You do not need to be online.':'Il commence tout seul à minuit le 1er janvier et finit à la fin de la journée, dans le fuseau horaire de chaque membre. Tu n’as pas besoin d’être en ligne.','Your reward from the New Year event. Yours to keep.':'Ta récompense de l’événement du Nouvel An. À garder.','New Year theme on':'Thème du Nouvel An activé'},'fr');}catch(e){}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
