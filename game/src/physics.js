// TUMBLEWORKS V2 — Custom 2D rigid-body & contraption physics engine
// Supports OBB rectangles, circles, pin joints, ropes, coil springs, buoyant balloons,
// aerodynamic wind fans, meshing clockwork gears, and radial bomb shockwaves.

import { SIM, MATERIALS } from './config.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function localToWorld(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return {
    x: body.x + lx * c - ly * s,
    y: body.y + lx * s + ly * c,
  };
}

export function worldToLocal(body, wx, wy) {
  const dx = wx - body.x;
  const dy = wy - body.y;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return {
    x: dx * c + dy * s,
    y: -dx * s + dy * c,
  };
}

function getRectVertices(body) {
  const hw = body.w * 0.5;
  const hh = body.h * 0.5;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return [
    { x: body.x - hw * c + hh * s, y: body.y - hw * s - hh * c },
    { x: body.x + hw * c + hh * s, y: body.y + hw * s - hh * c },
    { x: body.x + hw * c - hh * s, y: body.y + hw * s + hh * c },
    { x: body.x - hw * c - hh * s, y: body.y - hw * s + hh * c },
  ];
}

function projectVerts(verts, ax, ay) {
  let min = verts[0].x * ax + verts[0].y * ay;
  let max = min;
  for (let i = 1; i < verts.length; i++) {
    const p = verts[i].x * ax + verts[i].y * ay;
    if (p < min) min = p;
    if (p > max) max = p;
  }
  return { min, max };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rSum = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rSum * rSum) return null;
  const dist = Math.sqrt(d2) || 0.0001;
  const nx = dx / dist;
  const ny = dy / dist;
  const pen = rSum - dist;
  const cx = a.x + nx * (a.r - pen * 0.5);
  const cy = a.y + ny * (a.r - pen * 0.5);
  return { nx, ny, pen, contacts: [{ x: cx, y: cy }] };
}

function collideCircleRect(circle, rect) {
  const local = worldToLocal(rect, circle.x, circle.y);
  const hw = rect.w * 0.5;
  const hh = rect.h * 0.5;
  const clampedX = clamp(local.x, -hw, hw);
  const clampedY = clamp(local.y, -hh, hh);
  let dx = local.x - clampedX;
  let dy = local.y - clampedY;
  const d2 = dx * dx + dy * dy;

  if (d2 > circle.r * circle.r) return null;

  let lnx = 0;
  let lny = 0;
  let pen = 0;
  let lcx = clampedX;
  let lcy = clampedY;

  if (d2 > 1e-8) {
    const dist = Math.sqrt(d2);
    lnx = -dx / dist; // normal pointing from circle to rect
    lny = -dy / dist;
    pen = circle.r - dist;
  } else {
    // Circle center is inside rect
    const penX = hw - Math.abs(local.x);
    const penY = hh - Math.abs(local.y);
    if (penX < penY) {
      lnx = local.x >= 0 ? -1 : 1;
      lny = 0;
      pen = penX + circle.r;
      lcx = local.x >= 0 ? hw : -hw;
    } else {
      lnx = 0;
      lny = local.y >= 0 ? -1 : 1;
      pen = penY + circle.r;
      lcy = local.y >= 0 ? hh : -hh;
    }
  }

  const c = Math.cos(rect.angle);
  const s = Math.sin(rect.angle);
  const nx = lnx * c - lny * s;
  const ny = lnx * s + lny * c;
  const worldContact = localToWorld(rect, lcx, lcy);
  return { nx, ny, pen, contacts: [worldContact] };
}

function collideRectRect(a, b) {
  const va = getRectVertices(a);
  const vb = getRectVertices(b);
  const ca = Math.cos(a.angle);
  const sa = Math.sin(a.angle);
  const cb = Math.cos(b.angle);
  const sb = Math.sin(b.angle);

  const axes = [
    { x: ca, y: sa },
    { x: -sa, y: ca },
    { x: cb, y: sb },
    { x: -sb, y: cb },
  ];

  let minPen = Infinity;
  let bestAxis = null;

  for (let i = 0; i < 4; i++) {
    const ax = axes[i].x;
    const ay = axes[i].y;
    const pa = projectVerts(va, ax, ay);
    const pb = projectVerts(vb, ax, ay);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < minPen) {
      minPen = overlap;
      bestAxis = { x: ax, y: ay };
    }
  }

  // Ensure normal points from A to B
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if (dx * nx + dy * ny < 0) {
    nx = -nx;
    ny = -ny;
  }

  // Find support contacts from B inside A and A inside B
  const contacts = [];
  const supportB = findDeepestVertices(vb, -nx, -ny);
  const supportA = findDeepestVertices(va, nx, ny);

  for (const p of supportB) {
    if (pointInsideRect(p, a, minPen + 2.5)) contacts.push(p);
  }
  for (const p of supportA) {
    if (pointInsideRect(p, b, minPen + 2.5)) contacts.push(p);
  }

  if (contacts.length === 0) {
    const mid = supportB[0] || supportA[0] || { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
    contacts.push(mid);
  }

  // Keep up to 2 well-spaced contact points for crisp stacking
  if (contacts.length > 2) {
    let bestI = 0;
    let bestJ = 1;
    let maxD2 = -1;
    for (let i = 0; i < contacts.length; i++) {
      for (let j = i + 1; j < contacts.length; j++) {
        const ddx = contacts[i].x - contacts[j].x;
        const ddy = contacts[i].y - contacts[j].y;
        const d2 = ddx * ddx + ddy * ddy;
        if (d2 > maxD2) {
          maxD2 = d2;
          bestI = i;
          bestJ = j;
        }
      }
    }
    return { nx, ny, pen: minPen, contacts: [contacts[bestI], contacts[bestJ]] };
  }

  return { nx, ny, pen: minPen, contacts };
}

function findDeepestVertices(verts, nx, ny) {
  let best = -Infinity;
  for (let i = 0; i < verts.length; i++) {
    const d = verts[i].x * nx + verts[i].y * ny;
    if (d > best) best = d;
  }
  const out = [];
  for (let i = 0; i < verts.length; i++) {
    const d = verts[i].x * nx + verts[i].y * ny;
    if (d >= best - 1.5) out.push(verts[i]);
  }
  return out;
}

function pointInsideRect(pt, rect, margin) {
  const l = worldToLocal(rect, pt.x, pt.y);
  return Math.abs(l.x) <= rect.w * 0.5 + margin && Math.abs(l.y) <= rect.h * 0.5 + margin;
}

export class PhysicsWorld {
  constructor() {
    this.reset();
  }

  reset() {
    this.bodies = [];
    this.constraints = [];
    this.nextId = 1;
    this.time = 0;
    this.quakeTimer = 0;
    this.quakeStrength = 0;
    this.windTimer = 0;
    this.windDirection = 1;
    this.brokenCount = 0;
  }

  createBody(spec) {
    const mat = MATERIALS[spec.material] || MATERIALS.wood;
    const isStatic = Boolean(spec.isStatic);
    const shape = spec.shape || (spec.r ? 'circle' : 'rect');
    const w = spec.w || (spec.r ? spec.r * 2 : 40);
    const h = spec.h || (spec.r ? spec.r * 2 : 40);
    const r = spec.r || Math.min(w, h) * 0.5;

    let area = shape === 'circle' ? Math.PI * r * r : w * h;
    let mass = isStatic ? 0 : spec.mass != null ? spec.mass : Math.max(0.45, area * mat.density);
    let inertia = 0;
    if (!isStatic) {
      inertia =
        shape === 'circle'
          ? 0.5 * mass * r * r
          : (mass * (w * w + h * h)) / 12;
      if (spec.fixedRotation) inertia = 0;
    }

    const body = {
      id: this.nextId++,
      kind: spec.kind || 'block',
      shape,
      material: spec.material || 'wood',
      x: spec.x || 0,
      y: spec.y || 0,
      vx: spec.vx || 0,
      vy: spec.vy || 0,
      angle: spec.angle || 0,
      omega: spec.omega || 0,
      w,
      h,
      r,
      mass,
      invMass: isStatic || mass === 0 ? 0 : 1 / mass,
      inertia,
      invInertia: isStatic || inertia === 0 ? 0 : 1 / inertia,
      friction: spec.friction != null ? spec.friction : mat.friction,
      restitution: spec.restitution != null ? spec.restitution : mat.restitution,
      isStatic,
      noCollideWith: new Set(spec.noCollideWith || []),
      collisionGroup: spec.collisionGroup || 0,
      isTrussStrut: Boolean(spec.isTrussStrut),
      // Contraption capabilities
      motorSpeed: spec.motorSpeed || 0,
      motorTorque: spec.motorTorque || 0,
      liftForce: spec.liftForce || 0,
      fanThrust: spec.fanThrust || 0,
      fanRange: spec.fanRange || 280,
      fanHalfWidth: spec.fanHalfWidth || 54,
      bladePhase: spec.bladePhase || 0,
      gearTeeth: spec.gearTeeth || 0,
      gearDrive: spec.gearDrive || 0,
      isBomb: Boolean(spec.isBomb),
      fuseTimer: spec.fuseTimer != null ? spec.fuseTimer : 0,
      fuseMax: spec.fuseTimer != null ? spec.fuseTimer : 2.2,
      blastRadius: spec.blastRadius || 155,
      blastForce: spec.blastForce || 920,
      exploded: false,
      // Gameplay tags
      role: spec.role || 'build', // 'terrain' | 'build' | 'rover' | 'target' | 'payload' | 'projectile'
      isTargetCore: Boolean(spec.isTargetCore),
      isPayload: Boolean(spec.isPayload),
      payloadTons: spec.payloadTons || 0,
      hp: spec.hp != null ? spec.hp : mat.hp,
      maxHp: spec.hp != null ? spec.hp : mat.hp,
      shattered: false,
      stress: 0,
      impactCooldown: 0,
      trail: [],
      seed: spec.seed || this.nextId * 7919,
      label: spec.label || '',
      stripeColor: spec.stripeColor || null,
      accentColor: spec.accentColor || null,
    };

    this.bodies.push(body);
    return body;
  }

  addConstraint(spec) {
    const a = spec.bodyA || null;
    const b = spec.bodyB || null;
    const type = spec.type || 'pin';
    const worldA = spec.worldA || (a ? localToWorld(a, spec.localA?.x || 0, spec.localA?.y || 0) : { x: 0, y: 0 });
    const worldB =
      spec.worldB ||
      (type === 'pin' && spec.worldA
        ? spec.worldA
        : b
        ? localToWorld(b, spec.localB?.x || 0, spec.localB?.y || 0)
        : worldA);

    const localA = spec.localA || (a ? worldToLocal(a, worldA.x, worldA.y) : { x: worldA.x, y: worldA.y });
    const localB = spec.localB || (b ? worldToLocal(b, worldB.x, worldB.y) : { x: worldB.x, y: worldB.y });

    const dx = worldB.x - worldA.x;
    const dy = worldB.y - worldA.y;
    const initLen = Math.hypot(dx, dy);

    const c = {
      id: this.nextId++,
      type: spec.type || 'pin', // 'pin' | 'rope' | 'spring'
      bodyA: a,
      bodyB: b,
      localA,
      localB,
      length: spec.length != null ? spec.length : initLen,
      stiffness: spec.stiffness != null ? spec.stiffness : spec.type === 'spring' ? 18 : 0.92,
      damping: spec.damping != null ? spec.damping : spec.type === 'spring' ? 2.4 : 0.3,
      breakForce: spec.breakForce || 0,
      stress: 0,
      tension: 0,
      broken: false,
      role: spec.role || 'build',
      color: spec.color || null,
    };

    if (spec.disableCollide !== false && a && b && c.type === 'pin') {
      a.noCollideWith.add(b.id);
      b.noCollideWith.add(a.id);
    }

    this.constraints.push(c);
    return c;
  }

  removeBody(body) {
    const id = body.id;
    this.bodies = this.bodies.filter((b) => b.id !== id);
    this.constraints = this.constraints.filter(
      (c) => c.bodyA?.id !== id && c.bodyB?.id !== id
    );
  }

  triggerQuake(duration = SIM.quakeDuration, strength = 1.0) {
    this.quakeTimer = Math.max(this.quakeTimer, duration);
    this.quakeStrength = Math.max(this.quakeStrength, strength);
  }

  triggerWind(duration = SIM.windDuration, direction = 1) {
    this.windTimer = Math.max(this.windTimer, duration);
    this.windDirection = direction;
  }

  detonateBomb(x, y, radius = 165, force = 980, sourceBody = null) {
    for (const b of this.bodies) {
      if (b.isStatic || b === sourceBody || b.shattered) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist < radius && dist > 0.001) {
        const falloff = 1 - dist / radius;
        const impulse = force * falloff * falloff * Math.min(2.2, Math.sqrt(b.mass + 0.5));
        const nx = dx / dist;
        const ny = dy / dist - 0.25;
        b.vx += nx * impulse * b.invMass;
        b.vy += ny * impulse * b.invMass;
        b.omega += ((b.x - x) * 0.035) * falloff * (b.invInertia > 0 ? 1 : 0);
        b.hp -= falloff * 185;
        if (b.material === 'ice' && falloff > 0.35) {
          b.shattered = true;
        }
        if (b.isBomb && !b.exploded && falloff > 0.22) {
          b.fuseTimer = Math.min(b.fuseTimer || 0.14, 0.14);
        }
      }
    }

    // Break stressed joints near blast epicenter
    for (const c of this.constraints) {
      if (c.broken) continue;
      const pA = c.bodyA ? localToWorld(c.bodyA, c.localA.x, c.localA.y) : c.localA;
      const dist = Math.hypot(pA.x - x, pA.y - y);
      if (dist < radius * 0.65) {
        c.broken = true;
        this.brokenCount++;
      }
    }

    if (sourceBody) {
      sourceBody.exploded = true;
      sourceBody.shattered = true;
    }

    if (this.onExplode) {
      this.onExplode(x, y, radius);
    }
  }

  step(dt = SIM.dt) {
    const subDt = dt / SIM.substeps;
    this.time += dt;

    if (this.quakeTimer > 0) {
      this.quakeTimer = Math.max(0, this.quakeTimer - dt);
      if (this.quakeTimer === 0) this.quakeStrength = 0;
    }
    if (this.windTimer > 0) {
      this.windTimer = Math.max(0, this.windTimer - dt);
    }

    // Update bomb fuses and trails once per frame
    const bombsToBlast = [];
    for (const b of this.bodies) {
      if (b.impactCooldown > 0) b.impactCooldown = Math.max(0, b.impactCooldown - dt);
      b.stress *= 0.85;

      if (b.kind === 'fan') {
        b.bladePhase += dt * 16.5;
      }

      if (b.isBomb && !b.exploded && b.fuseTimer > 0) {
        b.fuseTimer -= dt;
        if (b.fuseTimer <= 0) {
          bombsToBlast.push(b);
        }
      }

      // Record motion trail for fast-moving projectiles/debris
      const spd = Math.hypot(b.vx, b.vy);
      if (!b.isStatic && (b.role === 'projectile' || spd > 210)) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 14) b.trail.shift();
      } else if (b.trail.length > 0) {
        b.trail.shift();
      }
    }

    for (const bomb of bombsToBlast) {
      if (!bomb.exploded) {
        this.detonateBomb(bomb.x, bomb.y, bomb.blastRadius, bomb.blastForce, bomb);
      }
    }

    for (let s = 0; s < SIM.substeps; s++) {
      this.applyForces(subDt);
      this.solveGears(subDt);
      this.solveSprings(subDt);
      this.integrateVelocities(subDt);

      const manifolds = this.detectCollisions();
      for (let it = 0; it < SIM.solverIterations; it++) {
        this.resolveCollisions(manifolds, it === 0);
        this.solveConstraints(subDt);
      }

      this.positionalCorrection(manifolds);
      this.integratePositions(subDt);
    }

    // Cleanup shattered/exploded bodies
    const shattered = this.bodies.filter((b) => b.shattered);
    if (shattered.length > 0) {
      for (const b of shattered) {
        if (this.onBreak && !b.exploded) {
          this.onBreak(b);
        }
      }
      const deadIds = new Set(shattered.map((b) => b.id));
      this.bodies = this.bodies.filter((b) => !deadIds.has(b.id));
      this.constraints = this.constraints.filter(
        (c) => !c.broken && !deadIds.has(c.bodyA?.id) && !deadIds.has(c.bodyB?.id)
      );
    } else {
      this.constraints = this.constraints.filter((c) => !c.broken);
    }
  }

  applyForces(dt) {
    const quakeAx =
      this.quakeTimer > 0
        ? (Math.sin(this.time * 41) * 0.65 + Math.cos(this.time * 67) * 0.35) *
          540 *
          this.quakeStrength
        : 0;
    const quakeAy =
      this.quakeTimer > 0
        ? Math.sin(this.time * 53) * 190 * this.quakeStrength
        : 0;

    for (const b of this.bodies) {
      if (b.isStatic) continue;

      // Gravity
      b.vy += (SIM.gravity + quakeAy) * dt;
      b.vx += quakeAx * dt;

      // Global wind
      if (this.windTimer > 0) {
        const areaFactor = clamp((b.w + b.h) / 90, 0.45, 2.2);
        const windAccel =
          (SIM.windForce * this.windDirection * areaFactor) / Math.max(0.7, b.mass);
        b.vx += windAccel * dt;
        b.vy -= Math.abs(windAccel) * 0.08 * dt;
      }

      // Buoyant balloon upward lift & self-righting
      if (b.liftForce > 0) {
        b.vy -= (b.liftForce * b.invMass) * dt;
        b.vx *= 0.992;
        b.vy *= 0.992;
        // Gently right balloon upright
        b.omega += (-b.angle * 9.5 - b.omega * 2.8) * dt;
      }

      // Motorized wheels
      if (b.motorSpeed !== 0 && b.invInertia > 0) {
        const diff = b.motorSpeed - b.omega;
        const maxDelta = (b.motorTorque || 18) * dt;
        b.omega += clamp(diff, -maxDelta, maxDelta);
      }

      // Clockwork powered gears
      if (b.gearDrive !== 0 && b.invInertia > 0) {
        const diff = b.gearDrive - b.omega;
        b.omega += clamp(diff, -22 * dt, 22 * dt);
      }
    }

    // Wind fans push bodies inside their directional slipstream
    for (const fan of this.bodies) {
      if (fan.kind !== 'fan' || !fan.fanThrust) continue;
      const dirX = Math.cos(fan.angle);
      const dirY = Math.sin(fan.angle);
      const perpX = -dirY;
      const perpY = dirX;

      if (this.onFanGust && Math.floor(this.time * 60) % 2 === 0) {
        this.onFanGust(fan, dirX, dirY);
      }

      for (const target of this.bodies) {
        if (target === fan || target.isStatic) continue;
        const rx = target.x - fan.x;
        const ry = target.y - fan.y;
        const along = rx * dirX + ry * dirY;
        if (along < 12 || along > fan.fanRange) continue;
        const across = Math.abs(rx * perpX + ry * perpY);
        const streamWidth = fan.fanHalfWidth + along * 0.14;
        if (across > streamWidth) continue;

        const falloff = (1 - along / fan.fanRange) * (1 - (across / streamWidth) * 0.6);
        const accel = (fan.fanThrust * falloff) / Math.max(0.55, target.mass);
        target.vx += dirX * accel * dt;
        target.vy += dirY * accel * dt;
        target.omega += dirX * 0.6 * falloff * dt;
      }
    }
  }

  solveGears(dt) {
    const gears = [];
    for (const b of this.bodies) {
      if (b.kind === 'gear') gears.push(b);
    }
    if (gears.length < 2) return;

    for (let i = 0; i < gears.length; i++) {
      for (let j = i + 1; j < gears.length; j++) {
        const g1 = gears[i];
        const g2 = gears[j];
        const dist = Math.hypot(g2.x - g1.x, g2.y - g1.y);
        const meshDist = g1.r + g2.r + 12;
        if (dist <= meshDist && dist >= (g1.r + g2.r) * 0.6) {
          // Coupled tooth velocity: r1*w1 + r2*w2 = 0 (opposite rotation)
          const targetW2 = -g1.omega * (g1.r / g2.r);
          const targetW1 = -g2.omega * (g2.r / g1.r);
          if (Math.abs(g1.gearDrive) > 0 && Math.abs(g2.gearDrive) === 0) {
            g2.omega += (targetW2 - g2.omega) * Math.min(1, 18 * dt);
          } else if (Math.abs(g2.gearDrive) > 0 && Math.abs(g1.gearDrive) === 0) {
            g1.omega += (targetW1 - g1.omega) * Math.min(1, 18 * dt);
          } else {
            const blend = 10 * dt;
            g1.omega += (targetW1 - g1.omega) * blend;
            g2.omega += (targetW2 - g2.omega) * blend;
          }

          if (this.onGearMesh && Math.abs(g1.omega) > 1.2) {
            this.onGearMesh((g1.x + g2.x) * 0.5, (g1.y + g2.y) * 0.5);
          }
        }
      }
    }

    // Transfer spinning gear rotation to any coaxial pinned wheels
    for (const c of this.constraints) {
      if (c.type !== 'pin' || c.broken || !c.bodyA || !c.bodyB) continue;
      if (c.bodyA.kind === 'gear' && c.bodyB.kind === 'wheel') {
        c.bodyB.omega += (c.bodyA.omega - c.bodyB.omega) * Math.min(1, 14 * dt);
      } else if (c.bodyB.kind === 'gear' && c.bodyA.kind === 'wheel') {
        c.bodyA.omega += (c.bodyB.omega - c.bodyA.omega) * Math.min(1, 14 * dt);
      }
    }
  }

  solveSprings(dt) {
    for (const c of this.constraints) {
      if (c.type !== 'spring' || c.broken) continue;
      const a = c.bodyA;
      const b = c.bodyB;
      const pA = a ? localToWorld(a, c.localA.x, c.localA.y) : c.localA;
      const pB = b ? localToWorld(b, c.localB.x, c.localB.y) : c.localB;

      const dx = pB.x - pA.x;
      const dy = pB.y - pA.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const nx = dx / dist;
      const ny = dy / dist;
      const stretch = dist - c.length;
      c.tension = clamp(stretch / Math.max(30, c.length), -1, 1);

      const rAx = a ? pA.x - a.x : 0;
      const rAy = a ? pA.y - a.y : 0;
      const rBx = b ? pB.x - b.x : 0;
      const rBy = b ? pB.y - b.y : 0;

      const vAx = a ? a.vx - a.omega * rAy : 0;
      const vAy = a ? a.vy + a.omega * rAx : 0;
      const vBx = b ? b.vx - b.omega * rBy : 0;
      const vBy = b ? b.vy + b.omega * rBx : 0;

      const relVel = (vBx - vAx) * nx + (vBy - vAy) * ny;
      const force = stretch * c.stiffness * 28 + relVel * c.damping * 14;
      const impulse = clamp(force * dt, -340, 340);

      if (a && !a.isStatic) {
        a.vx += nx * impulse * a.invMass;
        a.vy += ny * impulse * a.invMass;
        a.omega += (rAx * ny - rAy * nx) * impulse * a.invInertia;
      }
      if (b && !b.isStatic) {
        b.vx -= nx * impulse * b.invMass;
        b.vy -= ny * impulse * b.invMass;
        b.omega -= (rBx * ny - rBy * nx) * impulse * b.invInertia;
      }
    }
  }

  integrateVelocities(dt) {
    const linDamp = Math.pow(SIM.linearDamping, dt * 60);
    const angDamp = Math.pow(SIM.angularDamping, dt * 60);
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      b.vx = clamp(b.vx * linDamp, -SIM.maxSpeed, SIM.maxSpeed);
      b.vy = clamp(b.vy * linDamp, -SIM.maxSpeed, SIM.maxSpeed);
      b.omega = clamp(b.omega * angDamp, -SIM.maxOmega, SIM.maxOmega);
    }
  }

  detectCollisions() {
    const manifolds = [];
    const n = this.bodies.length;
    for (let i = 0; i < n; i++) {
      const a = this.bodies[i];
      for (let j = i + 1; j < n; j++) {
        const b = this.bodies[j];
        if (a.isStatic && b.isStatic) continue;
        if (a.noCollideWith.has(b.id) || b.noCollideWith.has(a.id)) continue;
        if (a.collisionGroup && a.collisionGroup === b.collisionGroup) continue;
        if (a.isTrussStrut || b.isTrussStrut) continue;

        // Broad-phase radius check
        const maxR = (a.shape === 'circle' ? a.r : Math.hypot(a.w, a.h) * 0.5) +
          (b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) * 0.5);
        if (Math.abs(a.x - b.x) > maxR || Math.abs(a.y - b.y) > maxR) continue;

        let hit = null;
        if (a.shape === 'circle' && b.shape === 'circle') {
          hit = collideCircleCircle(a, b);
        } else if (a.shape === 'circle' && b.shape === 'rect') {
          hit = collideCircleRect(a, b);
        } else if (a.shape === 'rect' && b.shape === 'circle') {
          hit = collideCircleRect(b, a);
          if (hit) {
            hit.nx = -hit.nx;
            hit.ny = -hit.ny;
          }
        } else {
          hit = collideRectRect(a, b);
        }

        if (hit && hit.pen > 0) {
          manifolds.push({ a, b, ...hit });
        }
      }
    }
    return manifolds;
  }

  resolveCollisions(manifolds, reportImpacts) {
    for (const m of manifolds) {
      const { a, b, nx, ny, contacts } = m;
      const eBase = Math.max(a.restitution, b.restitution);
      const mu = Math.sqrt(a.friction * b.friction);
      const invCount = 1 / contacts.length;

      for (const pt of contacts) {
        const rAx = pt.x - a.x;
        const rAy = pt.y - a.y;
        const rBx = pt.x - b.x;
        const rBy = pt.y - b.y;

        const vAx = a.vx - a.omega * rAy;
        const vAy = a.vy + a.omega * rAx;
        const vBx = b.vx - b.omega * rBy;
        const vBy = b.vy + b.omega * rBx;

        const rvx = vBx - vAx;
        const rvy = vBy - vAy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal > 0) continue;

        const e = Math.abs(velAlongNormal) < SIM.restitutionThreshold ? 0 : eBase;
        const rACrossN = rAx * ny - rAy * nx;
        const rBCrossN = rBx * ny - rBy * nx;
        const invMassSum =
          a.invMass +
          b.invMass +
          rACrossN * rACrossN * a.invInertia +
          rBCrossN * rBCrossN * b.invInertia;
        if (invMassSum <= 0) continue;

        const jn = (-(1 + e) * velAlongNormal) / invMassSum * invCount;
        const impX = jn * nx;
        const impY = jn * ny;

        a.vx -= impX * a.invMass;
        a.vy -= impY * a.invMass;
        a.omega -= (rAx * impY - rAy * impX) * a.invInertia;

        b.vx += impX * b.invMass;
        b.vy += impY * b.invMass;
        b.omega += (rBx * impY - rBy * impX) * b.invInertia;

        // Tangent friction impulse
        const tx = -ny;
        const ty = nx;
        const velAlongTangent = rvx * tx + rvy * ty;
        const rACrossT = rAx * ty - rAy * tx;
        const rBCrossT = rBx * ty - rBy * tx;
        const invMassT =
          a.invMass +
          b.invMass +
          rACrossT * rACrossT * a.invInertia +
          rBCrossT * rBCrossT * b.invInertia;

        if (invMassT > 0) {
          let jt = (-velAlongTangent / invMassT) * invCount;
          const maxF = jn * mu;
          jt = clamp(jt, -maxF, maxF);
          const fX = jt * tx;
          const fY = jt * ty;

          a.vx -= fX * a.invMass;
          a.vy -= fY * a.invMass;
          a.omega -= (rAx * fY - rAy * fX) * a.invInertia;

          b.vx += fX * b.invMass;
          b.vy += fY * b.invMass;
          b.omega += (rBx * fY - rBy * fX) * b.invInertia;
        }

        if (reportImpacts && jn > 95) {
          const severity = jn;
          if (!a.isStatic) a.stress = Math.min(1, a.stress + severity / 900);
          if (!b.isStatic) b.stress = Math.min(1, b.stress + severity / 900);

          // Ice shatters on severe shock; bombs detonate on heavy impact
          if (a.material === 'ice' && !a.isStatic && severity > 430) {
            a.hp -= severity * 0.35;
            if (a.hp <= 0) a.shattered = true;
          }
          if (b.material === 'ice' && !b.isStatic && severity > 430) {
            b.hp -= severity * 0.35;
            if (b.hp <= 0) b.shattered = true;
          }
          if (a.isBomb && !a.exploded && severity > 260) {
            a.fuseTimer = Math.min(a.fuseTimer || 0.05, 0.05);
          }
          if (b.isBomb && !b.exploded && severity > 260) {
            b.fuseTimer = Math.min(b.fuseTimer || 0.05, 0.05);
          }

          if (this.onImpact && a.impactCooldown <= 0 && b.impactCooldown <= 0) {
            a.impactCooldown = 0.07;
            b.impactCooldown = 0.07;
            this.onImpact(a, b, pt.x, pt.y, severity);
          }
        }
      }
    }
  }

  solveConstraints(dt) {
    for (const c of this.constraints) {
      if (c.broken || c.type === 'spring') continue;
      const a = c.bodyA;
      const b = c.bodyB;
      const pA = a ? localToWorld(a, c.localA.x, c.localA.y) : c.localA;
      const pB = b ? localToWorld(b, c.localB.x, c.localB.y) : c.localB;

      const dx = pB.x - pA.x;
      const dy = pB.y - pA.y;
      const dist = Math.hypot(dx, dy);

      if (c.type === 'rope') {
        if (dist <= c.length || dist < 0.0001) {
          c.tension = 0;
          continue;
        }
        const nx = dx / dist;
        const ny = dy / dist;
        const err = dist - c.length;
        c.tension = clamp(err / 16, 0.1, 1);

        const rAx = a ? pA.x - a.x : 0;
        const rAy = a ? pA.y - a.y : 0;
        const rBx = b ? pB.x - b.x : 0;
        const rBy = b ? pB.y - b.y : 0;

        const vAx = a ? a.vx - a.omega * rAy : 0;
        const vAy = a ? a.vy + a.omega * rAx : 0;
        const vBx = b ? b.vx - b.omega * rBy : 0;
        const vBy = b ? b.vy + b.omega * rBx : 0;

        const relV = (vBx - vAx) * nx + (vBy - vAy) * ny;
        const rACrossN = rAx * ny - rAy * nx;
        const rBCrossN = rBx * ny - rBy * nx;
        const invMassSum =
          (a ? a.invMass : 0) +
          (b ? b.invMass : 0) +
          (a ? rACrossN * rACrossN * a.invInertia : 0) +
          (b ? rBCrossN * rBCrossN * b.invInertia : 0);
        if (invMassSum <= 0) continue;

        const bias = (err * 0.42) / dt;
        const j = Math.max(0, (relV + bias) / invMassSum);
        const ix = j * nx;
        const iy = j * ny;

        if (a && !a.isStatic) {
          a.vx += ix * a.invMass;
          a.vy += iy * a.invMass;
          a.omega += (rAx * iy - rAy * ix) * a.invInertia;
        }
        if (b && !b.isStatic) {
          b.vx -= ix * b.invMass;
          b.vy -= iy * b.invMass;
          b.omega -= (rBx * iy - rBy * ix) * b.invInertia;
        }
        continue;
      }

      // Pin / hinge joint (2D point-to-point)
      const rAx = a ? pA.x - a.x : 0;
      const rAy = a ? pA.y - a.y : 0;
      const rBx = b ? pB.x - b.x : 0;
      const rBy = b ? pB.y - b.y : 0;

      const vAx = a ? a.vx - a.omega * rAy : 0;
      const vAy = a ? a.vy + a.omega * rAx : 0;
      const vBx = b ? b.vx - b.omega * rBy : 0;
      const vBy = b ? b.vy + b.omega * rBx : 0;

      const biasX = (dx * 0.36) / dt;
      const biasY = (dy * 0.36) / dt;
      const rvx = vBx - vAx + biasX;
      const rvy = vBy - vAy + biasY;

      const invA = a ? a.invMass : 0;
      const invB = b ? b.invMass : 0;
      const invIA = a ? a.invInertia : 0;
      const invIB = b ? b.invInertia : 0;

      const k11 = invA + invB + rAy * rAy * invIA + rBy * rBy * invIB;
      const k22 = invA + invB + rAx * rAx * invIA + rBx * rBx * invIB;
      const k12 = -rAx * rAy * invIA - rBx * rBy * invIB;
      const det = k11 * k22 - k12 * k12;
      if (Math.abs(det) < 1e-8) continue;

      const ix = -(k22 * rvx - k12 * rvy) / det;
      const iy = -(-k12 * rvx + k11 * rvy) / det;

      const mag = Math.hypot(ix, iy);
      c.stress = clamp(mag / 420, 0, 1);

      if (c.breakForce > 0 && mag > c.breakForce) {
        c.broken = true;
        this.brokenCount++;
        continue;
      }

      if (a && !a.isStatic) {
        a.vx -= ix * invA;
        a.vy -= iy * invA;
        a.omega -= (rAx * iy - rAy * ix) * invIA;
      }
      if (b && !b.isStatic) {
        b.vx += ix * invB;
        b.vy += iy * invB;
        b.omega += (rBx * iy - rBy * ix) * invIB;
      }
    }
  }

  positionalCorrection(manifolds) {
    for (const m of manifolds) {
      const { a, b, nx, ny, pen } = m;
      const invSum = a.invMass + b.invMass;
      if (invSum <= 0) continue;
      const corr = (Math.max(pen - SIM.slop, 0) / invSum) * SIM.posCorrection;
      const cx = corr * nx;
      const cy = corr * ny;
      if (!a.isStatic) {
        a.x -= cx * a.invMass;
        a.y -= cy * a.invMass;
      }
      if (!b.isStatic) {
        b.x += cx * b.invMass;
        b.y += cy * b.invMass;
      }
    }
  }

  integratePositions(dt) {
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.omega * dt;
    }
  }
}
