/* =====================================================================
   🎆 New Year live event (1.2.9, MAT-66 to MAT-74). Rides on matix-xmas.js (mxEventKit), matix-season.js, matix-nygame.js.
   - The owner adds it once. It opens by itself at local midnight on January 1 and stays open all that day.
   - Everything happens in the 3D lobby, a square you walk around in (MAT-72, mode 'plaza' of matix-nygame.js): the games,
     the countdown, rewards, leaderboard, your avatar, how it works, and for owners the owner tools and the test zone.
     There is no other page. Only a device that cannot show 3D gets a plain menu with the same questions as a quiz: flat().
     Up to 8 people share one square: they see each other walk and can chat (ready phrases, or typed text that passes the
     filter in matix-nygame.js; it is gone after a few seconds). Only while the lobby is on screen and somebody touched it in the last 5 minutes.
   - Avatar first, then the lobby (MAT-67): everybody who is in the event now, how many of 100 are in each game, and
     the lobby game Sparkle Party, which never fills up.
   - Questions (MAT-69) are all about the New Year party and its games, and get harder or easier with every answer.
     The kinds of sums a player gets wrong come back more often, a bit easier.
   - Played together (MAT-74): Sparkle Party (one dance floor for everybody in the room) and three games where up to 8
     players start at the same moment. Alone after the wait? Then three robots join.
   - Owner (MAT-73): sees who is here, watches a player's game live, sends gifts, and has all the event's rewards
     (badges, theme, golden trail) before it starts.
   - The best score of each game counts for the leaderboard. Rewards (MAT-68), kept forever: 20 points for joining,
     4 for every right answer in the first try of each game, goals for games played and high scores, and a badge that
     goes from bronze to diamond.
   - Reasons to stay: a result screen with the closest goal and a game to try next, streaks, a golden game that changes
     every 10 minutes (+10 the first time for each game), a firework show every quarter of an hour, and 2, 0, 2, 7 hidden in
     the square (+20 once). All from the clock and this device, so none of it uses the database. Leaving is always one tap.
   - Owner is on (MAT-70): while an owner has the site or app open during the event, members get a notification, a
     golden trail in the games, and a bonus with a special badge for finishing a game.
   - Test zone (MAT-71), owner only: the whole event with a pretend database, seen as a member or as the owner.
   Database (small on purpose, the club has a monthly download limit):
     /events/newyear                  {id, year, title, seed, off, by, at}        read every 5 minutes
     /events/nyowner                  {at, by}   written every 2 minutes by an owner, read every 30 seconds during the event
     /eventPlays/<id>/<user>          {score, right, total, at, plays, modes: {run: {s, r, t}, …}, lobby: {b, n}}
     /eventPlays/<id>-lobby/<user>    {g: game, at}   who is where. Read every 20 to 60 seconds (slower with more
                                      players), only while the lobby is on screen. Older than 2.5 minutes = gone.
     /eventPlays/<id>-r-<room>/<user> {p: 'numbers|with|bars', at}   one room of at most 8 players. Sent only when something
                                      changed (dance and lobby: every 0.8 seconds while walking, at once when you turn or stop;
                                      other games: after an answer), and never two at the same time. Rooms sq1, sq2… = the lobby. Only the
                                      players of that room, and an owner who watches, receive it, and only while they play.
     /eventPlays/<id>-live/<user>     the last answered question of a game played alone, for a watching owner. Written
                                      only while an owner is on.
     /eventRewards/<user>/<id>-gift-… {points, gift, by, at}   from an owner; nyowner.g says who got one, so members do
                                      not have to look for gifts all the time
     /eventRewards/<user>/<id>        {ny: year, nyTheme, tier, points, paid, score, at}
     /eventRewards/<user>/<id>-<what> {points, paid, at}   one record per reward, so nothing is ever paid twice
   ===================================================================== */
(function(){
'use strict';
var W=window,D=document,K=W.mxEventKit,SE=W.mxSeason;
if(!K||!SE||W.mxNyEvent)return;
var T=K.T,E=K.E,PATH='/events/newyear',OWN='/events/nyowner',EV=null,EV_AT=0,LOADED=false,PLAYING=false,READY=false,MINE=null,GAME=null,LOOK='';
var SOLO=['run','rocket','climb','catch'],MULTI=['race','ball','snow'],IDS=MULTI.concat(SOLO),PER=8,CAP=100,ROOM=8;
var THEME={b:'#5B21B6',b2:'#1E1B4B',a:'#FACC15',name:'New Year'};
function $(id){return D.getElementById(id);}
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}}

/* ---------- the database, or the pretend one of the test zone ---------- */
var SIM=null;   /* {role, time:'soon'|'live'|'ended', owner, full, db, was} */
function own(){return SIM?SIM.role==='owner':K.isOwner();}
function me(){return K.me();}
function copy(v){return v==null?null:JSON.parse(JSON.stringify(v));}
function strict(p){return SIM?Promise.resolve(copy(SIM.db[p])):K.getStrict(p);}
function put(p,v){if(SIM){if(v===null)delete SIM.db[p];else SIM.db[p]=copy(v);return Promise.resolve(v);}return K.put(p,v);}
function playsPath(u){return '/eventPlays/'+K.enc(EV.id)+(u?'/'+K.enc(u):'');}
function lobbyPath(u){return '/eventPlays/'+K.enc(EV.id)+'-lobby'+(u?'/'+K.enc(u):'');}
function rewPath(k){return '/eventRewards/'+K.enc(me())+(k?'/'+K.enc(k):'');}
function rewards(){
  if(!SIM)return K.rewards();
  var o={},b=rewPath()+'/';Object.keys(SIM.db).forEach(function(p){if(p.indexOf(b)===0)o[decodeURIComponent(p.slice(b.length))]=SIM.db[p];});return o;
}

/* ---------- when it is on, by the date on this device ---------- */
function yearNow(){var d=new Date();return d.getMonth()===0?d.getFullYear():d.getFullYear()+1;}
function stateOf(ev){
  if(!ev||!ev.id||ev.off||Number(ev.year)!==yearNow())return 'none';
  var now=Date.now(),y=Number(ev.year);
  if(now<new Date(y,0,1).getTime())return 'soon';
  return now<new Date(y,0,2).getTime()?'live':'ended';
}
function state(){return SIM?(EV&&!EV.off?SIM.time:'none'):stateOf(EV);}
function title(ev){ev=ev||EV;return (ev&&ev.title)||T('New Year Math Event');}
/* owner: only once the database has answered, so "Add it" never shows by mistake */
W.mxNyEvent=function(){var ev=SIM?SIM.was:EV;return {state:stateOf(ev),title:title(ev),owner:LOADED&&K.isOwner()};};
function load(force){
  if(SIM||(!force&&Date.now()-EV_AT<300000))return Promise.resolve(EV);
  return K.getStrict(PATH).then(function(v){v=(v&&v.id)?v:null;EV_AT=Date.now();LOADED=true;if(SIM)SIM.was=v;else EV=v;return EV;},function(){return EV;});
}

/* =====================================================================
   questions about the New Year party, at a level that follows the player's answers (MAT-69)
   ===================================================================== */
var ICON=['🎆','🎇','🎉','🎊','🎁','🥳','⭐','🕛'];
var SKILL={add:'Addition',sub:'Subtraction',mul:'Multiplication',div:'Division',pct:'Percentages',pow:'Powers',ord:'Order of operations',miss:'Missing numbers',clock:'Time to midnight',year:'Year numbers'};
var AD=null;   /* {lv, w: {skill: how often it went wrong lately}} */
function adKey(){return 'mx_ny_level_'+(me()||'');}
function adapt(){
  if(AD)return AD;
  var a=null;if(!SIM)try{a=JSON.parse(ls(adKey())||'null');}catch(e){}
  AD={lv:a&&a.lv>=1&&a.lv<6?a.lv:2,w:a&&a.w||{},last:[]};return AD;
}
function rnd(a,b){return a+Math.floor(Math.random()*(b-a+1));}
function pick(a){return a[Math.floor(Math.random()*a.length)];}
/* one sum of a kind at a level from 1 to 5: [text, answer, numbers for a story] */
function sum(k,l){
  var i=l-1,a,b,c,p,t;
  if(k==='add'){t=[9,30,75,160,400][i];a=rnd(Math.ceil(t/3),t);b=rnd(2+Math.floor(t/5),t);return [a+' + '+b,a+b,a,b];}
  if(k==='sub'){t=[9,25,60,120,350][i];b=rnd(2+Math.floor(t/5),t);c=rnd(1+Math.floor(t/6),t);return [(b+c)+' − '+b,c,b+c,b];}
  if(k==='mul'){a=rnd([2,3,4,6,12][i],[5,9,12,12,19][i]);b=rnd([2,2,3,7,4][i],[5,9,9,12,9][i]);return [a+' × '+b,a*b,a,b];}
  if(k==='div'){a=rnd([2,2,3,6,7][i],[5,9,9,12,12][i]);b=rnd([2,2,4,6,11][i],[5,9,12,12,19][i]);return [(a*b)+' ÷ '+a,b,a,a*b];}
  if(k==='pct'){p=pick([[50],[50,10],[10,20,25,50],[5,15,20,75],[15,35,45,65]][i]);t=20*rnd(1,[4,6,10,10,12][i]);return [p+'% of '+t,p*t/100,p,t];}
  if(k==='pow'){if(l>3&&Math.random()<.4){a=rnd(2,l===4?5:8);return [a+'³',a*a*a];}a=rnd([2,2,5,9,12][i],[5,9,12,16,21][i]);return [a+'²',a*a];}
  if(k==='ord'){a=rnd(2,9);b=rnd(2,[4,6,9,9,12][i]);c=rnd(2,[4,6,9,9,9][i]);if(l===1)return [a+' + '+b+' + '+c,a+b+c];if(l<4)return [a+' + '+b+' × '+c,a+b*c];if(l===4)return ['('+a+' + '+b+') × '+c,(a+b)*c];
    t=rnd(2,5);p=rnd(2,4);return [(b+8)+' × '+c+' − '+t+' × '+p,(b+8)*c-t*p];}
  /* the countdown to midnight, and sums with the new year */
  if(k==='clock'){
    if(l===4){a=rnd(2,9);b=5*rnd(1,11);return [a+' min '+b+' s = ? s',a*60+b];}
    a=l<3?11:l===3?10:pick([8,9]);b=l===1?5*rnd(2,11):l<4?rnd(2,58):5*rnd(1,11);return [a+':'+(b<10?'0':'')+b+' → 12:00 = ? min',(12-a)*60-b];}
  if(k==='year'){
    var Y=yearNow();if(l===1){a=rnd(2,20);return [Y+' + '+a,Y+a];}if(l===2){a=rnd(3,30);return [Y+' − '+a,Y-a];}
    if(l===3){a=rnd(1970,Y-31);return [Y+' − '+a,Y-a];}if(l===4){a=rnd(11,19);b=rnd(3,9);return [Y+' − '+a+' × '+b,Y-a*b];}
    a=Y+10*rnd(2,40);b=rnd(12,99);return [a+' − ? = '+(a-b),b];}
  a=rnd(2,[6,9,9,12,12][i]);b=rnd(3,[8,30,9,12,15][i]);
  if(l<3)return [a+' + ? = '+(a+b),b];
  if(l===3)return [a+' × ? = '+(a*b),b];
  c=rnd(3,20);return [a+' × ? + '+c+' = '+(a*b+c),b];
}
/* the same sum as a small scene of the New Year game: a = first number, b = second one */
var SCENE={add:['You collect {a} stars on the bridge, then {b} more. How many stars?','Combo! You have {a} points and win {b} more. What is your score?','{a} players are in the lobby and {b} more join. How many are there now?'],
  sub:['The party boss has {a} hearts. Your firework takes {b}. How many are left?','You have {a} coins and buy a golden hat for {b}. How many are left?','{a} balloons are up and {b} pop at midnight. How many are left?'],
  mul:['Level up! {a} rockets with {b} sparks each. How many sparks?','You open {a} gifts with {b} coins in each. How many coins?','{a} teams of {b} dancers are on the floor. How many dancers?'],
  div:['{b} stars are shared between {a} players. How many does each get?','{b} sparks light {a} lanterns, the same for each. How many per lantern?','{b} snowballs go to {a} teams. How many does each team get?'],
  pct:['The New Year ball needs {b} sparks and is {a}% full. How many sparks is that?','A golden trail costs {b} coins. At midnight it is {a}% off. How many coins do you save?']};
function story(k,q){return SCENE[k]?T(pick(SCENE[k])).replace('{a}',q[2]).replace('{b}',q[3]):null;}
function options(a,k){
  var o=[a],near=[a+1,a-1,a+2,a-2,a+10,a-10];if(k==='clock')near=[a+5,a-5,a+10,a-10,a+1,a-1,a+60,a-60];if(k==='mul'||k==='pow')near.push(a+rnd(3,9),a-rnd(3,9));
  for(var n=0;o.length<4&&n<60;n++){var d=n<30?pick(near):a+rnd(1,12);if(d>=0&&o.indexOf(d)<0)o.push(d);}
  for(var i=o.length-1;i>0;i--){var j=rnd(0,i),t=o[i];o[i]=o[j];o[j]=t;}
  return o;
}
function nextQuestion(mode){
  var a=adapt(),ks=Object.keys(SKILL).filter(function(k){return a.last.indexOf(k)<0;}),tot=0;
  ks.forEach(function(k){tot+=1+2*(a.w[k]||0);});
  var x=Math.random()*tot,k=ks[0];for(var i=0;i<ks.length;i++){x-=1+2*(a.w[ks[i]]||0);if(x<=0){k=ks[i];break;}}
  a.last=[k].concat(a.last).slice(0,2);
  var l=Math.max(1,Math.min(5,Math.floor(a.lv)-((a.w[k]||0)>=1?1:0))),q=sum(k,l),slow=mode==='rocket'||mode==='climb',s=slow?story(k,q):null;
  return {q:pick(ICON)+' '+(s||(q[0].indexOf('?')<0?q[0]+' = ?':q[0])),a:q[1],opts:options(q[1],k),lv:l,k:k};
}
/* speed: 1 = at once, 0 = at the last moment */
function said(q,ok,speed){
  var a=adapt(),w=a.w[q.k]||0;
  a.lv=Math.max(1,Math.min(5.9,a.lv+(ok?(speed>.5?.5:.3):-.7)));
  a.w[q.k]=Math.max(0,Math.min(3,ok?w-.5:w+1));
  if(!SIM)ls(adKey(),JSON.stringify({lv:Math.round(a.lv*100)/100,w:a.w}));
}
function weak(){var a=adapt(),b=null;Object.keys(a.w).forEach(function(k){if(a.w[k]>=1&&SKILL[k]&&(!b||a.w[k]>a.w[b]))b=k;});return b;}

/* =====================================================================
   rewards (MAT-68): every one is its own record, so nothing is given twice
   ===================================================================== */
var GOALS=[['p3','🎮','Play 3 games','plays',3,5],['p8','🎮','Play 8 games','plays',8,10],['p15','🎮','Play 15 games','plays',15,20],['p30','🎮','Play 30 games','plays',30,30],
  ['m3','🤝','Play 3 games together','multi',3,15],['w1','🏆','Win a game played together','wins',1,20],['all','🎯','Play 4 different games','kinds',4,15],['s150','⭐','High score 150','score',150,10],['s300','⭐','High score 300','score',300,15],['s450','⭐','High score 450','score',450,25],['s600','⭐','High score 600','score',600,40],
  ['l40','🪩','40 in Sparkle Party','lobby',40,10],['l80','🪩','80 in Sparkle Party','lobby',80,20]];
var TIERS=[['🎆','New Year'],['🥉','Bronze'],['🥈','Silver'],['🥇','Gold'],['💎','Diamond']];
function value(r,k){r=r||{};return k==='kinds'?Object.keys(r.modes||{}).length:k==='lobby'?Number(r.lobby&&r.lobby.b)||0:k==='multi'||k==='wins'?Number(r.multi&&r.multi[k==='multi'?'n':'w'])||0:Number(r[k])||0;}
function done(r){return GOALS.filter(function(g){return value(r,g[3])>=g[4];});}
function tier(r){var n=done(r).length;return n>=10?4:n>=7?3:n>=4?2:n>=2?1:0;}
var PAID={},CHAIN=Promise.resolve();
function pay(path,rec){if(PAID[path]||rec.paid)return;PAID[path]=1;if(SIM){rec.paid=true;SIM.db[path]=copy(rec);}else K.payPoints(path,rec);}
/* one read of the member's own rewards, then only what is missing is written */
function grant(rec,bonus){
  var job=CHAIN.then(function(){
    if(!me()||!EV)return null;
    var id=EV.id,sim=SIM;
    return (SIM?Promise.resolve(rewards()):K.getStrict(rewPath())).then(function(have){
      if(SIM!==sim||!EV||EV.id!==id)return null;
      have=have||{};var fresh=[],jobs=[];gifts(have);
      function give(key,o){
        var p=rewPath(key),old=have[key];
        if(old){pay(p,old);return;}
        o.paid=false;o.at=Date.now();
        jobs.push(put(p,o).then(function(ok){if(!ok)throw new Error('save');fresh.push(key.slice(id.length+1)||'join');if(!SIM)K.addReward(me(),key,o);pay(p,o);}));
      }
      var main=have[id],t=main&&main.nyAll?4:tier(rec);
      if(!main)give(id,{ny:Number(EV.year),nyTheme:true,tier:t,points:20,score:rec.score});
      else{
        pay(rewPath(id),main);
        if(main.score!==rec.score||(main.tier||0)!==t){main.score=rec.score;main.tier=t;if(!SIM)K.addReward(me(),id,main);jobs.push(put(rewPath(id)+'/score',rec.score),put(rewPath(id)+'/tier',t));if(SIM)SIM.db[rewPath(id)]=copy(main);}
      }
      IDS.forEach(function(k){var m=(rec.modes||{})[k];if(m&&Number(m.r)>0)give(id+'-'+k,{points:Math.min(PER,Number(m.r))*4});});
      Object.keys(rec.gold||{}).forEach(function(k){give(id+'-gold-'+k,{points:10});});
      done(rec).forEach(function(g){give(id+'-'+g[0],{points:g[5]});});
      if(bonus)give(id+'-owner',{points:50,ny:Number(EV.year),nyOwner:true});
      return Promise.all(jobs).then(function(){return fresh;});
    });
  });
  CHAIN=job['catch'](function(){});
  return job['catch'](function(){return null;});
}
/* ---------- reasons to stay ---------- */
var ALLG=['race','party','rocket','snow','run','ball','climb','catch'],HOTLEN=600000;
function clockNow(){return Date.now()+SKEW;}
/* the golden game: another one every 10 minutes, the same for everybody */
function hot(){var n=Math.floor(clockNow()/HOTLEN);return {g:ALLG[(n*3)%8],left:HOTLEN-clockNow()%HOTLEN};}
function hotWon(g){return !!(EV&&rewards()[EV.id+'-gold-'+g]);}
/* the goal that is closest to done */
function nextGoal(){
  var b=null,br=-1;GOALS.forEach(function(g){var v=value(MINE,g[3]),q=v/g[4];if(q<1&&q>br){br=q;b=g;}});
  return b&&{e:b[1],t:T(b[2]),v:value(MINE,b[3]),n:b[4],p:b[5],k:b[3]};
}
/* a game that brings that goal closer, not the one just played */
function suggest(not){
  var h=hot().g,g=nextGoal(),m=MINE&&MINE.modes||{},ok=function(x){return x!==not&&(x==='party'||count(x)<CAP);};
  if(!hotWon(h)&&ok(h))return h;
  var L=g&&g.k==='lobby'?['party']:g&&(g.k==='multi'||g.k==='wins')?MULTI:ALLG;L=L.filter(ok);if(!L.length)L=ALLG.filter(ok);
  return L.slice().sort(function(a,b){var s=function(x){return x==='party'?Number(MINE&&MINE.lobby&&MINE.lobby.b)||0:Number(m[x]&&m[x].s)||0;};return s(a)-s(b);})[0]||'party';
}
/* 2, 0, 2, 7 in the square */
function huntKey(){return 'mx_ny_hunt_'+(me()||'')+'_'+(EV?EV.id:'');}
function hunt(){
  if(!me()||!EV||state()!=='live'||rewards()[EV.id+'-hunt'])return null;
  var a=String(SIM?SIM.hunt||'':ls(huntKey())||'');return [0,1,2,3].map(function(i){return a.indexOf(i)>-1;});
}
function found(i){
  var h=hunt();if(!h)return;h[i]=true;var a=h.map(function(x,k){return x?k:'';}).join('');if(SIM)SIM.hunt=a;else ls(huntKey(),a);
  var all=a.length===4;if(HUB)HUB.note('🔎 '+h.map(function(x,k){return x?'2027'[k]:'_';}).join(' ')+(all?' · '+T('You found them all!')+' +20':' · '+T('Find the hidden numbers')),6000);
  if(!all)return;
  var k=EV.id+'-hunt',p=rewPath(k),o={points:20,paid:false,at:Date.now()},sim=SIM;
  put(p,o).then(function(ok){if(!ok)throw new Error('save');if(SIM!==sim)return;if(!SIM)K.addReward(me(),k,o);pay(p,o);SE.burst();repaint();})['catch'](function(){if(SIM!==sim)return;ls(huntKey(),'012');K.toast(T('Could not save. Check your connection.'));});
}
function won(){var r=rewards(),n=0;Object.keys(r).forEach(function(k){if(EV&&k.indexOf(EV.id)===0&&r[k])n+=Number(r[k].points)||0;});return n;}

/* =====================================================================
   the lobby (MAT-67): who is here, and how many are in each game
   ===================================================================== */
var ROOMS=null,LOB={},LOB_AT=0,LOB_T=0,BEAT=0,SKEW=0,WHERE='',LOOKS={},ASKED={},IDLE=Date.now();
var FAKE=['luna','omar','maya','zain','nour','leo','sara','adam','yasmine','karim','lea','rami','tala','jad'];
function beat(g){
  if(g)WHERE=g;
  if(!WHERE||!me()||!EV||state()!=='live')return;
  BEAT=Date.now();var t0=BEAT;
  if(SIM){SIM.db[lobbyPath(me())]={g:WHERE,at:t0};return;}
  var rec={g:WHERE,at:{'.sv':'timestamp'}};if(ROOMS){rec.r=ROOMS.r;if(ROOMS.s)rec.s=ROOMS.s;}else if(SQ&&WHERE==='lobby')rec.r=SQ.room;
  /* the database sets the time; what comes back tells how far off this device's clock is */
  K.put(lobbyPath(me()),rec).then(function(v){if(v&&v.at>1e12)SKEW=v.at-(t0+Date.now())/2;});
}
function leave(){var w=WHERE;WHERE='';if(!w||!EV||!me())return;put(lobbyPath(me()),null);}
function here(){
  var o={},now=Date.now()+SKEW;Object.keys(LOB).forEach(function(u){var v=LOB[u];if(v&&now-Number(v.at)<150000)o[u]=v.g||'lobby';});
  if(me()&&WHERE)o[me()]=WHERE;return o;
}
function count(g){var h=here();return Object.keys(h).filter(function(u){return h[u]===g;}).length+(SIM&&SIM.full&&IDS.indexOf(g)>-1?CAP:0);}
function lobbyLoad(){
  LOB_AT=Date.now();
  if(SIM){var o={},g=['lobby','party','run','race','lobby','snow','ball','rocket','climb'];FAKE.forEach(function(u,i){o[u]={g:g[(i+Math.floor(Date.now()/60000)*(i%3))%9],at:Date.now(),r:'test'};LOOKS[u]=LOOKS[u]||{skin:i%5,hairColor:i%4,shirt:(i*3+1)%7,pants:i%5,hair:i%5,hat:i%4===0?1+i%6:0};});LOB=o;drawLobby();return;}
  var ev=EV.id;K.getStrict(lobbyPath()).then(function(v){if(SIM||!EV||EV.id!==ev)return;LOB=v||{};drawLobby();},function(){});
}
/* slower with more players, and slower when nobody touches the screen */
function lobbyEvery(){var n=Object.keys(LOB).length,s=Math.max(20,Math.min(60,n*.8));return (Date.now()-IDLE>300000?60:s)*1000;}
/* an avatar is read once per person per visit, at most 18 people */
function looks(u,then){
  if(u===me())return look();
  if(LOOKS[u])return LOOKS[u];
  if(!ASKED[u]&&!SIM){ASKED[u]=1;K.get('/profiles/'+K.enc(u)+'/avatar3d').then(function(v){LOOKS[u]=v&&typeof v==='object'?v:{};then();});}
  return null;
}
/* ---------- the 3D square ---------- */
var HUB=null,BOSS=false,FLAT=false;   /* FLAT: this device cannot show 3D */
function hubPeople(){
  var h=here(),lv={};if(SQ){SQ.list().forEach(function(p){lv[p.u]=1;h[p.u]='lobby';});if(!SIM&&Date.now()-SQ.born>4000)Object.keys(h).forEach(function(u){if(u!==me()&&!lv[u]&&h[u]==='lobby'&&LOB[u]&&LOB[u].r===SQ.room)delete h[u];});}   /* just left: do not make up a place */
  var us=Object.keys(h).filter(function(u){return u!==me();}).sort(function(a,c){return (lv[a]?0:1)-(lv[c]?0:1)||(h[a]==='lobby'?0:1)-(h[c]==='lobby'?0:1)||(a<c?-1:1);}),list=[],n={party:count('party')};
  us.slice(0,18).forEach(function(u){var c=looks(u,soonLobby);if(c)list.push({u:u,g:h[u],cfg:c});});
  IDS.forEach(function(g){n[g]=Math.min(CAP,count(g));});
  return {list:list,counts:n,total:us.length+1};
}
/* what the signs and stands in the square show */
function hubInfo(){
  var st=state(),r=EV&&rewards()[EV.id],o={lock:'',line:'',why:'',medal:TIERS[r?Number(r.tier)||0:0][0],goals:done(MINE).length+' / '+GOALS.length,top:tops().slice(0,5).map(function(x){return {u:x.u,s:x.s,me:x.u===me()};})};
  if(st==='none'){o.lock='🔒';o.line=T('No New Year event is planned yet.');}
  else if(st==='soon'){o.lock='🔒';o.line='⏳ '+SE.left(new Date(Number(EV.year),0,1).getTime()-Date.now());o.why=T('Not open yet');}
  else if(st==='ended'){o.lock='🏁';o.line='🏁 '+T('The event is over.');o.why=T('The event is over.');}
  else if(!me()){o.lock='🔒';o.line=o.why=T('Sign in to take part and win the rewards.');}
  else{
    var h=hot(),s=Math.ceil(h.left/1000),m=W.mxNyGame.MODES[h.g==='party'?'lobby':h.g];o.hot=h.g;o.tip=suggest('');o.goal=nextGoal();o.show=clockNow()%900000<25000;
    o.line='⭐ '+T('Golden game')+': '+T(m.n)+' '+(hotWon(h.g)?'✓':'+10')+' · '+Math.floor(s/60)+':'+(s%60<10?'0':'')+s%60;
  }
  return o;
}
/* people you blocked in the app: you do not see what they write here either */
var HID={},HID_U='';
function blocks(){var u=me();if(SIM||!u||HID_U===u)return;HID_U=u;HID={};K.get('/site_prefs/'+K.enc(u)+'/blocked').then(function(v){if(me()===u&&v&&typeof v==='object')HID=v;},function(){});}
/* the people who share this square with you (one room of at most 8, like a game) */
var SQ=null;
function pickSq(not){
  var n=Date.now()+SKEW,c={},k=1;Object.keys(LOB).forEach(function(u){var v=LOB[u];if(v&&u!==me()&&v.g==='lobby'&&v.r&&n-Number(v.at)<150000)c[v.r]=(c[v.r]||0)+1;});
  while((c['sq'+k]||0)>=ROOM||'sq'+k===not)k++;return 'sq'+k;
}
function square(){
  var on=!!(HUB&&READY&&me()&&EV&&!PLAYING&&!D.hidden&&state()==='live'&&Date.now()-IDLE<300000);
  if(!on){if(SQ){var s=SQ;SQ=null;s.close();if(HUB)HUB.sync();}return;}
  if(!SQ){SQ=net('square',SIM?'test':pickSq(),0);if(!SIM)beat('lobby');return;}
  if(!SIM&&SQ.rank()>=ROOM){SQ.move(pickSq(SQ.room),0);beat('lobby');}
}
function openHub(note){
  if(HUB||PLAYING||FLAT||!W.mxNyGame||!W.THREE||!$('nyOv'))return;
  var st=state();LOOK=JSON.stringify(look());BOSS=own();
  HUB=W.mxNyGame.play('plaza',{cfg:look(),year:yearNow(),cap:CAP,boss:BOSS,tools:BOSS&&st==='live',chip:SIM?'🧪 '+T('Test zone'):'',first:st==='live'&&!!me()&&!READY,hunt:hunt(),found:found,max:(navigator.hardwareConcurrency||4)<5?6:10,T:T,gold:golden(),people:hubPeople,square:function(){return SQ;},info:hubInfo,
    note:note||(st==='none'&&own()?T('Tap the crown to add the event.'):st==='soon'?T('Look around while you wait. The games open at midnight.'):st==='ended'?T('Thank you for playing! Your rewards are yours to keep.'):''),
    active:function(){IDLE=Date.now();},busy:function(){return !!$('nyPanel')||D.body.classList.contains('ny-edit');},back:function(){if(!$('nyPanel'))return D.body.classList.contains('ny-edit');shutPanel();return true;},
    ready:function(){if(READY||!me()||state()!=='live')return;READY=true;IDLE=Date.now();beat('lobby');lobbyLoad();square();},edit:edit,open:function(id){if(PANS[id])PANS[id]();},
    enter:function(id){HUB=null;square();if(state()!=='live'||!me())return draw();go(id);},quit:function(){if(!HUB)return;HUB=null;square();close();}});
  if(!HUB)FLAT=true;
}
function shutHub(){if(HUB){var h=HUB;HUB=null;h.stop();}square();}
W.mxNyHub=function(){return HUB;};
/* =====================================================================
   rooms: what players in the same game see of each other (MAT-74)
   ===================================================================== */
function livePath(u){return '/eventPlays/'+K.enc(EV.id)+'-live/'+K.enc(u);}
function dbUrl(p){var u=(W.FB||'https://matix-1d538-default-rtdb.firebaseio.com')+p+'.json';return W.mxDbUrl?Promise.resolve(W.mxDbUrl(u)):Promise.resolve(u);}
/* write without an answer from the database, so it costs almost nothing */
function send(p,v){return dbUrl(p).then(function(u){return fetch(u+(u.indexOf('?')<0?'?':'&')+'print=silent',{method:'PUT',body:JSON.stringify(v),keepalive:true});}).then(function(r){return r.ok;},function(){return false;});}
/* leaving: on bad internet it can get lost and the others keep seeing you, so it is sent again until it works. Not when you are back in the same room */
function bye(p,n){send(p,null).then(function(ok){if(ok||n>7)return;setTimeout(function(){if(NETNOW&&NETNOW.path()===p)return;bye(p,(n||0)+1);},1500);});}
/* one open line to the database: only what changes comes in. When it does not work, it asks every 2.5 seconds instead */
function listen(p,cb){
  var es=null,poll=null,got=false,off=false;
  function ask(){K.getStrict(p).then(function(v){if(!off)cb('/',v);},function(){});}
  function slow(){if(off||poll)return;if(es){es.close();es=null;}ask();poll=setInterval(function(){if(!D.hidden)ask();},2500);}
  if(typeof W.EventSource!=='function'){slow();return function(){off=true;clearInterval(poll);};}
  dbUrl(p).then(function(u){
    if(off)return;
    try{es=new EventSource(u);}catch(e){return slow();}
    es.addEventListener('put',function(e){got=true;try{var d=JSON.parse(e.data);cb(d.path,d.data);}catch(x){}});
    es.addEventListener('cancel',slow);es.addEventListener('auth_revoked',slow);
    es.onerror=function(){if(!es||es.readyState===2)slow();};
    setTimeout(function(){if(!got)slow();},6000);
  },slow);
  return function(){off=true;if(es)es.close();clearInterval(poll);};
}
var NETNOW=null,BOTS=['🤖 Nova','🤖 Pixel','🤖 Comet'];
function botLook(i){return {skin:(i*2+1)%5,hairColor:i%4,shirt:(i*3+2)%7,pants:i%5,hair:(i+1)%5,hat:1+i%6};}
/* start: when the round begins, on this device's clock (0 = join at once). watch: look only, at this player */
function net(mode,rid,start,watch){
  var base='/eventPlays/'+K.enc(EV.id)+'-r-'+K.enc(rid),raw={},bots=[],last='',want='',at=0,tm=0,due=0,busy=false,again=false,seq=0,closed=false,sim=SIM,stop=null,t0=0;
  function now(){return Date.now()+SKEW;}
  function on(p,v){
    if(p==='/'){raw=v||{};return;}
    var k=p.slice(1).split('/');if(k.length===1){if(v===null)delete raw[k[0]];else raw[k[0]]=v;}
  }
  /* one message at a time: on slow internet the old ones would pile up and everybody would lag. The newest one goes next */
  function flush(){
    clearTimeout(tm);tm=0;if(closed||sim||watch)return;if(busy&&Date.now()-at<4000){again=true;return;}
    busy=true;again=false;last=want;at=Date.now();var my=++seq,p=base+'/'+K.enc(me());
    send(p,{p:want,at:{'.sv':'timestamp'}}).then(function(ok){
      if(closed){if(!NETNOW||NETNOW.path()!==p)bye(p);return;}if(my!==seq)return;busy=false;if(!ok)last='';
      if((again||!ok)&&want!==last){again=false;if(!tm){due=Date.now()+(ok?0:1500);tm=setTimeout(flush,ok?0:1500);}}
    });
  }
  function robot(u,i){return {u:u,cfg:sim?looks(u,soonLobby)||botLook(i):botLook(i),p:mode==='square'?[rnd(-50,50),rnd(-30,60),0,0,0,0]:mode==='party'?[rnd(-40,40),rnd(-40,40),0,-1,0,0,0]:[0,0,0,0,''],next:Date.now()+rnd(1500,5000),go:null};}
  function drive(){
    if(!bots.length||closed)return;var t=Date.now();
    bots.forEach(function(b){
      if(sim&&Math.random()<.012){var ci=mode==='square'?4:mode==='party'?9:5;b.p[ci]=rnd(1,W.mxNyGame.SAY.length);b.p[ci+1]=(b.p[ci+1]||0)+1;}   /* test zone: they chat */
      if(mode==='square'){if(t<b.next)return;b.p[0]=rnd(-60,60);b.p[1]=rnd(-40,60);b.next=t+rnd(2500,8000);return;}
      if(mode==='party'){
        var rd=Math.floor(now()/W.mxNyGame.ROUND),O=W.mxNyGame.orbs(rid,rd);if(b.p[3]!==rd){b.p[3]=rd;b.p[4]=0;}
        if(t<b.next)return;
        if(b.go!==null&&b.rd===rd){if(!(taken(rd)>>b.go&1)){b.p[4]|=1<<b.go;b.p[2]+=rnd(1,2);}b.go=null;}
        if(Math.random()<.3){b.p[5]=rnd(1,4);b.p[6]++;b.next=t+2600;return;}
        var L=O.map(function(_,k){return k;}).filter(function(k){return !(taken(rd)>>k&1);});if(!L.length)return;var k=pick(L);b.go=k;b.rd=rd;var d=Math.hypot(O[k].x*10-b.p[0],O[k].z*10-b.p[1])/10;b.p[0]=Math.round(O[k].x*10);b.p[1]=Math.round(O[k].z*10);b.next=t+400+d*160;return;
      }
      if(!t0||t<b.next||b.p[2])return;b.next=t+rnd(2600,6200);
      if(Math.random()<.2)return;
      b.p[0]++;b.p[1]+=rnd(5,8);
      if(mode==='race'&&b.p[0]>=12)b.p[2]=t-t0;
      if(mode==='snow'){var o=api.list().map(function(x){return x.u;}).filter(function(u){return u!==b.u;});o.push(watch||me());b.p[3]++;b.p[1]+=3;b.p[4]=pick(o);}
    });
  }
  function taken(rd){var m=0;bots.forEach(function(b){if(b.p[3]===rd)m|=b.p[4];});var a=want.split('|');if(+a[3]===rd)m|=+a[4];return m;}
  blocks();
  var api={me:watch||me(),room:rid,now:now,mode:mode,hide:function(u){return Object.prototype.hasOwnProperty.call(HID,u);},
    list:function(){
      var n=now(),o=[];Object.keys(raw).sort().forEach(function(u){var v=raw[u];if(u===api.me||!v||n-Number(v.at)>45000)return;o.push({u:u,cfg:looks(u,function(){}),p:String(v.p||'').split('|'),at:Number(v.at)||n});});
      bots.forEach(function(b){if(b.u!==api.me)o.push({u:b.u,cfg:b.cfg,p:b.p});});return o.slice(0,ROOM-1);
    },
    self:function(){var b=bots.filter(function(x){return x.u===api.me;})[0];if(b)return b.p;var v=raw[api.me];if(v)api.saw=Date.now();return v?String(v.p||'').split('|'):null;},
    gone:function(){return !raw[api.me]&&!bots.length&&Date.now()-(api.saw||api.born)>5000;},
    count:function(){return api.list().length+1;},
    /* my place in the room: from 8 on it is too full */
    rank:function(){var n=now();return Object.keys(raw).filter(function(u){return raw[u]&&n-Number(raw[u].at)<45000;}).sort().indexOf(me());},
    start:function(){return start;},
    move:function(r,s){if(stop)stop();var b0=base;rid=api.room=r;start=s;base='/eventPlays/'+K.enc(EV.id)+'-r-'+K.enc(r);if(!SIM&&b0!==base)bye(b0+'/'+K.enc(me()));raw={};last='';seq++;busy=false;stop=listen(base,on);flush();},
    /* nobody came: play with robots */
    fill:function(){t0=Date.now();if(!sim&&!watch&&mode!=='party'&&api.list().length===0)bots=BOTS.map(robot);bots.forEach(function(b){b.next=t0+rnd(2500,6000);});},
    send:function(a,quick){want=a.join('|');if(SIM||watch||closed||want===last)return;var n=Date.now(),w=at+(quick===2?350:quick?250:800)-n;if(w<=0)flush();else if(!tm||n+w<due-20){clearTimeout(tm);due=n+w;tm=setTimeout(flush,w);}},
    close:function(){if(closed)return;closed=true;clearTimeout(tm);clearInterval(iv);if(stop)stop();if(NETNOW===api)NETNOW=null;if(!sim&&!watch)bye(base+'/'+K.enc(me()));},path:function(){return sim||watch?'':base+'/'+K.enc(me());}};
  api.born=Date.now();
  if(sim){bots=FAKE.slice(0,5).map(robot);if(watch&&!bots.some(function(b){return b.u===watch;}))bots[0]=robot(watch,0);if(watch)t0=Date.now();}
  else{stop=listen(base,on);want=mode==='square'?'0|34|0|0|0|0':mode==='party'?'0|0|0|-1|0|0|0':'0|0|0|0|';flush();}
  var iv=setInterval(function(){drive();if(!sim&&!watch&&Date.now()-at>15000)flush();},300);
  NETNOW=api;return api;
}
/* a room with space: the dance is always open, the other games start together 15 seconds after the first player came */
function openRooms(l,mode){
  var n=Date.now()+SKEW,R={};
  Object.keys(l||{}).forEach(function(u){var v=l[u];if(!v||v.g!==mode||!v.r||u===me()||n-Number(v.at)>150000)return;if(mode!=='party'&&!(Number(v.s)>n+3500&&Number(v.s)<n+20000))return;var o=R[v.r]=R[v.r]||{r:v.r,s:Number(v.s)||0,n:0};o.n++;});
  return Object.keys(R).map(function(k){return R[k];}).filter(function(o){return o.n<ROOM;}).sort(function(a,b){return b.n-a.n||a.s-b.s||(a.r<b.r?-1:1);});
}
function findRoom(mode){
  if(SIM){beat(mode);return Promise.resolve(net(mode,'test',mode==='party'?0:Date.now()+6000));}
  return K.getStrict(lobbyPath()).then(null,function(){return LOB;}).then(function(l){
    if(!SIM&&l)LOB=l;
    var o=openRooms(l,mode)[0],n=Date.now()+SKEW,mine=!o&&mode!=='party';
    if(!o){
      if(mode==='party'){var k=1,used={};Object.keys(l||{}).forEach(function(u){var v=l[u];if(v&&v.g==='party'&&u!==me()&&n-Number(v.at)<150000)used[v.r]=(used[v.r]||0)+1;});while((used['p'+k]||0)>=ROOM)k++;o={r:'p'+k,s:0};}
      else o={r:mode+'-'+me()+'-'+(n%1e7).toString(36),s:Math.round(n+15000)};
    }
    ROOMS={r:o.r,s:o.s};beat(mode);
    var api=net(mode,o.r,o.s?o.s-SKEW:0);
    /* two players opened a room at the same moment: the later one moves over */
    if(mine)setTimeout(function(){
      if(SIM||NETNOW!==api||api.count()>1)return;
      K.getStrict(lobbyPath()).then(function(l2){
        var t=openRooms(l2,mode).filter(function(x){return x.r!==o.r&&(x.n>1||x.s<o.s||(x.s===o.s&&x.r<o.r));})[0];
        if(!t||NETNOW!==api||api.count()>1)return;ROOMS={r:t.r,s:t.s};beat(mode);api.move(t.r,t.s-SKEW);
      },function(){});
    },2500);
    return api;
  });
}

/* =====================================================================
   the owner watches and gives (MAT-73)
   ===================================================================== */
var WATCHING=null,SENT={},GIFTQ=[],GIFTED={};
var GIFTS={small:['🎁','+25 points',{points:25}],big:['💰','+100 points',{points:100}],trail:['✨','Golden trail',{points:0,nyTrail:true}],crown:['👑','Owner’s friend badge',{points:0,nyFriend:true}]};
function allRewards(id){var y=yearNow(),t=Date.now();var o={};o[id]={ny:y,nyTheme:true,nyAll:true,tier:4,points:0,paid:true,score:0,at:t};o[id+'-owner']={ny:y,nyOwner:true,points:0,paid:true,at:t};o[id+'-trail']={nyTrail:true,points:0,paid:true,at:t};return o;}
/* the owner has every badge, the theme and the golden trail before the event starts. Looked up once, written once */
var ALL_BUSY=false;
function ownerAll(){
  if(SIM||ALL_BUSY||!me()||!K.isOwner())return;
  var u=me(),id='newyear-'+yearNow(),key='mx_ny_all_'+u+'_'+id;if(ls(key)==='1')return;ALL_BUSY=true;
  var base='/eventRewards/'+K.enc(u);
  K.getStrict(base).then(function(have){
    have=have||{};var a=allRewards(id),jobs=[];
    Object.keys(a).forEach(function(k){
      var h=have[k];if(!h){jobs.push(K.put(base+'/'+K.enc(k),a[k]).then(function(ok){if(ok&&me()===u)K.addReward(u,k,a[k]);return ok;}));return;}
      if(k===id&&!h.nyAll){h.nyAll=true;h.tier=4;h.nyTheme=true;jobs.push(K.put(base+'/'+K.enc(k)+'/nyAll',true),K.put(base+'/'+K.enc(k)+'/tier',4));K.addReward(u,k,h);}
    });
    return Promise.all(jobs).then(function(r){if(r.every(Boolean))ls(key,'1');});
  }).then(function(){ALL_BUSY=false;},function(){ALL_BUSY=false;});
}
/* a member's side: gifts not opened yet are paid once and shown */
function gifts(have){
  if(!EV)return;
  Object.keys(have||{}).forEach(function(k){
    var v=have[k];if(k.indexOf(EV.id+'-gift-')!==0||!v||v.paid||GIFTED[k])return;GIFTED[k]=1;
    var p=rewPath(k);if(!SIM)K.addReward(me(),k,v);
    if(Number(v.points)>0)pay(p,v);else{v.paid=true;put(p+'/paid',true);}
    GIFTQ.push(v);
  });
}
function giftPop(v){
  var g=GIFTS[v.gift]||GIFTS.small,o=D.createElement('div');o.id='nyPop';o.className='ny-pop';o.setAttribute('role','alert');
  o.innerHTML='<span class="ny-pop-c" aria-hidden="true">'+g[0]+'</span><div><b>'+E(T('A gift from the owner!'))+'</b><p>'+E(T(g[1]))+(v.by?' · @'+E(v.by):'')+'</p></div><div class="ny-pop-b"><button type="button" class="xm-btn" id="nyPopX">'+E(T('Thank you!'))+'</button></div>';
  D.body.appendChild(o);try{SE.burst();}catch(e){}var t=setTimeout(function(){o.remove();},12000);$('nyPopX').onclick=function(){clearTimeout(t);o.remove();};repaint();
}
/* to: a list of names */
function gift(to,kind){
  var g=GIFTS[kind],id=EV.id+'-gift-'+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36);
  if(SIM){K.toast(g[0]+' '+T('Gift sent (only a test)'),'ok');return Promise.resolve();}
  return Promise.all(to.map(function(u){return K.put('/eventRewards/'+K.enc(u)+'/'+K.enc(id),Object.assign({gift:kind,by:me(),paid:false,at:Date.now()},g[2]));})).then(function(r){
    var n=0,at=Math.round(Date.now()+SKEW);r.forEach(function(ok,i){if(ok){n++;SENT[to[i]]=at;}});
    if(n)ownerWrite();K.toast(n===to.length?g[0]+' '+T('Gift sent')+' · '+n:T('Could not save. Check your connection.')+' '+n+' / '+to.length,n?'ok':undefined);
  });
}
var PAN='';   /* which panel is open, so it can be drawn again when something changed */
function shutPanel(){var o=$('nyPanel');if(o)o.remove();PAN='';}
function head(t){return '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h3>'+t+'</h3><button type="button" class="g" id="nyPc" aria-label="'+E(T('Close'))+'">✕</button></div>';}
function page(k,h){var old=PAN===k&&$('nyPanel'),y=old?old.firstChild.scrollTop:0,o=sheet(h);PAN=k;if(y)o.firstChild.scrollTop=y;if($('nyPc'))$('nyPc').onclick=shutPanel;return o;}
function repaint(){if(HUB)HUB.sync();if(PAN&&PANS[PAN]&&$('nyPanel')&&PAN!=='boss')PANS[PAN]();}
function sheet(h){shutPanel();var o=D.createElement('div');o.id='nyPanel';o.className='ny-pan';o.innerHTML='<div role="dialog" aria-modal="true">'+h+'</div>';D.body.appendChild(o);o.addEventListener('pointerdown',function(e){e.stopPropagation();IDLE=Date.now();if(e.target===o)shutPanel();});return o;}
function others(){var h=here();return Object.keys(h).filter(function(u){return u!==me();}).sort(function(a,b){return (h[a]==='lobby'?1:0)-(h[b]==='lobby'?1:0)||(a<b?-1:1);});}
/* everybody who is here: kind 'watch' (watch, and a small gift button) or 'gift' (a gift button for each) */
var PKIND='watch';
function panel(kind){
  if(!own()||!EV)return;
  kind=PKIND=kind||PKIND;var gv=kind==='gift';
  function show(){
    var h=here(),us=others(),M=W.mxNyGame?W.mxNyGame.MODES:{};
    var o=sheet('<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h3>'+(gv?'🎁 '+E(T('Send a gift')):'👀 '+E(T('Watch a player')))+' · '+us.length+'</h3><button type="button" class="g" id="nyPc" aria-label="'+E(T('Close'))+'">✕</button></div><p>'+E(T(gv?'Choose a player, or send one to everybody. Players see it within a minute.':'Watch a player’s game live, or send a gift. Players see it within a minute.'))+(!gv&&us.length&&!us.some(function(u){return h[u]!=='lobby';})?' <b>'+E(T('Nobody is in a game right now. You can watch as soon as somebody starts one.'))+'</b>':'')+'</p>'
      +(us.length?'<button type="button" id="nyPa">🎁 '+E(T('Gift everyone here'))+'</button><div style="height:10px"></div>':'<p>'+E(T('Nobody else is here yet.'))+'</p>')
      +us.map(function(u,i){var g=h[u],m=M[g==='party'?'lobby':g],c=i<18?looks(u,function(){}):null,p='';try{p=c&&W.mxAvatar3D?W.mxAvatar3D.snapshot(c,120):'';}catch(e){}
        return '<div class="ny-row">'+(p?'<img alt="" src="'+p+'">':'<i>🙂</i>')+'<div>@'+E(u)+'<small>'+(g!=='lobby'&&m?m.e+' '+E(T(m.n)):'💬 '+E(T('In the lobby')))+'</small></div>'+(gv?'':'<button type="button" class="g" data-w="'+E(u)+'"'+(g==='lobby'||!m?' disabled':'')+'>👀 '+E(T('Watch'))+'</button>')+'<button type="button" data-g="'+E(u)+'" aria-label="'+E(T('Gift'))+' @'+E(u)+'">🎁'+(gv?' '+E(T('Gift')):'')+'</button></div>';}).join(''));
    $('nyPc').onclick=shutPanel;if($('nyPa'))$('nyPa').onclick=function(){give(us,true);};
    o.querySelectorAll('[data-w]').forEach(function(b){b.onclick=function(){watch(b.dataset.w);};});
    o.querySelectorAll('[data-g]').forEach(function(b){b.onclick=function(){give([b.dataset.g]);};});
  }
  show();
  /* the list may be a minute old: read it again once */
  if(SIM)lobbyLoad();else if(Date.now()-LOB_AT>8000){LOB_AT=Date.now();K.getStrict(lobbyPath()).then(function(v){LOB=v||{};if($('nyPc'))show();},function(){});}
}
function give(to,all){
  var o=sheet('<h3>🎁 '+E(all?T('Gift everyone here')+' ('+to.length+')':T('Gift')+' @'+to[0])+'</h3><div class="ny-gifts">'+Object.keys(GIFTS).map(function(k){return '<button type="button" data-k="'+k+'"><span>'+GIFTS[k][0]+'</span>'+E(T(GIFTS[k][1]))+'</button>';}).join('')+'</div><button type="button" class="g" id="nyPc">← '+E(T('Back'))+'</button>');
  $('nyPc').onclick=function(){if(WATCHING)shutPanel();else panel();};
  o.querySelectorAll('[data-k]').forEach(function(b){b.onclick=function(){
    if(all&&!SIM&&!W.confirm(T('Send this gift to everyone here?')+' ('+to.length+')'))return;
    shutPanel();gift(to,b.dataset.k);};});
}
function stopWatch(){var w=WATCHING;if(!w)return;WATCHING=null;clearInterval(w.iv);if(w.stop)w.stop();if(w.net)w.net.close();if($('nyWatch'))$('nyWatch').remove();if(w.game){GAME=null;w.game.stop();}PLAYING=false;}
/* games played together: the owner is in the room but not on the floor. Alone: every answered question is shown again here */
function watch(u){
  var v=LOB[u]||{},mode=v.g,M=W.mxNyGame&&W.mxNyGame.MODES,m=M&&M[mode==='party'?'lobby':mode];
  if(!m||mode==='lobby'||(!v.r&&(mode==='party'||MULTI.indexOf(mode)>-1))){K.toast(T('This player is not in a game now.'));if($('nyPc'))panel();return;}
  if(PLAYING)return;
  if(!looks(u,function(){})&&!v.tried){v.tried=1;setTimeout(function(){watch(u);},900);return;}
  shutPanel();shutHub();PLAYING=true;if(!SIM)ownerWrite();
  var w=WATCHING={u:u},multi=mode==='party'||MULTI.indexOf(mode)>-1,q=[],seen=-1,opt={cfg:LOOKS[u]||{},year:yearNow(),count:PER,watch:true,T:T,level:1};
  function done(why){if(WATCHING!==w)return;w.game=null;GAME=null;stopWatch();if(!$('nyOv')||SIM&&!SIM.db)return;draw();if(why)K.toast(why);if(own())panel();}
  opt.quit=function(){done();};opt.done=function(){done('🏁 @'+u+' '+T('finished the game'));};
  if(multi){opt.net=w.net=net(mode,v.r,0,u);}
  else{
    opt.make=function(){while(q.length>1)q.shift();return q.shift()||null;}   /* a fast player: always the newest answer */;w.at=Date.now();
    var take=function(p,x){if(p!=='/')return;if(!x){if(w.any)w.end=true;return;}if(x.g!==mode||!x.o||x.i===seen)return;w.any=true;w.at=Date.now();seen=x.i;q.push({i:x.i,q:x.q,a:x.a,opts:x.o,k:x.k,t:x.t,s:x.s,lv:x.lv});};
    if(SIM){var si=0,ss=0;var fake=function(){if(si>=PER||WATCHING!==w)return;var z=nextQuestion(mode),o=mode==='rocket'||mode==='catch'?z.opts:z.opts.filter(function(n){return n!==z.a;}).slice(0,2).concat(z.a),ok=Math.random()<.75,k=ok?o.indexOf(z.a):(o.indexOf(z.a)+1)%o.length;if(ok)ss+=14;take('/',{g:mode,i:si++,q:z.q,a:z.a,o:o,k:k,t:2.5,s:ss,lv:z.lv});};fake();w.stop=function(){clearInterval(fi);};var fi=setInterval(fake,6000);}
    else w.stop=listen(livePath(u),take);
  }
  w.game=GAME=W.mxNyGame.play(mode==='party'?'lobby':mode,opt);
  if(!GAME){stopWatch();draw();return;}
  var b=D.createElement('div');b.id='nyWatch';b.className='ny-watch';b.innerHTML='<b>👀 @'+E(u)+' <small id="nyWs"></small></b><button type="button" id="nyWg" aria-label="'+E(T('Gift'))+'">🎁</button>';D.body.appendChild(b);
  $('nyWg').onclick=function(){give([u]);};
  w.iv=setInterval(function(){
    var s=$('nyWs');if(s)s.textContent=multi||w.any?'':T('waiting for the next answer…');
    if(multi?w.net.gone():(w.end&&!q.length&&Date.now()-w.at>(seen>=PER-1?45000:9000))||Date.now()-w.at>75000){var g=w.game;w.game=null;GAME=null;if(g){opt.quit=opt.done=function(){};g.stop();}done('🏁 @'+u+' '+T('left the game'));}
  },1000);
}
W.mxNyWatch=watch;
var LOB_W=0;
function soonLobby(){if(!LOB_W)LOB_W=setTimeout(function(){LOB_W=0;drawLobby();},250);}
function drawLobby(){if(HUB)HUB.sync();}

/* =====================================================================
   the owner is on (MAT-70)
   ===================================================================== */
var ON={at:0,seen:0,on:false,asked:0,wrote:0,w:false};
function golden(){return own()||ownerOn()||hasTrail();}
function hasTrail(){var r=rewards();return Object.keys(r).some(function(k){return r[k]&&r[k].nyTrail;});}
function ownerOn(){return SIM?!!SIM.owner:ON.on;}
function shareOn(){return ls('mx_ny_owner_hide')!=='1';}
/* at: members are told. w: only 'somebody may watch', when the owner does not want to be announced. g: who just got a gift */
function ownerWrite(){
  if(SIM)return Promise.resolve(true);
  ON.wrote=Date.now();var v={by:me(),w:{'.sv':'timestamp'}};if(shareOn())v.at={'.sv':'timestamp'};
  Object.keys(SENT).forEach(function(u){if(Date.now()-SENT[u]>9e5)delete SENT[u];});if(Object.keys(SENT).length)v.g=SENT;
  return K.put(OWN,v);
}
function ownerTick(){
  if(SIM||D.hidden||!me()||!EV||EV.off)return;
  var now=Date.now(),y=Number(EV.year),o=K.isOwner();
  /* members in other time zones have the event a few hours earlier or later */
  if(o&&LOADED&&now-ON.wrote>120000&&now>new Date(y,0,1).getTime()-14*36e5&&now<new Date(y,0,2).getTime()+14*36e5)ownerWrite();
  if(o||stateOf(EV)!=='live'||now-ON.asked<30000)return;
  ON.asked=now;
  K.getStrict(OWN).then(function(v){
    if(SIM)return;
    var at=Number(v&&v.at)||0,on=at>0&&(Math.abs(Date.now()+SKEW-at)<270000||(ON.at>0&&at!==ON.at));ON.at=at;
    var was=ON.on,w=Number(v&&v.w)||0,g=v&&v.g||{},n=Math.max(Number(g[me()])||0,Number(g['*'])||0);ON.on=on;ON.w=w>0&&Math.abs(Date.now()+SKEW-w)<270000;
    if(n>(Number(ls('mx_ny_gift_'+me()))||0))K.getStrict(rewPath()).then(function(have){if(SIM)return;ls('mx_ny_gift_'+me(),String(n));gifts(have||{});},function(){});
    if(on&&!was)tell();
    if(on!==was)paintOwner();
  },function(){});
}
var SAY3='You have the owner bonus. The golden trail stays on while the owner is here.',SAY4='Finish any game now: +50 points, a special badge and a golden trail.';
var SAY='THE OWNER IS ON',SAY2='Play the live event to get special stuff like bonus points and other stuff!';
/* on the page, and as a system notification when the member allowed them. At most once every 30 minutes */
function tell(){
  if(!SIM){var l=Number(ls('mx_ny_owner_told'))||0;if(Date.now()-l<18e5)return;ls('mx_ny_owner_told',String(Date.now()));}
  if(!PLAYING)pop();
  if(SIM)return;
  try{
    if(W.MatixAndroid){W.MatixAndroid.postMessage(JSON.stringify({t:'notify',from:'matix-event',name:'Matix',title:'👑 '+T(SAY),body:T(SAY2)}));}
    else if('Notification' in W&&Notification.permission==='granted'){var n=new Notification('👑 '+T(SAY),{body:T(SAY2),tag:'matix-event'});n.onclick=function(){W.focus();n.close();open();};}
  }catch(e){}
}
function pop(){
  var o=$('nyPop');if(o)o.remove();
  o=D.createElement('div');o.id='nyPop';o.className='ny-pop';o.setAttribute('role','alert');
  o.innerHTML='<span class="ny-pop-c" aria-hidden="true">👑</span><div><b>'+E(T(SAY))+'</b><p>'+E(T(SAY2))+'</p></div><div class="ny-pop-b"><button type="button" class="xm-btn" id="nyPopGo">'+E(T('Play now'))+'</button><button type="button" class="xm-btn ghost" id="nyPopX" aria-label="'+E(T('Close'))+'">✕</button></div>';
  D.body.appendChild(o);var t=setTimeout(function(){o.remove();},15000);
  $('nyPopX').onclick=function(){clearTimeout(t);o.remove();};
  $('nyPopGo').onclick=function(){clearTimeout(t);o.remove();if(!$('nyOv'))open();};
}
function canAsk(){
  if(W.MatixAndroid)return !!(W.mxNotify&&!W.mxNotify.allowed());
  return 'Notification' in W&&Notification.permission==='default';
}
function askNotify(){try{if(W.MatixAndroid)W.mxNotify.ask();else Notification.requestPermission().then(paintOwner);}catch(e){}}
function paintOwner(){
  if(HUB&&state()==='live'&&me()&&!own()&&ownerOn()&&READY)HUB.note('👑 '+T(SAY)+'! '+T(rewards()[EV.id+'-owner']?SAY3:SAY4),15000);
  var b=$('nyOwn');if(!b)return;
  var got=EV&&rewards()[EV.id+'-owner'];
  b.innerHTML=state()!=='live'||!me()||own()?'':ownerOn()?'<div class="ny-gold">👑 <b>'+E(T(SAY))+'</b> '+E(T(got?SAY3:SAY4))+'</div>'
    :canAsk()?'<button type="button" class="xm-btn ghost" id="nyAsk">🔔 '+E(T('Tell me when the owner is on'))+'</button>':'';
  if($('nyAsk'))$('nyAsk').onclick=askNotify;
}

/* =====================================================================
   the event page (looks come from matix-xmas.js)
   ===================================================================== */
var css=D.createElement('style');
css.textContent='.xm-ov.ny{background:radial-gradient(ellipse at top,#4c1d95,#0f0a2a 70%)}.xm-ov.ny .xm-opts button{background:#7c3aed}.xm-ov.ny .xm-opts button:nth-child(2){background:#be185d}.xm-ov.ny .xm-opts button:nth-child(3){background:#1d4ed8}.xm-ov.ny .xm-opts button:nth-child(4){background:#b45309}'
 +'.ny-modes{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin:12px 0}.ny-modes button{border:0;border-radius:20px;padding:16px 12px;font:inherit;font-weight:900;color:#fff;cursor:pointer;background:#6d28d9}.ny-modes span{display:block;font-size:2.2rem;line-height:1.2}.ny-modes small{display:block;font-weight:600;opacity:.9}'
 +'.ny-list{display:grid;grid-template-columns:auto 1fr;gap:8px 12px;margin:12px 0;font-weight:700}.ny-list small{display:block;font-weight:600;opacity:.85}.ny-list>span{font-size:1.5rem}'
 +'.ny-res{text-align:center}.ny-res div{font-size:2.2rem}.ny-res b{font-size:3.2rem;line-height:1.1;color:#fde047}.ny-next{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}.ny-pan .ny-next #nyNx{grid-column:1/3;min-height:56px;font-size:1.1rem}'
 +'.ny-tog{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.ny-pan .ny-tog button{background:rgba(255,255,255,.16);color:#fff}.ny-pan .ny-tog button[aria-pressed=true]{background:#fde047;color:#3b0764}.ny-pan .xm-card{margin:10px 0}'
 +'.ny-pan{position:fixed;inset:0;z-index:100011;background:rgba(8,5,28,.78);display:flex;align-items:flex-end;justify-content:center;color:#fff;font-family:inherit}.ny-pan>div{width:min(620px,100%);max-height:86vh;overflow:auto;box-sizing:border-box;padding:18px 16px calc(20px + env(safe-area-inset-bottom,0px));border-radius:26px 26px 0 0;background:linear-gradient(#3b1578,#160b3c);border-top:2px solid #fde047}.ny-pan h3{margin:0}.ny-pan p{margin:6px 0 10px;color:#ddd6fe;font-weight:600}'
 +'.ny-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid rgba(255,255,255,.14)}.ny-row img,.ny-row i{width:52px;height:52px;border-radius:14px;background:rgba(253,224,71,.18);font-style:normal;text-align:center;line-height:52px}.ny-row>div{flex:1;min-width:0;font-weight:800;overflow:hidden;text-overflow:ellipsis}.ny-row small{display:block;font-weight:600;opacity:.85}'
 +'.ny-pan button,.ny-watch button{min-height:44px;border:0;border-radius:99px;padding:6px 14px;font:inherit;font-weight:800;color:#3b0764;background:#fde047;cursor:pointer}.ny-pan button.g{background:rgba(255,255,255,.16);color:#fff}.ny-pan button:disabled{opacity:.4}.ny-gifts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}.ny-gifts button{border-radius:18px;padding:12px;min-height:84px}.ny-gifts span{display:block;font-size:1.9rem}'
 +'.ny-watch{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:100011;display:flex;align-items:center;gap:10px;max-width:calc(100vw - 20px);box-sizing:border-box;padding:8px 10px 8px 18px;border-radius:99px;background:rgba(15,10,42,.88);border:2px solid #fde047;color:#fff;font-family:inherit;font-weight:800;white-space:nowrap}.ny-watch b{overflow:hidden;text-overflow:ellipsis}'
 +'.ny-goal{display:grid;grid-template-columns:auto 1fr auto;gap:2px 10px;align-items:center;padding:7px 0;font-weight:700}.ny-goal u{grid-column:2;height:7px;border-radius:9px;background:rgba(255,255,255,.16);overflow:hidden;text-decoration:none}.ny-goal u i{display:block;height:100%;background:#fde047;border-radius:9px}.ny-goal.ok{opacity:.75}.ny-goal.ok u i{background:#4ade80}'
 +'.ny-gold{background:linear-gradient(100deg,#fde047,#f59e0b);color:#3b0764;border-radius:16px;padding:12px 16px;margin:12px 0;font-weight:700}'
 +'.ny-pop{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:100011;width:min(480px,calc(100vw - 24px));box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:16px;border-radius:22px;color:#3b0764;background:linear-gradient(120deg,#fef08a,#fbbf24);box-shadow:0 18px 50px -10px rgba(0,0,0,.6);font-family:inherit}.ny-pop-c{font-size:2.4rem}.ny-pop>div:nth-child(2){flex:1;min-width:190px}.ny-pop b{font-size:1.15rem}.ny-pop p{margin:2px 0 0;font-weight:600;color:inherit}.ny-pop-b{display:flex;gap:8px;width:100%;justify-content:flex-end}.ny-pop .xm-btn{margin:0;background:#5b21b6;color:#fff}.ny-pop .xm-btn.ghost{background:rgba(59,7,100,.14);color:#3b0764}'
 +'body.ny-edit .mh-custom{z-index:100012}';
D.head.appendChild(css);
var ENDING=false;
function close(){
  if(SIM)return endTest();
  shutPanel();shutHub();leave();var o=$('nyOv');if(o)o.remove();PLAYING=false;SHOWN='';LOOK='';GOT='';SE.paint();
}
/* the dark screen behind the 3D: loading, saving, and the plain menu when there is no 3D */
function shell(h){var o=$('nyOv');if(!o)return;o.innerHTML='<div class="xm-in"><div class="xm-top"><button type="button" id="nyX">← '+E(T('Back'))+'</button></div>'+(h||'')+'<div id="nyPlay"></div></div>';$('nyX').onclick=close;}
function open(){
  var o=$('nyOv');
  if(!o){o=D.createElement('div');o.id='nyOv';o.className='xm-ov ny';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label',title());D.body.appendChild(o);o.addEventListener('pointerdown',function(){IDLE=Date.now();});}
  if(HUB||PLAYING)return;
  shell('<p class="xm-sub">'+E(T('Loading…'))+'</p>');
  Promise.all([load(true),K.loadRewards(true)]).then(function(){if($('nyOv')&&!HUB&&!PLAYING){gifts(rewards());draw();}});
}
W.mxNyOpen=open;
var SHOWN='';
/* show the lobby as things are now */
function draw(note){
  if(!$('nyOv')||PLAYING)return;
  var st=SHOWN=state();
  shutHub();shell('');openHub(note);if(!HUB)flat(st);
  if(me()&&EV&&(st==='live'||st==='ended')){loadMine();loadBoard();}
  if(st==='live'&&READY&&!WHERE){beat('lobby');lobbyLoad();}
  if(st==='live'&&!note&&ownerOn())paintOwner();
}
/* no 3D on this device: the same questions as a quiz, and the same panels */
function flat(st){
  var M=W.mxNyGame?W.mxNyGame.MODES:{};READY=true;
  shell('<div class="xm-big" aria-hidden="true">🎆</div><h1 class="xm-h">'+E(title())+'</h1><p class="xm-sub">'+E(T('This device cannot show the 3D lobby. You can still play: the same questions as a quiz, with the same rewards.'))+'</p>'
    +(st==='soon'?'<div class="xm-big" id="nyOvCd"></div>':st==='none'?'<p class="xm-sub">'+E(T('No New Year event is planned yet.'))+'</p>':st==='ended'?'<p class="xm-sub">'+E(T('The event is over.'))+'</p>':''));
  $('nyPlay').innerHTML=(st==='live'&&me()?'<div class="ny-modes">'+SOLO.map(function(g){var m=M[g]||{e:'🎆',n:g};return '<button type="button" data-nym="'+g+'"><span>'+m.e+'</span>'+E(T(m.n))+'</button>';}).join('')+'</div>':'')
    +[['rew','🎁','Rewards'],['top','🏆','Leaderboard'],['info','ℹ️','How it works']].concat(own()?(st==='live'?[['gift','🎁','Send a gift']]:[]).concat([['boss','👑','Owner'],['test','🧪','Test zone']]):[]).map(function(b){return '<button type="button" class="xm-btn ghost" data-nyp="'+b[0]+'">'+b[1]+' '+E(T(b[2]))+'</button>';}).join('');
  D.querySelectorAll('#nyPlay [data-nym]').forEach(function(x){x.onclick=function(){if(state()!=='live')return draw();if(count(x.dataset.nym)>=CAP){K.toast(T('This game is full. Try another one, or the lobby game!'));return;}go(x.dataset.nym);};});
  D.querySelectorAll('#nyPlay [data-nyp]').forEach(function(x){x.onclick=function(){PANS[x.dataset.nyp]();};});
  clock();
}
/* my own scores: read once per visit */
var GOT='';
function loadMine(){
  var sim=SIM,key=EV.id+'|'+me()+(SIM?'|'+SIM.role:'');if(GOT===key)return;GOT=key;
  strict(playsPath(me())).then(function(mine){
    if(SIM!==sim||GOT!==key)return;MINE=mine;repaint();
    var have=rewards();gifts(have);
    /* finish a reward that did not save */
    if(mine){var id=EV.id,miss=!have[id]||done(mine).some(function(g){return !have[id+'-'+g[0]];})||IDS.some(function(k){var m=(mine.modes||{})[k];return m&&Number(m.r)>0&&!have[id+'-'+k];});if(miss)grant(mine).then(function(g){if(g&&g.length)repaint();});}
  },function(){if(GOT===key)GOT='';});
}
/* everybody's scores: read when the lobby opens, at most every 3 minutes */
var BOARD=null,BOARD_AT=0,BOARD_ID='';
function tops(){
  var o=SIM?{}:EV&&BOARD_ID===EV.id&&BOARD||{},st=state();if(!EV||st!=='live'&&st!=='ended')return [];
  if(SIM)FAKE.slice(0,9).forEach(function(u,i){o[u]={score:470-i*47};});
  var a=Object.keys(o).map(function(k){return {u:k,s:Number(k===me()&&MINE?MINE.score:(o[k]||{}).score)||0};});
  if(MINE&&me()&&!a.some(function(x){return x.u===me();}))a.push({u:me(),s:Number(MINE.score)||0});
  return a.sort(function(x,y){return y.s-x.s;});
}
function loadBoard(){
  if(SIM||!EV||(BOARD_ID===EV.id&&Date.now()-BOARD_AT<180000))return;
  var id=EV.id;BOARD_AT=Date.now();if(BOARD_ID!==id)BOARD=null;BOARD_ID=id;
  K.getStrict(playsPath()).then(function(v){if(BOARD_ID!==id)return;BOARD=v||{};repaint();},function(){if(BOARD_ID===id)BOARD_AT=0;});
}
/* the avatar. The editor is the one from My User / My account */
function look(){try{return W.mxAvatarCfg?W.mxAvatarCfg():{};}catch(e){return {};}}
function dress(){var k=JSON.stringify(look());if(HUB&&k!==LOOK){LOOK=k;HUB.look(look());}}
function edit(){
  if(!W.mxOpenCustomize)return;
  D.body.classList.add('ny-edit');W.mxOpenCustomize();
  var b=$('mhBack'),was=b&&b.onclick;if(!b){D.body.classList.remove('ny-edit');return;}
  b.textContent='✓ '+T('Done');
  b.onclick=function(){if(was)was.call(b);D.body.classList.remove('ny-edit');dress();};
}
/* ---------- the panels of the stands ---------- */
var RES=null;
var PANS={
  /* after a game: how it went, what is close now, and one tap to the next game */
  res:function(){
    if(!RES||!MINE)return;
    var M=W.mxNyGame?W.mxNyGame.MODES:{},nm=function(g){return M[g==='party'?'lobby':g]||{e:'🎆',n:g};},x=RES.r,m=nm(RES.mode),solo=SOLO.indexOf(RES.mode)>-1,q=x.total?x.right/x.total:0,g=nextGoal(),live=state()==='live';
    if(!RES.next)RES.next=FLAT?SOLO.filter(function(k){return k!==RES.mode;}).sort(function(a,b){var o=MINE.modes||{};return (o[a]?o[a].s:0)-(o[b]?o[b].s:0);})[0]:suggest(RES.mode);
    var nx=nm(RES.next),star=hot().g===RES.next&&!hotWon(RES.next),n=done(MINE).length,up=[[2,1],[4,2],[7,3],[10,4]].filter(function(t){return n<t[0];})[0];
    page('res',head(m.e+' '+E(T(m.n)))+'<div class="ny-res"><div>'+(solo?(q>=.99?'⭐⭐⭐':q>=.7?'⭐⭐':q>=.4?'⭐':'💪'):x.win?'🏆':'🎉')+'</div><b>'+x.score+'</b><p>'+(x.record?'🏅 '+E(T('New record!'))+' ('+x.old+' → '+x.score+')':x.old?E(T('Best'))+' '+x.old:E(T('Your first score here!')))+(solo?' · '+x.right+' / '+x.total+' '+E(T('right answers')):'')+'</p></div>'
      +(RES.got.length?'<div class="ny-gold">🎯 '+RES.got.map(E).join('<br>🎯 ')+'</div>':'')
      +(g?'<div class="ny-goal"><span>'+g.e+'</span><span>'+E(g.t)+' · '+g.v+' / '+g.n+'</span><b>+'+g.p+'</b><u><i style="width:'+Math.round(100*g.v/g.n)+'%"></i></u></div>':'')
      +(up?'<p>'+TIERS[up[1]][0]+' '+E(T(TIERS[up[1]][1]))+': '+(up[0]-n)+' '+E(T(up[0]-n===1?'goal to go':'goals to go'))+'</p>':'')
      +(live?'<div class="ny-next"><button type="button" id="nyNx">'+nx.e+' '+E(T('Next'))+': '+E(T(nx.n))+(star?' ⭐ +10':'')+'</button><button type="button" class="g" id="nyAg">🔁 '+E(T('Play again'))+'</button><button type="button" class="g" id="nyLb">'+E(T('Lobby'))+'</button></div>':''));
    if(!live)return;
    var play=function(k){shutPanel();if(count(k)>=CAP&&k!=='party'){K.toast(T('This game is full. Try another one, or the lobby game!'));return;}if(state()!=='live')return draw();shutHub();go(k);};
    $('nyNx').onclick=function(){play(RES.next);};$('nyAg').onclick=function(){play(RES.mode);};$('nyLb').onclick=shutPanel;
  },
  rew:function(){
    if(!EV)return page('rew',head('🎁 '+E(T('Rewards')))+'<p>'+E(T('No New Year event is planned yet.'))+'</p>');
    var r=rewards()[EV.id],t=TIERS[r?Number(r.tier)||0:0],c=function(e,x){return '<div class="'+(r?'':'off')+'"><span>'+e+'</span>'+E(x)+'</div>';},n=done(MINE).length;
    page('rew',head('🎁 '+E(T(r?'Your rewards':'Rewards to win')))+'<div class="xm-rw" style="margin-top:10px">'+c(t[0],T(t[1])+' '+T('badge')+' '+EV.year)+c('⭐',r?'+'+won()+' '+T('points'):T('Points'))+c('🎨',T('New Year theme'))+(rewards()[EV.id+'-owner']?c('👑',T('Played with the owner')):'')+(hasTrail()?c('✨',T('Golden trail')):'')+'</div>'
      +(MINE?'<p>⭐ '+E(T('Score'))+': '+(Number(MINE.score)||0)+' · 🎮 '+(Number(MINE.plays)||0)+' '+E(T('games played'))+'</p>':'')
      +'<h3 style="margin:16px 0 4px">🎯 '+E(T('Goals'))+' · '+n+' / '+GOALS.length+'</h3><p>'+E(T('Every goal gives points. 2 goals make your badge bronze, 4 silver, 7 gold and 10 diamond.'))+'</p>'
      +GOALS.map(function(g){var v=Math.min(g[4],value(MINE,g[3])),ok=v>=g[4];return '<div class="ny-goal'+(ok?' ok':'')+'"><span>'+(ok?'✅':g[1])+'</span><span>'+E(T(g[2]))+'</span><b>+'+g[5]+'</b><u><i style="width:'+Math.round(100*v/g[4])+'%"></i></u></div>';}).join(''));
  },
  top:function(){
    var a=tops(),i=0;while(i<a.length&&a[i].u!==me())i++;
    page('top',head('🏆 '+E(T('Leaderboard')))+'<p>'+a.length+' '+E(T('players'))+'</p><ol class="xm-lb">'+a.slice(0,10).map(function(x,k){return '<li class="'+(x.u===me()?'me':'')+'"><span>'+(k<3?['🥇','🥈','🥉'][k]:(k+1)+'.')+' @'+E(x.u)+'</span><b>'+x.s+'</b></li>';}).join('')
      +(i>9&&i<a.length?'<li class="me"><span>'+(i+1)+'. @'+E(a[i].u)+'</span><b>'+a[i].s+'</b></li>':'')+'</ol><p>'+E(T('Play as often as you like. Your best score in each game counts.'))+'</p>');
    if(EV&&(state()==='live'||state()==='ended'))loadBoard();
  },
  info:function(){
    var M=W.mxNyGame?W.mxNyGame.MODES:{},w=weak(),row=function(g){var m=M[g==='party'?'lobby':g],b=g==='party'?MINE&&MINE.lobby&&MINE.lobby.b:MINE&&MINE.modes&&MINE.modes[g]&&MINE.modes[g].s;return m?'<span>'+m.e+'</span><div>'+E(T(m.n))+(b?' · 🏅 '+E(T('Best'))+' '+Number(b):'')+'<small>'+E(T(m.d))+'</small></div>':'';};
    page('info',head('🎆 '+E(title()))+'<p>'+E(T('It opens by itself at midnight and stays open all day on January 1, in your own time zone. Meet everybody in the lobby, bring your avatar and dance and play seven 3D math games, alone or together. The more you play and the higher your score, the more you win.'))+'</p>'
      +(me()?'':'<div class="ny-gold">'+E(T('Sign in to take part and win the rewards.'))+'</div>')+'<div id="nyOwn"></div>'
      +'<h3>🤝 '+E(T('Play together'))+'</h3><div class="ny-list">'+['party'].concat(MULTI).map(row).join('')+'</div><h3>🎮 '+E(T('Play alone'))+'</h3><div class="ny-list">'+SOLO.map(row).join('')+'</div>'
      +'<h3>✨ '+E(T('More to win'))+'</h3><div class="ny-list"><span>⭐</span><div>'+E(T('Golden game'))+'<small>'+E(T('Another game every 10 minutes. +10 the first time you finish each one while it is golden.'))+'</small></div><span>🔥</span><div>'+E(T('Streaks'))+'<small>'+E(T('From 3 right answers in a row, every answer gives more.'))+'</small></div><span>🎇</span><div>'+E(T('Firework show'))+'<small>'+E(T('Every quarter of an hour, for everybody in the lobby.'))+'</small></div><span>🔎</span><div>2 0 2 7<small>'+E(T('Four numbers are hidden in the square. Find them all for +20.'))+'</small></div></div>'
      +'<p>🧠 '+E(T('Questions get harder when you are right and easier when you miss, and bring back what you got wrong.'))+'</p>'+(w?'<p>💡 '+E(T('Practise next'))+': <b>'+E(T(SKILL[w]))+'</b></p>':''));
    paintOwner();
  },
  boss:function(){if(own())owner();},
  watch:function(){panel('watch');},
  gift:function(){panel('gift');},
  test:function(){if(SIM||own())testPanel();}
};
/* start one game: in 3D, or the same questions as a normal quiz when 3D is not available */
function start(mode,done){
  if(PLAYING)return;PLAYING=true;AD=null;
  var sim=SIM,together=mode==='party'||MULTI.indexOf(mode)>-1;
  if(!together||!W.mxNyGame||!W.THREE){beat(mode);return begin(mode,done,null);}
  shell('<div class="xm-big" aria-hidden="true">🤝</div><p class="xm-sub" style="text-align:center">'+E(T('Looking for players…'))+'</p>');
  findRoom(mode).then(function(n){if(SIM!==sim||!$('nyOv')){n.close();return;}begin(mode,done,n);});
}
function begin(mode,done,n){
  var gold=ownerOn()&&!own(),star=hot().g===mode,make=function(){return nextQuestion(mode);},live=!n&&!SIM&&(ON.on||ON.w);
  function over(){PLAYING=false;GAME=null;ROOMS=null;if(n)n.close();if(live)put(livePath(me()),null);}
  if(Date.now()-ON.asked>8000){ON.asked=0;ownerTick();}   /* is an owner here to watch? */
  function feed(x){live=!SIM&&(live||ON.on||ON.w);if(live&&EV){x.g=mode;x.at={'.sv':'timestamp'};send(livePath(me()),x);}}
  var end=function(r){over();r.multi=!!n&&mode!=='party';r.star=star;done(r,gold||(ownerOn()&&!own()));};
  GAME=W.mxNyGame?W.mxNyGame.play(mode==='party'?'lobby':mode,{cfg:look(),year:yearNow(),count:PER,make:make,said:said,sent:n?null:feed,net:n,gold:golden(),level:Math.floor(adapt().lv)-1,T:T,done:end,quit:function(){over();if(ENDING)return;beat('lobby');draw();}}):null;
  if(GAME)return;
  if(n){n.close();ROOMS=null;}
  if(mode==='party'){PLAYING=false;beat('lobby');draw();return;}
  shell('');
  K.quiz($('nyPlay'),{length:PER,make:make,said:said},function(){return $('nyPlay')&&PLAYING;},function(right,score,total){end({score:score,right:right,total:total});});
}
W.mxNyGameNow=function(){return GAME;};
function card(h){var b=$('nyPlay');if(b)b.innerHTML='<div class="xm-card">'+h+'</div>';}
function go(mode){var sim=SIM;start(mode,function(res,gold){if(SIM!==sim)return;save(mode,res,gold);});}
function save(mode,res,gold){
  var sim=SIM,path=playsPath(me());
  shell('');card('<p class="xm-sub">'+E(T('Saving…'))+'</p>');PLAYING=true;beat('lobby');
  /* read again first: another device may have finished a game too */
  strict(path).then(function(cur){
    var old=mode==='party'?cur&&cur.lobby&&cur.lobby.b:cur&&cur.modes&&cur.modes[mode]&&cur.modes[mode].s;res.record=Number(old)>0&&res.score>Number(old);res.old=Number(old)||0;
    var r=Object.assign({plays:0},cur||{}),b;r.modes=Object.assign({},r.modes);
    if(mode==='party'){b=r.lobby||{b:0,n:0};r.lobby={b:Math.max(Number(b.b)||0,res.score),n:(Number(b.n)||0)+1};}
    else if(!r.modes[mode]||res.score>Number(r.modes[mode].s))r.modes[mode]={s:res.score,r:Math.max(res.right,Number(r.modes[mode]&&r.modes[mode].r)||0),t:res.total};
    if(res.multi)r.multi={n:(Number(r.multi&&r.multi.n)||0)+1,w:(Number(r.multi&&r.multi.w)||0)+(res.win?1:0)};
    r.plays=(Number(r.plays)||0)+1;r.right=r.total=0;r.score=Math.min(100,Number(r.lobby&&r.lobby.b)||0);
    Object.keys(r.modes).forEach(function(k){var v=r.modes[k];r.score+=Number(v.s)||0;r.right+=Number(v.r)||0;r.total+=Number(v.t)||0;});
    if(res.star)r.gold=Object.assign({},r.gold,(function(o){o[mode]=1;return o;})({}));
    r.at=Date.now();
    return put(path,r).then(function(ok){if(!ok)throw new Error('save');MINE=r;return grant(r,gold);});
  }).then(function(got){
    if(SIM!==sim)return;
    var names=(got||[]).map(function(k){var g=GOALS.filter(function(x){return x[0]===k;})[0];return g?T(g[2])+' +'+g[5]:k.indexOf('gold-')===0?'⭐ '+T('Golden game')+' +10':k==='owner'?'👑 '+T('Owner bonus')+' +50':'';}).filter(Boolean),say='⭐ '+res.score+(names.length?' · 🎯 '+names.join(' · '):'');
    PLAYING=false;SE.burst();RES={mode:mode,r:res,got:names};draw(say);PANS.res();
    if(!got)K.toast(T('Your score is saved. A reward could not be saved yet, it comes when you open the event again.'));
    else if(!HUB)K.toast(say,'ok');
  },function(){
    PLAYING=false;if(!$('nyOv')||SIM!==sim)return;
    card(E(T('Could not save. Check your connection.'))+'<div><button type="button" class="xm-btn" id="nyRe">🔁 '+E(T('Try again'))+'</button><button type="button" class="xm-btn ghost" id="nyBk">'+E(T('Go to the lobby'))+'</button></div>');
    $('nyRe').onclick=function(){save(mode,res,gold);};$('nyBk').onclick=function(){draw();};
  });
}

/* ---------- owner: add it once ---------- */
function owner(){
  var st=state();
  page('boss',head('👑 '+E(T('Owner')))+(st==='live'?'<p>'+E(T('See who is here, watch a player’s game live and send gifts.'))+'</p><div class="ny-tog"><button type="button" id="nyPan" aria-pressed="true">👀 '+E(T('Watch a player'))+'</button><button type="button" id="nyGif" aria-pressed="true">🎁 '+E(T('Send a gift'))+'</button></div>':'')
    +'<div class="xm-card"><label for="nyTitle">'+E(T('Name'))+'</label><input id="nyTitle" maxlength="60" value="'+E(title())+'">'
    +'<div><button type="button" class="xm-btn" id="nySave">'+(st==='none'?'➕ '+E(T('Add the event')):'💾 '+E(T('Save changes')))+'</button>'+(st==='none'?'':'<button type="button" class="xm-btn ghost" id="nyOff">🗑 '+E(T('Remove the event'))+'</button>')+'</div>'
    +'<p style="margin:8px 0 0">'+E(T('It starts by itself at midnight on January 1 and ends when that day ends, in each member’s own time zone. You do not need to be online.'))+'</p>'
    +'<label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" id="nyShare" style="width:22px;height:22px"'+(shareOn()?' checked':'')+'> '+E(T('During the event, tell members when I am on (they get the owner bonus)'))+'</label><div id="nyErr" style="color:#fecaca"></div></div>'+(FLAT?'':'<button type="button" class="g" id="nyTz">🧪 '+E(T('Test zone'))+'</button>'));
  if($('nyTz'))$('nyTz').onclick=PANS.test;if($('nyGif'))$('nyGif').onclick=PANS.gift;
  function save(off){
    /* read first, so scores are never lost and an offline page cannot overwrite */
    strict(PATH).then(function(cur){
      var y=yearNow(),same=cur&&Number(cur.year)===y;
      var ev={id:SIM?EV.id:'newyear-'+y,year:y,title:$('nyTitle').value.trim()||T('New Year Math Event'),seed:(same&&cur.seed)||Math.floor(Math.random()*2147483646)+1,off:!!off,by:me(),at:Date.now()};
      return put(PATH,ev).then(function(ok){if(!ok)throw new Error('save');EV=ev;if(!SIM){EV_AT=Date.now();LOADED=true;}shutPanel();draw();SE.paint();K.toast('🎆 '+T(off?'Removed':'Saved'),'ok');});
    })['catch'](function(){var e=$('nyErr');if(e)e.textContent=T('Could not save. Check your connection.');});
  }
  $('nySave').onclick=function(){save(false);};
  if($('nyPan'))$('nyPan').onclick=PANS.watch;
  $('nyShare').onchange=function(){if(SIM)return;ls('mx_ny_owner_hide',this.checked?'0':'1');ON.wrote=0;};
  var o=$('nyOff');if(o)o.onclick=function(){if(W.confirm(T('Remove the New Year event?')))save(true);};
}

/* =====================================================================
   the test zone (MAT-71): everything above runs on a pretend database in memory
   ===================================================================== */
var KEEP=null;
function startTest(role){
  if(!K.isOwner()||SIM||PLAYING)return;
  shutPanel();shutHub();leave();KEEP={mine:MINE,ready:READY,lob:LOB,looks:LOOKS,paid:PAID,ad:AD};
  SIM={role:role,time:'live',owner:false,full:false,db:{},was:EV};
  EV={id:'test',year:yearNow(),title:title(),seed:1,off:false};SIM.db[PATH]=copy(EV);
  MINE=null;READY=false;LOB={};LOOKS={};PAID={};AD=null;GOT='';simOwner();draw();
}
/* the owner has every reward from the start, in the test too */
function simOwner(){Object.keys(SIM.db).forEach(function(p){if(p.indexOf(rewPath())===0)delete SIM.db[p];});if(SIM.role==='owner'){var a=allRewards(EV.id);Object.keys(a).forEach(function(k){SIM.db[rewPath(k)]=a[k];});}else MINE=null;}
function endTest(){
  ENDING=true;if(GAME)GAME.stop();
  shutHub();stopWatch();shutPanel();ENDING=false;GOT='';
  EV=SIM.was;SIM=null;WHERE='';MINE=KEEP.mine;READY=KEEP.ready;LOB=KEEP.lob;LOOKS=KEEP.looks;PAID=KEEP.paid;AD=KEEP.ad;KEEP=null;PLAYING=false;
  var p=$('nyPop');if(p)p.remove();draw();SE.paint();
}
function testPanel(){
  if(!SIM){
    page('test',head('🧪 '+E(T('Test zone')))+'<p>'+E(T('Only owners see this. Try the whole event now with pretend players: the lobby, the games, the rewards and the owner bonus. Nothing is saved and nobody is told.'))+'</p><button type="button" data-nyz="member">👤 '+E(T('Test as member'))+'</button> <button type="button" data-nyz="owner">👑 '+E(T('Test as owner'))+'</button>')
      .querySelectorAll('[data-nyz]').forEach(function(b){b.onclick=function(){startTest(b.dataset.nyz);};});return;}
  var b=function(k,v,t,on){return '<button type="button" data-ny1="'+k+'" data-ny2="'+v+'" aria-pressed="'+!!on+'">'+t+'</button>';},g=function(x){return '<div class="ny-tog">'+x+'</div>';};
  page('test',head('🧪 '+E(T('Test zone')))+'<p>'+E(T('nothing is saved'))+'</p>'+g(b('role','member','👤 '+E(T('As member')),SIM.role==='member')+b('role','owner','👑 '+E(T('As owner')),SIM.role==='owner'))
    +g(b('time','soon','⏳ '+E(T('Before')),SIM.time==='soon')+b('time','live','🔴 '+E(T('Live')),SIM.time==='live')+b('time','ended','🏁 '+E(T('Over')),SIM.time==='ended'))
    +g(b('owner','','👑 '+E(T('Owner is on')),SIM.owner)+b('full','','👥 '+E(T('Games full')),SIM.full))+'<button type="button" data-ny1="end">✕ '+E(T('End test'))+'</button>')
    .querySelectorAll('[data-ny1]').forEach(function(x){x.onclick=function(){
      var k=x.dataset.ny1;if(k==='end')return endTest();
      if(PLAYING)return;
      if(k==='role'||k==='time')SIM[k]=x.dataset.ny2;else SIM[k]=!SIM[k];
      if(k==='time')WHERE='';
      if(k==='role')simOwner();
      if(k==='role'||k==='time')draw();
      testPanel();if(HUB)HUB.sync();
      if(k==='owner'&&SIM.owner&&SIM.role==='member'&&SIM.time==='live'){tell();paintOwner();}
    };});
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
  square();
  var c=$('nyOvCd');if(c&&EV)c.textContent=SE.left(new Date(Number(EV.year),0,1).getTime()-Date.now());
  if($('nyOv')&&SHOWN&&!PLAYING&&!D.body.classList.contains('ny-edit')&&state()!==SHOWN){var now=state();draw();if(now==='live'){try{SE.burst();}catch(e){}}}
  if(HUB&&BOSS!==own()&&!$('nyPanel')&&!D.body.classList.contains('ny-edit'))draw();   /* the owner role can arrive a moment later */
  if(HUB&&!D.body.classList.contains('ny-edit'))dress();   /* the saved avatar can arrive a moment later */
  if(GIFTQ.length&&!PLAYING&&!WATCHING&&!$('nyPop'))giftPop(GIFTQ.shift());
  if(D.hidden||!$('nyOv'))return;
  if(!WHERE){if(READY&&!PLAYING&&me()&&state()==='live')beat('lobby');return;}   /* back after the page was put away */
  if(state()!=='live'){leave();return;}
  if(Date.now()-BEAT>60000)beat();
  if(!PLAYING&&(HUB||FLAT)&&Date.now()-LOB_AT>(SIM?20000:lobbyEvery()))lobbyLoad();
}
function boot(){
  var m=new Date().getMonth();
  if(m===11||m===0){
    load(true).then(function(){SE.paint();ownerTick();});
    setInterval(function(){if(!D.hidden)load(false).then(function(){SE.paint();});},60000);
    setInterval(ownerTick,10000);
    setTimeout(ownerAll,4000);setInterval(ownerAll,60000);
  }
  setInterval(function(){clock();paintTheme();},1000);
  W.addEventListener('pagehide',function(){if(!SIM){if(NETNOW)NETNOW.close();SQ=null;leave();}});
}
try{if(typeof W.trAdd==='function')W.trAdd({'Quick chat':'Discussion','Type a message':'Écris un message','Send':'Envoyer','Hide':'Masquer','Show':'Afficher','Turn typed messages off':'Désactiver les messages écrits','Turn typed messages on':'Activer les messages écrits','Typing is off for a moment. Use the ready messages.':'L’écriture est coupée un moment. Utilise les messages prêts.','Keep private things safe: no names, ages, places, numbers, links or other apps.':'Protège ta vie privée : pas de noms, d’âges, de lieux, de numéros, de liens ni d’autres applis.','That message has a word that is not allowed. Be kind!':'Ce message contient un mot interdit. Sois gentil !','Use normal letters, up to 60.':'Utilise des lettres normales, 60 au maximum.','Wait a second, then send again.':'Attends une seconde, puis renvoie.','Run to':'Cours vers','Run into the numbers that fit the rule. A wrong one costs 2 points':'Cours sur les nombres qui suivent la règle. Une erreur coûte 2 points','Every right answer pushes you forward. First at the arch wins':'Chaque bonne réponse te fait avancer. Le premier à l’arche gagne','Every right answer lifts the ball. You win together':'Chaque bonne réponse fait monter la boule. Vous gagnez ensemble','Every right answer throws a snowball. Tap a player to aim':'Chaque bonne réponse lance une boule de neige. Touche un joueur pour viser','Hi!':'Salut !','Haha!':'Haha !','Good job!':'Bien joué !','Happy New Year!':'Bonne année !','Play with me?':'Tu joues avec moi ?','Follow me!':'Suis-moi !','Wait for me!':'Attends-moi !','Thank you!':'Merci !','No':'Non','Sparkle Party?':'Fête des étincelles ?','Midnight Race?':'Course de minuit ?','Power the Ball?':'La boule du Nouvel An ?','Snowball Fight?':'Bataille de boules de neige ?','Wow!':'Waouh !','Bye!':'Au revoir !','Watch a player':'Regarder un joueur','Send a gift':'Envoyer un cadeau','Choose a player, or send one to everybody. Players see it within a minute.':'Choisis un joueur, ou envoie un cadeau à tout le monde. Les joueurs le voient en moins d’une minute.','Nobody is in a game right now. You can watch as soon as somebody starts one.':'Personne ne joue en ce moment. Tu pourras regarder dès que quelqu’un commence.','in a row!':'d’affilée !','Launch a firework':'Lancer un feu d’artifice','Firework show! Everybody sees it now.':'Feu d’artifice ! Tout le monde le voit en ce moment.','You found them all!':'Tu les as tous trouvés !','Find the hidden numbers':'Trouve les nombres cachés','Golden game':'Jeu en or','New record!':'Nouveau record !','Your first score here!':'Ton premier score ici !','goal to go':'objectif à faire','goals to go':'objectifs à faire','Next':'Suivant','Play again':'Rejouer','More to win':'Encore plus à gagner','Another game every 10 minutes. +10 the first time you finish each one while it is golden.':'Un autre jeu toutes les 10 minutes. +10 la première fois que tu finis chacun pendant qu’il est en or.','Streaks':'Séries','From 3 right answers in a row, every answer gives more.':'À partir de 3 bonnes réponses d’affilée, chaque réponse rapporte plus.','Firework show':'Feu d’artifice','Every quarter of an hour, for everybody in the lobby.':'Tous les quarts d’heure, pour tous ceux qui sont au salon.','Four numbers are hidden in the square. Find them all for +20.':'Quatre nombres sont cachés sur la place. Trouve-les tous pour +20.','right answers':'bonnes réponses','Run over the bridge. Only the right planks hold':'Cours sur le pont. Seules les bonnes planches tiennent','Launch the rocket with the right answer':'Lance la fusée qui a la bonne réponse','Tap the rocket with the answer (or keys 1 to 4)':'Touche la fusée avec la réponse (ou touches 1 à 4)','Climb the clock tower up to midnight':'Grimpe la tour de l’horloge jusqu’à minuit','Catch the right gift in your basket':'Attrape le bon cadeau dans ton panier','Dance with your sparkler and grab the right numbers':'Danse avec ton cierge magique et attrape les bons nombres','How it works':'Comment ça marche','Your avatar':'Ton avatar','Done':'Terminé','Owner':'Propriétaire','Leaderboard':'Classement','Not open yet':'Pas encore ouvert','Tap the crown to add the event.':'Touche la couronne pour ajouter l’événement.','Look around while you wait. The games open at midnight.':'Fais un tour en attendant. Les jeux ouvrent à minuit.','Thank you for playing! Your rewards are yours to keep.':'Merci d’avoir joué ! Tes récompenses sont à toi pour toujours.','This device cannot show the 3D lobby. You can still play: the same questions as a quiz, with the same rewards.':'Cet appareil ne peut pas afficher le salon 3D. Tu peux quand même jouer : les mêmes questions en quiz, avec les mêmes récompenses.','This player is not in a game now.':'Ce joueur n’est pas dans une partie en ce moment.','Midnight Race':'Course de minuit','Power the Ball':'Fais monter la boule','Snowball Fight':'Bataille de boules de neige','Answer to skate. First at the arch wins':'Réponds pour patiner. Le premier à l’arche gagne','One team: lift the ball before midnight':'Une seule équipe : montez la boule avant minuit','Answer to throw. Tap a player to aim':'Réponds pour lancer. Touche un joueur pour viser','Tap the right answer (or keys 1 to 4)':'Touche la bonne réponse (ou touches 1 à 4)','Waiting for players…':'En attente de joueurs…','Looking for players…':'Recherche de joueurs…','Together!':'Ensemble !','all together':'tous ensemble','The ball is up!':'La boule est en haut !','Dance move':'Pas de danse','Play together':'Jouer ensemble','Play alone':'Jouer seul','Play 3 games together':'Joue 3 parties ensemble','Win a game played together':'Gagne une partie jouée ensemble','Play 4 different games':'Joue à 4 jeux différents','Time to midnight':'Temps avant minuit','Year numbers':'Nombres de l’année','Golden trail':'Traînée dorée','Owner’s friend badge':'Badge ami du propriétaire','+25 points':'+25 points','+100 points':'+100 points','A gift from the owner!':'Un cadeau du propriétaire !','Thank you!':'Merci !','Gift sent':'Cadeau envoyé','Gift sent (only a test)':'Cadeau envoyé (juste un test)','Players':'Joueurs','Watch':'Regarder','Gift':'Offrir','Gift everyone here':'Offrir à tous ceux qui sont là','Send this gift to everyone here?':'Envoyer ce cadeau à tous ceux qui sont là ?','In the lobby':'Au salon','Nobody else is here yet.':'Personne d’autre n’est là pour l’instant.','Watch a player’s game live, or send a gift. Players see it within a minute.':'Regarde la partie d’un joueur en direct, ou envoie un cadeau. Les joueurs le voient en moins d’une minute.','See who is here, watch a player’s game live and send gifts.':'Vois qui est là, regarde la partie d’un joueur en direct et envoie des cadeaux.','finished the game':'a fini la partie','left the game':'a quitté la partie','waiting for the next answer…':'en attente de la prochaine réponse…','You collect {a} stars on the bridge, then {b} more. How many stars?':'Tu ramasses {a} étoiles sur le pont, puis {b} de plus. Combien d’étoiles ?','Combo! You have {a} points and win {b} more. What is your score?':'Combo ! Tu as {a} points et tu en gagnes {b}. Quel est ton score ?','{a} players are in the lobby and {b} more join. How many are there now?':'{a} joueurs sont au salon et {b} arrivent. Combien sont-ils maintenant ?','The party boss has {a} hearts. Your firework takes {b}. How many are left?':'Le boss de la fête a {a} cœurs. Ton feu d’artifice en enlève {b}. Combien en reste-t-il ?','You have {a} coins and buy a golden hat for {b}. How many are left?':'Tu as {a} pièces et tu achètes un chapeau doré à {b}. Combien en reste-t-il ?','{a} balloons are up and {b} pop at midnight. How many are left?':'{a} ballons sont en l’air et {b} éclatent à minuit. Combien en reste-t-il ?','Level up! {a} rockets with {b} sparks each. How many sparks?':'Niveau suivant ! {a} fusées avec {b} étincelles chacune. Combien d’étincelles ?','You open {a} gifts with {b} coins in each. How many coins?':'Tu ouvres {a} cadeaux avec {b} pièces dans chacun. Combien de pièces ?','{a} teams of {b} dancers are on the floor. How many dancers?':'{a} équipes de {b} danseurs sont sur la piste. Combien de danseurs ?','{b} stars are shared between {a} players. How many does each get?':'{b} étoiles sont partagées entre {a} joueurs. Combien chacun en a-t-il ?','{b} sparks light {a} lanterns, the same for each. How many per lantern?':'{b} étincelles allument {a} lanternes, autant pour chacune. Combien par lanterne ?','{b} snowballs go to {a} teams. How many does each team get?':'{b} boules de neige vont à {a} équipes. Combien chaque équipe en reçoit-elle ?','The New Year ball needs {b} sparks and is {a}% full. How many sparks is that?':'La boule du Nouvel An a besoin de {b} étincelles et est remplie à {a} %. Combien d’étincelles est-ce ?','A golden trail costs {b} coins. At midnight it is {a}% off. How many coins do you save?':'Une traînée dorée coûte {b} pièces. À minuit elle est à −{a} %. Combien de pièces économises-tu ?','Walk into an arch to play, or tap a game below.':'Passe sous une arche pour jouer, ou touche un jeu en bas.','Rewards':'Récompenses',"It opens by itself at midnight and stays open all day on January 1, in your own time zone. Meet everybody in the lobby, bring your avatar and dance and play seven 3D math games, alone or together. The more you play and the higher your score, the more you win.": "Il ouvre tout seul à minuit et reste ouvert toute la journée du 1er janvier, dans ton fuseau horaire. Retrouve tout le monde dans le salon, viens avec ton avatar et danse et joue à sept jeux de maths en 3D, seul ou ensemble. Plus tu joues et plus ton score est haut, plus tu gagnes.", "Lobby": "Salon", "You": "Toi", "more": "de plus", "FULL": "COMPLET", "Sparkle Party": "Fête des étincelles", "lobby game": "jeu du salon", "Hold and drag to run, or use the arrow keys": "Appuie et glisse pour courir, ou utilise les flèches", "This game is full. Try another one, or the lobby game!": "Ce jeu est complet. Essaie un autre jeu, ou le jeu du salon !", "Best": "Record", "Play as often as you like. Your best score in each game counts.": "Joue autant que tu veux. Ton meilleur score dans chaque jeu compte.", "games played": "parties jouées", "Go to the lobby": "Aller au salon", "Questions get harder when you are right and easier when you miss, and bring back what you got wrong.": "Les questions deviennent plus dures quand tu réussis, plus faciles quand tu te trompes, et reviennent sur tes erreurs.", "Practise next": "À travailler", "Addition": "Addition", "Subtraction": "Soustraction", "Multiplication": "Multiplication", "Division": "Division", "Percentages": "Pourcentages", "Powers": "Puissances", "Order of operations": "Priorités de calcul", "Missing numbers": "Nombres manquants", "Goals": "Objectifs", "Every goal gives points. 2 goals make your badge bronze, 4 silver, 7 gold and 10 diamond.": "Chaque objectif donne des points. 2 objectifs : badge de bronze, 4 : argent, 7 : or, 10 : diamant.", "Play 3 games": "Joue 3 parties", "Play 8 games": "Joue 8 parties", "Play 15 games": "Joue 15 parties", "Play 30 games": "Joue 30 parties", "High score 150": "Score de 150", "High score 300": "Score de 300", "High score 450": "Score de 450", "High score 600": "Score de 600", "40 in Sparkle Party": "40 à la Fête des étincelles", "80 in Sparkle Party": "80 à la Fête des étincelles", "Bronze": "Bronze", "Silver": "Argent", "Gold": "Or", "Diamond": "Diamant", "badge": "badge", "Played with the owner": "A joué avec le propriétaire", "Owner bonus": "Bonus du propriétaire", "THE OWNER IS ON": "LE PROPRIÉTAIRE EST LÀ", "Play the live event to get special stuff like bonus points and other stuff!": "Joue à l’événement en direct pour gagner des trucs spéciaux, comme des points bonus !", "Play now": "Jouer", "Tell me when the owner is on": "Préviens-moi quand le propriétaire est là", "You have the owner bonus. The golden trail stays on while the owner is here.": "Tu as le bonus du propriétaire. La traînée dorée reste tant que le propriétaire est là.", "Finish any game now: +50 points, a special badge and a golden trail.": "Termine une partie maintenant : +50 points, un badge spécial et une traînée dorée.", "Your score is saved. A reward could not be saved yet, it comes when you open the event again.": "Ton score est enregistré. Une récompense n’a pas pu l’être, elle viendra quand tu rouvriras l’événement.", "During the event, tell members when I am on (they get the owner bonus)": "Pendant l’événement, prévenir les membres quand je suis là (ils reçoivent le bonus)", "Test zone": "Zone de test", "nothing is saved": "rien n’est enregistré", "Only owners see this. Try the whole event now with pretend players: the lobby, the games, the rewards and the owner bonus. Nothing is saved and nobody is told.": "Seuls les propriétaires voient ceci. Essaie tout l’événement avec de faux joueurs : le salon, les jeux, les récompenses et le bonus. Rien n’est enregistré et personne n’est prévenu.", "Test as member": "Tester comme membre", "Test as owner": "Tester comme propriétaire", "As member": "Comme membre", "As owner": "Comme propriétaire", "Before": "Avant", "Live": "En direct", "Over": "Terminé", "Owner is on": "Propriétaire là", "Games full": "Jeux complets", "End test": "Fin du test", "Multiples of": "Multiples de", "Even numbers": "Nombres pairs", "Odd numbers": "Nombres impairs", "Bigger than": "Plus grand que", "Smaller than": "Plus petit que", "Prime numbers": "Nombres premiers", "Square numbers": "Carrés parfaits", "Factors of": "Diviseurs de",'New Year Math Event':'Événement de maths du Nouvel An','No New Year event is planned yet.':'Aucun événement du Nouvel An n’est prévu pour l’instant.','Bridge Run':'Course du pont','Firework Launch':'Lancer de feux d’artifice','Clock Tower Climb':'Montée de l’horloge','Gift Catch':'Pluie de cadeaux','Catch the right gift':'Attrape le bon cadeau','Swipe, tap a side or use the arrow keys':'Glisse, touche un côté ou utilise les flèches','Tap the platform with the answer (or keys 1 to 3)':'Touche la plateforme avec la réponse (ou touches 1 à 3)','Drag left and right or use the arrow keys':'Glisse à gauche et à droite ou utilise les flèches','First, your avatar':'D’abord, ton avatar','This is you in the game. Change anything you like.':'C’est toi dans le jeu. Change ce que tu veux.','Edit avatar':'Modifier l’avatar','Yes!':'Oui !','Great!':'Super !','Perfect!':'Parfait !','Leave':'Quitter','Sound':'Son','New Year theme':'Thème du Nouvel An','Add the event':'Ajouter l’événement','Remove the event':'Retirer l’événement','Remove the New Year event?':'Retirer l’événement du Nouvel An ?','Removed':'Retiré','It starts by itself at midnight on January 1 and ends when that day ends, in each member’s own time zone. You do not need to be online.':'Il commence tout seul à minuit le 1er janvier et finit à la fin de la journée, dans le fuseau horaire de chaque membre. Tu n’as pas besoin d’être en ligne.','Your reward from the New Year event. Yours to keep.':'Ta récompense de l’événement du Nouvel An. À garder.','New Year theme on':'Thème du Nouvel An activé'},'fr');}catch(e){}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot);else boot();
})();
