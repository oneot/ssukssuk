/**
 * Plays the screen examples on /ai/ as short clips, the way the examples on
 * grok.com/product/bot move: a message lands, the agent thinks out loud, a
 * draft pops in line by line, text types itself, a cursor presses a button.
 * A clip plays once a third of its example is on screen, starts over when it
 * comes back into view, and between runs fades out and resets. Without motion
 * (or JavaScript) the examples stay as drawn: finished.
 *
 * Markup (styled in src/styles/pages/ai.css):
 * - [data-demo="name"]: an example; `name` picks its clip below.
 * - [data-step="land|pop|row|check|fade"]: hidden until the clip adds `is-on`, then enters that way.
 * - .ai-roll: one child shows at a time (`is-on`); clips roll between them.
 * - [data-type]: its .ai-ch characters (and .ai-blank blanks) type themselves in behind an .ai-caret.
 * - [data-count]: a number that counts up.
 * - .ai-think: the agent's "thinking" line, shown while it works.
 * - .ai-thread > .ai-thread-in: a chat that scrolls to its newest message.
 * - .ai-cursor: a pointer that moves to the [data-press] button and presses it.
 */
import { markedMood, setMood } from './ai-mascots';

type At = (ms: number, action: () => void) => void;
/** Schedules one run of a clip on `at` and returns its length (ms), after which it starts over. */
type Clip = (root: HTMLElement, at: At) => number;

const all = (root: ParentNode, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
const one = (root: ParentNode, selector: string) => root.querySelector<HTMLElement>(selector);
const on = (element?: Element | null) => element?.classList.add('is-on');
const off = (element?: Element | null) => element?.classList.remove('is-on');
const mood = (element: Element | null | undefined, value: Parameters<typeof setMood>[1]) => {
  if (element) setMood(element, value);
};

/** Shows the `index`-th child of an .ai-roll. */
function roll(element: Element | null | undefined, index: number): void {
  if (!element) return;
  [...element.children].forEach((child, i) => child.classList.toggle('is-on', i === index));
}

/** Counts a [data-count] up to its number, from `start` over `ms`. */
function count(element: HTMLElement | null, at: At, start: number, ms = 600): void {
  if (!element) return;
  const to = Number(element.dataset.count);
  const steps = Math.max(1, Math.min(to, Math.round(ms / 45)));
  for (let i = 0; i <= steps; i++) {
    at(start + (ms * i) / steps, () => {
      element.textContent = String(Math.round((to * i) / steps));
    });
  }
}

/** Types a [data-type] box in from `start`, pausing after punctuation and blanks; returns when it is done. */
function type(
  box: HTMLElement,
  at: At,
  start: number,
  step: number,
  each?: (unit: HTMLElement, done: number, total: number) => void,
): number {
  const units = all(box, '.ai-ch, .ai-blank');
  const caret = one(box, '.ai-caret');
  const place = (unit: HTMLElement, after: boolean) => {
    if (!caret) return;
    caret.style.transform = `translate(${unit.offsetLeft + (after ? unit.offsetWidth : 0)}px, ${unit.offsetTop}px)`;
  };
  at(start, () => {
    if (units[0]) place(units[0], false);
    box.classList.add('is-typing');
  });
  let time = start + step * 4;
  units.forEach((unit, i) => {
    at(time, () => {
      on(unit);
      place(unit, true);
      each?.(unit, i + 1, units.length);
    });
    time += unit.matches('.ai-blank') ? step * 6 : /[.,]/.test(unit.textContent ?? '') ? step * 5 : step;
  });
  return time;
}

/** Scrolls a chat so that `element` (its newest message) is in view. */
function follower(root: HTMLElement): (element?: HTMLElement | null) => void {
  const view = one(root, '.ai-thread');
  const inner = one(root, '.ai-thread-in');
  return (element) => {
    if (!view || !inner || !element) return;
    const bottom = element.getBoundingClientRect().bottom - inner.getBoundingClientRect().top;
    const shift = Math.max(0, bottom + 10 - view.clientHeight);
    inner.style.transform = shift ? `translateY(${-shift}px)` : '';
  };
}

/** Moves the cursor to `target` (or to its corner of the example when there is none). */
function point(cursor: HTMLElement, root: HTMLElement, target?: HTMLElement | null): void {
  const box = root.getBoundingClientRect();
  const spot = target?.getBoundingClientRect();
  cursor.style.setProperty('--x', `${spot ? spot.left - box.left + spot.width * 0.55 : box.width - 30}px`);
  cursor.style.setProperty('--y', `${spot ? spot.top - box.top + spot.height * 0.55 : box.height - 4}px`);
}

/** The steps of a chat turn: the thinking line, then what it shows in turn. */
function turn(element?: HTMLElement | null): [HTMLElement | null, HTMLElement[]] {
  return element ? [one(element, '.ai-think'), all(element, ':scope > [data-step]')] : [null, []];
}

const CLIPS: Record<string, Clip> = {
  // "일하는 방식": the app window. A note becomes a draft, the agent asks about a blank, the answer fills it.
  how(root, at) {
    const follow = follower(root);
    const show = (ms: number, element?: HTMLElement | null) =>
      at(ms, () => {
        on(element);
        follow(element);
      });
    const [first, second] = all(root, '.ai-thread-in > .ai-me');
    const [one1, one2] = all(root, '.ai-turn');
    const [think1, [reply1, doc, reply2]] = turn(one1);
    const [think2, [reply3, fixed]] = turn(one2);
    const status = one(root, '.ai-side-team .ai-roll');
    const agent = status?.closest('li');
    const composer = one(root, '.ai-composer');
    const typed = one(root, '.ai-composer [data-type]');
    const working = (busy: boolean) => {
      roll(status, busy ? 1 : 2);
      mood(agent, busy ? 'thinking' : 'idle');
      if (!busy) mood(agent, 'cheer');
    };

    at(0, () => roll(status, 0));
    show(400, first);
    at(500, () => working(true));
    at(900, () => {
      roll(think1, 0);
      on(think1);
      follow(think1);
    });
    at(2000, () => roll(think1, 1));
    at(3100, () => roll(think1, 2));
    at(4200, () => off(think1));
    show(4200, reply1);
    show(4500, doc);
    if (doc) all(doc, '[data-step="row"]').forEach((row, i) => at(4650 + i * 140, () => on(row)));
    at(5350, () => on(doc && one(doc, '[data-step="check"]')));
    if (doc) all(doc, '[data-step="fade"]').forEach((part, i) => at(5500 + i * 150, () => on(part)));
    show(6000, reply2);
    at(6200, () => {
      working(false);
      on(one(root, '.ai-side-task[data-step]'));
    });

    at(7300, () => composer?.classList.add('is-ready'));
    const typedAt = typed ? type(typed, at, 7300, 55) : 7300;
    at(typedAt + 250, () => composer?.classList.add('is-pressed'));
    at(typedAt + 400, () => {
      composer?.classList.remove('is-pressed', 'is-ready');
      typed?.classList.remove('is-typing');
      on(second);
      follow(second);
    });
    at(typedAt + 650, () => working(true));
    at(typedAt + 850, () => {
      roll(think2, 0);
      on(think2);
      follow(think2);
    });
    at(typedAt + 2100, () => off(think2));
    show(typedAt + 2100, reply3);
    show(typedAt + 2400, fixed);
    at(typedAt + 2650, () => working(false));
    return typedAt + 7400;
  },

  // A note becomes a record draft, with its blank marked.
  log(root, at) {
    const [think, [doc]] = turn(one(root, '.ai-turn'));
    at(300, () => on(one(root, '.ai-me')));
    at(850, () => {
      roll(think, 0);
      on(think);
    });
    at(1900, () => roll(think, 1));
    at(2900, () => {
      off(think);
      on(doc);
    });
    if (doc) all(doc, '[data-step="row"]').forEach((row, i) => at(3050 + i * 150, () => on(row)));
    at(3600, () => on(doc && one(doc, '[data-step="check"]')));
    at(3800, () => on(doc && one(doc, '[data-step="fade"]')));
    return 9000;
  },

  // Dated rows come in, then the holiday warning; the totals count up.
  plan(root, at) {
    all(root, '.ai-rows > [data-step]').forEach((row, i) => at(300 + i * 170, () => on(row)));
    const alert = one(root, '.ai-alert');
    at(1100, () => on(alert));
    at(1500, () => alert?.classList.add('is-shake'));
    at(1800, () => on(one(root, '.ai-mock-foot')));
    for (const number of all(root, '[data-count]')) count(number, at, 1850, 650);
    return 8500;
  },

  // The message types itself; blanks pop in where the note had nothing, and the size is counted as it goes.
  talk(root, at) {
    const letter = one(root, '[data-type]');
    const [bytes, holes] = all(root, '[data-count]');
    const kind = one(root, '.ai-mock-foot .ai-roll');
    const total = Number(bytes?.dataset.count ?? 0);
    let found = 0;
    at(0, () => roll(kind, 0));
    const done = letter
      ? type(letter, at, 300, 34, (unit, typed, units) => {
          const size = Math.round((total * typed) / units);
          if (bytes) bytes.textContent = String(size);
          // Over 90 bytes a text message goes as LMS.
          roll(kind, size > 90 ? 1 : 0);
          if (!unit.matches('.ai-blank')) return;
          found += 1;
          if (holes) holes.textContent = String(found);
          on(one(root, '.ai-tag[data-step]'));
        })
      : 300;
    at(done + 600, () => letter?.classList.remove('is-typing'));
    return done + 5200;
  },

  // A scan runs down the checks; each finding pops up, then the totals.
  audit(root, at) {
    const list = one(root, '.ai-checks');
    at(250, () => list?.classList.add('is-scanning'));
    all(root, '.ai-checks > [data-step]').forEach((row, i) => {
      at(500 + i * 560, () => on(row));
      at(620 + i * 560, () => {
        on(one(row, '[data-step="check"]'));
        if (i === 0) row.classList.add('is-shake');
      });
    });
    all(root, '.ai-pills > [data-step]').forEach((pill, i) => {
      at(2300 + i * 150, () => on(pill));
      count(one(pill, '[data-count]'), at, 2300 + i * 150, 500);
    });
    at(2700, () => list?.classList.remove('is-scanning'));
    return 8500;
  },

  // One agent suggests a teammate; the cursor presses 맡기기 and the work moves over.
  handoff(root, at) {
    const say = one(root, '.ai-say');
    const card = one(root, '.ai-handoff');
    const swap = card && one(card, '.ai-roll');
    const button = one(root, '[data-press]');
    const cursor = one(root, '.ai-cursor');
    at(0, () => {
      roll(swap, 0);
      if (cursor) point(cursor, root);
    });
    at(300, () => {
      on(say);
      mood(say, 'cheer');
    });
    at(1100, () => on(card));
    at(1350, () => mood(card, 'cheer'));
    at(1900, () => on(cursor));
    at(2050, () => cursor && point(cursor, root, button));
    at(3050, () => {
      cursor?.classList.add('is-down');
      button?.classList.add('is-pressed');
    });
    at(3200, () => {
      cursor?.classList.remove('is-down');
      button?.classList.remove('is-pressed');
    });
    at(3400, () => {
      roll(swap, 1);
      mood(card, 'thinking');
    });
    at(3900, () => off(cursor));
    at(5600, () => {
      mood(card, 'idle');
      mood(card, 'cheer');
    });
    return 8800;
  },

  // Four agents at once: one after another, each moves on to its next state.
  status(root, at) {
    const TICK = 1100;
    const rows = all(root, 'li');
    const states = rows.map((row) => {
      const variants = [...(one(row, '.ai-roll')?.children ?? [])];
      return Math.max(
        0,
        variants.findIndex((child) => child.classList.contains('is-on')),
      );
    });
    const runs = rows.length * 5;
    for (let k = 0; k < runs; k++) {
      at(TICK * (k + 1), () => {
        const i = k % rows.length;
        const row = rows[i];
        if (!row) return;
        // 대기 중 → 생각하는 중 → 답하는 중 → 새 답변 → 확인할 일 1 → 대기 중 …
        const state = ((states[i] ?? 0) + 1) % 5;
        states[i] = state;
        roll(one(row, '.ai-roll'), state);
        const busy = state === 1 || state === 2;
        row.dataset.mood = busy ? 'thinking' : 'idle';
        mood(row, busy ? 'thinking' : 'idle');
        if (state === 3) mood(row, 'cheer');
      });
    }
    return TICK * runs;
  },
};

/** Back to the start: steps hidden, typing undone, numbers at 0, the chat at the top, moods as marked. */
function reset(root: HTMLElement): void {
  for (const element of all(root, '[data-step].is-on, .ai-ch.is-on, .ai-think.is-on, .ai-cursor.is-on')) off(element);
  const marks = ['is-typing', 'is-ready', 'is-pressed', 'is-down', 'is-scanning', 'is-shake'];
  for (const element of all(root, marks.map((mark) => `.${mark}`).join(', '))) element.classList.remove(...marks);
  for (const number of all(root, '[data-count]')) number.textContent = '0';
  const inner = one(root, '.ai-thread-in');
  if (inner) inner.style.transform = '';
  for (const host of all(root, '[data-mascot]')) setMood(host, markedMood(host));
}

class Player {
  private timers: number[] = [];
  private playing = false;

  constructor(
    private readonly root: HTMLElement,
    private readonly clip: Clip,
  ) {
    reset(root);
  }

  play(): void {
    if (this.playing) return;
    this.playing = true;
    this.run();
  }

  stop(): void {
    if (!this.playing) return;
    this.playing = false;
    this.clear();
    this.root.classList.remove('is-resetting');
    reset(this.root);
  }

  private readonly at: At = (ms, action) => {
    this.timers.push(window.setTimeout(action, ms));
  };

  private run(): void {
    this.clear();
    const length = this.clip(this.root, this.at);
    this.at(length, () => this.again());
  }

  /** Fades out, resets while hidden, fades back in empty, and plays again. */
  private again(): void {
    if (!one(this.root, '[data-step]')) {
      this.run();
      return;
    }
    this.clear();
    this.root.classList.add('is-resetting');
    this.at(450, () => {
      reset(this.root);
      // Let the reset take effect before transitions come back.
      this.root.getBoundingClientRect();
      this.root.classList.remove('is-resetting');
      this.at(400, () => this.run());
    });
  }

  private clear(): void {
    for (const id of this.timers) clearTimeout(id);
    this.timers = [];
  }
}

export function initDemos(reduceMotion: boolean): void {
  if (reduceMotion || !('IntersectionObserver' in window)) return;
  const players = new Map<Element, Player>();
  for (const root of document.querySelectorAll<HTMLElement>('[data-demo]')) {
    const clip = CLIPS[root.dataset.demo ?? ''];
    if (clip) players.set(root, new Player(root, clip));
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const player = players.get(entry.target);
        if (!player) continue;
        const enough = entry.intersectionRatio >= 0.35 || entry.intersectionRect.height > innerHeight * 0.45;
        if (enough) player.play();
        else if (!entry.isIntersecting) player.stop();
      }
    },
    { threshold: [0, 0.1, 0.2, 0.35, 0.5] },
  );
  for (const root of players.keys()) observer.observe(root);
}
