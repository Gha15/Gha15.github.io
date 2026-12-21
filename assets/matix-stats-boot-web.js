/* MATIX STATS boot for the WEBSITE (module): loaded by matix-stats.js only when the first event is
   sent and stats are allowed. posthog-js slim plus the session replay extension, bundled in vendor/
   (no CDN). The recorder (vendor/posthog-recorder.js) is loaded just before this. MAT-56. */
import posthog, { SessionReplayExtensions } from './vendor/posthog.replay.js';
if (window.__mxStatsReady) window.__mxStatsReady(posthog, SessionReplayExtensions);
