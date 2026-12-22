/* =====================================================================
   Matix 3D avatar — a chibi game hero built from smooth shapes with
   three.js (js/vendor/three.min.js, works offline).
   MAT-57 (1.2.8): redesigned like a video game character: a big head
   with big eyes, a small body, smooth rounded limbs with no seams or
   rings, and a math tool to hold. MAT-60: everything is math themed
   (π, graph-paper and symbol tops, Σ / pie-chart / bar-chart hats,
   protractor crown, abacus, number line…), no emoji. Every saved avatar keeps
   working: the option lists below only ever grow at the end.
     mxAvatar3D.mount(el, cfg)   -> live 3D preview, returns {set(cfg), stop()}
     mxAvatar3D.snapshot(cfg)    -> PNG data URL, whole body (games, cards)
     mxAvatar3D.portrait(cfg)    -> PNG data URL, head and shoulders (small round avatars)
   ===================================================================== */
(function(){
'use strict';
var W=window,TH=W.THREE;if(!TH)return;
var OPT={
  skin:['#f5d0b5','#e8b48f','#c98b5e','#8d5a3b','#5a3a26','#ffe0bd'],
  hair:['none','short','spiky','long','bun','curly','mohawk','afro','ponytail','pigtails','buzz','sidepart'],
  hairColor:['#2b1b12','#6b3e1e','#d9a441','#e8e3d8','#c2410c','#7c3aed','#0ea5e9','#ec4899'],
  shirt:['#f97316','#8b5cf6','#22c55e','#0ea5e9','#ec4899','#facc15','#ef4444','#1e293b','#ffffff','#14b8a6','#a16207'],
  shirtStyle:['tshirt','hoodie','jacket','striped','tank','sweater','pi','graph','symbols','matixtee','matixsuit'],
  shoes:['#111827','#ffffff','#ef4444','#2563eb','#16a34a','#facc15'],
  pants:['#1e3a8a','#1e293b','#78350f','#14532d','#6b7280','#7c3aed','#be185d'],
  pantsStyle:['long','shorts','skirt'],
  hat:['none','cap','tophat','crown','party','wizard','beanie','helmet','cowboy','pirate','headband','bunny','santa','antlers','elf','gradcap','pihat','bulb','sigmahat','barhat','piehat','axesband','protractor','geohelm','sliderule','matixcap'],
  face:['smile','happy','wink','cool','surprised','tongue'],
  extra:['none','glasses','headphones','cape','backpack','star','scarf','wings','sunglasses','bowtie','snowflake','calculator','orbit','infinity','matixcape'],
  held:['none','pointer','whiteboard','chalk','numberline','mathbook','tape','dice','pencil','ruler','compass','magnifier','abacus','setsquare','eqstaff','matixbook','matixtrophy']
};
var DEF={face:0,skin:0,hair:1,hairColor:0,shirt:0,shirtStyle:0,pants:0,pantsStyle:0,shoes:0,hat:0,extra:0,held:0};
/* body parts are drawn at full size and the body group is shrunk; the head group is grown (chibi) */
var BODY=.88,HEAD=1.04,NECK=1.57*BODY,HY=NECK+.42*HEAD-.07;
var MATS={};
function m(c,o){var k=c+JSON.stringify(o||{});if(MATS[k])return MATS[k];
  return (MATS[k]=new TH.MeshStandardMaterial(Object.assign({color:c,roughness:.5,metalness:0},o||{})));}
function metal(c){return m(c,{metalness:.75,roughness:.28});}
function glow(c){return m(c,{emissive:c,emissiveIntensity:.55,roughness:.3});}
function mesh(g,mat,x,y,z){var o=new TH.Mesh(g,mat);o.position.set(x||0,y||0,z||0);o.castShadow=true;return o;}
function sph(r){return new TH.SphereGeometry(r,32,24);}
/* a smooth capsule (three r128 has none): rounded ends, r1 at the top, r2 at the bottom, len between the centres */
var CAPS={};
function cap(r1,r2,len){var k=r1+'_'+r2+'_'+len;if(CAPS[k])return CAPS[k];var pts=[],i,a;
  for(i=0;i<=8;i++){a=-Math.PI/2+i/8*Math.PI/2;pts.push(new TH.Vector2(Math.cos(a)*r2,-len/2+Math.sin(a)*r2));}
  for(i=0;i<=8;i++){a=i/8*Math.PI/2;pts.push(new TH.Vector2(Math.cos(a)*r1,len/2+Math.sin(a)*r1));}
  pts[0].x=0;pts[pts.length-1].x=0;return (CAPS[k]=new TH.LatheGeometry(pts,28));}
function tube(r,h){return new TH.CylinderGeometry(r,r,h,20);}

/* ---------- the thing in the hand (MAT-57); built pointing up from the hand ---------- */
function heldItem(kind){
  var g=new TH.Group(),dark=m('#3f2a1a'),gold=metal('#f5b301'),steel=metal('#cbd5e1');
  /* MAT-60: math tools only (these slots once held fantasy items; saved choices now show these) */
  if(kind==='pointer'){g.add(mesh(cap(.016,.028,.8),m('#b45309',{roughness:.45}),0,.3,0));g.add(mesh(sph(.035),m('#ef4444',{roughness:.3}),0,.72,0));g.rotation.z=-.3;}
  if(kind==='chalk'){g.add(mesh(cap(.03,.03,.16),m('#f8fafc',{roughness:.9}),0,.1,0));g.add(mesh(sph(.03),glow('#e0f2fe'),0,.21,0));
    [[.06,.3],[-.05,.36],[.02,.44]].forEach(function(q){g.add(mesh(new TH.OctahedronGeometry(.022),glow('#fde047'),q[0],q[1],0));});g.rotation.z=-.4;}
  if(kind==='numberline'){g.add(mesh(cap(.026,.026,1.3),m('#1e293b',{roughness:.4}),0,.3,0));
    for(var nl=0;nl<7;nl++){var ty=-.25+nl*.18;g.add(mesh(new TH.TorusGeometry(.04,.012,8,20),m(nl===3?'#f59e0b':'#94a3b8'),0,ty,0).rotateX(Math.PI/2));}
    g.add(mesh(new TH.ConeGeometry(.06,.14,20),m('#1e293b'),0,1.02,0));g.add(mesh(sph(.06),glow('#22d3ee'),0,.67,.0));g.position.y=-.4;}
  if(kind==='mathbook'){g.add(mesh(new TH.BoxGeometry(.3,.36,.08),m('#2563eb'),0,.1,.06));g.add(mesh(new TH.BoxGeometry(.28,.34,.06),m('#fef3c7'),.012,.1,.07));
    var bp=piMark(metal('#f5b301'),.16);bp.position.set(0,.11,.105);g.add(bp);g.rotation.x=-.25;}
  if(kind==='tape'){var tc=mesh(sph(.13),m('#facc15',{roughness:.35}),0,.1,0);tc.scale.set(1,1,.55);g.add(tc);g.add(mesh(sph(.045),m('#1e293b'),0,.1,.07));
    var tp=mesh(new TH.BoxGeometry(.34,.05,.01),m('#fde68a'),.28,.03,0);g.add(tp);for(var tk2=0;tk2<6;tk2++)g.add(mesh(new TH.BoxGeometry(.006,.025,.004),m('#1e293b'),.14+tk2*.05,.045,.007));g.rotation.z=.1;}
  if(kind==='dice'){[[-.07,.06,0,.3],[.09,.13,.02,-.5]].forEach(function(d){var dg=new TH.Group(),dm=m('#ffffff',{roughness:.3});dg.add(mesh(new TH.BoxGeometry(.13,.13,.13),dm,0,0,0));[[0,0],[.035,.035],[-.035,-.035]].forEach(function(q){dg.add(mesh(sph(.014),m('#1e293b'),q[0],q[1],.066));});
      dg.position.set(d[0],d[1],d[2]);dg.scale.setScalar(1.35);dg.rotation.set(d[3],d[3],0);g.add(dg);});}
  if(kind==='pencil'){g.add(mesh(new TH.CylinderGeometry(.04,.04,.5,6),m('#facc15'),0,.2,0));g.add(mesh(new TH.ConeGeometry(.04,.12,6),m('#fcd9b6'),0,.51,0));
    g.add(mesh(new TH.ConeGeometry(.014,.04,6),m('#1f2937'),0,.56,0));g.add(mesh(tube(.042,.06),metal('#94a3b8'),0,-.07,0));g.add(mesh(cap(.04,.04,.02),m('#f472b6'),0,-.12,0));g.rotation.z=-.3;}
  if(kind==='ruler'){g.add(mesh(new TH.BoxGeometry(.09,.7,.02),m('#fde68a'),0,.28,0));for(var i=0;i<9;i++)g.add(mesh(new TH.BoxGeometry(i%2?.025:.045,.008,.004),m('#78350f'),-.025+(i%2?-.01:0),.0+i*.075,.012));g.rotation.z=-.3;}
  if(kind==='compass'){g.add(mesh(sph(.045),metal('#94a3b8'),0,.42,0));[-1,1].forEach(function(s){var l=mesh(cap(.016,.01,.42),steel,s*.07,.21,0);l.rotation.z=s*.33;g.add(l);});
    g.add(mesh(new TH.ConeGeometry(.012,.06,8),m('#1f2937'),.14,-.02,0).rotateZ(Math.PI));g.rotation.z=-.15;}
  if(kind==='magnifier'){g.add(mesh(cap(.026,.03,.26),m('#1f2937'),0,.05,0));g.add(mesh(new TH.TorusGeometry(.13,.025,12,40),gold,0,.33,0));
    g.add(mesh(new TH.CircleGeometry(.12,32),m('#bae6fd',{transparent:true,opacity:.45,roughness:.05,side:TH.DoubleSide}),0,.33,0));g.rotation.z=-.3;}
  /* MAT-60: math tools */
  if(kind==='abacus'){var fr=m('#92400e',{roughness:.5});[-.2,.2].forEach(function(x){g.add(mesh(cap(.025,.025,.42),fr,x,.22,0));});[-.02,.46].forEach(function(y){g.add(mesh(cap(.025,.025,.4),fr,0,y,0).rotateZ(Math.PI/2));});
    var bc=['#ef4444','#f59e0b','#22c55e','#3b82f6'];for(var rw=0;rw<4;rw++){var yy=.06+rw*.1;g.add(mesh(tube(.006,.4),metal('#cbd5e1'),0,yy,0).rotateZ(Math.PI/2));
      for(var bd=0;bd<4;bd++){var be=mesh(sph(.032),m(bc[rw],{roughness:.3}),-.14+bd*.055+(bd>1?.08:0),yy,0);be.scale.set(.75,1,1);g.add(be);}}g.rotation.z=-.1;}
  if(kind==='setsquare'){var sh=new TH.Shape();sh.moveTo(0,0);sh.lineTo(.5,0);sh.lineTo(0,.5);sh.lineTo(0,0);var ho=new TH.Path();ho.moveTo(.08,.08);ho.lineTo(.3,.08);ho.lineTo(.08,.3);ho.lineTo(.08,.08);sh.holes.push(ho);
    var sq=mesh(new TH.ExtrudeGeometry(sh,{depth:.02,bevelEnabled:true,bevelThickness:.008,bevelSize:.008,bevelSegments:2}),m('#fb923c',{transparent:true,opacity:.85,roughness:.2}),-.05,-.02,0);g.add(sq);g.rotation.z=-.2;}
  if(kind==='eqstaff'){g.add(mesh(cap(.03,.03,1.4),m('#4c1d95',{roughness:.35}),0,.25,0));g.add(mesh(new TH.OctahedronGeometry(.12),glow('#a78bfa'),0,1.08,0));
    g.add(mesh(new TH.TorusGeometry(.2,.014,8,40),glow('#22d3ee'),0,1.08,0).rotateX(1.2));
    var pl=new TH.Group();pl.add(mesh(cap(.018,.018,.1),glow('#fde047'),0,0,0));pl.add(mesh(cap(.018,.018,.1),glow('#fde047'),0,0,0).rotateZ(Math.PI/2));pl.position.set(.22,1.22,0);g.add(pl);
    var eq=new TH.Group();eq.add(mesh(cap(.016,.016,.1),glow('#f472b6'),0,.03,0).rotateZ(Math.PI/2));eq.add(mesh(cap(.016,.016,.1),glow('#f472b6'),0,-.03,0).rotateZ(Math.PI/2));eq.position.set(-.22,.98,0);g.add(eq);g.position.y=-.4;}
  /* Matix merch (Points → Rewards shop, lots of points; never in chests) */
  if(kind==='matixbook'){g.add(mesh(new TH.BoxGeometry(.3,.38,.09),m(MXK,{roughness:.4}),0,.1,.06));g.add(mesh(new TH.BoxGeometry(.28,.36,.07),m('#fef3c7'),.014,.1,.068));
    g.add(mesh(new TH.BoxGeometry(.04,.38,.095),m(MXP,{roughness:.35}),-.15,.1,.06));var mb=mxMark(.2,'#ffffff');mb.position.set(.01,.12,.11);g.add(mb);
    g.add(mesh(new TH.BoxGeometry(.2,.018,.005),metal('#f5b301'),.01,-.03,.108));g.rotation.x=-.25;}
  if(kind==='matixtrophy'){var tg2=metal('#f5b301');g.add(mesh(new TH.BoxGeometry(.2,.05,.14),m(MXK,{roughness:.35}),0,-.02,0));g.add(mesh(tube(.025,.14),tg2,0,.07,0));
    var cupP=[[0,.14],[.05,.14],[.13,.22],[.16,.38],[.16,.4],[0,.4]].map(function(p){return new TH.Vector2(p[0],p[1]);});g.add(mesh(new TH.LatheGeometry(cupP,32),m('#f5b301',{metalness:.75,roughness:.28,side:TH.DoubleSide}),0,0,0));
    [-1,1].forEach(function(sd){var hd2=mesh(new TH.TorusGeometry(.06,.014,8,24,Math.PI),tg2,sd*.16,.3,0);hd2.rotation.z=-sd*Math.PI/2;g.add(hd2);});
    var mt=mxMark(.14,MXK);mt.position.set(0,.29,.15);mt.rotation.x=-.2;g.add(mt);}
  return g;
}
function whiteboard(){var g=new TH.Group();g.add(mesh(new TH.BoxGeometry(.5,.38,.03),m('#ffffff',{roughness:.25}),0,0,0));
  [-.26,.26].forEach(function(x){g.add(mesh(cap(.016,.016,.38),m('#60a5fa'),x,0,0));});[-.2,.2].forEach(function(y){g.add(mesh(cap(.016,.016,.5),m('#60a5fa'),0,y,0).rotateZ(Math.PI/2));});
  g.add(mesh(cap(.006,.006,.36),m('#1e293b'),0,-.12,.02).rotateZ(Math.PI/2));g.add(mesh(cap(.006,.006,.26),m('#1e293b'),-.16,0,.02));
  for(var q=0;q<8;q++){var a=q/7,x=-.15+a*.32,y=-.12+a*a*.26;g.add(mesh(sph(.012),m('#ef4444'),x,y,.022));}
  return g;}
/* MAT-60: a 3D π made of smooth bars (no font, no emoji), about w wide, facing +z */
function piMark(mat,w){var g=new TH.Group(),t=w*.14;
  var top=mesh(cap(t/2,t/2,w*.85),mat,0,w*.38,0);top.rotation.z=Math.PI/2;g.add(top);
  var l=mesh(cap(t/2,t/2,w*.62),mat,-w*.2,0,0);l.rotation.z=-.08;g.add(l);
  var r=mesh(cap(t/2,t/2,w*.6),mat,w*.17,0,0);r.rotation.z=.12;g.add(r);
  var ft=mesh(cap(t/2.2,t/2.2,w*.12),mat,w*.28,-w*.33,0);ft.rotation.z=Math.PI/2.6;g.add(ft);return g;}
/* Matix merch: the matix logo mark (the X of MATIX: a slash with a pink dot and an orange dot), about w wide, facing +z */
var MXK='#14151a',MXP='#ff4fa3',MXO='#fb923c';
function mxMark(w,ink){var g=new TH.Group();var sl=mesh(cap(w*.075,w*.075,w*.62),m(ink||MXK,{roughness:.35}),0,0,0);sl.rotation.z=-.47;g.add(sl);
  var p1=mesh(sph(w*.13),m(MXP,{roughness:.3}),-w*.3,w*.28,0);p1.scale.z=.55;g.add(p1);var p2=mesh(sph(w*.13),m(MXO,{roughness:.3}),w*.3,-w*.28,0);p2.scale.z=.55;g.add(p2);return g;}
function isLight(h){var n=parseInt(String(h).slice(1),16);return ((n>>16)*.3+(n>>8&255)*.59+(n&255)*.11)>150;}
/* MAT-60: math prints for tops, drawn on a canvas once per colour (graph paper, + − × ÷ symbols) */
var TEX={};
function printTex(kind,col){var k=kind+col;if(TEX[k])return TEX[k];
  var c=document.createElement('canvas');c.width=256;c.height=256;var x=c.getContext('2d');x.fillStyle=col;x.fillRect(0,0,256,256);
  var light=(function(h){var n=parseInt(h.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;return (r*.3+g*.59+b*.11)>150;})(col);
  var ink=light?'rgba(30,41,59,.35)':'rgba(255,255,255,.45)';
  if(kind==='graph'){x.strokeStyle=ink;for(var i=0;i<=256;i+=16){x.lineWidth=i%64?1:2.5;x.beginPath();x.moveTo(i,0);x.lineTo(i,256);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(256,i);x.stroke();}
    x.strokeStyle=light?'rgba(37,99,235,.7)':'rgba(255,255,255,.85)';x.lineWidth=4;x.beginPath();for(var t=0;t<=256;t+=4){var y=150-Math.sin(t/256*Math.PI*4)*48;t?x.lineTo(t,y):x.moveTo(t,y);}x.stroke();}
  if(kind==='symbols'){x.strokeStyle=ink;x.fillStyle=ink;x.lineWidth=7;x.lineCap='round';
    for(var r=0;r<4;r++)for(var q=0;q<4;q++){var cx=32+q*64+(r%2)*32,cy=32+r*64,s2=12,kd=(r+q)%4;x.beginPath();
      if(kd===0){x.moveTo(cx-s2,cy);x.lineTo(cx+s2,cy);x.moveTo(cx,cy-s2);x.lineTo(cx,cy+s2);}
      if(kd===1){x.moveTo(cx-s2,cy);x.lineTo(cx+s2,cy);}
      if(kd===2){x.moveTo(cx-s2*.8,cy-s2*.8);x.lineTo(cx+s2*.8,cy+s2*.8);x.moveTo(cx+s2*.8,cy-s2*.8);x.lineTo(cx-s2*.8,cy+s2*.8);}
      if(kd===3){x.moveTo(cx-s2,cy);x.lineTo(cx+s2,cy);x.stroke();x.beginPath();x.arc(cx,cy-s2*.85,3.5,0,7);x.arc(cx,cy+s2*.85,3.5,0,7);x.fill();continue;}
      x.stroke();}}
  var tx=new TH.CanvasTexture(c);tx.wrapS=tx.wrapT=TH.RepeatWrapping;tx.repeat.set(kind==='graph'?3:3,kind==='graph'?2:2);tx.anisotropy=4;
  return (TEX[k]=new TH.MeshStandardMaterial({map:tx,roughness:.55}));}

function build(cfg){
  cfg=Object.assign({},DEF,cfg||{});
  var root=new TH.Group(),B=new TH.Group(),H=new TH.Group();root.add(B);root.add(H);
  B.scale.setScalar(BODY);H.position.y=HY;H.scale.setScalar(HEAD);
  var skin=m(OPT.skin[cfg.skin]||OPT.skin[0]),shirt=m(OPT.shirt[cfg.shirt]||OPT.shirt[0]),pants=m(OPT.pants[cfg.pants]||OPT.pants[0]),
      hairM=m(OPT.hairColor[cfg.hairColor]||OPT.hairColor[0],{roughness:.62}),dark=m('#1f2433',{roughness:.35}),white=m('#ffffff',{roughness:.3});
  var g=B;
  /* ---- legs and shoes: one smooth capsule each ---- */
  var suit=OPT.shirtStyle[cfg.shirtStyle||0]==='matixsuit',suitM=m(MXK,{roughness:.42});   /* Matix costume: one suit from neck to shoes */
  var ps=suit?'long':OPT.pantsStyle[cfg.pantsStyle||0],shoeM=m(OPT.shoes[cfg.shoes||0]||OPT.shoes[0],{roughness:.4});
  root.userData.legs=[];   /* MAT-66: each leg turns at the hip, so the avatar can run in 3D games */
  [-.14,.14].forEach(function(x){
    var lg=new TH.Group();lg.position.set(x,.62,0);g.add(lg);root.userData.legs.push(lg);
    lg.add(mesh(cap(.1,.085,.46),suit?suitM:(ps==='long'?pants:skin),0,-.24,0));
    if(ps==='shorts')lg.add(mesh(cap(.115,.11,.16),pants,0,-.06,0));
    var sh=mesh(sph(.13),shoeM,0,-.55,.05);sh.scale.set(1,.62,1.42);lg.add(sh);});
  if(ps==='skirt'){var sk=[[0,.75],[.25,.74],[.33,.56],[.36,.44],[0,.44]].map(function(p){return new TH.Vector2(p[0],p[1]);});g.add(mesh(new TH.LatheGeometry(new TH.SplineCurve(sk).getPoints(24),48),pants,0,0,0));}
  /* ---- body: a soft pear-shaped torso (a spline through the key points) ---- */
  var key=[[0,.58],[.24,.6],[.285,.7],[.285,.9],[.27,1.1],[.25,1.3],[.2,1.44],[.11,1.5],[0,1.51]].map(function(p){return new TH.Vector2(p[0],p[1]);});
  var prof=new TH.SplineCurve(key).getPoints(36);prof[0].set(0,.58);prof[prof.length-1].set(0,1.51);
  var st=OPT.shirtStyle[cfg.shirtStyle||0];
  var sCol=OPT.shirt[cfg.shirt]||OPT.shirt[0],bodyM=suit?suitM:((st==='graph'||st==='symbols')?printTex(st,sCol):shirt);
  var body=mesh(new TH.LatheGeometry(prof,64),bodyM,0,0,0);g.add(body);root.userData.body=body;
  g.add(mesh(cap(.095,.105,.1),skin,0,1.53,0));
  if(st==='pi'){var pe=piMark(m('#ffffff',{roughness:.35}),.3);pe.position.set(0,1.08,.282);pe.rotation.x=-.08;g.add(pe);}   /* MAT-60: the π hero emblem */
  if(st==='matixtee'){var mk=mxMark(.32,isLight(sCol)?MXK:'#ffffff');mk.position.set(0,1.1,.282);mk.rotation.x=-.08;g.add(mk);}   /* Matix shirt: the logo on the chest */
  if(suit){var mk2=mxMark(.38,'#ffffff');mk2.position.set(0,1.08,.285);mk2.rotation.x=-.08;g.add(mk2);
    g.add(mesh(new TH.TorusGeometry(.13,.04,14,48),m(MXO),0,1.48,0).rotateX(Math.PI/2));g.add(mesh(new TH.CylinderGeometry(.288,.292,.07,64),m(MXP,{roughness:.35}),0,.66,0));
    g.add(mesh(new TH.BoxGeometry(.1,.08,.03),metal('#f5b301'),0,.66,.29));}
  if(st==='striped')[.82,1.0,1.18].forEach(function(y){var rr=y<1?.287:(y<1.1?.28:.262);g.add(mesh(new TH.CylinderGeometry(rr,rr+.003,.06,64),white,0,y,0));});
  if(st==='hoodie'){var hood=mesh(new TH.TorusGeometry(.2,.07,16,48),shirt,0,1.45,-.09);hood.rotation.x=Math.PI/2.4;g.add(hood);
    var pk=mesh(sph(.2),shirt,0,.86,.2);pk.scale.set(1,.45,.35);g.add(pk);[-.06,.06].forEach(function(x){g.add(mesh(cap(.011,.011,.16),white,x,1.28,.25));});}
  if(st==='jacket'){g.add(mesh(new TH.BoxGeometry(.04,.62,.02),m('#e5e7eb'),0,1.04,.28));[-.1,.1].forEach(function(x){var l=mesh(cap(.035,.035,.22),dark,x,1.3,.24);l.rotation.z=x>0?-.5:.5;g.add(l);});}
  if(st==='sweater'){g.add(mesh(new TH.TorusGeometry(.13,.045,14,48),shirt,0,1.48,0).rotateX(Math.PI/2));var dm=mesh(new TH.OctahedronGeometry(.07),white,0,1.08,.28);dm.scale.set(1,1.2,.3);g.add(dm);}
  /* ---- arms: two smooth capsules each, round hands (MAT-57: no cuffs or rings) ---- */
  var upM=suit?suitM:(st==='tank'?skin:shirt),lowM=suit?suitM:((st==='tank'||st==='tshirt'||st==='striped'||st==='matixtee')?skin:shirt);root.userData.arms=[];
  var held=OPT.held[cfg.held||0]||'none';
  [-1,1].forEach(function(sd){var ar=new TH.Group();ar.position.set(sd*.31,1.36,0);ar.userData.side=sd;ar.userData.hold=.2;
    ar.add(mesh(cap(.085,.075,.24),upM,0,-.14,0));
    ar.add(mesh(cap(.072,.066,.2),lowM,0,-.44,0));
    var hd=mesh(sph(.085),skin,0,-.66,0);hd.scale.set(1,1.05,.92);ar.add(hd);
    /* the held item goes in the right hand (seen on the left), the whiteboard on the other arm */
    if(sd===-1&&held!=='none'&&held!=='whiteboard'){var it=heldItem(held);it.scale.setScalar(held==='numberline'||held==='eqstaff'?1.2:(held==='matixtrophy'?1.5:1.75));it.position.set(0,-.68,.06);ar.add(it);ar.rotation.x=-.25;ar.userData.hold=held==='numberline'||held==='eqstaff'?.32:.5;}
    if(sd===1&&held==='whiteboard'){var sh2=whiteboard();sh2.scale.setScalar(1.25);sh2.position.set(.06,-.5,.14);sh2.rotation.y=.25;ar.add(sh2);}
    ar.rotation.z=sd*ar.userData.hold;g.add(ar);root.userData.arms.push(ar);});
  /* ---- body extras ---- */
  var ex=OPT.extra[cfg.extra]||'none';
  if(ex==='calculator'){var cb=new TH.Group();cb.add(mesh(new TH.BoxGeometry(.24,.32,.05),m('#1e293b'),0,0,0));cb.add(mesh(new TH.BoxGeometry(.18,.07,.02),glow('#86efac'),0,.09,.03));
    for(var kr=0;kr<3;kr++)for(var kc=0;kc<3;kc++)cb.add(mesh(new TH.BoxGeometry(.045,.035,.02),m(kc===2?'#f97316':'#e2e8f0'),-.055+kc*.055,.0-kr*.055,.03));cb.position.set(.45,.86,.2);cb.rotation.z=-.2;g.add(cb);}
  if(ex==='cape'){var cp=mesh(new TH.CylinderGeometry(.3,.46,1.0,32,1,true,Math.PI*.65,Math.PI*.7),m('#dc2626',{side:TH.DoubleSide}),0,.98,-.02);g.add(cp);}
  if(ex==='matixcape'){var cg=new TH.CylinderGeometry(.3,.48,1.02,32,1,true,Math.PI*.62,Math.PI*.76);g.add(mesh(cg,m(MXK,{roughness:.45,side:TH.FrontSide}),0,.97,-.02));g.add(mesh(cg,m(MXP,{roughness:.5,side:TH.BackSide}),0,.97,-.02));
    var cm=mxMark(.34,'#ffffff');cm.position.set(0,1.02,-.42);cm.rotation.set(-.15,Math.PI,0);g.add(cm);g.add(mesh(new TH.TorusGeometry(.14,.03,10,40),m(MXO),0,1.47,0).rotateX(Math.PI/2));}
  if(ex==='backpack'){var bp=mesh(sph(.26),m('#22c55e'),0,1.06,-.32);bp.scale.set(1,1.15,.6);g.add(bp);var bpp=mesh(sph(.12),m('#16a34a'),0,.94,-.5);bpp.scale.set(1.2,.8,.5);g.add(bpp);}
  if(ex==='scarf'){g.add(mesh(new TH.TorusGeometry(.16,.065,14,48),m('#dc2626'),0,1.47,0).rotateX(Math.PI/2));g.add(mesh(cap(.045,.045,.22),m('#dc2626'),.1,1.3,.22));}
  if(ex==='wings')[-1,1].forEach(function(sd){var w=mesh(sph(.3),m('#ffffff',{transparent:true,opacity:.92}),sd*.32,1.25,-.32);w.scale.set(1.1,.7,.12);w.rotation.set(0,sd*.5,sd*.35);g.add(w);});
  if(ex==='bowtie')[-1,1].forEach(function(sd){var b=mesh(new TH.ConeGeometry(.065,.12,24),m('#ef4444'),sd*.06,1.43,.24);b.rotation.z=sd*Math.PI/2;g.add(b);});

  /* ================= head (drawn at the old size around 0, then grown) ================= */
  g=H;var hy=0;
  var hm=mesh(sph(.42),skin,0,hy,0);hm.scale.set(1.04,.98,1);g.add(hm);root.userData.eyes=[];root.userData.head=H;
  [-.43,.43].forEach(function(x){var e2=mesh(sph(.08),skin,x,hy-.03,0);e2.scale.set(.5,1,.8);g.add(e2);});
  /* big chibi eyes: white, a coloured iris, a dark pupil and two shines */
  var fc=OPT.face[cfg.face||0],mouthM=m('#7f1d1d',{roughness:.4}),iris=m('#5b3a1e',{roughness:.25});
  [-.155,.155].forEach(function(x,ix){
    if(fc==='wink'&&ix===1){g.add(mesh(new TH.TorusGeometry(.06,.017,10,24,Math.PI),dark,x,hy+.01,.39));return;}
    if(fc==='happy'){g.add(mesh(new TH.TorusGeometry(.065,.018,10,24,Math.PI),dark,x,hy-.0,.39));return;}
    var er=fc==='surprised'?.105:.095,eye=new TH.Group();eye.position.set(x,hy-.01,.33);
    var wh=mesh(sph(er),white,0,0,0);wh.scale.set(.86,1.12,.5);eye.add(wh);
    var ir=mesh(sph(er*.74),iris,0,-.01,.035);ir.scale.set(.9,1.08,.5);eye.add(ir);
    var pu=mesh(sph(er*.42),dark,0,-.012,.05);pu.scale.set(1,1.1,.5);eye.add(pu);
    eye.add(mesh(sph(.024),white,.025,.03,.075));eye.add(mesh(sph(.011),white,-.022,-.04,.072));
    g.add(eye);root.userData.eyes.push(eye);
  });
  /* soft eyebrows (rounded, in the hair colour) */
  [-.155,.155].forEach(function(x){var b=mesh(cap(.014,.014,.08),fc==='cool'?dark:hairM,x,hy+.16,.37);b.rotation.z=Math.PI/2+(x>0?-.15:.15)*(fc==='surprised'?-1:1);g.add(b);});
  if(fc==='cool'){[-.155,.155].forEach(function(x){var sg=mesh(sph(.1),dark,x,hy+.01,.37);sg.scale.set(1.05,.7,.35);g.add(sg);});g.add(mesh(cap(.015,.015,.1),dark,0,hy+.04,.405).rotateZ(Math.PI/2));}
  if(fc==='surprised')g.add(mesh(new TH.TorusGeometry(.04,.018,10,24),mouthM,0,hy-.17,.385));
  else{var sm=mesh(new TH.TorusGeometry(fc==='happy'||fc==='tongue'?.075:.06,.017,10,28,Math.PI),mouthM,0,hy-.14,.385);sm.rotation.z=Math.PI;g.add(sm);}
  if(fc==='tongue'){var tg=mesh(sph(.04),m('#fb7185'),0,hy-.21,.37);tg.scale.set(1,1,.6);g.add(tg);}
  [-.27,.27].forEach(function(x){var bl=mesh(sph(.06),m('#fb7185',{transparent:true,opacity:.42}),x,hy-.09,.33);bl.scale.set(1.2,.7,.4);g.add(bl);});
  /* ---- hair ---- */
  var hs=OPT.hair[cfg.hair]||'none';
  var covered=/^(cap|beanie|helmet|sigmahat|barhat|piehat|pirate|cowboy|tophat|geohelm|matixcap)$/.test(OPT.hat[cfg.hat]||'');   /* MAT-60: no hair poking through helmets */
  if(covered&&/^(spiky|mohawk|bun|sidepart|curly|afro)$/.test(hs))hs='short';
  if(hs!=='none'){
    if(hs==='mohawk'){for(var i=0;i<5;i++)g.add(mesh(new TH.ConeGeometry(.07,.28,24),hairM,0,hy+.42-.02*Math.abs(i-2),-.2+i*.1));}
    else if(hs==='buzz'){g.add(mesh(new TH.SphereGeometry(.43,48,24,0,Math.PI*2,0,Math.PI*.38),hairM,0,hy+.005,0));}
    else if(hs!=='afro'){var cp2=mesh(new TH.SphereGeometry(.45,48,24,0,Math.PI*2,0,Math.PI*.42),hairM,0,hy+.02,-.02);cp2.scale.set(1.04,1,1);g.add(cp2);
      /* a soft fringe so the hair frames the face */
      if(!covered)[-.17,0,.17].forEach(function(x,i){var fr=mesh(sph(.13),hairM,x,hy+.27-(i===1?.02:0),.3);fr.scale.set(1.2,.6,.6);g.add(fr);});}
    if(hs==='spiky')for(var s=0;s<7;s++){var c=mesh(new TH.ConeGeometry(.08,.26,24),hairM,Math.cos(s)*.25,hy+.42,Math.sin(s)*.25-.05);c.rotation.set(Math.sin(s)*.5,0,-Math.cos(s)*.5);g.add(c);}
    if(hs==='long'){var lp=[[.45,.06],[.46,-.12],[.44,-.34],[.4,-.52],[.33,-.64],[.26,-.68]].map(function(q){return new TH.Vector2(q[0],q[1]);});   /* soft, tapered, curling in at the ends */
      g.add(mesh(new TH.LatheGeometry(new TH.SplineCurve(lp).getPoints(16),40,Math.PI*.32,Math.PI*1.36),m(OPT.hairColor[cfg.hairColor]||OPT.hairColor[0],{roughness:.62,side:TH.DoubleSide}),0,hy,-.03));}
    if(hs==='bun')g.add(mesh(sph(.16),hairM,0,hy+.48,-.12));
    if(hs==='afro'){var af=mesh(sph(.6),hairM,0,hy+.16,-.2);af.scale.set(1.05,1,.95);g.add(af);}   /* MAT-60: set back so the face shows */
    if(hs==='ponytail'){var pt=mesh(cap(.08,.04,.4),hairM,0,hy-.05,-.48);pt.rotation.x=.5;g.add(pt);}
    if(hs==='pigtails')[-.44,.44].forEach(function(x){g.add(mesh(sph(.14),hairM,x,hy-.05,-.1));});
    if(hs==='sidepart'){var sp=mesh(sph(.28),hairM,.1,hy+.34,.12);sp.scale.set(1.3,.45,1);sp.rotation.z=-.25;g.add(sp);}
    if(hs==='curly')for(var k=0;k<10;k++)g.add(mesh(sph(.11),hairM,Math.cos(k/10*6.28)*.38,hy+.22,Math.sin(k/10*6.28)*.38));
  }
  /* ---- hats ---- */
  var hat=OPT.hat[cfg.hat]||'none',top=hy+.38;
  if(hat==='cap'){g.add(mesh(new TH.SphereGeometry(.45,48,24,0,Math.PI*2,0,Math.PI/2),m('#ef4444'),0,hy+.08,0));var br=mesh(new TH.CylinderGeometry(.3,.3,.04,40,1,false,0,Math.PI),m('#ef4444'),0,hy+.1,.3);br.rotation.y=Math.PI/2;g.add(br);}
  if(hat==='tophat'){g.add(mesh(new TH.CylinderGeometry(.5,.5,.04,48),dark,0,top,0));g.add(mesh(new TH.CylinderGeometry(.3,.3,.45,48),dark,0,top+.24,0));g.add(mesh(new TH.CylinderGeometry(.305,.305,.08,48),m('#ef4444'),0,top+.06,0));}
  if(hat==='crown'){var gold=m('#facc15',{metalness:.75,roughness:.22,side:TH.DoubleSide});var cy=hy+.42;g.add(mesh(new TH.CylinderGeometry(.21,.235,.12,48,1,true),gold,0,cy,0));
    for(var q=0;q<6;q++){var qa=q/6*Math.PI*2;g.add(mesh(new TH.ConeGeometry(.034,.1,16),gold,Math.cos(qa)*.21,cy+.11,Math.sin(qa)*.21));g.add(mesh(sph(.022),m(q%2?'#ef4444':'#3b82f6',{metalness:.3,roughness:.15}),Math.cos(qa)*.222,cy-.01,Math.sin(qa)*.222));}}
  if(hat==='party'){g.add(mesh(new TH.ConeGeometry(.24,.55,40),m('#8b5cf6'),0,top+.22,0));g.add(mesh(sph(.07),m('#facc15'),0,top+.5,0));}
  if(hat==='wizard'){g.add(mesh(new TH.CylinderGeometry(.55,.55,.03,48),m('#4c1d95'),0,top-.02,0));var wz=mesh(new TH.ConeGeometry(.32,.8,40),m('#4c1d95'),0,top+.38,0);wz.rotation.z=.12;g.add(wz);
    [[.1,.45,.22],[-.12,.25,.26],[.05,.12,.3]].forEach(function(p){g.add(mesh(new TH.OctahedronGeometry(.045),glow('#facc15'),p[0],top+p[1],p[2]));});}
  if(hat==='beanie'){g.add(mesh(new TH.SphereGeometry(.46,48,24,0,Math.PI*2,0,Math.PI/2),m('#0ea5e9'),0,hy+.04,0));g.add(mesh(sph(.1),m('#ffffff'),0,hy+.5,0));}
  if(hat==='helmet'){g.add(mesh(new TH.SphereGeometry(.48,48,24,0,Math.PI*2,0,Math.PI/2),m('#facc15',{metalness:.3}),0,hy+.02,0));}
  if(hat==='cowboy'){var br2=m('#92400e');var rim2=mesh(sph(.62),br2,0,top-.02,0);rim2.scale.set(1,.06,1);g.add(rim2);g.add(mesh(cap(.27,.3,.12),br2,0,top+.13,0));}
  if(hat==='pirate'){var pm=mesh(new TH.ConeGeometry(.5,.35,24),dark,0,top+.1,0);pm.rotation.y=Math.PI/6;g.add(pm);g.add(mesh(sph(.05),m('#ffffff'),0,top+.12,.26));}
  if(hat==='headband'){g.add(mesh(new TH.TorusGeometry(.43,.04,12,64),m('#ef4444'),0,hy+.2,0).rotateX(Math.PI/2));}
  if(hat==='bunny')[-.15,.15].forEach(function(x){var e=mesh(cap(.07,.07,.36),m('#ffffff'),x,top+.3,0);e.rotation.z=x>0?-.15:.15;g.add(e);var inn=mesh(cap(.035,.035,.28),m('#fbcfe8'),x*1.02,top+.31,.045);inn.rotation.z=x>0?-.15:.15;g.add(inn);});
  /* Christmas event items (never in chests) */
  if(hat==='santa'){var sr=m('#dc2626'),sw=m('#ffffff',{roughness:.9});g.add(mesh(new TH.TorusGeometry(.4,.07,16,64),sw,0,top-.04,0).rotateX(Math.PI/2));var sc2=mesh(new TH.ConeGeometry(.38,.62,40),sr,.04,top+.24,0);sc2.rotation.z=-.35;g.add(sc2);g.add(mesh(sph(.09),sw,.26,top+.46,0));}
  if(hat==='antlers'){var an=m('#92400e');var hb3=mesh(new TH.TorusGeometry(.43,.035,12,64,Math.PI),an,0,hy+.08,0);hb3.rotation.y=Math.PI/2;g.add(hb3);
    [-1,1].forEach(function(sd){var a1=mesh(cap(.035,.045,.34),an,sd*.24,top+.16,0);a1.rotation.z=-sd*.35;g.add(a1);var a2=mesh(cap(.028,.032,.14),an,sd*.36,top+.26,0);a2.rotation.z=-sd*1.0;g.add(a2);var a3=mesh(cap(.026,.03,.12),an,sd*.17,top+.3,0);a3.rotation.z=sd*.4;g.add(a3);});
    g.add(mesh(sph(.07),m('#ef4444',{emissive:'#7f1d1d'}),0,hy-.04,.43));}
  if(hat==='elf'){g.add(mesh(new TH.CylinderGeometry(.43,.43,.08,48),m('#dc2626'),0,top-.04,0));var ec=mesh(new TH.ConeGeometry(.36,.7,40),m('#16a34a'),-.05,top+.3,0);ec.rotation.z=.45;g.add(ec);g.add(mesh(sph(.08),m('#facc15'),-.34,top+.58,0));}
  /* math items (Points → Rewards shop; never in chests) */
  if(hat==='gradcap'){var gc=m('#1e293b');g.add(mesh(new TH.CylinderGeometry(.34,.38,.18,48),gc,0,top+.02,0));var bd=mesh(new TH.BoxGeometry(.78,.04,.78),gc,0,top+.13,0);bd.rotation.y=Math.PI/4;g.add(bd);
    g.add(mesh(sph(.04),m('#facc15'),0,top+.16,0));g.add(mesh(tube(.015,.32),m('#facc15'),.36,top,0));g.add(mesh(new TH.CylinderGeometry(.05,.03,.1,16),m('#facc15'),.36,top-.18,0));}
  if(hat==='pihat'){var pg=m('#facc15',{metalness:.7,roughness:.25});g.add(mesh(new TH.TorusGeometry(.43,.035,12,64),pg,0,hy+.2,0).rotateX(Math.PI/2));g.add(mesh(cap(.035,.035,.4),pg,0,top+.24,0).rotateZ(Math.PI/2));
    [-.11,.11].forEach(function(x){var lg=mesh(cap(.035,.035,.18),pg,x,top+.1,0);lg.rotation.z=x>0?-.12:0;g.add(lg);});}
  if(hat==='bulb'){g.add(mesh(new TH.TorusGeometry(.43,.035,12,64),m('#334155'),0,hy+.2,0).rotateX(Math.PI/2));g.add(mesh(tube(.015,.3),m('#334155'),0,top+.1,0));
    g.add(mesh(new TH.CylinderGeometry(.07,.07,.08,24),m('#94a3b8',{metalness:.6}),0,top+.28,0));g.add(mesh(sph(.13),m('#fde047',{emissive:'#facc15',emissiveIntensity:.8,transparent:true,opacity:.95}),0,top+.42,0));}
  /* MAT-60: math headgear (these slots once held fantasy helmets; saved choices now show these) */
  if(hat==='sigmahat'){g.add(mesh(new TH.SphereGeometry(.46,48,24,0,Math.PI*2,0,Math.PI/2),m('#4f46e5'),0,hy+.04,0));g.add(mesh(new TH.TorusGeometry(.44,.05,12,64),m('#6366f1'),0,hy+.06,0).rotateX(Math.PI/2));
    var sg2=new TH.Group(),gm=m('#f59e0b',{metalness:.6,roughness:.25,emissive:'#b45309',emissiveIntensity:.35});[[0,.09,.16,Math.PI/2],[0,-.09,.16,Math.PI/2]].forEach(function(b){var bb=mesh(cap(.02,.02,b[2]),gm,b[0],b[1],0);bb.rotation.z=b[3];sg2.add(bb);});
    var d1=mesh(cap(.02,.02,.1),gm,-.03,.045,0);d1.rotation.z=.75;sg2.add(d1);var d2=mesh(cap(.02,.02,.1),gm,-.03,-.045,0);d2.rotation.z=-.75;sg2.add(d2);
    sg2.position.set(0,hy+.24,.42);sg2.rotation.x=-.45;sg2.scale.setScalar(1.5);g.add(sg2);g.add(mesh(sph(.09),m('#fde047'),0,hy+.5,0));}
  if(hat==='barhat'){g.add(mesh(new TH.SphereGeometry(.46,48,24,0,Math.PI*2,0,Math.PI/2),m('#0f766e'),0,hy+.06,0));var br3=mesh(new TH.CylinderGeometry(.3,.3,.04,40,1,false,0,Math.PI),m('#0f766e'),0,hy+.08,.3);br3.rotation.y=Math.PI/2;g.add(br3);
    ['#f472b6','#facc15','#22d3ee','#a3e635'].forEach(function(c,i){var h=.08+i*.06;g.add(mesh(cap(.04,.04,h),m(c,{roughness:.35}),-.15+i*.1,top+.12+h/2,0));});}
  if(hat==='piehat'){['#ef4444','#f59e0b','#22c55e','#0ea5e9','#8b5cf6','#ec4899'].forEach(function(c,i){g.add(mesh(new TH.SphereGeometry(.46,16,24,i*Math.PI/3,Math.PI/3,0,Math.PI/2),m(c),0,hy+.04,0));});
    g.add(mesh(new TH.TorusGeometry(.44,.045,12,64),m('#fef3c7'),0,hy+.06,0).rotateX(Math.PI/2));g.add(mesh(sph(.07),m('#fef3c7'),0,hy+.5,0));}
  if(hat==='axesband'){g.add(mesh(new TH.TorusGeometry(.43,.04,12,64),m('#1e293b'),0,hy+.2,0).rotateX(Math.PI/2));var ax=m('#1e293b',{roughness:.35});
    g.add(mesh(cap(.02,.02,.42),ax,0,top+.2,0));g.add(mesh(new TH.ConeGeometry(.05,.1,20),ax,0,top+.45,0));
    g.add(mesh(cap(.02,.02,.5),ax,.05,top+.02,0).rotateZ(Math.PI/2));g.add(mesh(new TH.ConeGeometry(.05,.1,20),ax,.33,top+.02,0).rotateZ(-Math.PI/2));
    [[.12,.12],[.2,.22],[.06,.3]].forEach(function(q){g.add(mesh(sph(.035),glow('#f472b6'),q[0],top+.02+q[1],0));});}
  /* MAT-60: math headgear */
  if(hat==='protractor'){var pm2=m('#67e8f9',{transparent:true,opacity:.8,roughness:.15,side:TH.DoubleSide});
    var arc=mesh(new TH.RingGeometry(.14,.5,40,1,0,Math.PI),pm2,0,top-.06,.02);g.add(arc);
    for(var tk=0;tk<=12;tk++){var ta=tk/12*Math.PI,tl2=tk%3?.05:.1;var tm=mesh(new TH.BoxGeometry(.014,tl2,.014),m('#0e7490'),Math.cos(ta)*(.5-tl2/2),top-.06+Math.sin(ta)*(.5-tl2/2),.03);tm.rotation.z=ta-Math.PI/2;g.add(tm);}
    g.add(mesh(new TH.TorusGeometry(.43,.035,12,64),m('#0e7490'),0,hy+.2,0).rotateX(Math.PI/2));g.add(mesh(sph(.035),glow('#fde047'),0,top-.02,.04));}
  if(hat==='geohelm'){g.add(mesh(new TH.SphereGeometry(.47,48,24,0,Math.PI*2,0,Math.PI/2),m('#6366f1',{roughness:.35}),0,hy+.03,0));
    g.add(mesh(new TH.TorusGeometry(.46,.03,12,64),metal('#f5b301'),0,hy+.05,0).rotateX(Math.PI/2));
    var sol=[[new TH.TetrahedronGeometry(.1),'#f472b6',-.22,.46,.05],[new TH.BoxGeometry(.13,.13,.13),'#22d3ee',0,.54,0],[new TH.OctahedronGeometry(.1),'#fde047',.22,.46,.05],[new TH.IcosahedronGeometry(.08),'#4ade80',0,.4,.28]];
    sol.forEach(function(q){var so=mesh(q[0],m(q[1],{roughness:.25,metalness:.2}),q[2],hy+q[3],q[4]);so.rotation.set(.4,.6,.2);g.add(so);});}
  if(hat==='sliderule'){g.add(mesh(new TH.TorusGeometry(.43,.03,12,64),m('#334155'),0,hy+.22,0).rotateX(Math.PI/2));
    var sr2=new TH.Group();sr2.add(mesh(new TH.BoxGeometry(.62,.1,.03),m('#fef9c3'),0,0,0));sr2.add(mesh(new TH.BoxGeometry(.62,.035,.035),m('#fde68a'),0,0,.01));
    for(var mk=0;mk<13;mk++)sr2.add(mesh(new TH.BoxGeometry(.006,mk%2?.025:.04,.005),m('#334155'),-.28+mk*.0467,.03,.018));
    sr2.add(mesh(new TH.BoxGeometry(.07,.13,.05),m('#bae6fd',{transparent:true,opacity:.5,roughness:.05}),.08,0,.01));sr2.position.set(0,hy+.27,.38);sr2.rotation.x=-.35;g.add(sr2);}
  /* Matix merch: the Matix cap (black, pink peak, the logo on the front) */
  if(hat==='matixcap'){g.add(mesh(new TH.SphereGeometry(.45,48,24,0,Math.PI*2,0,Math.PI/2),m(MXK,{roughness:.45}),0,hy+.08,0));var mbr=mesh(new TH.CylinderGeometry(.3,.3,.04,40,1,false,0,Math.PI),m(MXP,{roughness:.4}),0,hy+.1,.3);mbr.rotation.y=Math.PI/2;g.add(mbr);
    g.add(mesh(sph(.05),m(MXO),0,hy+.53,0));var hm2=mxMark(.24,'#ffffff');hm2.position.set(0,hy+.3,.4);hm2.rotation.x=-.55;g.add(hm2);}
  /* ---- head extras ---- */
  if(ex==='glasses')[-.155,.155].forEach(function(x){g.add(mesh(new TH.TorusGeometry(.1,.016,10,40),dark,x,hy-.01,.4));});
  if(ex==='sunglasses'){[-.155,.155].forEach(function(x){var sg=mesh(sph(.1),dark,x,hy-.01,.37);sg.scale.set(1.05,.72,.35);g.add(sg);});g.add(mesh(cap(.013,.013,.08),dark,0,hy+.02,.405).rotateZ(Math.PI/2));}
  if(ex==='headphones'){g.add(mesh(new TH.TorusGeometry(.46,.04,12,48,Math.PI),m('#111827'),0,hy+.05,0));[-.45,.45].forEach(function(x){g.add(mesh(cap(.12,.12,.02),m('#ec4899'),x,hy,0).rotateZ(Math.PI/2));});}
  if(ex==='orbit'){var orb=mesh(new TH.TorusGeometry(.64,.012,8,64),glow('#a78bfa'),0,hy+.1,0);orb.rotation.set(Math.PI/2.4,0,.2);g.add(orb);
    ['#f97316','#22c55e','#0ea5e9','#ec4899'].forEach(function(cl,i){var a=i*Math.PI/2;g.add(mesh(sph(.055),glow(cl),Math.cos(a)*.64,hy+.1+Math.sin(a)*.18,Math.sin(a)*.6));});}
  if(ex==='infinity'){var im=m('#fde047',{emissive:'#facc15',emissiveIntensity:.7,metalness:.4,roughness:.2});[-.13,.13].forEach(function(x){var t=mesh(new TH.TorusGeometry(.12,.025,12,40),im,x,hy+.72,0);t.rotation.x=Math.PI/2.3;g.add(t);});}
  if(ex==='star')g.add(mesh(new TH.OctahedronGeometry(.13),m('#facc15',{emissive:'#a16207',metalness:.5}),.62,hy-.2,.1));
  if(ex==='snowflake'){var smm=m('#e0f2fe',{emissive:'#38bdf8',emissiveIntensity:.35,metalness:.3,roughness:.2});for(var a4=0;a4<3;a4++){var arm=mesh(cap(.018,.018,.26),smm,.62,hy-.2,.1);arm.rotation.z=a4*Math.PI/3;g.add(arm);}g.add(mesh(sph(.045),smm,.62,hy-.2,.1));}
  return root;
}
function scene(){
  var sc=new TH.Scene(),cam=new TH.PerspectiveCamera(32,1,.1,50);cam.position.set(0,1.4,5.3);cam.lookAt(0,1.22,0);
  /* game lighting: a soft sky light, a warm key light with a soft shadow, and a cool rim light for the outline glow */
  sc.add(new TH.HemisphereLight(0xffffff,0xc7cbe0,.95));
  var d=new TH.DirectionalLight(0xfff4e6,.95);d.position.set(2.2,4,3.2);d.castShadow=true;d.shadow.mapSize.set(1024,1024);d.shadow.radius=6;d.shadow.camera.left=-2;d.shadow.camera.right=2;d.shadow.camera.top=3;d.shadow.camera.bottom=-1;sc.add(d);
  var fill=new TH.DirectionalLight(0xffffff,.3);fill.position.set(-3,1.5,3);sc.add(fill);
  var rim=new TH.DirectionalLight(0xbfdcff,.75);rim.position.set(-2,2.5,-3.5);sc.add(rim);
  var sh=new TH.Mesh(new TH.CircleGeometry(1.6,48),new TH.ShadowMaterial({opacity:.25}));sh.rotation.x=-Math.PI/2;sh.position.y=.002;sh.receiveShadow=true;sc.add(sh);
  var floor=new TH.Mesh(new TH.CircleGeometry(.62,48),new TH.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.07}));floor.rotation.x=-Math.PI/2;sc.add(floor);
  return {sc:sc,cam:cam};
}
function mount(el,cfg){
  var r=new TH.WebGLRenderer({antialias:true,alpha:true});var size=el.clientWidth||220;r.setPixelRatio(Math.min(2,W.devicePixelRatio||1));r.setSize(size,size);r.shadowMap.enabled=true;r.shadowMap.type=TH.PCFSoftShadowMap;
  el.innerHTML='';el.appendChild(r.domElement);
  var S=scene(),ch=build(cfg);S.sc.add(ch);var raf=0,a=0,drag=null;
  r.domElement.addEventListener('pointerdown',function(e){drag=e.clientX;});W.addEventListener('pointerup',function(){drag=null;});
  r.domElement.addEventListener('pointermove',function(e){if(drag!=null){a+=(e.clientX-drag)/60;drag=e.clientX;}});
  (function loop(){a+=drag==null?.009:0;ch.rotation.y=Math.sin(a)*.8;
    var now=Date.now(),u=ch.userData;
    ch.position.y=Math.abs(Math.sin(now/520))*.025;                           /* a light idle bounce, like a game hero */
    if(u.body){var br=1+Math.sin(now/700)*.012;u.body.scale.set(br,1,br);}
    if(u.head){u.head.rotation.z=Math.sin(now/1300)*.05;u.head.rotation.x=Math.sin(now/1700)*.03;}
    var bl=(now%3600)<130?.12:1;(u.eyes||[]).forEach(function(e){e.scale.y=bl;});
    (u.arms||[]).forEach(function(ar){ar.rotation.z=ar.userData.side*(ar.userData.hold+Math.sin(now/1100)*.03);});
    r.render(S.sc,S.cam);raf=requestAnimationFrame(loop);})();
  return {set:function(c){S.sc.remove(ch);ch=build(c);S.sc.add(ch);},stop:function(){cancelAnimationFrame(raf);r.dispose();}};
}
var cache={};
var SR=null;
function renderer(){if(!SR){SR=new TH.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});SR.shadowMap.enabled=true;SR.shadowMap.type=TH.PCFSoftShadowMap;}return SR;}
function snapshot(cfg,size){
  size=size||256;var key='v3'+size+JSON.stringify(cfg||{});if(cache[key])return cache[key];
  try{var r=renderer();r.setSize(size,size);
    var S=scene(),ch=build(cfg);ch.rotation.y=-.35;S.sc.add(ch);r.render(S.sc,S.cam);cache[key]=r.domElement.toDataURL('image/png');}catch(e){cache[key]='';}
  return cache[key];
}
/* head and shoulders for the small round avatars (Users, Math Chat, Friends, Points), with everything worn */
function portrait(cfg,size){
  size=size||96;var key='p3'+size+JSON.stringify(cfg||{});if(cache[key]!==undefined)return cache[key];
  try{var r=renderer();r.setSize(size,size);
    var S=scene(),ch=build(Object.assign({},DEF,cfg||{}));ch.rotation.y=-.3;S.sc.add(ch);S.cam.fov=30;S.cam.position.set(0,HY+.16,3.3);S.cam.lookAt(0,HY-.04,0);S.cam.updateProjectionMatrix();
    r.render(S.sc,S.cam);cache[key]=r.domElement.toDataURL('image/png');}catch(e){cache[key]='';}
  return cache[key];
}
/* background: free the spare snapshot renderer (WebGL) and its picture cache; both come back on the next snapshot() */
function trim(){cache={};if(SR){try{SR.dispose();SR.forceContextLoss();}catch(e){}SR=null;}}
/* MAT-60: math classes, ready-made looks (names of options; the editor turns them into choices) */
var CLASSES=[
  {id:'geometer',name:'Geometer',set:{hat:'protractor',held:'setsquare',shirtStyle:'graph',shirt:'#ffffff',extra:'glasses'}},
  {id:'algebra',name:'Algebra Ace',set:{hat:'sigmahat',held:'eqstaff',shirtStyle:'symbols',shirt:'#8b5cf6'}},
  {id:'data',name:'Data Detective',set:{hat:'barhat',held:'magnifier',shirtStyle:'graph',shirt:'#14b8a6',pants:'#1e293b'}},
  {id:'pi',name:'Pi Pioneer',set:{hat:'piehat',held:'compass',shirtStyle:'pi',shirt:'#0ea5e9',extra:'backpack'}},
  {id:'shapes',name:'Shape Builder',set:{hat:'geohelm',held:'whiteboard',shirtStyle:'pi',shirt:'#ef4444'}},
  {id:'number',name:'Number Navigator',set:{hat:'axesband',held:'numberline',shirtStyle:'symbols',shirt:'#f97316'}}
];
function classCfg(c,base){var o=Object.assign({},DEF,base||{});Object.keys(c.set).forEach(function(k){var i=OPT[k].indexOf(c.set[k]);if(i>-1)o[k]=i;});return o;}
/* MAT-60: drawn icons for everything around the avatar (no emoji): 24×24, round strokes, currentColor */
var IC={
  face:'<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.2" fill="currentColor"/><circle cx="15" cy="10" r="1.2" fill="currentColor"/><path d="M8.5 14.5q3.5 3 7 0"/>',
  skin:'<path d="M12 3c3.5 4.5 6 7.6 6 10.5a6 6 0 0 1-12 0C6 10.6 8.5 7.5 12 3z"/>',
  hair:'<path d="M5 14c0-5 3-9 7-9s7 4 7 9"/><path d="M5 14c2-3 4-4 7-4s5 1 7 4"/>',
  color:'<circle cx="12" cy="12" r="9"/><circle cx="8" cy="9" r="1.6" fill="currentColor"/><circle cx="13" cy="7.5" r="1.6" fill="currentColor"/><circle cx="16.5" cy="11" r="1.6" fill="currentColor"/><path d="M11 17a2 2 0 0 0 0-4"/>',
  top:'<path d="M8 4l-4 3 2 4 2-1v10h8V10l2 1 2-4-4-3q-2 2-4 2T8 4z"/>',
  bottoms:'<path d="M7 4h10l1 16h-4l-2-10-2 10H6z"/>',
  shoes:'<path d="M4 15V9h5l2 3 7 1q3 1 3 4H4z"/>',
  hat:'<path d="M12 3l5 13H7z"/><path d="M4 18h16"/>',
  extra:'<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6-4.5-4.1 6-.7z"/>',
  held:'<path d="M5 19L19 5"/><path d="M15 5h4v4"/><path d="M5 15v4h4"/>',
  lock:'<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  avatar:'<circle cx="12" cy="8" r="4.5"/><path d="M4.5 21c1-4.5 4-6.5 7.5-6.5s6.5 2 7.5 6.5"/>',
  brush:'<path d="M14 4l6 6-8 8-6-6z"/><path d="M6 12l-3 8 8-3"/>',
  chest:'<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 9q0-5 9-5t9 5"/><path d="M10 12h4v3h-4z"/>',
  classes:'<path d="M17 5H7l6 7-6 7h10"/>',
  pi:'<path d="M5 7h14"/><path d="M9 7v11"/><path d="M15 7v9q0 2 2 2"/>',
  star:'<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6-4.5-4.1 6-.7z" fill="currentColor"/>',
  puzzle:'<path d="M5 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H5v-4a2 2 0 1 0 0-4z" fill="currentColor"/>',
  crown:'<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="currentColor"/>',
  medal:'<circle cx="12" cy="14" r="6" fill="currentColor"/><path d="M8 3l4 6 4-6"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  bolt:'<path d="M13 3L5 13h6l-1 8 8-10h-6z" fill="currentColor"/>',
  flame:'<path d="M12 3c4 4 6 7 6 11a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3 0-5 1-8z" fill="currentColor"/>',
  cube:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  ten:'<path d="M6 8l2-1.5V17"/><rect x="11" y="6.5" width="7" height="10.5" rx="3.5"/>',
  ring:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/>',
  sticker:'<path d="M5 5h14v9l-5 5H5z"/><path d="M14 19v-5h5"/>',
  swatch:'<rect x="3" y="4" width="8" height="8" rx="2" fill="currentColor"/><rect x="13" y="4" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2" fill="currentColor"/>',
  gift:'<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M3 9h18M12 9v11"/><path d="M12 9c-1-4-5-5-5-2s5 2 5 2c1-4 5-5 5-2s-5 2-5 2"/>'
};
function icon(n,size,color){var b=IC[n]||IC.medal;size=size||18;
  return '<svg class="mx-ic" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'+(color?' style="color:'+color+'"':'')+'>'+b+'</svg>';}
W.mxIcon=icon;
/* MAT-60: badges shown next to a name, as drawn icons (the saved value may be an old emoji; the key decides the icon) */
var BADGE={b_star:['star','#f5b301'],b_puzzle:['puzzle','#8b5cf6'],learn_placed:['target','#ef4444'],learn_ten:['ten','#0ea5e9'],learn_unit:['cube','#6366f1'],learn_stars30:['star','#f59e0b'],learn_xp500:['bolt','#eab308'],learn_streak7:['flame','#f97316']};
W.mxBadgeIcons=function(p,size){var b=p&&p.badges;if(!b||typeof b!=='object')return '';
  return Object.keys(b).filter(function(k){return b[k];}).slice(0,5).map(function(k){var d=BADGE[k]||['medal','#a16207'];return icon(d[0],size||15,d[1]);}).join('');};
/* MAT-61: what the Rewards shop sells for the avatar (shop id -> [part, option]). Anything a member bought is always
   owned, even if an older page saved the list of owned parts over it (self-healing on load). */
var SHOP_A3={m_grad:['hat','gradcap'],m_pi:['hat','pihat'],m_bulb:['hat','bulb'],m_calc:['extra','calculator'],m_orbit:['extra','orbit'],m_inf:['extra','infinity'],
  m_prot:['hat','protractor'],m_eqst:['held','eqstaff'],h_wizard:['hat','wizard'],h_crown:['hat','crown'],x_phones:['extra','headphones'],
  mx_hat:['hat','matixcap'],mx_shirt:['shirtStyle','matixtee'],mx_book:['held','matixbook'],mx_cape:['extra','matixcape'],mx_trophy:['held','matixtrophy'],mx_costume:['shirtStyle','matixsuit']};
var SHOP_ONLY={hat:['gradcap','pihat','bulb','protractor','matixcap'],extra:['calculator','orbit','infinity','matixcape'],held:['eqstaff','matixbook','matixtrophy'],shirtStyle:['matixtee','matixsuit']};
if(!W.mxShopOnly)W.mxShopOnly=function(k,v){return !!(SHOP_ONLY[k]&&SHOP_ONLY[k].indexOf(v)>-1);};
function heal(own,pr){var added=false;own=own||{};var sh=(pr&&pr.shop)||{};
  Object.keys(SHOP_A3).forEach(function(id){if(!sh[id])return;var k=SHOP_A3[id][0],i=OPT[k].indexOf(SHOP_A3[id][1]);if(i<0)return;own[k]=(own[k]||[0]).slice();if(own[k].indexOf(i)<0){own[k].push(i);added=true;}});
  return {own:own,added:added};}
function mergeOwn(a,b){var o={};[a||{},b||{}].forEach(function(x){Object.keys(x).forEach(function(k){if(!Array.isArray(x[k]))return;o[k]=o[k]||[];x[k].forEach(function(i){if(typeof i==='number'&&o[k].indexOf(i)<0)o[k].push(i);});});});return o;}
/* MAT-61: a member's rewards (badges with names, title, name colour, frame) for their account / My User card */
var BADGE_NAME={b_star:'Math Star',b_puzzle:'Puzzle Pro',learn_placed:'Placed',learn_ten:'10 lessons',learn_unit:'Unit done',learn_stars30:'30 stars',learn_xp500:'500 XP',learn_streak7:'7-day streak'};
function frameCls(pr){return pr&&/^(gold|rainbow|galaxy)$/.test(pr.frame||'')?' mxf mxf-'+pr.frame:'';}
function rewardsHtml(pr,T){T=T||function(x){return x;};if(!pr)return '';var b=pr.badges&&typeof pr.badges==='object'?pr.badges:{},h='';
  Object.keys(b).filter(function(k){return b[k];}).forEach(function(k){var d=BADGE[k]||['medal','#a16207'];h+='<span class="mx-rw">'+icon(d[0],16,d[1])+' '+String(T(BADGE_NAME[k]||'Badge')).replace(/</g,'&lt;')+'</span>';});
  if(typeof pr.title==='string'&&pr.title)h='<span class="mx-rw mx-rwt">'+icon('crown',16,'#ca8a04')+' '+String(T(pr.title)).replace(/</g,'&lt;')+'</span>'+h;
  return h?'<div class="mx-rws">'+h+'</div>':'';}
(function(){try{var st=document.createElement('style');st.textContent='.mxf.mxf-gold{box-shadow:0 0 0 3px #f5b301,0 0 10px rgba(245,179,1,.6)!important}'
  +'.mxf.mxf-rainbow{box-shadow:0 0 0 2px #ef4444,0 0 0 4px #f59e0b,0 0 0 6px #22c55e,0 0 0 8px #8b5cf6!important}.mxf.mxf-galaxy{box-shadow:0 0 0 3px #8b5cf6,0 0 12px rgba(139,92,246,.8)!important}'
  +'.mh-avimg.mxf{border-radius:22px;background:rgba(255,255,255,.5)}'+'.mx-rws{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.mx-rw{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:99px;background:rgba(255,255,255,.75);font-size:.78rem;font-weight:800;color:#3b0764}'
  +'.mx-rwt{background:#fef3c7;color:#92400e}body.dark .mx-rw{background:rgba(0,0,0,.3);color:#ede9fe}';document.head.appendChild(st);}catch(e){}})();
W.mxAvatar3D={OPT:OPT,DEF:DEF,mount:mount,snapshot:snapshot,portrait:portrait,build:build,trim:trim,CLASSES:CLASSES,classCfg:classCfg,
  SHOP_A3:SHOP_A3,heal:heal,mergeOwn:mergeOwn,rewardsHtml:rewardsHtml,frameCls:frameCls};
})();
