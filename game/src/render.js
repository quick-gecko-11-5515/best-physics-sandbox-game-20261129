// TUMBLEWORKS V2 — Layered parallax workshop-valley renderer, material FX, and build overlays

import { VIEWPORT, PALETTE, findTool } from './config.js';
import { drawBody, drawConstraint } from './parts.js';

export class SceneRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  render(world, input, state) {
    const ctx = this.ctx;
    const W = VIEWPORT.width;
    const H = VIEWPORT.height;

    ctx.save();
    // Deterministic camera shake on heavy impact / explosion / earthquake
    let shakeX = 0;
    let shakeY = 0;
    if (world.shakeTime > 0) {
      const t = world.physics.time * 55;
      shakeX = Math.sin(t) * world.shakeMag * (world.shakeTime / 0.36);
      shakeY = Math.cos(t * 1.3) * world.shakeMag * 0.7 * (world.shakeTime / 0.36);
    } else if (world.physics.quakeTimer > 0) {
      const t = world.physics.time * 47;
      shakeX = Math.sin(t) * 4.5 * world.physics.quakeStrength;
      shakeY = Math.cos(t * 1.4) * 2.5 * world.physics.quakeStrength;
    }
    ctx.translate(shakeX, shakeY);

    this.drawSkyAndParallax(ctx, W, H, world.physics.time, world.mode);

    if (state.isBuildMode) {
      this.drawBlueprintGrid(ctx, W, H);
    }

    if (world.canyon) {
      this.drawCanyonWater(ctx, world.canyon, world.physics.time);
    }

    this.drawTerrain(ctx, world.terrainRects, world.canyon);
    this.drawModeProps(ctx, world);

    // Draw fan slipstreams behind bodies
    this.drawFanCones(ctx, world);

    // Draw ropes & springs behind bodies
    for (const c of world.physics.constraints) {
      if (c.type !== 'pin') drawConstraint(ctx, c);
    }

    // Soft ground contact shadows
    this.drawShadows(ctx, world);

    // Projectile motion trails
    this.drawTrails(ctx, world);

    // Rigid bodies
    for (const b of world.physics.bodies) {
      drawBody(ctx, b, world.physics.time);
    }

    // Brass hinge pins on top
    for (const c of world.physics.constraints) {
      if (c.type === 'pin') drawConstraint(ctx, c);
    }

    // Wind streaks, shockwaves, particles, confetti
    this.drawWindStreaks(ctx, world.windStreaks, world.physics.windTimer > 0, world.physics.time);
    this.drawShockwaves(ctx, world.shockwaves);
    this.drawParticles(ctx, world.particles);
    this.drawConfetti(ctx, world.confetti);

    // Interactive build / slingshot overlay
    this.drawInputOverlay(ctx, input, state);

    ctx.restore();
  }

  drawSkyAndParallax(ctx, W, H, time, mode) {
    // Rich golden-hour sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, VIEWPORT.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.56, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyHorizon);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Warm sun + atmospheric glow + subtle diagonal shafts
    const sunX = 1045;
    const sunY = 128;
    const glow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 195);
    glow.addColorStop(0, 'rgba(255, 250, 225, 0.92)');
    glow.addColorStop(0.24, 'rgba(255, 224, 150, 0.42)');
    glow.addColorStop(0.65, 'rgba(255, 195, 118, 0.12)');
    glow.addColorStop(1, 'rgba(255, 195, 118, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 195, 0, Math.PI * 2);
    ctx.fill();

    // Subtle sunlit shafts
    ctx.save();
    ctx.fillStyle = 'rgba(255, 240, 200, 0.05)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(sunX - 30 + i * 25, sunY);
      ctx.lineTo(sunX - 420 + i * 190, VIEWPORT.groundY);
      ctx.lineTo(sunX - 300 + i * 190, VIEWPORT.groundY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Soft layered clouds
    const cloudDefs = [
      { x: 110, y: 118, s: 1.05 },
      { x: 420, y: 84, s: 0.85 },
      { x: 745, y: 122, s: 1.15 },
      { x: 1110, y: 98, s: 0.78 },
    ];
    for (const c of cloudDefs) {
      const cx = ((c.x + time * 5 * c.s) % (W + 180)) - 90;
      this.drawCloud(ctx, cx, c.y, c.s);
    }

    // Layer 1: Far misty alpine mountains
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, VIEWPORT.groundY);
    const farPts = [
      [0, 390], [130, 290], [270, 365], [450, 245], [610, 345],
      [780, 255], [960, 330], [1120, 260], [1280, 340],
    ];
    for (const [px, py] of farPts) ctx.lineTo(px, py);
    ctx.lineTo(W, VIEWPORT.groundY);
    ctx.closePath();
    ctx.fill();

    // Sunlit ridge highlights on far peaks
    ctx.fillStyle = 'rgba(255, 236, 204, 0.14)';
    ctx.beginPath();
    ctx.moveTo(450, 245);
    ctx.lineTo(525, 298);
    ctx.lineTo(475, 310);
    ctx.closePath();
    ctx.moveTo(780, 255);
    ctx.lineTo(855, 305);
    ctx.lineTo(800, 315);
    ctx.closePath();
    ctx.fill();

    // Layer 2: Mid-ground valley hills + distant workshop crane/windmill silhouettes
    ctx.fillStyle = PALETTE.mountainMid;
    ctx.beginPath();
    ctx.moveTo(0, VIEWPORT.groundY);
    ctx.quadraticCurveTo(180, 365, 390, 435);
    ctx.quadraticCurveTo(610, 345, 860, 425);
    ctx.quadraticCurveTo(1090, 355, W, 415);
    ctx.lineTo(W, VIEWPORT.groundY);
    ctx.closePath();
    ctx.fill();

    this.drawDistantWorkshopSilhouettes(ctx, time);

    // Layer 3: Near timberland ridge & steel workshop trusses along the edges
    ctx.fillStyle = PALETTE.hillsNear;
    ctx.beginPath();
    ctx.moveTo(0, VIEWPORT.groundY);
    ctx.quadraticCurveTo(150, 455, 330, 495);
    ctx.quadraticCurveTo(640, 468, 940, 492);
    ctx.quadraticCurveTo(1140, 448, W, 488);
    ctx.lineTo(W, VIEWPORT.groundY);
    ctx.closePath();
    ctx.fill();

    // Near-side workshop gantry silhouettes framing the proving ground
    this.drawForegroundWorkshopGantry(ctx, mode);
  }

  drawCloud(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    // Warm sunlit under-shadow
    ctx.fillStyle = 'rgba(255, 214, 165, 0.55)';
    ctx.beginPath();
    ctx.arc(-22, 8, 22, 0, Math.PI * 2);
    ctx.arc(8, 10, 26, 0, Math.PI * 2);
    ctx.arc(36, 8, 20, 0, Math.PI * 2);
    ctx.fill();
    // Bright white cloud puffs
    ctx.fillStyle = 'rgba(252, 250, 245, 0.9)';
    ctx.beginPath();
    ctx.arc(-24, 2, 22, 0, Math.PI * 2);
    ctx.arc(4, -6, 29, 0, Math.PI * 2);
    ctx.arc(34, 2, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawDistantWorkshopSilhouettes(ctx, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(30, 47, 60, 0.55)';
    ctx.strokeStyle = 'rgba(30, 47, 60, 0.55)';

    // Left valley windmill silhouette
    const wx = 172;
    const wy = 408;
    ctx.beginPath();
    ctx.moveTo(wx - 12, wy + 55);
    ctx.lineTo(wx - 6, wy);
    ctx.lineTo(wx + 6, wy);
    ctx.lineTo(wx + 12, wy + 55);
    ctx.closePath();
    ctx.fill();

    // Spinning distant windmill sails
    ctx.save();
    ctx.translate(wx, wy + 4);
    ctx.rotate(time * 0.45);
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -34);
      ctx.stroke();
      ctx.fillRect(1, -30, 7, 18);
    }
    ctx.restore();

    // Distant workshop water tower / shed on right ridge
    const tx = 1145;
    const ty = 398;
    ctx.fillRect(tx - 16, ty, 32, 22);
    ctx.beginPath();
    ctx.moveTo(tx - 20, ty);
    ctx.lineTo(tx, ty - 14);
    ctx.lineTo(tx + 20, ty);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(tx - 12, ty + 22);
    ctx.lineTo(tx - 18, ty + 55);
    ctx.moveTo(tx + 12, ty + 22);
    ctx.lineTo(tx + 18, ty + 55);
    ctx.moveTo(tx - 14, ty + 38);
    ctx.lineTo(tx + 14, ty + 38);
    ctx.stroke();
    ctx.restore();
  }

  drawForegroundWorkshopGantry(ctx, mode) {
    ctx.save();
    ctx.strokeStyle = PALETTE.workshopBeam;
    ctx.lineWidth = 3;

    // Subtle steel workshop frame columns on far left & far right edges
    for (const gx of [26, 1254]) {
      ctx.beginPath();
      ctx.moveTo(gx - 12, VIEWPORT.groundY);
      ctx.lineTo(gx - 12, 190);
      ctx.moveTo(gx + 12, VIEWPORT.groundY);
      ctx.lineTo(gx + 12, 190);
      for (let y = 210; y < VIEWPORT.groundY; y += 34) {
        ctx.moveTo(gx - 12, y);
        ctx.lineTo(gx + 12, y + 34);
        ctx.moveTo(gx + 12, y);
        ctx.lineTo(gx - 12, y + 34);
      }
      ctx.stroke();
    }

    // Overhead workshop crane gantry for Load Test mode
    if (mode === 'loadtest') {
      const cx = 630;
      const topY = 175;
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.72)';
      ctx.lineWidth = 4;
      ctx.strokeRect(320, topY, 620, 22);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 320; x < 920; x += 30) {
        ctx.moveTo(x, topY);
        ctx.lineTo(x + 15, topY + 22);
        ctx.lineTo(x + 30, topY);
      }
      ctx.stroke();

      // Yellow industrial trolley + steel hoist cable
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.fillRect(cx - 32, topY + 2, 64, 24);
      ctx.strokeRect(cx - 32, topY + 2, 64, 24);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, topY + 26);
      ctx.lineTo(cx, topY + 66);
      ctx.stroke();
      // Hoist hook
      ctx.beginPath();
      ctx.arc(cx, topY + 74, 8, -Math.PI * 0.4, Math.PI * 1.15);
      ctx.stroke();

      // Crisp load-zone banner
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.beginPath();
      ctx.roundRect(cx - 72, topY - 26, 144, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CRANE LOAD DROPPER', cx, topY - 15);
    }

    ctx.restore();
  }

  drawBlueprintGrid(ctx, W, H) {
    ctx.save();
    const g = VIEWPORT.gridSize;
    for (let x = 0; x <= W; x += g) {
      ctx.strokeStyle = x % (g * 5) === 0 ? PALETTE.blueprintMajor : PALETTE.blueprintGrid;
      ctx.lineWidth = x % (g * 5) === 0 ? 1.1 : 0.7;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, VIEWPORT.groundY);
      ctx.stroke();
    }
    for (let y = 0; y <= VIEWPORT.groundY; y += g) {
      ctx.strokeStyle = y % (g * 5) === 0 ? PALETTE.blueprintMajor : PALETTE.blueprintGrid;
      ctx.lineWidth = y % (g * 5) === 0 ? 1.1 : 0.7;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCanyonWater(ctx, canyon, time) {
    // Deep misty gorge cliff backdrop beneath the bridge span
    const gorgeGrad = ctx.createLinearGradient(0, canyon.top, 0, canyon.waterY);
    gorgeGrad.addColorStop(0, '#365872');
    gorgeGrad.addColorStop(1, '#203d52');
    ctx.fillStyle = gorgeGrad;
    ctx.fillRect(canyon.left - 4, canyon.top, canyon.right - canyon.left + 8, canyon.waterY - canyon.top + 4);

    // Shimmering river water
    const grad = ctx.createLinearGradient(0, canyon.waterY, 0, VIEWPORT.height);
    grad.addColorStop(0, '#46a5cc');
    grad.addColorStop(0.32, PALETTE.waterTop);
    grad.addColorStop(1, PALETTE.waterDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(canyon.left - 8, canyon.waterY, canyon.right - canyon.left + 16, VIEWPORT.height - canyon.waterY);

    // Bright surface highlight line
    ctx.fillStyle = 'rgba(224, 247, 255, 0.55)';
    ctx.fillRect(canyon.left - 4, canyon.waterY, canyon.right - canyon.left + 8, 3);

    // Animated water shimmer ripples
    ctx.strokeStyle = 'rgba(224, 247, 255, 0.42)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 4; row++) {
      const y = canyon.waterY + 12 + row * 16;
      const shift = Math.sin(time * 2.4 + row * 1.4) * 18;
      ctx.beginPath();
      ctx.moveTo(canyon.left + 35 + shift, y);
      ctx.lineTo(canyon.left + 165 + shift, y);
      ctx.moveTo(canyon.left + 265 - shift, y);
      ctx.lineTo(canyon.right - 45 - shift, y);
      ctx.stroke();
    }
  }

  drawTerrain(ctx, rects, canyon) {
    for (const r of rects) {
      // Layered soil body
      const soilGrad = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
      soilGrad.addColorStop(0, PALETTE.soilTop);
      soilGrad.addColorStop(0.55, PALETTE.soilStripe);
      soilGrad.addColorStop(1, '#311e10');
      ctx.fillStyle = soilGrad;
      ctx.fillRect(r.x, r.y, r.w, r.h);

      // Horizontal sedimentary earth bands & embedded pebbles
      ctx.fillStyle = 'rgba(24, 13, 6, 0.28)';
      for (let sy = r.y + 28; sy < r.y + r.h; sy += 26) {
        ctx.fillRect(r.x, sy, r.w, 8);
      }

      // Masonry stone blocks along canyon abutment walls
      if (canyon && r.y === VIEWPORT.groundY) {
        ctx.fillStyle = '#64748b';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.5;
        const isLeftBank = r.x < 100;
        const wallX = isLeftBank ? r.x + r.w - 28 : r.x;
        for (let by = r.y + 14; by < r.y + 150; by += 18) {
          ctx.fillRect(wallX, by, 28, 16);
          ctx.strokeRect(wallX, by, 28, 16);
        }
      }

      // Lush grass top cap
      const grassGrad = ctx.createLinearGradient(0, r.y, 0, r.y + 14);
      grassGrad.addColorStop(0, '#72c949');
      grassGrad.addColorStop(1, PALETTE.grassDark);
      ctx.fillStyle = grassGrad;
      ctx.fillRect(r.x, r.y, r.w, 13);

      // Subtle grass blades along the turf edge
      ctx.fillStyle = '#4e9f34';
      for (let gx = r.x + 8; gx < r.x + r.w - 8; gx += 18) {
        ctx.beginPath();
        ctx.moveTo(gx, r.y + 13);
        ctx.lineTo(gx + 5, r.y + 19);
        ctx.lineTo(gx + 10, r.y + 13);
        ctx.closePath();
        ctx.fill();
      }

      ctx.strokeStyle = '#1f2d14';
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }
  }

  drawModeProps(ctx, world) {
    const gY = VIEWPORT.groundY;

    // Finish flag (Bridge Crossing)
    if (world.finishX) {
      const fx = world.finishX;
      ctx.save();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fx, gY);
      ctx.lineTo(fx, gY - 98);
      ctx.stroke();

      // Checkered banner
      const cols = 5;
      const rows = 3;
      const cw = 9;
      const ch = 9;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
          ctx.fillRect(fx + 2 + c * cw, gY - 94 + r * ch, cw, ch);
        }
      }
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(fx + 2, gY - 94, cols * cw, rows * ch);

      // FINISH sign pill
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(fx - 30, gY - 122, 68, 22, 6);
      ctx.fill();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FINISH', fx + 4, gY - 111);
      ctx.restore();
    }

    // Slingshot fork (Demolition & Target Strike)
    if (world.slingshot) {
      const { x, y } = world.slingshot;
      ctx.save();
      ctx.strokeStyle = '#6b3a17';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(x, gY - 58);
      ctx.lineTo(x, y + 12);
      ctx.lineTo(x - 16, y - 16);
      ctx.moveTo(x, y + 12);
      ctx.lineTo(x + 16, y - 16);
      ctx.stroke();

      ctx.strokeStyle = '#a8642d';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Elastic sling band
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 15, y - 14);
      ctx.quadraticCurveTo(x, y - 4, x + 15, y - 14);
      ctx.stroke();
      ctx.restore();
    }

    // Collapse threshold line (Demolition)
    if (world.collapseLineY) {
      const y = world.collapseLineY;
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.moveTo(670, y);
      ctx.lineTo(1160, y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.roundRect(1028, y - 13, 126, 24, 5);
      ctx.fill();
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#fef2f2';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('COLLAPSE LINE', 1091, y - 1);
      ctx.restore();
    }

    // Tower height ruler (Quake Tower)
    if (world.mode === 'tower') {
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
      ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      for (const m of [4, 8, 12]) {
        const ry = gY - m * 26;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(420, ry);
        ctx.lineTo(860, ry);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillText(`${m}m`, 868, ry + 4);
      }
      ctx.restore();
    }
  }

  drawFanCones(ctx, world) {
    for (const b of world.physics.bodies) {
      if (b.kind !== 'fan') continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      const grad = ctx.createLinearGradient(18, 0, b.fanRange, 0);
      grad.addColorStop(0, 'rgba(94, 234, 212, 0.32)');
      grad.addColorStop(0.6, 'rgba(94, 234, 212, 0.12)');
      grad.addColorStop(1, 'rgba(94, 234, 212, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(18, -b.h * 0.42);
      ctx.lineTo(b.fanRange, -b.fanHalfWidth * 1.25);
      ctx.lineTo(b.fanRange, b.fanHalfWidth * 1.25);
      ctx.lineTo(18, b.h * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  drawShadows(ctx, world) {
    const gY = VIEWPORT.groundY;
    ctx.save();
    for (const b of world.physics.bodies) {
      if (b.isStatic || b.kind === 'terrain') continue;
      if (world.canyon && b.x > world.canyon.left && b.x < world.canyon.right) continue;
      const dist = gY - b.y;
      if (dist < 0 || dist > 140) continue;
      const alpha = Math.max(0, 0.28 * (1 - dist / 140));
      const rx = (b.shape === 'circle' ? b.r : b.w * 0.48) * (1 - dist / 260);
      ctx.fillStyle = `rgba(15, 23, 42, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(b.x, gY + 2, Math.max(8, rx), 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawTrails(ctx, world) {
    ctx.save();
    for (const b of world.physics.bodies) {
      if (!b.trail || b.trail.length < 2) continue;
      for (let i = 1; i < b.trail.length; i++) {
        const t = i / b.trail.length;
        ctx.strokeStyle =
          b.kind === 'bomb'
            ? `rgba(251, 146, 60, ${(t * 0.65).toFixed(2)})`
            : b.kind === 'bowling'
            ? `rgba(147, 197, 253, ${(t * 0.65).toFixed(2)})`
            : `rgba(241, 245, 249, ${(t * 0.62).toFixed(2)})`;
        ctx.lineWidth = 2 + t * 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
        ctx.lineTo(b.trail[i].x, b.trail[i].y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawWindStreaks(ctx, streaks, globalWind, time) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const ws of streaks) {
      const a = Math.min(1, ws.life / ws.maxLife);
      const spd = Math.hypot(ws.vx, ws.vy) || 1;
      const ux = ws.vx / spd;
      const uy = ws.vy / spd;
      ctx.strokeStyle = `rgba(167, 243, 208, ${(a * 0.72).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ws.x, ws.y);
      ctx.lineTo(ws.x - ux * ws.len, ws.y - uy * ws.len);
      ctx.stroke();
    }

    if (globalWind) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const y = 110 + i * 54;
        const x = ((time * 520 + i * 190) % 1400) - 80;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 78, y - 5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawShockwaves(ctx, waves) {
    ctx.save();
    for (const sw of waves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      if (sw.fill) {
        ctx.fillStyle = sw.fill;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = sw.width * (0.4 + alpha * 0.8);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawParticles(ctx, particles) {
    ctx.save();
    for (const p of particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;

      if (p.kind === 'smoke' || p.kind === 'dust' || p.kind === 'fire') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'shard') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'splinter') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.fillRect(-p.size, -p.size * 0.28, p.size * 2, p.size * 0.56);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawConfetti(ctx, confetti) {
    ctx.save();
    for (const c of confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size * 0.5, -c.size * 0.3, c.size, c.size * 0.6);
      ctx.restore();
    }
    ctx.restore();
  }

  drawInputOverlay(ctx, input, state) {
    if (!input) return;

    // Active drag placement or slingshot preview
    if (input.drag) {
      const d = input.drag;
      const tool = findTool(d.toolId);

      if (tool.mode === 'sling') {
        const pullX = d.startX - d.curX;
        const pullY = d.startY - d.curY;
        const vx = Math.max(-1050, Math.min(1050, pullX * 5.4));
        const vy = Math.max(-980, Math.min(980, pullY * 5.4));

        ctx.save();
        // Pullback rubber line
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(d.startX, d.startY);
        ctx.lineTo(d.curX, d.curY);
        ctx.stroke();

        // Dotted parabolic arc preview
        ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
        for (let i = 1; i <= 16; i++) {
          const t = i * 0.06;
          const px = d.startX + vx * t;
          const py = d.startY + vy * t + 0.5 * 860 * t * t;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(2, 5.5 - i * 0.22), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      // Build span / spring / rope preview
      const dx = d.curX - d.startX;
      const dy = d.curY - d.startY;
      const len = Math.round(Math.hypot(dx, dy));
      const deg = ((Math.round((Math.atan2(dy, dx) * 180) / Math.PI) % 360) + 360) % 360;

      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = tool.thickness || 14;
      ctx.globalAlpha = 0.52;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.startX, d.startY);
      ctx.lineTo(d.curX, d.curY);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(d.startX, d.startY);
      ctx.lineTo(d.curX, d.curY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Golden snap reticles at both endpoints
      for (const [rx, ry] of [[d.startX, d.startY], [d.curX, d.curY]]) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(rx, ry, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(rx - 18, ry);
        ctx.lineTo(rx + 18, ry);
        ctx.moveTo(rx, ry - 18);
        ctx.lineTo(rx, ry + 18);
        ctx.stroke();
      }

      // High-contrast measurement badge
      const mx = (d.startX + d.curX) * 0.5 + 36;
      const my = (d.startY + d.curY) * 0.5 - 38;
      const text = `${tool.name} • ${len}px • ${deg}°`;
      ctx.font = 'bold 13px system-ui, sans-serif';
      const tw = ctx.measureText(text).width + 24;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      ctx.beginPath();
      ctx.roundRect(mx - tw * 0.5, my - 15, tw, 30, 8);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, mx, my);
      ctx.restore();
      return;
    }

    // Hover snap preview when in BUILD mode
    if (state.isBuildMode && input.pointer.inside) {
      const tool = input.getTool();
      const p = input.snapPoint(input.pointer.x, input.pointer.y);
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.stroke();
      if (tool.id === 'fan') {
        const rad = (input.rotationDeg * Math.PI) / 180;
        ctx.translate(p.x, p.y);
        ctx.rotate(rad);
        ctx.fillStyle = 'rgba(94, 234, 212, 0.2)';
        ctx.beginPath();
        ctx.moveTo(16, -20);
        ctx.lineTo(140, -45);
        ctx.lineTo(140, 45);
        ctx.lineTo(16, 20);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
