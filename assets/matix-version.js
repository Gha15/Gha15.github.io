/* =====================================================================
   MATIX VERSION (MAT-31 / MAT-32): the one place the web layer keeps its version.
   Loaded before matix-sentry.js and matix-stats.js, which read it for the
   Sentry release and PostHog's app_version; the settings panel shows it too.
   The same file runs in three places:
     - Android app (js/matix-version.js)       keep in step with versionName / versionCode in app/build.gradle.kts
     - Apple app (Web/js/matix-version.js)     synced from Android; MARKETING_VERSION / CURRENT_PROJECT_VERSION in project.pbxproj
     - matixthemathclub.com (assets/matix-version.js)
   On a new version change NAME and BUILD here (and the build files), nothing else.
   ===================================================================== */
(function(W){
'use strict';
var NAME='1.2.6', BUILD=37;

/* where this page runs, for people: "Android app", "iPhone app", "iPad app", "Mac app", "Desktop app" or "Browser" */
function where(){
  try{
    var D=W.document,ua=String(W.navigator&&W.navigator.userAgent||'');
    /* MAT-34: Apple first. The Apple app also defines window.MatixAndroid (its bridge, WebShell.swift). */
    var apple=(W.webkit&&W.webkit.messageHandlers&&W.webkit.messageHandlers.matix)||D.documentElement.classList.contains('mx-apple');
    if(apple){
      if(/iPad/.test(ua)||(/Macintosh/.test(ua)&&(W.navigator.maxTouchPoints||0)>1))return 'iPad app';
      if(/iPhone|iPod/.test(ua))return 'iPhone app';
      return 'Mac app';
    }
    if(W.MatixAndroid)return 'Android app';
    if(D.body&&D.body.classList.contains('desktop'))return 'Desktop app';
  }catch(e){}
  return 'Browser';
}

W.MX_VERSION={name:NAME,build:BUILD,release:'matix@'+NAME+'+'+BUILD,where:where};
})(window);
