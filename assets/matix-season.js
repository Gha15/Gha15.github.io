/* =====================================================================
   🎄🎆 Matix seasons (1.2.9, MAT-63 / MAT-64 / MAT-65): the look follows the date on the
   member's own device (their time zone), so no update is needed to switch.
     December 1 to 25     Christmas: snow and a red-green line on the bars
     December 26 to Jan 6 New Year: gold and violet, confetti, the New Year logo, and on Home a
                          countdown to their local midnight, then "Happy New Year"
     the rest of the year the normal look
   The live events themselves (questions, rewards) are in matix-xmas.js and matix-newyear.js; the New Year
   event shows inside the countdown banner here.
   The same file runs in the Android app (js/), the Apple app (Web/js/) and on the website (assets/).
   Nothing here reads or writes the database.
   Website only: ?season=newyear, ?season=christmas or ?season=normal previews a look.
   ===================================================================== */
(function(){
'use strict';
var W=window,D=document;
if(W.__mxSeason)return;W.__mxSeason=true;
var SITE=!!W.mxSite||/(^|\.)matixthemathclub\.com$/.test(location.hostname)||!!D.querySelector('header.top .brand');
var IMG=SITE?'/assets/':'svg/brand/';

function T(s){try{return typeof W.tr==='function'?W.tr(s):s;}catch(e){return s;}}
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function $(id){return D.getElementById(id);}
function off(k){try{return localStorage.getItem(k)==='off';}catch(e){return false;}}

/* ---------- which season is it, by the local date ---------- */
function seasonAt(d){
  var m=d.getMonth(),day=d.getDate();
  if((m===11&&day>=26)||(m===0&&day<=6))return 'newyear';
  if(m===11)return 'christmas';
  return '';
}
var FORCE=null;
if(SITE){var q=/[?&]season=(newyear|christmas|normal)\b/.exec(location.search);if(q)FORCE=q[1]==='normal'?'':q[1];}
function season(){return FORCE!==null?FORCE:seasonAt(new Date());}
/* the next January 1 at 00:00 on this device; in the first days of January the party is on already */
function party(d){return d.getMonth()===0&&d.getDate()<=6;}
function newYear(d){return new Date(d.getFullYear()+1,0,1,0,0,0,0);}
W.mxSeason={at:seasonAt,now:season,burst:burst,left:left,paint:function(){banner();}};

/* ---------- styles ---------- */
function logo(n){return 'body.mx-ny img[src$="'+n+'.svg"]{content:url("'+IMG+n+'-ny.svg");height:auto!important}';}
var css=D.createElement('style');
css.textContent=''
 +'.xm-snow{position:fixed;inset:0;pointer-events:none;z-index:3;overflow:hidden}.xm-snow i{position:absolute;top:-24px;animation:xmFall linear infinite;font-style:normal}'
 +(SITE?'.xm-snow i{color:#fff;text-shadow:0 0 3px rgba(0,0,0,.25);opacity:.85}':'.xm-snow i{color:#93c5fd;opacity:.35}')
 +'.xm-snow.ny i{width:7px;height:12px;border-radius:2px;opacity:'+(SITE?'.8':'.5')+'}'
 +'@keyframes xmFall{to{transform:translateY(110vh) rotate(360deg)}}'
 +'body.no-motion .xm-snow,body.mx-kb .xm-snow{display:none}'
 +'body.mx-xmas #titlebar,body.mx-xmas .lb-dock{box-shadow:inset 0 3px 0 #dc2626,inset 0 6px 0 #16a34a}'
 +'body.mx-ny #titlebar,body.mx-ny .lb-dock,body.mx-ny header.top{box-shadow:inset 0 3px 0 #facc15,inset 0 6px 0 #7c3aed}'
 +logo('matix-full-logo')+logo('matix-full-logo-dark')+logo('matix-full-logo-light')
 +'body.mx-ny .foot img.full-logo{height:68px!important}'   /* the footer sizes its logo by height: taller, for the hat */
 +'body.mx-ny .brand-ic{content:url("/assets/matix-icon-ny.svg")}'
 +'.ny-ban{display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;margin:12px auto;max-width:860px;padding:16px 18px;border-radius:18px;color:#fff;background:radial-gradient(circle at 88% 10%,rgba(250,204,21,.35),transparent 45%),linear-gradient(135deg,#1e1b4b,#5b21b6);border:1px solid rgba(250,204,21,.55);box-shadow:0 10px 24px -12px rgba(0,0,0,.5);font-weight:700;cursor:pointer}'
 +'.ny-ban b{font-size:1.1rem;color:#fff}.ny-ban .ny-cd{margin-inline-start:auto;font-size:1.35rem;font-weight:900;font-variant-numeric:tabular-nums;direction:ltr;background:rgba(0,0,0,.28);color:#fde047;padding:4px 14px;border-radius:999px;white-space:nowrap}'
 +'.ny-ban .ny-go{margin-inline-start:auto;background:#fde047;color:#3b0764;border:0;border-radius:999px;padding:8px 16px;font:inherit;font-weight:900;cursor:pointer}.ny-ban .ny-cd+.ny-go{margin-inline-start:0}.ny-ban .ny-live{background:#ef4444;color:#fff;padding:2px 8px;border-radius:6px}.ny-ban small{flex-basis:100%;font-size:.92rem;font-weight:600;opacity:.9}.ny-conf{position:fixed;top:-20px;width:9px;height:15px;border-radius:2px;z-index:100009;pointer-events:none;animation:nyFall linear forwards}@keyframes nyFall{to{transform:translateY(112vh) rotate(720deg);opacity:.9}}'
 +'@media (prefers-reduced-motion:reduce){.xm-snow,.ny-conf{display:none}}';
D.head.appendChild(css);

/* ---------- falling snow (Christmas) or confetti (New Year) ---------- */
var COL=['#facc15','#a78bfa','#f472b6','#38bdf8','#fb923c'];
function rnd(a,b){return a+Math.random()*(b-a);}
function fall(kind){
  var s=$('xmSnow');
  if(s&&s.dataset.k===kind)return;
  if(s)s.remove();
  if(!kind||off('mx_xmas_snow'))return;
  s=D.createElement('div');s.id='xmSnow';s.dataset.k=kind;s.className='xm-snow'+(kind==='newyear'?' ny':'');s.setAttribute('aria-hidden','true');
  var h='',n=SITE?22:10,slow=SITE?8:10;
  for(var i=0;i<n;i++){
    h+='<i style="left:'+rnd(0,100).toFixed(1)+'%;animation-duration:'+rnd(slow,slow+10).toFixed(1)+'s;animation-delay:-'+rnd(0,18).toFixed(1)+'s;'
      +(kind==='newyear'?'background:'+COL[i%COL.length]+'"></i>':'font-size:'+(SITE?rnd(10,24):rnd(8,15)).toFixed(0)+'px">❄</i>');
  }
  s.innerHTML=h;D.body.appendChild(s);
}
function burst(){
  if(D.body.classList.contains('no-motion'))return;
  for(var i=0;i<90;i++){
    var p=D.createElement('div');p.className='ny-conf';p.setAttribute('aria-hidden','true');
    p.style.cssText='left:'+rnd(0,100)+'vw;background:'+COL[i%COL.length]+';animation-duration:'+rnd(2.2,4.4)+'s;animation-delay:'+rnd(0,.8)+'s';
    D.body.appendChild(p);
    setTimeout(function(n){return function(){n.remove();};}(p),5600);
  }
}

/* ---------- the countdown on Home ---------- */
function onHome(){
  if(SITE){var h=(location.hash||'').replace(/^#\/?/,'').split(/[/?]/)[0];return location.pathname==='/'&&(!h||h==='home');}
  try{var t=W.activeTab&&W.activeTab();return !t||t.kind==='home';}catch(e){return false;}
}
function two(n){return (n<10?'0':'')+n;}
function left(ms){
  var s=Math.max(0,Math.ceil(ms/1000)),d=Math.floor(s/86400);
  return (d?d+' '+T('d')+' ':'')+two(Math.floor(s%86400/3600))+':'+two(Math.floor(s%3600/60))+':'+two(s%60);
}
/* the live event, when matix-newyear.js is on the page: {state:'none'|'soon'|'live'|'ended', title, owner} */
function event(){try{return (W.mxNyEvent&&W.mxNyEvent())||{state:'none'};}catch(e){return {state:'none'};}}
function tap(){var e=event();if((e.state!=='none'||e.owner)&&W.mxNyOpen)W.mxNyOpen();else burst();}
function html(on,y,e){
  var go=function(t){return '<button type="button" class="ny-go">'+E(T(t))+'</button>';},hi='<b>🎉 '+E(T('Happy New Year'))+' '+y+'!</b>',cd='<span class="ny-cd" id="nyCd" role="timer" aria-live="off"></span>',ti=E(e.title||'');
  if(season()!=='newyear')return '<b>🎆 '+E(T('New Year live event'))+'</b>'+go(e.state==='none'?'Add it':'Open')+'<small>'+E(T(e.state==='none'?'Owner: add it once, it starts by itself on January 1.':'Owner: it is added and starts by itself on January 1.'))+'</small>';
  if(!on){
    var h='<b>🎆 '+E(T('Countdown to'))+' '+y+'</b>'+cd;
    if(e.state==='soon')return h+go('See more')+'<small>'+ti+': '+E(T('live at midnight, all day on January 1.'))+'</small>';
    if(e.owner)return h+go('Add it')+'<small>'+E(T('Owner: add the New Year live event. It starts by itself.'))+'</small>';
    return h;
  }
  if(e.state==='live')return '<span class="ny-live">LIVE</span>'+hi+go('Join now!')+'<small>'+ti+': '+E(T('open all day today.'))+'</small>';
  if(e.state==='ended')return hi+go('Results')+'<small>'+ti+' '+E(T('is over. See the winners and your rewards.'))+'</small>';
  return hi+'<span>'+E(T('Tap for confetti'))+'</span>';
}
function banner(){
  var b=$('nyBan'),c=$('content'),now=new Date(),e=event();
  if(!c||!onHome()||!(season()==='newyear'||(e.owner&&now.getMonth()===11))){if(b)b.remove();return;}
  var on=party(now),y=on?now.getFullYear():now.getFullYear()+1,h=html(on,y,e);
  if(!b){
    b=D.createElement('div');b.id='nyBan';b.className='ny-ban';b.setAttribute('role','button');b.tabIndex=0;
    b.onclick=tap;b.onkeydown=function(ev){if(ev.target===b&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();tap();}};
  }
  if(b.parentNode!==c)c.insertBefore(b,c.firstChild);
  if(b.__h!==h){b.__h=h;b.innerHTML=h;}
  var cd=$('nyCd');if(cd){var t=left(newYear(now)-now);if(cd.textContent!==t)cd.textContent=t;}
}

/* ---------- keep it right, also when midnight passes or the time zone changes while it is open ---------- */
var LAST=null,YEAR=new Date().getFullYear(),icons=null;
function favicon(ny){
  if(!SITE)return;
  if(!icons)icons=[].map.call(D.querySelectorAll('link[rel="icon"][href*="matix-icon"]'),function(l){return [l,l.getAttribute('href')];});
  icons.forEach(function(x){x[0].setAttribute('href',ny?'/assets/matix-icon-ny.svg':x[1]);});
}
function tick(){
  var s=season(),y=new Date().getFullYear();
  if(s!==LAST){
    LAST=s;
    D.body.classList.toggle('mx-xmas',s==='christmas');
    D.body.classList.toggle('mx-ny',s==='newyear');
    fall(s);favicon(s==='newyear');
  }
  banner();
  if(y>YEAR&&s==='newyear'&&!D.hidden)burst();   /* the year just changed on this device */
  YEAR=y;
}
function boot(){
  tick();
  setInterval(tick,1000);
  var tm=null;
  try{new MutationObserver(function(){if(LAST!=='newyear'||tm)return;tm=setTimeout(function(){tm=null;banner();},150);}).observe($('content')||D.body,{childList:true});}catch(e){}
  W.addEventListener('hashchange',function(){setTimeout(banner,50);});
}
try{if(typeof W.trAdd==='function')W.trAdd({'Countdown to':'Compte à rebours vers','Happy New Year':'Bonne année','Tap for confetti':'Touche pour des confettis','New Year live event':'Événement en direct du Nouvel An','Add it':'L’ajouter','Owner: add it once, it starts by itself on January 1.':'Propriétaire : ajoute-le une fois, il commence tout seul le 1er janvier.','Owner: it is added and starts by itself on January 1.':'Propriétaire : il est ajouté et commence tout seul le 1er janvier.','Owner: add the New Year live event. It starts by itself.':'Propriétaire : ajoute l’événement en direct du Nouvel An. Il commence tout seul.','live at midnight, all day on January 1.':'en direct à minuit, toute la journée du 1er janvier.','open all day today.':'ouvert toute la journée.'},'fr');}catch(e){}

if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
