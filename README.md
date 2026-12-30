# Truthscan preview

Responsive video-selection page for a planned Astra 6.3 observable-cue review.

## Run locally

1. Install Node.js 22.18 or newer.
2. Copy `.env.example` to `.env`.
3. Run `npm start` and open `http://localhost:5173`.

## Current status

- The site accepts MP4 and WebM files up to five minutes and 100 MiB for a local preview.
- The selected video is not uploaded or analyzed.
- Astra 6.3 analysis is not connected yet. The page describes the planned review: visible movement, voice, pauses, repeated phrases and other observable speech cues.
- Checkout is disabled in the interface and blocked by the server until an analysis engine is connected (`ANALYSIS_ENABLED=true` must not be set before that work is complete).
- Truthscan does not determine whether someone is lying or assess honesty, intent, or credibility.

The Render blueprint targets the Frankfurt free tier. Free instances can sleep when idle.
