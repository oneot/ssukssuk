/**
 * Brings the 쑥쑥이 mascots on /ai/ to life. As in the app (its public/agent.js)
 * they blink, look around, glance at the pointer, hop while they work and
 * smile when done. Each one also keeps its own clock of little acts with a
 * face to match: ducking, puffing up, rocking to one side, a wiggle, a jump,
 * a curious look, a nod, a wink, and peeking out from behind an edge. They pop
 * in the first time they are seen, puff up when pointed at and jump when
 * tapped. With reduced motion they stay as drawn, and mascots off screen are
 * not redrawn.
 *
 * - [data-mascot]: a mascot (rendered by components/ai/Mascot.astro).
 * - [data-mood="thinking"] on a mascot or an ancestor: it keeps working. Scripts change moods with setMood().
 * - [data-mascot-team]: its mascots take turns working; the item of the one at work gets `is-busy`.
 * - [data-mascot-pop]: its mascots pop in, one after another, when first seen (and get `is-awake`).
 * - [data-mascot-peek]: its mascots stand behind an edge and now and then duck behind it.
 * - [data-cheer]: its mascot smiles when the element is hovered or focused.
 */
type Mood = 'idle' | 'thinking';
/** Eye shapes, after the expressions of the bots on grok.com/product/bot. */
type Face = 'open' | 'round' | 'wide' | 'side' | 'squint' | 'happy' | 'wink';

interface Spring {
  x: number;
  v: number;
}

interface Pose {
  /** Lift (SVG units; the tile is 168 tall), tilt (°) and squash, from the bottom of the tile. */
  y: number;
  r: number;
  sx: number;
  sy: number;
}

/** [time (s), body pose (rest when empty), face, gaze ([x, y] in -1…1, 0 straight ahead)] */
type Key = [number, Partial<Pose>?, Face?, (readonly [number, number] | 0)?];

interface Act {
  end: number;
  keys: Key[];
}

/** Per eye: scale, tilt (° toward the gaze), drop, and how much the smile shows instead of the open eye. */
interface Shape {
  sx: number;
  sy: number;
  r: number;
  dy: number;
  glad: number;
}

const R = Math.random;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const f = (v: number, digits = 2) => v.toFixed(digits);
const EYES = [
  [129, 170],
  [171, 170],
] as const;

const REST: Pose = { y: 0, r: 0, sx: 1, sy: 1 };
const shape = (sx: number, sy: number, r = 0, dy = 0, glad = 0): Shape => ({ sx, sy, r, dy, glad });
const both = (s: Shape): readonly [Shape, Shape] => [s, s];
const FACES: Record<Face, readonly [Shape, Shape]> = {
  open: both(shape(1, 1)),
  round: both(shape(1.04, 0.74, 0, 2)),
  wide: both(shape(1.14, 1.2, 0, -2)),
  side: both(shape(0.9, 0.84, 15, 1)),
  squint: both(shape(1.08, 0.36, 0, 5)),
  happy: both(shape(1, 1, 0, 0, 1)),
  wink: [shape(1, 1, 0, 0, 1), shape(1.04, 1.04, 0, -1)],
};
/** No blinking with these: the eyes are already (half) shut. */
const SHUT: Face[] = ['squint', 'happy', 'wink'];

/** The acts a mascot picks from while idle; `s` is the side it turns to (±1). */
const ACTS: { weight: number; peek?: boolean; make: (s: number) => Act }[] = [
  {
    // Ducks down, then pops back up wide-eyed
    weight: 3,
    make: () => ({
      end: 1.1,
      keys: [
        [0, { sx: 1.08, sy: 0.72 }, 'squint', 0],
        [0.45, { sx: 0.95, sy: 1.07, y: -8 }, 'wide'],
        [0.62, {}],
        [0.95, undefined, 'open'],
      ],
    }),
  },
  {
    // Puffs up
    weight: 2,
    make: () => ({
      end: 1.2,
      keys: [
        [0, { sx: 1.1, sy: 1.1 }, 'wide'],
        [0.75, {}, 'open'],
      ],
    }),
  },
  {
    // Rocks to one side with a sideways glance
    weight: 3,
    make: (s) => ({
      end: 1.7,
      keys: [
        [0, { r: 13 * s }, 'side', [s, 0.15]],
        [0.95, { r: -4 * s }, 'open', 0],
        [1.25, {}],
      ],
    }),
  },
  {
    // A happy wiggle
    weight: 2,
    make: (s) => ({
      end: 1.2,
      keys: [
        [0, { r: 9 * s }, 'happy'],
        [0.13, { r: -9 * s }],
        [0.26, { r: 7 * s }],
        [0.39, { r: -5 * s }],
        [0.52, {}],
        [0.95, undefined, 'open'],
      ],
    }),
  },
  {
    // Crouches, jumps and lands
    weight: 2,
    make: () => ({
      end: 1.35,
      keys: [
        [0, { sx: 1.12, sy: 0.84 }, 'squint', 0],
        [0.2, { y: -34, sx: 0.92, sy: 1.1 }, 'wide'],
        [0.48, { sx: 1.1, sy: 0.88 }],
        [0.64, {}, 'happy'],
        [1.15, undefined, 'open'],
      ],
    }),
  },
  {
    // Curious: looks one way, then the other
    weight: 3,
    make: (s) => ({
      end: 2.3,
      keys: [
        [0, { r: 5 * s }, 'round', [s, -0.2]],
        [1.05, { r: -3 * s }, 'round', [-0.7 * s, 0.35]],
        [1.85, {}, 'open', 0],
      ],
    }),
  },
  {
    // Nods
    weight: 1,
    make: () => ({
      end: 1.3,
      keys: [
        [0, { y: 5, sy: 0.95 }, 'happy', 0],
        [0.18, { y: -2 }],
        [0.36, { y: 5, sy: 0.95 }],
        [0.54, {}],
        [1.05, undefined, 'open'],
      ],
    }),
  },
  {
    // Winks
    weight: 1,
    make: (s) => ({
      end: 1,
      keys: [
        [0, { r: 6 * s }, 'wink', 0],
        [0.7, {}, 'open'],
      ],
    }),
  },
  {
    // Ducks behind the edge and peeks out again
    weight: 5,
    peek: true,
    make: (s) => ({
      end: 2.7,
      keys: [
        [0, { y: 16, sx: 1.06, sy: 0.9 }, 'squint'],
        [0.16, { y: 132 }],
        [1.3, { y: -10, sx: 0.96, sy: 1.06 }, 'wide', [0.4 * s, -0.5]],
        [1.55, {}, 'round'],
        [2.35, undefined, 'open', 0],
      ],
    }),
  },
];

/** Smiling eyes and a happy hop. */
const CHEER: Act = {
  end: 1.5,
  keys: [
    [0, { y: -18, sx: 0.94, sy: 1.08 }, 'happy', [0, -0.15]],
    [0.2, { sx: 1.08, sy: 0.9 }],
    [0.36, {}],
    [1.35, undefined, 'open'],
  ],
};
const HELLO: Act = {
  end: 1.3,
  keys: [
    [0, {}, 'wide', [0, -0.2]],
    [0.55, undefined, 'happy'],
    [1.15, undefined, 'open', 0],
  ],
};
const PUFF: Act = {
  end: 1,
  keys: [
    [0, { sx: 1.08, sy: 1.08 }, 'happy', 0],
    [0.6, {}, 'open'],
  ],
};
const JUMP: Act = {
  end: 1.3,
  keys: [
    [0, { sx: 1.14, sy: 0.82 }, 'squint', 0],
    [0.14, { y: -40, sx: 0.9, sy: 1.12 }, 'wide'],
    [0.42, { sx: 1.12, sy: 0.86 }],
    [0.58, {}, 'happy'],
    [1.1, undefined, 'open'],
  ],
};

/** Damped spring, solved in small steps so a long frame cannot make it jump. */
function spring(s: Spring, target: number, w: number, z: number, dt: number): void {
  const n = Math.max(1, Math.ceil((dt * w) / 0.4));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    s.v += (w * w * (target - s.x) - 2 * z * w * s.v) * h;
    s.x += s.v * h;
  }
  if (!Number.isFinite(s.x) || !Number.isFinite(s.v)) {
    s.x = target;
    s.v = 0;
  }
}

const pointer = { x: 0, y: 0, t: -9 };
const now = () => performance.now() / 1000;
const springAt = (x: number): Spring => ({ x, v: 0 });

interface Parts {
  tile: SVGElement;
  shadow: SVGElement;
  body: SVGElement;
  jelly: SVGElement;
  sprout: SVGElement;
  face: SVGElement;
  eyes: SVGElement[];
  open: SVGElement[];
  glad: SVGElement[];
}

class Mascot {
  visible = false;
  mood: Mood = 'idle';
  t = 0;
  /** When it pops in (s on its own clock): -1 when it is already there, Infinity until first seen. */
  popAt = -1;
  peek = false;
  private e = 0;
  private bob = R() * 6;
  private hop = 0;
  private side = 1;
  private scan = 1;
  private readonly gx = springAt(0);
  private readonly gy = springAt(0);
  private tx = 0;
  private ty = 0;
  private readonly leaf = springAt(0);
  private readonly jig = springAt(0);
  private readonly boing = springAt(0);
  private readonly pop = springAt(1);
  private popTo = 1;
  private readonly py = springAt(0);
  private readonly pr = springAt(0);
  private readonly psx = springAt(1);
  private readonly psy = springAt(1);
  private pose: Pose = REST;
  private face: Face = 'open';
  private readonly eyes = [0, 1].map(() => ({
    sx: springAt(1),
    sy: springAt(1),
    r: springAt(0),
    dy: springAt(0),
    glad: 0,
  }));
  private act?: Act;
  private actAt = 0;
  private key = 0;
  private last = -1;
  private nextAct = 1.5 + 3 * R();
  private nextLook = 0.3 + R();
  private nextBlink = 0.8 + 2.4 * R();
  private blinkAt = -9;
  private again = 0;

  private constructor(
    readonly host: Element,
    private readonly parts: Parts,
  ) {}

  static from(host: Element): Mascot | null {
    const one = (selector: string) => host.querySelector<SVGElement>(selector);
    const all = (selector: string) => [...host.querySelectorAll<SVGElement>(selector)];
    const [tile, shadow, body, jelly, sprout, face] = [
      '.a-tile',
      '.a-shadow',
      '.a-body',
      '.a-jelly',
      '.a-sprout',
      '.a-face',
    ].map(one);
    if (!tile || !shadow || !body || !jelly || !sprout || !face) return null;
    return new Mascot(host, {
      tile,
      shadow,
      body,
      jelly,
      sprout,
      face,
      eyes: all('.a-eye'),
      open: all('.a-open'),
      glad: all('.a-glad'),
    });
  }

  /** Starts hidden, to pop in once seen. */
  hide(): void {
    this.popAt = Infinity;
    this.pop.x = 0;
    this.popTo = 0;
  }

  set(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    if (mood === 'thinking') {
      // Taking on work starts with a little jump.
      this.stop();
      this.pulse(0.6);
    }
    this.nextLook = this.t;
  }

  pulse(v = 0.1): void {
    this.boing.v = Math.max(-420, this.boing.v - 260 * v);
    this.jig.v += 50 * v;
  }

  /** Smiling eyes and one happy hop. */
  cheer(): void {
    if (this.mood !== 'idle' || this.act === CHEER) return;
    this.play(CHEER);
  }

  /** Pointed at: puffs up and smiles. */
  greet(): void {
    if (this.mood === 'idle' && !this.act) this.play(PUFF);
  }

  /** Tapped: jumps. */
  tap(): void {
    if (this.mood === 'idle' && this.act !== JUMP) this.play(JUMP);
    else this.pulse(0.5);
  }

  private play(act: Act): void {
    this.act = act;
    this.actAt = this.t;
    this.key = 0;
  }

  private stop(): void {
    this.act = undefined;
    this.pose = REST;
    this.face = 'open';
  }

  private pick(): void {
    const s = R() < 0.5 ? -1 : 1;
    const pool = ACTS.map((act, i) => ({ ...act, i })).filter((act) => act.i !== this.last && (!act.peek || this.peek));
    let roll = R() * pool.reduce((sum, act) => sum + act.weight, 0);
    const chosen = pool.find((act) => (roll -= act.weight) < 0) ?? pool[0];
    if (!chosen) return;
    this.last = chosen.i;
    this.play(chosen.make(s));
  }

  /** Applies the keys of the act that are due, and ends it. */
  private step(act: Act): void {
    const at = this.t - this.actAt;
    while (this.key < act.keys.length && (act.keys[this.key]?.[0] ?? Infinity) <= at) {
      const [, pose, face, look] = act.keys[this.key++] ?? [0];
      if (pose) {
        this.pose = { ...REST, ...pose };
        this.jig.v += 36;
      }
      if (face) this.face = face;
      if (look === 0) {
        this.tx = 0;
        this.ty = 0;
      } else if (look) {
        [this.tx, this.ty] = look;
      }
    }
    if (at >= act.end) {
      this.stop();
      this.nextAct = this.t + 1.4 + 3 * R();
      this.nextLook = this.t + 0.4 + R();
    }
  }

  private look(): void {
    const t = this.t;
    if (this.mood === 'thinking') {
      // Busy: scanning a document from side to side, now and then looking up.
      this.scan = -this.scan;
      const up = R() < 0.12;
      this.tx = up ? (R() - 0.5) * 0.6 : this.scan * (0.55 + 0.4 * R());
      this.ty = up ? -0.75 : 0.25 + 0.45 * R();
      this.nextLook = t + 0.2 + 0.24 * R();
      return;
    }
    if (now() - pointer.t < 2.5 && R() < 0.5) {
      const box = this.host.getBoundingClientRect();
      const dx = (pointer.x - box.left - box.width * 0.5) / 220;
      const dy = (pointer.y - box.top - box.height * 0.56) / 170;
      const m = Math.max(1, Math.hypot(dx, dy));
      this.tx = dx / m;
      this.ty = dy / m;
      this.face = 'open';
    } else if (R() < 0.28) {
      this.tx = 0;
      this.ty = 0;
      this.face = 'open';
    } else {
      const a = R() * Math.PI * 2;
      const m = 0.55 + 0.45 * R();
      this.tx = Math.cos(a) * m;
      this.ty = Math.sin(a) * m * 0.8;
      // Now and then a rounder, curious look, or a sideways one.
      const roll = R();
      this.face = roll < 0.22 ? 'round' : roll < 0.3 ? 'side' : 'open';
    }
    if (R() < 0.35) this.blinkAt = t;
    this.nextLook = t + 1 + 2.4 * R();
  }

  frame(dt: number): void {
    const t = (this.t += dt);
    const ease = (k: number) => 1 - Math.exp(-dt * k);
    this.e += ((this.mood === 'thinking' ? 1 : 0) - this.e) * ease(3);
    const e = this.e;

    if (this.popAt >= 0 && t >= this.popAt) {
      this.popAt = -1;
      this.popTo = 1;
      this.boing.v -= 150;
      this.play(HELLO);
    }
    if (this.act) this.step(this.act);
    else if (this.mood === 'idle' && this.popTo === 1 && t >= this.nextAct) this.pick();
    if (!this.act && t >= this.nextLook) this.look();
    if (t >= this.nextBlink) {
      if (!SHUT.includes(this.face)) this.blinkAt = t;
      this.nextBlink = t + (e > 0.6 ? 0.9 + 1.5 * R() : 2.3 + 3.4 * R());
      if (R() < 0.2) this.again = t + 0.36;
    }
    if (this.again && t >= this.again) {
      if (!SHUT.includes(this.face)) this.blinkAt = t;
      this.again = 0;
    }

    // Hopping: each landing squashes the body, wobbles the jelly and swings the sprout.
    const hopAmount = smooth(0.5, 0.95, e);
    this.hop += dt * 2.4;
    if (this.hop >= 1) {
      this.hop -= 1;
      this.side = -this.side;
      if (hopAmount > 0.05) {
        this.jig.v += 80 * hopAmount;
        this.leaf.v += this.side * 160 * hopAmount;
      }
    }
    const p = this.hop;
    const hopY = -12 * hopAmount * 4 * p * (1 - p);
    const ground = hopAmount * (1 - smooth(0, 0.15, Math.min(p, 1 - p)));
    this.bob += dt * (1.5 + 2.2 * Math.min(e, 0.5));
    const floatY = -3.6 * Math.sin(this.bob) * (1 - hopAmount);

    const stiffness = e > 0.6 ? 34 : 22;
    spring(this.gx, this.tx, stiffness, 0.7, dt);
    spring(this.gy, this.ty, stiffness, 0.7, dt);
    spring(this.boing, 0, 15, 0.42, dt);
    spring(this.jig, 0, 17, 0.3, dt);
    spring(this.pop, this.popTo, 15, 0.55, dt);
    spring(this.py, this.pose.y, 18, 0.5, dt);
    spring(this.pr, this.pose.r, 14, 0.4, dt);
    spring(this.psx, this.pose.sx, 20, 0.36, dt);
    spring(this.psy, this.pose.sy, 20, 0.36, dt);
    const gx = this.gx.x;
    const gy = this.gy.x;
    const tilt =
      (1.4 * Math.sin(t * 0.55) + 2.6 * gx) * (1 - hopAmount) + this.side * 3.4 * hopAmount * Math.sin(Math.PI * p);
    const sway = 5.5 * Math.sin(t * 1.25) * (1 - e) + 13 * Math.sin(t * 15) * hopAmount;
    spring(this.leaf, sway - 0.8 * (tilt + this.pr.x) + clamp(this.py.v * 0.015, -10, 10), 16, 0.28, dt);

    const flight = 0.045 * hopAmount * Math.abs(1 - 2 * p) * (1 - ground);
    const speed = clamp(Math.abs(this.py.v) / 1500, 0, 0.07);
    const stretch = clamp(-this.boing.v / 900, -0.06, 0.06) + flight + speed - 0.085 * ground;
    const y = floatY + hopY + this.boing.x + this.py.x;
    const size = Math.max(0, this.pop.x);

    const b = (t - this.blinkAt) / 0.3;
    // A blink closes in a tenth of a second to a short dash low in the eye, then opens again.
    const lid = b >= 0 && b < 1 ? (b < 0.33 ? 1 - smooth(0, 0.33, b) : b < 0.5 ? 0 : smooth(0.5, 1, b)) : 1;
    const shut = 1 - lid;
    const lift = clamp(-y / 40, -0.3, 1);
    const dir = gx < 0 ? -1 : 1;
    const target = FACES[this.face];
    let glad = 0;
    this.eyes.forEach((eye, i) => {
      const s = target[i] ?? target[0];
      spring(eye.sx, s.sx, 30, 0.62, dt);
      spring(eye.sy, s.sy, 30, 0.62, dt);
      spring(eye.r, s.r * dir, 24, 0.7, dt);
      spring(eye.dy, s.dy, 30, 0.7, dt);
      eye.glad += (s.glad - eye.glad) * ease(16);
      glad += eye.glad / 2;
    });

    const $ = this.parts;
    $.tile.setAttribute(
      'transform',
      `translate(0 ${f(y)}) rotate(${f(tilt + this.pr.x)} 150 234) translate(150 234) scale(${f((1 - 0.65 * stretch) * this.psx.x * size, 4)} ${f((1 + stretch) * this.psy.x * size, 4)}) translate(-150 -234)`,
    );
    $.shadow.setAttribute(
      'transform',
      `translate(150 254) scale(${f((1 - 0.25 * lift) * this.psx.x * size, 3)}) translate(-150 -254)`,
    );
    $.shadow.setAttribute('opacity', f(clamp((1 - 0.45 * lift) * size), 3));
    $.body.setAttribute('transform', `translate(${f(gx * 2.4)} ${f(this.jig.x)})`);
    $.jelly.setAttribute('cx', f(150 + gx * 7));
    $.jelly.setAttribute('cy', f(198 + gy * 5));
    $.sprout.setAttribute('transform', `translate(151 111) rotate(${f(this.leaf.x)}) scale(1.15)`);
    $.face.setAttribute('transform', `translate(${f(gx * 13)} ${f(gy * 10 - 2.4 * glad)})`);
    const hopSquash = 1 - 0.1 * hopAmount;
    const eyeX = 1 - 0.1 * Math.abs(gx);
    $.eyes.forEach((node, i) => {
      const [ex, ey] = EYES[i] ?? EYES[0];
      const eye = this.eyes[i] ?? this.eyes[0];
      if (!eye) return;
      const sx = eye.sx.x * (1 - 0.18 * shut) * eyeX;
      const sy = eye.sy.x * (1 - 0.86 * shut) * hopSquash;
      node.setAttribute(
        'transform',
        `translate(${ex} ${f(ey + eye.dy.x + 11 * shut)}) rotate(${f(eye.r.x)}) scale(${f(sx, 4)} ${f(sy, 4)}) translate(${-ex} ${-ey})`,
      );
      $.open[i]?.setAttribute('opacity', f(1 - eye.glad, 3));
      $.glad[i]?.setAttribute('opacity', f(eye.glad, 3));
    });
  }
}

const registry = new Map<Element, Mascot>();

/** Sets the mood of every mascot inside `root` (or makes them smile). Does nothing with reduced motion. */
export function setMood(root: Element, mood: Mood | 'cheer'): void {
  for (const [host, mascot] of registry) {
    if (!root.contains(host)) continue;
    if (mood === 'cheer') mascot.cheer();
    else mascot.set(mood);
  }
}

/** The mood a mascot's markup asks for. */
export function markedMood(host: Element): Mood {
  return host.closest('[data-mood="thinking"]') ? 'thinking' : 'idle';
}

/** The direct child of `team` that holds `host`. */
function itemOf(host: Element, team: Element): Element {
  let node = host;
  while (node.parentElement && node.parentElement !== team) node = node.parentElement;
  return node;
}

/** Team members take turns: one works for a moment (its item gets `is-busy`), then smiles. */
function rota(team: Mascot[], element: Element): void {
  let last: Mascot | undefined;
  const next = () => {
    const free = team.filter((m) => m !== last && m.mood === 'idle' && m.popAt === -1);
    const pick = free[Math.floor(R() * free.length)];
    if (pick && team.some((m) => m.visible)) {
      last = pick;
      const item = itemOf(pick.host, element);
      pick.set('thinking');
      item.classList.add('is-busy');
      setTimeout(
        () => {
          item.classList.remove('is-busy');
          pick.set('idle');
          pick.cheer();
        },
        1500 + 900 * R(),
      );
    }
    setTimeout(next, 2800 + 2600 * R());
  };
  setTimeout(next, 2200);
}

export function initMascots(reduceMotion: boolean): void {
  if (reduceMotion) return;
  for (const host of document.querySelectorAll('[data-mascot]')) {
    const mascot = Mascot.from(host);
    if (!mascot) continue;
    mascot.set(markedMood(host));
    mascot.peek = !!host.closest('[data-mascot-peek]');
    registry.set(host, mascot);
  }
  if (!registry.size) return;

  // Popping in: hidden at first; each starts a little after the one before once seen.
  const pops = new Map<Mascot, number>();
  for (const group of document.querySelectorAll('[data-mascot-pop]')) {
    [...group.querySelectorAll('[data-mascot]')].forEach((host, i) => {
      const mascot = registry.get(host);
      if (!mascot) return;
      mascot.hide();
      pops.set(mascot, 0.12 + 0.11 * i);
    });
  }
  for (const mascot of registry.values()) mascot.frame(0);
  for (const group of document.querySelectorAll('[data-mascot-pop]')) group.classList.add('is-awake');

  addEventListener(
    'pointermove',
    (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.t = now();
    },
    { passive: true },
  );

  const seen = (mascot: Mascot) => {
    const delay = pops.get(mascot);
    if (delay === undefined) return;
    pops.delete(mascot);
    mascot.popAt = mascot.t + delay;
  };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const mascot = registry.get(entry.target);
          if (!mascot) continue;
          mascot.visible = entry.isIntersecting;
          if (entry.isIntersecting) seen(mascot);
        }
      },
      { rootMargin: '80px 0px' },
    );
    for (const host of registry.keys()) observer.observe(host);
  } else {
    for (const mascot of registry.values()) {
      mascot.visible = true;
      seen(mascot);
    }
  }

  for (const team of document.querySelectorAll('[data-mascot-team]')) {
    const members = [...team.querySelectorAll('[data-mascot]')].flatMap((host) => registry.get(host) ?? []);
    if (members.length > 1) rota(members, team);
  }

  for (const [host, mascot] of registry) {
    host.addEventListener('pointerenter', () => mascot.greet());
    host.addEventListener('click', () => mascot.tap());
  }
  for (const element of document.querySelectorAll('[data-cheer]')) {
    const host = element.querySelector('[data-mascot]');
    const mascot = host && registry.get(host);
    if (!mascot) continue;
    element.addEventListener('pointerenter', () => mascot.cheer());
    element.addEventListener('focusin', () => mascot.cheer());
  }

  let last = performance.now();
  const tick = (time: number) => {
    // rAF time is when the frame began, which can be before `last`.
    const dt = Math.min(0.05, Math.max(0, (time - last) / 1000));
    last = time;
    for (const mascot of registry.values()) if (mascot.visible) mascot.frame(dt);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
