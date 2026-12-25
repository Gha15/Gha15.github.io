/* =====================================================================
   MATIX STATS: anonymous usage counts (PostHog Cloud EU).
   The same file runs in three places, like matix-sentry.js:
     - Android app (WebView: the MatixAndroid bridge)  → platform android
     - Apple app (WKWebView: webkit.messageHandlers.matix) → platform apple
     - matixthemathclub.com (assets/matix-stats.js)       → platform web
   Anywhere else (a local preview, a test page) it does nothing.

   Only these events are ever sent (anything else is dropped):
     screen_opened   {screen}            e.g. home, games, learn
     game_finished   {game, grade_band}  grade_band: 1-2 3-4 5-6 7-8 9-10 11-12 college
     lesson_finished {topic}
   plus platform and app_version on each one.

   Errors ($exception) are sent from all three places (they replace Sentry): uncaught errors and promise
   rejections, with the message and stack cleaned by errMsg / errText below. Errors from before PostHog
   has loaded are kept in memory (EARLY) and sent once it has. In the apps an error carries the same few
   properties as the events above and stays cookieless. Native crashes are sent by the app itself, which
   is told here when the switch is off (tellApp).

   On the WEBSITE ONLY (never in the apps), PostHog also counts:
     $pageview $pageleave     which page was opened and left (page name only)
     $autocapture $rageclick  that a button or link was clicked: the kind of element and its place on
                              the page, never its words, its attributes or what was typed
     $exception               website errors
     $web_vitals              how fast the page was
   Addresses are cut down to the page name (cleanUrl): "#/school/some-name?x=1" is sent as "#/school".
   Nothing is sent from the slideshow, live and delete-account pages (PRIVATE_ROUTES, PRIVATE_PATH).

   Session replay (MAT-56): on the WEBSITE ONLY, PostHog may record a
   replay of the page so we can see where people get stuck. Never in the
   Android or Apple app. In a replay:
     - page text and what is typed are shown (only the owner can see the
       replays), including names and the sign-in window
     - passwords and one-time codes are always masked (shown as ***):
       every password box, new-password and reset fields, code boxes
       (secretField below); any element with class ph-mask or
       data-mx-mask is masked too
     - the account, owner, teacher and school pages are recorded too (ghadi,
       Dec 21); secrets shown there as text (backup codes, the authenticator
       setup key and QR code, the passwords of accounts a teacher or school
       just made, and the name, password lists typed to make them) carry
       data-mx-mask / data-mx-private, so they stay masked or blocked
     - the slideshow (#/present, #/live) and delete-account pages are never
       recorded: recording pauses there and starts again after
       (PRIVATE_ROUTES, PRIVATE_PATH)
     - pictures, videos and canvases (photos, 3D avatars) are blocked
     - no console logs, no network requests, no headers or bodies
     - emails, codes and sign-in tokens are removed from page addresses
   Which visits are recorded is set in PostHog (sample rate, URL triggers).
   Replay needs a session id between pages, so the website keeps a random
   id in sessionStorage (cleared when the tab is closed; no cookies).
   The recorder is our own copy (vendor/posthog-recorder.js), nothing is
   loaded from PostHog's servers except the replay settings.
   Everything goes through t.matixthemathclub.com, our PostHog proxy.

   Privacy first (many members are children):
     - posthog-js is loaded only when the first event is sent, only if stats
       are allowed, and from our own files (no CDN, nothing loaded from PostHog)
     - cookieless_mode 'always': nothing is stored on the device, no cookies
     - person_profiles 'never', identify() is never called
     - no autocapture, no page views, no session recording in the apps (website: see above),
       no heatmaps, no surveys, no feature flags, no console logs
     - URL (website: cut down to the page name, see above), referrer, screen size, language and time zone are removed before
       sending; emails and codes are removed from every value
     - Do Not Track / Global Privacy Control turn it off; so does the
       "Allow anonymous usage stats" switch (localStorage matix_stats = off)
   The project key (phc_) is public by design: it can only send events.
   ===================================================================== */
(function(W,D){
'use strict';
if(W.mxStats)return;

var KEY='phc_uW9cFRcjpGrJMHege6S2uRkjTf8QhUkzTjgYT39ASJvY';
/* our own address for PostHog (PostHog's managed reverse proxy, EU), so ad blockers don't stop the
   counts and replays; links in PostHog still point to the EU app */
var HOST='https://t.matixthemathclub.com';
var UI_HOST='https://eu.posthog.com';
var APP_VERSION=(W.MX_VERSION&&W.MX_VERSION.name)||'unknown'; /* from matix-version.js (MAT-31) */
var PREF='matix_stats';
var EVENTS={screen_opened:1,game_finished:1,lesson_finished:1};
/* website only: what PostHog counts by itself (see the top of this file) */
var WEB_EVENTS={$pageview:1,$pageleave:1,$autocapture:1,$rageclick:1,$exception:1,$web_vitals:1};

function where(){
  try{
    var h=String(location.hostname||'').toLowerCase();
    if(/(^|\.)matixthemathclub\.com$/.test(h)||h==='gha15.github.io')return 'web';
    if(W.webkit&&W.webkit.messageHandlers&&W.webkit.messageHandlers.matix)return 'apple';
    if(D.documentElement.classList.contains('mx-apple'))return 'apple';
    if(W.MatixAndroid)return 'android';
  }catch(e){}
  return null;
}
var PLACE=where();
/* MAT-56: pages and #/ routes that are never recorded (slideshows and deleting an account).
   The account, owner, teacher and school pages are recorded since Dec 21, with every secret masked. */
var PRIVATE_PATH=/^\/(delete-account)(\/|$)/i;
var PRIVATE_ROUTES={live:1,present:1};
function hashRoute(){try{return String(location.hash||'').replace(/^#\/?/,'').split(/[\/?]/)[0]||'home';}catch(e){return 'home';}}
var APP=PLACE==='android'||PLACE==='apple';
var REPLAY=PLACE==='web'&&!PRIVATE_PATH.test(String(location.pathname||''));   /* session replay on the website only, never in the apps */
var PRIV=REPLAY&&!!PRIVATE_ROUTES[hashRoute()],PAUSED=false;
/* text in a replay is masked only inside these (opt-in, for anything private added later) */
var MASK=['.ph-mask','[data-mx-mask]','[data-mx-private]'].join(',');
/* a box that holds a secret: passwords (current, new, reset) and one-time codes. Its value is always masked,
   even if a page shows the password as text. */
function secretField(el){
  try{
    if(!el)return true;
    var ty=String(el.type||el.getAttribute&&el.getAttribute('type')||'').toLowerCase();
    var ac=String(el.getAttribute&&el.getAttribute('autocomplete')||'').toLowerCase();
    var nm=String((el.id||'')+' '+(el.name||'')+' '+(el.className||'')).toLowerCase();
    return ty==='password'||/password|one-time-code/.test(ac)||/pass|pwd|\bcode\b/.test(nm)||!!(el.closest&&el.closest(MASK));
  }catch(e){return true;}
}
/* typed text: every input goes through here (maskAllInputs stays on); only secrets stay masked */
function maskInput(v,el){try{return secretField(el)?String(v||'').replace(/./g,'*'):v;}catch(e){return '***';}}
/* attributes: the value of a secret box and anything inside MASK are masked; the rest is kept
   (sign-in tokens in links are still taken out by cleanHref) */
function maskAttr(name,value,el){
  try{
    if(typeof value!=='string'||!value)return value;
    var n=String(name||'').toLowerCase();
    if(n==='class'||n==='id'||n==='style'||n.indexOf('rr_')===0)return value;
    if((n==='value'&&el&&/^(input|textarea)$/i.test(el.tagName||'')&&secretField(el))||(el&&el.closest&&el.closest(MASK)))return value.replace(/\S/g,'*');
    return value;
  }catch(e){return '***';}
}
/* the folder this file was loaded from, so the boot module is found on the website and in the apps */
var BASE=(function(){try{var s=D.currentScript&&D.currentScript.src;if(s)return s.replace(/[^\/]*$/,'');}catch(e){}return 'js/';})();

function store(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){}return null;}
function dnt(){
  try{
    var n=W.navigator||{};
    return n.doNotTrack==='1'||n.doNotTrack==='yes'||W.doNotTrack==='1'||n.msDoNotTrack==='1'||n.globalPrivacyControl===true;
  }catch(e){return false;}
}
function enabled(){return !!PLACE&&!dnt()&&store(PREF)!=='off';}

/* ---------- the privacy filter ---------- */
var RE_EMAIL=/[A-Za-z0-9._%+\-]+(?:@|%40)[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g;
var RE_CODE8_DASH=/\b[2-9A-HJKMNP-Z]{4}[\-‐-― ][2-9A-HJKMNP-Z]{4}\b/gi;
var RE_CODE6=/\b\d{6}\b/g;
var RE_AUTH=/((?:[?&#]|\b)(?:auth|access_token|id_token|idToken|token|key|code|oob|c)=)[^&#\s"'<>]+/gi;
function text(s){
  if(typeof s!=='string'||!s)return s;
  return s.replace(RE_EMAIL,'[email]').replace(RE_AUTH,'$1[filtered]').replace(RE_CODE8_DASH,'[code]').replace(RE_CODE6,'[code]');
}
/* our own values are short ids only (home, snake, fractions…); anything else is dropped */
function id(v){
  v=String(v==null?'':v).toLowerCase().replace(/\s+/g,'_');
  if(!/^[a-z][a-z0-9_\-\/]{0,39}$/.test(v))return null;
  if(text(v)!==v)return null;
  return v;
}
function band(L){
  L=parseInt(L,10);
  if(!(L>=1&&L<=13))return null;
  return L>=13?'college':L<=2?'1-2':L<=4?'3-4':L<=6?'5-6':L<=8?'7-8':L<=10?'9-10':'11-12';
}
/* $raw_user_agent and $host are NOT dropped: cookieless mode needs them (with the IP) to make the
   daily anonymous hash, and PostHog drops the event without them. PostHog does not store the IP
   or user agent of cookieless events. */
var DROP=['$current_url','$pathname','$referrer','$referring_domain',
  '$browser_language','$browser_language_prefix','$timezone','$timezone_offset',
  '$screen_height','$screen_width','$viewport_height','$viewport_width','$window_id','$pageview_id',
  '$prev_pageview_pathname','$prev_pageview_id','$search_engine','$ip','title','$title',
  '$set','$set_once','$unset','$groups','$anon_distinct_id','$user_id','$device_id'];
/* random ids made by posthog-js (uuids): the code filter must not touch them, or a part such as
   "8b1c-08d9" looks like a code and the session can no longer be linked */
var IDS={'$session_id':1,'$window_id':1,'$insert_id':1,'distinct_id':1,'$device_id':1,'$pageview_id':1,'$prev_pageview_id':1,'$raw_user_agent':1,'token':1,'$lib_version':1};
/* MAT-56: a replay chunk. Keep it whole (the recorder needs $window_id and the page address to
   play it back), but take emails, codes and tokens out of every address in it. Text and inputs
   are already masked by the recorder before they get here. */
function cleanHref(o,depth){
  if(!o||typeof o!=='object'||depth>6)return;
  if(Array.isArray(o)){for(var i=0;i<o.length;i++)cleanHref(o[i],depth+1);return;}
  for(var k in o){
    if(!Object.prototype.hasOwnProperty.call(o,k))continue;
    var v=o[k];
    if(typeof v==='string'){if(k==='href'||k==='url'||k==='$current_url')o[k]=text(v);}
    else if(v&&typeof v==='object')cleanHref(v,depth+1);
  }
}
function scrubSnapshot(ev){
  var p=ev.properties||{};
  /* a replay needs $window_id and $current_url to play back; the rest of the list goes */
  DROP.forEach(function(k){if(k!=='$window_id'&&k!=='$current_url')delete p[k];});
  Object.keys(p).forEach(function(k){
    if(/^(\$initial_|\$referr|utm_|\$utm_|gclid|fbclid)/.test(k)){delete p[k];return;}
    if(k!=='$snapshot_data'&&typeof p[k]==='string'&&!IDS[k])p[k]=text(p[k]);
  });
  cleanHref(p.$snapshot_data,0);
  delete ev.$set;delete ev.$set_once;
  ev.properties=p;
  return ev;
}
/* ---------- the website's own events: page views, clicks, errors, page speed ---------- */
/* an address cut down to the page name: our pages keep the path and the first part of the #/ route
   (names, class ids and codes come after it), a game keeps its id, utm_ tags stay; another site keeps
   only its host */
function cleanUrl(u){
  try{
    var x=new URL(String(u),location.href);
    if(x.protocol==='matix:')return text('matix://'+x.host+x.pathname);   /* the Apple app's own files */
    if(!/^https?:$/.test(x.protocol))return x.protocol;
    if(x.host!==location.host)return x.origin;
    var h=String(x.hash||'').replace(/^#\/?/,'').split('?')[0].split('/'),r=/^[a-z\-]{1,20}$/.test(h[0])?h[0]:'';
    if(r==='games'&&/^[a-z][a-z0-9\-]{0,30}$/.test(h[1]||''))r+='/'+h[1];
    var q=[];x.searchParams.forEach(function(v,k){if(/^utm_[a-z]+$/.test(k))q.push(k+'='+encodeURIComponent(text(v)));});
    return text(x.origin+x.pathname)+(q.length?'?'+q.join('&'):'')+(r?'#/'+r:'');
  }catch(e){return '';}
}
function privateUrl(u){
  try{
    var x=new URL(String(u),location.href);
    return PRIVATE_PATH.test(x.pathname)||!!PRIVATE_ROUTES[String(x.hash||'').replace(/^#\/?/,'').split(/[\/?]/)[0]];
  }catch(e){return true;}
}
/* database addresses and paths in an error message hold usernames: keep the first part only */
var RE_NODE=/(\/(?:members|authCodes|emailIndex|emailAccounts|profiles|roles|bans|points|follows|friends|friendReq|chats|notifications|e2eKeys|teachers|school_admins|student_of|site_prefs|deletion_backups|member_notes|profile_comments|progress|learn|schools|classes|live|present|school|users))\/[^\s"'<>:)]*/g;
var RE_URL=/(?:https?|matix):\/\/[^\s"'<>()]+/g;
var RE_AT=/(^|[^A-Za-z0-9_])@[A-Za-z0-9._\-]{2,}/g;
/* same as matix-sentry.js: sign-in tokens, and 8-character codes typed without the dash (a word counts
   as a code only with a digit in it or all in capitals). Messages only: a function name can look like a code. */
var RE_BEARER=/(Bearer\s+)[A-Za-z0-9._\-]+/gi;
var RE_CODE8=/\b[2-9A-HJKMNP-Za-hjkmnp-z]{8}\b/g;
function errMsg(s){
  s=errText(s);
  return typeof s!=='string'?s:s.replace(RE_BEARER,'$1[filtered]').replace(RE_CODE8,function(m){return(/[0-9]/.test(m)||m===m.toUpperCase())?'[code]':m;});
}
function errText(s){
  if(typeof s!=='string'||!s)return s;
  return text(s.replace(RE_URL,function(m){
    var tail=(m.match(/(:\d+){1,2}$/)||[''])[0];   /* file.js:12:5 keeps its line and column */
    return cleanUrl(tail?m.slice(0,-tail.length):m)+tail;
  }).replace(RE_NODE,'$1/[filtered]').replace(RE_AT,'$1[user]')).slice(0,1000);
}
function cleanError(list){
  if(!Array.isArray(list))return [];
  return list.slice(0,5).map(function(x){
    var o={type:errMsg(x&&x.type),value:errMsg(x&&x.value),mechanism:x&&x.mechanism};
    if(SENDING_EARLY)o.mechanism=Object.assign({},o.mechanism,{handled:false});
    var fr=x&&x.stacktrace&&x.stacktrace.frames;
    if(Array.isArray(fr))o.stacktrace={type:x.stacktrace.type,frames:fr.map(function(f){
      var g={};['platform','lineno','colno','in_app','chunk_id'].forEach(function(k){if(f[k]!=null)g[k]=f[k];});
      ['filename','function'].forEach(function(k){if(f[k]!=null)g[k]=errText(f[k]);});
      return g;
    })};
    return o;
  });
}
/* a click: PostHog's element chain with everything taken out except the kind of element, its place and a clean link */
function cleanChain(c){
  return String(c||'').replace(/([\w\-$]+)="((?:[^"\\]|\\.)*)"/g,function(m,k,v){
    if(k==='nth-child'||k==='nth-of-type')return m;
    if(k==='href'||k==='attr__href')return k+'="'+cleanUrl(v).replace(/"/g,'')+'"';
    return '';
  });
}
/* only these properties leave the page with a website event; anything else is dropped */
var WEB_KEEP=/^(token|distinct_id|platform|app_version|navigation_type|\$(current_url|pathname|host|raw_user_agent|session_id|window_id|insert_id|pageview_id|prev_pageview_(id|pathname|duration|last_scroll|last_scroll_percentage|max_scroll|max_scroll_percentage|last_content|last_content_percentage|max_content|max_content_percentage)|time|lib|lib_version|browser|browser_version|os|os_version|device_type|is_identified|process_person_profile|cookieless_mode|event_type|ce_version|elements_chain|external_click_url|exception_list|exception_level|web_vitals_(LCP|CLS|FCP|INP)_value)|utm_(source|medium|campaign|content|term))$/;
var REF=(function(){try{return D.referrer?new URL(D.referrer).hostname:'$direct';}catch(e){return '$direct';}})();
var LAST_PATH=null;   /* the path of the page view before, for $prev_pageview_pathname */
function scrubWeb(ev){
  var p=ev.properties||{},o={};
  if(PRIVATE_ROUTES[hashRoute()]||privateUrl(p.$current_url||location.href))return null;
  Object.keys(p).forEach(function(k){if(WEB_KEEP.test(k))o[k]=p[k];});
  o.$current_url=cleanUrl(p.$current_url||location.href);
  o.$referring_domain=REF;
  /* web analytics groups pages by $pathname, and our pages are all on "/": say "/#/games" there */
  var rt=o.$current_url.split('#/')[1];
  o.$pathname=text(String(p.$pathname||location.pathname))+(rt?'#/'+rt:'');
  if('$prev_pageview_pathname' in o)o.$prev_pageview_pathname=LAST_PATH||o.$pathname;
  if(ev.event==='$pageview')LAST_PATH=o.$pathname;
  o.platform=PLACE;o.app_version=APP_VERSION;
  if(o.$external_click_url)o.$external_click_url=cleanUrl(o.$external_click_url);
  if('$elements_chain' in p)o.$elements_chain=cleanChain(p.$elements_chain);
  if(ev.event==='$exception')o.$exception_list=cleanError(p.$exception_list);
  Object.keys(o).forEach(function(k){
    if(typeof o[k]==='string'&&!IDS[k]&&k!=='$elements_chain')o[k]=text(o[k]);
  });
  delete ev.$set;delete ev.$set_once;
  ev.properties=o;
  return ev;
}
/* an error from the apps: only these properties are sent */
var APP_ERR_KEEP=/^(token|distinct_id|\$(raw_user_agent|host|session_id|insert_id|time|lib|lib_version|browser|browser_version|os|os_version|device_type|is_identified|process_person_profile|cookieless_mode|exception_level))$/;
function scrub(ev){
  try{
    if(!ev||!enabled())return null;
    if(REPLAY&&ev.event==='$snapshot')return scrubSnapshot(ev);
    if(REPLAY&&WEB_EVENTS[ev.event]===1)return scrubWeb(ev);
    var err=APP&&ev.event==='$exception';
    if(!EVENTS[ev.event]&&!err)return null;
    var p=ev.properties||{};
    if(err){
      var keep={};
      Object.keys(p).forEach(function(k){if(APP_ERR_KEEP.test(k))keep[k]=p[k];});
      keep.$exception_list=cleanError(p.$exception_list);
      keep.platform=PLACE;keep.app_version=APP_VERSION;
      p=keep;
    }
    DROP.forEach(function(k){delete p[k];});
    Object.keys(p).forEach(function(k){
      if(/^(\$initial_|\$referr|utm_|\$utm_|gclid|fbclid|\$session_entry_)/.test(k)){delete p[k];return;}
      if(typeof p[k]==='string'&&!IDS[k])p[k]=text(p[k]);
    });
    delete ev.$set;delete ev.$set_once;
    ev.properties=p;
  }catch(e){return null;}
  return ev;
}

/* ---------- lazy start ---------- */
var PH=null,LOADING=false,QUEUE=[];
/* errors from before PostHog has loaded (it starts late, on the first event): kept here, then sent */
var EARLY=[],SENDING_EARLY=false;
function early(e){
  try{
    if(PH||!(APP||REPLAY)||!enabled()||EARLY.length>=10)return;
    var x=e.type==='unhandledrejection'?e.reason:(e.error||e.message);
    if(x==null)return;
    EARLY.push(x);
    load();
  }catch(z){}
}
W.addEventListener('error',early);
W.addEventListener('unhandledrejection',early);
function flushEarly(){
  var q=EARLY;EARLY=[];
  SENDING_EARLY=true;
  q.forEach(function(x){if(enabled())try{PH.captureException(x);}catch(e){}});
  SENDING_EARLY=false;
}
function flush(){
  if(!PH)return;
  flushEarly();
  var q=QUEUE;QUEUE=[];
  q.forEach(function(x){if(enabled())try{PH.capture(x[0],x[1]);}catch(e){}});
}
/* MAT-56: the website's settings for session replay (see the top of this file) */
var REPLAY_OPTS={
  persistence:'sessionStorage',          /* a session id that lasts until the tab is closed; no cookies */
  disable_session_recording:false,
  advanced_disable_flags:false,          /* needed to load the replay settings (sample rate, triggers) */
  advanced_disable_feature_flags:true,   /* …but feature flags themselves stay off */
  advanced_disable_feature_flags_on_first_load:true,
  session_recording:{
    maskAllInputs:true,                  /* every box goes through maskInput, which only hides secrets */
    maskInputFn:maskInput,
    maskInputOptions:{password:true,email:true,text:true,textarea:true,number:true,tel:true,search:true,url:true,select:true},
    maskTextSelector:MASK,
    maskAllElementAttributes:false,
    maskAttributeFn:maskAttr,
    blockSelector:'img,picture,video,audio,canvas,iframe,svg image,[data-mx-private]',
    recordHeaders:false,
    recordBody:false,
    captureCanvas:{recordCanvas:false}
  }
};
/* uncaught errors and promise rejections, never console.error */
var ERR_OPTS={capture_unhandled_errors:true,capture_unhandled_rejections:true,capture_console_errors:false};
/* website only: page views, clicks, errors and page speed. Everything still goes through scrubWeb. */
var WEB_OPTS={
  autocapture:true,                      /* mask_all_text and mask_all_element_attributes stay on */
  rageclick:true,
  capture_pageview:{path:true,hash:true},/* the pages are #/ routes: 'history_change' only looks at the path */
  capture_pageleave:true,
  capture_exceptions:ERR_OPTS,
  capture_performance:{web_vitals:true,web_vitals_attribution:false,network_timing:false}
};
W.__mxStatsReady=function(posthog,ext){
  try{
    if(PH||!posthog||typeof posthog.init!=='function')return;
    if(!enabled()){QUEUE=[];EARLY=[];return;}
    var opts={
      api_host:HOST,
      ui_host:UI_HOST,
      cookieless_mode:'always',
      person_profiles:'never',
      persistence:'memory',
      autocapture:false,
      capture_pageview:false,
      capture_pageleave:false,
      capture_dead_clicks:false,
      rageclick:false,
      capture_exceptions:false,
      capture_performance:false,
      disable_session_recording:true,
      enable_recording_console_log:false,
      enable_heatmaps:false,
      disable_surveys:true,
      disable_web_experiments:true,
      advanced_disable_flags:true,
      disable_external_dependency_loading:true,
      mask_all_text:true,
      mask_all_element_attributes:true,
      mask_personal_data_properties:true,
      save_referrer:false,
      respect_dnt:true,
      property_denylist:DROP.slice(),
      before_send:scrub
    };
    if(REPLAY&&ext&&ext.sessionRecording){
      delete opts.cookieless_mode;   /* PostHog cannot record in cookieless mode */
      for(var k in REPLAY_OPTS)opts[k]=REPLAY_OPTS[k];
      if(ext.autocapture)for(var w in WEB_OPTS)opts[w]=WEB_OPTS[w];
      /* a replay needs $window_id and $current_url, page views need the page ids: no deny list here,
         scrub() removes what each kind of event must not have */
      opts.property_denylist=[];
      opts.__extensionClasses=ext;
      if(PRIV){opts.disable_session_recording=true;PAUSED=true;}   /* opened on a private page: start paused */
    }
    if(APP&&ext&&ext.exceptions&&ext.exceptionObserver){
      opts.capture_exceptions=ERR_OPTS;
      opts.__extensionClasses={exceptions:ext.exceptions,exceptionObserver:ext.exceptionObserver};
    }
    posthog.init(KEY,opts);
    PH=posthog;
    flush();
  }catch(e){PH=null;}
};
function load(){
  if(PH||LOADING||!enabled())return;
  LOADING=true;
  var boot=function(){
    try{
      var s=D.createElement('script');
      s.type='module';
      s.src=BASE+(REPLAY?'matix-stats-boot-web.js?v=2':'matix-stats-boot.js');
      s.onerror=function(){QUEUE=[];EARLY=[];};   /* offline or blocked: drop the queue, keep the app working */
      (D.head||D.documentElement).appendChild(s);
    }catch(e){}
  };
  /* website: the replay recorder (our own copy) first, then PostHog; stats still work if it fails */
  var go=!REPLAY?boot:function(){
    try{
      var r=D.createElement('script');
      r.src=BASE+'vendor/posthog-recorder.js?v=1';
      r.onload=r.onerror=boot;
      (D.head||D.documentElement).appendChild(r);
    }catch(e){boot();}
  };
  if(typeof W.requestIdleCallback==='function')W.requestIdleCallback(go,{timeout:4000});else setTimeout(go,1500);
}
function send(name,props){
  if(!EVENTS[name]||!enabled())return;
  var p={platform:PLACE,app_version:APP_VERSION};
  for(var k in props){if(props[k]==null)return;p[k]=props[k];}
  if(PH){try{PH.capture(name,p);}catch(e){}return;}
  if(QUEUE.length<30)QUEUE.push([name,p]);
  load();
}

/* ---------- the "Allow anonymous usage stats" switch ---------- */
function setEnabled(on){
  store(PREF,on?'on':'off');
  tellApp();
  if(!on){QUEUE=[];EARLY=[];try{if(PH&&PH.stopSessionRecording)PH.stopSessionRecording();}catch(e){}}
  paint();
}
/* the native side of the apps catches its own crashes: tell it if stats are allowed */
function tellApp(){try{if(APP&&W.MatixAndroid)W.MatixAndroid.postMessage(JSON.stringify({t:'stats',on:enabled()}));}catch(e){}}
function t(s){try{return typeof W.tr==='function'?W.tr(s):s;}catch(e){return s;}}
function paint(){
  var sw=D.getElementById('mxStatsSwitch');if(sw)sw.classList[enabled()?'add':'remove']('on');
  var cb=D.getElementById('mxStatsBox');if(cb)cb.checked=enabled();
  var note=D.getElementById('mxStatsNote');if(note)note.hidden=!dnt();
}
function addSwitch(){
  if(!PLACE)return;
  /* apps: a row in Settings → More settings */
  var more=D.getElementById('tbMoreSettings');
  if(more&&!D.getElementById('mxStatsBtn')){
    var b=D.createElement('button');
    b.className='set-item';b.id='mxStatsBtn';b.type='button';
    b.title=t('Anonymous counts of which screens and games are used. No name, email or chat is ever sent.');
    b.innerHTML='<span class="ic">📊</span><span class="nm">'+t('Allow anonymous usage stats')+'</span><span class="switch" id="mxStatsSwitch"></span>';
    b.onclick=function(e){
      if(e)e.stopPropagation();
      if(dnt()){try{if(typeof W.toast==='function')W.toast(t('Off because Do Not Track is on'));}catch(x){}return;}
      setEnabled(!enabled());
    };
    more.appendChild(b);
  }
  /* website: a checkbox in the footer next to Privacy */
  var foot=D.getElementById('siteFoot');
  if(foot&&!D.getElementById('mxStatsBox')){
    var l=D.createElement('label');
    l.className='mx-stats-opt';
    l.innerHTML='<input type="checkbox" id="mxStatsBox"> <span>Allow anonymous usage stats</span> <small id="mxStatsNote" hidden>(off: Do Not Track is on)</small>';
    foot.appendChild(l);
    var cb=D.getElementById('mxStatsBox');
    cb.disabled=dnt();
    cb.onchange=function(){setEnabled(cb.checked);};
  }
  paint();
}

W.mxStats={
  screen:function(s){s=id(s);if(s)send('screen_opened',{screen:s});},
  game:function(g,level){g=id(g);if(g)send('game_finished',{game:g,grade_band:band(level)||'unknown'});},
  lesson:function(tp){tp=id(tp);if(tp)send('lesson_finished',{topic:tp});},
  enabled:enabled,
  set:setEnabled,
  addSwitch:addSwitch
};

/* apps: screen_opened from the tab system (renderContent + activeTab().kind, a fixed list such as
   home, games, learn, chat). Only the kind is sent, never the tab's title or which chat. Wrapped
   after every other script has added its own wrapper; repeats of the same screen are not counted. */
var LAST_SCREEN=null;
function hookTabs(){
  try{
    var rc=W.renderContent;
    if(typeof rc!=='function'||rc.__mxStats||typeof W.activeTab!=='function')return;
    var wrapped=function(){
      var r=rc.apply(this,arguments);
      try{var tab=W.activeTab();var k=tab&&tab.kind;if(k&&k!==LAST_SCREEN){LAST_SCREEN=k;W.mxStats.screen(k);}}catch(e){}
      return r;
    };
    wrapped.__mxStats=true;
    W.renderContent=wrapped;
    /* the first screen was drawn before this hook: count it now */
    var tab=W.activeTab();if(tab&&tab.kind){LAST_SCREEN=tab.kind;W.mxStats.screen(tab.kind);}
  }catch(e){}
}
/* website: site.js calls mxStats.route(page) at the end of its router */
function route(r){if(REPLAY)privatePage(!!PRIVATE_ROUTES[r]);if(r&&r!==LAST_SCREEN){LAST_SCREEN=r;W.mxStats.screen(r);}}
/* MAT-56: pause the replay on a private page, start it again on the next normal one */
function privatePage(p){
  PRIV=p;if(!PH)return;
  try{
    if(p){if(PH.stopSessionRecording)PH.stopSessionRecording();PAUSED=true;}
    else if(PAUSED&&enabled()){PAUSED=false;if(PH.startSessionRecording)PH.startSessionRecording();}
  }catch(e){}
}
W.mxStats.route=route;

tellApp();
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',addSwitch);else addSwitch();
if(PLACE&&PLACE!=='web'){if(D.readyState==='complete')hookTabs();else W.addEventListener('load',hookTabs);}
/* the apps' settings panel is filled in after start-up: try again when it opens */
D.addEventListener('click',function(e){
  try{if(e.target&&e.target.closest&&e.target.closest('#tbSettings,#wsmSettings'))setTimeout(addSwitch,0);}catch(x){}
},true);
})(window,document);
