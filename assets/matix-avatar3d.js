/* =====================================================================
   Matix 3D avatar (1.2.2) — a little 3D character with a real body.
   Built from shapes with three.js (js/vendor/three.min.js, works offline):
   skin, hair style + colour, shirt, pants, shoes, hat and an extra.
     mxAvatar3D.mount(el, cfg)  -> spinning 3D preview, returns {set(cfg), stop()}
     mxAvatar3D.snapshot(cfg)   -> PNG data URL (used in games and headers)
   ===================================================================== */
(function(){
'use strict';
var W=window,TH=W.THREE;if(!TH)return;
var OPT={
  skin:['#f5d0b5','#e8b48f','#c98b5e','#8d5a3b','#5a3a26','#ffe0bd'],
  hair:['none','short','spiky','long','bun','curly','mohawk','afro','ponytail','pigtails','buzz','sidepart'],
  hairColor:['#2b1b12','#6b3e1e','#d9a441','#e8e3d8','#c2410c','#7c3aed','#0ea5e9','#ec4899'],
  shirt:['#f97316','#8b5cf6','#22c55e','#0ea5e9','#ec4899','#facc15','#ef4444','#1e293b','#ffffff','#14b8a6','#a16207'],
  shirtStyle:['tshirt','hoodie','jacket','striped','tank','sweater'],
  shoes:['#111827','#ffffff','#ef4444','#2563eb','#16a34a','#facc15'],
  pants:['#1e3a8a','#1e293b','#78350f','#14532d','#6b7280','#7c3aed','#be185d'],
  pantsStyle:['long','shorts','skirt'],
  hat:['none','cap','tophat','crown','party','wizard','beanie','helmet','cowboy','pirate','headband','bunny','santa','antlers','elf','gradcap','pihat','bulb'],
  face:['smile','happy','wink','cool','surprised','tongue'],
  extra:['none','glasses','headphones','cape','backpack','star','scarf','wings','sunglasses','bowtie','snowflake','calculator','orbit','infinity']
};
var DEF={face:0,skin:0,hair:1,hairColor:0,shirt:0,shirtStyle:0,pants:0,pantsStyle:0,shoes:0,hat:0,extra:0};
function m(c,o){return new TH.MeshPhysicalMaterial(Object.assign({color:c,roughness:.45,metalness:.02,clearcoat:.25,clearcoatRoughness:.4},o||{}));}
function mesh(g,mat,x,y,z){var o=new TH.Mesh(g,mat);o.position.set(x||0,y||0,z||0);o.castShadow=true;return o;}
function build(cfg){
  cfg=Object.assign({},DEF,cfg||{});
  var g=new TH.Group(),skin=m(OPT.skin[cfg.skin]),shirt=m(OPT.shirt[cfg.shirt]),pants=m(OPT.pants[cfg.pants]),hairM=m(OPT.hairColor[cfg.hairColor],{roughness:.8}),dark=m('#111827');
  /* legs + shoes */
  var ps=OPT.pantsStyle[cfg.pantsStyle||0],shoeM=m(OPT.shoes[cfg.shoes||0]);
  /* MAT-57: slimmer legs (rounded at the hip and ankle), closer together */
  [-.13,.13].forEach(function(x){
    var lm=ps==='long'?pants:skin;
    g.add(mesh(new TH.CylinderGeometry(.088,.074,.56,48),lm,x,.38,0));
    g.add(mesh(new TH.SphereGeometry(.088,40,28),lm,x,.66,0));g.add(mesh(new TH.SphereGeometry(.074,40,28),lm,x,.1,0));
    if(ps==='shorts')g.add(mesh(new TH.CylinderGeometry(.104,.1,.24,48),pants,x,.56,0));
    var sh=mesh(new TH.SphereGeometry(.11,48,36),shoeM,x,.06,.05);sh.scale.set(1,.62,1.45);g.add(sh);});
  if(ps==='skirt')g.add(mesh(new TH.CylinderGeometry(.24,.36,.34,72),pants,0,.6,0));
  /* body (rounded) */
  /* MAT-57: a slimmer torso with a smooth outline (a spline through the key points, many segments) */
  var key=[[0,.6],[.21,.6],[.255,.68],[.262,.86],[.258,1.08],[.25,1.28],[.215,1.4],[.13,1.48],[0,1.49]].map(function(p){return new TH.Vector2(p[0],p[1]);});
  var prof=new TH.SplineCurve(key).getPoints(40);prof[0].set(0,.6);prof[prof.length-1].set(0,1.49);
  var body=mesh(new TH.LatheGeometry(prof,96),shirt,0,0,0);g.add(body);g.userData.body=body;
  g.add(mesh(new TH.CylinderGeometry(.085,.1,.14,40),skin,0,1.5,0));
  var st=OPT.shirtStyle[cfg.shirtStyle||0];
  if(st==='striped')[.8,.96,1.12,1.27].forEach(function(y,r){var rr=[.264,.262,.259,.252][r];g.add(mesh(new TH.CylinderGeometry(rr,rr+.002,.055,96),m('#ffffff'),0,y,0));});
  if(st==='hoodie'){var hood=mesh(new TH.TorusGeometry(.19,.065,24,96),shirt,0,1.43,-.08);hood.rotation.x=Math.PI/2.4;g.add(hood);[-.06,.06].forEach(function(x){g.add(mesh(new TH.CylinderGeometry(.01,.01,.2,24),m('#ffffff'),x,1.24,.252));});}
  if(st==='jacket'){g.add(mesh(new TH.BoxGeometry(.045,.66,.02),m('#e5e7eb'),0,1.02,.262));[-.09,.09].forEach(function(x){var l=mesh(new TH.BoxGeometry(.09,.26,.02),m('#111827'),x,1.25,.25);l.rotation.z=x>0?-.4:.4;g.add(l);});}
  if(st==='sweater'){g.add(mesh(new TH.TorusGeometry(.14,.04,20,72),shirt,0,1.45,0).rotateX(Math.PI/2));g.add(mesh(new TH.CylinderGeometry(.268,.262,.09,96),m('#ffffff'),0,.69,0));}
  /* (the rounded shoulders are part of the body shape above) */
  /* arms + hands, a little open */
  var upM=st==='tank'?skin:shirt,lowM=(st==='tank'||st==='tshirt'||st==='striped')?skin:shirt;g.userData.arms=[];
  /* MAT-57: slim arms with smooth round joints, smaller hands */
  [-1,1].forEach(function(sd){var ar=new TH.Group();ar.position.set(sd*.3,1.33,0);ar.rotation.z=sd*.16;ar.userData.side=sd;
    ar.add(mesh(new TH.SphereGeometry(.082,40,28),upM,0,0,0));
    ar.add(mesh(new TH.CylinderGeometry(.072,.064,.36,40),upM,0,-.19,0));
    ar.add(mesh(new TH.SphereGeometry(.064,36,24),lowM,0,-.38,0));
    ar.add(mesh(new TH.CylinderGeometry(.062,.054,.3,40),lowM,0,-.53,0));
    if(lowM!==upM)ar.add(mesh(new TH.CylinderGeometry(.076,.074,.045,40),upM,0,-.36,0));
    var hd=mesh(new TH.SphereGeometry(.068,40,28),skin,0,-.71,0);hd.scale.set(.95,1.08,.85);ar.add(hd);
    ar.add(mesh(new TH.SphereGeometry(.026,20,14),skin,-sd*.05,-.69,.04));
    g.add(ar);g.userData.arms.push(ar);});
  /* head + face */
  var hy=1.86;g.add(mesh(new TH.SphereGeometry(.42,96,72),skin,0,hy,0));g.userData.eyes=[];
  [-.41,.41].forEach(function(x){var er2=mesh(new TH.SphereGeometry(.09,24,18),skin,x,hy-.03,0);er2.scale.set(.55,1,.8);g.add(er2);});
  g.add(mesh(new TH.SphereGeometry(.034,16,12),skin,0,hy-.035,.415));
  var fc=OPT.face[cfg.face||0],white=m('#ffffff'),mouthM=m('#9f1239');
  [-.14,.14].forEach(function(x,ix){
    if(fc==='wink'&&ix===1){var wk=mesh(new TH.TorusGeometry(.05,.014,12,24,Math.PI),dark,x,hy+.04,.39);g.add(wk);return;}
    if(fc==='cool'){g.add(mesh(new TH.BoxGeometry(.18,.08,.03),dark,x,hy+.06,.4));return;}
    var er=fc==='surprised'?.075:(fc==='happy'?.05:.055);
    if(fc==='happy'){var hp=mesh(new TH.TorusGeometry(.05,.016,12,24,Math.PI),dark,x,hy+.03,.39);g.add(hp);return;}
    var eye=new TH.Group();eye.position.set(x,hy+.05,.355);
    var wh=mesh(new TH.SphereGeometry(er+.03,24,18),white,0,0,0);wh.scale.set(1,1.15,.55);eye.add(wh);
    eye.add(mesh(new TH.SphereGeometry(er*.78,24,18),dark,0,-.005,.03));
    eye.add(mesh(new TH.SphereGeometry(.018,12,10),white,.018,.02,.07));
    g.add(eye);g.userData.eyes.push(eye);
    g.add(mesh(new TH.BoxGeometry(.12,.02,.02),hairM,x,hy+.185,.385).rotateZ(x>0?-.15:.15));
  });
  if(fc==='cool')g.add(mesh(new TH.BoxGeometry(.12,.025,.02),dark,0,hy+.07,.41));
  if(fc==='surprised')g.add(mesh(new TH.TorusGeometry(.05,.02,12,24),mouthM,0,hy-.12,.38));
  else{var sm=mesh(new TH.TorusGeometry(fc==='happy'||fc==='tongue'?.13:.11,.024,12,32,Math.PI),mouthM,0,hy-.1,.37);sm.rotation.z=Math.PI;g.add(sm);}
  if(fc==='tongue')g.add(mesh(new TH.SphereGeometry(.05,16,12),m('#fb7185'),0,hy-.2,.36));
  [-.25,.25].forEach(function(x){g.add(mesh(new TH.SphereGeometry(.06,48,48),m('#fda4af',{transparent:true,opacity:.6}),x,hy-.05,.33));});
  /* hair */
  var hs=OPT.hair[cfg.hair];
  if(hs!=='none'){
    if(hs==='mohawk'){for(var i=0;i<5;i++)g.add(mesh(new TH.ConeGeometry(.07,.28,48),hairM,0,hy+.42-.02*Math.abs(i-2),-.2+i*.1));}
    else if(hs==='buzz'){g.add(mesh(new TH.SphereGeometry(.425,96,48,0,Math.PI*2,0,Math.PI*.38),hairM,0,hy+.005,0));}
    else if(hs!=='afro'){g.add(mesh(new TH.SphereGeometry(.44,96,48,0,Math.PI*2,0,Math.PI*.42),hairM,0,hy+.02,-.02));}
    if(hs==='spiky')for(var s=0;s<7;s++){var c=mesh(new TH.ConeGeometry(.08,.26,48),hairM,Math.cos(s)*.25,hy+.42,Math.sin(s)*.25-.05);c.rotation.set(Math.sin(s)*.5,0,-Math.cos(s)*.5);g.add(c);}
    if(hs==='long'){var lhm=m(OPT.hairColor[cfg.hairColor],{roughness:.8,side:TH.DoubleSide});g.add(mesh(new TH.CylinderGeometry(.4,.32,.72,64,1,true,Math.PI*.3,Math.PI*1.4),lhm,0,hy-.22,-.04));}
    if(hs==='bun')g.add(mesh(new TH.SphereGeometry(.16,48,48),hairM,0,hy+.48,-.12));
    if(hs==='afro')g.add(mesh(new TH.SphereGeometry(.62,72,48),hairM,0,hy+.12,-.05));
    if(hs==='ponytail'){var pt=mesh(new TH.CylinderGeometry(.08,.03,.5,48),hairM,0,hy-.05,-.48);pt.rotation.x=.5;g.add(pt);}
    if(hs==='pigtails')[-.42,.42].forEach(function(x){g.add(mesh(new TH.SphereGeometry(.13,48,48),hairM,x,hy-.05,-.1));});
    if(hs==='sidepart'){var sp=mesh(new TH.BoxGeometry(.5,.12,.3),hairM,.08,hy+.36,.15);sp.rotation.z=-.25;g.add(sp);}
    if(hs==='curly')for(var k=0;k<10;k++)g.add(mesh(new TH.SphereGeometry(.11,48,48),hairM,Math.cos(k/10*6.28)*.38,hy+.22,Math.sin(k/10*6.28)*.38));
  }
  /* hat */
  var hat=OPT.hat[cfg.hat],top=hy+.38;
  if(hat==='cap'){g.add(mesh(new TH.SphereGeometry(.44,72,48,0,Math.PI*2,0,Math.PI/2),m('#ef4444'),0,hy+.08,0));var br=mesh(new TH.CylinderGeometry(.3,.3,.04,72,1,false,0,Math.PI),m('#ef4444'),0,hy+.1,.3);br.rotation.y=Math.PI/2;g.add(br);}
  if(hat==='tophat'){g.add(mesh(new TH.CylinderGeometry(.5,.5,.04,72),dark,0,top,0));g.add(mesh(new TH.CylinderGeometry(.3,.3,.45,72),dark,0,top+.24,0));g.add(mesh(new TH.CylinderGeometry(.305,.305,.08,72),m('#ef4444'),0,top+.06,0));}
  if(hat==='crown'){var gold=m('#facc15',{metalness:.75,roughness:.22,side:TH.DoubleSide});var cy=hy+.42;g.add(mesh(new TH.CylinderGeometry(.21,.235,.12,96,1,true),gold,0,cy,0));g.add(mesh(new TH.TorusGeometry(.235,.016,12,96),gold,0,cy-.06,0).rotateX(Math.PI/2));for(var q=0;q<6;q++){var qa=q/6*Math.PI*2;g.add(mesh(new TH.ConeGeometry(.034,.1,32),gold,Math.cos(qa)*.21,cy+.11,Math.sin(qa)*.21));g.add(mesh(new TH.SphereGeometry(.02,16,12),m(q%2?'#ef4444':'#3b82f6',{metalness:.3,roughness:.15}),Math.cos(qa)*.222,cy-.01,Math.sin(qa)*.222));}}
  if(hat==='party'){var pc=mesh(new TH.ConeGeometry(.24,.55,72),m('#8b5cf6'),0,top+.22,0);g.add(pc);g.add(mesh(new TH.SphereGeometry(.07,48,48),m('#facc15'),0,top+.5,0));}
  if(hat==='wizard'){g.add(mesh(new TH.CylinderGeometry(.55,.55,.03,72),m('#4c1d95'),0,top-.02,0));g.add(mesh(new TH.ConeGeometry(.32,.8,72),m('#4c1d95'),0,top+.38,0));g.add(mesh(new TH.SphereGeometry(.05,48,48),m('#facc15'),.1,top+.45,.22));}
  if(hat==='beanie'){g.add(mesh(new TH.SphereGeometry(.45,72,48,0,Math.PI*2,0,Math.PI/2),m('#0ea5e9'),0,hy+.04,0));g.add(mesh(new TH.SphereGeometry(.1,48,48),m('#ffffff'),0,hy+.5,0));}
  if(hat==='helmet'){g.add(mesh(new TH.SphereGeometry(.48,72,48,0,Math.PI*2,0,Math.PI/2),m('#facc15',{metalness:.3}),0,hy+.02,0));}
  if(hat==='cowboy'){var br2=m('#92400e');g.add(mesh(new TH.CylinderGeometry(.62,.62,.04,72),br2,0,top-.02,0));g.add(mesh(new TH.CylinderGeometry(.26,.32,.32,72),br2,0,top+.15,0));}
  if(hat==='pirate'){var pm=mesh(new TH.ConeGeometry(.5,.35,48),dark,0,top+.1,0);pm.rotation.y=Math.PI/6;g.add(pm);g.add(mesh(new TH.SphereGeometry(.05,48,48),m('#ffffff'),0,top+.12,.26));}
  if(hat==='headband'){var hb2=mesh(new TH.TorusGeometry(.43,.04,16,96),m('#ef4444'),0,hy+.2,0);hb2.rotation.x=Math.PI/2;g.add(hb2);}
  if(hat==='bunny')[-.15,.15].forEach(function(x){var e=mesh(new TH.CylinderGeometry(.07,.07,.5,48),m('#ffffff'),x,top+.3,0);e.rotation.z=x>0?-.15:.15;g.add(e);});
  /* Christmas event items (MAT: 🎄 event rewards; never in chests) */
  if(hat==='santa'){var sr=m('#dc2626'),sw=m('#ffffff',{roughness:.9});g.add(mesh(new TH.TorusGeometry(.4,.07,20,96),sw,0,top-.04,0).rotateX(Math.PI/2));var sc2=mesh(new TH.ConeGeometry(.38,.62,72),sr,.04,top+.24,0);sc2.rotation.z=-.35;g.add(sc2);g.add(mesh(new TH.SphereGeometry(.09,32,24),sw,.26,top+.46,0));}
  if(hat==='antlers'){var an=m('#92400e');var hb3=mesh(new TH.TorusGeometry(.43,.035,16,96,Math.PI),an,0,hy+.08,0);hb3.rotation.y=Math.PI/2;g.add(hb3);[-1,1].forEach(function(sd){var a1=mesh(new TH.CylinderGeometry(.035,.045,.42,24),an,sd*.24,top+.16,0);a1.rotation.z=-sd*.35;g.add(a1);var a2=mesh(new TH.CylinderGeometry(.028,.032,.2,24),an,sd*.36,top+.26,0);a2.rotation.z=-sd*1.0;g.add(a2);var a3=mesh(new TH.CylinderGeometry(.026,.03,.18,24),an,sd*.17,top+.3,0);a3.rotation.z=sd*.4;g.add(a3);});g.add(mesh(new TH.SphereGeometry(.07,32,24),m('#ef4444',{emissive:'#7f1d1d'}),0,hy-.02,.43));}
  if(hat==='elf'){var eg=m('#16a34a'),ey=m('#facc15');g.add(mesh(new TH.CylinderGeometry(.43,.43,.08,72),m('#dc2626'),0,top-.04,0));var ec=mesh(new TH.ConeGeometry(.36,.7,72),eg,-.05,top+.3,0);ec.rotation.z=.45;g.add(ec);g.add(mesh(new TH.SphereGeometry(.08,32,24),ey,-.34,top+.58,0));}
  /* MAT-54: math items (Points → Rewards shop; never in chests) */
  if(hat==='gradcap'){var gc=m('#1e293b');g.add(mesh(new TH.CylinderGeometry(.34,.38,.18,72),gc,0,top+.02,0));var bd=mesh(new TH.BoxGeometry(.78,.04,.78),gc,0,top+.13,0);bd.rotation.y=Math.PI/4;g.add(bd);g.add(mesh(new TH.SphereGeometry(.04,24,18),m('#facc15'),0,top+.16,0));var ts=mesh(new TH.CylinderGeometry(.015,.015,.32,12),m('#facc15'),.36,top,.0);g.add(ts);g.add(mesh(new TH.CylinderGeometry(.05,.03,.1,16),m('#facc15'),.36,top-.18,0));}
  if(hat==='pihat'){var pg=m('#facc15',{metalness:.7,roughness:.25});var hbp=mesh(new TH.TorusGeometry(.43,.035,16,96),pg,0,hy+.2,0);hbp.rotation.x=Math.PI/2;g.add(hbp);g.add(mesh(new TH.BoxGeometry(.46,.07,.07),pg,0,top+.24,0));[-.11,.11].forEach(function(x){var lg=mesh(new TH.BoxGeometry(.07,.24,.07),pg,x,top+.1,0);lg.rotation.z=x>0?-.12:0;g.add(lg);});}
  if(hat==='bulb'){var hbb=mesh(new TH.TorusGeometry(.43,.035,16,96),m('#334155'),0,hy+.2,0);hbb.rotation.x=Math.PI/2;g.add(hbb);g.add(mesh(new TH.CylinderGeometry(.015,.015,.3,12),m('#334155'),0,top+.1,0));g.add(mesh(new TH.CylinderGeometry(.07,.07,.08,24),m('#94a3b8',{metalness:.6}),0,top+.28,0));g.add(mesh(new TH.SphereGeometry(.13,32,24),m('#fde047',{emissive:'#facc15',emissiveIntensity:.8,transparent:true,opacity:.95}),0,top+.42,0));}
  /* extra */
  var ex=OPT.extra[cfg.extra];
  if(ex==='calculator'){var cb=mesh(new TH.BoxGeometry(.22,.3,.05),m('#1e293b'),.42,.86,.18);cb.rotation.z=-.2;g.add(cb);var scr=mesh(new TH.BoxGeometry(.17,.07,.02),m('#86efac',{emissive:'#22c55e',emissiveIntensity:.4}),.435,.96,.21);scr.rotation.z=-.2;g.add(scr);for(var kr=0;kr<3;kr++)for(var kc=0;kc<3;kc++){var ky=mesh(new TH.BoxGeometry(.04,.03,.02),m(kc===2?'#f97316':'#e2e8f0'),.385+kc*.05+kr*.01,.89-kr*.05+kc*.01,.21);ky.rotation.z=-.2;g.add(ky);}}
  if(ex==='orbit'){var orb=mesh(new TH.TorusGeometry(.62,.012,12,96),m('#a78bfa',{emissive:'#8b5cf6',emissiveIntensity:.4}),0,hy+.1,0);orb.rotation.set(Math.PI/2.4,0,.2);g.add(orb);['#f97316','#22c55e','#0ea5e9','#ec4899'].forEach(function(cl,i){var a=i*Math.PI/2;g.add(mesh(new TH.BoxGeometry(.09,.09,.09),m(cl,{emissive:cl,emissiveIntensity:.3}),Math.cos(a)*.62,hy+.1+Math.sin(a)*.18,Math.sin(a)*.6));});}
  if(ex==='infinity'){var im=m('#fde047',{emissive:'#facc15',emissiveIntensity:.7,metalness:.4,roughness:.2});[-.13,.13].forEach(function(x){var t=mesh(new TH.TorusGeometry(.12,.025,16,64),im,x,hy+.72,0);t.rotation.x=Math.PI/2.3;g.add(t);});}
  if(ex==='glasses')[-.14,.14].forEach(function(x){var r=mesh(new TH.TorusGeometry(.09,.018,16,60),dark,x,hy+.05,.41);g.add(r);});
  if(ex==='headphones'){var hb=mesh(new TH.TorusGeometry(.45,.04,16,72,Math.PI),m('#111827'),0,hy+.05,0);g.add(hb);[-.44,.44].forEach(function(x){g.add(mesh(new TH.CylinderGeometry(.12,.12,.1,48),m('#ec4899'),x,hy,0).rotateZ(Math.PI/2));});}
  if(ex==='cape'){var cp=mesh(new TH.BoxGeometry(.6,.95,.03),m('#dc2626'),0,1.0,-.29);cp.rotation.x=.12;g.add(cp);}
  if(ex==='backpack')g.add(mesh(new TH.BoxGeometry(.4,.5,.2),m('#22c55e'),0,1.08,-.35));
  if(ex==='scarf'){var sc=mesh(new TH.TorusGeometry(.17,.06,24,96),m('#dc2626'),0,1.44,0);sc.rotation.x=Math.PI/2;g.add(sc);g.add(mesh(new TH.BoxGeometry(.09,.3,.05),m('#dc2626'),.09,1.24,.22));}
  if(ex==='wings')[-1,1].forEach(function(sd){var w=mesh(new TH.BoxGeometry(.45,.3,.03),m('#ffffff',{transparent:true,opacity:.9}),sd*.3,1.25,-.3);w.rotation.set(0,sd*.5,sd*.3);g.add(w);});
  if(ex==='sunglasses')g.add(mesh(new TH.BoxGeometry(.46,.11,.04),dark,0,hy+.05,.41));
  if(ex==='bowtie')[-1,1].forEach(function(sd){var b=mesh(new TH.ConeGeometry(.06,.11,48),m('#ef4444'),sd*.055,1.41,.235);b.rotation.z=sd*Math.PI/2;g.add(b);});
  if(ex==='star'){var st=mesh(new TH.OctahedronGeometry(.16),m('#facc15',{emissive:'#a16207',metalness:.5}),.55,1.55,.1);g.add(st);}
  if(ex==='snowflake'){var sm=m('#e0f2fe',{emissive:'#38bdf8',emissiveIntensity:.35,metalness:.3,roughness:.2});for(var a4=0;a4<3;a4++){var arm=mesh(new TH.BoxGeometry(.04,.36,.03),sm,.55,1.6,.1);arm.rotation.z=a4*Math.PI/3;g.add(arm);}g.add(mesh(new TH.SphereGeometry(.05,24,18),sm,.55,1.6,.1));}
  return g;
}
function scene(){
  var sc=new TH.Scene(),cam=new TH.PerspectiveCamera(32,1,.1,50);cam.position.set(0,1.35,5.2);cam.lookAt(0,1.15,0);
  sc.add(new TH.HemisphereLight(0xffffff,0xb0b8c8,1.05));var d=new TH.DirectionalLight(0xffffff,.8);d.position.set(2,4,3);d.castShadow=true;d.shadow.mapSize.set(1024,1024);d.shadow.radius=6;d.shadow.camera.left=-2;d.shadow.camera.right=2;d.shadow.camera.top=3;d.shadow.camera.bottom=-1;sc.add(d);var rim=new TH.DirectionalLight(0xffd9b0,.45);rim.position.set(-3,2,-2);sc.add(rim);
  var floor=new TH.Mesh(new TH.CircleGeometry(.9,96),new TH.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.08}));floor.rotation.x=-Math.PI/2;sc.add(floor);
  var sh=new TH.Mesh(new TH.CircleGeometry(1.6,64),new TH.ShadowMaterial({opacity:.28}));sh.rotation.x=-Math.PI/2;sh.position.y=.002;sh.receiveShadow=true;sc.add(sh);
  return {sc:sc,cam:cam};
}
function mount(el,cfg){
  var r=new TH.WebGLRenderer({antialias:true,alpha:true});var size=el.clientWidth||220;r.setPixelRatio(Math.min(2,W.devicePixelRatio||1));r.setSize(size,size);r.shadowMap.enabled=true;r.shadowMap.type=TH.PCFSoftShadowMap;
  el.innerHTML='';el.appendChild(r.domElement);
  var S=scene(),ch=build(cfg);S.sc.add(ch);var raf=0,a=0,drag=null;
  r.domElement.addEventListener('pointerdown',function(e){drag=e.clientX;});W.addEventListener('pointerup',function(){drag=null;});
  r.domElement.addEventListener('pointermove',function(e){if(drag!=null){a+=(e.clientX-drag)/60;drag=e.clientX;}});
  (function loop(){a+=drag==null?.009:0;ch.rotation.y=Math.sin(a)*.8;ch.position.y=Math.sin(a*2.2)*.012;
    var bd=ch.userData.body;if(bd){var br=1+Math.sin(Date.now()/700)*.012;bd.scale.set(br,1,br);}   /* MAT-57: soft breathing */
    /* alive: arms sway a little and the eyes blink every few seconds */
    var now=Date.now(),bl=(now%3600)<130?.12:1,u=ch.userData;
    (u.eyes||[]).forEach(function(e){e.scale.y=bl;});
    (u.arms||[]).forEach(function(ar){ar.rotation.x=Math.sin(now/700)*.07*ar.userData.side;ar.rotation.z=ar.userData.side*(.16+Math.sin(now/1100)*.025);});
    r.render(S.sc,S.cam);raf=requestAnimationFrame(loop);})();
  return {set:function(c){S.sc.remove(ch);ch=build(c);S.sc.add(ch);},stop:function(){cancelAnimationFrame(raf);r.dispose();}};
}
var cache={};
var SR=null;
function snapshot(cfg,size){
  size=size||256;var key='v2'+size+JSON.stringify(cfg||{});if(cache[key])return cache[key];
  try{if(!SR){SR=new TH.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});SR.shadowMap.enabled=true;SR.shadowMap.type=TH.PCFSoftShadowMap;}var r=SR;r.setSize(size,size);
    var S=scene(),ch=build(cfg);ch.rotation.y=-.35;S.sc.add(ch);r.render(S.sc,S.cam);cache[key]=r.domElement.toDataURL('image/png');}catch(e){cache[key]='';}
  return cache[key];
}
/* MAT-55: a head-and-shoulders picture for the small round avatars (Users, Math Chat, Friends, Points),
   with everything the member wears (hats, extras, the math items). Cached like snapshot(). */
function portrait(cfg,size){
  size=size||96;var key='p2'+size+JSON.stringify(cfg||{});if(cache[key]!==undefined)return cache[key];
  try{if(!SR){SR=new TH.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});SR.shadowMap.enabled=true;SR.shadowMap.type=TH.PCFSoftShadowMap;}var r=SR;r.setSize(size,size);
    var S=scene(),ch=build(Object.assign({},DEF,cfg||{}));ch.rotation.y=-.3;S.sc.add(ch);S.cam.fov=30;S.cam.position.set(0,1.95,3.1);S.cam.lookAt(0,1.78,0);S.cam.updateProjectionMatrix();
    r.render(S.sc,S.cam);cache[key]=r.domElement.toDataURL('image/png');}catch(e){cache[key]='';}
  return cache[key];
}
/* background: free the spare snapshot renderer (WebGL) and its picture cache; both come back on the next snapshot() */
function trim(){cache={};if(SR){try{SR.dispose();SR.forceContextLoss();}catch(e){}SR=null;}}
W.mxAvatar3D={OPT:OPT,DEF:DEF,mount:mount,snapshot:snapshot,portrait:portrait,build:build,trim:trim};
})();
