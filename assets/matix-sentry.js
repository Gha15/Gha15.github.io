/* =====================================================================
   MATIX SENTRY (MAT-24): error reporting for the web layer.
   Loaded right after js/vendor/sentry.tracing.min.js (Sentry browser SDK,
   bundled locally so it works offline; no CDN).
   The same file runs in three places and picks its Sentry project:
     - Apple app (WKWebView: webkit.messageHandlers.matix) → matix-apple, platform apple-webview
     - Android app (WebView: the MatixAndroid bridge)      → matix-android, platform android-webview
     - matixthemathclub.com (assets/matix-sentry.js)          → matix-web, platform web
   Anywhere else (a local preview, a test page) it does nothing.

   Privacy first (many members are children):
     - sendDefaultPii off, no user id, no session replay, no profiling
     - beforeSend / beforeSendTransaction / beforeSendSpan / beforeBreadcrumb
       remove email addresses, one-time codes (6 digits, or 8 characters with
       or without the dash), auth= tokens, and cut database URLs down to the
       host and the first path part (/members, never /members/<name>)
     - console breadcrumbs are dropped
   DSNs are public by design (they only allow sending events).
   ===================================================================== */
(function(W){
'use strict';
var S=W.Sentry;
if(!S||typeof S.init!=='function'||W.__mxSentry)return;
W.__mxSentry=true;

var RELEASE=(W.MX_VERSION&&W.MX_VERSION.release)||'matix@unknown'; /* from matix-version.js (MAT-31) */
var DSN={
  android:'https://e69210ea1ed5fc1e04f403665d1a41dc@o4512582216515584.ingest.de.sentry.io/4512582281527376',
  apple:'https://95fe6cfc8c4fd98c73cc680df688a8c0@o4512582216515584.ingest.de.sentry.io/4512582281658448',
  web:'https://f70eee3192900fa1e5f07e52524f9160@o4512582216515584.ingest.de.sentry.io/4512582281789520'
};
function where(){
  try{
    var h=String(location.hostname||'').toLowerCase();
    if(/(^|\.)matixthemathclub\.com$/.test(h)||h==='gha15.github.io'||h==='gha15-github-io.vercel.app')return 'web';
    if(W.webkit&&W.webkit.messageHandlers&&W.webkit.messageHandlers.matix)return 'apple';
    if(document.documentElement.classList.contains('mx-apple'))return 'apple';
    if(W.MatixAndroid)return 'android';
  }catch(e){}
  return null;
}
var PLACE=where();
if(!PLACE)return;
var TAG={android:'android-webview',apple:'apple-webview',web:'web'}[PLACE];

/* ---------- the privacy filter ---------- */
var DB_HOST=/(^|\.)(firebaseio\.com|firebasedatabase\.app)$/i;
var RE_DB_URL=/(https?:\/\/[^\/\s"'<>]*(?:firebaseio\.com|firebasedatabase\.app))(\/[^\s"'<>?#]*)?(\?[^\s"'<>#]*)?(#[^\s"'<>]*)?/gi;
var RE_EMAIL=/[A-Za-z0-9._%+\-]+(?:@|%40)[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g;
var RE_AUTH=/((?:[?&#]|\b)(?:auth|access_token|id_token|idToken|token|key)=)[^&#\s"'<>]+/gi;
var RE_BEARER=/(Bearer\s+)[A-Za-z0-9._\-]+/gi;
var RE_CODE8_DASH=/\b[2-9A-HJKMNP-Z]{4}[\-‐-― ][2-9A-HJKMNP-Z]{4}\b/gi;
var RE_CODE8=/\b[2-9A-HJKMNP-Za-hjkmnp-z]{8}\b/g;
var RE_CODE6=/\b\d{6}\b/g;
/* database nodes keyed by username (or similar): keep the node, drop what follows */
var RE_USER_PATH=/(\/(?:members|authCodes|emailIndex|emailAccounts|profiles|roles|bans|points|follows|friends|friendReq|chats|notifications|e2eKeys|teachers|school_admins|student_of|site_prefs|deletion_backups|member_notes|profile_comments|progress|learn))\/[^\s"'<>]*/g;

function dbUrl(full,host,path){
  var first=String(path||'').split('/').filter(Boolean)[0]||'';
  first=first.replace(/\.json$/,'');
  return host+(first?'/'+first:'');
}
function code8(m){return (/[0-9]/.test(m)||m===m.toUpperCase())?'[code]':m;}
function text(s){
  if(typeof s!=='string'||!s)return s;
  return s.replace(RE_DB_URL,function(m,host,path){return dbUrl(m,host,path);})
    .replace(RE_EMAIL,'[email]')
    .replace(RE_AUTH,'$1[filtered]')
    .replace(RE_BEARER,'$1[filtered]')
    .replace(RE_USER_PATH,'$1/[filtered]')
    .replace(RE_CODE8_DASH,'[code]')
    .replace(RE_CODE8,code8)
    .replace(RE_CODE6,'[code]');
}
/* a page or request URL: database → host + first path part; the website → origin + first path part
   (links like /present/<user>/<set> carry names); the app's own files keep their path. Never a query or hash. */
function url(u){
  if(typeof u!=='string'||!u)return u;
  var x;try{x=new URL(u,location.href);}catch(e){return text(u);}
  if(DB_HOST.test(x.hostname))return dbUrl(u,x.protocol+'//'+x.host,x.pathname);
  var proto=x.protocol;
  if(proto!=='http:'&&proto!=='https:')return text(proto+'//'+x.host+x.pathname);
  if(x.hostname==='appassets.androidplatform.net')return text(x.origin+x.pathname);
  var first=x.pathname.split('/').filter(Boolean)[0];
  var hash=String(x.hash||'').replace(/^#\/?/,'').split(/[\/?]/)[0];
  return text(x.origin+(first?'/'+first:'/')+(hash?'#/'+hash:''));
}
/* a route name like /present/<user>/<set> → /present */
function path(p){var u=url(p);try{var x=new URL(u);return x.pathname+(x.hash||'');}catch(e){return u;}}
var SKIP={frames:1,debug_meta:1,sdk:1,sdk_info:1,stacktrace:1};
var URL_KEYS={url:1,'http.url':1,'url.full':1,to:1,from:1,'http.request.url':1};
function deep(o,depth){
  if(!o||typeof o!=='object'||depth>8)return o;
  Object.keys(o).forEach(function(k){
    if(SKIP[k])return;
    var v=o[k];
    if(typeof v==='string')o[k]=URL_KEYS[k]?url(v):text(v);
    else if(v&&typeof v==='object')deep(v,depth+1);
  });
  /* query strings and fragments can hold names and tokens */
  if('http.query' in o)o['http.query']=undefined;
  if('http.fragment' in o)o['http.fragment']=undefined;
  return o;
}
function scrubEvent(ev){
  try{
    if(!ev)return ev;
    delete ev.user;
    if(ev.request){
      if(ev.request.url)ev.request.url=url(ev.request.url);
      delete ev.request.cookies;delete ev.request.query_string;
      if(ev.request.headers){delete ev.request.headers.Referer;delete ev.request.headers.referer;delete ev.request.headers.Cookie;}
    }
    if(ev.transaction)ev.transaction=/^\//.test(ev.transaction)?path(ev.transaction):/^https?:/.test(ev.transaction)?url(ev.transaction):text(ev.transaction);
    if(ev.message)ev.message=typeof ev.message==='string'?text(ev.message):deep(ev.message,0);
    if(ev.exception&&ev.exception.values)ev.exception.values.forEach(function(x){if(x){x.value=text(x.value);if(x.type)x.type=text(x.type);}});
    if(ev.breadcrumbs)ev.breadcrumbs=ev.breadcrumbs.map(crumb).filter(Boolean);
    if(ev.spans)ev.spans.forEach(span);
    ['extra','contexts','tags'].forEach(function(k){if(ev[k])deep(ev[k],0);});
  }catch(e){}
  return ev;
}
function span(sp){
  try{
    if(!sp)return sp;
    if(sp.description)sp.description=sp.description.replace(/\b(https?:\/\/[^\s]+|\/[^\s]*)/g,function(m){return url(m);});
    if(sp.data)deep(sp.data,0);
    if(sp.name)sp.name=text(sp.name);
  }catch(e){}
  return sp;
}
function crumb(b){
  try{
    if(!b)return b;
    if(b.category==='console')return null;
    if(b.message)b.message=text(b.message);
    if(b.data)deep(b.data,0);
  }catch(e){}
  return b;
}

/* ---------- start ---------- */
try{
  var ints=[];
  if(typeof S.breadcrumbsIntegration==='function')ints.push(S.breadcrumbsIntegration({console:false}));
  if(typeof S.browserTracingIntegration==='function')ints.push(S.browserTracingIntegration());
  S.init({
    dsn:DSN[PLACE],
    release:RELEASE,
    environment:'production',
    sendDefaultPii:false,
    sampleRate:1.0,
    tracesSampleRate:0.1,
    tracePropagationTargets:[],      /* no tracing headers on Firebase, EmailJS or anyone else */
    replaysSessionSampleRate:0,
    replaysOnErrorSampleRate:0,
    integrations:ints,
    initialScope:{tags:{platform:TAG}},
    beforeSend:scrubEvent,
    beforeSendTransaction:scrubEvent,
    beforeSendSpan:span,
    beforeBreadcrumb:crumb
  });
  S.setTag('platform',TAG);
}catch(e){}
})(window);
