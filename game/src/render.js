// Canvas 2D renderer for TUMBLEWORKS: alpine workshop backdrop, terrain, parts,
// constraints, force/impact particles, build ghost cursor, and slingshot trajectory.

import { PALETTE, PART_BY_ID, PHYSICS, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { drawConstraint, drawPartBody } from './parts.js';

export class ParticleSystem {
  constructor(rng) {
    this.rng = rng;
    this.particles = [];
    this.rings = [];
  }

  clear() {
    this.particles = [];
    this.rings = [];
  }

  emitImpactDust(x, y, nx, ny, impulse, material) {
    const intensity = Math.min(1, (impulse - 140) / 1100);
    const count = Math.max(3, Math.round(4 + intensity * 10));

    for (let i = 0; i < count; i++) {
      const spread = this.rng.range(-1.1, 1.1);
      const speed = this.rng.range(35, 165) * (0.45 + intensity);
      const baseAngle = Math.atan2(-ny, -nx) + spread;
      const isSpark = (material === 'steel' || material === 'iron') && this.rng.chance(0.55);

      this.particles.push({
        kind: isSpark ? 'spark' : 'dust',
        x: x + this.rng.range(-5, 5),
        y: y + this.rng.range(-5, 5),
        vx: Math.cos(baseAngle) * speed,
        vy: Math.sin(baseAngle) * speed - this.rng.range(10, 45),
        size: isSpark ? this.rng.range(2, 3.8) : this.rng.range(5, 13) * (0.6 + intensity * 0.6),
        age: 0,
        life: isSpark ? this.rng.range(0.22, 0.45) : this.rng.range(0.45, 0.95),
        rot: this.rng.range(0, Math.PI * 2),
        vrot: this.rng.range(-6, 6),
        color: isSpark
          ? this.rng.pick(['#fef08a', '#fb923c', '#ffffff'])
          : this.rng.pick(['#e7d7bf', '#cbb69a', '#b6a187']),
      });
    }

    // Splinters on hard wooden impacts
    if ((material === 'wood' || material === 'crate') && impulse > 460) {
      const splinters = Math.min(8, Math.round(intensity * 7) + 2);
      for (let i = 0; i < splinters; i++) {
        const ang = this.rng.range(-Math.PI, 0);
        const spd = this.rng.range(90, 260);
        this.particles.push({
          kind: 'splinter',
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: this.rng.range(8, 16),
          age: 0,
          life: this.rng.range(0.55, 1.15),
          rot: this.rng.range(0, Math.PI * 2),
          vrot: this.rng.range(-12, 12),
          color: this.rng.pick(['#c98a4b', '#a46831', '#e5b378']),
        });
      }
    }
  }

  emitJointBreak(x, y) {
    for (let i = 0; i < 12; i++) {
      const ang = this.rng.range(0, Math.PI * 2);
      const spd = this.rng.range(80, 260);
      this.particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: this.rng.range(2.5, 4.5),
        age: 0,
        life: this.rng.range(0.28, 0.62),
        rot: 0,
        vrot: 0,
        color: this.rng.pick(['#fef08a', '#f59e0b', '#fb7185', '#ffffff']),
      });
    }
    this.rings.push({ x, y, radius: 6, maxRadius: 42, age: 0, life: 0.28, color: '#fbbf24' });
  }

  emitExplosion(x, y, radius = 210) {
    this.rings.push({ x, y, radius: 14, maxRadius: radius * 0.92, age: 0, life: 0.45, color: '#fb923c' });
    this.rings.push({ x, y, radius: 8, maxRadius: radius * 0.56, age: 0, life: 0.3, color: '#fef08a' });

    // Fireball puffs
    for (let i = 0; i < 24; i++) {
      const ang = this.rng.range(0, Math.PI * 2);
      const spd = this.rng.range(50, 320);
      this.particles.push({
        kind: 'fire',
        x: x + this.rng.range(-14, 14),
        y: y + this.rng.range(-14, 14),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        size: this.rng.range(14, 34),
        age: 0,
        life: this.rng.range(0.32, 0.72),
        rot: 0,
        vrot: 0,
        color: this.rng.pick(['#fef08a', '#fb923c', '#ef4444', '#f97316']),
      });
    }

    // Rising smoke & debris splinters
    for (let i = 0; i < 22; i++) {
      const ang = this.rng.range(0, Math.PI * 2);
      const spd = this.rng.range(40, 230);
      this.particles.push({
        kind: 'smoke',
        x: x + this.rng.range(-18, 18),
        y: y + this.rng.range(-18, 18),
        vx: Math.cos(ang) * spd * 0.65,
        vy: Math.sin(ang) * spd * 0.65 - 75,
        size: this.rng.range(18, 36),
        age: 0,
        life: this.rng.range(0.8, 1.55),
        rot: 0,
        vrot: 0,
        color: this.rng.pick(['#475569', '#64748b', '#334155', '#94a3b8']),
      });
    }

    for (let i = 0; i < 16; i++) {
      const ang = this.rng.range(-Math.PI, 0.2);
      const spd = this.rng.range(140, 420);
      this.particles.push({
        kind: 'splinter',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: this.rng.range(9, 18),
        age: 0,
        life: this.rng.range(0.65, 1.25),
        rot: this.rng.range(0, Math.PI * 2),
        vrot: this.rng.range(-15, 15),
        color: this.rng.pick(['#d97706', '#92400e', '#475569', '#c98a4b']),
      });
    }
  }

  emitConfetti(x, y, count = 28) {
    const colors = ['#f59e0b', '#22c55e', '#38bdf8', '#f43f5e', '#fde047'];
    for (let i = 0; i < count; i++) {
      const ang = this.rng.range(-Math.PI * 0.9, -Math.PI * 0.1);
      const spd = this.rng.range(110, 320);
      this.particles.push({
        kind: 'confetti',
        x: x + this.rng.range(-18, 18),
        y: y + this.rng.range(-12, 12),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: this.rng.range(5, 9),
        age: 0,
        life: this.rng.range(1.1, 2.0),
        rot: this.rng.range(0, Math.PI * 2),
        vrot: this.rng.range(-10, 10),
        color: this.rng.pick(colors),
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'dust' || p.kind === 'smoke') {
        p.vx *= 0.95;
        p.vy = p.vy * 0.95 - 18 * dt;
        p.size += 12 * dt;
      } else if (p.kind === 'fire') {
        p.vx *= 0.92;
        p.vy = p.vy * 0.92 - 35 * dt;
        p.size *= 0.985;
      } else if (p.kind === 'confetti') {
        p.vx *= 0.985;
        p.vy += 260 * dt;
      } else {
        p.vy += 580 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.life) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.life;
      r.radius = r.maxRadius * (1 - Math.pow(1 - t, 2.4));
    }
  }

  draw(ctx) {
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      const alpha = Math.max(0, 1 - r.age / r.life);
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 4.5 * alpha + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.save();
      ctx.globalAlpha = p.kind === 'smoke' ? alpha * 0.58 : alpha * 0.9;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.kind === 'splinter') {
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#3b1e08';
        ctx.lineWidth = 0.8;
        ctx.fillRect(-p.size * 0.5, -2.2, p.size, 4.4);
        ctx.strokeRect(-p.size * 0.5, -2.2, p.size, 4.4);
      } else if (p.kind === 'confetti') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

function drawSkyAndMountains(ctx, time, windActive) {
  // Golden-hour alpine sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.52, PALETTE.skyMid);
  sky.addColorStop(0.86, PALETTE.skyHorizon);
  sky.addColorStop(1, '#f0be82');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Warm sun glow on upper-left sky
  const sunX = 1040;
  const sunY = 128;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 195);
  sunGrad.addColorStop(0, 'rgba(255, 251, 224, 0.95)');
  sunGrad.addColorStop(0.28, 'rgba(255, 232, 165, 0.5)');
  sunGrad.addColorStop(1, 'rgba(255, 220, 140, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 195, 0, Math.PI * 2);
  ctx.fill();

  // Drifting layered clouds
  const cloudDrift = (time * (windActive ? 34 : 7)) % (WORLD_WIDTH + 240);
  const clouds = [
    { x: 140, y: 112, s: 1.05 },
    { x: 470, y: 86, s: 0.85 },
    { x: 820, y: 130, s: 1.15 },
    { x: 1180, y: 94, s: 0.78 },
  ];
  for (const cl of clouds) {
    const cx = ((cl.x + cloudDrift) % (WORLD_WIDTH + 240)) - 120;
    ctx.save();
    ctx.translate(cx, cl.y);
    ctx.scale(cl.s, cl.s);
    ctx.fillStyle = 'rgba(255, 250, 240, 0.78)';
    ctx.beginPath();
    ctx.arc(-32, 4, 24, 0, Math.PI * 2);
    ctx.arc(0, -6, 32, 0, Math.PI * 2);
    ctx.arc(36, 4, 22, 0, Math.PI * 2);
    ctx.arc(14, 10, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Far alpine ridge silhouette
  ctx.fillStyle = 'rgba(71, 106, 138, 0.56)';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(0, 390);
  ctx.lineTo(175, 292);
  ctx.lineTo(340, 365);
  ctx.lineTo(540, 250);
  ctx.lineTo(720, 350);
  ctx.lineTo(930, 265);
  ctx.lineTo(1120, 345);
  ctx.lineTo(1280, 290);
  ctx.lineTo(1280, 560);
  ctx.closePath();
  ctx.fill();

  // Near pine-crested foothills
  ctx.fillStyle = 'rgba(54, 88, 102, 0.65)';
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.lineTo(0, 445);
  ctx.lineTo(140, 390);
  ctx.lineTo(295, 435);
  ctx.lineTo(485, 360);
  ctx.lineTo(660, 430);
  ctx.lineTo(845, 372);
  ctx.lineTo(1060, 438);
  ctx.lineTo(1280, 385);
  ctx.lineTo(1280, 620);
  ctx.closePath();
  ctx.fill();

  // Wind ribbon streaks if wind is enabled
  if (windActive) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const y = 92 + i * 44;
      const x = ((time * 420 + i * 173) % (WORLD_WIDTH + 180)) - 120;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 45, y - 5, x + 95, y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawDraftingGrid(ctx, modeState) {
  const alpha = modeState === 'build' ? 1 : 0.25;
  ctx.save();
  ctx.globalAlpha = alpha;
  const step = PHYSICS.gridSize;

  ctx.beginPath();
  ctx.strokeStyle = PALETTE.gridLine;
  ctx.lineWidth = 1;
  for (let x = 0; x <= WORLD_WIDTH; x += step) {
    if (x % (step * 4) === 0) continue;
    ctx.moveTo(x, 54);
    ctx.lineTo(x, WORLD_HEIGHT - 84);
  }
  for (let y = 54; y <= WORLD_HEIGHT - 84; y += step) {
    if (y % (step * 4) === 0) continue;
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_WIDTH, y);
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.strokeStyle = PALETTE.gridMajor;
  ctx.lineWidth = 1;
  for (let x = 0; x <= WORLD_WIDTH; x += step * 4) {
    ctx.moveTo(x, 54);
    ctx.lineTo(x, WORLD_HEIGHT - 84);
  }
  for (let y = 72; y <= WORLD_HEIGHT - 84; y += step * 4) {
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_WIDTH, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawTerrainBlock(ctx, b) {
  if (b.material === 'wood' || b.material === 'crate') {
    drawPartBody(ctx, b, 0, false);
    return;
  }

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);

  if (b.material === 'steel') {
    // Reinforced steel seismic shake table
    const hw = b.w * 0.5;
    const hh = b.h * 0.5;
    const grad = ctx.createLinearGradient(0, -hh, 0, hh);
    grad.addColorStop(0, '#94a3b8');
    grad.addColorStop(0.5, '#475569');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(-hw, -hh, b.w, b.h);
    // Hazard yellow-black stripes on shake table edges
    ctx.fillStyle = '#f59e0b';
    for (let x = -hw + 8; x < hw - 16; x += 28) {
      ctx.fillRect(x, hh - 6, 14, 5);
    }
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(-hw, -hh, b.w, b.h);
    ctx.restore();
    return;
  }

  const hw = b.w * 0.5;
  const hh = b.h * 0.5;

  // Stratified earth body
  const earthGrad = ctx.createLinearGradient(0, -hh, 0, hh);
  earthGrad.addColorStop(0, PALETTE.soilTop);
  earthGrad.addColorStop(0.24, PALETTE.soilMid);
  earthGrad.addColorStop(1, PALETTE.soilDeep);
  ctx.fillStyle = earthGrad;
  ctx.fillRect(-hw, -hh, b.w, b.h);

  // Subtle rock strata bands
  ctx.fillStyle = 'rgba(26, 18, 12, 0.24)';
  for (let y = -hh + 34; y < hh - 10; y += 36) {
    ctx.fillRect(-hw + 4, y, b.w - 8, 11);
  }

  // Embedded pebble flecks
  ctx.fillStyle = 'rgba(215, 190, 155, 0.14)';
  for (let x = -hw + 22; x < hw - 22; x += 54) {
    ctx.fillRect(x, -hh + 26, 14, 6);
    ctx.fillRect(x + 20, -hh + 56, 10, 5);
  }

  // Lush mossy grass turf cap
  ctx.fillStyle = PALETTE.grassTop;
  ctx.fillRect(-hw, -hh, b.w, 16);
  ctx.fillStyle = PALETTE.grassEdge;
  ctx.fillRect(-hw, -hh, b.w, 6);

  // Grass tufts
  ctx.fillStyle = '#3f7c2b';
  for (let x = -hw + 14; x < hw - 14; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, -hh + 15);
    ctx.lineTo(x + 6, -hh + 22);
    ctx.lineTo(x + 12, -hh + 15);
    ctx.fill();
  }

  ctx.strokeStyle = '#241a12';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(-hw, -hh, b.w, b.h);
  ctx.restore();
}

function drawWorldProps(ctx, meta, time, world) {
  // Canyon gorge river mist & timber retaining pilings
  if (meta.canyon) {
    const { leftX, rightX, deckY, floorY } = meta.canyon;
    const mistGrad = ctx.createLinearGradient(0, deckY + 60, 0, floorY);
    mistGrad.addColorStop(0, 'rgba(186, 224, 245, 0)');
    mistGrad.addColorStop(0.6, 'rgba(147, 197, 232, 0.32)');
    mistGrad.addColorStop(1, 'rgba(56, 128, 178, 0.65)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(leftX, deckY + 60, rightX - leftX, floorY - deckY - 60);

    // Shimmering river surface at bottom of canyon
    ctx.fillStyle = '#2b7ba6';
    ctx.fillRect(leftX, floorY - 22, rightX - leftX, 24);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 2;
    for (let x = leftX + 20; x < rightX - 40; x += 68) {
      const waveX = x + Math.sin(time * 2.5 + x * 0.04) * 8;
      ctx.beginPath();
      ctx.moveTo(waveX, floorY - 12);
      ctx.lineTo(waveX + 34, floorY - 12);
      ctx.stroke();
    }

    // Timber abutment retaining walls on cliff edges
    ctx.fillStyle = '#7c4a21';
    ctx.strokeStyle = '#3b1e08';
    ctx.lineWidth = 2;
    ctx.fillRect(leftX - 18, deckY + 4, 18, 92);
    ctx.strokeRect(leftX - 18, deckY + 4, 18, 92);
    ctx.fillRect(rightX, deckY + 4, 18, 92);
    ctx.strokeRect(rightX, deckY + 4, 18, 92);
  }

  // Shake-table hydraulic pistons in Quake Tower mode
  if (meta.shakeTable) {
    const st = meta.shakeTable;
    for (const px of [st.x + 70, st.x + st.w * 0.5, st.x + st.w - 70]) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(px - 18, st.y + st.h, 36, 24);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(px - 8, st.y + st.h - 4, 16, 16);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px - 18, st.y + st.h, 36, 24);
    }
  }

  // Checkered Finish Flag in Bridge Crossing
  if (meta.finishFlag) {
    const { x, y } = meta.finishFlag;
    ctx.save();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 96);
    ctx.stroke();

    // Waving checkered flag
    const wave = Math.sin(time * 5) * 3;
    const fx = x + 2;
    const fy = y - 94;
    const cols = 4;
    const rows = 3;
    const cw = 11;
    const ch = 10;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#0f172a' : '#f8fafc';
        ctx.fillRect(fx + c * cw, fy + r * ch + (c * wave) * 0.25, cw, ch);
      }
    }
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(fx, fy, cols * cw, rows * ch);

    // Banner tag
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(x - 32, y - 118, 68, 20);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FINISH', x + 2, y - 108);
    ctx.restore();
  }

  // Height Ruler in Quake Tower
  if (meta.heightRuler) {
    const { x, baseY, targetY, pixelsPerMeter } = meta.heightRuler;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, 120);
    ctx.stroke();

    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let m = 5; m <= 25; m += 5) {
      const py = baseY - m * pixelsPerMeter;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.beginPath();
      ctx.moveTo(x - 8, py);
      ctx.lineTo(x + 8, py);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${m}m`, x - 12, py);
    }

    // Target height dashed line
    ctx.strokeStyle = PALETTE.goalLine;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(x, targetY);
    ctx.lineTo(960, targetY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(22, 101, 52, 0.9)';
    ctx.fillRect(855, targetY - 22, 108, 20);
    ctx.fillStyle = '#bbf7d0';
    ctx.textAlign = 'center';
    ctx.fillText('TARGET 20m', 909, targetY - 12);
    ctx.restore();
  }

  // Collapse Line in Demolition
  if (meta.collapseLineY != null) {
    const cy = meta.collapseLineY;
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.moveTo(680, cy);
    ctx.lineTo(1160, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(127, 29, 29, 0.92)';
    ctx.fillRect(1024, cy - 24, 136, 22);
    ctx.fillStyle = '#fecaca';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('COLLAPSE LINE', 1092, cy - 13);

    // Timber slingshot fork post on artillery mound
    if (meta.slingshotOrigin) {
      const sx = meta.slingshotOrigin.x;
      const sy = meta.slingshotOrigin.y;
      ctx.strokeStyle = '#5c3314';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy + 64);
      ctx.lineTo(sx, sy + 18);
      ctx.lineTo(sx - 15, sy - 10);
      ctx.moveTo(sx, sy + 18);
      ctx.lineTo(sx + 15, sy - 10);
      ctx.stroke();

      ctx.strokeStyle = '#9a5b25';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy + 64);
      ctx.lineTo(sx, sy + 18);
      ctx.lineTo(sx - 15, sy - 10);
      ctx.moveTo(sx, sy + 18);
      ctx.lineTo(sx + 15, sy - 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Draw steel cliff / foundation anchor sockets
  for (const a of meta.anchors) {
    ctx.save();
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(a.x, a.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Earthquake seismograph badge when active
  if (world.quakeTime > 0) {
    ctx.save();
    const bx = WORLD_WIDTH * 0.5 - 115;
    const by = 64;
    ctx.fillStyle = 'rgba(127, 29, 29, 0.9)';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.fillRect(bx, by, 230, 34);
    ctx.strokeRect(bx, by, 230, 34);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`QUAKE ${world.quakeTime.toFixed(1)}s`, bx + 12, by + 17);

    // Live seismic waveform
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i <= 88; i += 4) {
      const wy = by + 17 + Math.sin(time * 36 + i * 0.4) * Math.sin(i * 0.14) * 10;
      if (i === 0) ctx.moveTo(bx + 126 + i, wy);
      else ctx.lineTo(bx + 126 + i, wy);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawContactShadows(ctx, world) {
  const terrains = world.bodies.filter((b) => b.isStatic && b.tag === 'terrain' && Math.abs(b.angle) < 0.05);
  ctx.save();
  for (const b of world.bodies) {
    if (b.isStatic || b.layer === 0) continue;
    const bottomY = b.y + (b.kind === 'circle' ? b.radius : Math.max(b.w, b.h) * 0.48);
    let bestGroundY = null;
    for (const t of terrains) {
      if (b.x >= t.x - t.w * 0.5 && b.x <= t.x + t.w * 0.5) {
        const topY = t.y - t.h * 0.5;
        if (topY >= bottomY - 12 && topY - bottomY < 58) {
          if (bestGroundY === null || topY < bestGroundY) bestGroundY = topY;
        }
      }
    }
    if (bestGroundY === null) continue;
    const gap = Math.max(0, bestGroundY - bottomY);
    const fade = Math.max(0, 1 - gap / 58);
    const radius = b.kind === 'circle' ? b.radius * 0.95 : Math.min(54, b.w * 0.42);
    ctx.fillStyle = `rgba(15, 23, 42, ${0.26 * fade})`;
    ctx.beginPath();
    ctx.ellipse(b.x, bestGroundY + 2, radius * (0.75 + 0.25 * fade), 4.5 * fade + 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawProjectileTrails(ctx, world) {
  for (const b of world.bodies) {
    if (!b.trail || b.trail.length < 2) continue;
    ctx.save();
    for (let i = 1; i < b.trail.length; i++) {
      const t = i / b.trail.length;
      ctx.strokeStyle = b.tag === 'projectile'
        ? `rgba(255, 237, 213, ${t * 0.72})`
        : `rgba(255, 255, 255, ${t * 0.35})`;
      ctx.lineWidth = Math.max(1.5, t * (b.kind === 'circle' ? b.radius * 0.7 : 7));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
      ctx.lineTo(b.trail[i].x, b.trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBuildOverlay(ctx, inputState, time) {
  if (!inputState) return;

  // Slingshot aiming preview
  if (inputState.slingshot && inputState.slingshot.active) {
    const sl = inputState.slingshot;
    const dx = sl.originX - sl.currX;
    const dy = sl.originY - sl.currY;
    const dist = Math.min(180, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const launchVx = Math.cos(ang) * dist * 6.4;
    const launchVy = Math.sin(ang) * dist * 6.4;

    ctx.save();
    // Elastic sling bands
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(sl.originX - 10, sl.originY - 6);
    ctx.lineTo(sl.currX, sl.currY);
    ctx.lineTo(sl.originX + 10, sl.originY - 6);
    ctx.stroke();

    // Dotted parabolic arc
    for (let i = 1; i <= 18; i++) {
      const t = i * 0.055;
      const px = sl.originX + launchVx * t;
      const py = sl.originY + launchVy * t + 0.5 * PHYSICS.gravity * t * t;
      const alpha = Math.max(0.15, 1 - i / 20);
      ctx.fillStyle = `rgba(255, 251, 235, ${alpha})`;
      ctx.strokeStyle = `rgba(15, 23, 42, ${alpha * 0.7})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2.5, 5.2 - i * 0.16), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Power badge
    const pct = Math.round((dist / 180) * 100);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(sl.currX - 38, sl.currY + 24, 76, 22);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`PWR ${pct}%`, sl.currX, sl.currY + 35);
    ctx.restore();
    return;
  }

  // Build cursor ghost preview
  if (inputState.modeState !== 'build' || !inputState.pointerInCanvas) return;
  const part = PART_BY_ID[inputState.selectedPart];
  if (!part) return;

  ctx.save();

  // Dragging beam or rope/spring between two points
  if (inputState.dragStart) {
    const start = inputState.dragStart;
    const end = inputState.cursor;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    if (part.kind === 'constraint') {
      drawConstraint(ctx, {
        type: part.constraintType,
        bodyA: null,
        bodyB: null,
        localAx: start.x,
        localAy: start.y,
        localBx: end.x,
        localBy: end.y,
        length: Math.max(20, len),
        tension: 0.25,
      });
    } else if (part.minLen) {
      const clampedLen = Math.max(part.minLen, Math.min(part.maxLen, len));
      const cx = start.x + Math.cos(angle) * clampedLen * 0.5;
      const cy = start.y + Math.sin(angle) * clampedLen * 0.5;
      drawPartBody(
        ctx,
        {
          kind: 'box',
          partType: part.id,
          material: part.material,
          x: cx,
          y: cy,
          w: clampedLen,
          h: part.h,
          angle,
          stress: 0,
          damage: 0,
        },
        time,
        true
      );
      // Dimension & angle callout pill positioned cleanly above snap rings
      const deg = Math.round(((angle * 180) / Math.PI + 360) % 360);
      drawBlueprintCallout(ctx, cx, Math.min(start.y, end.y) - 34, `${part.name} • ${Math.round(clampedLen)}px • ${deg}°`);
    }

    drawSnapRing(ctx, start.x, start.y, true);
    drawSnapRing(ctx, end.x, end.y, Boolean(inputState.snapPoint));
    ctx.restore();
    return;
  }

  // Hover preview
  const cx = inputState.cursor.x;
  const cy = inputState.cursor.y;
  const ang = inputState.rotation;

  if (part.kind === 'box' || part.kind === 'circle') {
    drawPartBody(
      ctx,
      {
        kind: part.kind,
        partType: part.id,
        material: part.material,
        x: cx,
        y: cy,
        w: part.w || 44,
        h: part.h || 44,
        radius: part.radius || 20,
        angle: ang,
        isMotor: Boolean(part.isMotor),
        stress: 0,
        damage: 0,
      },
      time,
      true
    );

    const deg = Math.round(((ang * 180) / Math.PI + 360) % 360);
    const label = part.kind === 'box' ? `${part.name} (${deg}°)` : part.name;
    drawBlueprintCallout(ctx, cx, cy - (part.radius || part.h * 0.5) - 24, label);
  } else if (part.id === 'hinge') {
    drawSnapRing(ctx, cx, cy, true);
    drawBlueprintCallout(ctx, cx, cy - 24, 'Click to Bolt Pin Hinge');
  } else if (part.kind === 'constraint') {
    drawSnapRing(ctx, cx, cy, Boolean(inputState.snapPoint));
    drawBlueprintCallout(ctx, cx, cy - 24, `Drag to attach ${part.name}`);
  }

  if (inputState.snapPoint) {
    drawSnapRing(ctx, inputState.snapPoint.x, inputState.snapPoint.y, true);
  }
  ctx.restore();
}

function drawSnapRing(ctx, x, y, locked) {
  ctx.save();
  ctx.strokeStyle = locked ? '#fbbf24' : '#38bdf8';
  ctx.lineWidth = locked ? 3 : 2;
  ctx.beginPath();
  ctx.arc(x, y, locked ? 13 : 9, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = locked ? 'rgba(251, 191, 36, 0.25)' : 'rgba(56, 189, 248, 0.18)';
  ctx.beginPath();
  ctx.arc(x, y, locked ? 13 : 9, 0, Math.PI * 2);
  ctx.fill();

  // Crosshair ticks
  ctx.beginPath();
  ctx.moveTo(x - 18, y);
  ctx.lineTo(x - 10, y);
  ctx.moveTo(x + 10, y);
  ctx.lineTo(x + 18, y);
  ctx.moveTo(x, y - 18);
  ctx.lineTo(x, y - 10);
  ctx.moveTo(x, y + 10);
  ctx.lineTo(x, y + 18);
  ctx.stroke();
  ctx.restore();
}

function drawBlueprintCallout(ctx, x, y, text) {
  ctx.save();
  ctx.font = 'bold 12px system-ui, sans-serif';
  const tw = ctx.measureText(text).width;
  const bw = tw + 18;
  const bh = 22;
  const rx = Math.max(12, Math.min(WORLD_WIDTH - bw - 12, x - bw * 0.5));
  const ry = Math.max(60, y - bh * 0.5);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(rx, ry, bw, bh, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fef3c7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, rx + bw * 0.5, ry + bh * 0.5 + 0.5);
  ctx.restore();
}

export function renderScene(ctx, world, meta, particles, inputState, time) {
  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  drawSkyAndMountains(ctx, time, world.windActive);

  // Subtle camera tremor during earthquakes
  if (world.quakeOffsetX || world.quakeOffsetY) {
    ctx.translate(world.quakeOffsetX, world.quakeOffsetY);
  }

  drawDraftingGrid(ctx, inputState ? inputState.modeState : 'play');
  drawWorldProps(ctx, meta, time, world);

  // Terrain blocks
  for (const b of world.bodies) {
    if (b.isStatic && b.tag === 'terrain') {
      drawTerrainBlock(ctx, b);
    }
  }

  drawContactShadows(ctx, world);
  drawProjectileTrails(ctx, world);

  // Background structural truss beams (layer 0) render behind ropes & foreground vehicles
  for (const b of world.bodies) {
    if (b.isStatic || b.layer !== 0) continue;
    drawPartBody(ctx, b, time, false);
  }

  // Draw ropes & springs
  for (const c of world.constraints) {
    if (c.type === 'rope' || c.type === 'spring') {
      drawConstraint(ctx, c);
    }
  }

  // Foreground dynamic bodies (non-wheels first, then wheels on top so hubs read clearly)
  for (const b of world.bodies) {
    if (b.isStatic || b.layer === 0 || b.partType === 'wheel') continue;
    drawPartBody(ctx, b, time, false);
  }
  for (const b of world.bodies) {
    if (b.isStatic || b.layer === 0 || b.partType !== 'wheel') continue;
    drawPartBody(ctx, b, time, false);
  }

  // Draw pin & weld bolts on top of parts
  for (const c of world.constraints) {
    if (c.type === 'pin' || c.type === 'weld') {
      drawConstraint(ctx, c);
    }
  }

  particles.draw(ctx);
  drawBuildOverlay(ctx, inputState, time);
  ctx.restore();
}
