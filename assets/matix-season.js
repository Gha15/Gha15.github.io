/* =====================================================================
   🎄🎆 Matix seasons (1.2.9, MAT-63 / MAT-64 / MAT-65): the look follows the date on the
   member's own device (their time zone), so no update is needed to switch.
     December 1 to 30     Christmas: snow and a red-green line on the bars
     December 31 to Jan 6 New Year: gold and violet, confetti, the New Year logo, and on Home a
                          countdown to their local midnight, then "Happy New Year"
     the rest of the year the normal look
   The Christmas math event itself (countdown, questions, rewards) stays in matix-xmas.js.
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
  if((m===11&&day===31)||(m===0&&day<=6))return 'newyear';
  if(m===11)return 'christmas';
  return '';
}
var FORCE=null;
if(SITE){var q=/[?&]season=(newyear|christmas|normal)\b/.exec(location.search);if(q)FORCE=q[1]==='normal'?'':q[1];}
function season(){return FORCE!==null?FORCE:seasonAt(new Date());}
/* the next January 1 at 00:00 on this device; in the first days of January the party is on already */
function party(d){return d.getMonth()===0&&d.getDate()<=6;}
function newYear(d){return new Date(d.getFullYear()+1,0,1,0,0,0,0);}
W.mxSeason={at:seasonAt,now:season};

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
 +'.ny-conf{position:fixed;top:-20px;width:9px;height:15px;border-radius:2px;z-index:100009;pointer-events:none;animation:nyFall linear forwards}@keyframes nyFall{to{transform:translateY(112vh) rotate(720deg);opacity:.9}}'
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
function banner(){
  var b=$('nyBan'),c=$('content');
  if(season()!=='newyear'||!c||!onHome()){if(b)b.remove();return;}
  var now=new Date(),on=party(now),y=on?now.getFullYear():now.getFullYear()+1,k=(on?'p':'c')+y+T('Happy New Year');
  if(!b){
    b=D.createElement('div');b.id='nyBan';b.className='ny-ban';b.setAttribute('role','button');b.tabIndex=0;
    b.onclick=burst;b.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();burst();}};
  }
  if(b.parentNode!==c)c.insertBefore(b,c.firstChild);
  if(b.dataset.k!==k){
    b.dataset.k=k;
    b.innerHTML=on?'<b>🎉 '+E(T('Happy New Year'))+' '+y+'!</b><span>'+E(T('Tap for confetti'))+'</span>'
      :'<b>🎆 '+E(T('Countdown to'))+' '+y+'</b><span class="ny-cd" id="nyCd" role="timer" aria-live="off"></span>';
  }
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
try{if(typeof W.trAdd==='function')W.trAdd({'Countdown to':'Compte à rebours vers','Happy New Year':'Bonne année','Tap for confetti':'Touche pour des confettis'},'fr');}catch(e){}

if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
