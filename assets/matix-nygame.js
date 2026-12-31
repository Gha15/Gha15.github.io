/* =====================================================================
   🎆 New Year 3D game (1.2.9, MAT-66): four modes on one three.js engine, with the member's own 3D avatar.
     run    Bridge Run         run over a hanging bridge; at every gap only the planks with the right answer hold, else splash
     rocket Firework Launch    four rockets on their launch pads: launch the one with the right answer, it bursts in the sky
     climb  Clock Tower Climb  jump up the tower, gears and clocks on the wall; every floor is one minute closer to midnight
     catch  Gift Catch         catch the falling gift with the right answer in the basket you carry
     lobby  Sparkle Party      the lobby game (MAT-67, MAT-74): everybody in the room dances on the same floor and grabs the same numbers
     race   Midnight Race      together (MAT-74): up to 8 skaters, every right answer is a push, first at the 2027 arch wins
     ball   Power the Ball     together, as one team: everybody's right answers lift the New Year ball before the time is up
     snow   Snowball Fight     together: every right answer throws a snowball at another player
   Others move smoothly: a player also shares the way it walks, and glide() guesses the place between two messages.
   Chat: ready phrases (SAY), read by everybody in their own language, or a short typed message. Typed text goes through check()
   before it is sent and again before anybody sees it. Nothing is kept. A player can be hidden, and typed messages can be turned off.
   Games played together get opt.net from matix-newyear.js: {me, room, list() -> [{u,cfg,p:[…]}], self(), send([…]), start(), now(), fill(), count()}
   opt.watch = the owner looks at somebody's game (MAT-73): make() gives the questions that player already answered, or null.
   mxNyGame.play(mode, {cfg, year, count, make(i) -> {q,a,opts,lv}, said(q,ok,speed), friends:[{u,cfg}], gold, level, T,
     done(result), quit()}) -> {stop(), state()}
     plaza  the 3D lobby (MAT-72), the whole event is in here: mxNyGame.play('plaza', {cfg, year, cap, people() -> {list:[{u,g,cfg}],
            counts, total}, info() -> {lock, line, top, medal, goals, goal, tip, hot, show}, hunt, found(i), enter(id), open(station), quit(), back(), busy(), active(), note,
            max, boss, first, ready(), edit(), chip}). Stations: rew, top, me (mirror), info, and for owners boss and test.
            On the result: sync() when something changed, note(text), look(cfg)
     The questions are made one by one, so they can get harder or easier (MAT-69). A harder one gives more points.
     result = {score, right, total}; returns null when 3D (WebGL) is not available.
   Everything is drawn in code: no downloads, works offline. No database here (matix-newyear.js saves the score).
   ===================================================================== */
(function(){
'use strict';
var W=window,D=document;
if(W.mxNyGame)return;
var COL=['#fde047','#f472b6','#38bdf8','#a78bfa','#fb923c','#4ade80'],LANE=['#f472b6','#38bdf8','#facc15','#4ade80'];
var MODES={run:{e:'🏃',n:'Bridge Run',d:'Run over the bridge. Only the right planks hold',h:'Swipe, tap a side or use the arrow keys'},
  rocket:{e:'🎆',n:'Firework Launch',d:'Launch the rocket with the right answer',h:'Tap the rocket with the answer (or keys 1 to 4)'},
  climb:{e:'🕛',n:'Clock Tower Climb',d:'Climb the clock tower up to midnight',h:'Tap the platform with the answer (or keys 1 to 3)'},
  catch:{e:'🎁',n:'Gift Catch',d:'Catch the right gift in your basket',h:'Drag left and right or use the arrow keys'},
  lobby:{e:'🪩',n:'Sparkle Party',d:'Dance with your sparkler and grab the right numbers',h:'Hold and drag to run, or use the arrow keys',g:'Run into the numbers that fit the rule. A wrong one costs 2 points'},
  race:{e:'🏁',n:'Midnight Race',d:'Answer to skate. First at the arch wins',h:'Tap the right answer (or keys 1 to 4)',g:'Every right answer pushes you forward. First at the arch wins',m:1},
  ball:{e:'🎇',n:'Power the Ball',d:'One team: lift the ball before midnight',h:'Tap the right answer (or keys 1 to 4)',g:'Every right answer lifts the ball. You win together',m:1},
  snow:{e:'❄️',n:'Snowball Fight',d:'Answer to throw. Tap a player to aim',h:'Tap the right answer (or keys 1 to 4)',g:'Every right answer throws a snowball. Tap a player to aim',m:1},
  plaza:{e:'🎆',n:'Lobby',d:'',h:''}};
/* quick chat: the number of the phrase is sent, so add new ones only at the end */
var SAY=[['👋','Hi!'],['😂','Haha!'],['👍','Good job!'],['🎆','Happy New Year!'],['🤝','Play with me?'],['🏃','Follow me!'],['⏳','Wait for me!'],['🙏','Thank you!'],['✅','Yes!'],['❌','No'],
  ['🪩','Sparkle Party?'],['🏁','Midnight Race?'],['🎇','Power the Ball?'],['❄️','Snowball Fight?'],['🔥','Wow!'],['👋','Bye!']];
var HUBS=['party','race','ball','snow','run','rocket','climb','catch'],PR=7.2,ROUND=10000;
/* the numbers on the party floor: the same for everybody in a room, made from the room name and the clock */
function orbs(room,rd){
  var a=2166136261,t=room+'|'+rd,i,o=[],k;for(i=0;i<t.length;i++){a^=t.charCodeAt(i);a=Math.imul(a,16777619);}a>>>=0;
  function r(){a=(a+0x6D2B79F5)>>>0;var q=a;q=Math.imul(q^(q>>>15),q|1);q^=q+Math.imul(q^(q>>>7),q|61);return ((q^(q>>>14))>>>0)/4294967296;}
  var P=[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97],M=[4,6,9,12,15,16,20,24,25,26,30,36,39,40,42,48,49,52,56,60,64,65,72,81,84,90];
  for(k=0;k<300&&o.length<16;k++){var an=r()*6.283,d=Math.sqrt(r())*(PR-.6),x=Math.cos(an)*d,z=Math.sin(an)*d;if(o.some(function(q){return Math.hypot(q.x-x,q.z-z)<1.9-k*.003;}))continue;
    var w=r(),n=w<.4?1+Math.floor(r()*99):w<.68?P[Math.floor(r()*P.length)]:M[Math.floor(r()*M.length)];o.push({x:x,z:z,n:n});}
  return o;
}
/* ---------- the chat filter: every typed message goes through it twice, before it is sent and again before anybody sees it.
   check(text) -> {ok, t: the text to show, why: 'rude' | 'private' | 'letters'}. When in doubt it says no: the ready messages always work ---------- */
var STRONG=['fuck','fuk','fck','bitch','nigger','nigga','faggot','porn','cunt','motherf','encule','connard','salope','putain','sharmout','charmout','sharmut'];
var RUDE=new RegExp('^(?:'+['f+u+c*k+\\w*','fuk\\w*','fck\\w*','fuq\\w*','phuck\\w*','wtf','stfu','gtfo','ffs','lmfao','mf','sh+i+t+\\w*','bulls?hit\\w*','crap\\w*','bi+t?ch\\w*','biatch','ass','asses','arse\\w*','ass?hole\\w*','jackass','dumbass\\w*','bastards?','cunts?','dick\\w*','cock','cocks','penis\\w*','vagina\\w*','pussy','pussies','boobs?','boobies','tits?','titties','nudes?','naked','sex\\w*','porn\\w*','horny','hentai','rape\\w*','rapist','whore\\w*','hoe','hoes','slut\\w*','fag\\w*','dyke','nigg\\w*','negro','retard\\w*','tard','kys','kms','suicide','suicidal','damn\\w*','hell','piss\\w*','idiots?','stupid\\w*','dumb\\w*','moron\\w*','losers?','ugly','fatty','fatso','die','shut','shutup','sucks?','sucker','trash','noob\\w*','weed','cocaine','drugs?','vape','drunk','nazi\\w*','hitler','terrorist\\w*',
  'putain','merde\\w*','connard\\w*','con','conne','cons','connass\\w*','salop\\w*','encul\\w*','niqu\\w*','ntm','fdp','tg','pute\\w*','batard\\w*','bite','bites','couilles?','chiant\\w*','chier','debile\\w*','cretin\\w*','abruti\\w*','imbecile\\w*','gueule','moche','nul','nulle','creve',
  'put[ao]s?','mierda','pendej\\w*','cabron\\w*','joder','verga','culo','maricon\\w*','gilipollas','idiotas?','estupid\\w*','tont[ao]s?','feo','fea','cono',
  'k+[ou]?s+[ou]?m+[aeiou]\\w*','kos','koss','kess','kiss?ich\\w*','khara\\w*','[sc]harmou?t\\w*','sharmut\\w*','ayr[ei]\\w*','kalb','kelb','hmar','7mar','homar','7omar','manyak\\w*','manyouk\\w*','many[ou]k\\w*','zeb+[iey]?','zib+[iey]?','teez\\w*','tiz[iey]\\w*','nik\\w*','neek\\w*','a7a','5ara','7ayawan','hayawan','gha?bi','8abi','yel3an\\w*','yil3an\\w*','l3an\\w*','ka7be','kahbe','sharm'].join('|')+')$');
var ARUDE=/^(?:و|يا|ال|ب|ل|ف)*(?:كس\S{0,4}|زب|زبي|زبك|طيز\S*|شرموط\S*|شراميط|خرا|خره|خراء|منيك\S*|منيوك\S*|نيك\S*|انيك\S*|ناك|كلب|كلاب|كلبه|حمار|حماره|حمير|حيوان|حيوانه|غبي|غبيه|اغبياء|قحبه|قحاب|عرص|عاهره|لعن\S*|يلعن\S*|احا|تفو|اخرس|اخرسي|موت|موتي|بشع|بشعه|جنس|سكس|عاري|خول|ابن الكلب)$/;
var MEAN=/\b(?:kill (?:you|u|ya|your ?self|ur ?self|him|her|me|my ?self)|hate (?:you|u|ya|him|her|them)|no ?(?:one|body) likes?|go away|go to hell|beat you up|hurt (?:you|u|your ?self|my ?self)|s u c k|je te (?:hais|deteste|tue)|ta gueule|ferme la|te odio|te mato|i am going to (?:kill|hurt)|you are (?:bad|fat|ugly|gay)|ur (?:bad|fat|ugly|gay|mom|mum)|your (?:mom|mum|mother))\b/;
var APPS=/\b(?:snap\w*|sc|insta\w*|ig|whats? ?app\w*|wsp|wtsp|wp|tik ?tok\w*|telegram|tele|discord\w*|disc|face ?book|fb|messenger|you ?tube|yt|twitch|twitter|skype|zoom|teams|signal|viber|kik|omegle|line|wechat|reddit|roblox|gmail|hotmail|yahoo|outlook|icloud|e ?mail\w*|mail|link|links|website|password\w*|passcode|passwd|pass ?word|mot de passe|contrasena|pin code|code|otp|credit card|card number|money)\b/;
var PRIV=/\b(?:phone|my number|your number|ur number|phone number|call me|text me|dm|dms|pm me|add me|address\w*|adresse\w*|direccion|numero|telephone|telefono|tel|street|where (?:do|r|are|is) (?:you|u|ya|ur|your)\w*|where (?:you|u) (?:live|from)|(?:i|we) live|you live|u live|i am from|im from|i m from|real name|last name|full name|surname|your name|ur name|my name|how old|what age|your age|ur age|asl|years old|yrs old|i am \d+|im \d+|i m \d+|my school|your school|ur school|which school|what school|which grade|what grade|my house|your house|my home|your home|home alone|parents? home|alone|meet (?:me|you|u|up|irl)|meet|irl|in real life|come over|come to my|send (?:me )?(?:a )?(?:pic\w*|photo\w*|video\w*|selfie\w*)|pic|pics|photo|photos|selfie\w*|picture of|camera|face ?time|video call|secret|don t tell|dont tell|boy ?friend|girl ?friend|bf|gf|date me|dating|kiss\w*|hot|sexy|love you|marry|hug me|u ?habites|tu habites|habites tu|j habite|ton age|quel age|ton nom|mon nom|ton ecole|mon ecole|ton numero|mon numero|ta photo|rendez ?vous|donde vives|cuantos anos|tu escuela|mi escuela|como te llamas|kam 3omrak|wein sakin\w*|wen sakin\w*|sakin\w*|shu esmak|ra2mak|rakmak|raqmak|ra2mik)\b/;
var APRIV=/(?:رقم|عنوان|ساكن|وين بيتك|بيتك|بيتي|مدرستك|مدرستي|كم عمر|عمرك|شو اسمك|ما اسمك|اسمك|صوره|صورتك|واتس|انستا|سناب|تيك توك|ديسكورد|تلفون|هاتف|ايميل|كلمه السر|باسورد|سر بيننا|لا تخبر|وحدك|نلتقي|نتقابل|لينك|رابط)/;
var NUMW=/\b(?:zero|one|two|three|four|five|six|seven|eight|nine|oh|un|deux|trois|quatre|cinq|sept|huit|neuf|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|wahad|tnen|tlete|arb3a|khamse|sitte|sab3a|tmene|tis3a|واحد|اثنين|تنين|ثلاثه|تلاته|اربعه|خمسه|سته|سبعه|ثمانيه|تمانيه|تسعه|صفر)\b/g;
function check(s){
  var t=String(s==null?'':s);try{t=t.normalize('NFKC');}catch(e){}
  t=t.replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff\u00ad\u034f]/g,'').replace(/\s+/g,' ').trim();
  function no(w){return {ok:false,t:'',why:w};}
  if(!t||t.length>60)return no('letters');
  /* only letters this filter can read, so nobody writes a rude word with look-alike letters */
  if(!/^[\p{Script=Latin}\p{Script=Arabic}\p{N}\p{P}\p{S}\p{M}\p{Extended_Pictographic}\u200d\ufe0f\s]+$/u.test(t))return no('letters');
  if(/[🖕🍆🍑🔞💊🚬🔪🔫🍺🍷🖤]/u.test(t))return no('rude');
  var d=t.replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).toLowerCase();
  d=d.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ı]/g,'i').replace(/ß/g,'ss').replace(/ø/g,'o').replace(/[’'`´]/g,' ');
  /* private: numbers, links, other apps, where you live… */
  if((d.match(/\d/g)||[]).length>5||(d.match(NUMW)||[]).length>4)return no('private');
  if(/@|https?|www|:\/\/|[a-z0-9-]{2,}\s*(?:\.|\bdot\b|\bpoint\b)\s*(?:com|net|org|io|gg|me|co|app|tv|ly|be|fr|lb|uk|us|xyz|link|dev|info|ai)\b/.test(d))return no('private');
  var pl=d.replace(/[^\p{L}\p{N}]+/gu,' ').trim(),le=pl.replace(/[0-9]/g,function(c){return {0:'o',1:'i',3:'e',4:'a',5:'s',7:'t',8:'b',9:'g'}[c]||c;}),sy=d.replace(/\$/g,'s').replace(/!(?=\p{L})/gu,'i').replace(/[€£]/g,'e').replace(/(\p{L})[*#_.\-~+]+(?=\p{L})/gu,'$1').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  var v=[pl,le,sy].reduce(function(a,x){a.push(x,x.replace(/(.)\1{2,}/g,'$1'),x.replace(/(.)\1{2,}/g,'$1$1'));return a;},[]),i,k;
  /* a star or sign in the middle of a word hides something */
  if(/\p{L}[*#$%]+\p{L}/u.test(d)&&!/\d/.test(d))return no('rude');
  for(i=0;i<v.length;i++){
    var x=v[i],w=x.split(' '),one='';
    for(k=0;k<=w.length;k++){var q=w[k]||'';if(q.length===1){one+=q;continue;}if(one.length>2&&(RUDE.test(one)||STRONG.some(function(z){return one.indexOf(z)>-1;})))return no('rude');one='';if(q&&(RUDE.test(q)||ARUDE.test(q)))return no('rude');}
    if(MEAN.test(x))return no('rude');
    var j=x.replace(/ /g,'').replace(/(.)\1+/g,'$1');if(STRONG.some(function(z){return j.indexOf(z.replace(/(.)\1+/g,'$1'))>-1;}))return no('rude');
    if(APPS.test(x)||PRIV.test(x)||APRIV.test(x))return no('private');
  }
  return {ok:true,t:t,why:''};
}
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function rnd(a,b){return a+Math.random()*(b-a);}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function ease(t){return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;}

var css=D.createElement('style');
css.textContent='.nyg{position:fixed;inset:0;z-index:100010;background:#0b0724;color:#fff;overflow:hidden;font-family:inherit;touch-action:none;-webkit-user-select:none;user-select:none}'
 +'.nyg canvas{position:absolute;inset:0;width:100%;height:100%;display:block}'
 +'.nyg-top{position:absolute;left:0;right:0;top:0;padding:calc(10px + env(safe-area-inset-top,0px)) calc(12px + env(safe-area-inset-right,0px)) 0 calc(12px + env(safe-area-inset-left,0px));pointer-events:none}'
 +'.nyg-row{display:flex;align-items:center;gap:8px}.nyg-row button{pointer-events:auto;width:44px;height:44px;border:0;border-radius:50%;background:rgba(15,10,42,.6);color:#fff;font:inherit;font-size:1.1rem;font-weight:900;cursor:pointer}'
 +'.nyg-dots{flex:1;display:flex;gap:5px;justify-content:center}.nyg-dots i{width:100%;max-width:34px;height:8px;border-radius:9px;background:rgba(255,255,255,.25)}.nyg-dots i.ok{background:#4ade80}.nyg-dots i.no{background:#f87171}.nyg-dots i.on{background:#fde047}'
 +'.nyg-sc{min-width:64px;text-align:right;font-weight:900;font-size:1.15rem;font-variant-numeric:tabular-nums;text-shadow:0 2px 6px rgba(0,0,0,.6)}'
 +'.nyg-q{margin:10px auto 0;max-width:640px;padding:12px 18px;border-radius:20px;text-align:center;font-weight:900;font-size:clamp(1.35rem,6vw,2.1rem);line-height:1.25;background:rgba(15,10,42,.72);border:2px solid rgba(253,224,71,.65);box-shadow:0 8px 30px rgba(0,0,0,.35)}.nyg-q.long{font-size:clamp(1rem,4.2vw,1.35rem)}.nyg-q:empty{display:none}'
 +'.nyg-bar{max-width:640px;height:6px;margin:8px auto 0;border-radius:9px;background:rgba(255,255,255,.18);overflow:hidden}.nyg-bar i{display:block;height:100%;width:100%;background:#fde047;transform-origin:left}'
 +'.nyg-big{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:20px;pointer-events:none;font-weight:900;font-size:clamp(3rem,16vw,6.5rem);color:#fde047;text-shadow:0 0 30px rgba(244,114,182,.9),0 6px 0 rgba(0,0,0,.35)}.nyg.end .nyg-bar{display:none}.nyg.hub .nyg-bar{display:none}.nyg.hub .nyg-sc{white-space:nowrap}.nyg.hub .nyg-q{margin:8px auto 0;max-width:min(640px,calc(100% - 124px));border-width:1px}.nyg-bot{position:absolute;left:0;right:0;bottom:0;display:flex;flex-direction:column;gap:12px;padding:0 calc(14px + env(safe-area-inset-right,0px)) calc(14px + env(safe-area-inset-bottom,0px)) calc(14px + env(safe-area-inset-left,0px));pointer-events:none}.nyg-hub{display:flex;gap:10px;justify-content:center}.nyg-hub button{pointer-events:auto;flex:1;max-width:96px;min-height:58px;border:2px solid rgba(253,224,71,.5);border-radius:18px;background:rgba(15,10,42,.78);color:#fff;font:inherit;font-weight:800;padding:4px 2px;cursor:pointer}.nyg-hub span{display:block;font-size:1.45rem;line-height:1.3}.nyg-hub small{display:block;font-size:.72rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nyg-hub button{min-width:0}.nyg-ans{position:absolute;left:0;right:0;bottom:0;margin:0 auto;max-width:680px;display:grid;grid-template-columns:1fr 1fr;gap:9px;padding:10px 12px calc(14px + env(safe-area-inset-bottom,0px))}.nyg-ans button{min-height:62px;border:3px solid;border-radius:20px;background:rgba(15,10,42,.85);color:#fff;font:inherit;font-weight:900;font-size:clamp(1.4rem,6.5vw,2rem);cursor:pointer;touch-action:manipulation}.nyg-ans button.ok{background:#15803d}.nyg-ans button.no{background:#991b1b}.nyg-ans.off button{opacity:.55}.nyg-ans.mv{grid-template-columns:repeat(4,1fr);max-width:420px}.nyg-ans.mv button{min-height:54px;border-color:rgba(253,224,71,.6);font-size:1.5rem}@media(min-aspect-ratio:1/1){.nyg-ans{grid-template-columns:repeat(4,1fr)}}.nyg-board{max-width:640px;margin:8px auto 0;text-align:center;font-weight:800;text-shadow:0 2px 6px #000}.nyg-board u{display:block;height:14px;border-radius:9px;background:rgba(255,255,255,.2);overflow:hidden;margin-top:4px}.nyg-board u i{display:block;height:100%;background:linear-gradient(90deg,#f472b6,#fde047)}.nyg-big{justify-content:flex-start;padding-top:23vh}.nyg-ops{display:flex;gap:8px;justify-content:center;max-width:640px;margin:8px auto 0}.nyg-ops b{flex:1;padding:6px 4px;border-radius:14px;text-align:center;font-size:clamp(1.1rem,5vw,1.5rem);background:rgba(15,10,42,.72);border:3px solid}.nyg-big small{font-size:clamp(1rem,4.4vw,1.4rem);color:#fff;text-shadow:0 2px 8px #000}'
 +'.nyg-col{position:absolute;right:calc(12px + env(safe-area-inset-right,0px));top:calc(66px + env(safe-area-inset-top,0px));display:flex;flex-direction:column;gap:12px}.nyg-col button{width:50px;height:50px;border:2px solid rgba(253,224,71,.5);border-radius:50%;background:rgba(15,10,42,.78);font-size:1.3rem;line-height:1;cursor:pointer;color:#fff;padding:0}@media(max-height:560px){.nyg-col{top:calc(62px + env(safe-area-inset-top,0px));flex-wrap:wrap-reverse;max-height:calc(100vh - 150px)}}'
 +'.nyg-goal{display:flex;gap:10px;justify-content:center;align-items:center;pointer-events:none}.nyg-goal button{pointer-events:auto;border:2px solid rgba(253,224,71,.6);border-radius:99px;background:rgba(15,10,42,.82);color:#fff;font:inherit;font-weight:800;cursor:pointer;min-height:46px}.nyg-goal .ow{min-height:50px;padding:4px 20px;font-size:1rem;white-space:nowrap;background:#fde047;border-color:#fde047;color:#3b0764}.nyg-goal .fw{width:50px;height:50px;padding:0;font-size:1.3rem;flex:none}.nyg-goal .nx{padding:5px 16px;min-width:0;max-width:420px;text-align:start;font-size:.92rem}.nyg-goal .nx u{display:block;height:6px;margin-top:4px;border-radius:9px;background:rgba(255,255,255,.2);overflow:hidden}.nyg-goal .nx i{display:block;height:100%;background:#fde047}.nyg.mir .nyg-goal{display:none}'
  /* phones held upright: the games in two rows of four, the owner's buttons in a row of their own, and the test zone inside the owner panel (MAT-76) */
 +'@media(max-width:679px) and (orientation:portrait){.nyg-hub{display:grid;grid-template-columns:repeat(4,1fr)}.nyg-hub button{max-width:none;min-height:60px}.nyg-goal{flex-wrap:wrap}.nyg-goal .ow{flex:1 1 calc(50% - 5px);padding:4px 8px}.nyg-goal .nx{flex:0 1 auto;max-width:calc(100% - 60px)}.nyg-col [data-st=test]{display:none}}@media(max-width:679px) and (max-height:640px) and (orientation:portrait){.nyg-col{gap:8px}.nyg-col button{width:46px;height:46px}.nyg-hub{gap:8px}.nyg-hub button{min-height:50px}.nyg-hub span{font-size:1.2rem}}'
  /* short screens: keep the avatar in the middle free */
 +'@media(max-width:679px) and (max-height:740px) and (orientation:portrait){.nyg-goal.own{flex-wrap:nowrap}.nyg-goal.own .ow{flex:1 1 0}.nyg-goal.own .nx{display:none!important}.nyg-goal.own+.nyg-hub{gap:8px}.nyg-goal.own+.nyg-hub button{min-height:50px;padding:2px}.nyg-goal.own+.nyg-hub span{font-size:1.2rem}}@media(min-height:561px) and (max-height:740px) and (orientation:landscape){.nyg-goal{justify-content:flex-start}.nyg-goal.own .nx{margin-left:auto}}@media(max-height:560px) and (orientation:landscape){.nyg-goal{justify-content:flex-start}.nyg-goal .nx{max-width:min(230px,30vw)}.nyg-goal.own .nx,.nyg-col [data-st=test]{display:none!important}.nyg.hub .nyg-q{max-width:min(640px,calc(100% - 270px))}}'
 +'.nyg-mir{display:none;position:absolute;left:0;right:0;bottom:0;padding:16px 16px calc(20px + env(safe-area-inset-bottom,0px));text-align:center;background:linear-gradient(transparent,rgba(11,7,36,.92) 45%)}.nyg-mir b{font-size:1.5rem}.nyg-mir p{margin:4px 0 12px;font-weight:600}.nyg-mir div{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}.nyg-mir button{min-height:50px;padding:8px 20px;border:0;border-radius:99px;font:inherit;font-weight:900;cursor:pointer;background:rgba(255,255,255,.18);color:#fff}.nyg-mir button.y{background:#fde047;color:#3b0764}.nyg.mir .nyg-mir{display:block}.nyg.mir .nyg-hub,.nyg.mir .nyg-col,.nyg.mir .nyg-q{display:none}'
 +'.nyg-dots .nyg-chip{width:auto;height:44px;border-radius:99px;padding:0 14px;background:#fde047;color:#3b0764;font-size:.95rem;white-space:nowrap}'
 +'.nyg-msg{position:absolute;left:0;right:0;top:44%;text-align:center;font-weight:900;font-size:clamp(1.6rem,8vw,3rem);pointer-events:none;opacity:0;text-shadow:0 3px 14px rgba(0,0,0,.8)}.nyg-msg.go{animation:nygPop 1.1s ease-out}@keyframes nygPop{0%{opacity:0;transform:scale(.5)}20%{opacity:1;transform:scale(1.15)}70%{opacity:1;transform:scale(1)}100%{opacity:0;transform:translateY(-40px)}}';
css.textContent+='.nyg-tip{max-width:640px;margin:8px auto 0;text-align:center;font-weight:700;font-size:.95rem;text-shadow:0 2px 6px #000}'
 +'.nyg-log{position:absolute;left:calc(12px + env(safe-area-inset-left,0px));top:36%;max-width:min(300px,56vw);display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:none}.nyg-log div{padding:5px 12px;border-radius:14px;background:rgba(15,10,42,.78);font-weight:700;font-size:.9rem;overflow-wrap:anywhere}.nyg-log b{color:#fde047}'
 +'.nyg-chat{position:absolute;left:0;right:0;bottom:0;z-index:3;margin:0 auto;max-width:680px;padding:12px 12px calc(14px + env(safe-area-inset-bottom,0px));display:grid;grid-template-columns:1fr 1fr;gap:8px;background:rgba(15,10,42,.96);border-radius:20px 20px 0 0}.nyg-chat[hidden]{display:none}.nyg-chat button{min-height:44px;padding:4px 10px;border:2px solid rgba(253,224,71,.5);border-radius:14px;background:rgba(255,255,255,.08);color:#fff;font:inherit;font-weight:800;font-size:.95rem;cursor:pointer;touch-action:manipulation}@media(min-aspect-ratio:1/1){.nyg-chat{grid-template-columns:repeat(4,1fr)}}'
 +'.nyg-chat form,.nyg-chat p,.nyg-chat .ho{grid-column:1/-1;margin:0}.nyg-chat form{display:flex;gap:8px}.nyg-chat input{flex:1;min-width:0;min-height:46px;padding:8px 14px;border:2px solid #fde047;border-radius:14px;background:#fff;color:#1e1b4b;font:inherit;font-size:16px;font-weight:700;-webkit-user-select:text;user-select:text;touch-action:auto}.nyg-chat form button{background:#fde047;color:#3b0764;border-color:#fde047;padding:4px 18px}.nyg-chat p{font-size:.88rem;font-weight:700;color:#fecaca;text-align:center}.nyg-chat p:empty{display:none}.nyg-chat .ho{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}.nyg-chat .ho button{font-size:.82rem;border-color:rgba(255,255,255,.3)}.nyg-chat.typing [data-c],.nyg-chat.typing .ho{display:none}.nyg-chat.off form{display:none}';
D.head.appendChild(css);

/* ---------- small sounds, made on the spot (the 🔊 button turns them off) ---------- */
var AC=null;
function soundOn(){try{return localStorage.getItem('mx_ny_sound')!=='off';}catch(e){return true;}}
function snd(kind){
  if(!soundOn())return;
  try{
    AC=AC||new (W.AudioContext||W.webkitAudioContext)();if(AC.state==='suspended')AC.resume();
    var t=AC.currentTime,g=AC.createGain();g.connect(AC.destination);
    if(kind==='boom'){
      var n=AC.createBufferSource(),b=AC.createBuffer(1,AC.sampleRate*.7,AC.sampleRate),d=b.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);
      var f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=700;n.buffer=b;n.connect(f);f.connect(g);g.gain.value=.35;n.start(t);return;
    }
    (kind==='ok'?[660,880,1175]:kind==='no'?[220,165]:kind==='star'?[1320]:[520]).forEach(function(hz,i){
      var o=AC.createOscillator(),k=AC.createGain();o.type=kind==='no'?'triangle':'sine';o.frequency.value=hz;o.connect(k);k.connect(g);
      k.gain.setValueAtTime(.0001,t+i*.08);k.gain.exponentialRampToValueAtTime(.16,t+i*.08+.01);k.gain.exponentialRampToValueAtTime(.0001,t+i*.08+.24);o.start(t+i*.08);o.stop(t+i*.08+.26);});
  }catch(e){}
}

/* =====================================================================
   the engine
   ===================================================================== */
function play(mode,opt){
  var TH=W.THREE,A3=W.mxAvatar3D,T=opt.T||function(s){return s;};
  if(!TH||!A3||!MODES[mode])return null;
  var r;
  try{r=new TH.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(e){return null;}
  var Q=[],HUB=mode==='plaza',NET=opt.net||null,WATCH=!!opt.watch,N=mode==='lobby'||HUB||MODES[mode].m?0:(opt.count||8),year=opt.year,still=D.body.classList.contains('no-motion');
  var box=D.createElement('div');box.className='nyg';box.id='nyGame';box.setAttribute('role','application');box.setAttribute('aria-label',T(MODES[mode].n));
  box.innerHTML='<div class="nyg-top"><div class="nyg-row"><button type="button" class="nyg-x" aria-label="'+E(T('Leave'))+'">✕</button><div class="nyg-dots">'+new Array(N+1).join('<i></i>')+'</div><div class="nyg-sc">⭐ 0</div>'+((NET||HUB)&&!WATCH?'<button type="button" class="nyg-c" aria-expanded="false" aria-label="'+E(T('Quick chat'))+'" title="'+E(T('Quick chat'))+'">💬</button>':'')+'<button type="button" class="nyg-s" aria-label="'+E(T('Sound'))+'">'+(soundOn()?'🔊':'🔇')+'</button></div>'
    +'<div class="nyg-q" aria-live="polite"></div><div class="nyg-ops"></div><div class="nyg-bar"><i></i></div><div class="nyg-board"></div><div class="nyg-tip"></div></div><div class="nyg-log" aria-live="polite"></div><div class="nyg-msg"></div><div class="nyg-big"></div>';
  if(HUB){box.classList.add('hub');var bar=D.createElement('div');bar.className='nyg-hub';bar.innerHTML=HUBS.map(function(g){var m=MODES[g==='party'?'lobby':g];return '<button type="button" data-hub="'+g+'" aria-label="'+E(T(m.n))+'"><span>'+m.e+'</span><small>0</small></button>';}).join('');var bot=D.createElement('div');bot.className='nyg-bot';box.appendChild(bot);
    var col=D.createElement('div');col.className='nyg-col';col.innerHTML=[['rew','🎁','Rewards'],['top','🏆','Leaderboard'],['me','🎨','Your avatar'],['info','ℹ️','How it works']].concat(opt.boss?[['boss','👑','Owner'],['test','🧪','Test zone']]:[]).map(function(b){return '<button type="button" data-st="'+b[0]+'" aria-label="'+E(T(b[2]))+'" title="'+E(T(b[2]))+'">'+b[1]+'</button>';}).join('');box.appendChild(col);
    var gp=D.createElement('div');gp.className='nyg-goal'+(opt.tools?' own':'');gp.innerHTML=(opt.tools?'<button type="button" class="ow" data-ow="watch">👀 '+E(T('Watch'))+'</button><button type="button" class="ow" data-ow="gift">🎁 '+E(T('Gift'))+'</button>':'')+'<button type="button" class="fw" aria-label="'+E(T('Launch a firework'))+'">🎆</button><button type="button" class="nx" style="display:none"></button>';bot.appendChild(gp);bot.appendChild(bar);gp.querySelectorAll('[data-ow]').forEach(function(b){b.onclick=function(){opt.open(b.dataset.ow);};});
    var mir=D.createElement('div');mir.className='nyg-mir';mir.innerHTML='<b></b><p>'+E(T('This is you in the game. Change anything you like.'))+'</p><div><button type="button" class="y">✓ <span></span></button><button type="button" class="e">🎨 '+E(T('Edit avatar'))+'</button></div>';box.appendChild(mir);
    if(opt.chip){var chp=D.createElement('button');chp.type='button';chp.className='nyg-chip';chp.textContent=opt.chip;chp.onclick=function(){opt.open('test');};box.querySelector('.nyg-dots').appendChild(chp);}}
  box.insertBefore(r.domElement,box.firstChild);D.body.appendChild(box);
  var el=function(c){return box.querySelector(c);},hq=el('.nyg-q'),hb=el('.nyg-bar i'),hs=el('.nyg-sc'),hm=el('.nyg-msg'),big=el('.nyg-big'),dots=box.querySelectorAll('.nyg-dots i');
  var sc=new TH.Scene(),cam=new TH.PerspectiveCamera(55,1,.1,420),look=new TH.Vector3(),time=0,alive=true,raf=0,DPR=Math.min(2,W.devicePixelRatio||1);
  r.setPixelRatio(DPR);r.shadowMap.enabled=true;r.shadowMap.type=TH.PCFSoftShadowMap;
  sc.fog=new TH.Fog(0x1a0f45,45,190);

  /* ---- drawing helpers ---- */
  function canvas(w,h,f){var c=D.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c;}
  function tex(w,h,f){var t=new TH.CanvasTexture(canvas(w,h,f));t.anisotropy=4;return t;}
  var GLOW=tex(64,64,function(x){var g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.25,'rgba(255,255,255,.75)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);});
  function std(c,o){return new TH.MeshStandardMaterial(Object.assign({color:c,roughness:.5},o||{}));}
  function lit(c,k){return std(c,{emissive:c,emissiveIntensity:k||.6});}
  function msh(g,m,x,y,z,p){var o=new TH.Mesh(g,m);o.position.set(x||0,y||0,z||0);(p||sc).add(o);return o;}
  function halo(c,s,x,y,z,p,op){var o=new TH.Sprite(new TH.SpriteMaterial({map:GLOW,color:c,transparent:true,opacity:op||.6,blending:TH.AdditiveBlending,depthWrite:false,fog:false}));o.scale.set(s,s,1);o.position.set(x,y,z);(p||sc).add(o);return o;}
  function rrect(x,a,b,w,h,q){x.beginPath();x.moveTo(a+q,b);x.arcTo(a+w,b,a+w,b+h,q);x.arcTo(a+w,b+h,a,b+h,q);x.arcTo(a,b+h,a,b,q);x.arcTo(a,b,a+w,b,q);x.closePath();}
  function numTex(txt,c){return tex(256,160,function(x){rrect(x,8,8,240,144,40);x.fillStyle='rgba(20,12,54,.88)';x.fill();x.lineWidth=10;x.strokeStyle=c;x.stroke();
    x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';var s=String(txt),z=s.length>4?72:s.length>3?86:104;x.font='900 '+z+'px system-ui,-apple-system,Roboto,sans-serif';x.fillText(s,128,86);});}
  function tag(txt,c,w){var s=new TH.Sprite(new TH.SpriteMaterial({map:numTex(txt,c),transparent:true,depthWrite:false,fog:false}));s.scale.set(w,w*.625,1);s.renderOrder=5;return s;}
  function neon(txt,c,w){var o=new TH.Mesh(new TH.PlaneGeometry(w,w*.4),new TH.MeshBasicMaterial({transparent:true,depthWrite:false,fog:false,side:TH.DoubleSide,map:tex(512,205,function(x){x.font='900 170px system-ui,-apple-system,Roboto,sans-serif';x.textAlign='center';x.textBaseline='middle';x.shadowColor=c;x.shadowBlur=36;x.lineWidth=12;x.strokeStyle=c;x.strokeText(txt,256,108);x.shadowBlur=14;x.lineWidth=4;x.strokeStyle='#fff';x.strokeText(txt,256,108);})}));o.name='yr';return o;}

  /* ---- particles: fireworks in the sky and sparks near the player. Each one follows a closed formula. ---- */
  function particles(max,size){
    var g=new TH.BufferGeometry(),P=new Float32Array(max*3),C=new Float32Array(max*3),a=[],next=0;
    g.setAttribute('position',new TH.BufferAttribute(P,3));g.setAttribute('color',new TH.BufferAttribute(C,3));
    var o=new TH.Points(g,new TH.PointsMaterial({size:size,map:GLOW,vertexColors:true,transparent:true,blending:TH.AdditiveBlending,depthWrite:false,fog:false}));o.frustumCulled=false;sc.add(o);
    var tc=new TH.Color();
    return {o:o,geo:g,
      add:function(x,y,z,vx,vy,vz,col,life,gr){tc.set(col);a[next]={x:x,y:y,z:z,vx:vx,vy:vy,vz:vz,r:tc.r,g:tc.g,b:tc.b,t:0,l:life,k:2.2,gr:gr};next=(next+1)%max;},
      step:function(dt){for(var i=0;i<a.length;i++){var p=a[i];if(!p)continue;p.t+=dt;var j=i*3;if(p.t>p.l){C[j]=C[j+1]=C[j+2]=0;a[i]=null;continue;}
          var e=(1-Math.exp(-p.k*p.t))/p.k,f=Math.pow(1-p.t/p.l,1.4)*(p.t>p.l*.55?.6+Math.random()*.4:1);
          P[j]=p.x+p.vx*e;P[j+1]=p.y+p.vy*e-p.gr*p.t*p.t;P[j+2]=p.z+p.vz*e;C[j]=p.r*f;C[j+1]=p.g*f;C[j+2]=p.b*f;}
        g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;}};
  }
  var sky=particles(2600,1.5),near=particles(500,.32);
  function firework(x,y,z,s,c){
    s=s||1;c=c||COL[Math.floor(Math.random()*COL.length)];var c2=COL[Math.floor(Math.random()*COL.length)],kind=Math.floor(Math.random()*3),n=kind===1?70:130;
    for(var i=0;i<n;i++){
      var u=Math.random()*2-1,a=Math.random()*Math.PI*2,q=Math.sqrt(1-u*u),v=(kind===2?rnd(9,17):rnd(14,17))*s;
      if(kind===1){a=i/n*Math.PI*2;u=Math.sin(a)*.35;q=1;}
      sky.add(x,y,z,Math.cos(a)*q*v,u*v+(kind===1?Math.sin(a)*v*.7:0),Math.sin(a)*q*v,i%4===0?'#ffffff':(i%2?c:c2),rnd(1.3,2.3)*(kind===2?1.25:1),kind===2?1.9:1.1);
    }
  }
  /* the year, written in the sky with sparks */
  function writeSky(txt,x,y,z,w){
    var c=canvas(160,56,function(k){k.fillStyle='#fff';k.font='900 54px system-ui,sans-serif';k.textAlign='center';k.textBaseline='middle';k.fillText(txt,80,30);}).getContext('2d').getImageData(0,0,160,56).data,pts=[];
    for(var j=0;j<56;j+=2)for(var i=0;i<160;i+=2)if(c[(j*160+i)*4+3]>128)pts.push([i-80,28-j]);
    pts.forEach(function(p,i){sky.add(x,y,z,p[0]/160*w*2.2,p[1]/160*w*2.2,0,i%3?'#fde047':'#f472b6',rnd(3.4,4.4),.05);});
  }
  function sparks(x,y,z,c,n,v){for(var i=0;i<n;i++)near.add(x,y,z,rnd(-v,v),rnd(0,v*1.3),rnd(-v,v),c||COL[i%COL.length],rnd(.5,1.1),2.4);}

  /* ---- the night: sky, stars, moon, a lit city, water ---- */
  msh(new TH.SphereGeometry(300,32,20),new TH.MeshBasicMaterial({side:TH.BackSide,fog:false,depthWrite:false,map:tex(8,512,function(x,w,h){var g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#070420');g.addColorStop(.3,'#160b46');g.addColorStop(.44,'#4a1d86');g.addColorStop(.505,'#c0407f');g.addColorStop(.53,'#2a1458');g.addColorStop(1,'#0b0724');x.fillStyle=g;x.fillRect(0,0,w,h);})}));
  (function(){var g=new TH.BufferGeometry(),p=[];for(var i=0;i<700;i++){var a=Math.random()*Math.PI*2,u=rnd(.12,.98),q=Math.sqrt(1-u*u);p.push(Math.cos(a)*q*270,u*270,Math.sin(a)*q*270);}
    g.setAttribute('position',new TH.Float32BufferAttribute(p,3));sc.add(new TH.Points(g,new TH.PointsMaterial({size:2.1,map:GLOW,transparent:true,opacity:.9,depthWrite:false,fog:false})));})();
  halo('#fff7d6',70,-70,92,-210,sc,.55);msh(new TH.SphereGeometry(11,32,24),new TH.MeshBasicMaterial({color:0xfff6d8,fog:false}),-70,92,-210);
  var WIN=[0,1,2].map(function(k){return tex(64,128,function(x){x.fillStyle=['#1b1440','#141c44','#24123f'][k];x.fillRect(0,0,64,128);for(var j=0;j<15;j++)for(var i=0;i<6;i++){if(Math.random()<.42)continue;x.fillStyle=['#ffd98a','#ffefc2','#8fd3ff','#ffb1da'][Math.floor(Math.random()*4)];x.globalAlpha=rnd(.45,1);x.fillRect(5+i*10,5+j*8,5,4);}x.globalAlpha=1;});});
  function city(spots,parent){   /* spots: [x, z, width, height] */
    var out=[],bg=new TH.BoxGeometry(1,1,1),m4=new TH.Matrix4(),tc=new TH.Color();bg.translate(0,.5,0);
    WIN.forEach(function(t,k){var s=spots.filter(function(_,i){return i%3===k;}),im=new TH.InstancedMesh(bg,new TH.MeshBasicMaterial({map:t}),s.length);
      s.forEach(function(b,i){m4.makeScale(b[2],b[3],b[2]);m4.setPosition(b[0],0,b[1]);im.setMatrixAt(i,m4);im.setColorAt(i,tc.setHSL(rnd(.6,.95),.35,rnd(.65,.95)));});
      im.frustumCulled=false;(parent||sc).add(im);out.push(im);});
    return out;
  }
  function skyline(z,n,spread,h){h=h||0;var s=[];for(var i=0;i<n;i++)s.push([(i/(n-1)-.5)*spread+rnd(-3,3),z+rnd(-14,14),rnd(7,13),rnd(12,48)*(Math.abs(i/(n-1)-.5)<.09?.45:1)]);
    var up=new TH.Group(),down=new TH.Group();city(s,up);sc.add(up);
    up.children.forEach(function(c){var k=new TH.InstancedMesh(c.geometry,new TH.MeshBasicMaterial({map:c.material.map,side:TH.BackSide,color:0x8877bb}),c.count);k.instanceMatrix=c.instanceMatrix;k.instanceColor=c.instanceColor;k.frustumCulled=false;down.add(k);});
    down.scale.y=-1;down.position.y=-1.2+h;up.position.y=-.6+h;sc.add(down);}   /* the city again, upside down: its reflection */
  var wave=tex(256,256,function(x){x.clearRect(0,0,256,256);for(var i=0;i<130;i++){x.fillStyle=['rgba(255,255,255,.16)','rgba(192,132,252,.2)','rgba(56,189,248,.16)'][i%3];x.fillRect(rnd(0,256),rnd(0,256),rnd(14,70),2);}});wave.wrapS=wave.wrapT=TH.RepeatWrapping;wave.repeat.set(26,26);
  function water(h){h=h||0;var a=msh(new TH.PlaneGeometry(600,600),new TH.MeshBasicMaterial({color:0x140b3c,transparent:true,opacity:.72}),0,-.6+h,0);a.rotation.x=-Math.PI/2;
    var b=msh(new TH.PlaneGeometry(600,600),new TH.MeshBasicMaterial({map:wave,transparent:true,depthWrite:false}),0,-.55+h,0);b.rotation.x=-Math.PI/2;
    var m=new TH.Points(sky.geo,sky.o.material.clone());m.material.opacity=.35;m.scale.y=-1;m.position.y=-1.2+2*h;m.frustumCulled=false;sc.add(m);}
  function lightsLine(a,b,sag,n,p){var im=new TH.InstancedMesh(new TH.SphereGeometry(.09,10,8),new TH.MeshBasicMaterial({color:0xffffff}),n),m4=new TH.Matrix4(),tc=new TH.Color(),pts=[];
    for(var i=0;i<n;i++){var t=i/(n-1),v=new TH.Vector3(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-Math.sin(t*Math.PI)*sag,a[2]+(b[2]-a[2])*t);pts.push(v);m4.makeTranslation(v.x,v.y-.1,v.z);im.setMatrixAt(i,m4);im.setColorAt(i,tc.set(COL[i%COL.length]));}
    (p||sc).add(im);(p||sc).add(new TH.Line(new TH.BufferGeometry().setFromPoints(pts),new TH.LineBasicMaterial({color:0x2b2150})));}
  function clockFace(R,p,x,y,z){var g=new TH.Group();g.position.set(x,y,z);p.add(g);
    msh(new TH.CircleGeometry(R,48),new TH.MeshBasicMaterial({fog:false,map:tex(256,256,function(c){c.fillStyle='#fff3cf';c.fillRect(0,0,256,256);c.translate(128,128);c.fillStyle='#3b1d6e';for(var i=0;i<12;i++){c.save();c.rotate(i*Math.PI/6);c.fillRect(-5,-118,10,i%3?18:32);c.restore();}})}),0,0,0,g);
    msh(new TH.TorusGeometry(R,R*.07,12,48),std('#f5b301',{metalness:.7,roughness:.3}),0,0,0,g);
    var h=new TH.Group(),m=new TH.Group();msh(new TH.BoxGeometry(R*.09,R*.55,.05),std('#3b1d6e'),0,R*.25,.06,h);msh(new TH.BoxGeometry(R*.06,R*.8,.05),std('#be185d'),0,R*.37,.1,m);g.add(h);g.add(m);h.rotation.z=.06;m.rotation.z=.6;halo('#ffe9a8',R*3.4,0,0,.2,g,.35);return {h:h,m:m};}
  function gift(s,c,c2){var g=new TH.Group(),a=std(c,{roughness:.35}),b=std(c2,{roughness:.3,metalness:.2});msh(new TH.BoxGeometry(s,s,s),a,0,0,0,g);msh(new TH.BoxGeometry(s*1.12,s*.2,s*1.12),a,0,s*.5,0,g);msh(new TH.BoxGeometry(s*.2,s*1.22,s*1.14),b,0,.03,0,g);msh(new TH.BoxGeometry(s*1.14,s*1.22,s*.2),b,0,.03,0,g);
    [-1,1].forEach(function(k){var t=msh(new TH.TorusGeometry(s*.2,s*.06,8,20),b,k*s*.2,s*.75,0,g);t.rotation.y=k*.5;});return g;}

  function gear(R,n,c,p,x,y,z){var g=new TH.Group(),m=std(c,{metalness:.65,roughness:.35});g.position.set(x,y,z);msh(new TH.TorusGeometry(R,R*.2,8,32),m,0,0,0,g);msh(new TH.CylinderGeometry(R*.24,R*.24,.24,16),m,0,0,0,g).rotation.x=Math.PI/2;
    for(var i=0;i<n;i++){var a=i/n*Math.PI*2,t=msh(new TH.BoxGeometry(R*.34,R*.3,.22),m,Math.cos(a)*R*1.24,Math.sin(a)*R*1.24,0,g);t.rotation.z=a;}for(i=0;i<3;i++)msh(new TH.BoxGeometry(R*2,R*.13,.14),m,0,0,0,g).rotation.z=i*Math.PI/3;p.add(g);return g;}

  /* ---- lights and the player ---- */
  sc.add(new TH.HemisphereLight(0xe5dcff,0x4b3a86,.95));
  var sun=new TH.DirectionalLight(0xfff0dc,.95);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.radius=5;var sd=sun.shadow.camera;sd.left=sd.bottom=-4;sd.right=sd.top=4;sd.near=.5;sd.far=24;sc.add(sun);sc.add(sun.target);
  var rim=new TH.DirectionalLight(0x9d7bff,.7);rim.position.set(-4,5,-8);sc.add(rim);
  var hero=new TH.Group(),body=A3.build(opt.cfg),U=body.userData;hero.add(body);sc.add(hero);
  var H={run:0,hop:0,cheer:0,sad:0,face:0};   /* how much of each pose is on */
  function pose(dt){
    var s=time*11,run=H.run;
    body.position.y=run?Math.abs(Math.sin(s))*.13*run:Math.abs(Math.sin(time*2.2))*.03;
    body.rotation.x=run*.12-H.sad*.12;body.rotation.z=H.sad*Math.sin(time*26)*.07;
    (U.legs||[]).forEach(function(l,i){l.rotation.x=(i?1:-1)*Math.sin(s)*.95*run+(H.hop?(i?-.7:.35):0);});
    (U.arms||[]).forEach(function(a){var k=a.userData.side,c=H.cheer||H.hop*.8;a.rotation.z=k*(a.userData.hold+Math.sin(time*2)*.03+c*2.3);a.rotation.x=k*Math.sin(s)*.8*run+(c?Math.sin(time*14)*.15:0);});
    if(U.head)U.head.rotation.z=Math.sin(time*1.6)*.04+H.cheer*Math.sin(time*9)*.08;
    var bl=(time%3.6)<.13?.12:1;(U.eyes||[]).forEach(function(e){e.scale.y=bl;});
    H.cheer=Math.max(0,H.cheer-dt*.9);H.sad=Math.max(0,H.sad-dt*1.4);
    var d=H.face-body.rotation.y;body.rotation.y+=d*Math.min(1,dt*8);
    sun.position.set(hero.position.x+3,hero.position.y+7,hero.position.z+6);sun.target.position.copy(hero.position);
  }
  function dress(cfg){hero.remove(body);body=A3.build(cfg);U=body.userData;hero.add(body);body.traverse(function(o){if(o.isMesh)o.castShadow=true;});}
  body.traverse(function(o){if(o.isMesh)o.castShadow=true;});

  /* ---- score, questions, timing ---- */
  var S={i:-1,right:0,score:0,bonus:0,phase:'intro',t:0,limit:1,opts:null},G=null,shake=0,showAt=0;
  /* right answers in a row: from the third one on they give more, and you leave a trail of fire */
  function streak(ok){S.st=ok?(S.st||0)+1:0;return S.st>2?2*Math.min(3,S.st-2):0;}
  function say(t,c){hm.textContent=t;hm.style.color=c;hm.classList.remove('go');void hm.offsetWidth;hm.classList.add('go');}
  function paint(){hs.textContent='⭐ '+(S.score+S.bonus);}
  function three(q){var o=q.opts.filter(function(v){return v!==q.a;}).slice(0,2),at=q.opts.indexOf(q.a)%3;o.splice(at,0,q.a);return o;}
  function next(){
    if(S.i+1>=N)return finale();
    var q=opt.make(S.i+1);if(!q){S.phase='idle';return;}
    S.i=q.i===undefined?S.i+1:q.i;Q[S.i]=q;S.phase='ask';S.t=0;S.opts=G.four?q.opts.slice(0,4):three(q);S.limit=G.limit;
    hq.textContent=q.q;hq.classList.toggle('long',q.q.length>20);if(dots[S.i])dots[S.i].className='on';
    if(G.ops)el('.nyg-ops').innerHTML=S.opts.map(function(v,k){return '<b style="border-color:'+LANE[k]+'">'+E(v)+'</b>';}).join('');
    G.ask(q,S.opts);
  }
  /* i: the chosen option (or -1 when the time is up) */
  function answer(i){
    if(S.phase!=='ask')return null;
    var q=Q[S.i],ok=i>=0&&S.opts[i]===q.a;S.phase='show';S.show=0;
    if(opt.said&&!WATCH)opt.said(q,ok,clamp(1-S.t/S.limit,0,1));
    if(ok){S.right++;var sb=streak(true);S.score+=10+2*((q.lv||1)-1)+Math.round(5*clamp(1-S.t/S.limit,0,1))+sb;say(sb?'🔥 '+S.st+' '+T('in a row!')+' +'+sb:['✨ '+T('Yes!'),'🎉 '+T('Great!')][S.i%2],'#fde047');snd('ok');H.cheer=1;}
    else{say(q.q.length>20?'→ '+q.a:q.q.replace(/\s*=\s*\?$/,'')+' → '+q.a,'#fecaca');snd('no');H.sad=1;shake=still?0:.35;streak(false);}
    if(dots[S.i])dots[S.i].className=ok?'ok':'no';if(WATCH&&q.s!==undefined){S.score=q.s;S.bonus=0;}paint();if(opt.sent)opt.sent({i:S.i,q:q.q,a:q.a,o:S.opts,k:i,t:Math.round(S.t*10)/10,s:S.score+S.bonus,lv:q.lv||1});return ok;
  }
  function finale(){
    if(S.phase==='end')return;if(G.fin)G.fin();
    S.phase='end';S.t=0;showAt=0;hq.textContent='';el('.nyg-ops').innerHTML='';box.classList.add('end');H.run=0;H.face=G.endFace||0;
    big.innerHTML='<span>'+E(T('Happy New Year'))+'!</span><small>'+(S.sum?E(S.sum)+' · ':'')+(N?S.right+' / '+N+' '+E(T('right'))+' · ':'')+'⭐ '+(S.score+S.bonus)+'</small>';big.style.fontSize='clamp(1.8rem,9vw,4rem)';var mid=cam.aspect>1&&mode!=='climb';big.style.justifyContent=mid?'center':'flex-end';big.style.paddingTop=mid?'6vh':'0';big.style.paddingBottom=mid?'0':cam.aspect>1?'2vh':'16vh';sc.children.forEach(function(o){if(o.name==='yr')o.visible=false;});
    var c=G.sky;writeSky(String(year),c[0],c[1],c[2],c[3]);snd('boom');
  }

  function nameTag(u){var t=new TH.Sprite(new TH.SpriteMaterial({transparent:true,depthWrite:false,fog:false,map:tex(512,96,function(x){x.font='800 54px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.lineWidth=11;x.strokeStyle='rgba(15,10,42,.85)';var n=(String(u).indexOf('🤖')===0?'':'@')+String(u).slice(0,16);x.strokeText(n,256,48);x.fillStyle='#fff';x.fillText(n,256,48);})}));t.scale.set(3,.56,1);t.position.y=2.72;return t;}
  function drop(o){o.g.traverse(function(m){if(m.geometry)m.geometry.dispose();if(m.material){if(m.material.map&&m.isSprite)m.material.map.dispose();m.material.dispose();}});sc.remove(o.g);}

  /* ---- other players: an avatar with its name, and the dance moves everybody has ---- */
  function person(p){var g=new TH.Group(),b=A3.build(p.cfg);b.traverse(function(m){m.castShadow=false;m.receiveShadow=false;});g.add(b);g.add(nameTag(p.u));var sh=msh(new TH.CircleGeometry(.5,24),new TH.MeshBasicMaterial({color:0,transparent:true,opacity:.3,depthWrite:false}),0,.03,0,g);sh.rotation.x=-Math.PI/2;sc.add(g);return {g:g,b:b,u:p.u,p:p.p,ph:rnd(0,6),born:0,run:0,face:0};}
  function dance(b,id,t){var u=b.userData,s=Math.sin(t*7);b.rotation.z=0;
    if(id===1){b.position.y=Math.abs(s)*.1;(u.arms||[]).forEach(function(a){var k=a.userData.side;a.rotation.x=0;a.rotation.z=k*(2.3+Math.sin(t*9+k)*.5);});}
    if(id===2){b.rotation.y=t*7;(u.arms||[]).forEach(function(a){a.rotation.x=0;a.rotation.z=a.userData.side*1.5;});}
    if(id===3){b.position.y=Math.abs(s)*.6;(u.arms||[]).forEach(function(a){a.rotation.z=a.userData.side*2.7;});(u.legs||[]).forEach(function(l,i){l.rotation.x=(i?-1:1)*.5*Math.abs(s);});}
    if(id===4){b.rotation.z=s*.26;b.position.y=.04;(u.arms||[]).forEach(function(a){var k=a.userData.side;a.rotation.z=k*1.1;a.rotation.x=Math.sin(t*7+k)*1.1;});(u.legs||[]).forEach(function(l,i){l.rotation.x=(i?1:-1)*s*.4;});}}
  function limbs(o,dt,run,id){o.run+=((run?1:0)-o.run)*Math.min(1,dt*9);var u=o.b.userData,s=time*(run?11:5)+o.ph;if(o.born<1){o.born=Math.min(1,o.born+dt*2.5);o.g.scale.setScalar(Math.max(.01,ease(o.born)));}
    var d=o.face-o.b.rotation.y;o.b.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,dt*9);o.b.rotation.z=0;o.b.position.y=Math.abs(Math.sin(s))*(run?.12:.05);
    (u.legs||[]).forEach(function(l,i){l.rotation.x=(i?1:-1)*Math.sin(s)*.9*o.run;});(u.arms||[]).forEach(function(a){var k=a.userData.side;a.rotation.x=k*Math.sin(s)*.8*o.run;a.rotation.z=k*(a.userData.hold+(o.cheer>0?2.2:.05));});o.cheer=Math.max(0,(o.cheer||0)-dt);if(id)dance(o.b,id,time+o.ph);}
  /* keeps one avatar for everybody in the room; at most one new one per frame */
  function crew(put,ci){var M={};return {all:M,sync:function(){var seen={},made=false;NET.list().forEach(function(p){if(!p.cfg)return;seen[p.u]=1;var o=M[p.u],k=0;if(!o){if(made)return;made=true;while(Object.keys(M).some(function(u){return M[u].k===k;}))k++;try{o=M[p.u]=person(p);}catch(e){return;}o.k=k;put(o,k);}o.p=p.p;o.at=p.at;hear(o,ci);});Object.keys(M).forEach(function(u){if(!seen[u]){drop(M[u]);delete M[u];}});}};}
  /* where another player is now: the last place it sent, plus the way it was walking since then. vi: where the speed is in the message
     (older apps do not send it, so it is worked out from the last two places). True while it walks */
  var LAG=null;
  function glide(o,dt,vi,lim){
    var p=o.p||[],n=NET.now(),x=(+p[0]||0)/10,z=(+p[1]||0)/10,g=o.g.position,k=o.at+'|'+p[0]+'|'+p[1]+'|'+p[vi]+'|'+p[vi+1],l;
    if(o.at===undefined){x-=g.x;z-=g.z;l=Math.hypot(x,z);if(l<=.12)return false;var w=Math.min(l,Math.max(6.4,l*1.8)*dt);g.x+=x/l*w;g.z+=z/l*w;o.face=Math.atan2(x,z);return true;}   /* a robot */
    if(k!==o.nk){
      var a=Number(o.at)||n,old=o.nk,s=(a-o.na)/1000;LAG=LAG===null?n-a:Math.min(LAG+15,n-a);
      if(p[vi]!==undefined&&p[vi]!==''){o.vx=(+p[vi]||0)/10;o.vz=(+p[vi+1]||0)/10;o.far=1.2;}
      else{o.vx=o.vz=0;o.far=.45;if(old&&s>.15&&s<1.3){o.vx=(x-o.nx)/s;o.vz=(z-o.nz)/s;}}
      l=Math.hypot(o.vx,o.vz);if(l>7.2){o.vx*=7.2/l;o.vz*=7.2/l;}
      o.nk=k;o.nx=x;o.nz=z;o.na=a;if(!old){g.x=x;g.z=z;}
    }
    var age=clamp((n-o.na-LAG)/1000+.1,0,o.far);x=o.nx+o.vx*age;z=o.nz+o.vz*age;l=Math.hypot(x,z);if(l>lim){x*=lim/l;z*=lim/l;}
    x-=g.x;z-=g.z;var f=1-Math.exp(-dt*9),sp=Math.hypot(x,z)*f/Math.max(dt,.001);g.x+=x*f;g.z+=z*f;
    if(sp<1.2)return false;o.face=Math.abs(o.vx)+Math.abs(o.vz)>.5?Math.atan2(o.vx,o.vz):Math.atan2(x,z);return true;
  }
  /* ---- quick chat: a bubble over the head and a line on the left ---- */
  var CH={m:0,n:0,t:-9},TELL=null,BUB=[],HIDE={},TALK=[],strikes=0,rest=0,log=el('.nyg-log'),cb=el('.nyg-c'),cp=null;
  function bubble(g,t){
    BUB=BUB.filter(function(b){if(b.g!==g)return true;g.remove(b.s);b.s.material.map.dispose();b.s.material.dispose();return false;});
    var L=[t],h=112;if(t.length>28){var q=t.lastIndexOf(' ',Math.ceil(t.length/2)+4);if(q<8)q=Math.ceil(t.length/2);L=[t.slice(0,q),t.slice(q).trim()];h=168;}
    var s=new TH.Sprite(new TH.SpriteMaterial({transparent:true,depthWrite:false,depthTest:false,fog:false,map:tex(512,h,function(x){var z=46,mw=function(){return Math.max.apply(null,L.map(function(v){return x.measureText(v).width;}));};do{x.font='800 '+z+'px system-ui,-apple-system,Roboto,sans-serif';z-=2;}while(mw()>440&&z>16);var w=Math.min(500,mw()+56);rrect(x,256-w/2,8,w,h-20,40);x.fillStyle='#fff';x.fill();x.fillStyle='#1e1b4b';x.textAlign='center';x.textBaseline='middle';L.forEach(function(v,i){x.fillText(v,256,(h-4)/2+(i-(L.length-1)/2)*56,470);});})}));
    s.scale.set(3.6,3.6*h/512,1);s.position.y=3.05+1.8*h/512;s.renderOrder=9;g.add(s);BUB.push({g:g,s:s,t:5});}
  function typed(){try{return localStorage.getItem('mx_ny_typed')!=='off';}catch(e){return true;}}
  function cm(){return typeof CH.m==='string'&&time-CH.t>5?'':CH.m;}
  function words(m){if(String(m).charAt(0)!=='t'){var q=SAY[+m-1];return q?q[0]+' '+T(q[1]):'';}
    if(!typed())return '';try{var c=check(decodeURIComponent(String(m).slice(1)));return c.ok?c.t:'';}catch(e){return '';}}
  function said(u,m,g){var t=words(m);if(!t)return false;var d=D.createElement('div'),b=D.createElement('b');bubble(g,t);b.textContent=u;d.appendChild(b);d.appendChild(D.createTextNode(' '+t));log.appendChild(d);while(log.children.length>4)log.removeChild(log.firstChild);setTimeout(function(){d.remove();},9000);return true;}
  function hear(o,ci){var p=o.p||[],n=+p[ci+1]||0;if(o.cn===undefined){o.cn=n;return;}if(n===o.cn)return;o.cn=n;if(!n||HIDE[o.u]||NET&&NET.hide&&NET.hide(o.u))return;if(said(String(o.u).indexOf('🤖')===0?o.u:'@'+o.u,p[ci],o.g)){o.cheer=.5;snd('star');TALK=[o.u].concat(TALK.filter(function(u){return u!==o.u;})).slice(0,3);if(chatOpen())hides();}}
  /* say something: true when it went out */
  function speak(m){if(!TELL||!NET||time-CH.t<(typeof m==='string'?2:1.2))return false;CH.t=time;CH.m=m;CH.n++;said(T('You'),m,hero);snd('star');TELL();return true;}
  function hides(){var h=cp&&cp.querySelector('.ho');if(!h)return;h.innerHTML=TALK.map(function(u,k){return '<button type="button" data-h="'+k+'">'+(HIDE[u]?'👁 '+E(T('Show')):'🚫 '+E(T('Hide')))+' '+E(String(u).indexOf('🤖')===0?u:'@'+u)+'</button>';}).join('')+'<button type="button" data-t="1">'+(typed()?'🔕 '+E(T('Turn typed messages off')):'🔔 '+E(T('Turn typed messages on')))+'</button>';
    h.querySelectorAll('[data-h]').forEach(function(b){var u=TALK[+b.dataset.h];b.onclick=function(){HIDE[u]=!HIDE[u];hides();};});
    h.querySelector('[data-t]').onclick=function(){try{localStorage.setItem('mx_ny_typed',typed()?'off':'on');}catch(e){}hides();};cp.classList.toggle('off',!typed());}
  function send(e){e.preventDefault();var i=cp.querySelector('input'),p=cp.querySelector('p'),c;if(!i.value.trim())return;
    if(time<rest){p.textContent=T('Typing is off for a moment. Use the ready messages.');return;}
    c=check(i.value);
    if(!c.ok){if(c.why!=='letters'&&++strikes>=3){strikes=0;rest=time+120;}p.textContent=T(c.why==='private'?'Keep private things safe: no names, ages, places, numbers, links or other apps.':c.why==='rude'?'That message has a word that is not allowed. Be kind!':'Use normal letters, up to 60.');snd('no');return;}
    if(!speak('t'+encodeURIComponent(c.t))){p.textContent=T('Wait a second, then send again.');return;}
    i.value='';p.textContent='';i.blur();chat(false);}
  /* a phone keyboard covers the bottom of the screen on some phones: move the box above it */
  function lift(){var v=W.visualViewport,on=cp&&!cp.hidden&&cp.classList.contains('typing');if(cp)cp.style.bottom=on&&v?Math.max(0,W.innerHeight-v.height-v.offsetTop)+'px':'';}
  function chat(on){if(!cb)return;if(on&&!cp){cp=D.createElement('div');cp.className='nyg-chat';cp.setAttribute('role','group');cp.setAttribute('aria-label',T('Quick chat'));cp.innerHTML='<form><input type="text" maxlength="60" autocomplete="off" enterkeyhint="send" placeholder="'+E(T('Type a message'))+'" aria-label="'+E(T('Type a message'))+'"><button type="submit">'+E(T('Send'))+'</button></form><p role="status"></p>'+SAY.map(function(q,k){return '<button type="button" data-c="'+(k+1)+'">'+q[0]+' '+E(T(q[1]))+'</button>';}).join('')+'<div class="ho"></div>';box.appendChild(cp);
      cp.querySelectorAll('[data-c]').forEach(function(b){b.onclick=function(){if(speak(+b.dataset.c))chat(false);};});
      cp.querySelector('form').onsubmit=send;var ci=cp.querySelector('input');ci.onfocus=function(){key0();cp.classList.add('typing');lift();};ci.onblur=function(){setTimeout(function(){if(D.activeElement!==ci){cp.classList.remove('typing');lift();}},150);};if(W.visualViewport)W.visualViewport.addEventListener('resize',lift);}
    if(on)hides();
    if(cp)cp.hidden=!on;cb.setAttribute('aria-expanded',on?'true':'false');if(!on&&D.activeElement&&cp&&cp.contains(D.activeElement))cb.focus();}
  /* let go of the walking keys before you type */
  function key0(){if(G&&G.keyup)['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].forEach(function(k){G.key(k,false);});}
  function chatOpen(){return !!cp&&!cp.hidden;}
  if(cb)cb.onclick=function(){if(opt.active)opt.active();chat(!chatOpen());};
  /* which one is you */
  var youTag=null;if((NET||HUB)&&!WATCH){youTag=new TH.Sprite(new TH.SpriteMaterial({transparent:true,depthWrite:false,fog:false,map:tex(256,96,function(x){x.font='900 50px system-ui,-apple-system,Roboto,sans-serif';x.textAlign='center';x.textBaseline='middle';x.lineWidth=11;x.strokeStyle='rgba(15,10,42,.9)';var t='▼ '+T('You');x.strokeText(t,128,48,240);x.fillStyle='#fde047';x.fillText(t,128,48,240);})}));youTag.scale.set(1.6,.6,1);youTag.position.y=2.78;hero.add(youTag);}
  var MED=['🥇','🥈','🥉'];
  function medal(k){return MED[k]||'#'+(k+1);}

  var v3=new TH.Vector3();
  /* =====================================================================
     the four modes: each returns {limit, four, ask(q,opts), step(dt), input…, cam(dt), sky:[x,y,z,width]}
     ===================================================================== */
  var B={};
  B.run=function(){
    var X=[-2.4,0,2.4],lane=1,speed=11,gates=null,stars=[],LEN=66,GH=4.6,WY=-5.5,far=[],posts=[],spans=[],run=0,fell=0,wet=false;
    skyline(-150,42,330,WY);water(WY);
    var deck=tex(256,256,function(x){x.fillStyle='#2a1a5e';x.fillRect(0,0,256,256);for(var i=0;i<8;i++){x.fillStyle=i%2?'#3d2a80':'#2f1f6b';x.fillRect(0,i*32,256,30);}x.fillStyle='rgba(253,224,71,.75)';[85,171].forEach(function(a){for(var j=0;j<4;j++)x.fillRect(a-2,j*64+8,4,34);});});
    /* the road is two pieces, with a gap between them where the planks are */
    var road=[0,1].map(function(){var t=new TH.CanvasTexture(deck.image);t.wrapS=t.wrapT=TH.RepeatWrapping;t.anisotropy=4;var g=new TH.Group(),f=msh(new TH.PlaneGeometry(7.6,1),new TH.MeshStandardMaterial({map:t,roughness:.35,metalness:.25}),0,0,0,g);f.rotation.x=-Math.PI/2;f.receiveShadow=true;
      [-3.9,3.9].forEach(function(x,i){msh(new TH.BoxGeometry(.22,.22,1),new TH.MeshBasicMaterial({color:i?0x38bdf8:0xf472b6}),x,.12,0,g);msh(new TH.BoxGeometry(.3,.5,1),std('#4b2f96'),x,-.3,0,g);});sc.add(g);
      var e=msh(new TH.BoxGeometry(7.9,.55,.3),std('#6d4fd0',{emissive:'#6d4fd0',emissiveIntensity:.25}),0,-.3,0);return {g:g,t:t,e:e};});
    function piece(p,z0,z1,edge){var l=z0-z1;p.g.visible=p.e.visible=l>.2;if(l<=.2)return;p.g.position.z=(z0+z1)/2;p.g.scale.z=l;p.t.repeat.set(1,l/8);p.t.offset.y=(run-z0)/8;p.e.position.z=edge;}
    /* the hanging bridge: towers, cables with lights, hangers */
    for(var i=0;i<4;i++){var g=new TH.Group();g.position.z=16-i*54;[-4.9,4.9].forEach(function(x,k){msh(new TH.BoxGeometry(.9,20.5,1),std('#7a5be0',{roughness:.55,emissive:'#4c1d95',emissiveIntensity:.35}),x,3.6,0,g);halo(k?'#38bdf8':'#f472b6',3.4,x,14.2,0,g,.7);
        var pts=[],n=18,im=new TH.InstancedMesh(new TH.CylinderGeometry(.035,.035,1,5),new TH.MeshBasicMaterial({color:0x9d8be0}),n-1),bl=new TH.InstancedMesh(new TH.SphereGeometry(.13,8,6),new TH.MeshBasicMaterial({color:0xffffff}),n),m4=new TH.Matrix4(),tc=new TH.Color();
        for(var j=0;j<=n;j++){var t=j/n,y=2.4+Math.pow(2*t-1,2)*10.6;pts.push(new TH.Vector3(x,y,-54*t));if(j&&j<n){m4.makeScale(1,y,1);m4.setPosition(x,y/2,-54*t);im.setMatrixAt(j-1,m4);}if(j<n){m4.makeTranslation(x,y,-54*t);bl.setMatrixAt(j,m4);bl.setColorAt(j,tc.set(COL[j%6]));}}
        im.frustumCulled=bl.frustumCulled=false;g.add(im);g.add(bl);msh(new TH.TubeGeometry(new TH.CatmullRomCurve3(pts),40,.1,6),lit('#c4b5fd',.4),0,0,0,g);});
      [8.6,12.6].forEach(function(y){msh(new TH.BoxGeometry(9.8,.7,.8),std('#7a5be0',{roughness:.55,emissive:'#4c1d95',emissiveIntensity:.35}),0,y,0,g);});sc.add(g);spans.push(g);}
    for(i=0;i<9;i++){g=new TH.Group();g.position.z=-i*18;[-4.2,4.2].forEach(function(x){msh(new TH.CylinderGeometry(.07,.1,2.6,8),std('#5b45a8',{metalness:.4}),x,1.3,0,g);msh(new TH.SphereGeometry(.2,14,10),new TH.MeshBasicMaterial({color:0xffe9b0}),x,2.7,0,g);halo('#ffd98a',2.2,x,2.7,0,g,.5);});sc.add(g);posts.push(g);}
    for(i=0;i<14;i++)far.push([(i%2?1:-1)*rnd(24,50),-i*14,rnd(6,10),rnd(9,26)]);
    var side=new TH.Group(),side2=new TH.Group();city(far,side);sc.add(side);side.children.forEach(function(c){side2.add(c.clone());});sc.add(side2);side2.position.z=-196;side.position.y=side2.position.y=WY;
    /* little boats that pass below */
    var boats=[-1,1].map(function(k){var b=new TH.Group();msh(new TH.BoxGeometry(5,.8,1.8),std('#be185d'),0,.2,0,b);msh(new TH.BoxGeometry(2,1,1.3),new TH.MeshBasicMaterial({color:0xffd98a}),-.4,1,0,b);halo('#ffd98a',4,0,1.6,0,b,.6);b.position.set(k*14,WY-.4,-60-k*24);sc.add(b);return b;});
    var ty=neon(String(year),'#f472b6',46);ty.position.set(0,36,-128);sc.add(ty);
    hero.position.set(0,0,0);
    function clear(){if(gates){sc.remove(gates);gates=null;}stars.forEach(function(s){sc.remove(s);});stars=[];}
    function move(d){if(S.phase==='show'&&fell)return;var n=clamp(lane+d,0,2);if(n!==lane){lane=n;snd('hop');}}
    return {limit:LEN/11,ops:true,endFace:0,sky:[0,20,-42,26],
      start:function(){H.run=1;H.face=Math.PI;},
      ask:function(q,o){clear();fell=0;wet=false;H.hop=0;hero.position.y=0;speed=11+S.i*.35;S.limit=(LEN-GH)/speed;gates=new TH.Group();gates.position.z=-LEN;
        o.forEach(function(v,k){var c=LANE[k],g=new TH.Group();g.position.x=X[k];
          var arch=msh(new TH.TorusGeometry(1.02,.11,10,28,Math.PI),lit(c,.9),0,1.5,GH+.2,g);arch.castShadow=false;[-1.02,1.02].forEach(function(x){msh(new TH.CylinderGeometry(.11,.11,1.5,10),lit(c,.9),x,.75,GH+.2,g);});
          var t=tag(v,c,2.25);t.position.set(0,3.35,GH+.2);g.add(t);g.userData.p=[];
          for(var j=0;j<7;j++){var pl=msh(new TH.BoxGeometry(1.95,.16,1.02),std(c,{roughness:.6,emissive:c,emissiveIntensity:.22}),0,-.09,GH-.68-j*1.32,g);pl.receiveShadow=true;pl.userData={s:rnd(-3,3),d:j*.03};g.userData.p.push(pl);}
          [-1,1].forEach(function(x){msh(new TH.CylinderGeometry(.045,.045,GH*2,6),new TH.MeshBasicMaterial({color:0xe9d5ff}),x,-.02,0,g).rotation.x=Math.PI/2;});gates.add(g);});sc.add(gates);
        var l=(S.i*7+1)%3;for(var k=0;k<5;k++){if(k===3)l=(l+1)%3;var s=msh(new TH.OctahedronGeometry(.3),lit('#fde047',.8),X[l],1.1,-14-k*5);s.userData.l=l;stars.push(s);}},
      key:function(k){if(k==='ArrowLeft'||k==='a')move(-1);if(k==='ArrowRight'||k==='d')move(1);if(/^[123]$/.test(k))move(+k-1-lane);},
      swipe:move,tap:function(nx){move(nx<0?-1:1);},go:function(k){lane=k;},
      step:function(dt){
        var v=S.phase==='end'?0:(S.phase==='intro'?0:speed);if(S.phase==='idle')v*=.55;H.run=v&&!fell?1:0;run+=v*dt;
        hero.position.x+=(X[lane]-hero.position.x)*Math.min(1,dt*11);hero.rotation.z=(hero.position.x-X[lane])*.09;
        posts.forEach(function(g){g.position.z+=v*dt;if(g.position.z>12)g.position.z-=162;});spans.forEach(function(g){g.position.z+=v*dt;if(g.position.z>70)g.position.z-=216;});
        [side,side2].forEach(function(g){g.position.z+=v*dt*.75;if(g.position.z>196)g.position.z-=392;});
        boats.forEach(function(b,i){b.position.z+=v*dt*.8;b.position.x+=(i?-1:1)*dt*2.4;b.rotation.z=Math.sin(time*1.5+i)*.04;if(b.position.z>14){b.position.z=-150;b.position.x=(i?1:-1)*rnd(12,26);}});
        stars.forEach(function(s){if(!s.visible)return;s.position.z+=v*dt;s.rotation.y+=dt*4;if(Math.abs(s.position.z)<.6&&Math.abs(s.position.x-hero.position.x)<1){s.visible=false;S.bonus++;paint();snd('star');sparks(s.position.x,1.2,0,'#fde047',10,3);}else if(s.position.z>8)s.visible=false;});
        if(gates){gates.position.z+=v*dt;
          if(S.phase==='ask'&&gates.position.z+GH>=-.5){var ok=answer(lane),a=S.opts.indexOf(Q[S.i].a);gates.children.forEach(function(g,k){if(k!==a)g.userData.fall=.01;else g.userData.p.forEach(function(p){p.material.emissiveIntensity=.9;});});
            sparks(hero.position.x,1.4,0,ok?null:'#f87171',ok?60:24,7);if(ok){firework(rnd(-24,24),rnd(20,32),-55,1.1);snd('boom');}else fell=.01;}
          gates.children.forEach(function(g){if(!g.userData.fall)return;g.userData.fall+=dt;g.userData.p.forEach(function(p){var t=g.userData.fall-p.userData.d;if(t<0)return;p.position.y-=(4+t*22)*dt;p.rotation.x+=p.userData.s*dt;p.rotation.z+=p.userData.s*.7*dt;});});}
        /* wrong planks: down into the water, and a jump back up to the road */
        if(fell){fell+=dt;if(fell<.8)hero.position.y=-10*fell*fell;else{if(!wet){wet=true;for(var i=0;i<60;i++)near.add(hero.position.x,WY+.4,hero.position.z,rnd(-3,3),rnd(7,15),rnd(-3,3),i%2?'#e0f2fe':'#7dd3fc',rnd(.7,1.3),7);snd('boom');}
            var u=clamp((fell-.8)/.75,0,1);hero.position.y=-6.4*(1-u)+Math.sin(u*Math.PI)*3.2;H.hop=u<1?1:0;if(u>=1){fell=0;hero.position.y=0;sparks(hero.position.x,.2,0,'#ffffff',14,3);}}}
        var gz=gates?gates.position.z:-999;if(gates&&gz-GH<11){piece(road[0],12,Math.min(12,gz+GH),gz+GH);piece(road[1],Math.min(12,gz-GH),-164,gz-GH);}else{piece(road[0],12,-164,-999);piece(road[1],0,0,0);}
        if(S.phase==='show'&&S.show>(Q[S.i]&&dots[S.i]&&dots[S.i].className==='no'?1.75:1.1))next();},
      end:function(){fell=0;H.hop=0;hero.position.y=0;clear();},
      cam:function(){cam.position.set(hero.position.x*.45,4.3,7.6);look.set(hero.position.x*.3,1.5,-8);fit(52,56);}};
  };
  B.rocket=function(){
    var L=[],shot=null,pick=-1,tall=cam.aspect<.85,PAD=tall?[[-1.9,3.7,-4],[1.9,3.7,-4],[-1.65,.35,0],[1.65,.35,0]]:[[-6.3,.35,-.6],[-2.3,.35,-2.2],[2.3,.35,-2.2],[6.3,.35,-.6]],up=0,flash=0;
    skyline(-110,40,280);water();
    var dk=msh(new TH.BoxGeometry(18,.5,15),std('#4b3488',{roughness:.7}),0,-.25,0);dk.receiveShadow=true;for(var i=0;i<17;i++)msh(new TH.BoxGeometry(.05,.02,15),std('#33226b'),-8+i,.01,0);
    [-8.4,8.4].forEach(function(x){msh(new TH.CylinderGeometry(.1,.14,4.4,10),std('#5b45a8'),x,2.1,-6,sc);halo('#ffd98a',3,x,4.4,-6,sc,.6);});
    var ty=neon(String(year),'#38bdf8',34);ty.position.set(0,34,-92);ty.material.opacity=.3;sc.add(ty);
    /* launch pads with their towers */
    PAD.forEach(function(p,k){var c=LANE[k];if(p[1]>1){msh(new TH.BoxGeometry(2.7,p[1]-.3,2.2),std('#5b3fb0',{roughness:.6}),p[0],(p[1]-.3)/2,p[2]).receiveShadow=true;for(var j=0;j<3;j++)msh(new TH.BoxGeometry(2.72,.1,2.22),lit(c,.6),p[0],.8+j*1,p[2]);}
      msh(new TH.CylinderGeometry(.95,1.15,.35,28),std('#2b1b62',{metalness:.4}),p[0],p[1]-.17,p[2]).receiveShadow=true;msh(new TH.TorusGeometry(1,.07,8,36),lit(c,.9),p[0],p[1],p[2]).rotation.x=Math.PI/2;
      var s=p[0]<0?-1:1;msh(new TH.BoxGeometry(.16,3.2,.16),std('#be185d',{metalness:.3}),p[0]+s*.95,p[1]+1.6,p[2]-.5);[.7,1.7,2.7].forEach(function(y){msh(new TH.BoxGeometry(.6,.1,.1),std('#be185d'),p[0]+s*.68,p[1]+y,p[2]-.5);});msh(new TH.SphereGeometry(.13,10,8),new TH.MeshBasicMaterial({color:0xf87171}),p[0]+s*.95,p[1]+3.3,p[2]-.5);});
    hero.position.set(0,0,tall?3.6:3.4);
    function rocket(c){var g=new TH.Group(),w=std('#ffffff',{roughness:.3,metalness:.1}),k=lit(c,.35);msh(new TH.CylinderGeometry(.5,.5,1.7,24),w,0,1.25,0,g);msh(new TH.CylinderGeometry(.51,.51,.22,24),k,0,.62,0,g);msh(new TH.CylinderGeometry(.51,.51,.22,24),k,0,1.95,0,g);msh(new TH.ConeGeometry(.52,1,24),k,0,2.6,0,g);msh(new TH.CylinderGeometry(.3,.42,.3,18),std('#475569',{metalness:.6}),0,.25,0,g);
      for(var i=0;i<4;i++){var f=msh(new TH.BoxGeometry(.5,.75,.1),k,0,0,0,g),a=i*Math.PI/2+Math.PI/4;f.position.set(Math.cos(a)*.68,.55,Math.sin(a)*.68);f.rotation.y=-a;}
      g.traverse(function(m){if(m.isMesh)m.castShadow=true;});var h=halo('#fdba74',2.6,0,-.1,0,g,0);g.userData.fire=h;return g;}
    function drop(){L.forEach(function(l){sc.remove(l);});L=[];}
    function smoke(x,y,z,n,v){for(var i=0;i<n;i++)near.add(x+rnd(-.3,.3),y,z+rnd(-.3,.3),rnd(-v,v),rnd(0,v*.35),rnd(-v,v),Math.random()<.5?'#a8a2c4':'#fdba74',rnd(.5,1.2),-.3);}
    function fire(k){if(S.phase!=='ask'||shot||!L[k])return;pick=k;shot={t:0,v:0};S.hold=true;snd('hop');H.cheer=.7;}
    function burst(p,c,s){firework(p.x,p.y+3,p.z-14,s,c);}
    function off(l){l.userData.go=.01;}
    return {limit:22,four:true,endFace:0,sky:[0,15,-22,17],
      start:function(){H.face=Math.PI;},
      ask:function(q,o){drop();S.hold=false;H.face=Math.PI;o.forEach(function(v,k){var c=LANE[k],g=rocket(c),t=tag(v,c,tall?1.95:2.3);t.position.set(0,1.3,.75);g.add(t);g.position.set(PAD[k][0],PAD[k][1],PAD[k][2]);g.scale.setScalar(.01);g.userData.k=k;g.userData.in=0;sc.add(g);L.push(g);});},
      key:function(k){if(/^[1-4]$/.test(k))fire(+k-1);},go:fire,
      tap:function(nx,ny){var best=-1,bd=.42,v=new TH.Vector3();L.forEach(function(l,i){v.copy(l.position);v.y+=1.4;v.project(cam);var d=Math.hypot((v.x-nx)*Math.min(1,cam.aspect),v.y-ny);if(d<bd){bd=d;best=i;}});if(best>-1)fire(best);},
      step:function(dt){
        L.forEach(function(l,i){var u=l.userData;if(u.in<1){u.in=Math.min(1,u.in+dt*3.2);l.scale.setScalar(Math.max(.01,ease(u.in)));}
          if(u.go){u.go+=dt;u.fire.material.opacity=1;l.position.y+=Math.max(0,u.go-.3)*26*dt;smoke(l.position.x,l.position.y-.1,l.position.z,2,1.6);if(u.go>1.15&&l.visible){l.visible=false;burst(l.position,LANE[i],1);snd('boom');}}
          else if(u.dud){u.dud+=dt;u.vy=(u.vy===undefined?5:u.vy)-15*dt;l.position.y+=u.vy*dt;l.position.x+=u.vx*dt;l.position.z+=2.2*dt;l.rotation.z-=u.vx*dt*1.7;near.add(l.position.x,l.position.y,l.position.z,rnd(-.6,.6),.6,0,'#6b6480',.9,-.3);if(u.dud>1.3)l.visible=false;}
          else if(!shot||i!==pick)l.rotation.z=Math.sin(time*2.2+i*1.6)*.02;});
        if(shot){var l=L[pick],good=S.opts[pick]===Q[S.i].a,u=l.userData;shot.t+=dt;u.fire.material.opacity=Math.min(1,shot.t*4);u.fire.scale.setScalar(2.2+Math.random()*1.2);
          if(shot.t<.35){l.position.x=PAD[pick][0]+rnd(-.05,.05);smoke(PAD[pick][0],PAD[pick][1]+.1,PAD[pick][2],5,4);}
          else{shot.v+=24*dt;l.position.y+=shot.v*dt;up=Math.min(3.4,up+dt*6);for(var j=0;j<3;j++)near.add(l.position.x+rnd(-.15,.15),l.position.y-.1,l.position.z,rnd(-.7,.7),-4,rnd(-.7,.7),j?'#fdba74':'#fde047',.7,.4);
            if(good?shot.t>1.2:shot.t>.75){shot=null;S.hold=false;var ok=answer(pick),a=S.opts.indexOf(Q[S.i].a);
              if(ok){l.visible=false;burst(l.position,LANE[pick],1.25);firework(-l.position.x*3,18,-34,1.1);firework(l.position.x*3,23,-40,1.1);snd('boom');H.face=0;}
              else{u.dud=.01;u.vx=pick%2?2.4:-2.4;off(L[a]);}}}}
        else{up=Math.max(0,up-dt*4);if(S.phase==='show'&&S.show>1.9)next();}},
      timeUp:function(){if(shot)return;var a=S.opts.indexOf(Q[S.i].a);answer(-1);off(L[a]);},
      end:drop,
      cam:function(){cam.position.set(Math.sin(time*.25)*.4,tall?4.6:3.6,tall?12.4:11);look.set(0,(tall?4.2:3.6)+up*.5,-3);fit(tall?34:58,tall?54:50);}};
  };
  B.climb=function(){
    var STEP=4.2,XW=cam.aspect<.85?2.12:2.4,X=[-XW,0,XW],rows=[],jump=null,cy=0,top=N*STEP;
    var st=[];for(var i=0;i<46;i++){var a=i/46*Math.PI*2;st.push([Math.cos(a)*rnd(38,70),Math.sin(a)*rnd(38,70)-10,rnd(7,12),rnd(8,24)]);}city(st);
    var gr=msh(new TH.CircleGeometry(100,48),std('#241552',{roughness:.9}),0,-.45,0);gr.rotation.x=-Math.PI/2;gr.receiveShadow=true;
    var brick=tex(256,256,function(x){x.fillStyle='#4a2f8f';x.fillRect(0,0,256,256);for(var j=0;j<8;j++)for(var i=0;i<5;i++){x.fillStyle=['#563aa3','#4f3498','#5d41ab'][(i+j*2)%3];x.fillRect(i*64-(j%2)*32+2,j*32+2,60,28);}x.fillStyle='#ffd98a';[60,190].forEach(function(a){x.beginPath();x.arc(a,120,16,Math.PI,0);x.fillRect(a-16,120,32,44);x.fill();});});
    brick.wrapS=brick.wrapT=TH.RepeatWrapping;brick.repeat.set(2,(top+6)/6);
    var tw=msh(new TH.BoxGeometry(7.4,top+6,5),new TH.MeshStandardMaterial({map:brick,roughness:.8}),0,(top+6)/2-2,-1);tw.receiveShadow=true;
    [-3.8,3.8].forEach(function(x,k){msh(new TH.CylinderGeometry(.1,.1,top+6,8),new TH.MeshBasicMaterial({color:k?0x38bdf8:0xf472b6}),x,(top+6)/2-2,1.6);});
    var hd=new TH.Group();hd.position.set(0,top+6.6,-1);sc.add(hd);msh(new TH.BoxGeometry(9,6.4,6),std('#5b3fb0',{roughness:.6}),0,1.2,0,hd);var ck=clockFace(2.5,hd,0,1.2,3.08);
    msh(new TH.ConeGeometry(6.6,5.4,4),std('#be185d',{roughness:.4}),0,7,0,hd).rotation.y=Math.PI/4;msh(new TH.SphereGeometry(.5,20,16),lit('#fde047',.9),0,9.9,0,hd);halo('#fde047',5,0,9.9,0,hd,.8);
    var gears=[];for(i=0;i<=N;i++){var gx=(i%2?-1:1)*2.35,gy=i*STEP+2.1;gears.push(gear(.82,10,'#f5b301',sc,gx,gy,1.72));gears.push(gear(.5,8,'#f472b6',sc,gx-(i%2?-1:1)*1.32,gy+.62,1.72));
      var wc=clockFace(.92,sc,-gx,gy+.2,1.62),left=N-i;wc.m.rotation.z=left*Math.PI/30;wc.h.rotation.z=left*Math.PI/360;}
    function tell(n){el('.nyg-board').textContent='🕛 '+(n>=N?'12:00':'11:'+(60-N+n));}
    var base=msh(new TH.BoxGeometry(8,.4,3),std('#7c5cd6'),0,-.2,3.2);base.receiveShadow=true;
    var ld=msh(new TH.BoxGeometry(8,.35,2.2),lit('#7c3aed',.25),0,top-.17,3.1);ld.receiveShadow=true;ld.visible=false;
    hero.position.set(0,0,3.1);H.face=0;
    function go(k,y,fast){jump={t:0,d:fast?.55:.62,a:hero.position.clone(),b:new TH.Vector3(X[k],y,3.1)};H.hop=1;snd('hop');}
    function choose(k){if(S.phase!=='ask'||jump||!rows[0]||(k>=0&&!rows[0][k]))return;
      var row=rows[0],ok=answer(k),a=S.opts.indexOf(Q[S.i].a),y=row[a].userData.y;
      if(ok){go(k,y);sparks(X[k],y+.3,3.4,LANE[k],40,5);firework(rnd(-26,26),y+rnd(8,18),-34,1);snd('boom');}
      else{if(k>=0)row[k].userData.fall=.01;row[a].userData.hot=1;S.late=a;}
      row.forEach(function(p,i){if(i!==a&&i!==k)p.userData.fall=.3;});}
    return {limit:22,endFace:0,sky:[0,top+12,-12,16],
      start:function(){},
      ask:function(q,o){tell(S.i);var y=(S.i+1)*STEP;rows=[o.map(function(v,k){var g=new TH.Group(),c=LANE[k];var pl=msh(new TH.CylinderGeometry(1.02,.82,.34,28),lit(c,.35),0,-.17,0,g);pl.receiveShadow=true;msh(new TH.TorusGeometry(1.02,.09,10,36),std('#f5b301',{metalness:.7,roughness:.3}),0,-.02,0,g).rotation.x=Math.PI/2;for(var h=0;h<12;h++){var tk=msh(new TH.BoxGeometry(.06,.03,h%3?.16:.3),new TH.MeshBasicMaterial({color:0xffffff}),Math.sin(h*Math.PI/6)*.76,.02,Math.cos(h*Math.PI/6)*.76,g);tk.rotation.y=h*Math.PI/6;}var t=tag(v,c,1.8);t.position.set(0,-.85,.9);g.add(t);
          g.position.set(X[k],y-4,3.1);g.userData={y:y,k:k,fall:0};sc.add(g);return g;})];S.late=null;},
      key:function(k){if(/^[1-3]$/.test(k))choose(+k-1);if(k==='ArrowLeft')choose(0);if(k==='ArrowUp')choose(1);if(k==='ArrowRight')choose(2);},go:choose,
      tap:function(nx,ny){var best=-1,bd=.45,v=new TH.Vector3();(rows[0]||[]).forEach(function(l,i){v.set(l.position.x,l.position.y-.5,l.position.z).project(cam);var d=Math.hypot((v.x-nx)*Math.min(1,cam.aspect),v.y-ny);if(d<bd){bd=d;best=i;}});if(best>-1)choose(best);},
      timeUp:function(){choose(-1);},
      step:function(dt){
        sc.children.forEach(function(g){var u=g.userData;if(!u||u.y===undefined)return;
          if(u.fall){u.fall+=dt;g.position.y-=u.fall*u.fall*26*dt;g.rotation.z+=dt*1.5;if(g.position.y<cy-14){u.dead=true;}}
          else g.position.y+=(u.y-g.position.y)*Math.min(1,dt*7);
          if(u.hot)g.scale.setScalar(1+Math.sin(time*12)*.06);});
        sc.children.filter(function(g){return g.userData&&g.userData.dead;}).forEach(function(g){sc.remove(g);});
        if(jump){jump.t+=dt/jump.d;var t=Math.min(1,jump.t);hero.position.lerpVectors(jump.a,jump.b,t);hero.position.y+=Math.sin(t*Math.PI)*1.7;if(t>=1){jump=null;H.hop=0;sparks(hero.position.x,hero.position.y+.1,3.6,'#ffffff',12,2.5);}}
        if(S.phase==='show'&&S.late!=null&&S.show>.9){go(S.late,(S.i+1)*STEP);S.late=null;}
        if(S.phase==='show'&&S.late==null&&!jump&&S.show>1.2)next();
        cy+=(hero.position.y-cy)*Math.min(1,dt*4);gears.forEach(function(g,i){g.rotation.z+=dt*(i%2?-1.15:.7);});
        if(ck){var k=clamp((S.i+1)/N,0,1);ck.m.rotation.z=.6*(1-k);ck.h.rotation.z=.06*(1-k);}},
      end:function(){ld.visible=true;tell(N);},
      cam:function(){var e=S.phase==='end';cam.position.set(Math.sin(time*.3)*.7,cy+(e?3.4:3.5),e?15:cam.aspect<.85?13:11.6);look.set(0,cy+(e?5.4:3),0);fit(e?50:60,54);}};
  };
  B.catch=function(){
    var L=[],want=0,FALL=6.4,keys=0,WX=3.9,tot=0;
    skyline(-90,38,240);
    var sq=tex(256,256,function(x){x.fillStyle='#33206f';x.fillRect(0,0,256,256);for(var j=0;j<4;j++)for(var i=0;i<4;i++){x.fillStyle=(i+j)%2?'#402a86':'#372378';x.fillRect(i*64+2,j*64+2,60,60);}});sq.wrapS=sq.wrapT=TH.RepeatWrapping;sq.repeat.set(24,24);
    var fl=msh(new TH.PlaneGeometry(160,160),new TH.MeshStandardMaterial({map:sq,roughness:.45,metalness:.15}),0,0,-20);fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;
    var stg=msh(new TH.CylinderGeometry(5.6,5.9,.3,48),std('#6d28d9',{roughness:.35}),0,-.13,0);stg.receiveShadow=true;var rg=msh(new TH.TorusGeometry(5.65,.09,10,64),new TH.MeshBasicMaterial({color:0xfde047}),0,.04,0);rg.rotation.x=Math.PI/2;
    [[-8,-7,4.4],[8,-7,4.4],[-10,-13,6],[10,-13,6]].forEach(function(p,i){for(var k=0;k<4;k++){var c=msh(new TH.ConeGeometry(p[2]*(.42-k*.085),p[2]*.42,24),std('#0f766e',{roughness:.7}),p[0],p[2]*(.28+k*.24),p[1]);c.castShadow=false;}halo('#fde047',3,p[0],p[2]*1.3,p[1],sc,.9);
      for(k=0;k<22;k++){var a=k*2.4,q=1-k/22;msh(new TH.SphereGeometry(.1,8,6),new TH.MeshBasicMaterial({color:COL[k%6]}),p[0]+Math.cos(a)*q*p[2]*.36,p[2]*(.2+(1-q)*.95),p[1]+Math.sin(a)*q*p[2]*.36);}});
    lightsLine([-9,7,-6],[9,7,-6],1.6,34);var ty=neon(String(year),'#fde047',20);ty.position.set(0,11.5,-26);sc.add(ty);
    hero.position.set(0,.02,0);
    var bk=new TH.Group(),got=0;bk.position.y=2.62;hero.add(bk);(function(){var wv=tex(128,64,function(x){x.fillStyle='#b45309';x.fillRect(0,0,128,64);for(var j=0;j<4;j++)for(var i=0;i<8;i++){x.fillStyle=(i+j)%2?'#d97706':'#92400e';x.fillRect(i*16+1,j*16+1,14,14);}});wv.wrapS=TH.RepeatWrapping;wv.repeat.set(3,1);
      msh(new TH.CylinderGeometry(.98,.68,.72,24,1,true),new TH.MeshStandardMaterial({map:wv,side:TH.DoubleSide,roughness:.8}),0,.1,0,bk);var bt=msh(new TH.CircleGeometry(.68,24),std('#92400e'),0,-.24,0,bk);bt.rotation.x=-Math.PI/2;var ri=msh(new TH.TorusGeometry(.98,.08,8,30),std('#f5b301',{metalness:.4}),0,.46,0,bk);ri.rotation.x=Math.PI/2;bk.traverse(function(m){if(m.isMesh)m.castShadow=true;});})();
    function put(c){var g=gift(.4,c,'#ffffff'),a=got*2.4,d=got?.36:0;g.position.set(Math.cos(a)*d,.18+Math.floor(got/4)*.34,Math.sin(a)*d);g.rotation.y=a;bk.add(g);got++;}
    function drop(){L.forEach(function(l){sc.remove(l);});L=[];}
    return {limit:FALL,four:true,ops:true,endFace:0,sky:[0,14,-16,15],
      start:function(){},
      ask:function(q,o){drop();WX=cam.aspect<.85?2.9:4.2;S.limit=FALL=Math.max(5,6.8-S.i*.16);S.limit=FALL*.83;tot=0;o.forEach(function(v,k){var c=LANE[k],g=new TH.Group(),b=gift(1,c,'#ffffff');g.add(b);var t=tag(v,c,cam.aspect<.85?1.75:2.1);t.position.set(0,1.5,.5);g.add(t);halo(c,3,0,0,-.4,g,.45);var cp=msh(new TH.SphereGeometry(1,20,8,0,Math.PI*2,0,Math.PI/2.2),std(c,{side:TH.DoubleSide,roughness:.6}),0,2.35,0,g);cp.scale.set(.9,.6,.9);
          b.traverse(function(m){if(m.isMesh)m.castShadow=true;});g.position.set((k/3*2-1)*WX,10,0);g.userData={b:b,s:rnd(-1,1)};sc.add(g);L.push(g);});},
      key:function(k,down){if(k==='ArrowLeft'||k==='a')keys=down?-1:(keys<0?0:keys);if(k==='ArrowRight'||k==='d')keys=down?1:(keys>0?0:keys);},keyup:true,
      drag:function(nx){want=clamp(nx*(cam.aspect<.85?3.3:5.4),-4.6,4.6);},go:function(k){want=(k/3*2-1)*WX;},
      step:function(dt){
        if(keys)want=clamp(want+keys*dt*9,-4.6,4.6);
        var dx=want-hero.position.x,mv=clamp(dx*8,-11,11);hero.position.x+=mv*dt;H.run=clamp(Math.abs(mv)/5,0,1);if(S.phase!=='end')H.face=clamp(mv*.16,-1.1,1.1);
        if(S.phase==='ask'){tot+=dt;var y=10-(tot/FALL)*8.2;L.forEach(function(l){l.position.y=y+Math.sin(time*2+l.userData.s*3)*.12;l.userData.b.rotation.y+=dt*1.6;l.rotation.z=Math.sin(time*1.7+l.userData.s*4)*.1;});
          if(y<=3.2){var k=-1,bd=1;L.forEach(function(l,i){var d=Math.abs(l.position.x-hero.position.x);if(d<bd){bd=d;k=i;}});
            var ok=answer(k),a=S.opts.indexOf(Q[S.i].a);L.forEach(function(l,i){if(i!==a)l.userData.go=1;});if(ok){L[a].visible=false;put(LANE[a]);sparks(hero.position.x,3.2,.3,null,70,6);firework(rnd(-18,18),rnd(16,26),-40,1);snd('boom');}else if(k>=0){L[k].visible=false;sparks(L[k].position.x,3,.3,'#6b6480',34,4);}}}
        bk.position.y=2.62+body.position.y;bk.rotation.z=clamp(-mv*.02,-.2,.2);bk.scale.setScalar(1+H.cheer*.06);
        L.forEach(function(l){if(l.userData.go){l.position.y=Math.max(.5,l.position.y-dt*9);l.scale.setScalar(Math.max(.01,l.scale.x-dt*1.2));}else if(S.phase==='show')l.position.y+=Math.sin(time*8)*dt;});
        if(S.phase==='show'&&S.show>1.35)next();},
      pose:function(){(U.arms||[]).forEach(function(a){a.rotation.x=0;a.rotation.z=a.userData.side*2.75;});},
      end:drop,
      cam:function(){cam.position.set(hero.position.x*.12,4.4,cam.aspect<.85?14.5:12);look.set(0,4.7,0);fit(36,50);}};
  };

  B.lobby=function(){
    var R=PR,balls=[],tgt=null,key={},rule=null,rd=-1,O=[],mask=0,combo=0,miss=0,lv=clamp(opt.level||1,1,5),stun=0,ray=new TH.Raycaster(),pl=new TH.Plane(new TH.Vector3(0,1,0),0),hit=new TH.Vector3(),v2=new TH.Vector2(),mv=0,mvT=0,mvN=0,syncAt=0,told=0;
    skyline(-90,38,240);
    function prime(n){if(n<2)return false;for(var i=2;i*i<=n;i++)if(n%i===0)return false;return true;}
    function mul(k){return [T('Multiples of')+' '+k,function(n){return n%k===0;},k*12];}
    var RULES=[[[T('Even numbers'),function(n){return n%2===0;},40],[T('Odd numbers'),function(n){return n%2===1;},40],[T('Bigger than')+' 50',function(n){return n>50;},99]],
      [mul(5),mul(3),mul(10),[T('Smaller than')+' 30',function(n){return n<30;},70]],[mul(4),mul(6),mul(7)],
      [[T('Prime numbers'),prime,50],[T('Square numbers'),function(n){var q=Math.round(Math.sqrt(n));return q*q===n;},100],mul(8),mul(9)],
      [[T('Factors of')+' 60',function(n){return 60%n===0;},60],[T('Prime numbers'),prime,99],mul(12),mul(13)]];
    var sq=tex(256,256,function(x){x.fillStyle='#33206f';x.fillRect(0,0,256,256);for(var j=0;j<4;j++)for(var i=0;i<4;i++){x.fillStyle=(i+j)%2?'#402a86':'#372378';x.fillRect(i*64+2,j*64+2,60,60);}});sq.wrapS=sq.wrapT=TH.RepeatWrapping;sq.repeat.set(24,24);
    var fl=msh(new TH.PlaneGeometry(160,160),new TH.MeshStandardMaterial({map:sq,roughness:.45}),0,-.3,-20);fl.rotation.x=-Math.PI/2;
    /* the party floor: colored tiles that pulse */
    var tiles=[],tg=new TH.BoxGeometry(1.7,.2,1.7);for(var i=-4;i<=4;i++)for(var j=-4;j<=4;j++){if(Math.hypot(i,j)>4.4)continue;var c=COL[(i*2+j+18)%6],m=msh(tg,std(c,{emissive:c,emissiveIntensity:.12,roughness:.45}),i*1.75,-.11,j*1.75);m.material.color.multiplyScalar(.34);m.receiveShadow=true;tiles.push(m);}
    var rg=msh(new TH.TorusGeometry(8.6,.12,10,72),new TH.MeshBasicMaterial({color:0xfde047}),0,-.05,0);rg.rotation.x=Math.PI/2;
    /* disco ball */
    var db=msh(new TH.IcosahedronGeometry(1.3,2),new TH.MeshStandardMaterial({color:0xffffff,metalness:.75,roughness:.18,flatShading:true,emissive:0x8b5cf6,emissiveIntensity:.35}),0,9.6,-7);halo('#f0abfc',7,0,9.6,-7,sc,.5);
    var beams=[0,1,2,3].map(function(k){var b=msh(new TH.ConeGeometry(1.5,12,20,1,true),new TH.MeshBasicMaterial({color:COL[k],transparent:true,opacity:.09,blending:TH.AdditiveBlending,side:TH.DoubleSide,depthWrite:false}),0,0,0);b.geometry=b.geometry.clone();b.geometry.translate(0,-6,0);b.position.set(0,9.6,-7);return b;});
    lightsLine([-11,7.5,-9],[11,7.5,-9],1.6,38);var ty=neon(String(year),'#f472b6',20);ty.position.set(0,12.5,-28);sc.add(ty);
    var wand=new TH.Group();msh(new TH.CylinderGeometry(.03,.03,.7,6),std('#e5e7eb',{metalness:.6}),0,0,0,wand);halo('#fde047',1.5,0,.38,0,wand,.9);sc.add(wand);
    var C=crew(function(o){var p=o.p||[];o.g.position.set((+p[0]||0)/10,0,(+p[1]||0)/10);},9),VX=0,VZ=0,sx=0,sz=0;
    var an=rnd(0,6.283);hero.position.set(Math.cos(an)*3,0,Math.sin(an)*3);
    function gone(o){if(!o||o.off)return;o.off=true;sc.remove(o.g);}
    function choose(){   /* your own rule at your own level, one that still fits at least three numbers */
      var L=[],l;for(l=Math.floor(lv);l>=1&&!L.length;l--)L=RULES[l-1].filter(function(q){return (!rule||q[0]!==rule[0])&&O.filter(function(o){return !o.off&&q[1](o.n);}).length>=(l>1?3:1);});
      if(!L.length)return;rule=L[Math.floor(Math.random()*L.length)];if(!WATCH)hq.textContent='🎯 '+T('Run to')+': '+rule[0];}
    function round(n){rd=n;mask=0;O.forEach(gone);O=orbs(NET.room,n).map(function(q,k){var c=COL[k%6],g=new TH.Group(),t=tag(q.n,c,1.75);t.position.y=1.15;g.add(t);halo(c,2.4,0,1.1,-.1,g,.4);g.position.set(q.x,0,q.z);g.scale.setScalar(.01);sc.add(g);return {g:g,n:q.n,x:q.x,z:q.z,t:0,k:k,off:false};});rule=null;choose();snd('star');}
    function tellAll(now){NET.send([Math.round(hero.position.x*10),Math.round(hero.position.z*10),S.score,rd,mask,mv,mvN,VX,VZ,cm(),CH.n],now);sx=VX;sz=VZ;}
    TELL=function(){tellAll(true);};
    /* tell the others at once when you start, stop or turn */
    function turned(){var a=Math.hypot(VX,VZ),b=Math.hypot(sx,sz);return (a>0)!==(b>0)||a>0&&(VX*sx+VZ*sz)/(a*b)<.92;}
    function move(id){if(S.phase!=='free'||WATCH)return;mv=id;mvT=2.6;mvN++;snd('hop');tellAll(true);}
    if(!WATCH){var bx=D.createElement('div');bx.className='nyg-ans mv';bx.innerHTML=['🙌','🌀','🦘','🕺'].map(function(e,k){return '<button type="button" data-m="'+(k+1)+'" aria-label="'+E(T('Dance move'))+' '+(k+1)+'">'+e+'</button>';}).join('');box.appendChild(bx);bx.querySelectorAll('button').forEach(function(b){b.onclick=function(){move(+b.dataset.m);};});}
    var bd=el('.nyg-board');
    return {limit:60,free:true,endFace:0,sky:[0,7.5,-13,9],any:true,
      start:function(){if(WATCH)hq.textContent='';},
      aim:function(x,y){tgt=x===null?null:[x,y];},
      key:function(k,down){if(down&&/^[1-4]$/.test(k))return move(+k);k={a:'ArrowLeft',d:'ArrowRight',w:'ArrowUp',s:'ArrowDown'}[k]||k;key[k]=down;},keyup:true,
      pose:function(){if(mv)dance(body,mv,time);else body.rotation.z=0;},
      fin:function(){if(bx)bx.remove();bd.textContent='';},
      step:function(dt){
        C.sync();var me=WATCH?NET.self():null,go=false,dx=0,dz=0,d;
        if(me){dx=(+me[0]||0)/10-hero.position.x;dz=(+me[1]||0)/10-hero.position.z;d=Math.hypot(dx,dz);go=d>.12;if(go){var sp=Math.min(d,Math.max(7.2,d*2)*dt);hero.position.x+=dx/d*sp;hero.position.z+=dz/d*sp;}S.score=+me[2]||0;paint();if(+me[3]===rd)O.forEach(function(b){if((+me[4]||0)>>b.k&1&&!b.off){sparks(b.x,1.2,b.z,null,14,4);gone(b);}});if(+me[6]!==mvN){mvN=+me[6]||0;mv=+me[5]||0;mvT=2.6;}}
        else{dx=(key.ArrowRight?1:0)-(key.ArrowLeft?1:0);dz=(key.ArrowDown?1:0)-(key.ArrowUp?1:0);
          if(tgt&&!dx&&!dz){v2.set(tgt[0],tgt[1]);ray.setFromCamera(v2,cam);if(ray.ray.intersectPlane(pl,hit)){dx=hit.x-hero.position.x;dz=hit.z-hero.position.z;if(Math.hypot(dx,dz)<.25)dx=dz=0;}}
          d=Math.hypot(dx,dz);stun=Math.max(0,stun-dt);go=d>0&&S.phase==='free'&&!stun;if(go){hero.position.x+=dx/d*7.2*dt;hero.position.z+=dz/d*7.2*dt;var h=Math.hypot(hero.position.x,hero.position.z);if(h>R){hero.position.x*=R/h;hero.position.z*=R/h;}}VX=go?Math.round(dx/d*72):0;VZ=go?Math.round(dz/d*72):0;}
        H.run=go?1:0;if(go){var q=Math.atan2(dx,dz)-H.face;H.face+=Math.atan2(Math.sin(q),Math.cos(q));}else if(S.phase==='end')H.face=Math.round(H.face/6.283)*6.283;
        if(mvT>0){mvT-=dt;if(mvT<=0)mv=0;}
        tiles.forEach(function(t,k){t.material.emissiveIntensity=.06+Math.max(0,Math.sin(time*3.2+k*.9))*.32;});db.rotation.y+=dt;beams.forEach(function(b,k){b.rotation.z=Math.sin(time*.9+k*1.6)*.75;b.rotation.x=-.5+Math.cos(time*.7+k*2)*.35;});
        /* everybody holds a sparkler, and the numbers glitter */
        function glit(x,y,z,n){for(var i=0;i<n;i++)near.add(x,y,z,rnd(-2,2),rnd(-1,2.4),rnd(-2,2),Math.random()<.6?'#fde047':'#ffffff',rnd(.25,.5),1.5);}
        wand.position.set(hero.position.x+.62,1.75+Math.sin(time*6)*.15,hero.position.z+.25);if(Math.random()<dt*45)glit(wand.position.x,wand.position.y+.35,wand.position.z,2);
        if(Math.random()<dt*20&&O.length){var go1=O[Math.floor(Math.random()*O.length)];if(!go1.off)glit(go1.x+rnd(-.7,.7),1.2+rnd(-.4,.4),go1.z+.2,1);}
        /* the others: where they really are, what they grabbed, what they dance */
        var top=[{u:NET.me,s:S.score,me:1}];
        Object.keys(C.all).forEach(function(u){var o=C.all[u],p=o.p||[],w=glide(o,dt,7,R);
          if(+p[6]!==o.dn){if(o.dn!==undefined&&+p[5]){o.mv=+p[5];o.mvT=2.6;if(!WATCH&&S.phase==='free'&&mv===o.mv&&time>syncAt){syncAt=time+6;S.score+=3;paint();say('💃 '+T('Together!')+' +3','#f0abfc');snd('ok');}}o.dn=+p[6]||0;}
          if(o.mvT>0){o.mvT-=dt;if(o.mvT<=0)o.mv=0;}limbs(o,dt,w,o.mv||0);if(Math.random()<dt*16)glit(o.g.position.x+.6,2,o.g.position.z+.2,2);top.push({u:u,s:+p[2]||0});
          if(+p[3]===rd){var m=(+p[4]||0)&~(o.rd===rd?o.mk||0:0);if(m)O.forEach(function(b){if(m>>b.k&1&&!b.off){sparks(b.x,1.2,b.z,'#c4b5fd',10,3);gone(b);}});o.mk=+p[4]||0;o.rd=rd;}});
        if(S.phase!=='free')return;
        if((told-=dt)<0){told=.5;top.sort(function(a,b){return b.s-a.s;});bd.textContent=top.length>1?top.slice(0,3).map(function(t,k){return medal(k)+' '+(t.me&&!WATCH?T('You'):t.u)+' '+t.s;}).join('   '):'';}
        var n=Math.floor(NET.now()/ROUND);if(n!==rd)round(n);
        O.forEach(function(o){if(o.off)return;o.t+=dt;o.g.scale.setScalar(Math.max(.01,Math.min(1,o.t*4)));o.g.position.y=Math.sin(time*3+o.k)*.12;
          if(WATCH||stun||o.t<.4||!rule||Math.hypot(o.x-hero.position.x,o.z-hero.position.z)>.95)return;
          if(rule[1](o.n)){combo++;miss=0;S.right++;S.best=Math.max(S.best||0,combo);var p=Math.min(4,1+Math.floor(combo/4));S.score+=p;mask|=1<<o.k;gone(o);snd('star');sparks(o.x,1.2,o.z,null,16,4);tellAll(true);if(combo%4===0){say('🔥 '+combo+' ×'+p,'#fde047');H.cheer=.5;}if(combo%6===0)lv=Math.min(5,lv+1);if(combo%8===0){firework(rnd(-24,24),rnd(20,30),-50,1.1);snd('boom');}}
          else{combo=0;if(++miss>=2){lv=Math.max(1,lv-1);miss=0;}S.score=Math.max(0,S.score-2);stun=.55;H.sad=1;snd('no');say('✗ '+o.n,'#fecaca');shake=still?0:.25;gone(o);}
          paint();});
        if(WATCH)return;
        if(rule&&!O.some(function(o){return !o.off&&rule[1](o.n);}))choose();
        if(turned())tellAll(2);else{NET.send([Math.round(hero.position.x*10),Math.round(hero.position.z*10),S.score,rd,mask,mv,mvN,sx,sz,cm(),CH.n],false);}
        /* a big ornament rolls over the floor every round, at the same place for everybody */
        if(balls.length&&balls[0].userData.rd!==rd){sc.remove(balls[0]);balls=[];}
        var rt=(NET.now()-rd*ROUND)/1000-3;if(rt>0&&rt<4.6){if(!balls.length){var bn=msh(new TH.SphereGeometry(.75,28,20),std(COL[rd%6],{metalness:.5,roughness:.2}),0,.75,0);bn.castShadow=true;var ba=rd*2.399%6.283,bt=ba+Math.PI+Math.sin(rd*1.7)*.35;bn.userData={rd:rd,x:Math.cos(ba)*12,z:Math.sin(ba)*12,dx:Math.cos(bt)*5.6,dz:Math.sin(bt)*5.6};balls.push(bn);}
          var bb=balls[0],bu=bb.userData;bb.position.set(bu.x+bu.dx*rt,.75,bu.z+bu.dz*rt);bb.rotation.z=-bu.dx*rt/.75;bb.rotation.x=bu.dz*rt/.75;
          if(!stun&&S.t>4&&Math.hypot(bb.position.x-hero.position.x,bb.position.z-hero.position.z)<1.1){combo=0;stun=.9;S.score=Math.max(0,S.score-3);paint();H.sad=1;snd('no');say('💥 −3','#fecaca');sparks(hero.position.x,1,hero.position.z,'#ffffff',26,5);}}
        else if(balls.length){sc.remove(balls[0]);balls=[];}},
      end:function(){db.visible=false;beams.forEach(function(b){b.visible=false;});O.forEach(gone);balls.forEach(function(b){sc.remove(b);});},
      cam:function(){var p=cam.aspect<.85;cam.position.set(hero.position.x*.35,p?11.5:9,hero.position.z*.35+(p?14.5:12));look.set(hero.position.x*.35,p?.4:1,hero.position.z*.3-1.6);fit(p?54:42,48);}};
  };

  /* =====================================================================
     the three games played together (MAT-74). What is shared about a player: right answers, score, finish time, throws, target
     ===================================================================== */
  function duel(kind,on){
    var q=null,lock=0,fin=0,shots=0,target='',bd=el('.nyg-board'),paintT=0,ans=null,t0=0;
    var C=crew(on.place,5);TELL=function(){tellAll();};
    if(!WATCH){ans=D.createElement('div');ans.className='nyg-ans off';ans.innerHTML=[0,1,2,3].map(function(k){return '<button type="button" data-k="'+k+'" style="border-color:'+LANE[k]+'">·</button>';}).join('');box.appendChild(ans);ans.querySelectorAll('button').forEach(function(b){b.onclick=function(){pick(+b.dataset.k);};});}
    function tellAll(){if(!WATCH)NET.send([S.right,S.score,fin,shots,target,cm(),CH.n],true);}
    function ask(){q=opt.make(S.asked||0);S.asked=(S.asked||0)+1;q.o=q.opts.slice(0,4);q.t=time;hq.textContent=q.q;hq.classList.toggle('long',q.q.length>20);ans.classList.remove('off');ans.querySelectorAll('button').forEach(function(b,k){b.textContent=q.o[k];b.className='';});}
    function pick(k){
      if(S.phase!=='free'||lock>0||!q||WATCH)return;var ok=q.o[k]===q.a,b=ans.querySelectorAll('button'),lv=q.lv||1;if(opt.said)opt.said(q,ok,clamp(1-(time-q.t)/9,0,1));
      b[k].className=ok?'ok':'no';
      if(ok){S.right++;var sb=streak(true);S.score+=5+lv-1+(sb?S.st>4?2:1:0);if(sb)say('🔥 '+S.st+' '+T('in a row!'),'#fde047');snd('ok');H.cheer=.6;if(on.right)on.right(A);lock=.28;}
      else{streak(false);b[q.o.indexOf(q.a)].className='ok';snd('no');H.sad=1;shake=still?0:.2;say('→ '+q.a,'#fecaca');lock=1.5;}
      ans.classList.add('off');q=null;paint();tellAll();}
    /* everybody in the room with what they did so far; me first */
    function all(){var L=[{u:NET.me,me:!WATCH,n:S.right,s:S.score,f:fin}];Object.keys(C.all).forEach(function(u){var p=C.all[u].p||[];L.push({u:u,n:+p[0]||0,s:+p[1]||0,f:+p[2]||0});});return L;}
    function order(){return all().sort(function(a,b){return kind==='race'?((a.f||1e9)-(b.f||1e9)||b.n-a.n):b.s-a.s;});}
    function place(){var o=order(),i=0;while(i<o.length&&o[i].u!==NET.me)i++;return i;}
    var A={crew:C,all:all,order:order,place:place,tell:tellAll,pick:pick,
      finish:function(){if(fin)return;fin=Math.max(1,Math.round((time-t0)*1000));tellAll();finale();},
      freeze:function(t){lock=Math.max(lock,t);q=null;if(ans)ans.classList.add('off');},
      shoot:function(u){shots++;target=u;tellAll();},
      start:function(){t0=time;if(!WATCH){NET.fill();tellAll();ask();}},
      board:function(h){bd.innerHTML=h;},
      step:function(dt){C.sync();
        if(WATCH){var m=NET.self();if(m){var n=+m[0]||0;if(n>S.right&&on.right){S.right=n;H.cheer=.6;on.right(A);}S.right=n;S.score=+m[1]||0;fin=+m[2]||0;if(+m[3]>shots&&shots>=0&&on.throwAt)on.throwAt(hero.position,m[4]);shots=+m[3]||0;paint();}}
        else if(S.phase==='free'&&lock>0){lock-=dt;if(lock<=0)ask();}
        if((paintT-=dt)<0){paintT=.35;on.board(A);}},
      fin:function(){if(ans)ans.remove();bd.innerHTML='';var o=order(),k=place();S.win=o.length>1&&k===0;if(on.end)on.end(A,k,o.length);}};
    return A;
  }
  function placeBonus(A,k,n){var b=n>1?[30,20,12][k]||5:10;S.bonus+=b;S.sum=medal(k)+' / '+n+' · +'+b;}
  function names(L){return L.slice(0,4).map(function(t,k){return medal(k)+' '+(t.me?T('You'):E(t.u))+' '+t.v;}).join('   ');}
  /* a ball of light or snow that flies from a to b */
  var FLY=[];
  function toss(a,b,c,size,high,then){var m=msh(new TH.SphereGeometry(size,16,12),lit(c,.5),a.x,a.y,a.z);halo(c,size*5,0,0,0,m,.5);FLY.push({m:m,a:a.clone(),b:b.clone(),t:0,h:high,f:then,c:c});}
  function fly(dt){FLY.slice().forEach(function(f){f.t+=dt/.7;var t=Math.min(1,f.t);f.m.position.lerpVectors(f.a,f.b,t);f.m.position.y+=Math.sin(t*Math.PI)*f.h;near.add(f.m.position.x,f.m.position.y,f.m.position.z,0,0,0,f.c,.4,0);if(t>=1){sc.remove(f.m);FLY.splice(FLY.indexOf(f),1);if(f.f)f.f(f.m.position);}});}
  function tiled(a,b,c){var t=tex(256,256,function(x){x.fillStyle=a;x.fillRect(0,0,256,256);for(var j=0;j<4;j++)for(var i=0;i<4;i++){x.fillStyle=(i+j)%2?b:c;x.fillRect(i*64+2,j*64+2,60,60);}});t.wrapS=t.wrapT=TH.RepeatWrapping;return t;}

  B.race=function(){
    var FIN=12,ST=5.2,W1=2.1,LX=[0,-1,1,-2,2,-3,3,-4].map(function(k){return k*W1;}),LEN=FIN*ST;
    skyline(-LEN-70,42,320);water();
    var ice=tiled('#5f86d8','#7ea6ee','#8fb6f6');ice.repeat.set(5,24);var fl=msh(new TH.PlaneGeometry(W1*9,LEN+30),new TH.MeshStandardMaterial({map:ice,roughness:.12,metalness:.35}),-W1/2+W1/2,0,-LEN/2);fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;
    [-W1*4.5,W1*4.5].forEach(function(x,i){msh(new TH.BoxGeometry(.25,.4,LEN+30),new TH.MeshBasicMaterial({color:i?0x38bdf8:0xf472b6}),x,.2,-LEN/2);for(var k=0;k<7;k++){var z=6-k*12;msh(new TH.CylinderGeometry(.09,.13,5,10),std('#5b45a8',{metalness:.4}),x,2.5,z);halo('#ffd98a',2.6,x,5.1,z,sc,.6);}});
    for(var k=0;k<7;k++)lightsLine([-W1*4.5,4.9,6-k*12],[W1*4.5,4.9,6-k*12],-1,18);
    for(k=1;k<FIN;k++){var ln=msh(new TH.PlaneGeometry(W1*9,.12),new TH.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.35}),0,.02,-k*ST);ln.rotation.x=-Math.PI/2;}
    var arch=new TH.Group();arch.position.z=-LEN;sc.add(arch);msh(new TH.TorusGeometry(W1*4.6,.35,14,60,Math.PI),lit('#fde047',.9),0,1.5,0,arch);var ty=neon(String(year),'#f472b6',13);ty.position.set(0,W1*4.6+4,0);arch.add(ty);var ck=clockFace(2,arch,0,7.4,-.4);
    var z=0,A=duel('race',{place:function(o,k){o.g.position.set(LX[k%7+1],0,0);o.z=0;o.face=Math.PI;},
      right:function(A){sparks(hero.position.x,.3,hero.position.z+.4,'#bfdbfe',26,4);if(S.right>=FIN&&!WATCH){firework(0,20,hero.position.z-40,1.2);snd('boom');A.finish();}},
      board:function(A){A.board(names(A.order().map(function(t){t.v=t.f?'🏁':t.n+'/'+FIN;return t;})));},end:placeBonus});
    hero.position.set(0,0,0);H.face=Math.PI;
    return {limit:75,free:true,any:true,endFace:0,get sky(){return [0,17,hero.position.z-34,20];},start:A.start,fin:A.fin,key:function(k,d){if(d&&/^[1-4]$/.test(k))A.pick(+k-1);},go:A.pick,
      step:function(dt){A.step(dt);var ml=S.phase==='end'?0:WATCH?.4:clamp(1-S.t/75,0,1)*(S.phase==='free'?1:0)+(S.phase==='free'?0:1);ck.m.rotation.z=ml*Math.PI/3;ck.h.rotation.z=ml*Math.PI/36;z+=(Math.min(FIN,S.right)*ST-z)*Math.min(1,dt*2.6);var v=Math.min(FIN,S.right)*ST-z;hero.position.z=-z;H.run=S.phase==='end'?0:clamp(v/2,0,1);
        Object.keys(A.crew.all).forEach(function(u){var o=A.crew.all[u],w=Math.min(FIN,+(o.p||[])[0]||0)*ST;o.z+=(w-o.z)*Math.min(1,dt*2.6);o.g.position.z=-o.z;if((o.p||[])[2]>0)o.cheer=.3;limbs(o,dt,w-o.z>.4,0);});},
      cam:function(){var p=cam.aspect<.85;cam.position.set(0,p?7.6:5.6,hero.position.z+(p?11:9.5));look.set(0,p?.2:.8,hero.position.z-(p?4.5:5));fit(p?50:60,54);}};
  };

  B.ball=function(){
    var H0=2.6,TOP=15,y=H0,goal=0,won=false,RR=4.6;
    skyline(-90,40,260);var sq=tiled('#33206f','#402a86','#372378');sq.repeat.set(24,24);var fl=msh(new TH.PlaneGeometry(160,160),new TH.MeshStandardMaterial({map:sq,roughness:.45,metalness:.15}),0,0,-20);fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;
    msh(new TH.CylinderGeometry(1.5,1.9,1,32),std('#6d28d9',{roughness:.35}),0,.5,-4);msh(new TH.CylinderGeometry(.16,.2,TOP+2,14),lit('#a78bfa',.4),0,(TOP+2)/2,-4);
    var ball=new TH.Group();ball.position.set(0,H0,-4);sc.add(ball);var core=msh(new TH.IcosahedronGeometry(1.7,2),new TH.MeshStandardMaterial({color:0xffffff,flatShading:true,metalness:.55,roughness:.2,emissive:0xf59e0b,emissiveIntensity:.2}),0,0,0,ball),gl=halo('#fde047',7,0,0,0,ball,.3);
    var ring=msh(new TH.TorusGeometry(1.9,.1,10,48),lit('#f472b6',.8),0,TOP,-4);ring.rotation.x=Math.PI/2;var ty=neon(String(year),'#fde047',15);ty.position.set(0,TOP+4.5,-6);ty.material.opacity=.25;sc.add(ty);
    lightsLine([-11,8,-9],[0,TOP+1,-4],1.4,24);lightsLine([0,TOP+1,-4],[11,8,-9],1.4,24);
    function spot(k){var a=[Math.PI/2,2.35,.79,2.95,.19,3.5,-.36,1.96][k];return [Math.cos(a)*RR,Math.sin(a)*RR-1.6];}
    function give(o,c){toss(new TH.Vector3(o.x,1.6,o.z),ball.position,c,.22,2.2,function(p){sparks(p.x,p.y,p.z,c,14,4);});}
    function total(A){return A.all().reduce(function(a,t){return a+t.n;},0);}
    var A=duel('ball',{place:function(o,k){var s=spot(k%7+1);o.g.position.set(s[0],0,s[1]);o.face=Math.atan2(-s[0],-4-s[1]);o.n=null;o.c=COL[k%6];},
      right:function(){give(hero.position,'#fde047');},
      board:function(A){var t=total(A),g=goal||8;A.board('⚡ '+Math.min(t,g)+' / '+g+' · '+E(T('all together'))+'<u><i style="width:'+Math.min(100,Math.round(100*t/g))+'%"></i></u>');},
      end:function(A){S.win=won;var b=won?40:5;S.bonus+=b;S.sum=(won?'🎇 '+T('The ball is up!'):'⚡ '+total(A)+' / '+goal)+' · +'+b;}});
    var s0=spot(0);hero.position.set(s0[0],0,s0[1]);H.face=Math.PI;
    return {limit:60,free:true,any:true,endFace:0,sky:[0,13,-22,17],start:function(){A.start();goal=NET.count()*7;},fin:A.fin,key:function(k,d){if(d&&/^[1-4]$/.test(k))A.pick(+k-1);},go:A.pick,
      step:function(dt){A.step(dt);fly(dt);if(WATCH&&!goal)goal=NET.count()*7;var f=goal?clamp(total(A)/goal,0,1):0;y+=(H0+(TOP-H0)*f-y)*Math.min(1,dt*2);ball.position.y=y;core.rotation.y+=dt*(.5+f*2);core.material.emissiveIntensity=.2+f*.9;gl.material.opacity=.25+f*.5;ty.material.opacity=.25+f*.75;
        Object.keys(A.crew.all).forEach(function(u){var o=A.crew.all[u],n=+(o.p||[])[0]||0;if(o.n!==null&&n>o.n){give(o.g.position,o.c);o.cheer=.5;}o.n=n;if(S.phase==='end')o.cheer=1;limbs(o,dt,false,0);});
        if(goal&&f>=1&&!won){won=true;for(var i=0;i<4;i++)firework(rnd(-20,20),rnd(16,30),-40,1.2);snd('boom');if(!WATCH)finale();}},
      cam:function(){var p=cam.aspect<.85;cam.position.set(Math.sin(time*.25)*.6,p?5.4:4.2,p?17:13.5);look.set(0,p?4.6:5.2,-4);fit(p?46:52,56);}};
  };

  B.snow=function(){
    var aimAt='',safe=0,splat=null;
    skyline(-90,40,260);var sq=tiled('#c7d8f5','#dbe7fb','#e6eefc');sq.repeat.set(20,20);var fl=msh(new TH.PlaneGeometry(160,160),new TH.MeshStandardMaterial({map:sq,roughness:.9,color:0x5f74b4}),0,0,-20);fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;
    [[-9,-13,5.5],[9,-13,5.5],[-13,-7,4.4],[13,-7,4.4],[0,-19,8]].forEach(function(p){for(var k=0;k<4;k++)msh(new TH.ConeGeometry(p[2]*(.42-k*.085),p[2]*.42,20),std(k%2?'#e8f1ff':'#0f766e',{roughness:.8}),p[0],p[2]*(.28+k*.24),p[1]);halo('#fde047',3,p[0],p[2]*1.3,p[1],sc,.9);});
    for(var i=-3;i<=3;i++)msh(new TH.BoxGeometry(1.5,.75+(i%2?.3:0),.6),std('#a9bbe6',{roughness:.95}),i*1.55,.35,2.2);
    lightsLine([-12,7,-9],[12,7,-9],1.6,38);var ty=neon(String(year),'#38bdf8',17);ty.position.set(0,12,-24);sc.add(ty);
    var mark=msh(new TH.TorusGeometry(.75,.07,8,36),new TH.MeshBasicMaterial({color:0xfde047}),0,.06,0);mark.rotation.x=Math.PI/2;mark.visible=false;
    var fall=particles(260,.35);function up(v,h){return new TH.Vector3(v.x,h,v.z);}
    function at(u){return u===NET.me?hero.position:C()[u]&&C()[u].g.position;}
    function C(){return A.crew.all;}
    function throwAt(from,u){var t=at(u);if(!t)return;toss(up(from,1.8),up(t,1.2),'#ffffff',.24,2.6,function(p){sparks(p.x,p.y,p.z,'#ffffff',30,4);if(u===NET.me)hitMe();else if(C()[u])C()[u].hit=.7;});}
    function hitMe(){H.sad=1;shake=still?0:.4;if(WATCH||S.phase!=='free'||time<safe)return;safe=time+6;S.score=Math.max(0,S.score-3);paint();A.freeze(1.3);A.tell();say('❄️ −3','#bae6fd');snd('no');box.style.boxShadow='inset 0 0 120px 40px rgba(224,242,254,.9)';clearTimeout(splat);splat=setTimeout(function(){box.style.boxShadow='';},900);}
    function best(){if(aimAt&&C()[aimAt])return aimAt;var o=A.order().filter(function(t){return t.u!==NET.me;})[0];return o&&o.u||'';}
    var A=duel('snow',{place:function(o,k){var a=Math.PI*(1.5+(k%2?1:-1)*Math.ceil(k/2)*.105);o.g.position.set(Math.cos(a)*9.2,0,4+Math.sin(a)*8.6);o.face=Math.atan2(-o.g.position.x,4-o.g.position.z);o.sh=null;},
      right:function(A){if(WATCH)return;var u=best();if(!u)return;A.shoot(u);S.score+=3;paint();throwAt(hero.position,u);snd('hop');},throwAt:throwAt,
      board:function(A){A.board(names(A.order().map(function(t){t.v=t.s;return t;})));},end:placeBonus});
    hero.position.set(0,0,3.9);H.face=Math.PI;
    return {limit:60,free:true,any:true,endFace:0,sky:[0,13,-20,16],start:A.start,fin:A.fin,key:function(k,d){if(d&&/^[1-4]$/.test(k))A.pick(+k-1);},go:A.pick,
      tap:function(nx,ny){var bd=.3,b='';Object.keys(C()).forEach(function(u){v3.copy(C()[u].g.position);v3.y=1.4;v3.project(cam);var d=Math.hypot((v3.x-nx)*Math.min(1,cam.aspect),(v3.y-ny)*.7);if(d<bd){bd=d;b=u;}});if(b){aimAt=b;snd('star');}},
      step:function(dt){A.step(dt);fly(dt);if(Math.random()<dt*40)fall.add(rnd(-13,13),rnd(8,11),rnd(-10,8),rnd(-.4,.4),-1,rnd(-.4,.4),'#ffffff',4.5,.35);fall.step(dt);
        var t=!WATCH&&S.phase==='free'?best():'',o=t&&C()[t];mark.visible=!!o;if(o){mark.position.x=o.g.position.x;mark.position.z=o.g.position.z;mark.scale.setScalar(1+Math.sin(time*6)*.08);}
        Object.keys(C()).forEach(function(u){var o=C()[u],n=+(o.p||[])[3]||0;if(o.sh!==null&&n>o.sh){throwAt(o.g.position,(o.p||[])[4]);o.cheer=.4;}o.sh=n;o.hit=Math.max(0,(o.hit||0)-dt);limbs(o,dt,false,0);if(o.hit>0)o.b.rotation.z=Math.sin(time*30)*.14;});},
      cam:function(){var p=cam.aspect<.85;cam.position.set(0,p?6.4:5,p?13:11.5);look.set(0,p?1.2:1.9,-3);fit(p?50:56,54);}};
  };

  /* the 3D lobby (MAT-72): a New Year square. Your avatar walks around, the games are lit arches with their player
     counts. Up to 8 people in the same square see each other walk and chat (opt.square()). The places of all others,
     and of people with an older app, are made up on this device. */
  B.plaza=function(){
    var R=9.4,GATES=[['race',200],['ball',220],['snow',240],['party',260],['run',280],['rocket',300],['climb',320],['catch',340]],INF=opt.info(),stands=[],armed=true,mirror=false,first=false,tick=0,lineKey='',gates=[],pals={},tgt=null,held=false,go=null,key={},ray=new TH.Raycaster(),pl=new TH.Plane(new TH.Vector3(0,1,0),0),hit=new TH.Vector3(),v2=new TH.Vector2(),v3=new TH.Vector3(),stuck=0,left=false,VX=0,VZ=0,sx=0,sz=0,here={},hereK='',hereT=0;
    function tellSq(q){if(!NET)return;NET.send([Math.round(hero.position.x*10),Math.round(hero.position.z*10),VX,VZ,cm(),CH.n],q);sx=VX;sz=VZ;}
    TELL=function(){tellSq(true);};
    skyline(-95,40,260);
    var st=tex(256,256,function(x){x.fillStyle='#2e1c66';x.fillRect(0,0,256,256);for(var j=0;j<4;j++)for(var i=0;i<4;i++){x.fillStyle=['#3a2580','#41298c','#352074'][(i*3+j)%3];x.fillRect(i*64+2,j*64+2,60,60);}});st.wrapS=st.wrapT=TH.RepeatWrapping;st.repeat.set(26,26);
    var fl=msh(new TH.PlaneGeometry(180,180),new TH.MeshStandardMaterial({map:st,roughness:.4,metalness:.15}),0,0,-20);fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;
    [[3.2,.07,0xf472b6],[R+.7,.1,0xfde047]].forEach(function(c){var t=msh(new TH.TorusGeometry(c[0],c[1],8,72),new TH.MeshBasicMaterial({color:c[2]}),0,.03,0);t.rotation.x=Math.PI/2;});
    /* the clock tower, the year and the lights */
    var tw=new TH.Group();tw.position.set(0,0,-19);sc.add(tw);msh(new TH.BoxGeometry(5,15,5),std('#4b2f96',{roughness:.7}),0,7.5,0,tw);msh(new TH.BoxGeometry(5.8,5.6,5.8),std('#5b3fb0',{roughness:.6}),0,17,0,tw);msh(new TH.ConeGeometry(4.6,4.6,4),std('#be185d',{roughness:.4}),0,22.1,0,tw).rotation.y=Math.PI/4;var ck=clockFace(2.2,tw,0,17,2.95);halo('#fde047',5,0,24.6,0,tw,.8);
    [-1.3,1.3].forEach(function(x){[4,7.5,11].forEach(function(y){msh(new TH.PlaneGeometry(.9,1.7),new TH.MeshBasicMaterial({color:0xffd98a}),x,y,2.52,tw);});});
    var ty=neon(String(year),'#f472b6',11);ty.position.set(0,9.2,-12.6);sc.add(ty);
    [[-13,-3],[13,-3],[-8.5,-12.5],[8.5,-12.5]].forEach(function(p){msh(new TH.CylinderGeometry(.1,.15,7,10),std('#5b45a8',{metalness:.4}),p[0],3.5,p[1]);msh(new TH.SphereGeometry(.32,14,10),new TH.MeshBasicMaterial({color:0xffe9b0}),p[0],7.1,p[1]);halo('#ffd98a',3.4,p[0],7.1,p[1],sc,.55);});
    lightsLine([-13,6.8,-3],[-8.5,6.8,-12.5],1,18);lightsLine([-8.5,6.8,-12.5],[8.5,6.8,-12.5],1.4,26);lightsLine([8.5,6.8,-12.5],[13,6.8,-3],1,18);
    [[-12,2.5,1.1],[-12.9,1.2,.8],[12,2.5,1.1],[12.8,1.1,.8],[-6.6,-10.6,.9],[6.6,-10.6,.9]].forEach(function(p,i){var g=gift(p[2],COL[i%6],i%2?'#ffffff':'#fde047');g.position.set(p[0],p[2]/2,p[1]);g.rotation.y=i;sc.add(g);});
    /* the big sign under the year: the countdown, or what is going on */
    var sg=new TH.Mesh(new TH.PlaneGeometry(9.4,1.5),new TH.MeshBasicMaterial({transparent:true,depthWrite:false,fog:false}));sg.position.set(0,6.7,-12.4);sg.renderOrder=4;sg.visible=false;sc.add(sg);
    function swap(m,t){if(m.map)m.map.dispose();m.map=t;m.needsUpdate=true;}
    function line(){INF=opt.info();var k=INF.line||'';if(k!==lineKey){lineKey=k;sg.visible=!!k;if(k)swap(sg.material,tex(1024,164,function(x){rrect(x,8,8,1008,148,60);x.fillStyle='rgba(20,12,54,.94)';x.fill();x.lineWidth=8;x.strokeStyle='#fde047';x.stroke();x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';var z=84;do{x.font='900 '+z+'px system-ui,-apple-system,Roboto,sans-serif';z-=4;}while(x.measureText(k).width>950&&z>24);x.fillText(k,512,86);}));}
      var d=new Date(),h=d.getHours()%12+d.getMinutes()/60;ck.m.rotation.z=-d.getMinutes()*Math.PI/30;ck.h.rotation.z=-h*Math.PI/6;}
    /* the stands: rewards, leaderboard, mirror, how it works, and the owner's throne and test lab */
    function emo(ch,w,p,y){var o=new TH.Sprite(new TH.SpriteMaterial({transparent:true,depthWrite:false,fog:false,map:tex(128,128,function(x){x.font='96px system-ui';x.textAlign='center';x.textBaseline='middle';x.fillText(ch,64,70);})}));o.scale.set(w,w,1);o.position.y=y;o.renderOrder=5;p.add(o);return o;}
    function label(txt,c){return tex(384,84,function(x){rrect(x,5,5,374,74,34);x.fillStyle='rgba(20,12,54,.92)';x.fill();x.lineWidth=5;x.strokeStyle=c;x.stroke();x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';var z=40;do{x.font='900 '+z+'px system-ui,-apple-system,Roboto,sans-serif';z-=2;}while(x.measureText(txt).width>340&&z>16);x.fillText(txt,192,44);});}
    var nar=cam.aspect<.85,SX=nar?3.45:4.6,SZ=nar?-.5:.2,SB=nar?3.1:3.7;   /* closer together on a phone, so they are in view */
    function stand(id,x,z,c,txt,ly){var g=new TH.Group();g.position.set(x,0,z);g.rotation.y=Math.atan2(-x*.45,8-z);var p=msh(new TH.CircleGeometry(1.3,32),new TH.MeshBasicMaterial({color:c,transparent:true,opacity:.35}),0,.03,.5,g);p.rotation.x=-Math.PI/2;halo(c,4,0,1,-.6,g,.35);
      var l=new TH.Sprite(new TH.SpriteMaterial({map:label(txt,c),transparent:true,depthWrite:false,fog:false}));l.scale.set(2,.44,1);l.position.y=ly;l.renderOrder=6;g.add(l);sc.add(g);var o={id:id,g:g,l:l};stands.push(o);return o;}
    var sR=stand('rew',-SX,SZ,'#f472b6',T('Rewards'),3.05);msh(new TH.CylinderGeometry(.72,.85,.85,28),std('#be185d',{roughness:.4}),0,.42,0,sR.g);msh(new TH.TorusGeometry(.74,.06,8,30),lit('#fde047',.8),0,.86,0,sR.g).rotation.x=Math.PI/2;var md=null,mdK='';
    [[-1.05,.1,.62,'#38bdf8'],[1.05,.15,.5,'#a78bfa']].forEach(function(p){var q=gift(p[2],p[3],'#fde047');q.position.set(p[0],p[2]/2,p[1]);q.rotation.y=.4;sR.g.add(q);});
    var sT=stand('top',SX,SZ,'#38bdf8',T('Leaderboard'),3.75);[-1.15,1.15].forEach(function(x){msh(new TH.CylinderGeometry(.07,.09,3.2,10),std('#f5b301',{metalness:.6}),x,1.6,-.05,sT.g);});msh(new TH.BoxGeometry(2.6,2.3,.1),std('#1b1440'),0,2.1,-.02,sT.g);var bd=msh(new TH.PlaneGeometry(2.5,2.2),new TH.MeshBasicMaterial({fog:false}),0,2.1,.05,sT.g),bdK='';
    var sM=stand('me',-SX*.93,4.7,'#a78bfa',T('Your avatar'),3.05);msh(new TH.TorusGeometry(.95,.1,10,40),std('#f5b301',{metalness:.7,roughness:.3}),0,1.45,0,sM.g).scale.y=1.35;var gl=msh(new TH.CircleGeometry(.95,40),new TH.MeshBasicMaterial({map:tex(128,128,function(x){var g=x.createLinearGradient(0,0,128,128);g.addColorStop(0,'#c4b5fd');g.addColorStop(.45,'#f5f3ff');g.addColorStop(.55,'#a5b4fc');g.addColorStop(1,'#7dd3fc');x.fillStyle=g;x.fillRect(0,0,128,128);})}),0,1.45,-.01,sM.g);gl.scale.y=1.35;msh(new TH.BoxGeometry(1,.16,.5),std('#f5b301',{metalness:.6}),0,.08,0,sM.g);
    var sI=stand('info',SX*.93,4.7,'#4ade80',T('How it works'),2.75);msh(new TH.CylinderGeometry(.08,.11,1.2,10),std('#5b45a8'),0,.6,0,sI.g);msh(new TH.BoxGeometry(1.7,1.2,.12),std('#166534'),0,1.75,0,sI.g);emo('ℹ️',.95,sI.g,1.75).position.z=.75;
    if(opt.boss){var sB=stand('boss',-SB,-4.1,'#fde047',T('Owner'),3.45);[[1.3,.5,1,0,.35,0],[1.3,2,.22,0,1.2,-.5],[.2,.5,1,-.6,.8,0],[.2,.5,1,.6,.8,0]].forEach(function(b,i){msh(new TH.BoxGeometry(b[0],b[1],b[2]),std(i?'#be185d':'#f5b301',{metalness:i?0:.6,roughness:.4}),b[3],b[4],b[5],sB.g);});emo('👑',.95,sB.g,2.6);
      var sL=stand('test',SB,-4.1,'#facc15',T('Test zone'),3.05);msh(new TH.CylinderGeometry(.8,.9,.8,24),std('#334155',{metalness:.3}),0,.4,0,sL.g);msh(new TH.ConeGeometry(.6,1.1,24,1,true),new TH.MeshStandardMaterial({color:0x5eead4,transparent:true,opacity:.65,side:TH.DoubleSide,roughness:.1}),0,1.4,0,sL.g);emo('🧪',.9,sL.g,2.2);}
    var arrow=emo('⬇️',1.1,sc,6.2),hotNow='',fwT=0,showT=0,told=false;arrow.visible=false;
    function goalPill(){var b=gp.querySelector('.nx'),g=INF.goal,k=g?g.e+g.t+g.v+'/'+g.n+INF.tip:'';if(k===gp.k)return;gp.k=k;b.style.display=g?'':'none';if(g)b.innerHTML=g.e+' '+E(g.t)+' · '+g.v+' / '+g.n+' · +'+g.p+'<u><i style="width:'+Math.round(100*g.v/g.n)+'%"></i></u>';}
    gp.querySelector('.nx').onclick=function(){if(INF.tip)G.enter(INF.tip);};
    /* your own firework, as often as you like */
    gp.querySelector('.fw').onclick=function(){if(fwT>0)return;fwT=.45;var x=hero.position.x,z=hero.position.z;H.cheer=.8;snd('hop');for(var i=0;i<26;i++)near.add(x+.5,1.8+i*.22,z,rnd(-.3,.3),rnd(3,7),0,i%2?'#fdba74':'#fde047',.5+i*.02,.4);setTimeout(function(){if(!alive)return;firework(x*1.5+rnd(-5,5),rnd(15,23),-24,.75);snd('boom');},420);};
    /* 2, 0, 2 and 7 are hidden in the square */
    var digs=[];if(opt.hunt)[[-7.7,2.6],[7.5,-1.5],[1.6,7.7],[-1.5,-6.6]].forEach(function(p,i){if(opt.hunt[i])return;var g=new TH.Group(),n=neon('2027'[i],COL[i],3.4);g.position.set(p[0],0,p[1]);n.name='';n.position.y=.85;g.add(n);halo(COL[i],2,0,.8,-.1,g,.5);sc.add(g);digs.push({g:g,n:n,i:i});});
    function boards(){
      goalPill();
      var m=INF.medal+'|'+INF.goals;if(m!==mdK){mdK=m;if(md){sR.g.remove(md);md.material.map.dispose();}md=emo(INF.medal,1.35,sR.g,1.75);swap(sR.l.material,label('🎯 '+INF.goals,'#f472b6'));}
      var k=JSON.stringify(INF.top);if(k!==bdK){bdK=k;swap(bd.material,tex(512,450,function(x){x.fillStyle='#1b1440';x.fillRect(0,0,512,450);x.fillStyle='#fde047';x.textBaseline='middle';x.textAlign='center';x.font='900 46px system-ui,sans-serif';x.fillText('🏆 '+year,256,48);INF.top.slice(0,5).forEach(function(t,i){var y=122+i*66;if(t.me){x.fillStyle='rgba(253,224,71,.22)';x.fillRect(14,y-32,484,62);}x.fillStyle='#fff';x.font='800 38px system-ui,sans-serif';x.textAlign='left';x.fillText((MED[i]||'  '+(i+1)+'.')+' '+String(t.u).slice(0,12),26,y);x.textAlign='right';x.fillStyle='#fde047';x.fillText(t.s,486,y);});if(!INF.top.length){x.fillStyle='#ddd6fe';x.font='800 60px system-ui';x.fillText('⭐ ⭐ ⭐',256,230);}}));}}
    function mirrorOn(on,f){mirror=on;if(on)chat(false);if(youTag)youTag.visible=!on;first=!!f;tgt=null;go=null;box.classList.toggle('mir',on);H.face=0;H.cheer=on?1:0;mir.querySelector('b').textContent=T(f?'First, your avatar':'Your avatar');mir.querySelector('.y span').textContent=T(f?'Go to the lobby':'Done');if(!on&&opt.ready)opt.ready();}
    function visit(id){chat(false);armed=false;tgt=null;go=null;held=false;key={};snd('star');if(id==='me')return mirrorOn(true,false);opt.open(id);}
    /* two spark fountains */
    var founts=[[-3.1,-11.4],[3.1,-11.4]].map(function(p){msh(new TH.CylinderGeometry(.35,.55,.7,18),std('#be185d',{metalness:.3}),p[0],.35,p[1]);return p;});
    /* the games */
    function sign(g,n){return tex(512,300,function(x){var m=MODES[g==='party'?'lobby':g],f=!!INF.lock||g!=='party'&&n>=opt.cap;rrect(x,8,8,496,284,46);x.fillStyle='rgba(20,12,54,.92)';x.fill();x.lineWidth=12;x.strokeStyle=f?'#ef4444':INF.hot===g?'#fde047':LCOL[g];if(INF.hot===g&&!f){x.shadowColor='#fde047';x.shadowBlur=30;}x.stroke();x.shadowBlur=0;
      x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='96px system-ui';x.fillText(INF.hot===g&&!INF.lock?'⭐'+m.e+'⭐':m.e,256,76);var t=T(m.n),z=50;do{x.font='900 '+z+'px system-ui,-apple-system,Roboto,sans-serif';z-=3;}while(x.measureText(t).width>450&&z>20);x.fillText(t,256,164);
      x.font='800 42px system-ui,-apple-system,Roboto,sans-serif';x.fillStyle=f?'#fecaca':'#fde047';x.fillText(INF.lock?INF.lock:g==='party'?'👥 '+n:f?T('FULL')+' '+opt.cap+' / '+opt.cap:'👥 '+n+' / '+opt.cap,256,236);});}
    var LCOL={run:LANE[0],rocket:'#a78bfa',party:'#fde047',climb:LANE[1],catch:'#fb923c',race:'#4ade80',ball:'#facc15',snow:'#7dd3fc'};
    var tiles=[],tg=new TH.BoxGeometry(1,.06,1);   /* a small lit party floor in front of its arch */
    GATES.forEach(function(d){var a=d[1]*Math.PI/180,g=new TH.Group(),c=LCOL[d[0]],w=d[0]==='party'?1.5:1.25;g.position.set(Math.cos(a)*R,0,Math.sin(a)*R);g.rotation.y=Math.atan2(-g.position.x,-g.position.z);
      msh(new TH.TorusGeometry(w,.16,12,36,Math.PI),lit(c,.9),0,1.8,0,g);[-w,w].forEach(function(x){msh(new TH.CylinderGeometry(.16,.2,1.8,14),lit(c,.9),x,.9,0,g);});
      var film=msh(new TH.PlaneGeometry(w*2-.1,2.8),new TH.MeshBasicMaterial({color:c,transparent:true,opacity:.3,side:TH.DoubleSide,depthWrite:false}),0,1.4,0,g);halo(c,4.4,0,1.6,-.4,g,.5);var pad=msh(new TH.CircleGeometry(1.4,32),new TH.MeshBasicMaterial({color:c,transparent:true,opacity:.35}),0,.02,1,g);pad.rotation.x=-Math.PI/2;
      var s=new TH.Sprite(new TH.SpriteMaterial({map:sign(d[0],0),transparent:true,depthWrite:false,fog:false}));s.scale.set(2.9,1.7,1);s.position.y=4.35;s.renderOrder=5;g.add(s);sc.add(g);gates.push({id:d[0],g:g,s:s,f:film,n:0,k:INF.lock||''});if(d[0]==='party')for(var i=-1;i<=1;i++)for(var j=0;j<3;j++){var tc=COL[(i+1+j*2)%6],tm=msh(tg,std(tc,{emissive:tc,emissiveIntensity:.2}),i*1.05,.03,1.6+j*1.05,g);tm.material.color.multiplyScalar(.4);tiles.push(tm);}});
    /* the others */
    function free(){for(var k=0,x,z;k<12;k++){var a=rnd(0,6.283),d=Math.sqrt(Math.random())*(R-3);x=Math.cos(a)*d;z=Math.sin(a)*d*.85-.6;if(!stands.some(function(q){return Math.hypot(q.g.position.x-x,q.g.position.z-z)<1.7;}))break;}return [x,z];}
    function spotOf(p,k){if(p.g==='lobby')return free();var g=gates.filter(function(x){return x.id===p.g;})[0]||gates[3],f=k%2?1:-1;v3.set(f*(2+.35*(k%3)),0,.9+.5*(k%2)).applyEuler(g.g.rotation).add(g.g.position);return [v3.x,v3.z];}
    var wait=[];
    function sync(){
      var L=opt.people(),want={};L.list.slice(0,opt.max||10).forEach(function(p,k){want[p.u]=1;var key=p.g+JSON.stringify(p.cfg),o=pals[p.u];if(o&&o.key===key)return;if(o&&o.cfg===JSON.stringify(p.cfg)){o.key=key;o.home=p.g;o.to=spotOf(p,k);return;}wait=wait.filter(function(w){return w.p.u!==p.u;});wait.push({p:p,k:k,key:key});});
      wait=wait.filter(function(w){return want[w.p.u];});
      Object.keys(pals).forEach(function(u){if(!want[u]){drop(pals[u]);delete pals[u];}});
      hs.textContent=L.total?'🟢 '+L.total:'';line();boards();
      gates.forEach(function(g){var n=L.counts[g.id]||0;var gk=(INF.lock||'')+(INF.hot===g.id?'*':'');if(n!==g.n||g.k!==gk){g.n=n;g.k=gk;g.s.material.map.dispose();g.s.material.map=sign(g.id,n);g.s.material.needsUpdate=true;}var b=box.querySelector('[data-hub="'+g.id+'"] small');if(b)b.textContent=INF.lock?INF.lock:g.id==='party'?'👥 '+n:n>=opt.cap?T('FULL'):n+'/'+opt.cap;});
    }
    /* one new avatar per frame at most, so the square never stutters */
    function arrive(){var w=wait.shift();if(!w)return;var p=w.p,b;try{b=A3.build(p.cfg);}catch(e){return;}b.traverse(function(m){m.castShadow=false;m.receiveShadow=false;});if(pals[p.u])drop(pals[p.u]);var g=new TH.Group(),s=spotOf(p,w.k);g.add(b);g.add(nameTag(p.u));
      var sh=msh(new TH.CircleGeometry(.5,24),new TH.MeshBasicMaterial({color:0,transparent:true,opacity:.3,depthWrite:false}),0,.025,0,g);sh.rotation.x=-Math.PI/2;g.position.set(s[0],0,s[1]);g.scale.setScalar(.01);sc.add(g);pals[p.u]={g:g,b:b,key:w.key,cfg:JSON.stringify(p.cfg),home:p.g,to:null,rest:rnd(1,6),ph:rnd(0,6),born:0,dance:Math.random()<.5};sparks(s[0],1,s[1],null,14,3);}
    function enter(id){var g=gates.filter(function(x){return x.id===id;})[0];if(left||!g||mirror)return;if(INF.lock||id!=='party'&&g.n>=opt.cap){tgt=null;go=null;stuck=1.2;say(INF.lock?INF.lock+' '+(INF.why||''):'👥 '+T('FULL'),'#fecaca');snd('no');v3.copy(g.g.position).multiplyScalar(.72);hero.position.set(v3.x,0,v3.z);return;}left=true;snd('ok');close(false,id);}
    hero.position.set(0,0,3.4);
    return {hub:true,sky:[0,20,-40,30],enter:enter,sync:sync,visit:visit,mirror:mirrorOn,
      start:sync,
      aim:function(x,y){if(mirror)return;if(x===null){held=false;return;}
        var first=!held;held=true;if(first){go=null;var bd=.17;gates.forEach(function(g){v3.set(g.g.position.x,3,g.g.position.z).project(cam);var d=Math.hypot((v3.x-x)*Math.min(1,cam.aspect),(v3.y-y)*.6);if(v3.z<1&&d<bd){bd=d;go=g;}});stands.forEach(function(g){v3.set(g.g.position.x,1.6,g.g.position.z).project(cam);var d=Math.hypot((v3.x-x)*Math.min(1,cam.aspect),(v3.y-y)*.6);if(v3.z<1&&d<bd*.8){bd=d;go=g;armed=true;}});}
        v2.set(x,y);ray.setFromCamera(v2,cam);if(ray.ray.intersectPlane(pl,hit))tgt=[hit.x,hit.z];},
      key:function(k,down){if(mirror)return;k={a:'ArrowLeft',d:'ArrowRight',w:'ArrowUp',s:'ArrowDown'}[k]||k;if(down&&/^[1-4]$/.test(k))return enter(['run','rocket','climb','catch'][k-1]);key[k]=down;if(down){tgt=null;go=null;}},keyup:true,
      step:function(dt){
        NET=opt.square?opt.square():null;here={};if(NET)NET.list().forEach(function(p){here[p.u]=p;});if((hereT-=dt)<0){hereT=.4;if(cb)cb.style.display=NET&&!mirror?'':'none';if(!NET&&chatOpen())chat(false);var hk=Object.keys(here).map(function(u){return u+(here[u].cfg?1:0);}).join('|');if(hk!==hereK){hereK=hk;sync();}}
        arrive();stuck=Math.max(0,stuck-dt);fwT-=dt;if((tick-=dt)<0){tick=1;line();goalPill();if(hotNow!==(INF.hot||'')){hotNow=INF.hot||'';sync();}}
        var tg0=INF.tip&&!INF.lock&&gates.filter(function(x){return x.id===INF.tip;})[0];arrow.visible=!!tg0;if(tg0){arrow.position.set(tg0.g.position.x,5.85+Math.abs(Math.sin(time*3.4))*.5,tg0.g.position.z+.1);}
        if(INF.show&&!mirror){if(!told){told=true;note('🎇 '+T('Firework show! Everybody sees it now.'),6000);}if((showT-=dt)<0){showT=still?1.4:.38;firework(rnd(-34,34),rnd(18,34),rnd(-60,-38),rnd(.8,1.3));if(Math.random()<.4)snd('boom');}}else told=false;
        digs=digs.filter(function(d){d.n.rotation.y=Math.sin(time*1.6+d.i)*.7;if(mirror||Math.hypot(d.g.position.x-hero.position.x,d.g.position.z-hero.position.z)>1.05)return true;sc.remove(d.g);sparks(d.g.position.x,1,d.g.position.z,COL[d.i],50,5);snd('ok');H.cheer=1;opt.found(d.i);return false;});stands.forEach(function(q,k){q.l.position.y+=Math.cos(time*1.7+k)*.0012;});if(md)md.position.y=1.75+Math.sin(time*2)*.08;
        var dx=(key.ArrowRight?1:0)-(key.ArrowLeft?1:0),dz=(key.ArrowDown?1:0)-(key.ArrowUp?1:0),d;
        if(!dx&&!dz&&go){dx=go.g.position.x-hero.position.x;dz=go.g.position.z-hero.position.z;}
        else if(!dx&&!dz&&tgt){dx=tgt[0]-hero.position.x;dz=tgt[1]-hero.position.z;if(Math.hypot(dx,dz)<.2){dx=dz=0;if(!held)tgt=null;}}
        d=Math.hypot(dx,dz);var mv=d>0&&!stuck;VX=mv?Math.round(dx/d*64):0;VZ=mv?Math.round(dz/d*64):0;H.run+=((mv?1:0)-H.run)*Math.min(1,dt*10);
        if(mv){hero.position.x+=dx/d*6.4*dt;hero.position.z+=dz/d*6.4*dt;var h=Math.hypot(hero.position.x,hero.position.z);if(h>R+.1){hero.position.x*=(R+.1)/h;hero.position.z*=(R+.1)/h;}var q=Math.atan2(dx,dz)-H.face;H.face+=Math.atan2(Math.sin(q),Math.cos(q));}
        gates.forEach(function(g,k){g.f.material.opacity=.24+Math.sin(time*2.4+k)*.1;g.s.position.y=4.35+Math.sin(time*1.6+k)*.08;if(!stuck&&!left&&Math.hypot(g.g.position.x-hero.position.x,g.g.position.z-hero.position.z)<.95)enter(g.id);});
        if(left)return;
        var nr=99;stands.forEach(function(q){var x=hero.position.x-q.g.position.x,z=hero.position.z-q.g.position.z,l=Math.hypot(x,z)||.01;nr=Math.min(nr,l);if(l<1.15){hero.position.x=q.g.position.x+x/l*1.15;hero.position.z=q.g.position.z+z/l*1.15;}if(l<1.45&&armed&&!mirror&&!stuck)visit(q.id);});if(nr>2)armed=true;
        if(NET){var va=Math.hypot(VX,VZ),vb=Math.hypot(sx,sz);if((va>0)!==(vb>0)||va>0&&(VX*sx+VZ*sz)/(va*vb)<.92)tellSq(2);else NET.send([Math.round(hero.position.x*10),Math.round(hero.position.z*10),sx,sz,cm(),CH.n],false);}
        tiles.forEach(function(t,k){t.material.emissiveIntensity=.12+Math.max(0,Math.sin(time*3.4+k*1.3))*.6;});
        founts.forEach(function(p){if(Math.random()<dt*40)near.add(p[0],.8,p[1],rnd(-1.4,1.4),rnd(6,10),rnd(-1.4,1.4),Math.random()<.6?'#fde047':'#fda4af',rnd(.8,1.3),3);});
        Object.keys(pals).forEach(function(u){var o=pals[u],g=o.g,U2=o.b.userData,s,wk=false;if(o.born<1){o.born=Math.min(1,o.born+dt*2.5);g.scale.setScalar(Math.max(.01,ease(o.born)));}
          var lv=here[u];if(lv){o.p=lv.p;o.at=lv.at;o.u=u;if(!o.lv){o.lv=true;o.nk='';}o.to=null;o.dance=false;hear(o,4);wk=glide(o,dt,2,R+.1);var fc=(o.face||0)-o.b.rotation.y;o.b.rotation.y+=Math.atan2(Math.sin(fc),Math.cos(fc))*Math.min(1,dt*9);}
          else if(o.to){var x=o.to[0]-g.position.x,z=o.to[1]-g.position.z,l=Math.hypot(x,z);if(l<.15)o.to=null;else{wk=true;g.position.x+=x/l*2.6*dt;g.position.z+=z/l*2.6*dt;var q=Math.atan2(x,z)-o.b.rotation.y;o.b.rotation.y+=Math.atan2(Math.sin(q),Math.cos(q))*Math.min(1,dt*8);}}
          else{o.rest-=dt;var f=Math.atan2(cam.position.x-g.position.x,cam.position.z-g.position.z)-o.b.rotation.y;o.b.rotation.y+=Math.atan2(Math.sin(f),Math.cos(f))*Math.min(1,dt*2);if(o.rest<0&&o.home==='lobby'){o.rest=rnd(4,11);o.dance=Math.random()<.6;o.to=free();}}
          var ax=g.position.x-hero.position.x,az=g.position.z-hero.position.z,al=Math.hypot(ax,az);if(!lv){if(o.lv){o.lv=false;o.cn=undefined;}}if(!lv&&al<1.05){if(al<.01){ax=1;al=1;}g.position.x+=ax/al*4*dt;g.position.z+=az/al*4*dt;}   /* make room for you */
          s=time*(wk?8:6)+o.ph;var dn=!wk&&o.dance;o.b.position.y=wk?Math.abs(Math.sin(s))*.09:dn?Math.abs(Math.sin(s))*.14:0;
          (U2.legs||[]).forEach(function(m,i){m.rotation.x=wk?(i?1:-1)*Math.sin(s)*.7:0;});
          (U2.arms||[]).forEach(function(m){var k=m.userData.side;m.rotation.x=wk?k*Math.sin(s)*.6:0;m.rotation.z=k*(m.userData.hold+(dn?1.2+Math.sin(s+k)*.9:0));});});},
      cam:function(){if(mirror){cam.position.set(hero.position.x+Math.sin(time*.5)*.5,1.9,hero.position.z+5.4);look.set(hero.position.x,cam.aspect<.85?.95:.75,hero.position.z);fit(30,46);return;}var p=cam.aspect<.85,k=p?.8:.55;cam.position.set(hero.position.x*k,p?5.6:4.9,hero.position.z*.8+(p?10.6:9.6));look.set(hero.position.x*k,p?(opt.tools&&BH<740?1.1:2.5):2.4,hero.position.z*.8-4);fit(p?46:56,54);}};
  };

  /* keep the important part in view on tall phones and wide screens: hf = width angle, vf = height angle */
  function fit(hf,vf){var v=2*Math.atan(Math.tan(hf*Math.PI/360)/cam.aspect)*180/Math.PI,f=clamp(Math.max(vf,v),vf,78);if(Math.abs(cam.fov-f)>.05){cam.fov=f;cam.updateProjectionMatrix();}}
  var BW=0,BH=0;   /* BH: the owner's extra row on a short phone: the lobby camera looks lower, so the avatar sits above it */
  function size(){var w=box.clientWidth||W.innerWidth,h=box.clientHeight||W.innerHeight;if(w===BW&&h===BH)return;BW=w;BH=h;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();}
  size();G=B[mode]();
  var noteT=0;
  function note(t,ms){clearTimeout(noteT);hq.textContent=t||'';hq.classList.add('long');if(t)noteT=setTimeout(function(){hq.textContent='';},ms||7000);}
  if(HUB){S.phase='hub';G.start();note(opt.note||T('Walk into an arch to play, or tap a game below.'));
    box.querySelectorAll('[data-hub]').forEach(function(b){b.onclick=function(){G.enter(b.dataset.hub);};});box.querySelectorAll('[data-st]').forEach(function(b){b.onclick=function(){G.visit(b.dataset.st);};});
    mir.querySelector('.y').onclick=function(){G.mirror(false);};mir.querySelector('.e').onclick=opt.edit;if(opt.first)G.mirror(true,true);}

  if(WATCH){box.classList.add('watch');hb.parentNode.style.display='none';S.phase=NET?'free':'idle';G.start();}
  else if(NET&&NET.start&&NET.start()>Date.now()+2400)S.phase='wait';
  /* ---- input: tap, swipe, drag, keys ---- */
  var pd=null;
  function norm(e){var b=box.getBoundingClientRect();return [((e.clientX-b.left)/b.width)*2-1,1-((e.clientY-b.top)/b.height)*2];}
  box.addEventListener('pointerdown',function(e){if(opt.active)opt.active();if(e.target.closest('button')||e.target.closest('.nyg-hub')||e.target.closest('.nyg-chat'))return;if(chatOpen())chat(false);if(HUB&&e.target.closest('.nyg-mir'))return;e.preventDefault();if(WATCH)return;if(S.phase==='wait'){H.cheer=1;snd('star');sparks(hero.position.x,2.2,hero.position.z,null,24,5);}var n=norm(e);pd={x:e.clientX,y:e.clientY,used:false};if(G.drag)G.drag(n[0]);if(G.aim)G.aim(n[0],n[1]);});
  box.addEventListener('pointermove',function(e){if(G.drag&&!WATCH&&(pd||e.pointerType==='mouse'))G.drag(norm(e)[0]);if(G.aim&&pd){var m=norm(e);G.aim(m[0],m[1]);}if(pd&&G.swipe&&!pd.used&&Math.abs(e.clientX-pd.x)>34){pd.used=true;G.swipe(e.clientX>pd.x?1:-1);}});
  function up(e){if(!pd)return;var q=pd;pd=null;if(G.aim)G.aim(null);if(q.used||!G.tap||S.phase!=='ask'&&mode!=='run'&&!G.any)return;if(e.type==='pointerup'){var n=norm(e);G.tap(n[0],n[1]);}}
  box.addEventListener('pointerup',up);box.addEventListener('pointercancel',function(){pd=null;if(G.aim)G.aim(null);});
  function kd(e){if(opt.active)opt.active();if(e.target&&e.target.tagName==='INPUT'&&box.contains(e.target)){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();e.target.blur();chat(false);}return;}if(e.key==='Escape'){if(chatOpen())return chat(false);if(opt.back&&opt.back())return;leave();return;}if(opt.busy&&opt.busy())return;if(e.repeat)return;if((e.key==='c'||e.key==='C')&&cb&&!e.ctrlKey&&!e.metaKey&&cb.style.display!=='none'){e.preventDefault();e.stopPropagation();return chat(!chatOpen());}if(/^(Arrow|[1-4]$|[adws]$)/.test(e.key)){e.preventDefault();e.stopPropagation();if(S.phase!=='intro'&&G.key&&!WATCH)G.key(e.key,true);}}
  function ku(e){if(G.keyup)G.key(e.key,false);}
  W.addEventListener('keydown',kd,true);W.addEventListener('keyup',ku,true);W.addEventListener('resize',size);
  /* a folding phone says "resize" before the page has its new size: follow the box itself, or the picture stays squashed */
  var ro=W.ResizeObserver?new W.ResizeObserver(size):null;if(ro)ro.observe(box);
  function leave(){if(S.phase==='end')return close(true);close(false);}
  el('.nyg-x').onclick=leave;
  el('.nyg-s').onclick=function(){var on=!soundOn();try{localStorage.setItem('mx_ny_sound',on?'on':'off');}catch(e){}this.textContent=on?'🔊':'🔇';if(on)snd('star');};

  var closed=false;
  function close(finished,to){
    if(closed)return;closed=true;alive=false;cancelAnimationFrame(raf);
    W.removeEventListener('keydown',kd,true);W.removeEventListener('keyup',ku,true);W.removeEventListener('resize',size);if(W.visualViewport)W.visualViewport.removeEventListener('resize',lift);if(ro)ro.disconnect();
    var res={score:S.score+S.bonus,right:S.right,total:N||S.asked||0,best:S.best||0,win:!!S.win};
    try{r.dispose();r.forceContextLoss();}catch(e){}
    box.remove();
    if(to)opt.enter(to);else if(finished)opt.done(res);else if(opt.quit)opt.quit();
  }

  /* ---- the loop. Time only moves while the page is on screen, so a phone call never costs an answer ---- */
  var last=0,slow=0,frames=0,cd=-1,auto=0;
  function step(dt){
    time+=dt;S.t+=(S.phase==='ask'&&!S.hold)||S.phase==='end'||S.phase==='intro'||S.phase==='free'?dt:0;if(S.phase==='show')S.show+=dt;
    if(S.phase==='wait'){var w=(NET.start()-Date.now())/1000,wn=NET.count();if(w<=2.4){S.phase='intro';S.t=0;}else{var wk=Math.ceil(w)+'|'+wn;if(wk!==S.wk){S.wk=wk;big.innerHTML='<small>'+MODES[mode].e+' '+E(T(MODES[mode].n))+'</small>'+Math.ceil(w)+'<small>👥 '+wn+' / 8 · '+E(T('Waiting for players…'))+'</small>';}}}
    if(S.phase==='intro'){var n=3-Math.floor(S.t/.8);if(n!==cd){cd=n;if(n>0){big.innerHTML='<small>'+MODES[mode].e+' '+E(T(MODES[mode].n))+'</small>'+n+'<small>'+E(T(MODES[mode].h))+'</small>';snd('hop');H.cheer=.7;}else{big.innerHTML='';G.start();if(G.free){S.phase='free';S.t=0;S.limit=G.limit;}else next();}}}
    if(S.phase==='free'&&!WATCH){hb.style.transform='scaleX('+clamp(1-S.t/S.limit,0,1)+')';if(S.t>S.limit)finale();}
    if(S.phase==='ask'){hb.style.transform='scaleX('+clamp(1-S.t/S.limit,0,1)+')';if(G.timeUp&&!S.hold&&S.t>S.limit)G.timeUp();}
    if(S.phase==='end'){if(G.end){G.end();G.end=null;}H.cheer=1;if(S.t>showAt&&S.t<4.6){showAt=S.t+(still?1.2:.42);var c=G.sky;firework(c[0]+rnd(-c[3],c[3])*.9,c[1]+rnd(-6,10),c[2]-rnd(6,22),rnd(.7,1.15));if(Math.random()<.5)snd('boom');}if(S.t>6)return close(true);}
    else{auto-=dt;if(auto<0){auto=rnd(2.2,4.2);var k=G.sky;firework(rnd(-50,50),k[1]+rnd(6,20),-70,rnd(.7,1.1));}}
    if(WATCH&&S.phase==='idle'&&(S.look=(S.look||0)-dt)<0){S.look=.4;next();}
    if(WATCH&&S.phase==='ask'&&!S.hold&&!S.done1){var wq=Q[S.i],wt=mode==='run'?S.limit*.5:Math.min(wq.t||3,S.limit*.86);if(S.t>=wt){S.done1=1;if(wq.k>=0&&G.go)G.go(wq.k);else if(G.timeUp)G.timeUp();}}else if(S.phase!=='ask')S.done1=0;
    if(NET&&!HUB&&!WATCH){var tp=S.phase==='free'&&S.t<9&&MODES[mode].g?'💡 '+T(MODES[mode].g):'';if(tp!==S.tp){S.tp=tp;el('.nyg-tip').textContent=tp;}if(youTag)youTag.visible=S.phase!=='end';if(S.phase==='end'&&cb&&cb.style.display!=='none'){chat(false);cb.style.display='none';}}
    if(BUB.length)BUB=BUB.filter(function(b){if((b.t-=dt)>0){b.s.material.opacity=Math.min(1,b.t*2);return true;}b.g.remove(b.s);b.s.material.map.dispose();b.s.material.dispose();return false;});
    G.step(dt);if(!alive)return;pose(dt);if(G.pose)G.pose(dt);
    if(S.st>2&&S.phase!=='end'&&Math.random()<dt*50)near.add(hero.position.x+rnd(-.35,.35),hero.position.y+rnd(.05,.9),hero.position.z+rnd(-.2,.3),rnd(-.4,.4),rnd(1,2.6),0,Math.random()<.6?'#fb923c':'#ef4444',rnd(.35,.7),-.4);
    if(opt.gold&&Math.random()<dt*26)near.add(hero.position.x+rnd(-.5,.5),hero.position.y+rnd(.1,2),hero.position.z+rnd(-.3,.3),rnd(-.4,.4),rnd(.4,1.4),0,'#fde047',rnd(.6,1.1),.1);sky.step(dt);near.step(dt);wave.offset.y+=dt*.12;wave.offset.x+=dt*.05;
    G.cam(dt);if(shake>0){shake-=dt;cam.position.x+=rnd(-1,1)*shake*.35;cam.position.y+=rnd(-1,1)*shake*.35;}cam.lookAt(look);
  }
  function loop(now){
    if(!alive)return;raf=requestAnimationFrame(loop);
    var ms=last?now-last:16;last=now;step(Math.min(.05,ms/1000));if(!alive)return;
    r.render(sc,cam);
    /* weak phones: fewer pixels first, then no shadows */
    if(ms<250){frames++;slow+=ms;if(frames===50){if(slow/50>27){if(DPR>1){DPR=Math.max(1,DPR-.5);r.setPixelRatio(DPR);size();}else if(r.shadowMap.enabled){r.shadowMap.enabled=false;sun.castShadow=false;sc.traverse(function(o){if(o.material&&!Array.isArray(o.material))o.material.needsUpdate=true;});}else if(DPR>.75){DPR=.75;r.setPixelRatio(DPR);BW=0;size();}}frames=0;slow=0;}}
  }
  raf=requestAnimationFrame(loop);
  return {stop:function(){close(false);},sync:function(){if(alive&&G.sync)G.sync();},note:function(t,ms){if(alive&&HUB)note(t,ms);},look:function(cfg){if(alive)dress(cfg);},visit:function(id){if(alive&&G.visit)G.visit(id);},info:function(){return {calls:r.info.render.calls,tris:r.info.render.triangles,fps:slow&&frames?Math.round(1000*frames/slow):0};},state:function(){return {mode:mode,i:S.i,phase:S.phase,right:S.right,score:S.score,bonus:S.bonus,opts:S.opts,lv:Q[S.i]&&Q[S.i].lv,fps:slow&&frames?Math.round(1000*frames/slow):0};},go:function(k){if(G.go)G.go(k);else if(G.enter)G.enter(k);}};
}
W.mxNyGame={SAY:SAY,check:check,MODES:MODES,play:play,orbs:orbs,ROUND:ROUND};
})();
