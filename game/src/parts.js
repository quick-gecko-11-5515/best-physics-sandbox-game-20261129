// Procedural tactile material rendering for parts, constraints, and toolbar icons.

import { MATERIALS, PART_BY_ID } from './config.js';
import { localToWorld } from './physics.js';

function drawWoodBeam(ctx, w, h, stress, damage) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const mat = MATERIALS.wood;

  const grad = ctx.createLinearGradient(0, -hh, 0, hh);
  grad.addColorStop(0, mat.highlight);
  grad.addColorStop(0.28, mat.fill);
  grad.addColorStop(0.85, mat.fillDark);
  grad.addColorStop(1, '#6b3b15');
  ctx.fillStyle = grad;
  ctx.fillRect(-hw, -hh, w, h);

  // Organic woodgrain streaks
  ctx.strokeStyle = 'rgba(78, 44, 17, 0.36)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let y = -hh + 3.5; y < hh - 2; y += 4.2) {
    ctx.moveTo(-hw + 3, y);
    ctx.bezierCurveTo(-hw * 0.3, y + 1.1, hw * 0.3, y - 1.1, hw - 3, y + 0.4);
  }
  ctx.stroke();

  // Top edge specular lip
  ctx.fillStyle = 'rgba(255, 240, 205, 0.25)';
  ctx.fillRect(-hw + 1, -hh + 1, w - 2, 2.5);

  // Brass end rivets / joint plates
  const inset = Math.min(11, hw * 0.32);
  ctx.fillStyle = '#d99b38';
  ctx.strokeStyle = '#5c3a0b';
  ctx.lineWidth = 1;
  for (const rx of [-hw + inset, hw - inset]) {
    ctx.beginPath();
    ctx.arc(rx, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Stress glow / damage cracks
  if (stress > 0.25) {
    ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.45, (stress - 0.25) * 0.6)})`;
    ctx.fillRect(-hw, -hh, w, h);
  }
  if (damage > 0.25) {
    ctx.strokeStyle = '#3b1e08';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-6, -hh);
    ctx.lineTo(-1, -1);
    ctx.lineTo(5, hh);
    ctx.stroke();
  }

  ctx.strokeStyle = mat.stroke;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-hw, -hh, w, h);
}

function drawSteelGirder(ctx, w, h, stress) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const mat = MATERIALS.steel;

  const grad = ctx.createLinearGradient(0, -hh, 0, hh);
  grad.addColorStop(0, mat.highlight);
  grad.addColorStop(0.24, mat.fill);
  grad.addColorStop(0.76, mat.fillDark);
  grad.addColorStop(1, '#253240');
  ctx.fillStyle = grad;
  ctx.fillRect(-hw, -hh, w, h);

  // Flanges top & bottom
  ctx.fillStyle = 'rgba(226, 238, 250, 0.28)';
  ctx.fillRect(-hw + 1, -hh + 1, w - 2, 3);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fillRect(-hw + 1, hh - 3.5, w - 2, 2.5);

  // Diagonal truss web cutouts
  const step = 22;
  const startX = -hw + 14;
  const endX = hw - 14;
  ctx.strokeStyle = 'rgba(20, 31, 44, 0.68)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  let dir = 1;
  for (let x = startX; x < endX - 6; x += step) {
    const nextX = Math.min(endX, x + step);
    ctx.moveTo(x, dir > 0 ? -hh + 4 : hh - 4);
    ctx.lineTo(nextX, dir > 0 ? hh - 4 : -hh + 4);
    dir = -dir;
  }
  ctx.stroke();

  // Corner steel bolts
  const inset = Math.min(9, hw * 0.28);
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 0.9;
  for (const bx of [-hw + inset, hw - inset]) {
    ctx.beginPath();
    ctx.arc(bx, 0, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (stress > 0.35) {
    ctx.fillStyle = `rgba(251, 146, 60, ${Math.min(0.45, (stress - 0.35) * 0.65)})`;
    ctx.fillRect(-hw, -hh, w, h);
  }

  ctx.strokeStyle = mat.stroke;
  ctx.lineWidth = 1.7;
  ctx.strokeRect(-hw, -hh, w, h);
}

function drawCargoCrate(ctx, w, h, damage) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const mat = MATERIALS.crate;

  // Inner plank backdrop
  const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  grad.addColorStop(0, mat.highlight);
  grad.addColorStop(0.5, mat.fill);
  grad.addColorStop(1, mat.fillDark);
  ctx.fillStyle = grad;
  ctx.fillRect(-hw, -hh, w, h);

  // Horizontal plank seams
  ctx.strokeStyle = 'rgba(89, 54, 18, 0.45)';
  ctx.lineWidth = 1;
  for (let y = -hh + 10; y < hh - 6; y += 10) {
    ctx.beginPath();
    ctx.moveTo(-hw + 5, y);
    ctx.lineTo(hw - 5, y);
    ctx.stroke();
  }

  // Diagonal bracing plank
  ctx.save();
  ctx.beginPath();
  ctx.rect(-hw + 5, -hh + 5, w - 10, h - 10);
  ctx.clip();
  ctx.strokeStyle = '#a46a29';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-hw + 4, hh - 4);
  ctx.lineTo(hw - 4, -hh + 4);
  ctx.stroke();
  ctx.strokeStyle = '#593612';
  ctx.lineWidth = 1;
  ctx.strokeRect(-hw + 5, -hh + 5, w - 10, h - 10);
  ctx.restore();

  // Outer perimeter frame rails
  ctx.strokeStyle = '#b47832';
  ctx.lineWidth = 5;
  ctx.strokeRect(-hw + 2.5, -hh + 2.5, w - 5, h - 5);

  // Corner iron nails
  ctx.fillStyle = '#334155';
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sx * (hw - 4), sy * (hh - 4), 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (damage > 0.3) {
    ctx.strokeStyle = '#3b1e08';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.4, -hh * 0.5);
    ctx.lineTo(2, 2);
    ctx.lineTo(hw * 0.5, hh * 0.35);
    ctx.stroke();
  }

  ctx.strokeStyle = mat.stroke;
  ctx.lineWidth = 1.7;
  ctx.strokeRect(-hw, -hh, w, h);
}

function drawTntCrate(ctx, w, h, time) {
  const hw = w * 0.5;
  const hh = h * 0.5;

  const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  grad.addColorStop(0, '#ef4444');
  grad.addColorStop(0.5, '#c82822');
  grad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = grad;
  ctx.fillRect(-hw, -hh, w, h);

  // Dark iron hazard bands
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(-hw, -hh + 4, w, 5);
  ctx.fillRect(-hw, hh - 9, w, 5);

  // Yellow center warning plate
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-hw + 4, -8, w - 8, 16);
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 1;
  ctx.strokeRect(-hw + 4, -8, w - 8, 16);

  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TNT', 0, 0.5);

  // Glowing fuse spark on top
  const pulse = 0.7 + 0.3 * Math.sin(time * 18);
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -hh);
  ctx.quadraticCurveTo(4, -hh - 6, 8, -hh - 8);
  ctx.stroke();

  ctx.fillStyle = `rgba(251, 191, 36, ${pulse})`;
  ctx.beginPath();
  ctx.arc(8, -hh - 8, 3.2 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-hw, -hh, w, h);
}

function drawMotorWheel(ctx, r, isMotor) {
  // Vulcanized rubber tire outer ring
  ctx.fillStyle = '#1f242c';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Tire tread lugs around perimeter
  const lugs = 12;
  ctx.fillStyle = '#111419';
  for (let i = 0; i < lugs; i++) {
    const a = (i / lugs) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(r - 3.8, -2.6, 4.2, 5.2);
    ctx.restore();
  }

  // Sidewall sheen
  ctx.strokeStyle = '#3a424e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, r - 4.2, 0, Math.PI * 2);
  ctx.stroke();

  // Metallic alloy rim
  const rimR = r * 0.62;
  const rimGrad = ctx.createRadialGradient(-rimR * 0.3, -rimR * 0.3, 1, 0, 0, rimR);
  rimGrad.addColorStop(0, '#e2e8f0');
  rimGrad.addColorStop(0.55, '#94a3b8');
  rimGrad.addColorStop(1, '#475569');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.fill();

  // 6 crisp rotating spokes so wheel spin reads instantly
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (rimR - 1.5), Math.sin(a) * (rimR - 1.5));
    ctx.stroke();
  }

  // Amber motor drive indicator dot on one spoke
  if (isMotor) {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(rimR * 0.56, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brass axle hub cap
  ctx.fillStyle = isMotor ? '#f59e0b' : '#cbd5e1';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Outer tire outline
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
}

function drawIronBall(ctx, r) {
  const grad = ctx.createRadialGradient(-r * 0.34, -r * 0.34, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#cbd5e1');
  grad.addColorStop(0.32, '#64748b');
  grad.addColorStop(0.78, '#2d3748');
  grad.addColorStop(1, '#111827');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Cast-iron equatorial seam & bolt mark (makes rotation readable)
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-r * 0.72, 0);
  ctx.lineTo(r * 0.72, 0);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(-r * 0.35, -r * 0.35, r * 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBowlingBall(ctx, r) {
  const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#93c5fd');
  grad.addColorStop(0.32, '#2563eb');
  grad.addColorStop(0.75, '#1e3a8a');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Classic 3 finger grips
  ctx.fillStyle = '#090d16';
  for (const [hx, hy] of [
    [-4.5, -5.5],
    [4.5, -5.5],
    [0, 3.5],
  ]) {
    ctx.beginPath();
    ctx.arc(hx, hy, 2.7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawPartBody(ctx, body, time = 0, isGhost = false) {
  if (body.isStatic && body.material === 'terrain') return;

  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (isGhost) ctx.globalAlpha = 0.72;

  if (body.kind === 'circle') {
    if (body.partType === 'wheel' || body.material === 'rubber') {
      drawMotorWheel(ctx, body.radius, body.isMotor);
    } else if (body.partType === 'bowling_ball' || body.material === 'bowling') {
      drawBowlingBall(ctx, body.radius);
    } else {
      drawIronBall(ctx, body.radius);
    }
  } else {
    if (body.partType === 'steel_girder' || body.material === 'steel') {
      drawSteelGirder(ctx, body.w, body.h, body.stress);
    } else if (body.partType === 'tnt_crate' || body.material === 'explosive') {
      drawTntCrate(ctx, body.w, body.h, time);
    } else if (body.partType === 'crate' || body.material === 'crate') {
      drawCargoCrate(ctx, body.w, body.h, body.damage);
    } else {
      drawWoodBeam(ctx, body.w, body.h, body.stress, body.damage);
    }
  }

  ctx.restore();
}

export function drawConstraint(ctx, c) {
  const pA = localToWorld(c.bodyA, c.localAx, c.localAy);
  const pB = localToWorld(c.bodyB, c.localBx, c.localBy);

  if (c.type === 'pin' || c.type === 'weld') {
    const mx = (pA.x + pB.x) * 0.5;
    const my = (pA.y + pB.y) * 0.5;
    const hot = Math.min(1, c.tension || 0);

    ctx.save();
    ctx.translate(mx, my);
    if (hot > 0.35) {
      ctx.fillStyle = `rgba(249, 115, 22, ${hot * 0.55})`;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = c.type === 'weld' ? '#94a3b8' : '#f59e0b';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, c.type === 'weld' ? 5.2 : 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(-1.4, -1.4, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  const dist = Math.hypot(dx, dy) || 1;
  const tension = Math.min(1, c.tension || 0);

  if (c.type === 'rope') {
    const slack = Math.max(0, c.length - dist);
    const sag = Math.min(44, slack * 0.45);
    const midX = (pA.x + pB.x) * 0.5;
    const midY = (pA.y + pB.y) * 0.5 + sag;

    ctx.save();
    // Tension glow under heavy load
    if (tension > 0.2) {
      ctx.strokeStyle = `rgba(249, 115, 22, ${tension * 0.65})`;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.quadraticCurveTo(midX, midY, pB.x, pB.y);
      ctx.stroke();
    }

    // Dark outline
    ctx.strokeStyle = '#3f2a14';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.quadraticCurveTo(midX, midY, pB.x, pB.y);
    ctx.stroke();

    // Braided hemp core
    ctx.strokeStyle = tension > 0.55 ? '#fb923c' : '#d6b47c';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.quadraticCurveTo(midX, midY, pB.x, pB.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // End knot ferrules
    for (const pt of [pA, pB]) {
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (c.type === 'spring') {
    const angle = Math.atan2(dy, dx);
    const coils = Math.max(6, Math.min(14, Math.round(c.length / 13)));
    const amp = 7.5;
    const endPad = 10;
    const usable = Math.max(12, dist - endPad * 2);

    ctx.save();
    ctx.translate(pA.x, pA.y);
    ctx.rotate(angle);

    // Glow under high compression/extension
    if (tension > 0.25) {
      ctx.strokeStyle = `rgba(245, 158, 11, ${tension * 0.55})`;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(dist, 0);
      ctx.stroke();
    }

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(endPad, 0);
    for (let i = 0; i < coils; i++) {
      const t0 = endPad + (i / coils) * usable;
      const t1 = endPad + ((i + 0.5) / coils) * usable;
      const t2 = endPad + ((i + 1) / coils) * usable;
      ctx.lineTo(t1, i % 2 === 0 ? -amp : amp);
      ctx.lineTo(t2, 0);
      void t0;
    }
    ctx.lineTo(dist, 0);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4.6;
    ctx.stroke();

    ctx.strokeStyle = tension > 0.5 ? '#fbbf24' : '#93c5fd';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // End eyelets
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    for (const ex of [0, dist]) {
      ctx.beginPath();
      ctx.arc(ex, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function renderPartIconDataUrl(partId, size = 40) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;

  if (partId === 'wood_beam') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.32);
    drawWoodBeam(ctx, 32, 11, 0, 0);
    ctx.restore();
  } else if (partId === 'steel_girder') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.32);
    drawSteelGirder(ctx, 32, 11, 0);
    ctx.restore();
  } else if (partId === 'wheel') {
    ctx.save();
    ctx.translate(cx, cy);
    drawMotorWheel(ctx, 14, true);
    ctx.restore();
  } else if (partId === 'crate') {
    ctx.save();
    ctx.translate(cx, cy);
    drawCargoCrate(ctx, 25, 25, 0);
    ctx.restore();
  } else if (partId === 'iron_ball' || partId === 'cannonball') {
    ctx.save();
    ctx.translate(cx, cy);
    drawIronBall(ctx, 13);
    if (partId === 'cannonball') {
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, 10);
      ctx.lineTo(-9, 5);
      ctx.stroke();
    }
    ctx.restore();
  } else if (partId === 'bowling_ball') {
    ctx.save();
    ctx.translate(cx, cy);
    drawBowlingBall(ctx, 13.5);
    ctx.restore();
  } else if (partId === 'tnt_crate') {
    ctx.save();
    ctx.translate(cx, cy + 2);
    drawTntCrate(ctx, 24, 24, 1.2);
    ctx.restore();
  } else if (partId === 'hinge') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (partId === 'rope') {
    drawConstraint(ctx, {
      type: 'rope',
      bodyA: null,
      bodyB: null,
      localAx: 7,
      localAy: 11,
      localBx: 33,
      localBy: 29,
      length: 42,
      tension: 0.1,
    });
  } else if (partId === 'spring') {
    drawConstraint(ctx, {
      type: 'spring',
      bodyA: null,
      bodyB: null,
      localAx: 6,
      localAy: 29,
      localBx: 34,
      localBy: 11,
      length: 34,
      tension: 0.2,
    });
  } else if (PART_BY_ID[partId]) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(10, 10, 20, 20);
  }

  return canvas.toDataURL('image/png');
}
