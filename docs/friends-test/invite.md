# NTK friends test: the invite

**How it goes out:** one 1:1 iMessage thread per friend, sent once. After that, NTK's
morning alert does the daily reminder, so you never have to text the edition again.
That was the point of the push work (T-0130, T-0132): you ruled out email, group chats and
a native app, and mass-texting every morning doesn't scale to 20 to 60 people.

Send it as three short texts, not one long one. People read short texts. Swap in the
friend's name, and change any line that doesn't sound like you.

---

**Text 1: what it is**

> Hey [name]! I've been building something and I'd love for you to try it for two weeks.
> It's called NTK. It's a daily news digest for people who have tuned the news out: a
> handful of stories, each split into what's true, what's likely, what's possible, and
> what's a lie. About five minutes, and then it's done. No feed, no endless scroll.

**Text 2: setup (iPhone)**

> Setup takes a minute, and it matters. NTK sends one alert a day when the new edition is
> out, so I don't have to text you every morning.
>
> 1. Open ntknews.org/digest in Safari
> 2. Tap Share, then Add to Home Screen
> 3. Open NTK from your home screen and tap Allow when it asks about the alert
> 4. Then tap Profile and type your first name in the Morning alert box, so I can see it worked

**Text 2: setup (Android)**

> Setup takes a minute: open ntknews.org/digest in Chrome and tap Allow when it asks about
> the alert. That's one notification a day, when the new edition is out. Then tap Profile
> and type your first name in the Morning alert box, so I can see it worked.

**Text 3: what you want from them**

> What would help me most: read it when the alert comes, whenever suits you. Skipping
> days is useful to know too. If something bugs you or works, tap the 📣 button in the app
> and tell me. In a week I'll send a 3-minute survey. Honest beats nice. It's free while
> we test; later I'll ask if it's worth paying for, and you'll get a friends code.

---

## After sending

- **The first edition after you send has to be fresh.** Send on a day you have already
  published.
- **Check who actually got set up** two days later: `push.js?mode=status&key=…` lists
  who receives alerts, by the first name they typed. Text anyone missing:
  "Did the alert setup work? Happy to walk you through it."
- **Watch the `gone` list.** A new phone or a deleted icon drops a reader with no fallback
  (T-0130). The status list names them, so you know whom to text.
- **Android delivery is still unverified** (T-0130). If you have Android friends, ask one
  of them directly on day 2 whether the alert came.
- **Day 7:** send the survey link (`docs/friends-test/survey.md`) in the same thread.
