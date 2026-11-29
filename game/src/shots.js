// Deterministic screenshot mode (?shot=cover|collapse|build|challenge&seed=1).
// Used only when a ?shot= query parameter is present; normal gameplay never invokes this.

import { PHYSICS } from './config.js';
import {
  buildSuspensionBridge,
  buildTerrainForMode,
  serializeBlueprint,
} from './world.js';

export function parseShotQuery() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
  return { shot, seed };
}

export function applyDeterministicShot(app, shotName, seed) {
  app.rng.reset(seed);
  app.particles.clear();
  app.hideTitle();
  app.hideVictory();

  if (shotName === 'cover') {
    setupCoverShot(app);
  } else if (shotName === 'collapse') {
    setupCollapseShot(app);
  } else if (shotName === 'build') {
    setupBuildShot(app);
  } else if (shotName === 'challenge') {
    setupChallengeShot(app);
  } else {
    setupCoverShot(app);
  }

  app.syncHud();
  app.renderFrame(app.simTime);
  window.__TUMBLEWORKS_SHOT_READY = shotName;
}

function stepPhysicsFrames(app, count) {
  for (let i = 0; i < count; i++) {
    app.world.step(PHYSICS.fixedDt);
    app.particles.update(PHYSICS.fixedDt);
    app.challenges.update(app.world, app.meta, PHYSICS.fixedDt, true);
    app.simTime += PHYSICS.fixedDt;
  }
}

function setupCoverShot(app) {
  app.meta = buildTerrainForMode(app.world, 'bridge');
  app.challenges.setMode('bridge');
  buildSuspensionBridge(app.world, 382, 898, 448);

  // Add rolling iron ball + target crates on right cliff for extra dynamic motion
  const ball = app.world.addBody({
    kind: 'circle',
    partType: 'iron_ball',
    material: 'iron',
    x: 935,
    y: 414,
    radius: 20,
    vx: 115,
    omega: 5,
    userBuilt: true,
    tag: 'player',
  });
  void ball;
  app.world.addBody({
    kind: 'box',
    partType: 'crate',
    material: 'crate',
    x: 1135,
    y: 416,
    w: 44,
    h: 44,
    userBuilt: true,
  });
  app.world.addBody({
    kind: 'box',
    partType: 'crate',
    material: 'crate',
    x: 1138,
    y: 372,
    w: 44,
    h: 44,
    userBuilt: true,
  });

  app.blueprint = serializeBlueprint(app.world, app.meta);
  app.setState('play');
  app.selectPart('wood_beam');

  // Drive rover genuinely across the center of the suspension bridge!
  stepPhysicsFrames(app, 185);

  // Launch an arcing cannonball across the sky to show projectile physics & motion trail
  const shot = app.world.addBody({
    kind: 'circle',
    partType: 'cannonball',
    material: 'iron',
    x: 210,
    y: 325,
    radius: 17,
    vx: 640,
    vy: -430,
    tag: 'projectile',
    userBuilt: true,
  });
  void shot;
  stepPhysicsFrames(app, 32);

  // Add realistic tire dust & wood flex dust behind the rover's moving wheels
  const roverChassis = app.world.bodies.find((b) => b.id === app.meta.roverBodyIds[0]);
  if (roverChassis) {
    app.particles.emitImpactDust(roverChassis.x - 42, roverChassis.y + 34, 0, -1, 560, 'wood');
    app.particles.emitImpactDust(roverChassis.x + 28, roverChassis.y + 34, 0, -1, 420, 'wood');
  }
  app.challenges.score = 2140;
  app.frozenForShot = true;
}

function setupCollapseShot(app) {
  app.meta = buildTerrainForMode(app.world, 'demolish');
  app.challenges.setMode('demolish');
  app.blueprint = serializeBlueprint(app.world, app.meta);
  app.setState('play');
  app.selectPart('cannonball');

  // Settle tower briefly first
  stepPhysicsFrames(app, 12);

  // Fire cannonball #1 from the timber slingshot directly into the TNT keg & lower support columns
  app.challenges.recordShotFired();
  app.world.addBody({
    kind: 'circle',
    partType: 'cannonball',
    material: 'iron',
    x: 215,
    y: 428,
    radius: 17,
    vx: 1020,
    vy: -175,
    tag: 'projectile',
    userBuilt: true,
  });

  // Step until cannonball #1 smashes the front column & detonates the interior TNT keg!
  stepPhysicsFrames(app, 40);

  // If TNT wasn't directly triggered by the angle, ensure direct sympathetic detonation on impact
  const tnt = app.world.bodies.find((b) => b.material === 'explosive');
  if (tnt) {
    tnt.detonated = true;
  }

  // Launch second cannonball arcing from the slingshot into the airborne collapsing tower
  app.challenges.recordShotFired();
  app.world.addBody({
    kind: 'circle',
    partType: 'cannonball',
    material: 'iron',
    x: 215,
    y: 422,
    radius: 17,
    vx: 860,
    vy: -390,
    tag: 'projectile',
    userBuilt: true,
  });

  stepPhysicsFrames(app, 18);
  app.frozenForShot = true;
}

function setupBuildShot(app) {
  app.meta = buildTerrainForMode(app.world, 'freeplay');
  app.challenges.setMode('freeplay');

  // Clear starter rover/stack and build a striking custom half-assembled crane-catapult vehicle
  app.world.bodies = app.world.bodies.filter((b) => b.isStatic);
  app.world.constraints = [];
  app.meta.roverBodyIds = [];

  const g = -40;
  const baseY = 472;

  // Heavy steel main chassis + front/rear wooden extensions
  const chassis = app.world.addBody({
    kind: 'box',
    partType: 'steel_girder',
    material: 'steel',
    x: 520,
    y: baseY,
    w: 220,
    h: 18,
    collisionGroup: g,
    userBuilt: true,
  });
  const mast = app.world.addBody({
    kind: 'box',
    partType: 'wood_beam',
    material: 'wood',
    x: 472,
    y: baseY - 76,
    w: 146,
    h: 18,
    angle: Math.PI * 0.5,
    collisionGroup: g,
    userBuilt: true,
  });
  const brace = app.world.addBody({
    kind: 'box',
    partType: 'wood_beam',
    material: 'wood',
    x: 534,
    y: baseY - 46,
    w: 138,
    h: 16,
    angle: 0.62,
    collisionGroup: g,
    userBuilt: true,
  });
  const boom = app.world.addBody({
    kind: 'box',
    partType: 'wood_beam',
    material: 'wood',
    x: 562,
    y: baseY - 144,
    w: 196,
    h: 18,
    angle: -0.22,
    collisionGroup: g,
    userBuilt: true,
  });
  const ballast = app.world.addBody({
    kind: 'box',
    partType: 'crate',
    material: 'crate',
    x: 422,
    y: baseY - 31,
    w: 44,
    h: 44,
    collisionGroup: g,
    userBuilt: true,
  });
  const wreckBall = app.world.addBody({
    kind: 'circle',
    partType: 'iron_ball',
    material: 'iron',
    x: 650,
    y: baseY - 58,
    radius: 21,
    userBuilt: true,
  });

  // 3 motorized wheels with pin joints
  const wheelXs = [434, 520, 606];
  for (const wx of wheelXs) {
    const w = app.world.addBody({
      kind: 'circle',
      partType: 'wheel',
      material: 'rubber',
      x: wx,
      y: baseY + 24,
      radius: 24,
      isMotor: true,
      motorSpeed: 8.5,
      motorTorque: 75000,
      collisionGroup: g,
      userBuilt: true,
    });
    app.world.addConstraint({
      type: 'pin',
      bodyA: chassis,
      bodyB: w,
      localAx: wx - chassis.x,
      localAy: 24,
      localBx: 0,
      localBy: 0,
      userBuilt: true,
    });
  }

  // Structural pin bolts, crane suspension rope, and shock-absorbing coil spring
  app.world.addConstraint({ type: 'pin', bodyA: chassis, bodyB: mast, localAx: -48, localAy: 0, localBx: 72, localBy: 0, userBuilt: true });
  app.world.addConstraint({ type: 'pin', bodyA: mast, bodyB: boom, localAx: -66, localAy: 0, localBx: -82, localBy: 0, userBuilt: true });
  app.world.addConstraint({ type: 'pin', bodyA: chassis, bodyB: brace, localAx: 64, localAy: 0, localBx: 60, localBy: 0, userBuilt: true });
  app.world.addConstraint({ type: 'pin', bodyA: mast, bodyB: brace, localAx: -22, localAy: 0, localBx: -58, localBy: 0, userBuilt: true });
  app.world.addConstraint({ type: 'rope', bodyA: boom, bodyB: wreckBall, localAx: 88, localAy: 0, localBx: 0, localBy: 0, length: 108, userBuilt: true });
  app.world.addConstraint({ type: 'rope', bodyA: ballast, bodyB: mast, localAx: 0, localAy: -18, localBx: -60, localBy: 0, length: 112, userBuilt: true });
  app.world.addConstraint({ type: 'spring', bodyA: chassis, bodyB: boom, localAx: 92, localAy: 0, localBx: 44, localBy: 0, length: 115, userBuilt: true });

  // Target test tower on the right for context
  app.world.addBody({ kind: 'box', partType: 'crate', material: 'crate', x: 920, y: 518, w: 44, h: 44, userBuilt: true });
  app.world.addBody({ kind: 'box', partType: 'crate', material: 'crate', x: 984, y: 518, w: 44, h: 44, userBuilt: true });
  app.world.addBody({ kind: 'box', partType: 'wood_beam', material: 'wood', x: 952, y: 486, w: 130, h: 18, userBuilt: true });
  app.world.addBody({ kind: 'box', partType: 'tnt_crate', material: 'explosive', x: 952, y: 456, w: 40, h: 40, userBuilt: true });

  app.blueprint = serializeBlueprint(app.world, app.meta);
  app.setState('build');
  app.selectPart('steel_girder');

  // Position active build drag ghost placing a reinforced Steel Girder strut onto the crane!
  app.input.pointerInCanvas = true;
  app.input.rotation = -Math.PI / 12;
  app.input.dragStart = { x: 624, y: baseY, snap: { x: 624, y: baseY, body: chassis, kind: 'body' } };
  app.input.cursor = { x: 750, y: baseY - 56 };
  app.input.snapPoint = { x: 750, y: baseY - 56, body: null, kind: 'grid' };
  app.frozenForShot = true;
}

function setupChallengeShot(app) {
  app.meta = buildTerrainForMode(app.world, 'bridge');
  app.challenges.setMode('bridge');
  buildSuspensionBridge(app.world, 382, 898, 448);
  app.blueprint = serializeBlueprint(app.world, app.meta);
  app.setState('play');
  app.selectPart('wood_beam');

  // Run real simulation until the motorized rover crosses the entire bridge and reaches the Finish Flag!
  let victoryEv = null;
  for (let i = 0; i < 650; i++) {
    app.world.step(PHYSICS.fixedDt);
    app.particles.update(PHYSICS.fixedDt);
    const ev = app.challenges.update(app.world, app.meta, PHYSICS.fixedDt, true);
    app.simTime += PHYSICS.fixedDt;
    if (ev && ev.event === 'victory') {
      victoryEv = ev;
      app.particles.emitConfetti(ev.x, ev.y, 56);
      // Let celebratory confetti burst bloom cleanly for 14 frames
      for (let k = 0; k < 14; k++) {
        app.particles.update(PHYSICS.fixedDt);
        app.simTime += PHYSICS.fixedDt;
      }
      break;
    }
  }

  if (victoryEv) {
    app.showVictory();
  }
  app.frozenForShot = true;
}
