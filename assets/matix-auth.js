/* =====================================================================
   Matix 1.2.6: Firebase Authentication (MAT-22, locking the database).

   Every member has a Firebase Auth account behind the scenes:
     email    = <username>@users.matixthemathclub.com  (never shown, never emailed)
     password = the member's own Matix password
   After sign-in, every database call carries ?auth=<token>, so the database
   rules can check who is reading and writing (firebase-rules/).

   How accounts get there (see FIREBASE_LOCKDOWN_PLAN.md):
   - Members who exist today are moved ONCE by the owner with
     tools/firebase-auth-import (their passHash is imported, so the same
     password works, short passwords included). The tool also writes
     /authLinks/<username>, which is what the rules trust.
   - New members get their Auth account at sign-up (create below).
   - The app never makes an Auth account for a member who already exists:
     that account could never be linked, and it would block the import.

   OFF until MX_FB_API_KEY is filled in (Firebase console → Project settings →
   General → Web API key). While it is empty, nothing here changes anything.
   Fill it in only after the import has run (step 4 of the plan).
   ===================================================================== */
(function(W){
'use strict';
var MX_FB_API_KEY='AIzaSyBmJOS_aaOVADbu5cACUoeXHrjfpHTBTdo';   /* 1.2.7 (43): switched on (Firebase project matix-1d538) */
var ON=!!MX_FB_API_KEY;
var IDT='https://identitytoolkit.googleapis.com/v1/accounts:';
var STS='https://securetoken.googleapis.com/v1/token?key=';
var DB='https://matix-1d538-default-rtdb.firebaseio.com';
var RT_KEY='mx_auth_rt_',NEED_KEY='mx_auth_need_';
var mem={u:null,tok:null,exp:0,uid:null};

function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch(e){return null;}}
function curUser(){try{return (typeof W.getUser==='function'&&W.getUser())||W.ME||null;}catch(e){return null;}}
function mail(u){return String(u)+'@users.matixthemathclub.com';}
function post(url,body){
  return fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(function(r){return r.json().then(function(j){if(!r.ok){var e=new Error((j&&j.error&&j.error.message)||('auth '+r.status));e.code=e.message;throw e;}return j;});});
}
function keep(u,j){
  mem.u=u;mem.tok=j.idToken||j.id_token;mem.uid=j.localId||j.user_id;
  mem.exp=Date.now()+((+(j.expiresIn||j.expires_in)||3600)-120)*1000;
  ls(RT_KEY+u,j.refreshToken||j.refresh_token);
}
/* a fresh token for the signed-in member, or null (then calls go out without one, as in 1.2.5) */
function token(){
  if(!ON)return Promise.resolve(null);
  /* during sign-in (ban check, two-step code) nobody is signed in to the app yet: use the member who just signed in to Auth */
  var u=curUser()||mem.u;if(!u)return Promise.resolve(null);
  if(mem.u===u&&mem.tok&&Date.now()<mem.exp)return Promise.resolve(mem.tok);
  var rt=ls(RT_KEY+u);if(!rt)return Promise.resolve(null);
  return fetch(STS+MX_FB_API_KEY,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(rt)})
    .then(function(r){return r.json().then(function(j){if(!r.ok){var e=new Error((j&&j.error&&j.error.message)||'refresh');e.code=e.message;throw e;}return j;});})
    .then(function(j){keep(u,j);return mem.tok;})
    ['catch'](function(e){
      /* a refresh token that was revoked or whose account is gone will never work again */
      if(/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/.test(e.code||'')){
        ls(RT_KEY+u,null);
        /* signed out everywhere (a password reset, "sign out of all devices"): the page asks to sign in again
           instead of going on with every database call refused (Sentry MATIX-WEB-5, MAT-46) */
        try{W.dispatchEvent(new CustomEvent('mx-auth-lost',{detail:{u:u}}));}catch(_){}
      }
      return null;
    });
}
/* add the token to a database address */
W.mxDbUrl=function(url){
  /* only the main database: any other Firebase project (the old ideas board) would refuse this project's token */
  if(!ON||String(url).indexOf(DB+'/')!==0)return Promise.resolve(url);
  return token().then(function(t){return t?url+(url.indexOf('?')<0?'?':'&')+'auth='+encodeURIComponent(t):url;});
};
/* Sign in to Firebase Auth with the Matix password.
   'ok'  signed in (token kept)
   'no'  no Auth account yet, or a different password there (the app then tries the old check while that is still allowed)
   'off' Auth is not switched on, or the service could not be reached */
function signIn(u,pass){
  if(!ON||!u||!pass)return Promise.resolve('off');
  return post(IDT+'signInWithPassword?key='+MX_FB_API_KEY,{email:mail(u),password:pass,returnSecureToken:true})
    .then(function(j){keep(u,j);ls(NEED_KEY+u,null);return 'ok';})
    ['catch'](function(e){
      if(/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND|USER_NOT_FOUND|INVALID_EMAIL/.test(e.code||''))return 'no';
      if(/USER_DISABLED/.test(e.code||''))return 'no';
      return 'off'; /* offline, TOO_MANY_ATTEMPTS_TRY_LATER ... */
    });
}
/* After the old password check passed but Auth did not: the member keeps using Matix the old way
   (while the database still allows it) until the owner's next import run moves them. */
function link(u,pass){
  return signIn(u,pass).then(function(r){
    if(r==='ok')return true;
    if(r==='no')ls(NEED_KEY+u,'unlinked');
    return false;
  });
}
/* New member: make the Auth account and the /authLinks entry BEFORE /members/<u> is written
   (the rules only allow the link while /members/<u> does not exist).
   Resolves 'ok', 'taken' (the name already has an Auth account or a member), 'weak', or 'off'. */
function create(u,pass){
  if(!ON)return Promise.resolve('off');
  return post(IDT+'signUp?key='+MX_FB_API_KEY,{email:mail(u),password:pass,returnSecureToken:true})
    .then(function(j){
      keep(u,j);
      return fetch(DB+'/authLinks/'+encodeURIComponent(u)+'.json?auth='+encodeURIComponent(mem.tok),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(mem.uid)})
        .then(function(r){
          if(r.ok)return 'ok';
          /* refused (401): /members/<u> already exists. Either way the unlinked Auth account is removed again,
             so the name is not blocked for the import or for a later try. */
          var why=(r.status===401||r.status===403)?'taken':'off',t=mem.tok;signOut(u);
          return post(IDT+'delete?key='+MX_FB_API_KEY,{idToken:t}).then(function(){return why;},function(){return why;});
        },function(){var t=mem.tok;signOut(u);return post(IDT+'delete?key='+MX_FB_API_KEY,{idToken:t}).then(function(){return 'off';},function(){return 'off';});});
    })
    ['catch'](function(e){
      if(e.code==='EMAIL_EXISTS')return 'taken';
      if(/WEAK_PASSWORD/.test(e.code||''))return 'weak';
      return 'off';
    });
}
/* Someone else's new account (a teacher or school admin makes it on the website): the same as create(), but the
   person who is signed in stays signed in. Resolves {r:'ok',tok:<the new account's token>} so its own records can be
   written with it (once locked, only the member writes /members/<u>), or {r:'taken'|'weak'|'off'}. */
function createFor(u,pass){
  if(!ON)return Promise.resolve({r:'off'});
  return post(IDT+'signUp?key='+MX_FB_API_KEY,{email:mail(u),password:pass,returnSecureToken:true})
    .then(function(j){
      var t=j.idToken;
      function undo(why){return post(IDT+'delete?key='+MX_FB_API_KEY,{idToken:t}).then(function(){return {r:why};},function(){return {r:why};});}
      return fetch(DB+'/authLinks/'+encodeURIComponent(u)+'.json?auth='+encodeURIComponent(t),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(j.localId)})
        .then(function(r){return r.ok?{r:'ok',tok:t}:undo((r.status===401||r.status===403)?'taken':'off');},function(){return undo('off');});
    })
    ['catch'](function(e){
      if(e.code==='EMAIL_EXISTS')return {r:'taken'};
      if(/WEAK_PASSWORD/.test(e.code||''))return {r:'weak'};
      return {r:'off'};
    });
}
/* the member changed their password while signed in */
function changePassword(u,pass){
  if(!ON)return Promise.resolve(false);
  return token().then(function(t){
    if(!t){ls(NEED_KEY+u,'unlinked');return false;}
    return post(IDT+'update?key='+MX_FB_API_KEY,{idToken:t,password:pass,returnSecureToken:true})
      .then(function(j){keep(u,j);ls(NEED_KEY+u,null);return true;})['catch'](function(){return false;});
  });
}
function signOut(u){u=u||mem.u;if(u)ls(RT_KEY+u,null);mem={u:null,tok:null,exp:0,uid:null};}
/* true when this device can get a token for the member without asking for the password again */
function hasSession(u){u=u||curUser();return !!(u&&ls(RT_KEY+u));}
/* ---------- password reset service (FIREBASE_LOCKDOWN_PLAN.md step 9; the website repo's api/reset, on Vercel) ----------
   The one place its address is set. Every call resolves (never rejects): {ok:true,...} or {err:'off'} when the
   service cannot be reached or is not set up yet, {err:'busy'} for too many tries, or the service's own {err}. */
var RESET_API='https://api.matixthemathclub.com/api/reset/';
function resetCall(ep,body,tok){
  var h={'Content-Type':'application/json'};if(tok)h.Authorization='Bearer '+tok;
  return fetch((W.MX_RESET_API||RESET_API)+ep,{method:'POST',headers:h,body:JSON.stringify(body)})
    .then(function(r){
      return r.json().then(null,function(){return null;}).then(function(j){
        if(r.status===429)return {err:'busy'};
        if(r.status===503||r.status>=500||!j)return {err:'off'};
        return j;
      });
    },function(){return {err:'off'};});
}
W.mxReset={
  start:function(u,email){return resetCall('start',{username:u,email:email});},
  finish:function(u,code,pass){return resetCall('finish',{username:u,code:code,newPassword:pass});},
  /* someone else's password (owner, teacher, school admin): the server checks who may */
  setFor:function(u,pass){return token().then(function(t){return t?resetCall('set-for',{username:u,newPassword:pass},t):{err:'auth'};});}
};
W.mxAuth={on:ON,signIn:signIn,link:link,create:create,createFor:createFor,changePassword:changePassword,signOut:signOut,token:token,hasSession:hasSession,db:DB,
  needsNewPassword:function(u){return !!ls(NEED_KEY+(u||curUser()));}};
})(window);
