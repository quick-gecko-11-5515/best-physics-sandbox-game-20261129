// Custom 2D rigid-body physics engine with OBB-OBB SAT manifolds, circles,
// pin/weld/rope/spring constraints, motorized wheels, stress fracture, and hazards.

import { MATERIALS, PHYSICS } from './config.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dot(ax, ay, bx, by) {
  return ax * bx + ay * by;
}

function cross2D(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

export function localToWorld(body, lx, ly) {
  if (!body) return { x: lx, y: ly };
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return {
    x: body.x + lx * c - ly * s,
    y: body.y + lx * s + ly * c,
  };
}

export function worldToLocal(body, wx, wy) {
  if (!body) return { x: wx, y: wy };
  const dx = wx - body.x;
  const dy = wy - body.y;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return {
    x: dx * c + dy * s,
    y: -dx * s + dy * c,
  };
}

export function getBoxVertices(body) {
  const hw = body.w * 0.5;
  const hh = body.h * 0.5;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const ux = hw * c;
  const uy = hw * s;
  const vx = -hh * s;
  const vy = hh * c;
  return [
    { x: body.x - ux - vx, y: body.y - uy - vy },
    { x: body.x + ux - vx, y: body.y + uy - vy },
    { x: body.x + ux + vx, y: body.y + uy + vy },
    { x: body.x - ux + vx, y: body.y - uy + vy },
  ];
}

export function pointInsideBody(body, px, py, pad = 0) {
  if (body.kind === 'circle') {
    const dx = px - body.x;
    const dy = py - body.y;
    const r = body.radius + pad;
    return dx * dx + dy * dy <= r * r;
  }
  const local = worldToLocal(body, px, py);
  return (
    Math.abs(local.x) <= body.w * 0.5 + pad &&
    Math.abs(local.y) <= body.h * 0.5 + pad
  );
}

export function createBody(opts) {
  const mat = MATERIALS[opts.material || 'wood'] || MATERIALS.wood;
  const isStatic = Boolean(opts.isStatic);
  const kind = opts.kind || 'box';
  const w = opts.w || 60;
  const h = opts.h || 18;
  const radius = opts.radius || 20;

  let area = 0;
  let inertia = 0;
  if (kind === 'circle') {
    area = Math.PI * radius * radius;
  } else {
    area = w * h;
  }

  const mass = isStatic ? 0 : Math.max(0.4, (area / 900) * (opts.density ?? mat.density));
  if (!isStatic) {
    if (kind === 'circle') {
      inertia = 0.5 * mass * radius * radius;
    } else {
      inertia = (mass * (w * w + h * h)) / 12;
    }
  }

  return {
    id: opts.id,
    kind,
    partType: opts.partType || (kind === 'circle' ? 'iron_ball' : 'wood_beam'),
    material: mat.id,
    x: opts.x || 0,
    y: opts.y || 0,
    angle: opts.angle || 0,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    omega: opts.omega || 0,
    w,
    h,
    radius,
    mass,
    invMass: isStatic ? 0 : 1 / mass,
    inertia,
    invInertia: isStatic ? 0 : 1 / inertia,
    friction: opts.friction ?? mat.friction,
    restitution: opts.restitution ?? mat.restitution,
    breakImpulse: opts.breakImpulse ?? mat.breakImpulse,
    isStatic,
    isMotor: Boolean(opts.isMotor),
    motorSpeed: opts.motorSpeed ?? 0,
    motorTorque: opts.motorTorque ?? 0,
    collisionGroup: opts.collisionGroup ?? 0,
    categoryBits: opts.categoryBits ?? 0xffff,
    maskBits: opts.maskBits ?? 0xffff,
    layer: opts.layer ?? 1,
    tag: opts.tag || 'player',
    userBuilt: opts.userBuilt ?? false,
    stress: 0,
    damage: 0,
    broken: false,
    detonated: false,
    trail: [],
  };
}

export function createConstraint(opts) {
  const worldA = localToWorld(opts.bodyA, opts.localAx || 0, opts.localAy || 0);
  const worldB = localToWorld(opts.bodyB, opts.localBx || 0, opts.localBy || 0);
  const initialLength = Math.hypot(worldB.x - worldA.x, worldB.y - worldA.y);

  return {
    id: opts.id,
    type: opts.type || 'pin', // 'pin' | 'weld' | 'rope' | 'spring'
    bodyA: opts.bodyA || null,
    bodyB: opts.bodyB || null,
    localAx: opts.localAx || 0,
    localAy: opts.localAy || 0,
    localBx: opts.localBx || 0,
    localBy: opts.localBy || 0,
    length: opts.length ?? Math.max(8, initialLength),
    stiffness: opts.stiffness ?? (opts.type === 'spring' ? 18 : 0.88),
    damping: opts.damping ?? (opts.type === 'spring' ? 1.8 : 0.35),
    maxForce: opts.maxForce ?? (opts.type === 'rope' ? 2400 : opts.type === 'spring' ? 3200 : 4800),
    restAngle:
      opts.restAngle ??
      ((opts.bodyB ? opts.bodyB.angle : 0) - (opts.bodyA ? opts.bodyA.angle : 0)),
    tension: 0,
    broken: false,
    userBuilt: opts.userBuilt ?? false,
    tag: opts.tag || 'player',
  };
}

function computeAabb(body) {
  if (body.kind === 'circle') {
    return {
      minX: body.x - body.radius,
      maxX: body.x + body.radius,
      minY: body.y - body.radius,
      maxY: body.y + body.radius,
    };
  }
  const c = Math.abs(Math.cos(body.angle));
  const s = Math.abs(Math.sin(body.angle));
  const ex = body.w * 0.5 * c + body.h * 0.5 * s;
  const ey = body.w * 0.5 * s + body.h * 0.5 * c;
  return {
    minX: body.x - ex,
    maxX: body.x + ex,
    minY: body.y - ey,
    maxY: body.y + ey,
  };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const rSum = a.radius + b.radius;
  if (distSq >= rSum * rSum) return null;

  const dist = Math.sqrt(distSq);
  let nx = 1;
  let ny = 0;
  if (dist > 1e-5) {
    nx = dx / dist;
    ny = dy / dist;
  }
  const depth = rSum - dist;
  const px = a.x + nx * (a.radius - depth * 0.5);
  const py = a.y + ny * (a.radius - depth * 0.5);
  return {
    a,
    b,
    nx,
    ny,
    contacts: [{ x: px, y: py, depth }],
  };
}

function collideBoxCircle(box, circle) {
  const local = worldToLocal(box, circle.x, circle.y);
  const hw = box.w * 0.5;
  const hh = box.h * 0.5;
  const clampedX = clamp(local.x, -hw, hw);
  const clampedY = clamp(local.y, -hh, hh);

  let dx = local.x - clampedX;
  let dy = local.y - clampedY;
  let distSq = dx * dx + dy * dy;
  const r = circle.radius;

  if (distSq > r * r) return null;

  let localNx = 0;
  let localNy = 0;
  let depth = 0;
  let localPx = clampedX;
  let localPy = clampedY;

  if (distSq < 1e-6) {
    // Circle center is inside box: push out through nearest face
    const penX = hw - Math.abs(local.x);
    const penY = hh - Math.abs(local.y);
    if (penX < penY) {
      localNx = local.x < 0 ? -1 : 1;
      localNy = 0;
      depth = penX + r;
      localPx = local.x < 0 ? -hw : hw;
      localPy = local.y;
    } else {
      localNx = 0;
      localNy = local.y < 0 ? -1 : 1;
      depth = penY + r;
      localPx = local.x;
      localPy = local.y < 0 ? -hh : hh;
    }
  } else {
    const dist = Math.sqrt(distSq);
    localNx = dx / dist;
    localNy = dy / dist;
    depth = r - dist;
  }

  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  const nx = localNx * c - localNy * s;
  const ny = localNx * s + localNy * c;
  const worldP = localToWorld(box, localPx, localPy);

  return {
    a: box,
    b: circle,
    nx,
    ny,
    contacts: [{ x: worldP.x, y: worldP.y, depth }],
  };
}

function projectVerts(verts, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < verts.length; i++) {
    const p = verts[i].x * ax + verts[i].y * ay;
    if (p < min) min = p;
    if (p > max) max = p;
  }
  return { min, max };
}

function clipSegmentToLine(vIn, nx, ny, offset) {
  const vOut = [];
  if (vIn.length < 2) return vOut;
  const d0 = vIn[0].x * nx + vIn[0].y * ny - offset;
  const d1 = vIn[1].x * nx + vIn[1].y * ny - offset;
  if (d0 <= 0) vOut.push(vIn[0]);
  if (d1 <= 0) vOut.push(vIn[1]);
  if (d0 * d1 < 0) {
    const t = d0 / (d0 - d1);
    vOut.push({
      x: vIn[0].x + t * (vIn[1].x - vIn[0].x),
      y: vIn[0].y + t * (vIn[1].y - vIn[0].y),
    });
  }
  return vOut;
}

function findIncidentEdge(verts, refNx, refNy) {
  let minDot = Infinity;
  let bestIdx = 0;
  for (let i = 0; i < 4; i++) {
    const v0 = verts[i];
    const v1 = verts[(i + 1) & 3];
    const ex = v1.x - v0.x;
    const ey = v1.y - v0.y;
    const len = Math.hypot(ex, ey) || 1;
    // Outward normal for CW vertices in screen space (y-down): (ey, -ex)
    const nx = ey / len;
    const ny = -ex / len;
    const d = nx * refNx + ny * refNy;
    if (d < minDot) {
      minDot = d;
      bestIdx = i;
    }
  }
  return [verts[bestIdx], verts[(bestIdx + 1) & 3]];
}

function collideBoxBox(a, b) {
  const vertsA = getBoxVertices(a);
  const vertsB = getBoxVertices(b);

  const cosA = Math.cos(a.angle);
  const sinA = Math.sin(a.angle);
  const cosB = Math.cos(b.angle);
  const sinB = Math.sin(b.angle);

  const axes = [
    { x: cosA, y: sinA, owner: 'a', half: a.w * 0.5, sideHalf: a.h * 0.5, sideX: -sinA, sideY: cosA },
    { x: -sinA, y: cosA, owner: 'a', half: a.h * 0.5, sideHalf: a.w * 0.5, sideX: cosA, sideY: sinA },
    { x: cosB, y: sinB, owner: 'b', half: b.w * 0.5, sideHalf: b.h * 0.5, sideX: -sinB, sideY: cosB },
    { x: -sinB, y: cosB, owner: 'b', half: b.h * 0.5, sideHalf: b.w * 0.5, sideX: cosB, sideY: sinB },
  ];

  let bestPen = Infinity;
  let bestAxis = null;

  for (let i = 0; i < axes.length; i++) {
    const axis = axes[i];
    const pA = projectVerts(vertsA, axis.x, axis.y);
    const pB = projectVerts(vertsB, axis.x, axis.y);
    const overlap = Math.min(pA.max, pB.max) - Math.max(pA.min, pB.min);
    if (overlap <= 0) return null;
    if (overlap < bestPen) {
      bestPen = overlap;
      bestAxis = axis;
    }
  }

  let nx = bestAxis.x;
  let ny = bestAxis.y;
  const centerDx = b.x - a.x;
  const centerDy = b.y - a.y;
  if (centerDx * nx + centerDy * ny < 0) {
    nx = -nx;
    ny = -ny;
  }

  // Reference face clipping for stable 2-point contact manifold
  const refIsA = bestAxis.owner === 'a';
  const refBody = refIsA ? a : b;
  const incVerts = refIsA ? vertsB : vertsA;
  const refNx = refIsA ? nx : -nx;
  const refNy = refIsA ? ny : -ny;

  const sideNx = bestAxis.sideX;
  const sideNy = bestAxis.sideY;
  const refFaceDist = refBody.x * refNx + refBody.y * refNy + bestAxis.half;
  const sideCenter = refBody.x * sideNx + refBody.y * sideNy;

  let clipped = findIncidentEdge(incVerts, refNx, refNy);
  clipped = clipSegmentToLine(clipped, sideNx, sideNy, sideCenter + bestAxis.sideHalf);
  if (clipped.length < 2) return null;
  clipped = clipSegmentToLine(clipped, -sideNx, -sideNy, -(sideCenter - bestAxis.sideHalf));
  if (clipped.length < 2) return null;

  const contacts = [];
  for (let i = 0; i < clipped.length; i++) {
    const pt = clipped[i];
    const sep = pt.x * refNx + pt.y * refNy - refFaceDist;
    if (sep <= 0.5) {
      contacts.push({
        x: pt.x - refNx * sep * 0.5,
        y: pt.y - refNy * sep * 0.5,
        depth: Math.max(0.05, -sep),
      });
    }
  }

  if (contacts.length === 0) {
    contacts.push({
      x: (a.x + b.x) * 0.5,
      y: (a.y + b.y) * 0.5,
      depth: bestPen,
    });
  }

  return { a, b, nx, ny, contacts };
}

export class PhysicsWorld {
  constructor() {
    this.bodies = [];
    this.constraints = [];
    this.nextBodyId = 1;
    this.nextConstraintId = 1;
    this.time = 0;

    // Environmental test forces
    this.quakeTime = 0;
    this.quakeIntensity = 0;
    this.quakeOffsetX = 0;
    this.quakeOffsetY = 0;
    this.windActive = false;
    this.windStrength = 260;

    // Telemetry / callbacks
    this.impactCount = 0;
    this.maxImpactRecorded = 0;
    this.onImpact = null;
    this.onBreak = null;
    this.onExplode = null;
  }

  clear() {
    this.bodies = [];
    this.constraints = [];
    this.nextBodyId = 1;
    this.nextConstraintId = 1;
    this.time = 0;
    this.quakeTime = 0;
    this.quakeIntensity = 0;
    this.quakeOffsetX = 0;
    this.quakeOffsetY = 0;
    this.impactCount = 0;
    this.maxImpactRecorded = 0;
  }

  addBody(opts) {
    const body = createBody({ ...opts, id: opts.id ?? this.nextBodyId++ });
    if (body.id >= this.nextBodyId) this.nextBodyId = body.id + 1;
    this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    const idx = this.bodies.indexOf(body);
    if (idx !== -1) this.bodies.splice(idx, 1);
    this.constraints = this.constraints.filter(
      (c) => c.bodyA !== body && c.bodyB !== body
    );
  }

  addConstraint(opts) {
    const c = createConstraint({ ...opts, id: opts.id ?? this.nextConstraintId++ });
    if (c.id >= this.nextConstraintId) this.nextConstraintId = c.id + 1;
    this.constraints.push(c);
    return c;
  }

  removeConstraint(c) {
    const idx = this.constraints.indexOf(c);
    if (idx !== -1) this.constraints.splice(idx, 1);
  }

  findBodyAt(x, y, filterFn = null) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (filterFn && !filterFn(b)) continue;
      if (pointInsideBody(b, x, y, 4)) return b;
    }
    return null;
  }

  findBodiesAt(x, y, pad = 6) {
    const found = [];
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      if (pointInsideBody(this.bodies[i], x, y, pad)) found.push(this.bodies[i]);
    }
    return found;
  }

  triggerQuake(duration = 5.0, intensity = 1.0) {
    this.quakeTime = Math.max(this.quakeTime, duration);
    this.quakeIntensity = Math.max(this.quakeIntensity, intensity);
  }

  triggerExplosion(x, y, radius = 215, power = 980) {
    const affected = [];
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (b.isStatic) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;
      const falloff = Math.pow(1 - dist / radius, 1.35);
      const nx = dist > 1 ? dx / dist : 0;
      const ny = dist > 1 ? dy / dist : -1;
      const impulse = power * falloff;
      b.vx += nx * impulse * Math.min(1.4, b.invMass * 1.45);
      b.vy += (ny - 0.36) * impulse * Math.min(1.4, b.invMass * 1.45);
      b.omega += (nx * 4.5 + (b.id % 2 ? 1 : -1) * 3.2) * falloff;
      b.damage = Math.min(1, b.damage + falloff * 0.65);
      affected.push(b);

      if (b.material === 'explosive' && !b.detonated && dist > 6 && falloff > 0.35) {
        b.detonated = true;
      }
    }

    // Stress and snap nearby constraints
    for (let i = this.constraints.length - 1; i >= 0; i--) {
      const c = this.constraints[i];
      if (c.broken) continue;
      const pA = localToWorld(c.bodyA, c.localAx, c.localAy);
      const pB = localToWorld(c.bodyB, c.localBx, c.localBy);
      const mx = (pA.x + pB.x) * 0.5;
      const my = (pA.y + pB.y) * 0.5;
      const dist = Math.hypot(mx - x, my - y);
      if (dist < radius * 0.85) {
        c.broken = true;
        if (this.onBreak) this.onBreak({ x: mx, y: my, constraint: c });
      }
    }

    if (this.onExplode) {
      this.onExplode({ x, y, radius, power, affectedCount: affected.length });
    }
  }

  step(dt = PHYSICS.fixedDt) {
    const subDt = dt / PHYSICS.substeps;

    // Update quake state
    let quakeAccelX = 0;
    let quakeAccelY = 0;
    if (this.quakeTime > 0) {
      this.quakeTime = Math.max(0, this.quakeTime - dt);
      const env = Math.min(1, this.quakeTime * 2.5) * this.quakeIntensity;
      const wave1 = Math.sin(this.time * 29.0);
      const wave2 = Math.cos(this.time * 47.0) * 0.55;
      const wave3 = Math.sin(this.time * 13.0) * 0.35;
      quakeAccelX = (wave1 + wave2) * 560 * env;
      quakeAccelY = wave3 * 220 * env;
      this.quakeOffsetX = (wave1 + wave2 * 0.6) * 6.5 * env;
      this.quakeOffsetY = wave3 * 3.5 * env;
      if (this.quakeTime === 0) {
        this.quakeIntensity = 0;
        this.quakeOffsetX = 0;
        this.quakeOffsetY = 0;
      }
    } else {
      this.quakeOffsetX = 0;
      this.quakeOffsetY = 0;
    }

    const pendingExplosions = [];

    for (let s = 0; s < PHYSICS.substeps; s++) {
      this.time += subDt;

      // 1. Apply external forces (gravity, wind, quake, spring forces, wheel motors)
      for (let i = 0; i < this.bodies.length; i++) {
        const b = this.bodies[i];
        b.stress *= 0.92;
        if (b.isStatic) continue;

        b.vy += (PHYSICS.gravity + quakeAccelY) * subDt;
        b.vx += quakeAccelX * subDt;

        if (this.windActive) {
          const areaFactor = b.kind === 'circle' ? b.radius * 0.045 : (b.w + b.h) * 0.015;
          const gust = 1 + 0.25 * Math.sin(this.time * 3.8 + b.y * 0.02);
          b.vx += this.windStrength * gust * areaFactor * b.invMass * subDt;
        }

        if (b.isMotor) {
          const omegaErr = b.motorSpeed - b.omega;
          const torque = clamp(omegaErr * b.inertia * 18, -b.motorTorque, b.motorTorque);
          b.omega += torque * b.invInertia * subDt;
        }
      }

      // Apply continuous spring forces
      for (let i = 0; i < this.constraints.length; i++) {
        const c = this.constraints[i];
        if (c.broken || c.type !== 'spring') continue;
        this.applySpringForce(c, subDt);
      }

      // 2. Detect collisions
      const manifolds = this.detectCollisions();

      // 3. Iterative impulse solver (contacts + pin/weld/rope constraints)
      for (let iter = 0; iter < PHYSICS.solverIterations; iter++) {
        for (let i = 0; i < manifolds.length; i++) {
          this.solveContactVelocity(manifolds[i], iter === 0, pendingExplosions);
        }
        for (let i = 0; i < this.constraints.length; i++) {
          const c = this.constraints[i];
          if (c.broken || c.type === 'spring') continue;
          this.solveConstraintVelocity(c, subDt);
        }
      }

      // 4. Integrate positions
      for (let i = 0; i < this.bodies.length; i++) {
        const b = this.bodies[i];
        if (b.isStatic) continue;

        b.vx = clamp(b.vx * PHYSICS.linearDamping, -PHYSICS.maxLinearSpeed, PHYSICS.maxLinearSpeed);
        b.vy = clamp(b.vy * PHYSICS.linearDamping, -PHYSICS.maxLinearSpeed, PHYSICS.maxLinearSpeed);
        b.omega = clamp(b.omega * PHYSICS.angularDamping, -PHYSICS.maxAngularSpeed, PHYSICS.maxAngularSpeed);

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.angle += b.omega * subDt;
      }

      // 5. Positional stabilization (contacts + pin/weld/rope constraints)
      for (let pIter = 0; pIter < PHYSICS.positionIterations; pIter++) {
        for (let i = 0; i < manifolds.length; i++) {
          this.solveContactPosition(manifolds[i]);
        }
        for (let i = 0; i < this.constraints.length; i++) {
          const c = this.constraints[i];
          if (c.broken || c.type === 'spring') continue;
          this.solveConstraintPosition(c);
        }
      }
    }

    // Update projectile motion trails
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (b.isStatic) continue;
      const speed = Math.hypot(b.vx, b.vy);
      if (b.tag === 'projectile' || speed > 360) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 14) b.trail.shift();
      } else if (b.trail.length > 0) {
        b.trail.shift();
      }
    }

    // Handle chain explosions & detonated TNT kegs
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (b.material === 'explosive' && b.detonated) {
        pendingExplosions.push({ x: b.x, y: b.y, body: b });
      }
    }
    for (let i = 0; i < pendingExplosions.length; i++) {
      const ev = pendingExplosions[i];
      if (ev.body) this.removeBody(ev.body);
      this.triggerExplosion(ev.x, ev.y, 225, 1020);
    }

    // Prune broken constraints
    this.constraints = this.constraints.filter((c) => !c.broken);
  }

  detectCollisions() {
    const manifolds = [];
    const n = this.bodies.length;
    const aabbs = new Array(n);
    for (let i = 0; i < n; i++) aabbs[i] = computeAabb(this.bodies[i]);

    for (let i = 0; i < n; i++) {
      const a = this.bodies[i];
      const boxA = aabbs[i];
      for (let j = i + 1; j < n; j++) {
        const b = this.bodies[j];
        if (a.isStatic && b.isStatic) continue;
        if (a.collisionGroup < 0 && a.collisionGroup === b.collisionGroup) continue;
        if ((a.categoryBits & b.maskBits) === 0 || (b.categoryBits & a.maskBits) === 0) continue;

        const boxB = aabbs[j];
        if (
          boxA.maxX < boxB.minX ||
          boxA.minX > boxB.maxX ||
          boxA.maxY < boxB.minY ||
          boxA.minY > boxB.maxY
        ) {
          continue;
        }

        let m = null;
        if (a.kind === 'circle' && b.kind === 'circle') {
          m = collideCircleCircle(a, b);
        } else if (a.kind === 'box' && b.kind === 'circle') {
          m = collideBoxCircle(a, b);
        } else if (a.kind === 'circle' && b.kind === 'box') {
          m = collideBoxCircle(b, a);
        } else {
          m = collideBoxBox(a, b);
        }

        if (m) manifolds.push(m);
      }
    }
    return manifolds;
  }

  solveContactVelocity(manifold, recordEvents, pendingExplosions) {
    const { a, b, nx, ny, contacts } = manifold;
    const invMassSum = a.invMass + b.invMass;
    if (invMassSum === 0) return;

    const eBase = Math.min(a.restitution, b.restitution);
    const mu = Math.sqrt(a.friction * b.friction);
    const count = contacts.length;

    for (let i = 0; i < count; i++) {
      const cp = contacts[i];
      const rax = cp.x - a.x;
      const ray = cp.y - a.y;
      const rbx = cp.x - b.x;
      const rby = cp.y - b.y;

      const vax = a.vx - a.omega * ray;
      const vay = a.vy + a.omega * rax;
      const vbx = b.vx - b.omega * rby;
      const vby = b.vy + b.omega * rbx;

      const rvx = vbx - vax;
      const rvy = vby - vay;
      const velAlongNormal = rvx * nx + rvy * ny;
      if (velAlongNormal > 0) continue;

      const raCrossN = cross2D(rax, ray, nx, ny);
      const rbCrossN = cross2D(rbx, rby, nx, ny);
      const denom =
        invMassSum +
        raCrossN * raCrossN * a.invInertia +
        rbCrossN * rbCrossN * b.invInertia;

      const e = -velAlongNormal > PHYSICS.restitutionThreshold ? eBase : 0;
      const j = (-(1 + e) * velAlongNormal) / (denom * count);
      const impX = j * nx;
      const impY = j * ny;

      a.vx -= impX * a.invMass;
      a.vy -= impY * a.invMass;
      a.omega -= cross2D(rax, ray, impX, impY) * a.invInertia;

      b.vx += impX * b.invMass;
      b.vy += impY * b.invMass;
      b.omega += cross2D(rbx, rby, impX, impY) * b.invInertia;

      // Impact telemetry & TNT detonation
      if (recordEvents && j > 140) {
        this.impactCount++;
        if (j > this.maxImpactRecorded) this.maxImpactRecorded = j;
        a.stress = Math.min(1, a.stress + j / (a.breakImpulse || 2000));
        b.stress = Math.min(1, b.stress + j / (b.breakImpulse || 2000));

        if (a.material === 'explosive' && !a.detonated && j > a.breakImpulse) {
          a.detonated = true;
        }
        if (b.material === 'explosive' && !b.detonated && j > b.breakImpulse) {
          b.detonated = true;
        }
        if (this.onImpact) {
          this.onImpact({ x: cp.x, y: cp.y, nx, ny, impulse: j, a, b });
        }
      }

      // Coulomb friction impulse
      const vax2 = a.vx - a.omega * ray;
      const vay2 = a.vy + a.omega * rax;
      const vbx2 = b.vx - b.omega * rby;
      const vby2 = b.vy + b.omega * rbx;
      const rvx2 = vbx2 - vax2;
      const rvy2 = vby2 - vay2;

      let tx = rvx2 - (rvx2 * nx + rvy2 * ny) * nx;
      let ty = rvy2 - (rvx2 * nx + rvy2 * ny) * ny;
      const tLen = Math.hypot(tx, ty);
      if (tLen > 1e-5) {
        tx /= tLen;
        ty /= tLen;
        const raCrossT = cross2D(rax, ray, tx, ty);
        const rbCrossT = cross2D(rbx, rby, tx, ty);
        const tDenom =
          invMassSum +
          raCrossT * raCrossT * a.invInertia +
          rbCrossT * rbCrossT * b.invInertia;
        let jt = -(rvx2 * tx + rvy2 * ty) / (tDenom * count);
        const maxJt = j * mu;
        jt = clamp(jt, -maxJt, maxJt);
        const fX = jt * tx;
        const fY = jt * ty;

        a.vx -= fX * a.invMass;
        a.vy -= fY * a.invMass;
        a.omega -= cross2D(rax, ray, fX, fY) * a.invInertia;

        b.vx += fX * b.invMass;
        b.vy += fY * b.invMass;
        b.omega += cross2D(rbx, rby, fX, fY) * b.invInertia;
      }
    }
  }

  solveContactPosition(manifold) {
    const { a, b, nx, ny, contacts } = manifold;
    const invMassSum = a.invMass + b.invMass;
    if (invMassSum === 0) return;

    let maxDepth = 0;
    for (let i = 0; i < contacts.length; i++) {
      if (contacts[i].depth > maxDepth) maxDepth = contacts[i].depth;
    }
    const corr = (Math.max(maxDepth - PHYSICS.slop, 0) / invMassSum) * PHYSICS.baumgarte;
    const cx = corr * nx;
    const cy = corr * ny;
    a.x -= cx * a.invMass;
    a.y -= cy * a.invMass;
    b.x += cx * b.invMass;
    b.y += cy * b.invMass;
  }

  applySpringForce(c, dt) {
    const a = c.bodyA;
    const b = c.bodyB;
    const pA = localToWorld(a, c.localAx, c.localAy);
    const pB = localToWorld(b, c.localBx, c.localBy);
    const dx = pB.x - pA.x;
    const dy = pB.y - pA.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-4) return;
    const nx = dx / dist;
    const ny = dy / dist;

    const rax = a ? pA.x - a.x : 0;
    const ray = a ? pA.y - a.y : 0;
    const rbx = b ? pB.x - b.x : 0;
    const rby = b ? pB.y - b.y : 0;

    const vax = a ? a.vx - a.omega * ray : 0;
    const vay = a ? a.vy + a.omega * rax : 0;
    const vbx = b ? b.vx - b.omega * rby : 0;
    const vby = b ? b.vy + b.omega * rbx : 0;

    const stretch = dist - c.length;
    const relVel = (vbx - vax) * nx + (vby - vay) * ny;
    const force = stretch * c.stiffness + relVel * c.damping;
    const imp = clamp(force * dt, -350, 350);

    c.tension = clamp(Math.abs(stretch) / Math.max(24, c.length * 0.42), 0, 1.4);

    if (a && !a.isStatic) {
      a.vx += nx * imp * a.invMass;
      a.vy += ny * imp * a.invMass;
      a.omega += cross2D(rax, ray, nx * imp, ny * imp) * a.invInertia;
    }
    if (b && !b.isStatic) {
      b.vx -= nx * imp * b.invMass;
      b.vy -= ny * imp * b.invMass;
      b.omega -= cross2D(rbx, rby, nx * imp, ny * imp) * b.invInertia;
    }
  }

  solveConstraintVelocity(c, dt) {
    const a = c.bodyA;
    const b = c.bodyB;
    const invMa = a ? a.invMass : 0;
    const invMb = b ? b.invMass : 0;
    const invIa = a ? a.invInertia : 0;
    const invIb = b ? b.invInertia : 0;
    if (invMa + invMb === 0) return;

    const pA = localToWorld(a, c.localAx, c.localAy);
    const pB = localToWorld(b, c.localBx, c.localBy);
    const rax = a ? pA.x - a.x : 0;
    const ray = a ? pA.y - a.y : 0;
    const rbx = b ? pB.x - b.x : 0;
    const rby = b ? pB.y - b.y : 0;

    const vax = a ? a.vx - a.omega * ray : 0;
    const vay = a ? a.vy + a.omega * rax : 0;
    const vbx = b ? b.vx - b.omega * rby : 0;
    const vby = b ? b.vy + b.omega * rbx : 0;

    if (c.type === 'rope') {
      const dx = pB.x - pA.x;
      const dy = pB.y - pA.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= c.length || dist < 1e-4) {
        c.tension *= 0.88;
        return;
      }
      const nx = dx / dist;
      const ny = dy / dist;
      const relVel = (vbx - vax) * nx + (vby - vay) * ny;
      const bias = ((dist - c.length) / dt) * 0.18;
      const raCrossN = cross2D(rax, ray, nx, ny);
      const rbCrossN = cross2D(rbx, rby, nx, ny);
      const k = invMa + invMb + raCrossN * raCrossN * invIa + rbCrossN * rbCrossN * invIb;
      const j = -(relVel + bias) / (k || 1);
      if (j < 0) {
        const ix = j * nx;
        const iy = j * ny;
        if (a && !a.isStatic) {
          a.vx -= ix * invMa;
          a.vy -= iy * invMa;
          a.omega -= cross2D(rax, ray, ix, iy) * invIa;
        }
        if (b && !b.isStatic) {
          b.vx += ix * invMb;
          b.vy += iy * invMb;
          b.omega += cross2D(rbx, rby, ix, iy) * invIb;
        }
        const forceMag = Math.abs(j) / dt;
        c.tension = clamp(forceMag / (c.maxForce * 0.45), 0, 1.3);
        if (forceMag > c.maxForce * 4.2) {
          c.broken = true;
          if (this.onBreak) {
            this.onBreak({ x: (pA.x + pB.x) * 0.5, y: (pA.y + pB.y) * 0.5, constraint: c });
          }
        }
      }
      return;
    }

    // Pin or Weld joint: 2D point-to-point velocity constraint
    const ex = pB.x - pA.x;
    const ey = pB.y - pA.y;
    const rvx = vbx - vax + (ex / dt) * 0.16;
    const rvy = vby - vay + (ey / dt) * 0.16;

    const k11 = invMa + invMb + ray * ray * invIa + rby * rby * invIb;
    const k12 = -rax * ray * invIa - rbx * rby * invIb;
    const k22 = invMa + invMb + rax * rax * invIa + rbx * rbx * invIb;
    const det = k11 * k22 - k12 * k12;
    if (Math.abs(det) < 1e-8) return;

    const jx = -(k22 * rvx - k12 * rvy) / det;
    const jy = -(-k12 * rvx + k11 * rvy) / det;

    if (a && !a.isStatic) {
      a.vx -= jx * invMa;
      a.vy -= jy * invMa;
      a.omega -= cross2D(rax, ray, jx, jy) * invIa;
    }
    if (b && !b.isStatic) {
      b.vx += jx * invMb;
      b.vy += jy * invMb;
      b.omega += cross2D(rbx, rby, jx, jy) * invIb;
    }

    const impulseMag = Math.hypot(jx, jy);
    c.tension = clamp(impulseMag / 480, 0, 1.2);
    if (c.maxForce < Infinity && impulseMag > c.maxForce) {
      c.broken = true;
      if (this.onBreak) {
        this.onBreak({ x: (pA.x + pB.x) * 0.5, y: (pA.y + pB.y) * 0.5, constraint: c });
      }
      return;
    }

    // Weld also locks relative angle
    if (c.type === 'weld' && invIa + invIb > 0) {
      const angA = a ? a.angle : 0;
      const angB = b ? b.angle : 0;
      const angErr = angB - angA - c.restAngle;
      const relOmega = (b ? b.omega : 0) - (a ? a.omega : 0);
      const angImp = -(relOmega + (angErr / dt) * 0.2) / (invIa + invIb);
      if (a && !a.isStatic) a.omega -= angImp * invIa;
      if (b && !b.isStatic) b.omega += angImp * invIb;
    }
  }

  solveConstraintPosition(c) {
    const a = c.bodyA;
    const b = c.bodyB;
    const invMa = a ? a.invMass : 0;
    const invMb = b ? b.invMass : 0;
    const invSum = invMa + invMb;
    if (invSum === 0) return;

    const pA = localToWorld(a, c.localAx, c.localAy);
    const pB = localToWorld(b, c.localBx, c.localBy);
    const dx = pB.x - pA.x;
    const dy = pB.y - pA.y;

    if (c.type === 'rope') {
      const dist = Math.hypot(dx, dy);
      if (dist <= c.length || dist < 1e-4) return;
      const excess = (dist - c.length) * 0.55;
      const cx = (dx / dist) * (excess / invSum);
      const cy = (dy / dist) * (excess / invSum);
      if (a && !a.isStatic) {
        a.x += cx * invMa;
        a.y += cy * invMa;
      }
      if (b && !b.isStatic) {
        b.x -= cx * invMb;
        b.y -= cy * invMb;
      }
      return;
    }

    // Pin / weld positional correction
    const corr = 0.45 / invSum;
    if (a && !a.isStatic) {
      a.x += dx * corr * invMa;
      a.y += dy * corr * invMa;
    }
    if (b && !b.isStatic) {
      b.x -= dx * corr * invMb;
      b.y -= dy * corr * invMb;
    }
  }
}
