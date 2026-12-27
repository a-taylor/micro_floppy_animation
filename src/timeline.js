// Animation state only: no rendering code here.
// open: 0 = shutter closed, 1 = fully open. angle: disk rotation in radians.

const ease = t => t < .5 ? 4 * t ** 3 : 1 - ((-2 * t + 2) ** 3) / 2;
const OPEN_TIME = 0.95, HOLD_TIME = 7, CLOSED_TIME = 1.4;
const REVEALED = 0.8;      // the disk is driven once the shutter is this far open
const STIFF = 62, DAMP = 3.2, BOUNCE = 0.3;

export class Timeline {
  constructor() {
    this.open = 0; this.vel = 0;
    this.angle = 0; this.omega = 0;       // omega in rad/s
    this.rpm = 45;
    this.phase = 'closed'; this.t = 0;
    this.playing = true; this.dragging = false; this.alwaysSpin = false;
  }

  go(phase) { this.phase = phase; this.t = 0; }

  grab() { this.dragging = true; this.vel = 0; this.go('held'); }
  dragTo(open) { if (this.dragging) this.open = Math.min(1, Math.max(0, open)); }
  release() { this.dragging = false; this.vel = 0; this.go('closing'); }

  update(dt) {
    // Paused freezes everything, except a shutter the person has hold of or just let go.
    if (!this.playing && this.phase !== 'held' && this.phase !== 'closing') return;
    this.t += dt;

    switch (this.phase) {
      case 'closed':
        if (this.playing && this.t > CLOSED_TIME) this.go('opening');
        break;
      case 'opening':
        this.open = Math.max(this.open, ease(Math.min(1, this.t / OPEN_TIME)));
        if (this.t >= OPEN_TIME) { this.open = 1; this.go('hold'); }
        break;
      case 'hold':
        if (this.t > HOLD_TIME) this.go('spindown');
        break;
      case 'spindown':
        if (this.omega < 0.15 || this.alwaysSpin && this.t > 1) this.go('closing');
        break;
      case 'closing': {
        // A sprung shutter: accelerates home and rattles against its stop.
        const steps = Math.max(1, Math.ceil(dt / 0.004)), h = dt / steps;
        for (let i = 0; i < steps; i++) {
          this.vel += (-STIFF * (this.open + 0.12) - DAMP * this.vel) * h;
          this.open += this.vel * h;
          if (this.open < 0) { this.open = 0; this.vel = Math.abs(this.vel) * BOUNCE; }
        }
        if (this.open < 0.002 && Math.abs(this.vel) < 0.5) {
          this.open = 0; this.vel = 0; this.go('closed');
        }
        break;
      }
    }

    const driven = this.alwaysSpin ||
      (this.open > REVEALED && this.phase !== 'spindown' && this.phase !== 'closing');
    const target = driven ? this.rpm * Math.PI / 30 : 0;
    this.omega += (target - this.omega) * (1 - Math.exp(-dt * (driven ? 2.6 : 4.5)));
    if (!driven && this.omega < 0.02) this.omega = 0;
    if (!driven && this.open < 0.05) this.omega = 0;
    this.angle = (this.angle + this.omega * dt) % (Math.PI * 2);
  }

  get status() {
    if (this.dragging) return this.open > REVEALED ? 'You have the shutter open' : 'You have the shutter';
    if (!this.playing && this.phase !== 'closing') return 'Paused';
    return {
      closed: 'Shutter closed', opening: 'Shutter opening', hold: 'Disk spinning',
      spindown: 'Disk slowing', closing: 'Shutter springing shut', held: '',
    }[this.phase];
  }
}
