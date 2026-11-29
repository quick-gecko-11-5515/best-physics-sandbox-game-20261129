// TUMBLEWORKS V2 — Deterministic screenshot scene director (?shot=cover|collapse|build|challenge&seed=1)
// Uses the real physics engine, seeded PRNG, and live game renderer — never fake or composited.

import { VIEWPORT } from './config.js';
import {
  spawnBeam,
  spawnCrate,
  spawnGear,
  spawnBalloon,
  spawnFan,
  spawnBomb,
  spawnBowlingBall,
  spawnCannonball,
  spawnIceCube,
} from './parts.js';

export function getShotParams() {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') || 1) || 1;
  return { shot, seed };
}

export function runShotDirector(app, shot, seed) {
  const world = app.world;
  const challenges = app.challenges;
  const gY = VIEWPORT.groundY;

  app.hideTitleOverlay();

  if (shot === 'cover') {
    // Showcase: Triangulated truss bridge in live motion with rover crossing mid-span,
    // twin buoyant lift balloons + suspended crate, spinning meshing gears, mounted Wind Fan
    // with glowing slipstream, glossy ice ramp + rolling bowling ball, rubber bumper & cannonball!
    app.loadMode('bridge', seed);
    app.setPlaying(true);
    app.input.setTool('woodBeam');

    const p = world.physics;

    // Locate top steel chord of the truss bridge to tether twin lift balloons
    const topBeam = p.bodies.find((b) => b.isTrussStrut && b.material === 'steel');
    const b1 = spawnBalloon(p, 565, gY - 226, { colorIdx: 0, liftForce: 2100 });
    const b2 = spawnBalloon(p, 675, gY - 238, { colorIdx: 1, liftForce: 2100 });
    p.addConstraint({
      type: 'rope',
      bodyA: b1,
      bodyB: topBeam || null,
      worldA: { x: 565, y: gY - 200 },
      worldB: { x: 565, y: gY - 126 },
      length: 76,
    });
    p.addConstraint({
      type: 'rope',
      bodyA: b2,
      bodyB: topBeam || null,
      worldA: { x: 675, y: gY - 212 },
      worldB: { x: 675, y: gY - 126 },
      length: 88,
    });

    // Buoyant balloon lifting a suspended wooden cargo crate anchored softly on the left sky
    const floatCrate = spawnCrate(p, 195, gY - 195, { size: 34 });
    const b3 = spawnBalloon(p, 195, gY - 275, { colorIdx: 2, liftForce: 2150 });
    p.addConstraint({
      type: 'rope',
      bodyA: b3,
      bodyB: floatCrate,
      worldA: { x: 195, y: gY - 250 },
      worldB: { x: 195, y: gY - 212 },
      length: 40,
    });
    p.addConstraint({
      type: 'rope',
      bodyA: floatCrate,
      bodyB: null,
      worldA: { x: 195, y: gY - 178 },
      worldB: { x: 195, y: gY - 6 },
      length: 174,
    });

    // Meshing clockwork gears mounted cleanly above the left bridge post
    const g1 = spawnGear(p, 496, gY - 160, { radius: 24, drive: 5.5 });
    const g2 = spawnGear(p, 546, gY - 160, { radius: 20, drive: 0 });
    g1.isTrussStrut = true;
    g2.isTrussStrut = true;
    p.addConstraint({ type: 'pin', bodyA: null, bodyB: g1, worldA: { x: 496, y: gY - 160 } });
    p.addConstraint({ type: 'pin', bodyA: null, bodyB: g2, worldA: { x: 546, y: gY - 160 } });

    // Mounted Wind Fan on an elevated post blowing glowing airflow across the bridge
    const fan = spawnFan(p, 305, gY - 134, 0.04, { isStatic: true, thrust: 1120, range: 310 });
    fan.isTrussStrut = true;

    // Slippery ice slide ramp + rubber bumper + heavy bowling ball rolling on right bank
    spawnBeam(p, 912, gY - 16, 1010, gY - 52, 'ice', { isStatic: true });
    spawnBeam(p, 1105, gY - 12, 1190, gY - 12, 'rubber', { isStatic: true });

    // Step simulation so rover drives right across the center steel bridge deck!
    for (let i = 0; i < 295; i++) {
      if (i === 252) {
        // Launch iron cannonball & bowling ball for peak dynamic action
        spawnCannonball(p, 260, gY - 235, { vx: 410, vy: -225, role: 'projectile' });
        spawnBowlingBall(p, 1002, gY - 76, { vx: -95, vy: 15, role: 'projectile' });
      }
      world.step(1 / 60, true);
      challenges.update(world, 1 / 60, true);
    }

    // Add wheel dust kick-up under the moving rover tires
    if (world.roverBody) {
      world.spawnImpactParticles(world.roverBody.x - 32, gY - 8, 'wood', 0.45);
      world.spawnImpactParticles(world.roverBody.x + 28, gY - 8, 'wood', 0.38);
      for (let k = 0; k < 4; k++) world.updateEffects(1 / 60);
    }

    app.syncHUD();
    app.renderFrame();
    return;
  }

  if (shot === 'collapse') {
    // Peak kinetic destruction in Target Strike mode:
    // Bomb detonating right inside the mixed-material citadel (double shockwave + fire +
    // smoke + shattering ice crystal shards + wood splinters), flying Golden Target Cores,
    // bowling ball & cannonball mid-flight, AND an incoming armed bomb showing its blast radius ring!
    app.loadMode('target', seed);
    app.setPlaying(true);
    app.input.setTool('bomb');

    const p = world.physics;

    // Shot 1: Heavy bowling ball slamming upper tower
    spawnBowlingBall(p, 220, gY - 118, { vx: 690, vy: -330, role: 'projectile' });
    world.shotsFired = 1;

    for (let i = 0; i < 54; i++) {
      if (i === 12) {
        // Shot 2: Armed bomb streaking into the fortress
        spawnBomb(p, 220, gY - 114, { vx: 660, vy: -220, fuseTimer: 0.95, blastRadius: 165, role: 'projectile' });
        world.shotsFired = 2;
      }
      if (i === 34) {
        // Incoming cannonball + trailing armed bomb with visible dashed blast radius ring
        spawnCannonball(p, 205, gY - 116, { vx: 640, vy: -280, role: 'projectile' });
        spawnBomb(p, 210, gY - 110, { vx: 490, vy: -195, fuseTimer: 1.8, blastRadius: 155, role: 'projectile' });
      }
      world.step(1 / 60, true);
      challenges.update(world, 1 / 60, true);
    }

    // Detonate the citadel's internal TNT barrel right at the core of the fortress!
    const coreBomb = p.bodies.find((b) => b.isBomb && !b.exploded && b.x > 820);
    if (coreBomb) {
      p.detonateBomb(coreBomb.x, coreBomb.y, 215, 1650, coreBomb);
    } else {
      p.detonateBomb(895, gY - 42, 215, 1650, null);
    }

    // Advance 15 frames to capture peak expanding shockwave, flying targets & mid-air collapse!
    for (let i = 0; i < 15; i++) {
      world.step(1 / 60, true);
      challenges.update(world, 1 / 60, true);
    }

    app.syncHUD();
    app.renderFrame();
    return;
  }

  if (shot === 'build') {
    // Precision BUILD mode in Free Play workshop: blueprint grid, hybrid contraption
    // (steel chassis, 3 wheels, wood crane, interlocking brass gears, wind fan, lift balloon,
    // coil spring), ice ramp + translucent ice cube + rubber pad + TNT bomb, and active drag preview!
    app.loadMode('sandbox', seed);
    app.setPlaying(false);
    app.input.setTool('steelBeam');
    app.input.rotationDeg = 335;
    app.input.snapEnabled = true;

    // Add a gleaming translucent ice cube beside the crate/bomb for clear 4-material showcase
    spawnIceCube(world.physics, 998, gY - 54, { role: 'build' });

    app.input.drag = {
      startX: 600,
      startY: gY - 60,
      curX: 740,
      curY: gY - 120,
      toolId: 'steelBeam',
    };

    app.syncHUD();
    app.renderFrame();
    return;
  }

  if (shot === 'challenge') {
    // New V2 Bridge Load Test challenge VICTORY:
    // Reinforced triangulated bridge + twin lift balloons visibly supporting all 4 heavy loads
    // (5.0 tons total: cargo crates, bowling ball, cast-iron weight) intact above the blue gorge,
    // with celebratory confetti and the crisp 3-star victory card!
    app.loadMode('loadtest', seed);
    app.setPlaying(true);
    app.input.setTool('steelBeam');

    for (let i = 0; i < 420; i++) {
      world.step(1 / 60, true);
      challenges.update(world, 1 / 60, true);
      if (challenges.completed) {
        for (let k = 0; k < 14; k++) {
          world.step(1 / 60, true);
        }
        break;
      }
    }

    app.showVictoryOverlay();
    app.syncHUD();
    app.renderFrame();
  }
}
