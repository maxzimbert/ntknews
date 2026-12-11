---
id: T-0140
title: At public launch, new readers are walked onto the home screen and asked for the alert once they have finished a digest, with a fixed fallback for every way that fails
status: PROPOSED
tags: [digest, feature]
anchor: digest/index.html
---

## What

**Parked on 2026-12-07 for a public launch, to be enacted in about two months.** The editor asked whether the design below was over-engineered for the next 20 to 60 readers. It was: they are friends who arrive from the editor's own text, which already tells them NTK can alert them. For that group, asking at the first open where alerts can work is expected, not premature. And the editor texting anyone missing from the status list beats any automated fallback. So the friends phase is the small version, **T-0132**: ask at that first open, ask once more at the end of a later digest after a "Not now", a centred ask card, alert taps tagged `src=alert`, and the core funnel events. This ticket is the full design, kept for when readers arrive who don't know the editor.

**When to enact it:** readers start arriving from links the editor didn't send (social, press, a share), or the group outgrows what one person can follow up by text. Re-read the sources first: browser rules change.

**Already built by T-0132, so not needed from this ticket:**
- the centred card;
- the two-ask cap;
- the second ask at the end mark;
- `src=alert` on alert taps;
- the events `alert_ask_shown`, `alert_ask_yes`, `alert_ask_no`, `alert_permission` and `alert_open`.

**What enacting this changes:**
- the first ask moves from first open to the first finished digest;
- the fallback rows A to D and F are added;
- the second ask gets the drawn-alert preview;
- the onboarding cards and their events are built.

Opened 2026-12-03 as the design half of the morning alert (T-0130). The flow and fallback were decided with the editor on 2026-12-07. The editor's bet, in his words: the notification is "essential (make or break)" to retention and returning visits. He asked for the fallback to come from best practice for opt-ins and click-throughs, not from him. Not yet decided: the copy (see the end of this section) and the five onboarding cards themselves (`docs/ftue-cards-outline.md`).

Audience (editor, 2026-12-03): about 75% iPhone, 25% Android. On iPhone, a web app can only ask for notifications once it has been added to the home screen and opened from there, and only straight after a tap. Android Chrome can ask in the browser.

**A visit** is an open of NTK on a calendar day the reader has not opened it before. A second open the same day is not a visit. Note that an iPhone home-screen app keeps its storage apart from Safari's, so nothing counted in Safari carries into the installed app: each starts at zero.

### The flow

1. **Visit 0: the editor's text** (or any shared link). It carries the Add to Home Screen steps, so some readers install before reading.
2. **Visit 1, in the browser: onboarding, then the digest.** The five cards, then reading. On iPhone in Safari, one more card at the end: keep NTK on your Home Screen, with the steps and a way past ("Just read for now"). No alert ask on this visit. On iPhone it is impossible. On Android it would come before the reader has seen what NTK is.
3. **First digest finished where alerts can work: the ask.** That is the home-screen app on iPhone, or the browser or app on Android. The trigger is the reader reaching the end mark (the "— 30 —") for the first time there. The ask is a card centred on the screen (the editor's call). iPhone's own Allow box also appears centred, so the two read as one step. The system box opens only from the card's yes button. On iPhone the card is the first thing the installed app asks, but not on launch: at the end.

### The fallback ladder

Every path a reader can take, and the one thing NTK does on it. At most two soft asks per reader, ever. The system box is shown only after a yes.

| Reader's state | What NTK does |
|---|---|
| **A. Opened inside another app's browser** (Instagram, Facebook, Gmail, LinkedIn; known from the user agent) | Before anything else, one screen: open this in Safari (or Chrome), with a copy-link button. Those browsers cannot install or ask. |
| **B. iPhone, still in Safari after visit 1** | Install nudge at the end mark, inline (not a modal), on up to **two** later visits, **at least 3 days apart**. Then only the Profile card. |
| **C. Can ask, never reached the end mark** | On the next visit, a quiet inline card at the top of the digest (not a modal, and not over the first story). This is the only ask that does not wait for the end. |
| **D. Said "Not now"** (dismissing the card counts) | One second ask, **no sooner than 7 days and after at least 2 more visits**, at the end mark. This time the card shows what the alert looks like: a drawn notification carrying yesterday's actual lead headline. After a second "Not now", no more asks. Profile card only. |
| **E. Tapped Don't Allow in the system box** | Never ask again. On iPhone the box cannot reappear. The Profile card explains how to turn it on in Settings. |
| **F. Turned the alert off in Profile** | Never ask again. |
| **G. Allowed, but the subscription lapsed** | Silent re-subscribe on the next open (built in T-0130). If that fails, the Profile card says the alert isn't reaching this phone and offers to turn it on again, with one inline note at the next end mark. |
| **H. New phone, or deleted the icon** | The phone lands on the server's gone list with its first name (built in T-0130). The fallback is the editor texting that person. At 20 to 60 readers, a personal text is the strongest fallback there is. |

An alert tap is never interrupted: no onboarding, no ask, no install nudge on a visit that began from an alert.

### Rules for the alert itself (click-through)

Already true in T-0130, and to stay true:
- one per edition, sent after the deploy;
- the lead headline as the body (specific beats generic);
- the same tag, so an unread alert is replaced, not stacked;
- no badge;
- expires after 6 hours;
- never a "you missed" or second alert.

To add when this is built:
- **Deep link.** The tap opens `/digest?src=alert` straight to the top of the digest. Today the alert opens `/digest`, so a tap cannot be told apart from any other visit.

To decide, with cost: **quiet hours.** An edition published at 11pm sends an alert at 11pm. The option is to store the phone's time zone at subscribe and hold any alert between 21:00 and 07:00 local until 07:00. The cost is a held-alerts pass, which needs a scheduled function, the stack's first. Not decided.

### Measurement

The bet cannot be judged without these. Each is one `track()` call to the GA4 setup that is already on the page, carrying `platform` (ios, android, other) and `standalone` (true/false), and no content:

`onboard_shown` · `onboard_done` · `onboard_skipped` · `install_card_shown` · `installed` (first open from the home screen) · `alert_ask_shown` (`n`: 1 or 2, `trigger`: end_mark, next_visit) · `alert_ask_yes` · `alert_ask_no` · `alert_permission` (granted, denied) · `alert_open` (a load with `src=alert`) · `alert_off`

Plus the server's count of phones receiving and gone (`push.js?mode=status`).

**The readout:** conversion at each step, from text sent to alert on to alert tapped. Then **visits per week** for readers with the alert on against readers without it, counted the way a visit is defined above. The success measure is *days returned*, at most one a day. **Sessions per day stays an anti-metric** (`docs/decisions.md`): if alerts raise sessions per day, something is wrong. There are no targets yet. The first group of 20 sets the baseline.

### Copy (not decided)

The editor's draft for the ask, not yet adopted: "Permit NTK to alert you once a day when the Digest is ready." Notes from 2026-12-07:
- **"Allow" over "Permit".** "Allow" is the word on Apple's own button, one screen later.
- **Keep "when the Digest is ready".** The alert fires on publish, not at a set hour, so "at [time]" from the onboarding outline is out.
- **Keep the "nothing else" promise** in some form.

Current strings, for reference:
- Ask sheet: "Want to know when it's out?" / "One notification a day, when the digest is published. Nothing else, ever."
- Profile card: "One notification a day, when the digest is out. Nothing else, ever."


Renumbered from T-0131 on 2026-12-10: the paywall ticket had taken the same number, and the code cites that one.

## Why

The editor's bet is that the alert is what brings a news-avoidant reader back. Without it, NTK is a site they have to remember. The onramp is where the alert loses people, and two of its doors only open once:
- **On iPhone, a refused system box is permanent** (WebKit; Pushpad).
- **In Chrome, a site with low acceptance is demoted to a quiet bell icon.** Sites in the bottom 5% by grant rate are moved there automatically. Notifications were the least-granted permission in Chrome's 2020 data: 12% on desktop, 23% on Android (Chromium blog, January 2020).

So the design spends its asks carefully:
- **The soft card goes first**, because declining it costs nothing and can be asked again (web.dev; Pushwoosh).
- **The ask comes after value, never on arrival.** web.dev calls asking on arrival the worst thing a site can do.
- **The end of a digest is the value moment,** and it turns NTK's promise (the digest ends) into the reason for the alert: that was today's, want to know when tomorrow's is ready.
- **The cap is two soft asks.** Every source treats repeated asking as the thing that gets a site demoted or tuned out. The exact intervals (3 days, 7 days, 2 visits) are judgement, not measured thresholds. Revisit them once the funnel data exists.
- **Showing what the alert looks like on the second ask** is common practice in app onboarding. Whether it lifts opt-in here is unverified; the `n` on `alert_ask_shown` will tell.

**Ruled out:**
- **Asking straight after the onboarding cards' "Start reading"** (the outline's suggestion). The reader hasn't read anything yet.
- **Asking on first launch from the home screen,** which T-0130 does today with a 1.2-second timer. That is the "on arrival" pattern. This ticket replaces it.
- **Promising a fixed delivery time.** The system cannot keep it.
- **Measuring with sessions per day.**

Sources: web.dev, "Permission UX" (https://web.dev/articles/push-notifications-permissions-ux) and "Web permissions best practices" (https://web.dev/articles/permissions-best-practices); Pushwoosh's help article on asking for web push; WebKit, "Web Push for Web Apps on iOS and iPadOS" (https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/); Apple, "Sending web push notifications in web apps and browsers"; Pushpad, "iOS special requirements for web push notifications"; Chromium blog, "Introducing quieter permission UI for notifications" (January 2020). Read on 2026-12-07. Most are vendor guidance, not controlled studies.

Constraints the design inherits:
- **One alert a day, no badge, the digest ends** (`CLAUDE.md`). Nothing in onboarding or the ladder may use streaks, urgency or missed-day guilt. `docs/decisions.md` assumes the reader didn't read yesterday.
- **No uppercase tracked labels, the ten-size type scale, the dark ground** (`docs/design-system.md`).
- **The voice ladder and the em-dash ban** (`docs/voice.md`).
- **Name Apple's controls** (Share, Add to Home Screen, Allow), and don't draw pixel copies of Safari's toolbar, which date within a year.

## Check

```sh
# Outcome once built: the ask waits for a tap and the end of a digest, the
# funnel can be measured, and an alert tap can be told apart from any visit.
python3 - <<'PY' || exit 1
import re
app = open('digest/index.html').read()
sw = open('sw.js').read()
assert not re.search(r'setTimeout\(\s*openAsk', app), 'the alert ask still fires on a timer at launch'
for ev in ['onboard_shown', 'installed', 'alert_ask_shown', 'alert_ask_yes', 'alert_ask_no', 'alert_permission', 'alert_open']:
    assert "'" + ev + "'" in app, 'funnel event missing: ' + ev
assert 'src=alert' in sw or 'src=alert' in open('netlify/push-lib.js').read(), 'an alert tap is indistinguishable from any visit'
PY
```

The ladder's timing (end mark, 3 and 7 days, two asks) is also a manual walk-through: the editor takes a fresh iPhone and a fresh Android phone from the invite link to a received alert, and declines once to see the second ask.
