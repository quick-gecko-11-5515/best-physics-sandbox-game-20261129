// TUMBLEWORKS V2 — World scenes, terrain geometry, particle/shockwave FX, and contraption presets

import { VIEWPORT, MATERIALS } from './config.js';
import { SeededRNG } from './random.js';
import { PhysicsWorld, localToWorld } from './physics.js';
import {
  spawnBeam,
  spawnCrate,
  spawnIceCube,
  spawnWheel,
  spawnGear,
  spawnBalloon,
  spawnFan,
  spawnBomb,
  spawnBowlingBall,
  spawnCannonball,
  spawnTargetCore,
  spawnIronWeight,
} from './parts.js';

export class GameWorld {
  constructor(seed = 1) {
    this.rng = new SeededRNG(seed);
    this.physics = new PhysicsWorld();
    this.mode = 'bridge';
    this.terrainRects = [];
    this.canyon = null;
    this.finishX = null;
    this.slingshot = null;
    this.collapseLineY = null;
    this.craneX = null;
    this.loadDropQueue = [];
    this.loadDropTimer = 0;
    this.particles = [];
    this.shockwaves = [];
    this.windStreaks = [];
    this.confetti = [];
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.shotsFired = 0;
    this.roverBody = null;
    this.targetInitialPositions = [];
    this.fortressInitialCount = 0;
    this.sound = null;
    this.buildSnapshot = null;

    this.bindPhysicsCallbacks();
  }

  bindPhysicsCallbacks() {
    this.physics.onImpact = (a, b, x, y, impulse) => {
      const mat = a.isStatic ? b.material : a.material;
      const intensity = Math.min(1, impulse / 650);
      this.spawnImpactParticles(x, y, mat, intensity);
      if (this.sound && intensity > 0.14) {
        this.sound.playImpact(mat, intensity);
      }
      if (intensity > 0.65) {
        this.addShake(0.14, intensity * 6);
      }
    };

    this.physics.onExplode = (x, y, radius) => {
      this.spawnExplosionFX(x, y, radius);
      this.addShake(0.36, 13);
      if (this.sound) this.sound.playExplosion();
    };

    this.physics.onBreak = (body) => {
      this.spawnShatterFX(body);
    };

    this.physics.onFanGust = (fan, dirX, dirY) => {
      if (this.windStreaks.length > 90) return;
      const perpX = -dirY;
      const perpY = dirX;
      const offset = this.rng.range(-22, 22);
      this.windStreaks.push({
        x: fan.x + dirX * 22 + perpX * offset,
        y: fan.y + dirY * 22 + perpY * offset,
        vx: dirX * this.rng.range(360, 520),
        vy: dirY * this.rng.range(360, 520),
        life: 0.42,
        maxLife: 0.42,
        len: this.rng.range(24, 48),
        color: '#a7f3d0',
      });
    };

    this.physics.onGearMesh = (x, y) => {
      if (this.particles.length > 260) return;
      if (this.rng.next() < 0.25) {
        this.particles.push({
          x,
          y,
          vx: this.rng.range(-45, 45),
          vy: this.rng.range(-75, -15),
          size: 2.2,
          life: 0.25,
          maxLife: 0.25,
          color: '#fef08a',
          kind: 'spark',
        });
      }
    };
  }

  addShake(duration, mag) {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  clearEffects() {
    this.particles = [];
    this.shockwaves = [];
    this.windStreaks = [];
    this.confetti = [];
    this.shakeTime = 0;
    this.shakeMag = 0;
  }

  addTerrain(x, y, w, h) {
    const rect = { x, y, w, h };
    this.terrainRects.push(rect);
    this.physics.createBody({
      kind: 'terrain',
      shape: 'rect',
      material: 'terrain',
      x: x + w * 0.5,
      y: y + h * 0.5,
      w,
      h,
      isStatic: true,
      role: 'terrain',
    });
  }

  setupMode(mode, seed = 1) {
    this.mode = mode;
    this.rng.reset(seed);
    this.physics.reset();
    this.clearEffects();
    this.terrainRects = [];
    this.canyon = null;
    this.finishX = null;
    this.slingshot = null;
    this.collapseLineY = null;
    this.craneX = null;
    this.loadDropQueue = [];
    this.loadDropTimer = 0;
    this.shotsFired = 0;
    this.roverBody = null;
    this.targetInitialPositions = [];
    this.fortressInitialCount = 0;

    const gY = VIEWPORT.groundY;

    if (mode === 'bridge') {
      this.canyon = { left: 370, right: 870, top: gY, waterY: gY + 52 };
      this.addTerrain(-40, gY, 410, 220);
      this.addTerrain(870, gY, 460, 220);
      this.finishX = 1065;
      this.buildStarterRover(200, gY - 40);
      this.buildStarterTrussBridge(370, 870, gY);
      // Decorative crates near finish flag
      spawnCrate(this.physics, 1142, gY - 22, { role: 'prop' });
      spawnCrate(this.physics, 1142, gY - 64, { role: 'prop' });
    } else if (mode === 'loadtest') {
      this.canyon = { left: 350, right: 910, top: gY, waterY: gY + 52 };
      this.addTerrain(-40, gY, 390, 220);
      this.addTerrain(910, gY, 420, 220);
      this.craneX = 630;
      this.buildLoadTestBridge(350, 910, gY);
      this.loadDropQueue = [
        { type: 'crate', dx: -85, tons: 0.9 },
        { type: 'crate', dx: 85, tons: 0.9 },
        { type: 'bowling', dx: -32, tons: 1.4 },
        { type: 'iron', dx: 28, tons: 1.8 },
      ];
      this.loadDropTimer = 0.35;
    } else if (mode === 'tower') {
      this.addTerrain(-40, gY, VIEWPORT.width + 80, 220);
      this.buildStarterQuakeTower(640, gY);
    } else if (mode === 'demolish') {
      this.addTerrain(-40, gY, VIEWPORT.width + 80, 220);
      this.addTerrain(60, gY - 58, 220, 58);
      this.slingshot = { x: 185, y: gY - 94 };
      this.collapseLineY = gY - 125;
      this.buildDemolitionFortress(880, gY);
    } else if (mode === 'target') {
      this.addTerrain(-40, gY, VIEWPORT.width + 80, 220);
      this.addTerrain(60, gY - 58, 220, 58);
      this.slingshot = { x: 185, y: gY - 94 };
      this.buildTargetCitadel(900, gY);
    } else {
      // Free Play sandbox
      this.addTerrain(-40, gY, VIEWPORT.width + 80, 220);
      this.buildSandboxContraption(520, gY);
    }

    this.captureSnapshot();
  }

  buildStarterRover(cx, cy) {
    const grp = 101;
    const chassis = this.physics.createBody({
      kind: 'beam',
      shape: 'rect',
      material: 'steel',
      x: cx,
      y: cy,
      w: 112,
      h: 18,
      role: 'rover',
      collisionGroup: grp,
    });
    const wLeft = spawnWheel(this.physics, cx - 38, cy + 16, {
      radius: 21,
      motorSpeed: 10.5,
      motorTorque: 48,
      role: 'rover',
      collisionGroup: grp,
    });
    const wRight = spawnWheel(this.physics, cx + 38, cy + 16, {
      radius: 21,
      motorSpeed: 10.5,
      motorTorque: 48,
      role: 'rover',
      collisionGroup: grp,
    });
    this.physics.addConstraint({
      type: 'pin',
      bodyA: chassis,
      bodyB: wLeft,
      worldA: { x: cx - 38, y: cy + 16 },
      role: 'rover',
    });
    this.physics.addConstraint({
      type: 'pin',
      bodyA: chassis,
      bodyB: wRight,
      worldA: { x: cx + 38, y: cy + 16 },
      role: 'rover',
    });
    // Cargo crate bolted firmly onto the rover bed (2 pins + same collision group)
    const cargo = spawnCrate(this.physics, cx - 8, cy - 26, {
      size: 34,
      role: 'rover',
    });
    cargo.collisionGroup = grp;
    this.physics.addConstraint({
      type: 'pin',
      bodyA: chassis,
      bodyB: cargo,
      worldA: { x: cx - 20, y: cy - 9 },
      role: 'rover',
    });
    this.physics.addConstraint({
      type: 'pin',
      bodyA: chassis,
      bodyB: cargo,
      worldA: { x: cx + 4, y: cy - 9 },
      role: 'rover',
    });
    this.roverBody = chassis;
    return chassis;
  }

  buildStarterTrussBridge(leftX, rightX, gY) {
    const span = rightX - leftX;
    const x0 = leftX - 8;
    const x1 = leftX + span * 0.33;
    const x2 = leftX + span * 0.67;
    const x3 = rightX + 8;
    const deckY = gY + 6;
    const topY = gY - 122;

    // Roadway deck segments
    const d1 = spawnBeam(this.physics, x0, deckY, x1, deckY, 'wood');
    const d2 = spawnBeam(this.physics, x1, deckY, x2, deckY, 'steel');
    const d3 = spawnBeam(this.physics, x2, deckY, x3, deckY, 'wood');

    // Rigid triangulated truss superstructure behind roadway lane
    const sL = spawnBeam(this.physics, x0, deckY, x1, topY, 'wood', { isTrussStrut: true });
    const p1 = spawnBeam(this.physics, x1, deckY, x1, topY, 'wood', { isTrussStrut: true });
    const diag1 = spawnBeam(this.physics, x1, deckY, x2, topY, 'wood', { isTrussStrut: true });
    const diag2 = spawnBeam(this.physics, x2, deckY, x1, topY, 'wood', { isTrussStrut: true });
    const p2 = spawnBeam(this.physics, x2, deckY, x2, topY, 'wood', { isTrussStrut: true });
    const sR = spawnBeam(this.physics, x3, deckY, x2, topY, 'wood', { isTrussStrut: true });
    const top = spawnBeam(this.physics, x1, topY, x2, topY, 'steel', { isTrussStrut: true });

    // Grounded bank pins
    this.physics.addConstraint({ type: 'pin', bodyA: d1, worldA: { x: x0, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: sL, worldA: { x: x0, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: d3, worldA: { x: x3, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: sR, worldA: { x: x3, y: deckY } });

    // Lower deck nodes
    this.physics.addConstraint({ type: 'pin', bodyA: d1, bodyB: d2, worldA: { x: x1, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: d2, bodyB: d3, worldA: { x: x2, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: d1, bodyB: p1, worldA: { x: x1, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: d2, bodyB: diag1, worldA: { x: x1, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: d2, bodyB: p2, worldA: { x: x2, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: d3, bodyB: diag2, worldA: { x: x2, y: deckY } });

    // Upper truss nodes (rigid triangles!)
    this.physics.addConstraint({ type: 'pin', bodyA: sL, bodyB: p1, worldA: { x: x1, y: topY } });
    this.physics.addConstraint({ type: 'pin', bodyA: p1, bodyB: top, worldA: { x: x1, y: topY } });
    this.physics.addConstraint({ type: 'pin', bodyA: diag2, bodyB: top, worldA: { x: x1, y: topY } });
    this.physics.addConstraint({ type: 'pin', bodyA: sR, bodyB: p2, worldA: { x: x2, y: topY } });
    this.physics.addConstraint({ type: 'pin', bodyA: p2, bodyB: top, worldA: { x: x2, y: topY } });
    this.physics.addConstraint({ type: 'pin', bodyA: diag1, bodyB: top, worldA: { x: x2, y: topY } });

    // Guy ropes to canyon banks
    this.physics.addConstraint({
      type: 'rope',
      bodyA: top,
      worldA: { x: x1, y: topY },
      worldB: { x: leftX - 42, y: gY - 6 },
    });
    this.physics.addConstraint({
      type: 'rope',
      bodyA: top,
      worldA: { x: x2, y: topY },
      worldB: { x: rightX + 42, y: gY - 6 },
    });

    // Under-deck shock springs
    this.physics.addConstraint({
      type: 'spring',
      bodyA: d1,
      worldA: { x: x1 - 14, y: deckY + 6 },
      worldB: { x: leftX - 2, y: gY + 46 },
      stiffness: 24,
    });
    this.physics.addConstraint({
      type: 'spring',
      bodyA: d3,
      worldA: { x: x2 + 14, y: deckY + 6 },
      worldB: { x: rightX + 2, y: gY + 46 },
      stiffness: 24,
    });

    return { d1, d2, d3, p1, p2, top, x1, x2, topY };
  }

  buildLoadTestBridge(leftX, rightX, gY) {
    const span = rightX - leftX;
    const x0 = leftX - 10;
    const x1 = leftX + span * 0.28;
    const x2 = leftX + span * 0.72;
    const x3 = rightX + 10;
    const midX = (x1 + x2) * 0.5;
    const deckY = gY - 6;
    const topY = gY - 128;

    // Reinforced steel roadway deck
    const d1 = spawnBeam(this.physics, x0, deckY, x1, deckY, 'steel');
    const d2 = spawnBeam(this.physics, x1, deckY, x2, deckY, 'steel');
    const d3 = spawnBeam(this.physics, x2, deckY, x3, deckY, 'steel');

    // Triangulated Pratt truss superstructure behind payload lane
    const sL = spawnBeam(this.physics, x0, deckY, x1, topY, 'wood', { isTrussStrut: true });
    const p1 = spawnBeam(this.physics, x1, deckY, x1, topY, 'wood', { isTrussStrut: true });
    const diagL = spawnBeam(this.physics, x1, topY, midX, deckY, 'wood', { isTrussStrut: true });
    const diagR = spawnBeam(this.physics, x2, topY, midX, deckY, 'wood', { isTrussStrut: true });
    const p2 = spawnBeam(this.physics, x2, deckY, x2, topY, 'wood', { isTrussStrut: true });
    const sR = spawnBeam(this.physics, x3, deckY, x2, topY, 'wood', { isTrussStrut: true });
    const top = spawnBeam(this.physics, x1, topY, x2, topY, 'steel', { isTrussStrut: true });

    // Vulcanized rubber deck shock cushion in center span
    const pad = spawnBeam(this.physics, x1 + 22, deckY - 16, x2 - 22, deckY - 16, 'rubber');

    // Bank anchors
    this.physics.addConstraint({ type: 'pin', bodyA: d1, worldA: { x: x0, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: sL, worldA: { x: x0, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: d3, worldA: { x: x3, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: sR, worldA: { x: x3, y: deckY } });

    // Lower deck joints
    this.physics.addConstraint({ type: 'pin', bodyA: d1, bodyB: d2, worldA: { x: x1, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: d2, bodyB: d3, worldA: { x: x2, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: d1, bodyB: p1, worldA: { x: x1, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: d3, bodyB: p2, worldA: { x: x2, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: d2, bodyB: diagL, worldA: { x: midX, y: deckY } });
    this.physics.addConstraint({ type: 'pin', bodyA: d2, bodyB: diagR, worldA: { x: midX, y: deckY } });

    // Upper truss joints
    this.physics.addConstraint({ type: 'pin', bodyA: sL, bodyB: p1, worldA: { x: x1, y: topY } });
    this.physics.addConstraint({ type: 'pin', bodyA: p1, bodyB: top, worldA: { x: x1, y: topY } });
    this.physics.addConstraint({ type: 'pin', bodyA: diagL, bodyB: top, worldA: { x: x1, y: topY } });
    this.physics.addConstraint({ type: 'pin', bodyA: sR, bodyB: p2, worldA: { x: x2, y: topY } });
    this.physics.addConstraint({ type: 'pin', bodyA: p2, bodyB: top, worldA: { x: x2, y: topY } });
    this.physics.addConstraint({ type: 'pin', bodyA: diagR, bodyB: top, worldA: { x: x2, y: topY } });

    // Bolt rubber bumper cushion to center steel deck
    this.physics.addConstraint({ type: 'pin', bodyA: d2, bodyB: pad, worldA: { x: x1 + 32, y: deckY - 8 } });
    this.physics.addConstraint({ type: 'pin', bodyA: d2, bodyB: pad, worldA: { x: x2 - 32, y: deckY - 8 } });

    // Twin buoyant lift balloons assisting the heavy bridge truss
    const b1 = spawnBalloon(this.physics, x1 + 22, topY - 78, { colorIdx: 0, liftForce: 2250 });
    const b2 = spawnBalloon(this.physics, x2 - 22, topY - 78, { colorIdx: 1, liftForce: 2250 });
    this.physics.addConstraint({
      type: 'rope',
      bodyA: b1,
      bodyB: top,
      worldA: { x: x1 + 22, y: topY - 52 },
      worldB: { x: x1 + 22, y: topY },
      length: 52,
    });
    this.physics.addConstraint({
      type: 'rope',
      bodyA: b2,
      bodyB: top,
      worldA: { x: x2 - 22, y: topY - 52 },
      worldB: { x: x2 - 22, y: topY },
      length: 52,
    });

    // Cables & under-deck springs
    this.physics.addConstraint({ type: 'rope', bodyA: top, worldA: { x: x1, y: topY }, worldB: { x: leftX - 38, y: gY - 8 } });
    this.physics.addConstraint({ type: 'rope', bodyA: top, worldA: { x: x2, y: topY }, worldB: { x: rightX + 38, y: gY - 8 } });
    this.physics.addConstraint({ type: 'spring', bodyA: d1, worldA: { x: x1 - 12, y: deckY + 6 }, worldB: { x: leftX - 4, y: gY + 46 }, stiffness: 28 });
    this.physics.addConstraint({ type: 'spring', bodyA: d3, worldA: { x: x2 + 12, y: deckY + 6 }, worldB: { x: rightX + 4, y: gY + 46 }, stiffness: 28 });
  }

  buildStarterQuakeTower(cx, gY) {
    // Base rubber shock pads + steel & wood braced tower
    const rL = spawnBeam(this.physics, cx - 105, gY - 10, cx - 35, gY - 10, 'rubber');
    const rR = spawnBeam(this.physics, cx + 35, gY - 10, cx + 105, gY - 10, 'rubber');

    const p1 = spawnBeam(this.physics, cx - 72, gY - 18, cx - 60, gY - 135, 'steel');
    const p2 = spawnBeam(this.physics, cx + 72, gY - 18, cx + 60, gY - 135, 'steel');
    const deck1 = spawnBeam(this.physics, cx - 80, gY - 138, cx + 80, gY - 138, 'wood');

    const p3 = spawnBeam(this.physics, cx - 50, gY - 146, cx - 36, gY - 255, 'wood');
    const p4 = spawnBeam(this.physics, cx + 50, gY - 146, cx + 36, gY - 255, 'wood');
    const deck2 = spawnBeam(this.physics, cx - 56, gY - 258, cx + 56, gY - 258, 'steel');

    spawnCrate(this.physics, cx, gY - 284, { size: 36 });

    this.physics.addConstraint({ type: 'pin', bodyA: rL, bodyB: p1, worldA: { x: cx - 72, y: gY - 18 } });
    this.physics.addConstraint({ type: 'pin', bodyA: rR, bodyB: p2, worldA: { x: cx + 72, y: gY - 18 } });
    this.physics.addConstraint({ type: 'pin', bodyA: p1, bodyB: deck1, worldA: { x: cx - 60, y: gY - 138 } });
    this.physics.addConstraint({ type: 'pin', bodyA: p2, bodyB: deck1, worldA: { x: cx + 60, y: gY - 138 } });
    this.physics.addConstraint({ type: 'pin', bodyA: deck1, bodyB: p3, worldA: { x: cx - 50, y: gY - 146 } });
    this.physics.addConstraint({ type: 'pin', bodyA: deck1, bodyB: p4, worldA: { x: cx + 50, y: gY - 146 } });
    this.physics.addConstraint({ type: 'pin', bodyA: p3, bodyB: deck2, worldA: { x: cx - 36, y: gY - 258 } });
    this.physics.addConstraint({ type: 'pin', bodyA: p4, bodyB: deck2, worldA: { x: cx + 36, y: gY - 258 } });
    this.physics.addConstraint({ type: 'spring', bodyA: p1, bodyB: p2, worldA: { x: cx - 66, y: gY - 76 }, worldB: { x: cx + 66, y: gY - 76 }, stiffness: 18 });
  }

  buildDemolitionFortress(cx, gY) {
    const parts = [];
    // Ground floor: wood + ice + steel columns
    parts.push(spawnBeam(this.physics, cx - 125, gY - 2, cx - 125, gY - 118, 'wood', { role: 'target' }));
    parts.push(spawnBeam(this.physics, cx - 25, gY - 2, cx - 25, gY - 118, 'ice', { role: 'target' }));
    parts.push(spawnBeam(this.physics, cx + 65, gY - 2, cx + 65, gY - 118, 'wood', { role: 'target' }));
    parts.push(spawnBeam(this.physics, cx + 150, gY - 2, cx + 150, gY - 118, 'steel', { role: 'target' }));

    parts.push(spawnCrate(this.physics, cx - 75, gY - 22, { role: 'target' }));
    parts.push(spawnIceCube(this.physics, cx + 20, gY - 21, { role: 'target' }));
    parts.push(spawnCrate(this.physics, cx + 108, gY - 22, { role: 'target' }));

    // Mid steel lintel
    parts.push(spawnBeam(this.physics, cx - 140, gY - 128, cx + 15, gY - 128, 'steel', { role: 'target' }));
    parts.push(spawnBeam(this.physics, cx + 18, gY - 128, cx + 165, gY - 128, 'wood', { role: 'target' }));

    // Second story with rubber bumper & ice pillars
    parts.push(spawnBeam(this.physics, cx - 95, gY - 138, cx - 95, gY - 236, 'wood', { role: 'target' }));
    parts.push(spawnBeam(this.physics, cx + 15, gY - 138, cx + 15, gY - 236, 'ice', { role: 'target' }));
    parts.push(spawnBeam(this.physics, cx + 115, gY - 138, cx + 115, gY - 236, 'wood', { role: 'target' }));
    parts.push(spawnCrate(this.physics, cx - 40, gY - 158, { role: 'target' }));
    parts.push(spawnBeam(this.physics, cx + 40, gY - 150, cx + 92, gY - 150, 'rubber', { role: 'target' }));

    // Roof + capstone
    parts.push(spawnBeam(this.physics, cx - 115, gY - 246, cx + 135, gY - 246, 'wood', { role: 'target' }));
    parts.push(spawnCrate(this.physics, cx + 10, gY - 275, { role: 'target' }));
    parts.push(spawnCannonball(this.physics, cx - 50, gY - 272, { role: 'target', mass: 3.0 }));

    this.fortressInitialCount = parts.length;
  }

  buildTargetCitadel(cx, gY) {
    // 3 Golden Target Cores protected by mixed materials + volatile chain bomb
    spawnBeam(this.physics, cx - 155, gY - 2, cx - 155, gY - 114, 'wood', { role: 'target' });
    spawnBeam(this.physics, cx - 55, gY - 2, cx - 55, gY - 114, 'ice', { role: 'target' });
    spawnBeam(this.physics, cx + 45, gY - 2, cx + 45, gY - 114, 'wood', { role: 'target' });
    spawnBeam(this.physics, cx + 145, gY - 2, cx + 145, gY - 114, 'steel', { role: 'target' });

    // Lower deck slabs
    spawnBeam(this.physics, cx - 170, gY - 124, cx - 35, gY - 124, 'steel', { role: 'target' });
    spawnBeam(this.physics, cx - 25, gY - 124, cx + 160, gY - 124, 'wood', { role: 'target' });

    // Target 1 (lower left chamber) + explosive barrel nearby
    const t1 = spawnTargetCore(this.physics, cx - 105, gY - 22);
    spawnBomb(this.physics, cx - 6, gY - 20, { fuseTimer: 0, blastRadius: 155, role: 'target' });
    // Target 2 (lower right chamber)
    const t2 = spawnTargetCore(this.physics, cx + 95, gY - 22);

    // Upper tower & Target 3
    spawnBeam(this.physics, cx - 80, gY - 134, cx - 80, gY - 232, 'ice', { role: 'target' });
    spawnBeam(this.physics, cx + 50, gY - 134, cx + 50, gY - 232, 'wood', { role: 'target' });
    spawnBeam(this.physics, cx - 96, gY - 242, cx + 66, gY - 242, 'wood', { role: 'target' });
    const t3 = spawnTargetCore(this.physics, cx - 15, gY - 154);

    // Rubber angled deflector shield on top
    spawnBeam(this.physics, cx - 60, gY - 270, cx + 30, gY - 270, 'rubber', { role: 'target' });

    this.targetInitialPositions = [t1, t2, t3].map((t) => ({
      id: t.id,
      x: t.x,
      y: t.y,
    }));
  }

  buildSandboxContraption(cx, gY) {
    // Fun hybrid contraption: motorized gear-driven cart with fan, balloons, spring & ice ramp!
    const grp = 202;
    const deck = spawnBeam(this.physics, cx - 110, gY - 56, cx + 110, gY - 56, 'steel', { collisionGroup: grp });
    const w1 = spawnWheel(this.physics, cx - 78, gY - 34, { radius: 22, motorSpeed: 5.8, collisionGroup: grp });
    const w2 = spawnWheel(this.physics, cx, gY - 34, { radius: 22, motorSpeed: 5.8, collisionGroup: grp });
    const w3 = spawnWheel(this.physics, cx + 78, gY - 34, { radius: 22, motorSpeed: 5.8, collisionGroup: grp });

    this.physics.addConstraint({ type: 'pin', bodyA: deck, bodyB: w1, worldA: { x: cx - 78, y: gY - 34 } });
    this.physics.addConstraint({ type: 'pin', bodyA: deck, bodyB: w2, worldA: { x: cx, y: gY - 34 } });
    this.physics.addConstraint({ type: 'pin', bodyA: deck, bodyB: w3, worldA: { x: cx + 78, y: gY - 34 } });

    // Mast + interlocking clockwork gears
    const mast = spawnBeam(this.physics, cx - 44, gY - 62, cx - 44, gY - 200, 'wood', { collisionGroup: grp });
    const boom = spawnBeam(this.physics, cx - 48, gY - 196, cx + 112, gY - 220, 'wood', { collisionGroup: grp });
    this.physics.addConstraint({ type: 'pin', bodyA: deck, bodyB: mast, worldA: { x: cx - 44, y: gY - 62 } });
    this.physics.addConstraint({ type: 'pin', bodyA: mast, bodyB: boom, worldA: { x: cx - 44, y: gY - 196 } });

    const g1 = spawnGear(this.physics, cx - 44, gY - 112, { radius: 26, drive: 4.5, collisionGroup: grp });
    const g2 = spawnGear(this.physics, cx + 8, gY - 112, { radius: 22, drive: 0, collisionGroup: grp });
    this.physics.addConstraint({ type: 'pin', bodyA: mast, bodyB: g1, worldA: { x: cx - 44, y: gY - 112 } });
    this.physics.addConstraint({ type: 'pin', bodyA: deck, bodyB: g2, worldA: { x: cx + 8, y: gY - 112 } });

    // Mounted thruster fan pushing right
    const fan = spawnFan(this.physics, cx - 96, gY - 94, 0, { collisionGroup: grp });
    this.physics.addConstraint({ type: 'pin', bodyA: deck, bodyB: fan, worldA: { x: cx - 96, y: gY - 62 } });
    this.physics.addConstraint({ type: 'pin', bodyA: mast, bodyB: fan, worldA: { x: cx - 78, y: gY - 94 } });

    // Spring + dangling iron ball + balloon lift on crane boom
    const ball = spawnCannonball(this.physics, cx + 86, gY - 122, { role: 'build', mass: 2.2 });
    this.physics.addConstraint({ type: 'rope', bodyA: boom, bodyB: ball, worldA: { x: cx + 86, y: gY - 214 }, worldB: { x: cx + 86, y: gY - 138 } });
    this.physics.addConstraint({ type: 'spring', bodyA: deck, bodyB: boom, worldA: { x: cx + 52, y: gY - 62 }, worldB: { x: cx + 52, y: gY - 208 }, stiffness: 18 });

    const bal = spawnBalloon(this.physics, cx + 114, gY - 285, { colorIdx: 2, liftForce: 1900 });
    this.physics.addConstraint({ type: 'rope', bodyA: bal, bodyB: boom, worldA: { x: cx + 114, y: gY - 260 }, worldB: { x: cx + 106, y: gY - 218 } });

    // Ahead on workshop floor: ice slide ramp + rubber bumper + crate stack + bomb
    spawnBeam(this.physics, 830, gY - 14, 965, gY - 58, 'ice', { isStatic: false });
    spawnBeam(this.physics, 995, gY - 22, 1085, gY - 22, 'rubber');
    spawnCrate(this.physics, 1040, gY - 54);
    spawnBomb(this.physics, 1040, gY - 96, { fuseTimer: 0 });
  }

  // Deep snapshot of bodies & constraints for lossless BUILD -> PLAY -> RESET
  captureSnapshot() {
    const idMap = new Map();
    const bodies = this.physics.bodies.map((b, i) => {
      idMap.set(b.id, i);
      return {
        ...b,
        noCollideWith: Array.from(b.noCollideWith),
        trail: [],
      };
    });
    const constraints = this.physics.constraints.map((c) => ({
      ...c,
      bodyAIndex: c.bodyA ? idMap.get(c.bodyA.id) : -1,
      bodyBIndex: c.bodyB ? idMap.get(c.bodyB.id) : -1,
    }));
    this.buildSnapshot = {
      bodies,
      constraints,
      nextId: this.physics.nextId,
      roverIndex: this.roverBody ? idMap.get(this.roverBody.id) : -1,
      loadDropQueue: this.loadDropQueue.map((item) => ({ ...item })),
    };
  }

  restoreSnapshot() {
    if (!this.buildSnapshot) return;
    this.physics.reset();
    this.clearEffects();
    this.shotsFired = 0;

    const snap = this.buildSnapshot;
    const restoredBodies = snap.bodies.map((b) => ({
      ...b,
      noCollideWith: new Set(b.noCollideWith),
      trail: [],
    }));
    this.physics.bodies = restoredBodies;
    this.physics.nextId = snap.nextId;

    this.physics.constraints = snap.constraints.map((c) => {
      const copy = { ...c };
      copy.bodyA = c.bodyAIndex >= 0 ? restoredBodies[c.bodyAIndex] : null;
      copy.bodyB = c.bodyBIndex >= 0 ? restoredBodies[c.bodyBIndex] : null;
      delete copy.bodyAIndex;
      delete copy.bodyBIndex;
      return copy;
    });

    this.roverBody = snap.roverIndex >= 0 ? restoredBodies[snap.roverIndex] : null;
    this.loadDropQueue = snap.loadDropQueue.map((item) => ({ ...item }));
    this.loadDropTimer = 0.45;
  }

  step(dt, isPlaying) {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    if (isPlaying) {
      // Load test crane dropper
      if (this.mode === 'loadtest' && this.loadDropQueue.length > 0) {
        this.loadDropTimer -= dt;
        if (this.loadDropTimer <= 0) {
          const item = this.loadDropQueue.shift();
          this.dropLoadTestItem(item);
          this.loadDropTimer = 1.15;
        }
      }
      this.physics.step(dt);
    }

    this.updateEffects(dt);
  }

  dropLoadTestItem(item) {
    const x = (this.craneX || 630) + item.dx;
    const y = VIEWPORT.groundY - 195;
    if (item.type === 'crate') {
      spawnCrate(this.physics, x, y, { isPayload: true, payloadTons: item.tons, role: 'payload' });
    } else if (item.type === 'bowling') {
      spawnBowlingBall(this.physics, x, y, { isPayload: true, payloadTons: item.tons, role: 'payload' });
    } else {
      spawnIronWeight(this.physics, x, y, item.tons);
    }
  }

  spawnImpactParticles(x, y, material, intensity) {
    const mat = MATERIALS[material] || MATERIALS.wood;
    const count = Math.min(14, Math.floor(4 + intensity * 11));
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 320) break;
      const a = this.rng.range(0, Math.PI * 2);
      const spd = this.rng.range(40, 175) * (0.5 + intensity);
      const kind =
        material === 'steel' || material === 'iron' || material === 'gear'
          ? 'spark'
          : material === 'ice'
          ? 'shard'
          : material === 'rubber'
          ? 'ring'
          : 'dust';
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        size: kind === 'dust' ? this.rng.range(5, 11) : this.rng.range(2.5, 5.5),
        angle: this.rng.range(0, Math.PI * 2),
        spin: this.rng.range(-8, 8),
        life: this.rng.range(0.28, 0.62),
        maxLife: 0.62,
        color: kind === 'dust' ? '#e7dcc8' : mat.particleColor,
        kind,
      });
    }
    if (material === 'rubber' && intensity > 0.22) {
      this.shockwaves.push({
        x,
        y,
        r: 8,
        maxR: 38 + intensity * 24,
        life: 0.28,
        maxLife: 0.28,
        color: '#fb923c',
        width: 3,
      });
    }
  }

  spawnShatterFX(body) {
    const mat = MATERIALS[body.material] || MATERIALS.ice;
    const count = body.material === 'ice' ? 18 : 10;
    for (let i = 0; i < count; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const spd = this.rng.range(70, 260);
      this.particles.push({
        x: body.x + this.rng.range(-12, 12),
        y: body.y + this.rng.range(-12, 12),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 65,
        size: this.rng.range(4, 9),
        angle: this.rng.range(0, Math.PI * 2),
        spin: this.rng.range(-12, 12),
        life: this.rng.range(0.45, 0.85),
        maxLife: 0.85,
        color: mat.particleColor,
        kind: body.material === 'ice' ? 'shard' : 'splinter',
      });
    }
  }

  spawnExplosionFX(x, y, radius) {
    // Expanding shockwave + glowing blast boundary
    this.shockwaves.push({
      x,
      y,
      r: 14,
      maxR: radius * 1.12,
      life: 0.48,
      maxLife: 0.48,
      color: '#fb923c',
      fill: 'rgba(251, 146, 60, 0.16)',
      width: 6,
    });
    this.shockwaves.push({
      x,
      y,
      r: 6,
      maxR: radius * 0.72,
      life: 0.3,
      maxLife: 0.3,
      color: '#fef08a',
      fill: 'rgba(254, 240, 138, 0.28)',
      width: 4,
    });

    // Billowing smoke + fireballs + glowing embers + flying splinters
    for (let i = 0; i < 36; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const spd = this.rng.range(60, 360);
      const roll = this.rng.next();
      const kind = roll < 0.35 ? 'smoke' : roll < 0.65 ? 'fire' : roll < 0.85 ? 'spark' : 'splinter';
      this.particles.push({
        x: x + Math.cos(a) * this.rng.range(0, 18),
        y: y + Math.sin(a) * this.rng.range(0, 18),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 50,
        size: kind === 'smoke' ? this.rng.range(16, 30) : kind === 'fire' ? this.rng.range(10, 22) : this.rng.range(4, 8),
        angle: this.rng.range(0, Math.PI * 2),
        spin: this.rng.range(-10, 10),
        life: kind === 'smoke' ? this.rng.range(0.55, 1.05) : this.rng.range(0.32, 0.72),
        maxLife: kind === 'smoke' ? 1.05 : 0.72,
        color:
          kind === 'smoke'
            ? '#475569'
            : kind === 'fire'
            ? this.rng.pick(['#fef08a', '#fb923c', '#ef4444'])
            : kind === 'spark'
            ? '#fde047'
            : '#c98842',
        kind,
      });
    }
  }

  spawnConfetti(x, y, count = 42) {
    const colors = ['#facc15', '#34d399', '#38bdf8', '#fb7185', '#f97316', '#a78bfa'];
    for (let i = 0; i < count; i++) {
      this.confetti.push({
        x: x + this.rng.range(-40, 40),
        y: y + this.rng.range(-25, 25),
        vx: this.rng.range(-160, 160),
        vy: this.rng.range(-260, -70),
        size: this.rng.range(5, 9),
        angle: this.rng.range(0, Math.PI * 2),
        spin: this.rng.range(-10, 10),
        color: colors[i % colors.length],
        life: this.rng.range(1.4, 2.6),
      });
    }
  }

  updateEffects(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') {
        p.vy -= 42 * dt;
        p.vx *= 0.96;
        p.size += 12 * dt;
      } else if (p.kind === 'fire') {
        p.vy -= 55 * dt;
        p.vx *= 0.94;
      } else {
        p.vy += 420 * dt;
        p.angle = (p.angle || 0) + (p.spin || 0) * dt;
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - sw.life / sw.maxLife;
      sw.r = 10 + (sw.maxR - 10) * (1 - Math.pow(1 - prog, 2.2));
    }

    for (let i = this.windStreaks.length - 1; i >= 0; i--) {
      const ws = this.windStreaks[i];
      ws.life -= dt;
      if (ws.life <= 0) {
        this.windStreaks.splice(i, 1);
        continue;
      }
      ws.x += ws.vx * dt;
      ws.y += ws.vy * dt;
    }

    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.confetti.splice(i, 1);
        continue;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 290 * dt;
      c.vx *= 0.985;
      c.angle += c.spin * dt;
    }
  }

  getBuiltPartCount() {
    return this.physics.bodies.filter((b) => b.role === 'build').length;
  }

  findBodyAt(x, y, margin = 8) {
    for (let i = this.physics.bodies.length - 1; i >= 0; i--) {
      const b = this.physics.bodies[i];
      if (b.kind === 'terrain') continue;
      if (b.shape === 'circle') {
        if (Math.hypot(x - b.x, y - b.y) <= b.r + margin) return b;
      } else {
        const dx = x - b.x;
        const dy = y - b.y;
        const c = Math.cos(-b.angle);
        const s = Math.sin(-b.angle);
        const lx = dx * c - dy * s;
        const ly = dx * s + dy * c;
        if (Math.abs(lx) <= b.w * 0.5 + margin && Math.abs(ly) <= b.h * 0.5 + margin) {
          return b;
        }
      }
    }
    return null;
  }
}
