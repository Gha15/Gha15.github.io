/* =====================================================================
   🎆 Matix New Year live event (1.2.9, MAT-66). Apps and website, the same file.
   - The owner adds it once, any time before New Year (the New Year banner on Home). Nothing to press on the day.
   - It goes live by itself at midnight on January 1 and stays open that whole day, in each member's own
     time zone (the device's date), matching the countdown in matix-season.js.
   - Everyone gets the same 12 New Year questions, once. Rewards stay forever: points, a New Year badge
     and a New Year theme (apps).

   Database (same rules as the Christmas event; old store apps never read /events/newyear):
     /events/newyear                 {id: newyear-2027, year, title, seed, off, by, at}
     /eventPlays/<id>/<user>         {score, right, total, at}
     /eventRewards/<user>/<id>       {ny: year, nyTheme, points, paid, right, score, at}
                                     (not "badge" or "theme": older apps would show those as Christmas ones)
   Needs matix-xmas.js (questions, quiz, rewards) and matix-season.js (banner, confetti).
   ===================================================================== */
(function(){
'use strict';
var W=window,D=document,K=W.mxEventKit,SE=W.mxSeason;
if(!K||!SE||W.mxNyEvent)return;
var T=K.T,E=K.E,PATH='/events/newyear',EV=null,EV_AT=0,LOADED=false,PLAYING=false;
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

/* ---------- rewards: once per member, kept forever ---------- */
function grant(right,score){
  var u=K.me();if(!u||!EV)return Promise.resolve(null);
  var id=EV.id,y=Number(EV.year),path='/eventRewards/'+K.enc(u)+'/'+K.enc(id);
  return K.getStrict(path).then(function(old){
    if(old){if(!old.paid)K.payPoints(path,old);return old;}
    var rec={ny:y,nyTheme:true,points:20+right*10,paid:false,right:right,score:score,at:Date.now()};
    return K.put(path,rec).then(function(ok){if(!ok)return null;K.payPoints(path,rec);return rec;});
  }).then(function(rec){if(rec)K.addReward(u,id,rec);return rec;})['catch'](function(){return null;});
}

/* ---------- the event page (looks come from matix-xmas.js) ---------- */
var css=D.createElement('style');
css.textContent='.xm-ov.ny{background:radial-gradient(ellipse at top,#4c1d95,#0f0a2a 70%)}.xm-ov.ny .xm-opts button{background:#7c3aed}.xm-ov.ny .xm-opts button:nth-child(2){background:#be185d}.xm-ov.ny .xm-opts button:nth-child(3){background:#1d4ed8}.xm-ov.ny .xm-opts button:nth-child(4){background:#b45309}';
D.head.appendChild(css);
function close(){var o=$('nyOv');if(o)o.remove();PLAYING=false;SE.paint();}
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
  if(st==='soon')h+='<div class="xm-big" id="nyOvCd"></div><p class="xm-sub">'+E(T('It opens by itself at midnight and stays open all day on January 1, in your own time zone. Everyone answers the same 12 New Year math questions, and everybody who finishes wins rewards that stay with you forever.'))+'</p>';
  if(st!=='none'&&!u)h+='<div class="xm-card">'+E(T('Sign in to take part and win the rewards.'))+'</div>';
  h+='<div id="nyPlay"></div><div id="nyRew"></div><div id="nyBoard"></div>'+(K.isOwner()?owner(st):'')+'</div>';
  o.innerHTML=h;$('nyX').onclick=close;
  if(K.isOwner())wire(st);
  if(u&&(st==='live'||st==='ended'))drawPlay(st);
  if(st!=='none'&&u)drawRewards();
  if(st==='live'||st==='ended')drawBoard();
  clock();
}
function drawRewards(){
  var b=$('nyRew');if(!b||!EV)return;
  var r=K.rewards()[EV.id],c=function(e,t){return '<div class="'+(r?'':'off')+'"><span>'+e+'</span>'+E(t)+'</div>';};
  b.innerHTML='<div class="xm-card"><h3 style="margin:0 0 8px">🎁 '+E(T(r?'Your rewards':'Rewards to win'))+'</h3><div class="xm-rw">'+c('🎆',T('New Year badge')+' '+EV.year)+c('⭐',r?'+'+r.points+' '+T('points'):T('Points'))+c('🎨',T('New Year theme'))+'</div></div>';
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
function drawPlay(st){
  var u=K.me(),card=function(h){var b=$('nyPlay');if(b)b.innerHTML='<div class="xm-card">'+h+'</div>';},path='/eventPlays/'+K.enc(EV.id)+'/'+K.enc(u);
  function failed(again){card(E(T('Could not save. Check your connection.'))+' <button type="button" class="xm-btn ghost" id="nyRe" aria-label="'+E(T('Try again'))+'">🔁</button>');var b=$('nyRe');if(b)b.onclick=again;}
  K.getStrict(path).then(function(mine){
    if(!$('nyPlay'))return;
    if(mine){
      card('<h3 style="margin:0">✅ '+E(T('You played!'))+'</h3><p class="xm-sub" style="margin:6px 0 0">'+E(T('Score'))+': <b>'+(Number(mine.score)||0)+'</b> · '+(Number(mine.right)||0)+'/'+(Number(mine.total)||12)+' '+E(T('right'))+'</p>');
      if(!K.rewards()[EV.id])grant(Number(mine.right)||0,Number(mine.score)||0).then(drawRewards);   /* finish a reward that did not save */
      return;
    }
    if(st!=='live')return card(E(T('The event is over.')));
    card('<p class="xm-sub" style="margin:0 0 6px">'+E(T('12 questions, 25 seconds each. Right answers give 10 points, fast ones a bonus. You can play once.'))+'</p><button type="button" class="xm-btn" id="nyStart">▶ '+E(T('Start the questions'))+'</button>');
    $('nyStart').onclick=function(){
      if(state()!=='live')return draw();
      PLAYING=true;
      K.quiz($('nyPlay'),K.questions(EV.seed||2027,makers(Number(EV.year))),function(){return $('nyPlay')&&PLAYING;},function(right,score,total){
        function save(){
          card('<p class="xm-sub">'+E(T('Saving…'))+'</p>');
          K.put(path,{score:score,right:right,total:total,at:Date.now()}).then(function(ok){
            if(!ok)return failed(save);
            PLAYING=false;
            return grant(right,score).then(function(rec){
              card('<div class="xm-big">🎉</div><h3 style="margin:0;text-align:center">'+right+' / '+total+' '+E(T('right'))+' · ⭐ '+score+'</h3><p class="xm-sub" style="text-align:center;margin:8px 0 0">'+E(T(rec?'Your New Year rewards are yours to keep!':'Could not save. Check your connection, then open the event again.'))+'</p>');
              SE.burst();drawRewards();drawBoard();
            });
          });
        }
        save();
      });
    };
  },function(){failed(function(){drawPlay(st);});});
}

/* ---------- owner: add it once ---------- */
function owner(st){
  return '<div class="xm-card"><h3 style="margin:0">👑 '+E(T('Owner'))+'</h3><label for="nyTitle">'+E(T('Name'))+'</label><input id="nyTitle" maxlength="60" value="'+E(title())+'">'
    +'<div><button type="button" class="xm-btn" id="nySave">'+(st==='none'?'➕ '+E(T('Add the event')):'💾 '+E(T('Save changes')))+'</button>'+(st==='none'?'':'<button type="button" class="xm-btn ghost" id="nyOff">🗑 '+E(T('Remove the event'))+'</button>')+'</div>'
    +'<p class="xm-sub" style="margin:8px 0 0">'+E(T('It starts by itself at midnight on January 1 and ends when that day ends, in each member’s own time zone. You do not need to be online.'))+'</p><div id="nyErr" style="color:#fecaca"></div></div>';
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
  if($('nyOv')&&SHOWN&&!PLAYING&&state()!==SHOWN)draw();
}
function boot(){
  var m=new Date().getMonth();
  if(m===11||m===0){
    load(true).then(function(){SE.paint();});
    setInterval(function(){if(!D.hidden)load(false).then(function(){SE.paint();});},60000);
  }
  setInterval(function(){clock();paintTheme();},1000);
}
try{if(typeof W.trAdd==='function')W.trAdd({'New Year Math Event':'Événement de maths du Nouvel An','No New Year event is planned yet.':'Aucun événement du Nouvel An n’est prévu pour l’instant.','It opens by itself at midnight and stays open all day on January 1, in your own time zone. Everyone answers the same 12 New Year math questions, and everybody who finishes wins rewards that stay with you forever.':'Il ouvre tout seul à minuit et reste ouvert toute la journée du 1er janvier, dans ton fuseau horaire. Tout le monde répond aux mêmes 12 questions de maths, et tous ceux qui finissent gagnent des récompenses à garder pour toujours.','New Year badge':'Badge du Nouvel An','New Year theme':'Thème du Nouvel An','Your New Year rewards are yours to keep!':'Tes récompenses du Nouvel An sont à toi pour toujours !','Add the event':'Ajouter l’événement','Remove the event':'Retirer l’événement','Remove the New Year event?':'Retirer l’événement du Nouvel An ?','Removed':'Retiré','It starts by itself at midnight on January 1 and ends when that day ends, in each member’s own time zone. You do not need to be online.':'Il commence tout seul à minuit le 1er janvier et finit à la fin de la journée, dans le fuseau horaire de chaque membre. Tu n’as pas besoin d’être en ligne.','Your reward from the New Year event. Yours to keep.':'Ta récompense de l’événement du Nouvel An. À garder.','New Year theme on':'Thème du Nouvel An activé'},'fr');}catch(e){}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
