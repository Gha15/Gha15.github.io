/* MATIX STATS boot (module): loaded by matix-stats.js only when the first event is sent
   and stats are allowed. posthog-js is bundled in vendor/ (slim, no-external build). */
import posthog from './vendor/posthog.slim.js';
if (window.__mxStatsReady) window.__mxStatsReady(posthog);
