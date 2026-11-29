// TUMBLEWORKS V2 — Part factories (12 build parts + 5 spawn toys) and rich material rendering

import { MATERIALS, VIEWPORT } from './config.js';
import { localToWorld } from './physics.js';

export function spawnBeam(physics, x1, y1, x2, y2, material = 'wood', opts = {}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(28, Math.hypot(dx, dy));
  const angle = Math.atan2(dy, dx);
  const cx = (x1 + x2) * 0.5;
  const cy = (y1 + y2) * 0.5;
  const thicknessMap = { wood: 16, steel: 17, ice: 16, rubber: 19 };
  const h = opts.thickness || thicknessMap[material] || 16;

  return physics.createBody({
    kind: material === 'rubber' ? 'rubberPad' : material === 'ice' ? 'iceSlab' : 'beam',
    shape: 'rect',
    material,
    x: cx,
    y: cy,
    w: len,
    h,
    angle,
    isStatic: Boolean(opts.isStatic),
    role: opts.role || 'build',
    collisionGroup: opts.collisionGroup || 0,
    isTrussStrut: Boolean(opts.isTrussStrut),
    hp: opts.hp,
  });
}

export function spawnCrate(physics, x, y, opts = {}) {
  const size = opts.size || 40;
  return physics.createBody({
    kind: 'crate',
    shape: 'rect',
    material: 'wood',
    x,
    y,
    w: size,
    h: size,
    angle: opts.angle || 0,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    role: opts.role || 'build',
    isPayload: Boolean(opts.isPayload),
    payloadTons: opts.payloadTons || 0.8,
    mass: opts.mass,
  });
}

export function spawnIceCube(physics, x, y, opts = {}) {
  const size = opts.size || 38;
  return physics.createBody({
    kind: 'iceCube',
    shape: 'rect',
    material: 'ice',
    x,
    y,
    w: size,
    h: size,
    angle: opts.angle || 0,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    role: opts.role || 'projectile',
    isPayload: Boolean(opts.isPayload),
    payloadTons: opts.payloadTons || 0.7,
    hp: 135,
  });
}

export function spawnWheel(physics, x, y, opts = {}) {
  return physics.createBody({
    kind: 'wheel',
    shape: 'circle',
    material: 'rubber',
    x,
    y,
    r: opts.radius || 23,
    friction: 1.05,
    restitution: 0.28,
    motorSpeed: opts.motorSpeed != null ? opts.motorSpeed : 7.5,
    motorTorque: opts.motorTorque || 26,
    role: opts.role || 'build',
    collisionGroup: opts.collisionGroup || 0,
  });
}

export function spawnGear(physics, x, y, opts = {}) {
  const r = opts.radius || 26;
  return physics.createBody({
    kind: 'gear',
    shape: 'circle',
    material: 'gear',
    x,
    y,
    r,
    gearTeeth: opts.teeth || 12,
    gearDrive: opts.drive != null ? opts.drive : 4.2,
    role: opts.role || 'build',
    collisionGroup: opts.collisionGroup || 0,
  });
}

export function spawnBalloon(physics, x, y, opts = {}) {
  const colors = [
    ['#ef4444', '#fde047'],
    ['#0ea5e9', '#fef08a'],
    ['#f97316', '#fffbeb'],
    ['#a855f7', '#fbcfe8'],
  ];
  const pair = colors[(opts.colorIdx || physics.nextId) % colors.length];
  return physics.createBody({
    kind: 'balloon',
    shape: 'circle',
    material: 'balloon',
    x,
    y,
    r: opts.radius || 25,
    mass: 0.55,
    liftForce: opts.liftForce || 1780,
    role: opts.role || 'build',
    accentColor: opts.accentColor || pair[0],
    stripeColor: opts.stripeColor || pair[1],
  });
}

export function spawnFan(physics, x, y, angle = 0, opts = {}) {
  return physics.createBody({
    kind: 'fan',
    shape: 'rect',
    material: 'fan',
    x,
    y,
    w: 38,
    h: 50,
    angle,
    isStatic: Boolean(opts.isStatic),
    fanThrust: opts.thrust || 1750,
    fanRange: opts.range || 300,
    fanHalfWidth: opts.halfWidth || 56,
    role: opts.role || 'build',
    collisionGroup: opts.collisionGroup || 0,
  });
}

export function spawnBomb(physics, x, y, opts = {}) {
  return physics.createBody({
    kind: 'bomb',
    shape: 'circle',
    material: 'bomb',
    x,
    y,
    r: opts.radius || 18,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    isBomb: true,
    fuseTimer: opts.fuseTimer != null ? opts.fuseTimer : 2.1,
    blastRadius: opts.blastRadius || 165,
    blastForce: opts.blastForce || 1040,
    role: opts.role || 'projectile',
  });
}

export function spawnBowlingBall(physics, x, y, opts = {}) {
  return physics.createBody({
    kind: 'bowling',
    shape: 'circle',
    material: 'bowling',
    x,
    y,
    r: opts.radius || 21,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    mass: opts.mass || 6.4,
    role: opts.role || 'projectile',
    isPayload: Boolean(opts.isPayload),
    payloadTons: opts.payloadTons || 1.4,
  });
}

export function spawnCannonball(physics, x, y, opts = {}) {
  return physics.createBody({
    kind: 'cannon',
    shape: 'circle',
    material: 'iron',
    x,
    y,
    r: opts.radius || 16,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    mass: opts.mass || 4.8,
    role: opts.role || 'projectile',
    isPayload: Boolean(opts.isPayload),
    payloadTons: opts.payloadTons || 1.2,
  });
}

export function spawnTargetCore(physics, x, y) {
  return physics.createBody({
    kind: 'targetCore',
    shape: 'circle',
    material: 'gear',
    x,
    y,
    r: 20,
    mass: 1.8,
    role: 'target',
    isTargetCore: true,
    hp: 180,
  });
}

export function spawnIronWeight(physics, x, y, tons = 1.8) {
  return physics.createBody({
    kind: 'ironWeight',
    shape: 'rect',
    material: 'iron',
    x,
    y,
    w: 48,
    h: 34,
    mass: tons * 3.8,
    role: 'payload',
    isPayload: true,
    payloadTons: tons,
    label: `${tons.toFixed(1)}t`,
  });
}

// =========================================================================
// Rich Material & Contraption Canvas Rendering
// =========================================================================

export function drawBody(ctx, body, time = 0) {
  if (body.kind === 'terrain') return;

  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);

  switch (body.kind) {
    case 'beam':
      drawBeamVisual(ctx, body);
      break;
    case 'iceSlab':
      drawIceRect(ctx, body.w, body.h, body.seed, true);
      break;
    case 'iceCube':
      drawIceRect(ctx, body.w, body.h, body.seed, false);
      break;
    case 'rubberPad':
      drawRubberPad(ctx, body.w, body.h);
      break;
    case 'crate':
      drawCrateVisual(ctx, body.w, body.h, body.isPayload ? body.payloadTons : 0);
      break;
    case 'wheel':
      drawWheelVisual(ctx, body.r, body.motorSpeed !== 0);
      break;
    case 'gear':
      drawGearVisual(ctx, body.r, body.gearTeeth || 12, body.gearDrive !== 0);
      break;
    case 'balloon':
      drawBalloonVisual(ctx, body.r, body.accentColor, body.stripeColor);
      break;
    case 'fan':
      drawFanVisual(ctx, body.w, body.h, body.bladePhase);
      break;
    case 'bomb':
      drawBombVisual(ctx, body, time);
      break;
    case 'bowling':
      drawBowlingVisual(ctx, body.r);
      break;
    case 'cannon':
      drawCannonVisual(ctx, body.r);
      break;
    case 'targetCore':
      drawTargetCoreVisual(ctx, body.r, time);
      break;
    case 'ironWeight':
      drawIronWeightVisual(ctx, body.w, body.h, body.label);
      break;
    default:
      drawBeamVisual(ctx, body);
      break;
  }

  ctx.restore();
}

function drawBeamVisual(ctx, body) {
  const hw = body.w * 0.5;
  const hh = body.h * 0.5;
  const mat = MATERIALS[body.material] || MATERIALS.wood;

  if (body.material === 'steel') {
    const grad = ctx.createLinearGradient(0, -hh, 0, hh);
    grad.addColorStop(0, '#c6d5e4');
    grad.addColorStop(0.28, '#8196ad');
    grad.addColorStop(0.75, '#4b5c70');
    grad.addColorStop(1, '#334155');
    ctx.fillStyle = grad;
    ctx.fillRect(-hw, -hh, body.w, body.h);

    // Recessed I-beam web + truss diagonals
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.fillRect(-hw + 4, -hh + 3.5, body.w - 8, body.h - 7);

    ctx.strokeStyle = 'rgba(226, 238, 250, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const step = 22;
    for (let x = -hw + 8; x < hw - 10; x += step) {
      ctx.moveTo(x, -hh + 4);
      ctx.lineTo(Math.min(hw - 8, x + step * 0.5), hh - 4);
      ctx.lineTo(Math.min(hw - 8, x + step), -hh + 4);
    }
    ctx.stroke();

    // Metallic top gleam
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(-hw + 2, -hh + 1.2, body.w - 4, 2.2);

    // Rivets
    ctx.fillStyle = '#dbeafe';
    for (let x = -hw + 10; x <= hw - 10; x += 26) {
      ctx.beginPath();
      ctx.arc(x, 0, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = mat.stroke;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-hw, -hh, body.w, body.h);
    return;
  }

  // Wood plank with warm oak gradient & grain lines
  const grad = ctx.createLinearGradient(0, -hh, 0, hh);
  grad.addColorStop(0, mat.fillLight);
  grad.addColorStop(0.45, mat.fill);
  grad.addColorStop(1, mat.fillDark);
  ctx.fillStyle = grad;
  ctx.fillRect(-hw, -hh, body.w, body.h);

  // Subtle wood grain waves
  ctx.strokeStyle = mat.grain;
  ctx.lineWidth = 1.1;
  for (let row = -1; row <= 1; row++) {
    const gy = row * (hh * 0.45);
    ctx.beginPath();
    ctx.moveTo(-hw + 3, gy);
    for (let x = -hw + 18; x <= hw - 3; x += 20) {
      const wave = Math.sin((x + body.seed * 0.1) * 0.08 + row) * 1.4;
      ctx.lineTo(x, gy + wave);
    }
    ctx.stroke();
  }

  // Top bevel highlight
  ctx.fillStyle = 'rgba(255, 240, 200, 0.24)';
  ctx.fillRect(-hw + 1, -hh + 1, body.w - 2, 2.5);

  // Brass corner nail caps
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1;
  for (const bx of [-hw + 7, hw - 7]) {
    ctx.beginPath();
    ctx.arc(bx, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = mat.stroke;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-hw, -hh, body.w, body.h);
}

function drawIceRect(ctx, w, h, seed, isPlank) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  grad.addColorStop(0, 'rgba(224, 247, 255, 0.88)');
  grad.addColorStop(0.45, 'rgba(125, 211, 252, 0.74)');
  grad.addColorStop(1, 'rgba(14, 165, 233, 0.82)');
  ctx.fillStyle = grad;
  ctx.fillRect(-hw, -hh, w, h);

  // Internal frost refraction facets
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.beginPath();
  ctx.moveTo(-hw + 4, -hh + 2);
  ctx.lineTo(-hw + Math.min(w * 0.45, 36), -hh + 2);
  ctx.lineTo(-hw + Math.min(w * 0.22, 16), hh - 2);
  ctx.lineTo(-hw + 2, hh - 2);
  ctx.closePath();
  ctx.fill();

  if (isPlank) {
    for (let x = -hw + 26; x < hw - 18; x += 42) {
      ctx.beginPath();
      ctx.moveTo(x, -hh + 2);
      ctx.lineTo(x + 12, -hh + 2);
      ctx.lineTo(x - 2, hh - 2);
      ctx.lineTo(x - 10, hh - 2);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Ice cube diagonal specular streak & crystal crack
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-hw + 6, hh - 9);
    ctx.lineTo(hw - 9, -hh + 6);
    ctx.moveTo(-hw + 9, -hh + 9);
    ctx.lineTo(-hw + 16, -hh + 14);
    ctx.stroke();
  }

  // Bright icy rim
  ctx.strokeStyle = 'rgba(240, 249, 255, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-hw + 1.5, -hh + 1.5, w - 3, h - 3);

  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-hw, -hh, w, h);
}

function drawRubberPad(ctx, w, h) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const grad = ctx.createLinearGradient(0, -hh, 0, hh);
  grad.addColorStop(0, '#464d5e');
  grad.addColorStop(0.5, '#252934');
  grad.addColorStop(1, '#12151c');
  ctx.fillStyle = grad;

  const r = Math.min(6, hh * 0.6);
  ctx.beginPath();
  ctx.roundRect(-hw, -hh, w, h, r);
  ctx.fill();

  // Vulcanized orange bounce stripes (instant readability)
  ctx.fillStyle = '#fb923c';
  ctx.fillRect(-hw + 5, -hh + 2, w - 10, 3);
  ctx.fillRect(-hw + 5, hh - 5, w - 10, 3);

  // Grip ribs
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.4;
  for (let x = -hw + 14; x <= hw - 14; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, -hh + 6);
    ctx.lineTo(x, hh - 6);
    ctx.stroke();
  }

  ctx.strokeStyle = '#090b10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-hw, -hh, w, h, r);
  ctx.stroke();
}

function drawCrateVisual(ctx, w, h, payloadTons) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  grad.addColorStop(0, '#e2ab62');
  grad.addColorStop(1, '#9d6229');
  ctx.fillStyle = grad;
  ctx.fillRect(-hw, -hh, w, h);

  // Inner plank slats
  ctx.fillStyle = '#b97837';
  ctx.fillRect(-hw + 5, -hh + 5, w - 10, h - 10);

  // Diagonal brace
  ctx.strokeStyle = '#d89b52';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-hw + 6, hh - 6);
  ctx.lineTo(hw - 6, -hh + 6);
  ctx.stroke();

  // Outer frame border
  ctx.strokeStyle = '#4e2b10';
  ctx.lineWidth = 2;
  ctx.strokeRect(-hw, -hh, w, h);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-hw + 5, -hh + 5, w - 10, h - 10);

  if (payloadTons > 0) {
    ctx.fillStyle = 'rgba(20, 14, 10, 0.72)';
    ctx.fillRect(-14, -7, 28, 14);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${payloadTons.toFixed(1)}t`, 0, 0.5);
  }
}

function drawWheelVisual(ctx, r, isPowered) {
  // Outer rubber tire
  const tireGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.2, 0, 0, r);
  tireGrad.addColorStop(0, '#474f61');
  tireGrad.addColorStop(0.65, '#1f242f');
  tireGrad.addColorStop(1, '#0f1218');
  ctx.fillStyle = tireGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Tread notches
  ctx.strokeStyle = '#090b10';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 3.5), Math.sin(a) * (r - 3.5));
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }

  // Alloy rim
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.fill();

  // Spokes
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58);
    ctx.stroke();
  }

  // Powered brass hub
  ctx.fillStyle = isPowered ? '#f59e0b' : '#cbd5e1';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawGearVisual(ctx, r, teeth, powered) {
  const innerR = r * 0.78;
  const outerR = r * 1.07;

  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, outerR);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.55, '#d97706');
  grad.addColorStop(1, '#92400e');
  ctx.fillStyle = grad;

  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const step = (Math.PI * 2) / teeth;
    const a0 = i * step;
    const a1 = a0 + step * 0.2;
    const a2 = a0 + step * 0.52;
    const a3 = a0 + step * 0.72;
    if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Cutout pockets for mechanical depth
  ctx.fillStyle = 'rgba(38, 18, 5, 0.45)';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.46, Math.sin(a) * r * 0.46, r * 0.17, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center axle
  ctx.fillStyle = powered ? '#38bdf8' : '#e2e8f0';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawBalloonVisual(ctx, r, mainColor, stripeColor) {
  const c1 = mainColor || '#ef4444';
  const c2 = stripeColor || '#fde047';

  // Bottom tie knot
  ctx.fillStyle = c1;
  ctx.beginPath();
  ctx.moveTo(-4, r * 0.92);
  ctx.lineTo(4, r * 0.92);
  ctx.lineTo(6, r * 1.16);
  ctx.lineTo(-6, r * 1.16);
  ctx.closePath();
  ctx.fill();

  // Slightly elongated buoyant balloon body
  ctx.save();
  ctx.scale(0.95, 1.06);

  const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.15, 0, 0, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.22, c1);
  grad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Vertical bright stripe
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = c2;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.38, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  // Specular crescent shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.36, -r * 0.32, r * 0.18, r * 0.34, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(30, 10, 18, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawFanVisual(ctx, w, h, bladePhase) {
  const hw = w * 0.5;
  const hh = h * 0.5;

  // Industrial turbine shroud
  const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  grad.addColorStop(0, '#14b8a6');
  grad.addColorStop(0.55, '#0f766e');
  grad.addColorStop(1, '#115e59');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-hw, -hh, w, h, 7);
  ctx.fill();
  ctx.strokeStyle = '#042f2e';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Intake rear guard
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-hw + 3, -hh + 6, 8, h - 12);

  // Nozzle outlet collar on +X side
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(hw - 6, -hh + 4, 6, h - 8);
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(hw - 6, -hh + 4, 6, h - 8);

  // Animated spinning rotor blades
  const bladeSpan = Math.sin(bladePhase) * (hh - 8);
  const bladeSpan2 = Math.cos(bladePhase) * (hh - 8);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hw - 11, -bladeSpan);
  ctx.lineTo(hw - 11, bladeSpan);
  ctx.stroke();
  ctx.strokeStyle = '#99f6e4';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(hw - 14, -bladeSpan2 * 0.85);
  ctx.lineTo(hw - 14, bladeSpan2 * 0.85);
  ctx.stroke();

  // Center arrow showing airflow direction
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(-4, -5);
  ctx.lineTo(6, 0);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();
}

function drawBombVisual(ctx, body, time) {
  const r = body.r;

  // Visual blast radius preview ring
  if (!body.exploded && body.fuseTimer > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 18);
    ctx.save();
    ctx.rotate(-body.angle);
    ctx.strokeStyle = `rgba(249, 115, 22, ${0.28 + pulse * 0.28})`;
    ctx.fillStyle = `rgba(239, 68, 68, ${0.05 + pulse * 0.05})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, body.blastRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Dark crimson-iron bomb casing
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
  grad.addColorStop(0, '#f87171');
  grad.addColorStop(0.42, '#b91c1c');
  grad.addColorStop(1, '#2a0909');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#140404';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Hazard band
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-r * 0.72, -3.5, r * 1.44, 7);
  ctx.fillStyle = '#1e1b18';
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TNT', 0, 0.5);

  // Fuse & glowing spark
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(6, -r - 7, 11, -r - 4);
  ctx.stroke();

  const sparkR = 4 + Math.sin(time * 32) * 1.8;
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(11, -r - 4, sparkR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(11, -r - 4, sparkR * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function drawBowlingVisual(ctx, r) {
  const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.35, 2, 0, 0, r);
  grad.addColorStop(0, '#93c5fd');
  grad.addColorStop(0.38, '#2563eb');
  grad.addColorStop(0.82, '#1e3a8a');
  grad.addColorStop(1, '#0c1638');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#090f24';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Three classic bowling finger holes
  ctx.fillStyle = '#070b18';
  for (const [hx, hy] of [[-4, -6], [4, -6], [0, 1]]) {
    ctx.beginPath();
    ctx.arc(hx, hy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCannonVisual(ctx, r) {
  const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.35, 2, 0, 0, r);
  grad.addColorStop(0, '#cbd5e1');
  grad.addColorStop(0.35, '#475569');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTargetCoreVisual(ctx, r, time) {
  const pulse = 1 + Math.sin(time * 6) * 0.06;
  ctx.save();
  ctx.scale(pulse, pulse);

  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
  grad.addColorStop(0, '#fef9c3');
  grad.addColorStop(0.55, '#f59e0b');
  grad.addColorStop(1, '#b45309');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Red bullseye ring
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  // Star emblem
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r * 0.48 : r * 0.21;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawIronWeightVisual(ctx, w, h, label) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  // Trapezoidal anvil weight
  const grad = ctx.createLinearGradient(0, -hh, 0, hh);
  grad.addColorStop(0, '#64748b');
  grad.addColorStop(0.5, '#334155');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-hw + 6, -hh);
  ctx.lineTo(hw - 6, -hh);
  ctx.lineTo(hw, hh);
  ctx.lineTo(-hw, hh);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Handle ring on top
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, -hh, 7, Math.PI, 0);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label || '1.8t', 0, 2);
}

export function drawConstraint(ctx, c) {
  if (c.broken) return;
  const pA = c.bodyA ? localToWorld(c.bodyA, c.localA.x, c.localA.y) : c.localA;
  const pB = c.bodyB ? localToWorld(c.bodyB, c.localB.x, c.localB.y) : c.localB;

  if (c.type === 'pin') {
    ctx.save();
    ctx.fillStyle = c.stress > 0.65 ? '#ef4444' : '#fbbf24';
    ctx.strokeStyle = '#291506';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pA.x, pA.y, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(pA.x - 1.2, pA.y - 1.2, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  const dist = Math.hypot(dx, dy) || 1;

  if (c.type === 'rope') {
    ctx.save();
    const isTaut = c.tension > 0.08;
    const slack = Math.max(0, c.length - dist);
    const midX = (pA.x + pB.x) * 0.5;
    const midY = (pA.y + pB.y) * 0.5 + Math.min(32, slack * 0.45);

    ctx.strokeStyle = c.color || (isTaut ? '#fde047' : '#d6a25e');
    ctx.lineWidth = isTaut ? 3.2 : 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.quadraticCurveTo(midX, midY, pB.x, pB.y);
    ctx.stroke();

    // Subtle braid dashes
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.quadraticCurveTo(midX, midY, pB.x, pB.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // End knots
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(pA.x, pA.y, 3.2, 0, Math.PI * 2);
    ctx.arc(pB.x, pB.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Coil spring with tension/compression tint
  if (c.type === 'spring') {
    ctx.save();
    const ux = dx / dist;
    const uy = dy / dist;
    const px = -uy;
    const py = ux;
    const coils = Math.max(6, Math.min(14, Math.floor(c.length / 11)));
    const amp = 7.5;

    let color = '#7dd3fc';
    if (c.tension > 0.25) color = '#fb923c';
    else if (c.tension < -0.25) color = '#34d399';

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4.6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    for (let i = 1; i < coils; i++) {
      const t = i / coils;
      const side = i % 2 === 0 ? -amp : amp;
      ctx.lineTo(pA.x + dx * t + px * side, pA.y + dy * t + py * side);
    }
    ctx.lineTo(pB.x, pB.y);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    for (const pt of [pA, pB]) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

// Crisp mini-icons drawn onto toolbar button canvases
export function drawToolIcon(canvas, toolId) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);

  switch (toolId) {
    case 'woodBeam':
      ctx.rotate(-0.32);
      drawBeamVisual(ctx, { w: 28, h: 10, material: 'wood', seed: 11 });
      break;
    case 'steelBeam':
      ctx.rotate(-0.32);
      drawBeamVisual(ctx, { w: 28, h: 10, material: 'steel', seed: 17 });
      break;
    case 'iceSlab':
      ctx.rotate(-0.32);
      drawIceRect(ctx, 28, 10, 5, true);
      break;
    case 'rubberPad':
      ctx.rotate(-0.32);
      drawRubberPad(ctx, 28, 12);
      break;
    case 'wheel':
      drawWheelVisual(ctx, 12, true);
      break;
    case 'gear':
      drawGearVisual(ctx, 12, 10, true);
      break;
    case 'spring':
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-12, 10);
      ctx.lineTo(-6, -2);
      ctx.lineTo(0, 6);
      ctx.lineTo(6, -6);
      ctx.lineTo(12, -10);
      ctx.stroke();
      break;
    case 'balloon':
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, 14);
      ctx.stroke();
      ctx.translate(0, -3);
      drawBalloonVisual(ctx, 10, '#ef4444', '#fde047');
      break;
    case 'fan':
      ctx.scale(0.62, 0.62);
      drawFanVisual(ctx, 36, 42, 0.6);
      break;
    case 'crate':
    case 'crateToy':
      drawCrateVisual(ctx, 22, 22, 0);
      break;
    case 'hinge':
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'rope':
      ctx.strokeStyle = '#e5a95c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-11, -8);
      ctx.quadraticCurveTo(0, 10, 11, -6);
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(-11, -8, 3, 0, Math.PI * 2);
      ctx.arc(11, -6, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'bomb':
      drawBombVisual(ctx, { r: 10, angle: 0, exploded: true, fuseTimer: 0, blastRadius: 0 }, 0.3);
      break;
    case 'bowling':
      drawBowlingVisual(ctx, 11.5);
      break;
    case 'iceCube':
      drawIceRect(ctx, 21, 21, 9, false);
      break;
    case 'cannon':
      drawCannonVisual(ctx, 11.5);
      break;
    default:
      break;
  }

  ctx.restore();
}
