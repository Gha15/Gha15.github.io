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

   Privacy first (many members are children):
     - posthog-js is loaded only when the first event is sent, only if stats
       are allowed, and from our own files (no CDN, nothing loaded from PostHog)
     - cookieless_mode 'always': nothing is stored on the device, no cookies
     - person_profiles 'never', identify() is never called
     - no autocapture, no page views, no session recording, no heatmaps,
       no surveys, no feature flags, no console logs, no error capture
     - URL, referrer, screen size, language and time zone are removed before
       sending; emails and codes are removed from every value
     - Do Not Track / Global Privacy Control turn it off; so does the
       "Allow anonymous usage stats" switch (localStorage matix_stats = off)
   The project key (phc_) is public by design: it can only send events.
   ===================================================================== */
(function(W,D){
'use strict';
if(W.mxStats)return;

var KEY='phc_uW9cFRcjpGrJMHege6S2uRkjTf8QhUkzTjgYT39ASJvY';
var HOST='https://eu.i.posthog.com';
var APP_VERSION=(W.MX_VERSION&&W.MX_VERSION.name)||'unknown'; /* from matix-version.js (MAT-31) */
var PREF='matix_stats';
var EVENTS={screen_opened:1,game_finished:1,lesson_finished:1};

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
function scrub(ev){
  try{
    if(!ev||!EVENTS[ev.event]||!enabled())return null;
    var p=ev.properties||{};
    DROP.forEach(function(k){delete p[k];});
    Object.keys(p).forEach(function(k){
      if(/^(\$initial_|\$referr|utm_|\$utm_|gclid|fbclid|\$session_entry_)/.test(k)){delete p[k];return;}
      if(typeof p[k]==='string')p[k]=text(p[k]);
    });
    delete ev.$set;delete ev.$set_once;
    ev.properties=p;
  }catch(e){return null;}
  return ev;
}

/* ---------- lazy start ---------- */
var PH=null,LOADING=false,QUEUE=[];
function flush(){
  if(!PH)return;
  var q=QUEUE;QUEUE=[];
  q.forEach(function(x){if(enabled())try{PH.capture(x[0],x[1]);}catch(e){}});
}
W.__mxStatsReady=function(posthog){
  try{
    if(PH||!posthog||typeof posthog.init!=='function')return;
    if(!enabled()){QUEUE=[];return;}
    posthog.init(KEY,{
      api_host:HOST,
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
    });
    PH=posthog;
    flush();
  }catch(e){PH=null;}
};
function load(){
  if(PH||LOADING||!enabled())return;
  LOADING=true;
  var go=function(){
    try{
      var s=D.createElement('script');
      s.type='module';
      s.src=BASE+'matix-stats-boot.js';
      s.onerror=function(){QUEUE=[];};   /* offline or blocked: drop the queue, keep the app working */
      (D.head||D.documentElement).appendChild(s);
    }catch(e){}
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
  if(!on)QUEUE=[];
  paint();
}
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
function route(r){if(r&&r!==LAST_SCREEN){LAST_SCREEN=r;W.mxStats.screen(r);}}
W.mxStats.route=route;

if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',addSwitch);else addSwitch();
if(PLACE&&PLACE!=='web'){if(D.readyState==='complete')hookTabs();else W.addEventListener('load',hookTabs);}
/* the apps' settings panel is filled in after start-up: try again when it opens */
D.addEventListener('click',function(e){
  try{if(e.target&&e.target.closest&&e.target.closest('#tbSettings,#wsmSettings'))setTimeout(addSwitch,0);}catch(x){}
},true);
})(window,document);
