// TUMBLEWORKS V2 — 5 Challenges (Bridge Crossing, Bridge Load Test, Quake Tower,
// Demolition, Target Strike) + Free Play evaluator with scoring & star ratings

import { VIEWPORT } from './config.js';

export const CHALLENGE_LIST = [
  {
    id: 'bridge',
    short: 'Bridge',
    title: 'BRIDGE CROSSING',
    desc: 'Build a sturdy span and drive the rover safely to the finish flag.',
  },
  {
    id: 'loadtest',
    short: 'Load Test',
    title: 'BRIDGE LOAD TEST',
    desc: 'Reinforce the canyon span to hold maximum dropped cargo tonnage before collapse.',
  },
  {
    id: 'tower',
    short: 'Quake Tower',
    title: 'QUAKE TOWER',
    desc: 'Stack a tall shock-proof tower that endures 10 seconds of earthquake tremors.',
  },
  {
    id: 'demolish',
    short: 'Demolish',
    title: 'FORTRESS DEMOLITION',
    desc: 'Topple 75%+ of the mixed-material tower below the red collapse line.',
  },
  {
    id: 'target',
    short: 'Targets',
    title: 'TARGET STRIKE',
    desc: 'Knock down all 3 Golden Target Cores with as few shots as possible.',
  },
  {
    id: 'sandbox',
    short: 'Free Play',
    title: 'WORKSHOP SANDBOX',
    desc: 'Open proving ground: 12 build parts, 5 spawn toys, fans, gears, balloons & bombs.',
  },
];

export class ChallengeManager {
  constructor() {
    this.reset('bridge');
  }

  reset(mode) {
    this.mode = mode;
    this.elapsed = 0;
    this.completed = false;
    this.failed = false;
    this.stars = 0;
    this.score = 0;
    this.statusLine = '';
    this.metrics = {};
    this.loadHoldTimer = 0;
    this.peakLoadTons = 0;
    this.peakHeightM = 0;
    this.quakeStarted = false;
  }

  getInfo(mode = this.mode) {
    return CHALLENGE_LIST.find((c) => c.id === mode) || CHALLENGE_LIST[0];
  }

  nextMode() {
    const idx = CHALLENGE_LIST.findIndex((c) => c.id === this.mode);
    return CHALLENGE_LIST[(idx + 1) % CHALLENGE_LIST.length].id;
  }

  update(world, dt, isPlaying) {
    const info = this.getInfo();
    if (!isPlaying) {
      this.statusLine = info.desc;
      return;
    }

    this.elapsed += dt;

    if (this.mode === 'bridge') {
      this.evaluateBridge(world);
    } else if (this.mode === 'loadtest') {
      this.evaluateLoadTest(world, dt);
    } else if (this.mode === 'tower') {
      this.evaluateTower(world);
    } else if (this.mode === 'demolish') {
      this.evaluateDemolish(world);
    } else if (this.mode === 'target') {
      this.evaluateTargets(world);
    } else {
      const built = world.getBuiltPartCount();
      this.score = built * 45 + world.shotsFired * 60;
      this.statusLine = `${built} parts active • Drag tools to build or slingshot toys`;
    }
  }

  evaluateBridge(world) {
    const rover = world.roverBody;
    if (!rover) return;
    const startX = 160;
    const goalX = world.finishX || 1065;
    const pct = Math.max(0, Math.min(100, Math.round(((rover.x - startX) / (goalX - startX)) * 100)));
    const broken = world.physics.brokenCount;
    const integrity = Math.max(0, 100 - broken * 14);
    const parts = world.getBuiltPartCount();

    if (rover.y > VIEWPORT.groundY + 110) {
      this.failed = true;
      this.statusLine = 'Rover fell into the gorge! Press Reset to reinforce your bridge.';
      return;
    }

    this.score = Math.round(pct * 22 + integrity * 8 - Math.max(0, parts - 12) * 18);
    this.statusLine = `Rover ${pct}% across • Bridge ${integrity}% intact`;

    if (rover.x >= goalX - 24 && !this.completed) {
      this.completed = true;
      this.stars = integrity >= 90 && parts <= 16 ? 3 : integrity >= 70 ? 2 : 1;
      this.score = Math.max(1200, Math.round(2100 + integrity * 12 - parts * 22));
      this.metrics = {
        aLabel: 'BRIDGE INTEGRITY',
        aVal: `${integrity}%`,
        bLabel: 'PARTS BUILT',
        bVal: `${parts}`,
        cLabel: 'CROSSING TIME',
        cVal: `${this.elapsed.toFixed(1)}s`,
        dLabel: 'FINAL SCORE',
        dVal: `${this.score}`,
      };
      this.statusLine = 'Bridge Crossing Complete!';
      world.spawnConfetti(goalX, VIEWPORT.groundY - 56, 52);
      if (world.sound) world.sound.playVictory();
    }
  }

  evaluateLoadTest(world, dt) {
    const canyon = world.canyon || { left: 350, right: 910, top: VIEWPORT.groundY };
    const payloads = world.physics.bodies.filter((b) => b.isPayload);

    let supportedTons = 0;
    let fallenCount = 0;
    for (const p of payloads) {
      if (p.y > canyon.top + 85) {
        fallenCount++;
      } else if (p.x > canyon.left - 20 && p.x < canyon.right + 20 && p.y < canyon.top + 30) {
        supportedTons += p.payloadTons || 1.0;
      }
    }

    this.peakLoadTons = Math.max(this.peakLoadTons, supportedTons);
    const integrity = Math.max(0, 100 - world.physics.brokenCount * 18);
    this.score = Math.round(this.peakLoadTons * 640 + integrity * 6);

    const allDropped = world.loadDropQueue.length === 0;
    if (allDropped && supportedTons >= 2.2) {
      this.loadHoldTimer += dt;
    }

    this.statusLine = `Load Held: ${supportedTons.toFixed(1)}t (Peak ${this.peakLoadTons.toFixed(1)}t) • Integrity ${integrity}%`;

    if (allDropped && this.loadHoldTimer >= 2.4 && !this.completed) {
      this.completed = true;
      this.stars = this.peakLoadTons >= 4.4 ? 3 : this.peakLoadTons >= 3.2 ? 2 : 1;
      this.score = Math.round(this.peakLoadTons * 760 + integrity * 8);
      this.metrics = {
        aLabel: 'MAX LOAD HELD',
        aVal: `${this.peakLoadTons.toFixed(1)} TONS`,
        bLabel: 'BRIDGE INTEGRITY',
        bVal: `${integrity}%`,
        cLabel: 'LOADS SURVIVED',
        cVal: `${payloads.length - fallenCount}/${payloads.length}`,
        dLabel: 'FINAL SCORE',
        dVal: `${this.score}`,
      };
      this.statusLine = `Load Test Passed — ${this.peakLoadTons.toFixed(1)}t Supported!`;
      world.spawnConfetti(630, VIEWPORT.groundY - 120, 56);
      if (world.sound) world.sound.playVictory();
    }
  }

  evaluateTower(world) {
    if (!this.quakeStarted && this.elapsed > 0.6) {
      this.quakeStarted = true;
      world.physics.triggerQuake(10.0, 0.85);
    }

    const buildBodies = world.physics.bodies.filter((b) => b.role === 'build');
    let highestY = VIEWPORT.groundY;
    for (const b of buildBodies) {
      const top = b.y - (b.shape === 'circle' ? b.r : Math.max(b.w, b.h) * 0.4);
      if (top < highestY) highestY = top;
    }

    const heightPx = Math.max(0, VIEWPORT.groundY - highestY);
    const heightM = heightPx / 26;
    this.peakHeightM = Math.max(this.peakHeightM, heightM);
    const remaining = Math.max(0, 10 - this.elapsed);
    this.score = Math.round(heightM * 260 + Math.min(10, this.elapsed) * 90);
    this.statusLine = `Height ${heightM.toFixed(1)}m • Quake survives: ${remaining.toFixed(1)}s left`;

    if (this.elapsed >= 10 && !this.completed) {
      this.completed = true;
      this.stars = heightM >= 9.5 ? 3 : heightM >= 6.5 ? 2 : 1;
      this.score = Math.round(heightM * 310 + 950);
      this.metrics = {
        aLabel: 'FINAL HEIGHT',
        aVal: `${heightM.toFixed(1)}m`,
        bLabel: 'QUAKE SURVIVED',
        bVal: '10.0s',
        cLabel: 'PARTS INTACT',
        cVal: `${buildBodies.length}`,
        dLabel: 'FINAL SCORE',
        dVal: `${this.score}`,
      };
      this.statusLine = 'Quake Tower Survived!';
      world.spawnConfetti(640, highestY, 48);
      if (world.sound) world.sound.playVictory();
    }
  }

  evaluateDemolish(world) {
    const lineY = world.collapseLineY || VIEWPORT.groundY - 125;
    const targets = world.physics.bodies.filter((b) => b.role === 'target');
    const total = Math.max(1, world.fortressInitialCount);
    const shattered = Math.max(0, total - targets.length);
    let below = shattered;
    for (const t of targets) {
      if (t.y > lineY) below++;
    }
    const pct = Math.min(100, Math.round((below / total) * 100));
    this.score = Math.max(0, pct * 28 - world.shotsFired * 120);
    this.statusLine = `Collapsed ${pct}% (Goal 75%) • Shots Fired: ${world.shotsFired}`;

    if (pct >= 75 && !this.completed) {
      this.completed = true;
      this.stars = world.shotsFired <= 2 ? 3 : world.shotsFired <= 4 ? 2 : 1;
      this.score = Math.max(1100, Math.round(2800 + pct * 12 - world.shotsFired * 220));
      this.metrics = {
        aLabel: 'COLLAPSE RATIO',
        aVal: `${pct}%`,
        bLabel: 'SHOTS FIRED',
        bVal: `${world.shotsFired}`,
        cLabel: 'EFFICIENCY',
        cVal: `${this.stars}/3 STARS`,
        dLabel: 'FINAL SCORE',
        dVal: `${this.score}`,
      };
      this.statusLine = 'Fortress Demolished!';
      world.spawnConfetti(880, VIEWPORT.groundY - 110, 50);
      if (world.sound) world.sound.playVictory();
    }
  }

  evaluateTargets(world) {
    const initials = world.targetInitialPositions || [];
    const total = Math.max(1, initials.length);
    let down = 0;

    for (const init of initials) {
      const body = world.physics.bodies.find((b) => b.id === init.id);
      if (!body) {
        down++;
      } else {
        const moved = Math.hypot(body.x - init.x, body.y - init.y);
        if (moved > 52 || body.y > VIEWPORT.groundY - 12) {
          down++;
        }
      }
    }

    this.score = Math.max(0, down * 950 - world.shotsFired * 160);
    this.statusLine = `Targets Down: ${down}/${total} • Shots: ${world.shotsFired} (Par 2)`;

    if (down >= total && !this.completed) {
      this.completed = true;
      this.stars = world.shotsFired <= 2 ? 3 : world.shotsFired <= 4 ? 2 : 1;
      this.score = Math.max(1400, 3400 - Math.max(0, world.shotsFired - 1) * 340);
      this.metrics = {
        aLabel: 'TARGETS HIT',
        aVal: `${down}/${total}`,
        bLabel: 'SHOTS USED',
        bVal: `${world.shotsFired}`,
        cLabel: 'PAR RATING',
        cVal: world.shotsFired <= 2 ? 'UNDER PAR' : 'CLEARED',
        dLabel: 'FINAL SCORE',
        dVal: `${this.score}`,
      };
      this.statusLine = 'All Target Cores Destroyed!';
      world.spawnConfetti(900, VIEWPORT.groundY - 120, 52);
      if (world.sound) world.sound.playVictory();
    }
  }
}
