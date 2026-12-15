/* =====================================================================
   MATIX AUTHENTICATOR CODES (MAT-33). The same file is on the website: assets/matix-totp.js
   Standard codes (RFC 6238: SHA-1, 6 digits, 30 seconds), so any authenticator works: Google or Microsoft
   Authenticator, Authy, Apple Passwords, browser extensions, 2fa.live… Scan the QR code, or type the setup key.
   Everything is worked out on this device: no server, no email, no text message.
   ===================================================================== */
(function(){
'use strict';
var W=window,D=document,A32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567',STEP=30;
var DIR=((D.currentScript&&D.currentScript.src)||'').replace(/[^\/]*$/,'');
function newSecret(){   /* 20 random bytes = 32 letters */
  var b=crypto.getRandomValues(new Uint8Array(20)),bits=0,v=0,o='';
  for(var i=0;i<b.length;i++){v=(v<<8)|b[i];bits+=8;while(bits>=5){bits-=5;o+=A32.charAt((v>>>bits)&31);v&=(1<<bits)-1;}}
  return o;
}
function bytes(s){
  s=String(s||'').toUpperCase().replace(/[^A-Z2-7]/g,'');var bits=0,v=0,o=[];
  for(var i=0;i<s.length;i++){v=(v<<5)|A32.indexOf(s.charAt(i));bits+=5;if(bits>=8){bits-=8;o.push((v>>>bits)&255);v&=(1<<bits)-1;}}
  return new Uint8Array(o);
}
async function codeAt(secret,step){
  var k=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-1'},false,['sign']);
  var m=new DataView(new ArrayBuffer(8));m.setUint32(0,Math.floor(step/4294967296));m.setUint32(4,step>>>0);
  var h=new Uint8Array(await crypto.subtle.sign('HMAC',k,m.buffer)),o=h[19]&15;
  var n=((h[o]&127)<<24)|(h[o+1]<<16)|(h[o+2]<<8)|h[o+3];
  return ('000000'+n%1000000).slice(-6);
}
/* → the 30-second step the code belongs to, or 0. One step early or late is fine (clocks drift);
   a step at or before `last` is refused, so a code works once. */
async function check(secret,typed,last){
  var c=String(typed||'').replace(/\D/g,'');if(c.length!==6||!secret)return 0;
  var now=Math.floor(Date.now()/1000/STEP);
  for(var s=now-1;s<=now+1;s++)if(s>(last||0)&&await codeAt(secret,s)===c)return s;
  return 0;
}
function pretty(s){return String(s||'').replace(/(.{4})(?=.)/g,'$1 ');}
function uri(u,s){return 'otpauth://totp/Matix:'+encodeURIComponent(u)+'?secret='+s+'&issuer=Matix&algorithm=SHA1&digits=6&period='+STEP;}
function lib(){
  if(typeof W.qrcode==='function')return Promise.resolve();
  return new Promise(function(ok,no){var s=D.createElement('script');s.src=DIR+(/\/js\/$/.test(DIR)?'':'vendor/')+'qrcode.min.js';s.onload=ok;s.onerror=no;D.head.appendChild(s);});
}
/* draws the QR code in el; if it cannot, el is hidden and the setup key is still there */
function qr(el,text){
  return lib().then(function(){var g=W.qrcode(0,'M');g.addData(text);g.make();el.innerHTML=g.createSvgTag({cellSize:4,margin:3,scalable:true});},function(){el.style.display='none';});
}
W.mxTotp={newSecret:newSecret,check:check,codeAt:codeAt,pretty:pretty,uri:uri,qr:qr};
})();
