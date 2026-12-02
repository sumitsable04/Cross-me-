'use strict';

/* ==========================================================================
   CROSS ME — Bridge Crossing Challenge
   --------------------------------------------------------------------------
   This file is split into clear sections:

     1. Rules & people data
     2. Queue class  — FIFO  (ENQUEUE / DEQUEUE)
     3. Stack class  — LIFO  (PUSH / POP)
     4. Game engine  — pure game logic, it never touches the DOM
     5. Character art — tiny SVG cartoon avatars
     6. UI layer     — rendering, animations, button wiring

   Rule of thumb: the engine decides WHAT happens, the UI decides HOW it looks.
   ========================================================================== */


/* ------------------------------------------------------------------ *
 * 1. RULES & PEOPLE                                                   *
 * ------------------------------------------------------------------ */

const MAX_HEALTH = 100;        // bridge health starts at 100%
const NORMAL_COST = 5;         // a normal person costs 5% health
const HEAVY_COST = 50;         // the heavy person weighs double (50%)
const CROSS_POINTS = 10;       // points for every successful crossing
const STACK_BONUS = 20;        // bonus for a correct PUSH
const ENQUEUE_BONUS = 20;      // bonus for the correct ENQUEUE back to the rear
const TOTAL_PEOPLE = 7;

/* P3 is the heavy one: weight 2 instead of 1. */
const PEOPLE = [
  { id: 'P1', name: 'P1', kind: 'Normal', weight: 1 },
  { id: 'P2', name: 'P2', kind: 'Normal', weight: 1 },
  { id: 'P3', name: 'P3', kind: 'Heavy',  weight: 2 },
  { id: 'P4', name: 'P4', kind: 'Normal', weight: 1 },
  { id: 'P5', name: 'P5', kind: 'Normal', weight: 1 },
  { id: 'P6', name: 'P6', kind: 'Normal', weight: 1 },
  { id: 'P7', name: 'P7', kind: 'Normal', weight: 1 }
];

const TOTAL_NORMALS = PEOPLE.filter(function (person) {
  return person.weight === 1;
}).length;

/* How much health one crossing of this person costs. */
function costOf(person) {
  return person.weight === 2 ? HEAVY_COST : NORMAL_COST;
}


/* ------------------------------------------------------------------ *
 * 2. QUEUE — First In, First Out                                      *
 * ------------------------------------------------------------------ */
class Queue {
  constructor() {
    // The FRONT of the queue is items[0], the REAR is the last item.
    this.items = [];
  }

  /**
   * ENQUEUE — put a value at the REAR (the end) of the queue.
   * push() adds to the end of the array, exactly where a new person
   * would join the back of a real line.
   */
  enqueue(value) {
    this.items.push(value);
    return value;
  }

  /**
   * DEQUEUE — take the value at the FRONT (index 0) of the queue.
   * shift() removes the oldest value, which is what "first in, first out"
   * means. It returns null when the queue is empty.
   */
  dequeue() {
    if (this.items.length === 0) return null;
    return this.items.shift();
  }

  /** Look at the front value without removing it. */
  peek() {
    return this.items.length ? this.items[0] : null;
  }

  get size() {
    return this.items.length;
  }

  isEmpty() {
    return this.items.length === 0;
  }

  /** A copy of the queue (front first) so the UI can draw it safely. */
  toArray() {
    return this.items.slice();
  }
}


/* ------------------------------------------------------------------ *
 * 3. STACK — Last In, First Out                                       *
 * ------------------------------------------------------------------ */
class Stack {
  constructor() {
    // The BOTTOM of the stack is items[0], the TOP is the last item.
    this.items = [];
  }

  /**
   * PUSH — put a value on TOP of the stack.
   * The end of the array is the top, so push() places the value
   * exactly where POP will look for it first.
   */
  push(value) {
    this.items.push(value);
    return value;
  }

  /**
   * POP — take the value on TOP of the stack (the last one pushed).
   * pop() removes from the end of the array: that is LIFO.
   * It returns null when the stack is empty.
   */
  pop() {
    if (this.items.length === 0) return null;
    return this.items.pop();
  }

  /** Look at the top value without removing it. */
  peek() {
    return this.items.length ? this.items[this.items.length - 1] : null;
  }

  get size() {
    return this.items.length;
  }

  isEmpty() {
    return this.items.length === 0;
  }

  /** A copy of the stack (bottom first, top last). */
  toArray() {
    return this.items.slice();
  }
}


/* ------------------------------------------------------------------ *
 * 4. GAME ENGINE — all the rules live here, no DOM at all             *
 * ------------------------------------------------------------------ */
class CrossMeGame {
  constructor() {
    this.reset();
  }

  reset() {
    this.queue = new Queue();
    PEOPLE.forEach((person) => this.queue.enqueue(person));

    this.stack = new Stack();
    this.crossed = [];            // people already on the right bank, in order
    this.health = MAX_HEALTH;
    this.score = 0;               // points from crossings
    this.bonus = 0;               // points from correct stack handling
    this.crossings = 0;
    this.heldPerson = null;       // POPped, waiting for "Move to Rear"
    this.pendingCrossing = null;  // person currently walking across
    this.status = 'playing';      // 'playing' | 'won' | 'lost'
    this.message = 'P1 is at the front of the queue. Press "Cross Bridge" to send them over.';
  }

  /* ---------- small questions about the current state ---------- */

  normalCrossed() {
    return this.crossed.filter((person) => person.weight === 1).length;
  }

  get allNormalsAcross() {
    return this.normalCrossed() === TOTAL_NORMALS;
  }

  /* ---------- what is allowed right now (drives the buttons) ---------- */

  canCross() {
    if (this.status !== 'playing' || this.pendingCrossing) return false;
    const front = this.queue.peek();
    if (!front) return false;
    // The heavy person may only cross once everybody else is across.
    if (front.weight === 2 && !this.allNormalsAcross) return false;
    return true;
  }

  canPush() {
    if (this.status !== 'playing' || this.pendingCrossing) return false;
    const front = this.queue.peek();
    return !!front && front.weight === 2 && this.stack.isEmpty() && !this.heldPerson;
  }

  canPop() {
    if (this.status !== 'playing' || this.pendingCrossing) return false;
    return this.stack.size > 0 && !this.heldPerson;
  }

  canMoveToRear() {
    if (this.status !== 'playing' || this.pendingCrossing) return false;
    return this.heldPerson !== null;
  }

  /* ---------- helper for refused operations ---------- */

  fail(message) {
    this.message = message;
    return { ok: false, message: message };
  }

  /* ---------- 1. CROSS BRIDGE (DEQUEUE + walk) ---------- */

  crossBridge() {
    if (this.status !== 'playing') {
      return this.fail('The round is over — press Play Again.');
    }
    if (this.pendingCrossing) {
      return this.fail('Wait for the current crossing to finish.');
    }

    const front = this.queue.peek();
    if (!front) {
      return this.fail('The queue is empty — there is nobody left to cross.');
    }

    if (front.weight === 2 && !this.allNormalsAcross) {
      return this.fail(
        'P3 is heavy and must wait. Push P3 onto the stack, send the others across, then move P3 to the rear.'
      );
    }

    const cost = costOf(front);

    // Check the bridge health BEFORE the crossing is allowed.
    if (this.health < cost) {
      this.status = 'lost';
      return {
        ok: false,
        gameOver: true,
        message:
          'The bridge only has ' + this.health + '% health left, but ' + front.name +
          ' needs ' + cost + '%. The bridge collapses!'
      };
    }

    const person = this.queue.dequeue();   // <-- the real DEQUEUE
    this.pendingCrossing = { person: person, cost: cost };
    this.message = 'DEQUEUE → ' + person.name + ' left the front of the queue and stepped onto the bridge…';
    return { ok: true, person: person, cost: cost };
  }

  /** Called by the UI when the walking animation has finished. */
  completeCrossing() {
    if (!this.pendingCrossing) return { ok: false };

    const person = this.pendingCrossing.person;
    const cost = this.pendingCrossing.cost;
    this.pendingCrossing = null;

    this.health = Math.max(0, this.health - cost);
    this.score += CROSS_POINTS;
    this.crossings += 1;
    this.crossed.push(person);

    if (this.crossed.length === TOTAL_PEOPLE) {
      this.status = 'won';
      this.message = person.name + ' is safely across — all ' + TOTAL_PEOPLE + ' people made it!';
    } else {
      this.message =
        person.name + ' reached the right bank. −' + cost + '% bridge health, +' +
        CROSS_POINTS + ' points.';
    }

    return { ok: true, person: person, cost: cost, won: this.status === 'won' };
  }

  /* ---------- 2. PUSH TO STACK (DEQUEUE + PUSH) ---------- */

  pushToStack() {
    if (this.status !== 'playing') {
      return this.fail('The round is over — press Play Again.');
    }
    if (this.pendingCrossing) {
      return this.fail('Wait for the current crossing to finish.');
    }

    const front = this.queue.peek();
    if (!front) {
      return this.fail('The queue is empty — there is nobody to push.');
    }
    if (front.weight !== 2) {
      return this.fail('Only the heavy person may use the stack. ' + front.name + ' is normal — just cross the bridge.');
    }
    if (!this.stack.isEmpty()) {
      return this.fail('The stack already holds someone. Pop them out first.');
    }
    if (this.heldPerson) {
      return this.fail('Move ' + this.heldPerson.name + ' to the rear of the queue first.');
    }

    const person = this.queue.dequeue();   // <-- DEQUEUE from the front
    this.stack.push(person);               // <-- PUSH on top of the stack
    this.bonus += STACK_BONUS;

    this.message =
      'DEQUEUE + PUSH → ' + person.name + ' is on top of the stack. +' +
      STACK_BONUS + ' bonus for correct stack handling.';
    return { ok: true, person: person, bonus: STACK_BONUS };
  }

  /* ---------- 3. POP FROM STACK ---------- */

  popFromStack() {
    if (this.status !== 'playing') {
      return this.fail('The round is over — press Play Again.');
    }
    if (this.pendingCrossing) {
      return this.fail('Wait for the current crossing to finish.');
    }
    if (this.stack.isEmpty()) {
      return this.fail('The stack is empty — PUSH the heavy person first.');
    }
    if (this.heldPerson) {
      return this.fail('Move ' + this.heldPerson.name + ' to the rear of the queue first.');
    }

    const person = this.stack.pop();       // <-- POP from the top
    this.heldPerson = person;
    this.message = 'POP → ' + person.name + ' came off the top of the stack. Now send them to the rear.';
    return { ok: true, person: person };
  }

  /* ---------- 4. MOVE TO REAR (ENQUEUE) ---------- */

  moveToRear() {
    if (this.status !== 'playing') {
      return this.fail('The round is over — press Play Again.');
    }
    if (!this.heldPerson) {
      return this.fail('Nothing to move — POP a person from the stack first.');
    }

    const person = this.heldPerson;
    this.heldPerson = null;
    this.queue.enqueue(person);            // <-- ENQUEUE at the rear
    this.bonus += ENQUEUE_BONUS;

    this.message =
      'ENQUEUE → ' + person.name + ' joined the REAR of the queue. +' +
      ENQUEUE_BONUS + ' bonus.';
    return { ok: true, person: person, position: this.queue.size };
  }

  /* ---------- the coach: what should the player try next? ---------- */

  hint() {
    if (this.status === 'won') return 'All seven people are across. Well played!';
    if (this.status === 'lost') return 'The bridge gave way — try a safer order of operations.';
    if (this.heldPerson) return 'Next: Move ' + this.heldPerson.name + ' to the REAR of the queue (ENQUEUE).';
    if (this.pendingCrossing) return 'Crossing in progress…';

    const front = this.queue.peek();
    if (!front) return 'The queue is empty — everybody is already across.';

    if (front.weight === 2) {
      if (this.stack.size > 0) {
        return 'The heavy person is resting on the stack. Send the normal people across, then POP and move to the rear.';
      }
      if (!this.allNormalsAcross) {
        return 'Next: Push the heavy person onto the stack (PUSH) so the others can cross.';
      }
      return 'Next: ' + front.name + ' can cross now — everyone else is safely over.';
    }

    return 'Next: Cross the bridge with ' + front.name + ' (the front of the queue).';
  }
}


/* ------------------------------------------------------------------ *
 * 5. CHARACTER ART — one small cartoon avatar per person              *
 * ------------------------------------------------------------------ */

const AVATAR = {
  P1: { skin: '#f7c9a3', hair: '#3a2a20', shirt: '#2ec4b6', pants: '#2b3a55', style: 'short' },
  P2: { skin: '#eab08b', hair: '#2a2233', shirt: '#a78bfa', pants: '#3b3355', style: 'ponytail' },
  P3: { skin: '#f0b98d', hair: '#6b4326', shirt: '#ff8f4d', pants: '#4a3524', style: 'beard' },
  P4: { skin: '#ffd9b8', hair: '#e9c15a', shirt: '#ff7aa2', pants: '#5a3a52', style: 'bun' },
  P5: { skin: '#d99b6c', hair: '#2b1f16', shirt: '#5ee2b0', pants: '#204038', style: 'cap' },
  P6: { skin: '#f3c6a0', hair: '#1f2937', shirt: '#4aa8ff', pants: '#1f3550', style: 'glasses' },
  P7: { skin: '#c98a5e', hair: '#2f2a45', shirt: '#ffd166', pants: '#3a2f45', style: 'curls' }
};

function avatarSVG(person) {
  const a = AVATAR[person.id];
  const heavy = person.weight === 2;

  const bodyW = heavy ? 50 : 34;
  const bodyX = 50 - bodyW / 2;
  const bodyY = heavy ? 54 : 57;
  const bodyH = heavy ? 46 : 41;
  const legTop = bodyY + bodyH - 7;
  const legW = heavy ? 10 : 7;
  const leftLegX = heavy ? 36 : 42;
  const rightLegX = heavy ? 54 : 51;

  const backHair = {
    ponytail: '<path d="M66 30c10 4 12 17 7 27-2 5-8 5-9-1z" fill="' + a.hair + '"/>',
    bun: '<circle cx="50" cy="15" r="8.5" fill="' + a.hair + '"/>',
    curls:
      '<g fill="' + a.hair + '"><circle cx="34" cy="27" r="7.5"/><circle cx="44" cy="20" r="8.5"/>' +
      '<circle cx="56" cy="20" r="8.5"/><circle cx="66" cy="27" r="7.5"/></g>'
  }[a.style] || '';

  const extra = {
    cap:
      '<path d="M31 34a19 19 0 0 1 38 0z" fill="#ef4444"/>' +
      '<path d="M66 30h16a4.5 4.5 0 0 1 0 9H66z" fill="#c62f2f"/>',
    beard:
      '<path d="M40 47c1 7 5 11 10 11s9-4 10-11c-3 3-6 4-10 4s-7-1-10-4z" fill="' + a.hair + '"/>',
    glasses:
      '<g fill="none" stroke="#16202e" stroke-width="2.2">' +
      '<circle cx="43" cy="41" r="6.2"/><circle cx="57" cy="41" r="6.2"/><path d="M49.2 41h1.6"/></g>'
  }[a.style] || '';

  const smile = a.style === 'beard'
    ? ''
    : '<path d="M44 50q6 5 12 0" fill="none" stroke="#7a4b3a" stroke-width="2" stroke-linecap="round"/>';

  return (
    '<svg class="avatar" viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" role="img" ' +
    'aria-label="' + person.name + ', ' + person.kind + '">' +
      '<ellipse cx="50" cy="116" rx="24" ry="4" fill="rgba(0,0,0,.18)"/>' +
      backHair +
      '<rect x="' + leftLegX + '" y="' + legTop + '" width="' + legW + '" height="' + (112 - legTop) +
        '" rx="' + legW / 2 + '" fill="' + a.pants + '"/>' +
      '<rect x="' + rightLegX + '" y="' + legTop + '" width="' + legW + '" height="' + (112 - legTop) +
        '" rx="' + legW / 2 + '" fill="' + a.pants + '"/>' +
      '<ellipse cx="' + (leftLegX + legW / 2) + '" cy="114" rx="7.5" ry="4" fill="#1d2735"/>' +
      '<ellipse cx="' + (rightLegX + legW / 2) + '" cy="114" rx="7.5" ry="4" fill="#1d2735"/>' +
      '<rect x="' + (bodyX - 6) + '" y="' + (bodyY + 9) + '" width="8" height="' + (bodyH - 14) +
        '" rx="4" fill="' + a.shirt + '"/>' +
      '<rect x="' + (bodyX + bodyW - 2) + '" y="' + (bodyY + 9) + '" width="8" height="' + (bodyH - 14) +
        '" rx="4" fill="' + a.shirt + '"/>' +
      '<circle cx="' + (bodyX - 2) + '" cy="' + (bodyY + bodyH - 6) + '" r="4" fill="' + a.skin + '"/>' +
      '<circle cx="' + (bodyX + bodyW + 2) + '" cy="' + (bodyY + bodyH - 6) + '" r="4" fill="' + a.skin + '"/>' +
      '<rect x="' + bodyX + '" y="' + bodyY + '" width="' + bodyW + '" height="' + bodyH +
        '" rx="' + (heavy ? 18 : 14) + '" fill="' + a.shirt + '"/>' +
      '<path d="M44 ' + (bodyY + 2) + 'l6 7 6-7" fill="none" stroke="rgba(0,0,0,.18)" ' +
        'stroke-width="2" stroke-linecap="round"/>' +
      '<rect x="46" y="50" width="8" height="10" rx="4" fill="' + a.skin + '"/>' +
      '<circle cx="32" cy="42" r="4.5" fill="' + a.skin + '"/>' +
      '<circle cx="68" cy="42" r="4.5" fill="' + a.skin + '"/>' +
      '<circle cx="50" cy="40" r="18" fill="' + a.skin + '"/>' +
      '<path d="M32 42c-3-17 5-27 18-27s21 10 18 27c-2-9-8-12-18-12s-16 3-18 12z" fill="' + a.hair + '"/>' +
      extra +
      '<circle cx="36.5" cy="46" r="3.2" fill="#ff9b9b" opacity=".45"/>' +
      '<circle cx="63.5" cy="46" r="3.2" fill="#ff9b9b" opacity=".45"/>' +
      '<circle cx="43" cy="41" r="2.8" fill="#1b2432"/>' +
      '<circle cx="57" cy="41" r="2.8" fill="#1b2432"/>' +
      '<circle cx="44" cy="40" r="0.9" fill="#ffffff"/>' +
      '<circle cx="58" cy="40" r="0.9" fill="#ffffff"/>' +
      smile +
    '</svg>'
  );
}


/* ------------------------------------------------------------------ *
 * 6. UI LAYER                                                         *
 * ------------------------------------------------------------------ */

const game = new CrossMeGame();

const el = {
  home: document.getElementById('homeScreen'),
  screen: document.getElementById('gameScreen'),
  playBtn: document.getElementById('playBtn'),

  healthBox: document.getElementById('healthBox'),
  healthFill: document.getElementById('healthFill'),
  healthValue: document.getElementById('healthValue'),
  scoreValue: document.getElementById('scoreValue'),
  bonusValue: document.getElementById('bonusValue'),
  crossedValue: document.getElementById('crossedValue'),

  scene: document.getElementById('scene'),
  bankLeft: document.getElementById('bankLeft'),
  bankRight: document.getElementById('bankRight'),
  dropMarker: document.getElementById('dropMarker'),
  walkerLayer: document.getElementById('walkerLayer'),

  queueList: document.getElementById('queueList'),
  stackList: document.getElementById('stackList'),
  tray: document.getElementById('tray'),
  traySlot: document.getElementById('traySlot'),

  crossBtn: document.getElementById('crossBtn'),
  pushBtn: document.getElementById('pushBtn'),
  popBtn: document.getElementById('popBtn'),
  rearBtn: document.getElementById('rearBtn'),

  statusMsg: document.getElementById('statusMsg'),
  statusHint: document.getElementById('statusHint'),

  toast: document.getElementById('toast'),
  overlay: document.getElementById('overlay'),
  overlayBadge: document.getElementById('overlayBadge'),
  overlayTitle: document.getElementById('overlayTitle'),
  overlayText: document.getElementById('overlayText'),
  results: document.getElementById('results'),
  confetti: document.getElementById('confetti'),
  playAgainBtn: document.getElementById('playAgainBtn'),
  homeBtn: document.getElementById('homeBtn')
};

let busy = false;              // true while an animation is running
let toastTimer = null;
let previousQueueIds = [];
const lastShown = { health: MAX_HEALTH, score: 0, bonus: 0, crossings: 0 };

/* ----------------------------- rendering ----------------------------- */

function render() {
  renderHud();
  renderQueue();
  renderBanks();
  renderStack();
  renderTray();
  renderButtons();
  renderStatus();
}

function renderHud() {
  const health = Math.round(game.health);
  const hue = Math.round(health * 1.2); // 100% → green, 0% → red

  el.healthFill.style.width = health + '%';
  el.healthFill.style.background =
    'linear-gradient(90deg, hsl(' + hue + ', 78%, 40%), hsl(' + hue + ', 92%, 62%))';
  el.healthValue.textContent = health + '%';
  el.healthBox.classList.toggle('health--low', health <= 30);

  if (health !== lastShown.health) { bump(el.healthValue); lastShown.health = health; }

  if (game.score !== lastShown.score) {
    el.scoreValue.textContent = game.score;
    bump(el.scoreValue);
    lastShown.score = game.score;
  }
  if (game.bonus !== lastShown.bonus) {
    el.bonusValue.textContent = game.bonus;
    bump(el.bonusValue);
    lastShown.bonus = game.bonus;
  }
  if (game.crossings !== lastShown.crossings) {
    el.crossedValue.textContent = game.crossings + ' / ' + TOTAL_PEOPLE;
    bump(el.crossedValue);
    lastShown.crossings = game.crossings;
  }
}

function bump(node) {
  node.classList.remove('is-bump');
  void node.offsetWidth;   // restart the CSS animation
  node.classList.add('is-bump');
}

function renderQueue() {
  const people = game.queue.toArray();
  const known = previousQueueIds;
  let html = '';

  people.forEach(function (person, index) {
    const isNew = known.indexOf(person.id) === -1;
    html +=
      '<div class="q-item' + (index === 0 ? ' q-item--front' : '') + (isNew ? ' is-new' : '') +
        '" data-id="' + person.id + '">' +
        '<span class="q-item__rank">' + (index + 1) + '</span>' +
        '<span class="q-item__avatar">' + avatarSVG(person) + '</span>' +
        '<span class="q-item__text">' +
          '<strong>' + person.name + '</strong>' +
          '<small>' + person.kind + ' · ' + costOf(person) + '%</small>' +
        '</span>' +
        (index === 0 ? '<span class="q-item__tag">FRONT</span>' : '') +
      '</div>';
  });

  el.queueList.innerHTML = html ||
    '<p class="queue__empty">The queue is empty — everyone is across.</p>';

  previousQueueIds = people.map(function (person) { return person.id; });
}

function figureHTML(person) {
  return (
    '<div class="figure" data-id="' + person.id + '" title="' + person.name + ' — ' + person.kind + '">' +
      avatarSVG(person) +
    '</div>'
  );
}

function renderBanks() {
  // Left bank: the queue, reversed so the FRONT person stands nearest the bridge.
  const waiting = game.queue.toArray();
  const visible = waiting.slice(0, 5);            // five closest to the bridge
  const hidden = waiting.length - visible.length;

  const crowd = visible.slice().reverse().map(figureHTML).join('');
  const more = hidden > 0 ? '<span class="figure-more">+' + hidden + '</span>' : '';
  el.bankLeft.innerHTML = waiting.length ? more + crowd : '';

  // Right bank: everybody who already crossed.
  el.bankRight.innerHTML = game.crossed.map(figureHTML).join('');
  el.bankRight.classList.toggle('is-cheering', game.status === 'won');
}

function renderStack() {
  const topFirst = game.stack.toArray().slice().reverse();  // index 0 = top
  let html = '';

  for (let slot = 0; slot < 3; slot++) {
    const person = topFirst[slot];
    if (person) {
      html +=
        '<div class="tower__slot tower__slot--filled" data-id="' + person.id + '">' +
          '<span class="tower__avatar">' + avatarSVG(person) + '</span>' +
          '<span class="tower__name">' + person.name + '</span>' +
        '</div>';
    } else {
      html += '<div class="tower__slot">' + (slot === 0 ? 'top' : '') + '</div>';
    }
  }

  el.stackList.innerHTML = html;
}

function renderTray() {
  const held = game.heldPerson;
  el.tray.classList.toggle('is-active', !!held);
  el.traySlot.innerHTML = held
    ? '<span class="tray__person">' + avatarSVG(held) + '</span>' +
      '<span class="tray__name">' + held.name + '</span>'
    : '<span class="tray__name tray__name--empty">nobody yet</span>';
}

function renderButtons() {
  const waitReason = busy ? 'An animation is running — wait a moment.' : '';

  setDisabled(el.crossBtn, !game.canCross(), waitReason ||
    (!game.queue.isEmpty()
      ? 'P3 must wait — push P3 onto the stack first.'
      : 'The queue is empty.'));

  setDisabled(el.pushBtn, !game.canPush(), waitReason ||
    'Only the heavy person at the front of the queue can be pushed.');

  setDisabled(el.popBtn, !game.canPop(), waitReason ||
    'The stack is empty — PUSH the heavy person first.');

  setDisabled(el.rearBtn, !game.canMoveToRear(), waitReason ||
    'POP a person from the stack first.');
}

function setDisabled(button, disabled, reason) {
  button.disabled = disabled;
  if (disabled && reason) {
    button.title = reason;
  } else {
    button.removeAttribute('title');
  }
}

function renderStatus() {
  el.statusMsg.textContent = game.message;
  el.statusHint.textContent = game.hint();
}


/* ----------------------------- helpers ----------------------------- */

function wait(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function showToast(message) {
  el.toast.textContent = message;
  el.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    el.toast.classList.remove('is-visible');
  }, 2400);
}

function frontFigureRect() {
  const figures = el.bankLeft.querySelectorAll('.figure');
  const last = figures[figures.length - 1];   // nearest the bridge
  return last ? last.getBoundingClientRect() : null;
}

function frontQueueItemRect() {
  const item = el.queueList.querySelector('.q-item');
  return item ? item.getBoundingClientRect() : null;
}

/** Animate the person walking from the left bank to the right bank. */
function walkAcross(person, startRect, targetRect) {
  return new Promise(function (resolve) {
    if (!startRect || !targetRect) { resolve(); return; }

    const sceneRect = el.scene.getBoundingClientRect();
    const walker = document.createElement('div');
    walker.className = 'walker';
    walker.innerHTML = '<div class="walker__figure">' + avatarSVG(person) + '</div>';

    const startX = startRect.left + startRect.width / 2 - sceneRect.left;
    const startY = startRect.bottom - sceneRect.top;
    walker.style.left = startX + 'px';
    walker.style.top = startY + 'px';
    el.walkerLayer.appendChild(walker);

    const endX = targetRect.left + targetRect.width / 2 - sceneRect.left;
    const endY = targetRect.bottom - sceneRect.top;
    const dx = endX - startX;
    const dy = endY - startY;

    const animation = walker.animate(
      [
        { transform: 'translate(-50%, -100%) translate(0, 0)' },
        { transform: 'translate(-50%, -100%) translate(' + dx * 0.45 + 'px, ' + (dy * 0.45 - 10) + 'px)' },
        { transform: 'translate(-50%, -100%) translate(' + dx + 'px, ' + dy + 'px)' }
      ],
      { duration: 1500, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' }
    );

    let settled = false;
    function finish() {
      if (settled) return;
      settled = true;
      walker.remove();
      resolve();
    }

    animation.finished.then(finish).catch(finish);
    setTimeout(finish, 2300);   // safety net if animations are paused
  });
}

/** A quick flying copy of a person between two screen positions. */
function flyPerson(person, fromRect, toRect, scale, duration) {
  if (!fromRect || !toRect) return;

  const flyer = document.createElement('div');
  flyer.className = 'flyer';
  flyer.innerHTML = avatarSVG(person);
  flyer.style.left = fromRect.left + 'px';
  flyer.style.top = fromRect.top + 'px';
  flyer.style.width = fromRect.width + 'px';
  flyer.style.height = fromRect.height + 'px';
  document.body.appendChild(flyer);

  const dx = toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2);
  const dy = toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2);

  const animation = flyer.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(' + (scale || 0.9) + ')', opacity: 0 }
    ],
    { duration: duration || 420, easing: 'ease-in-out', fill: 'forwards' }
  );

  animation.finished.catch(function () {}).then(function () { flyer.remove(); });
}

function shakeScene() {
  el.scene.classList.remove('is-shaking');
  void el.scene.offsetWidth;
  el.scene.classList.add('is-shaking');
  setTimeout(function () { el.scene.classList.remove('is-shaking'); }, 550);
}


/* ----------------------------- operations ----------------------------- */

async function attemptCross() {
  if (busy) return;

  const startRect = frontFigureRect();
  const result = game.crossBridge();

  if (!result.ok) {
    render();
    if (result.gameOver) {
      showResult(false);
    } else {
      showToast(result.message);
    }
    return;
  }

  busy = true;
  render();

  const heavy = result.cost >= HEAVY_COST;
  const bridgeDeck = document.querySelector('.bridge');
  if (heavy && bridgeDeck) bridgeDeck.classList.add('is-straining');

  await walkAcross(result.person, startRect, el.dropMarker.getBoundingClientRect());

  if (bridgeDeck) bridgeDeck.classList.remove('is-straining');

  const finished = game.completeCrossing();
  render();

  if (heavy) shakeScene();

  busy = false;
  renderButtons();

  if (finished.won) {
    await wait(420);
    showResult(true);
  }
}

async function attemptPush() {
  if (busy) return;

  const fromRect = frontQueueItemRect();
  const result = game.pushToStack();

  if (!result.ok) {
    render();
    showToast(result.message);
    return;
  }

  busy = true;
  render();

  flyPerson(result.person, fromRect, el.stackList.getBoundingClientRect(), 0.7, 420);
  await wait(430);

  busy = false;
  renderButtons();
}

async function attemptPop() {
  if (busy) return;

  const topSlot = el.stackList.querySelector('.tower__slot--filled');
  const fromRect = topSlot ? topSlot.getBoundingClientRect() : null;
  const result = game.popFromStack();

  if (!result.ok) {
    render();
    showToast(result.message);
    return;
  }

  busy = true;
  render();

  flyPerson(result.person, fromRect, el.tray.getBoundingClientRect(), 0.55, 380);
  await wait(400);

  busy = false;
  renderButtons();
}

async function attemptMoveToRear() {
  if (busy) return;

  const fromRect = el.traySlot.getBoundingClientRect();
  const result = game.moveToRear();

  if (!result.ok) {
    render();
    showToast(result.message);
    return;
  }

  busy = true;
  render();

  const items = el.queueList.querySelectorAll('.q-item');
  const lastItem = items[items.length - 1];
  const toRect = lastItem ? lastItem.getBoundingClientRect() : el.queueList.getBoundingClientRect();

  flyPerson(result.person, fromRect, toRect, 0.85, 430);
  if (lastItem) lastItem.classList.add('is-new');
  await wait(450);

  busy = false;
  renderButtons();
}


/* ----------------------------- screens ----------------------------- */

function startGame() {
  game.reset();
  busy = false;
  previousQueueIds = [];
  lastShown.health = MAX_HEALTH;
  lastShown.score = 0;
  lastShown.bonus = 0;
  lastShown.crossings = 0;

  el.scoreValue.textContent = '0';
  el.bonusValue.textContent = '0';
  el.crossedValue.textContent = '0 / ' + TOTAL_PEOPLE;

  el.overlay.classList.add('is-hidden');
  el.confetti.innerHTML = '';
  el.toast.classList.remove('is-visible');
  el.home.classList.add('is-hidden');
  el.screen.classList.remove('is-hidden');

  render();
  window.scrollTo(0, 0);
}

function goHome() {
  el.overlay.classList.add('is-hidden');
  el.screen.classList.add('is-hidden');
  el.home.classList.remove('is-hidden');
}

function showResult(win) {
  busy = false;
  el.overlayTitle.textContent = win ? 'Congratulations!' : 'Game Over';
  el.overlayBadge.textContent = win ? '★' : '✕';
  el.overlayBadge.style.background = win
    ? 'linear-gradient(145deg, #ffe08a, #ffb020)'
    : 'linear-gradient(145deg, #ffa8a8, #ff5f6d)';

  el.overlayText.textContent = win
    ? 'All seven people reached the right bank — and the queue and stack were used correctly.'
    : 'The bridge could not carry that much weight. Check the health bar before every crossing and try again.';

  const rows = [
    ['Total score', game.score + game.bonus],
    ['Bonus points', game.bonus],
    ['Successful crossings', game.crossings + ' / ' + TOTAL_PEOPLE],
    ['Bridge health left', Math.round(game.health) + '%']
  ];

  el.results.innerHTML =
    rows.map(function (row, index) {
      return (
        '<div class="results__row' + (index === 0 ? ' results__row--total' : '') + '">' +
          '<dt>' + row[0] + '</dt><dd>' + row[1] + '</dd>' +
        '</div>'
      );
    }).join('');

  el.overlay.classList.remove('is-hidden');

  if (win) {
    spawnConfetti();
  } else {
    el.confetti.innerHTML = '';
  }
}

function spawnConfetti() {
  const colors = ['#5ee2b0', '#ffc75f', '#67c7ff', '#ff6b6b', '#a78bfa', '#ffffff'];
  let html = '';

  for (let i = 0; i < 70; i++) {
    html +=
      '<i style="' +
        '--x:' + (Math.random() * 100).toFixed(2) + '%;' +
        '--w:' + (6 + Math.random() * 8).toFixed(1) + 'px;' +
        '--h:' + (8 + Math.random() * 10).toFixed(1) + 'px;' +
        '--c:' + colors[i % colors.length] + ';' +
        '--d:' + (2.2 + Math.random() * 2.2).toFixed(2) + 's;' +
        '--delay:' + (Math.random() * 0.9).toFixed(2) + 's;' +
        '--drift:' + (Math.random() * 180 - 90).toFixed(0) + 'px;' +
      '"></i>';
  }

  el.confetti.innerHTML = html;
}


/* ----------------------------- wiring ----------------------------- */

el.playBtn.addEventListener('click', startGame);
el.playAgainBtn.addEventListener('click', startGame);
el.homeBtn.addEventListener('click', goHome);

el.crossBtn.addEventListener('click', attemptCross);
el.pushBtn.addEventListener('click', attemptPush);
el.popBtn.addEventListener('click', attemptPop);
el.rearBtn.addEventListener('click', attemptMoveToRear);

// Keyboard shortcuts: 1 cross, 2 push, 3 pop, 4 move to rear.
document.addEventListener('keydown', function (event) {
  if (el.screen.classList.contains('is-hidden')) return;
  if (event.target instanceof HTMLButtonElement) return;

  const map = { '1': el.crossBtn, '2': el.pushBtn, '3': el.popBtn, '4': el.rearBtn };
  const button = map[event.key];
  if (button && !button.disabled) {
    event.preventDefault();
    button.click();
  }
});

render();
