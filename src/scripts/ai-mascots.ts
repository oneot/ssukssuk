/**
 * Brings the 쑥쑥이 mascots on /ai/ to life, as in the app (its public/agent.js):
 * they blink and look around, glance at the pointer, hop while they "work"
 * and smile when done. With reduced motion they stay as drawn, and mascots
 * off screen are not redrawn.
 *
 * - [data-mascot]: a mascot (rendered by components/ai/Mascot.astro).
 * - [data-mood="thinking"] on a mascot or an ancestor: it keeps working.
 * - [data-mascot-team]: its mascots take turns working.
 * - [data-cheer]: its mascot smiles when the element is hovered or focused.
 */
type Mood = 'idle' | 'thinking';

interface Spring {
  x: number;
  v: number;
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

/** Damped spring, solved in small steps so a long frame cannot make it jump. */
function spring(s: Spring, target: number, w: number, z: number, dt: number): void {
  const n = Math.max(1, Math.ceil((dt * w) / 0.4));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    s.v += (w * w * (target - s.x) - 2 * z * w * s.v) * h;
    s.x += s.v * h;
  }
  if (!Number.isFinite(s.x) || !Number.isFinite(s.v)) {
    s.x = 0;
    s.v = 0;
  }
}

const pointer = { x: 0, y: 0, t: -9 };
const now = () => performance.now() / 1000;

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
  private t = 0;
  private e = 0;
  private bob = R() * 6;
  private hop = 0;
  private side = 1;
  private scan = 1;
  private readonly gx: Spring = { x: 0, v: 0 };
  private readonly gy: Spring = { x: 0, v: 0 };
  private tx = 0;
  private ty = 0;
  private readonly leaf: Spring = { x: 0, v: 0 };
  private readonly jig: Spring = { x: 0, v: 0 };
  private readonly boing: Spring = { x: 0, v: 0 };
  private glad = 0;
  private nextLook = 0.3 + R();
  private nextBlink = 0.8 + 2.4 * R();
  private blinkAt = -9;
  private again = 0;
  private gladUntil = -9;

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

  set(mood: Mood): void {
    if (mood === this.mood) return;
    // Taking on work starts with a little jump.
    if (mood === 'thinking') this.pulse(0.6);
    this.mood = mood;
    this.nextLook = this.t;
  }

  pulse(v = 0.1): void {
    this.boing.v = Math.max(-420, this.boing.v - 260 * v);
    this.jig.v += 50 * v;
  }

  /** Smiling eyes and one happy hop. */
  cheer(): void {
    if (this.t < this.gladUntil - 0.6) return;
    this.gladUntil = this.t + 1.5;
    this.pulse(0.45);
  }

  private look(): void {
    const t = this.t;
    if (t < this.gladUntil) {
      this.tx = 0;
      this.ty = -0.15;
      this.nextLook = this.gladUntil;
      return;
    }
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
    } else if (R() < 0.28) {
      this.tx = 0;
      this.ty = 0;
    } else {
      const a = R() * Math.PI * 2;
      const m = 0.55 + 0.45 * R();
      this.tx = Math.cos(a) * m;
      this.ty = Math.sin(a) * m * 0.8;
    }
    if (R() < 0.35) this.blinkAt = t;
    this.nextLook = t + 1 + 2.4 * R();
  }

  frame(dt: number): void {
    const t = (this.t += dt);
    const ease = (k: number) => 1 - Math.exp(-dt * k);
    this.e += ((this.mood === 'thinking' ? 1 : 0) - this.e) * ease(3);
    const e = this.e;
    this.glad += ((t < this.gladUntil ? 1 : 0) - this.glad) * ease(14);

    if (t >= this.nextLook) this.look();
    if (t >= this.nextBlink) {
      this.blinkAt = t;
      this.nextBlink = t + (e > 0.6 ? 0.9 + 1.5 * R() : 2.3 + 3.4 * R());
      if (R() < 0.2) this.again = t + 0.3;
    }
    if (this.again && t >= this.again) {
      this.blinkAt = t;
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
    const gx = this.gx.x;
    const gy = this.gy.x;
    const tilt =
      (1.4 * Math.sin(t * 0.55) + 2.6 * gx) * (1 - hopAmount) + this.side * 3.4 * hopAmount * Math.sin(Math.PI * p);
    const sway = 5.5 * Math.sin(t * 1.25) * (1 - e) + 13 * Math.sin(t * 15) * hopAmount;
    spring(this.leaf, sway - 0.7 * tilt, 16, 0.28, dt);

    const flight = 0.045 * hopAmount * Math.abs(1 - 2 * p) * (1 - ground);
    const stretch = clamp(-this.boing.v / 900, -0.06, 0.06) + flight - 0.085 * ground;
    const y = floatY + hopY + this.boing.x;

    const b = (t - this.blinkAt) / 0.22;
    const lid = b >= 0 && b < 1 ? (b < 0.36 ? 1 - smooth(0, 0.36, b) : b < 0.5 ? 0 : smooth(0.5, 1, b)) : 1;
    const g = this.glad;
    const eyeY = (0.08 + 0.92 * lid) * (1 - 0.1 * hopAmount) * (1 - g) + g;
    const eyeX = 1 - 0.1 * Math.abs(gx);
    const lift = clamp(-y / 40, -0.3, 1);

    const $ = this.parts;
    $.tile.setAttribute(
      'transform',
      `translate(0 ${f(y)}) rotate(${f(tilt)} 150 234) translate(150 234) scale(${f(1 - 0.65 * stretch, 4)} ${f(1 + stretch, 4)}) translate(-150 -234)`,
    );
    $.shadow.setAttribute('transform', `translate(150 254) scale(${f(1 - 0.25 * lift, 3)}) translate(-150 -254)`);
    $.shadow.setAttribute('opacity', f(1 - 0.45 * lift, 3));
    $.body.setAttribute('transform', `translate(${f(gx * 2.4)} ${f(this.jig.x)})`);
    $.jelly.setAttribute('cx', f(150 + gx * 7));
    $.jelly.setAttribute('cy', f(198 + gy * 5));
    $.sprout.setAttribute('transform', `translate(151 111) rotate(${f(this.leaf.x)}) scale(1.15)`);
    $.face.setAttribute('transform', `translate(${f(gx * 9)} ${f(gy * 6.5 - 2.4 * g)})`);
    $.eyes.forEach((node, i) => {
      const [ex, ey] = EYES[i] ?? EYES[0];
      node.setAttribute(
        'transform',
        `translate(${ex} ${ey}) scale(${f(eyeX, 4)} ${f(eyeY, 4)}) translate(${-ex} ${-ey})`,
      );
    });
    for (const node of $.open) node.setAttribute('opacity', f(1 - g, 3));
    for (const node of $.glad) node.setAttribute('opacity', f(g, 3));
  }
}

/** Team members take turns: one works for a moment, then smiles. */
function rota(team: Mascot[]): void {
  let last: Mascot | undefined;
  const next = () => {
    const free = team.filter((m) => m !== last && m.mood === 'idle');
    const pick = free[Math.floor(R() * free.length)];
    if (pick && team.some((m) => m.visible)) {
      last = pick;
      pick.set('thinking');
      setTimeout(
        () => {
          pick.set('idle');
          pick.cheer();
        },
        1500 + 900 * R(),
      );
    }
    setTimeout(next, 2800 + 2600 * R());
  };
  setTimeout(next, 1400);
}

export function initMascots(reduceMotion: boolean): void {
  if (reduceMotion) return;
  const mascots = new Map<Element, Mascot>();
  for (const host of document.querySelectorAll('[data-mascot]')) {
    const mascot = Mascot.from(host);
    if (!mascot) continue;
    if (host.closest('[data-mood="thinking"]')) mascot.set('thinking');
    mascots.set(host, mascot);
  }
  if (!mascots.size) return;

  addEventListener(
    'pointermove',
    (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.t = now();
    },
    { passive: true },
  );

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const mascot = mascots.get(entry.target);
          if (mascot) mascot.visible = entry.isIntersecting;
        }
      },
      { rootMargin: '80px 0px' },
    );
    for (const host of mascots.keys()) observer.observe(host);
  } else {
    for (const mascot of mascots.values()) mascot.visible = true;
  }

  for (const team of document.querySelectorAll('[data-mascot-team]')) {
    const members = [...team.querySelectorAll('[data-mascot]')].flatMap((host) => mascots.get(host) ?? []);
    if (members.length > 1) rota(members);
  }

  for (const element of document.querySelectorAll('[data-cheer]')) {
    const host = element.querySelector('[data-mascot]');
    const mascot = host && mascots.get(host);
    if (!mascot) continue;
    element.addEventListener('pointerenter', () => mascot.cheer());
    element.addEventListener('focusin', () => mascot.cheer());
  }

  let last = performance.now();
  const tick = (time: number) => {
    // rAF time is when the frame began, which can be before `last`.
    const dt = Math.min(0.05, Math.max(0, (time - last) / 1000));
    last = time;
    for (const mascot of mascots.values()) if (mascot.visible) mascot.frame(dt);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
