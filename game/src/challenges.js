// Challenge progression, live telemetry, and 3-star scoring for all 3 challenges + Free Play.

import { CHALLENGE_MODES, PART_BY_ID } from './config.js';

export class ChallengeManager {
  constructor() {
    this.mode = 'bridge';
    this.resetRunStats();
  }

  setMode(mode) {
    this.mode = mode;
    this.resetRunStats();
  }

  resetRunStats() {
    this.completed = false;
    this.failed = false;
    this.stars = 0;
    this.score = 0;
    this.elapsedPlay = 0;
    this.shotsFired = 0;
    this.quakeCountdown = 10.0;
    this.quakeStarted = false;
    this.peakTowerHeightM = 0;
    this.collapsePct = 0;
    this.roverProgressPct = 0;
    this.bridgeIntegrityPct = 100;
    this.statusLine = '';
    this.summaryDetails = [];
  }

  getModeDef() {
    return CHALLENGE_MODES.find((m) => m.id === this.mode) || CHALLENGE_MODES[0];
  }

  computeBuildMetrics(world) {
    let parts = 0;
    let cost = 0;
    for (const b of world.bodies) {
      if (!b.userBuilt || b.isStatic) continue;
      parts++;
      const def = PART_BY_ID[b.partType];
      if (def) cost += def.cost;
    }
    for (const c of world.constraints) {
      if (!c.userBuilt) continue;
      parts++;
      cost += c.type === 'spring' ? 12 : c.type === 'rope' ? 6 : 5;
    }
    return { parts, cost };
  }

  recordShotFired() {
    this.shotsFired++;
  }

  update(world, meta, dt, isPlaying) {
    if (!isPlaying || this.completed) return null;
    this.elapsedPlay += dt;

    if (this.mode === 'bridge') {
      return this.updateBridge(world, meta);
    }
    if (this.mode === 'tower') {
      return this.updateTower(world, meta, dt);
    }
    if (this.mode === 'demolish') {
      return this.updateDemolish(world, meta);
    }
    return this.updateFreeplay(world);
  }

  updateBridge(world, meta) {
    const roverBodies = world.bodies.filter((b) => meta.roverBodyIds.includes(b.id));
    if (roverBodies.length === 0) return null;
    const chassis = roverBodies[0];
    const startX = 170;
    const finishX = meta.finishFlag ? meta.finishFlag.x : 1055;
    this.roverProgressPct = Math.max(
      0,
      Math.min(100, Math.round(((chassis.x - startX) / (finishX - startX)) * 100))
    );

    const bridgeBodies = world.bodies.filter((b) => b.userBuilt && !b.isStatic);
    const intactCount = bridgeBodies.filter((b) => b.y < 580).length;
    this.bridgeIntegrityPct =
      bridgeBodies.length > 0 ? Math.round((intactCount / bridgeBodies.length) * 100) : 100;

    this.statusLine = `Rover ${this.roverProgressPct}% across • Bridge ${this.bridgeIntegrityPct}% intact`;

    if (chassis.y > 625) {
      this.failed = true;
      this.statusLine = 'Rover fell into the canyon! Press Reset to reinforce your bridge.';
      return null;
    }

    if (chassis.x >= finishX - 28 && chassis.y < 465) {
      const { parts, cost } = this.computeBuildMetrics(world);
      this.completed = true;
      this.stars = cost <= 260 && this.bridgeIntegrityPct >= 90 ? 3 : cost <= 360 ? 2 : 1;
      this.score = Math.max(500, Math.round(2800 - cost * 3 + this.bridgeIntegrityPct * 8 - this.elapsedPlay * 22));
      this.statusLine = 'Bridge Crossing Complete!';
      this.summaryDetails = [
        { label: 'Bridge Integrity', value: `${this.bridgeIntegrityPct}%` },
        { label: 'Parts Built', value: `${parts}` },
        { label: 'Crossing Time', value: `${this.elapsedPlay.toFixed(1)}s` },
        { label: 'Final Score', value: `${this.score}` },
      ];
      return { event: 'victory', x: finishX, y: meta.finishFlag.y - 60 };
    }
    return null;
  }

  updateTower(world, meta, dt) {
    if (!this.quakeStarted) {
      this.quakeStarted = true;
      world.triggerQuake(10.0, 0.92);
    }

    const ruler = meta.heightRuler;
    let highestY = ruler.baseY;
    for (const b of world.bodies) {
      if (!b.userBuilt || b.isStatic) continue;
      const topY = b.y - (b.kind === 'circle' ? b.radius : Math.max(b.w, b.h) * 0.5);
      if (topY < highestY && b.y < ruler.baseY + 20) highestY = topY;
    }
    const heightM = Math.max(0, (ruler.baseY - highestY) / ruler.pixelsPerMeter);
    this.peakTowerHeightM = heightM;
    this.quakeCountdown = Math.max(0, this.quakeCountdown - dt);

    this.statusLine = `Height ${heightM.toFixed(1)}m / 20.0m • Quake ${this.quakeCountdown.toFixed(1)}s left`;

    if (this.quakeCountdown <= 0) {
      this.completed = true;
      const { parts } = this.computeBuildMetrics(world);
      this.stars = heightM >= 20 ? 3 : heightM >= 15 ? 2 : heightM >= 10 ? 1 : 0;
      this.score = Math.round(heightM * 140 + this.stars * 450);
      this.statusLine =
        this.stars > 0 ? `Tower Survived at ${heightM.toFixed(1)}m!` : 'Tower fell below 10m — rebuild wider!';
      this.summaryDetails = [
        { label: 'Survived Height', value: `${heightM.toFixed(1)} m` },
        { label: 'Quake Duration', value: '10.0 s' },
        { label: 'Parts Used', value: `${parts}` },
        { label: 'Final Score', value: `${this.score}` },
      ];
      return { event: 'victory', x: 640, y: highestY };
    }
    return null;
  }

  updateDemolish(world, meta) {
    const targets = world.bodies.filter((b) => meta.targetBodyIds.includes(b.id));
    const total = Math.max(1, meta.targetBodyIds.length);
    let knocked = total - targets.length; // Detonated TNT counts as knocked
    for (const b of targets) {
      if (b.y > meta.collapseLineY || Math.abs(b.x - 910) > 260) knocked++;
    }
    this.collapsePct = Math.round((knocked / total) * 100);
    this.score = this.collapsePct * 24 + Math.max(0, 600 - this.shotsFired * 120);
    this.statusLine = `Collapsed ${this.collapsePct}% • Shots Fired: ${this.shotsFired}`;

    if (this.collapsePct >= 80) {
      this.completed = true;
      this.stars = this.shotsFired <= 2 ? 3 : this.shotsFired <= 4 ? 2 : 1;
      this.score = Math.max(800, 3200 - Math.max(0, this.shotsFired - 1) * 450 + this.collapsePct * 10);
      this.statusLine = 'Fortress Demolished!';
      this.summaryDetails = [
        { label: 'Tower Destroyed', value: `${this.collapsePct}%` },
        { label: 'Cannonballs Used', value: `${this.shotsFired}` },
        { label: 'Max Impact', value: `${Math.round(world.maxImpactRecorded)} N` },
        { label: 'Final Score', value: `${this.score}` },
      ];
      return { event: 'victory', x: 910, y: 360 };
    }
    return null;
  }

  updateFreeplay(world) {
    const { parts } = this.computeBuildMetrics(world);
    this.score = parts * 25 + world.impactCount * 10;
    this.statusLine = `Sandbox Live • ${parts} parts • ${world.impactCount} impacts`;
    return null;
  }
}
