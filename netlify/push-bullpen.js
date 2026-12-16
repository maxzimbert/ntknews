// The morning alert's bullpen: the calm, generic copy an alert carries on a
// day the editor has not asked for a news alert. Required by push-lib.js;
// lives outside netlify/functions/ so Netlify does not deploy it on its own.
//
// Headlines are the left-handers, descriptions the right-handers. Each alert
// brings in one of each, drawn on their own, so every lefty has to read well
// next to every righty. The rules the copy is held to, and the roster with
// its history, are in docs/push-bullpen.md. Edit the roster there and here
// together.
//
// Rotation, per side: an arm pitches, then sits until every arm on its side
// has pitched (a shuffled bag, refilled when empty). The arm that closed one
// cycle never opens the next, so no arm pitches two days running. Every
// appearance is written to the log in Blobs (state/bullpen), which the
// status page shows.

const LEFTIES = [   // headlines: what the lock screen shows in bold
  { id: 'L01', text: 'Today’s digest is ready' },
  { id: 'L02', text: 'Your NTK digest is here' },
  { id: 'L03', text: 'Today’s edition is out' },
  { id: 'L04', text: 'The digest is up for today' },
  { id: 'L05', text: 'NTK for today' },
  { id: 'L06', text: 'Today’s need-to-know' },
  { id: 'L07', text: 'A new edition is ready' },
  { id: 'L08', text: 'Today’s stories are in' },
  { id: 'L09', text: 'The day’s digest is out' },
];

const RIGHTIES = [  // descriptions: the line under it
  { id: 'R01', text: 'A few stories, plainly told. Read it when it suits you.' },
  { id: 'R02', text: 'Check in when you have a few minutes. It has an end.' },
  { id: 'R03', text: 'One short read, start to finish.' },
  { id: 'R04', text: 'Here when you’re ready. It won’t take long.' },
  { id: 'R05', text: 'What’s happening, and how it came to be.' },
  { id: 'R06', text: 'A short read. When you reach the end, you’re caught up.' },
  { id: 'R07', text: 'Take a look when you have a moment.' },
  { id: 'R08', text: 'One edition a day. This is today’s.' },
  { id: 'R09', text: 'No rush. It’s here when you are.' },
];

const LOG_MAX = 400;   // a little over a year of appearances

function shuffle(ids, rand) {
  const a = ids.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// One side's next arm. `side` is { bag, last }; returns the arm and the new side.
// Arms cut from the roster since the bag was filled are dropped from it.
function nextArm(roster, side, rand) {
  const ids = roster.map((a) => a.id);
  let bag = ((side && side.bag) || []).filter((id) => ids.includes(id));
  const last = side && side.last;
  if (!bag.length) {
    bag = shuffle(ids, rand);
    // The closer of the last cycle does not open this one.
    if (bag.length > 1 && bag[0] === last) bag.push(bag.shift());
  }
  const id = bag.shift();
  return { arm: roster.find((a) => a.id === id), side: { bag, last: id } };
}

// Picks today's pair and records it. `state` is what state/bullpen held (or
// null); returns the pair and the state to write back. `rand` is for tests.
function pick(state, entry, rand) {
  rand = rand || Math.random;
  const st = state || {};
  const L = nextArm(LEFTIES, st.left, rand);
  const R = nextArm(RIGHTIES, st.right, rand);
  const log = (st.log || []).concat([Object.assign({}, entry, { left: L.arm.id, right: R.arm.id })]).slice(-LOG_MAX);
  return { left: L.arm, right: R.arm, state: { left: L.side, right: R.side, log } };
}

// A news-alert day: nobody comes out of the pen, but the day is logged so the
// box score has every edition in it.
function logNews(state, entry) {
  const st = state || {};
  const log = (st.log || []).concat([Object.assign({}, entry, { left: null, right: null })]).slice(-LOG_MAX);
  return Object.assign({}, st, { log });
}

module.exports = { LEFTIES, RIGHTIES, pick, logNews, nextArm };
