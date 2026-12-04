---
id: T-0131
title: New readers are walked onto the home screen and into the morning alert by designed NTK onboarding screens
status: DECIDED
tags: [digest, feature]
anchor: digest/index.html
---

## What

Asked for by the editor on 2026-12-03, as a separate ticket from the alert itself (T-0130). On iPhone, a web app can only send notifications after it is added to the home screen, and Apple offers no install prompt. So every iPhone reader has to get through four steps:

1. Open ntknews.org/digest in **Safari**. Links opened inside other apps (Instagram, Messages previews, Gmail) use in-app browsers that cannot add to the home screen.
2. Tap **Share**, then **Add to Home Screen**.
3. Open NTK **from the new icon**.
4. Tap to turn the alert on, and **Allow** in the system prompt. The prompt only appears after a tap.

Android is shorter. Chrome offers an install prompt (`beforeinstallprompt`, already captured in T-0130) and allows push in the browser without installing.

What T-0130 ships for this today is functional, not designed: a plain numbered list in the Profile alert card, and one bottom sheet the first time NTK opens from the home screen. This ticket designs those as NTK onboarding screens and replaces both.

Audience split (editor, 2026-12-03): about 75% of test readers are on iPhone and 25% on Android, so the iPhone path is the main path.

## Why

The onramp is where the alert will lose people. This is the only real cost the web-app route carries over a native app, and screens are the cheapest place to win it back. How many people stall at step 2 is unknown. The first test group will measure it: `push.js?mode=status` reports how many people turned alerts on, against how many the editor texted.

Constraints the design inherits:

- **One alert a day, no badge, and the digest ends** (the closure promise, `CLAUDE.md`). Onboarding must not promise more than that, or use streaks or urgency.
- **No uppercase tracked labels; the ten-size type scale; the dark ground** (`docs/design-system.md`).
- **The voice ladder and the em-dash ban** (`docs/voice.md`).
- **The steps name Apple's own controls** (Share, Add to Home Screen, Allow). Their look changes between iOS versions, so the screens should not draw a pixel copy of Safari's toolbar that dates within a year.
- **The ask for permission must come after a tap that explains it.** A refused system prompt cannot be re-asked from the page; the reader has to go into Settings.

Open questions for the design:

- Should the screens detect an in-app browser and say "open this in Safari" first?
- Where does onboarding live: a first-visit takeover on /digest, a route of its own (for example /start, to put in the invite text), or both?
- What does a reader who declines see later?

## Check

manual: the editor walks a fresh iPhone and a fresh Android phone from the
invite link to a received test alert using only the onboarding screens, and
the plain numbered list in the Profile alert card is gone.
