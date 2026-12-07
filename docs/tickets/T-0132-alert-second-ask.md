---
id: T-0132
title: A reader who says "Not now" to the alert is asked once more, at the end of a later digest, and alert taps can be counted
status: BUILT
tags: [digest, feature]
anchor: digest/index.html
---

## What

The friends-phase version of the alert onboarding, built on 2026-12-07 after the editor judged the full design (T-0131, now parked for a public launch) over-built for the next 20 to 60 readers. The editor's priority: "I need people to get the alerts."

What changed on top of T-0130:

- **The first ask** still comes 1.2 seconds after the first open where alerts can work. That is the home-screen app on iPhone, and now also the **browser on Android**: before this change, Android readers who didn't install only had the Profile button.
- **A second ask, and the last.** A reader who tapped "Not now" (or dismissed the card) is asked once more when the end mark ("— 30 —") of a digest comes into view, on a later calendar day than the "Not now". It is checked on scroll, never on load. After two asks, only the Profile card. No ask once the reader has allowed, been refused, or turned the alert on or off.
- **The ask card sits in the middle of the screen** (the editor's call), where iPhone's own Allow box also appears. The copy is unchanged; the editor's draft line is recorded in T-0131.
- **Alert taps are tagged.** The edition alert opens `/digest?src=alert`, test alerts `src=alert-test`. The app records `alert_open` and drops the tag, so a reload is not counted twice. A visit from an alert never shows an ask.
- **Funnel events** go to the GA4 already on the page, each with `platform` and `standalone`: `alert_ask_shown` (`n`: 1 or 2), `alert_ask_yes`, `alert_ask_no`, `alert_permission` (granted, denied, default), `alert_open`.

Tested 2026-12-07 in a desktop browser, faking an installed iPhone with no decision made on notifications. Each scenario ran on a fresh page:
- the first visit asks, centred;
- "Not now" today, then reaching the end mark: no ask;
- "Not now" yesterday: no ask on load, then an ask at the end mark;
- two asks used: none;
- alert already on: none;
- a visit from `?src=alert`: records `alert_open`, drops the tag, no ask.

**Unverified:** that the end-mark trigger fires on a real phone's scroll, and that GA4 receives the events.

## Why

If the alert is what brings readers back, the ask has to reach everyone who would say yes, without spending the one refusal iPhone allows. For friends who arrive from the editor's text, the reason for the alert is already given, so asking at the first open is expected. A single second ask catches the reader who was busy the first time. Placing it at the end of a digest, on a later day, means they have just read one and the question answers itself. Two asks is the cap every source on permission prompts converges on (sources in T-0131).

The human fallback matters more than any code at this size. The status page (`push.js?mode=status`) shows who receives the alert. The editor texts anyone who isn't on it after a couple of days.

Before this, an alert tap looked like any other visit, so the bet could not be judged. Success is visits per week, at most one a day, alert on against off. Sessions per day stays an anti-metric (`docs/decisions.md`).

## Check

```sh
python3 - <<'PY' || exit 1
import re
app = open('digest/index.html').read()
for ev in ['alert_ask_shown', 'alert_ask_yes', 'alert_ask_no', 'alert_permission', 'alert_open']:
    assert "'" + ev + "'" in app, 'funnel event missing: ' + ev
assert re.search(r"MAX_ASKS\s*=\s*2\b", app), 'the ask cap is no longer two'
assert '.mot-footer' in app.split('var ntkAlert', 1)[1], 'the second ask no longer waits for the end mark'
assert "url: '/digest?src=alert'" in open('netlify/push-lib.js').read(), 'edition alert taps are no longer tagged'
assert '#alertAsk { top: 0; bottom: 0;' in app, 'the ask card is no longer centred'
PY
```
