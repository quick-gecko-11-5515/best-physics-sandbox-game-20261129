// World terrain setup, challenge scenes, contraption helpers, and blueprint serialization.

import { WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { localToWorld, worldToLocal } from './physics.js';

export function buildTerrainForMode(world, mode) {
  world.clear();
  const meta = {
    mode,
    anchors: [],
    terrainSegments: [],
    canyon: null,
    finishFlag: null,
    heightRuler: null,
    collapseLineY: null,
    slingshotOrigin: null,
    shakeTable: null,
    roverBodyIds: [],
    targetBodyIds: [],
  };

  if (mode === 'bridge') {
    // Left alpine cliff abutment
    const leftCliff = world.addBody({
      kind: 'box',
      material: 'terrain',
      x: 195,
      y: 590,
      w: 390,
      h: 300,
      isStatic: true,
      tag: 'terrain',
    });
    // Right alpine cliff abutment
    const rightCliff = world.addBody({
      kind: 'box',
      material: 'terrain',
      x: 1085,
      y: 590,
      w: 390,
      h: 300,
      isStatic: true,
      tag: 'terrain',
    });
    // Deep canyon floor far below so fallen debris crashes dramatically
    const gorgeFloor = world.addBody({
      kind: 'box',
      material: 'terrain',
      x: 640,
      y: 710,
      w: 520,
      h: 60,
      isStatic: true,
      tag: 'terrain',
    });
    meta.terrainSegments.push(leftCliff, rightCliff, gorgeFloor);
    meta.canyon = { leftX: 390, rightX: 890, deckY: 440, floorY: 680 };
    meta.finishFlag = { x: 1055, y: 440 };
    meta.anchors.push(
      { x: 382, y: 448, label: 'L-DECK' },
      { x: 382, y: 508, label: 'L-LOW' },
      { x: 898, y: 448, label: 'R-DECK' },
      { x: 898, y: 508, label: 'R-LOW' }
    );
    meta.slingshotOrigin = { x: 140, y: 345 };

    // Spawn sturdy motorized test rover on left cliff
    const rover = spawnTestRover(world, 170, 396);
    meta.roverBodyIds = rover.ids;
  } else if (mode === 'tower') {
    // Wide seismic shake-table foundation
    const floor = world.addBody({
      kind: 'box',
      material: 'terrain',
      x: 640,
      y: 635,
      w: 1320,
      h: 190,
      isStatic: true,
      tag: 'terrain',
    });
    const pad = world.addBody({
      kind: 'box',
      material: 'steel',
      partType: 'steel_girder',
      x: 640,
      y: 530,
      w: 560,
      h: 22,
      isStatic: true,
      tag: 'terrain',
    });
    meta.terrainSegments.push(floor, pad);
    meta.shakeTable = { x: 360, y: 519, w: 560, h: 22 };
    meta.heightRuler = { x: 280, baseY: 519, targetY: 239, pixelsPerMeter: 14 };
    meta.anchors.push(
      { x: 460, y: 519, label: 'PAD-L' },
      { x: 640, y: 519, label: 'PAD-C' },
      { x: 820, y: 519, label: 'PAD-R' }
    );
    meta.slingshotOrigin = { x: 170, y: 430 };

    // Starter base foundation so player can build upward immediately
    buildStarterTowerBase(world, 640, 519);
  } else if (mode === 'demolish') {
    // Flat proving ground + left artillery mound
    const ground = world.addBody({
      kind: 'box',
      material: 'terrain',
      x: 640,
      y: 635,
      w: 1320,
      h: 190,
      isStatic: true,
      tag: 'terrain',
    });
    const mound = world.addBody({
      kind: 'box',
      material: 'terrain',
      x: 155,
      y: 525,
      w: 310,
      h: 70,
      isStatic: true,
      tag: 'terrain',
    });
    meta.terrainSegments.push(ground, mound);
    meta.collapseLineY = 398;
    meta.slingshotOrigin = { x: 205, y: 430 };
    meta.anchors.push({ x: 205, y: 490, label: 'SLING' });

    const fortress = spawnFortressTarget(world, 910, 540);
    meta.targetBodyIds = fortress.ids;
  } else {
    // Free Play open alpine workshop arena
    const ground = world.addBody({
      kind: 'box',
      material: 'terrain',
      x: 640,
      y: 635,
      w: 1320,
      h: 190,
      isStatic: true,
      tag: 'terrain',
    });
    const ramp = world.addBody({
      kind: 'box',
      material: 'wood',
      partType: 'wood_beam',
      x: 155,
      y: 526,
      w: 176,
      h: 18,
      angle: 0.14,
      isStatic: true,
      tag: 'terrain',
    });
    const rampProp = world.addBody({
      kind: 'box',
      material: 'wood',
      partType: 'crate',
      x: 86,
      y: 530,
      w: 38,
      h: 28,
      isStatic: true,
      tag: 'terrain',
    });
    meta.terrainSegments.push(ground, ramp, rampProp);
    meta.anchors.push(
      { x: 350, y: 540, label: 'ANCHOR-1' },
      { x: 640, y: 540, label: 'ANCHOR-2' },
      { x: 930, y: 540, label: 'ANCHOR-3' }
    );
    meta.slingshotOrigin = { x: 155, y: 420 };

    // A starter wheeled vehicle + wooden stack to play with immediately
    const rover = spawnTestRover(world, 340, 496);
    meta.roverBodyIds = rover.ids;
    spawnFreeplayStack(world, 930, 540);
  }

  // Invisible side walls very far out so bodies don't escape to NaN
  world.addBody({
    kind: 'box',
    material: 'terrain',
    x: -140,
    y: WORLD_HEIGHT * 0.5,
    w: 80,
    h: 1400,
    isStatic: true,
    tag: 'boundary',
  });
  world.addBody({
    kind: 'box',
    material: 'terrain',
    x: WORLD_WIDTH + 140,
    y: WORLD_HEIGHT * 0.5,
    w: 80,
    h: 1400,
    isStatic: true,
    tag: 'boundary',
  });

  return meta;
}

export function spawnTestRover(world, x, y, options = {}) {
  const group = options.collisionGroup ?? -10;
  const speed = options.motorSpeed ?? 9.4;

  const chassis = world.addBody({
    kind: 'box',
    partType: 'steel_girder',
    material: 'steel',
    x,
    y,
    w: 112,
    h: 18,
    collisionGroup: group,
    categoryBits: 0x0002,
    maskBits: 0xfffb,
    tag: 'rover',
    userBuilt: false,
  });

  const cab = world.addBody({
    kind: 'box',
    partType: 'crate',
    material: 'crate',
    x: x - 14,
    y: y - 24,
    w: 44,
    h: 32,
    collisionGroup: group,
    categoryBits: 0x0002,
    maskBits: 0xfffb,
    tag: 'rover',
    userBuilt: false,
  });

  const rearWheel = world.addBody({
    kind: 'circle',
    partType: 'wheel',
    material: 'rubber',
    x: x - 38,
    y: y + 16,
    radius: 23,
    isMotor: true,
    motorSpeed: speed,
    motorTorque: 95000,
    collisionGroup: group,
    categoryBits: 0x0002,
    maskBits: 0xfffb,
    tag: 'rover',
    userBuilt: false,
  });

  const frontWheel = world.addBody({
    kind: 'circle',
    partType: 'wheel',
    material: 'rubber',
    x: x + 38,
    y: y + 16,
    radius: 23,
    isMotor: true,
    motorSpeed: speed,
    motorTorque: 95000,
    collisionGroup: group,
    categoryBits: 0x0002,
    maskBits: 0xfffb,
    tag: 'rover',
    userBuilt: false,
  });

  // Weld cab to chassis
  world.addConstraint({
    type: 'weld',
    bodyA: chassis,
    bodyB: cab,
    localAx: -14,
    localAy: -9,
    localBx: 0,
    localBy: 15,
    maxForce: 9000,
    tag: 'rover',
  });

  // Pin motorized axles cleanly to chassis
  world.addConstraint({
    type: 'pin',
    bodyA: chassis,
    bodyB: rearWheel,
    localAx: -38,
    localAy: 16,
    localBx: 0,
    localBy: 0,
    maxForce: 9500,
    tag: 'rover',
  });
  world.addConstraint({
    type: 'pin',
    bodyA: chassis,
    bodyB: frontWheel,
    localAx: 38,
    localAy: 16,
    localBx: 0,
    localBy: 0,
    maxForce: 9500,
    tag: 'rover',
  });

  return {
    chassis,
    cab,
    rearWheel,
    frontWheel,
    ids: [chassis.id, cab.id, rearWheel.id, frontWheel.id],
  };
}

export function buildSuspensionBridge(world, leftX = 382, rightX = 898, deckY = 448) {
  const span = rightX - leftX;
  const segCount = 4;
  const segLen = span / segCount;
  const deckGroup = -20;
  const deckBeams = [];

  for (let i = 0; i < segCount; i++) {
    const cx = leftX + (i + 0.5) * segLen;
    const beam = world.addBody({
      kind: 'box',
      partType: i === 1 || i === 2 ? 'steel_girder' : 'wood_beam',
      material: i === 1 || i === 2 ? 'steel' : 'wood',
      x: cx,
      y: deckY,
      w: segLen + 8,
      h: 18,
      collisionGroup: deckGroup,
      tag: 'bridge',
      userBuilt: true,
    });
    deckBeams.push(beam);
  }

  // Pin deck segments end-to-end and bolt ends to cliff abutments
  world.addConstraint({
    type: 'pin',
    bodyA: null,
    bodyB: deckBeams[0],
    localAx: leftX,
    localAy: deckY,
    localBx: -segLen * 0.5,
    localBy: 0,
    maxForce: 14000,
    userBuilt: true,
  });

  for (let i = 0; i < segCount - 1; i++) {
    world.addConstraint({
      type: 'pin',
      bodyA: deckBeams[i],
      bodyB: deckBeams[i + 1],
      localAx: segLen * 0.5,
      localAy: 0,
      localBx: -segLen * 0.5,
      localBy: 0,
      maxForce: 14000,
      userBuilt: true,
    });
  }

  world.addConstraint({
    type: 'pin',
    bodyA: deckBeams[segCount - 1],
    bodyB: null,
    localAx: segLen * 0.5,
    localAy: 0,
    localBx: rightX,
    localBy: deckY,
    maxForce: 14000,
    userBuilt: true,
  });

  // Overhead timber truss posts & top chord sit on structural background layer so the rover drives cleanly through!
  const postL = world.addBody({
    kind: 'box',
    partType: 'wood_beam',
    material: 'wood',
    x: leftX + segLen,
    y: deckY - 68,
    w: 136,
    h: 16,
    angle: Math.PI * 0.5,
    collisionGroup: deckGroup,
    categoryBits: 0x0004,
    maskBits: 0xfffd,
    layer: 0,
    tag: 'bridge',
    userBuilt: true,
  });
  const postR = world.addBody({
    kind: 'box',
    partType: 'wood_beam',
    material: 'wood',
    x: rightX - segLen,
    y: deckY - 68,
    w: 136,
    h: 16,
    angle: Math.PI * 0.5,
    collisionGroup: deckGroup,
    categoryBits: 0x0004,
    maskBits: 0xfffd,
    layer: 0,
    tag: 'bridge',
    userBuilt: true,
  });
  const topChord = world.addBody({
    kind: 'box',
    partType: 'wood_beam',
    material: 'wood',
    x: (leftX + rightX) * 0.5,
    y: deckY - 134,
    w: segLen * 2 + 16,
    h: 16,
    collisionGroup: deckGroup,
    categoryBits: 0x0004,
    maskBits: 0xfffd,
    layer: 0,
    tag: 'bridge',
    userBuilt: true,
  });

  // Pin truss joints cleanly
  world.addConstraint({
    type: 'pin',
    bodyA: deckBeams[0],
    bodyB: postL,
    localAx: segLen * 0.5,
    localAy: 0,
    localBx: 66,
    localBy: 0,
    maxForce: 12000,
    userBuilt: true,
  });
  world.addConstraint({
    type: 'pin',
    bodyA: deckBeams[2],
    bodyB: postR,
    localAx: segLen * 0.5,
    localAy: 0,
    localBx: 66,
    localBy: 0,
    maxForce: 12000,
    userBuilt: true,
  });
  world.addConstraint({
    type: 'pin',
    bodyA: postL,
    bodyB: topChord,
    localAx: -66,
    localAy: 0,
    localBx: -segLen,
    localBy: 0,
    maxForce: 12000,
    userBuilt: true,
  });
  world.addConstraint({
    type: 'pin',
    bodyA: postR,
    bodyB: topChord,
    localAx: -66,
    localAy: 0,
    localBx: segLen,
    localBy: 0,
    maxForce: 12000,
    userBuilt: true,
  });

  // Diagonal suspension ropes anchoring top truss corners to cliffs & midspan
  const ropeTargets = [
    [null, leftX - 24, deckY - 4, topChord, -segLen, 0],
    [null, rightX + 24, deckY - 4, topChord, segLen, 0],
    [topChord, -segLen, 0, deckBeams[1], segLen * 0.5, 0],
    [topChord, segLen, 0, deckBeams[1], segLen * 0.5, 0],
    [topChord, 0, 0, deckBeams[1], segLen * 0.5, 0],
  ];
  for (const [bA, ax, ay, bB, bx, by] of ropeTargets) {
    world.addConstraint({
      type: 'rope',
      bodyA: bA,
      bodyB: bB,
      localAx: ax,
      localAy: ay,
      localBx: bx,
      localBy: by,
      maxForce: 5600,
      userBuilt: true,
    });
  }

  // Under-deck shock springs from lower cliff anchors to outer bridge joints
  world.addConstraint({
    type: 'spring',
    bodyA: null,
    bodyB: deckBeams[0],
    localAx: leftX,
    localAy: deckY + 62,
    localBx: segLen * 0.5,
    localBy: 0,
    stiffness: 115,
    damping: 5.5,
    userBuilt: true,
  });
  world.addConstraint({
    type: 'spring',
    bodyA: null,
    bodyB: deckBeams[3],
    localAx: rightX,
    localAy: deckY + 62,
    localBx: -segLen * 0.5,
    localBy: 0,
    stiffness: 115,
    damping: 5.5,
    userBuilt: true,
  });

  return { deckBeams, postL, postR, topChord };
}

export function buildStarterTowerBase(world, cx, baseY) {
  const leftPillar = world.addBody({
    kind: 'box',
    partType: 'steel_girder',
    material: 'steel',
    x: cx - 72,
    y: baseY - 56,
    w: 112,
    h: 18,
    angle: Math.PI * 0.5,
    userBuilt: true,
    tag: 'player',
  });
  const rightPillar = world.addBody({
    kind: 'box',
    partType: 'steel_girder',
    material: 'steel',
    x: cx + 72,
    y: baseY - 56,
    w: 112,
    h: 18,
    angle: Math.PI * 0.5,
    userBuilt: true,
    tag: 'player',
  });
  const beam = world.addBody({
    kind: 'box',
    partType: 'wood_beam',
    material: 'wood',
    x: cx,
    y: baseY - 118,
    w: 180,
    h: 18,
    userBuilt: true,
    tag: 'player',
  });

  world.addConstraint({
    type: 'pin',
    bodyA: null,
    bodyB: leftPillar,
    localAx: cx - 72,
    localAy: baseY,
    localBx: 54,
    localBy: 0,
    userBuilt: true,
  });
  world.addConstraint({
    type: 'pin',
    bodyA: null,
    bodyB: rightPillar,
    localAx: cx + 72,
    localAy: baseY,
    localBx: 54,
    localBy: 0,
    userBuilt: true,
  });
  world.addConstraint({
    type: 'pin',
    bodyA: leftPillar,
    bodyB: beam,
    localAx: -54,
    localAy: 0,
    localBx: -72,
    localBy: 0,
    userBuilt: true,
  });
  world.addConstraint({
    type: 'pin',
    bodyA: rightPillar,
    bodyB: beam,
    localAx: -54,
    localAy: 0,
    localBx: 72,
    localBy: 0,
    userBuilt: true,
  });
}

export function spawnFortressTarget(world, cx, groundY) {
  const ids = [];
  const add = (opts) => {
    const b = world.addBody({ ...opts, tag: 'target', userBuilt: false });
    ids.push(b.id);
    return b;
  };

  // Floor 1: 3 vertical timber columns + center TNT keg + crates
  const colH = 96;
  const y1 = groundY - colH * 0.5;
  add({ kind: 'box', partType: 'wood_beam', material: 'wood', x: cx - 102, y: y1, w: colH, h: 18, angle: Math.PI * 0.5 });
  add({ kind: 'box', partType: 'wood_beam', material: 'wood', x: cx, y: y1, w: colH, h: 18, angle: Math.PI * 0.5 });
  add({ kind: 'box', partType: 'wood_beam', material: 'wood', x: cx + 102, y: y1, w: colH, h: 18, angle: Math.PI * 0.5 });
  add({ kind: 'box', partType: 'tnt_crate', material: 'explosive', x: cx - 50, y: groundY - 21, w: 40, h: 40 });
  add({ kind: 'box', partType: 'crate', material: 'crate', x: cx + 50, y: groundY - 22, w: 44, h: 44 });

  // Deck 1 lintel beams
  const deck1Y = groundY - colH - 9;
  add({ kind: 'box', partType: 'wood_beam', material: 'wood', x: cx - 56, y: deck1Y, w: 124, h: 18 });
  add({ kind: 'box', partType: 'wood_beam', material: 'wood', x: cx + 56, y: deck1Y, w: 124, h: 18 });

  // Floor 2: 3 columns + crates + steel upper lintel
  const y2 = deck1Y - 9 - colH * 0.5;
  add({ kind: 'box', partType: 'wood_beam', material: 'wood', x: cx - 84, y: y2, w: colH, h: 18, angle: Math.PI * 0.5 });
  add({ kind: 'box', partType: 'steel_girder', material: 'steel', x: cx + 84, y: y2, w: colH, h: 18, angle: Math.PI * 0.5 });
  add({ kind: 'box', partType: 'crate', material: 'crate', x: cx - 22, y: deck1Y - 31, w: 42, h: 42 });
  add({ kind: 'box', partType: 'crate', material: 'crate', x: cx + 26, y: deck1Y - 31, w: 42, h: 42 });

  const deck2Y = deck1Y - 18 - colH;
  add({ kind: 'box', partType: 'steel_girder', material: 'steel', x: cx, y: deck2Y, w: 204, h: 18 });

  // Floor 3 spire: narrow columns + timber roof + iron ball crown
  const spireH = 82;
  const y3 = deck2Y - 9 - spireH * 0.5;
  add({ kind: 'box', partType: 'wood_beam', material: 'wood', x: cx - 52, y: y3, w: spireH, h: 16, angle: Math.PI * 0.5 });
  add({ kind: 'box', partType: 'wood_beam', material: 'wood', x: cx + 52, y: y3, w: spireH, h: 16, angle: Math.PI * 0.5 });
  add({ kind: 'box', partType: 'crate', material: 'crate', x: cx, y: deck2Y - 30, w: 42, h: 42 });

  const roofY = deck2Y - 18 - spireH;
  add({ kind: 'box', partType: 'wood_beam', material: 'wood', x: cx, y: roofY, w: 148, h: 16 });
  add({ kind: 'circle', partType: 'iron_ball', material: 'iron', x: cx, y: roofY - 28, radius: 19 });

  return { ids };
}

export function spawnFreeplayStack(world, cx, groundY) {
  world.addBody({ kind: 'box', partType: 'crate', material: 'crate', x: cx - 44, y: groundY - 22, w: 44, h: 44, userBuilt: true });
  world.addBody({ kind: 'box', partType: 'crate', material: 'crate', x: cx + 44, y: groundY - 22, w: 44, h: 44, userBuilt: true });
  world.addBody({ kind: 'box', partType: 'tnt_crate', material: 'explosive', x: cx, y: groundY - 21, w: 40, h: 40, userBuilt: true });
  world.addBody({ kind: 'box', partType: 'wood_beam', material: 'wood', x: cx, y: groundY - 53, w: 150, h: 18, userBuilt: true });
  world.addBody({ kind: 'box', partType: 'crate', material: 'crate', x: cx - 30, y: groundY - 84, w: 42, h: 42, userBuilt: true });
  world.addBody({ kind: 'box', partType: 'crate', material: 'crate', x: cx + 30, y: groundY - 84, w: 42, h: 42, userBuilt: true });
  world.addBody({ kind: 'circle', partType: 'iron_ball', material: 'iron', x: cx, y: groundY - 124, radius: 20, userBuilt: true });
}

export function serializeBlueprint(world, meta) {
  const bodies = world.bodies.map((b) => ({
    id: b.id,
    kind: b.kind,
    partType: b.partType,
    material: b.material,
    x: b.x,
    y: b.y,
    angle: b.angle,
    w: b.w,
    h: b.h,
    radius: b.radius,
    friction: b.friction,
    restitution: b.restitution,
    breakImpulse: b.breakImpulse,
    isStatic: b.isStatic,
    isMotor: b.isMotor,
    motorSpeed: b.motorSpeed,
    motorTorque: b.motorTorque,
    collisionGroup: b.collisionGroup,
    categoryBits: b.categoryBits,
    maskBits: b.maskBits,
    layer: b.layer,
    tag: b.tag,
    userBuilt: b.userBuilt,
  }));

  const constraints = world.constraints.map((c) => ({
    id: c.id,
    type: c.type,
    bodyAId: c.bodyA ? c.bodyA.id : null,
    bodyBId: c.bodyB ? c.bodyB.id : null,
    localAx: c.localAx,
    localAy: c.localAy,
    localBx: c.localBx,
    localBy: c.localBy,
    length: c.length,
    stiffness: c.stiffness,
    damping: c.damping,
    maxForce: c.maxForce,
    restAngle: c.restAngle,
    userBuilt: c.userBuilt,
    tag: c.tag,
  }));

  return {
    bodies,
    constraints,
    roverBodyIds: [...meta.roverBodyIds],
    targetBodyIds: [...meta.targetBodyIds],
  };
}

export function restoreBlueprint(world, meta, blueprint) {
  world.clear();
  const bodyById = new Map();

  for (const data of blueprint.bodies) {
    const b = world.addBody(data);
    bodyById.set(b.id, b);
  }
  for (const data of blueprint.constraints) {
    world.addConstraint({
      id: data.id,
      type: data.type,
      bodyA: data.bodyAId != null ? bodyById.get(data.bodyAId) || null : null,
      bodyB: data.bodyBId != null ? bodyById.get(data.bodyBId) || null : null,
      localAx: data.localAx,
      localAy: data.localAy,
      localBx: data.localBx,
      localBy: data.localBy,
      length: data.length,
      stiffness: data.stiffness,
      damping: data.damping,
      maxForce: data.maxForce,
      restAngle: data.restAngle,
      userBuilt: data.userBuilt,
      tag: data.tag,
    });
  }

  meta.roverBodyIds = [...blueprint.roverBodyIds];
  meta.targetBodyIds = [...blueprint.targetBodyIds];
  meta.terrainSegments = world.bodies.filter((b) => b.tag === 'terrain');
}

export function findNearestSnapPoint(world, meta, wx, wy, maxDist = 22) {
  let best = null;
  let bestDist = maxDist;

  // Static cliff / pad anchor bolts
  for (const anchor of meta.anchors) {
    const d = Math.hypot(anchor.x - wx, anchor.y - wy);
    if (d < bestDist) {
      bestDist = d;
      best = { x: anchor.x, y: anchor.y, body: null, localX: anchor.x, localY: anchor.y, kind: 'anchor' };
    }
  }

  // Endpoints & centers of dynamic parts
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    const candidates = [{ lx: 0, ly: 0 }];
    if (b.kind === 'box' && b.w >= 56) {
      const endX = b.w * 0.5 - 9;
      candidates.push({ lx: -endX, ly: 0 }, { lx: endX, ly: 0 });
    }
    for (const c of candidates) {
      const wp = localToWorld(b, c.lx, c.ly);
      const d = Math.hypot(wp.x - wx, wp.y - wy);
      if (d < bestDist) {
        bestDist = d;
        best = { x: wp.x, y: wp.y, body: b, localX: c.lx, localY: c.ly, kind: 'body' };
      }
    }
  }

  if (best) return best;

  // Fallback: body interior if cursor is on top of a body
  const hit = world.findBodyAt(wx, wy, (b) => b.tag !== 'boundary');
  if (hit && !hit.isStatic) {
    const loc = worldToLocal(hit, wx, wy);
    return { x: wx, y: wy, body: hit, localX: loc.x, localY: loc.y, kind: 'surface' };
  }
  return null;
}
