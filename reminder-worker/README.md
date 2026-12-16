# Sipp reminder scheduler

Use Node 22 with npm. Run `npm ci` in this directory. This is a standalone Worker, separate from the Expo build. Each opted-in browser has an isolated alarm identified by a digest of its push subscription.

For local verification, keep development VAPID keys in the ignored `.dev.vars` file and run `npx wrangler@4.173.1 dev --local --port 8792 --var APP_ORIGIN:http://127.0.0.1:8132`. Build Sipp at the repository root with `EXPO_PUBLIC_REMINDER_URL=http://127.0.0.1:8792 npm run build:pwa` and serve dist at http://127.0.0.1:8132/sipp/. Run `LOCAL_SIPP_TEST=1 node --test schedule.test.mjs` here to check subscription creation, update and cancellation with synthetic keys. This does not test Apple delivery.

For production, use a separate P-256 VAPID pair with the uncompressed public point and private scalar encoded as base64url. Set VAPID_PRIVATE_KEY and VAPID_PUBLIC_KEY as Worker secrets, keep the private key out of Expo and use only the deployed HTTPS Worker URL for EXPO_PUBLIC_REMINDER_URL in the Pages build. The origin must match the web host. Test on a real iOS Home Screen installation. The test button uses the local notification API. Verify scheduled delivery separately with the app closed.

A schedule expires after 30 days without refresh. No drink logs go to the Worker. Turning off Web Push removes the alarm and unsubscribes the browser. If offline, changes to the schedule can only reach the service after reconnecting. Imported calendar events remain independent.
