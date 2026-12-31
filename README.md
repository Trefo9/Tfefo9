# Truthscan

Truthscan is an on-device video review built from the local analysis mode in [LieDetectorAstra6.3](https://github.com/jimclydegm/LieDetectorAstra6.3). It marks observable face movement, estimated voice pitch, quiet intervals, and repeated phrases in automatic English captions.

The report always says **Inconclusive**. These measurements do not establish whether someone is lying, and they should not be used as evidence of honesty, intent, or credibility.

## Video review

On-device review does not need an API token or paid model call. The selected video is processed in the visitor's browser and is not sent to the Truthscan server. Face and speech models are downloaded from the site when needed. English captions use Vosk; caption quality can vary, so check the words against the video.

Cloud review is available only when the server has an OpenAI API key, Supabase Auth credentials, and an email allowlist configured. The user must sign in with Google. The server verifies the Supabase session, accepts up to 100 MiB, and limits each allowlisted account to five reviews per hour per server process. It sends the clip to OpenAI's Responses API with the `video_read` tool, requests an inconclusive, time-coded report, and asks OpenAI to delete the uploaded file after the request. The server does not write uploaded clips to disk. The app does not currently save cloud reports or videos to Supabase.

Google sign-in is available when Supabase Auth is configured. The current website does not include persistent video storage or checkout. Reports can be downloaded by the visitor as JSON. Do not upload a recording unless you have permission to process it.

## Suggested pricing and cloud cost estimate

The upload screen shows proposed pay-per-video tiers: $2.99 for clips up to one minute, $5.99 up to three minutes, and $8.99 up to five minutes. These prices are planning values; checkout is not active.

The screen estimates cloud model usage at about 7,200 input tokens and 300 output tokens per minute, plus a small prompt and a 20% buffer. This is only a planning estimate: video frame count and resolution can change actual usage. Current on-device analysis uses zero paid API tokens. Checkout is not active.

## Run locally

Use Node.js 22.18 or newer and Chrome with WebGL enabled.

```sh
npm install
npm run dev
```

Open http://localhost:5173. The first install downloads about 43 MB of face and speech models, with SHA-256 checks. Use a single-speaker clip around 20–30 seconds for an initial run. MP4 with H.264 video and AAC audio or WebM is recommended. Clips are limited to five minutes and 100 MiB.

## Deploy

The Render blueprint builds the app and serves the on-device mode. Cloud review remains hidden until its server settings are complete. Add `OPENAI_API_KEY`, `OPENAI_VIDEO_MODEL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `ANALYSIS_ALLOWLIST_EMAILS` as server environment variables in Render. Keep the OpenAI key out of all `VITE_` variables. The current free service can sleep after inactivity.

The upstream repository describes the Astra cloud mode. Confirm that your API project has access to the configured model and `video_read` tool before enabling it. The allowlist and per-process limit are safeguards, not durable billing controls; connect a database-backed quota and payment flow before opening cloud review to all users.

## Source and licenses

This project adapts the interface and local analysis flow from [jimclydegm/LieDetectorAstra6.3](https://github.com/jimclydegm/LieDetectorAstra6.3), which is licensed under Apache License 2.0. The original license is included in [LICENSE](LICENSE). MediaPipe, Vosk, fonts, and other dependencies keep their respective licenses.
# Google sign-in setup

Google login is implemented with Supabase Auth. To enable it in the deployed site:

1. Create a Supabase project and enable Google under Authentication → Sign In / Providers.
2. In Google OAuth settings, add the Supabase callback URL shown by Supabase as an authorized redirect URI.
3. In Supabase Authentication → URL Configuration, set the site URL to `https://clipreview-w0vv.onrender.com` and add it to the redirect allow list.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the Render service environment, then redeploy. The anon key is intended for browser use; never add a service-role key to these variables.

For local development, copy `.env.example` to `.env.local` and fill in the same public project values.
