// TUMBLEWORKS V2 — Mouse & keyboard builder, snap grid, 15° rotation, and slingshot launcher

import { VIEWPORT, findTool, ALL_TOOLS } from './config.js';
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
} from './parts.js';

export class InputController {
  constructor(canvas, world, callbacks) {
    this.canvas = canvas;
    this.world = world;
    this.cb = callbacks;

    this.selectedTool = 'woodBeam';
    this.snapEnabled = true;
    this.rotationDeg = 0;

    this.pointer = { x: 640, y: 320, inside: false };
    this.drag = null; // { startX, startY, curX, curY, toolId }

    this.bindEvents();
  }

  getTool() {
    return findTool(this.selectedTool);
  }

  setTool(id) {
    this.selectedTool = id;
    this.drag = null;
    if (this.cb.onToolChange) this.cb.onToolChange(this.getTool());
  }

  rotateBy(delta) {
    this.rotationDeg = ((this.rotationDeg + delta) % 360 + 360) % 360;
    if (this.cb.onToolChange) this.cb.onToolChange(this.getTool());
  }

  toggleSnap() {
    this.snapEnabled = !this.snapEnabled;
    if (this.cb.onToolChange) this.cb.onToolChange(this.getTool());
  }

  toCanvasCoords(evt) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = VIEWPORT.width / rect.width;
    const scaleY = VIEWPORT.height / rect.height;
    return {
      x: (evt.clientX - rect.left) * scaleX,
      y: (evt.clientY - rect.top) * scaleY,
    };
  }

  snapPoint(x, y) {
    if (!this.snapEnabled) return { x, y };
    const g = VIEWPORT.gridSize;
    return {
      x: Math.round(x / g) * g,
      y: Math.round(y / g) * g,
    };
  }

  bindEvents() {
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointermove', (e) => {
      const pt = this.toCanvasCoords(e);
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;
      this.pointer.inside = true;
      if (this.drag) {
        const tool = findTool(this.drag.toolId);
        const p = tool.mode === 'sling' ? pt : this.snapPoint(pt.x, pt.y);
        this.drag.curX = p.x;
        this.drag.curY = p.y;
      }
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.pointer.inside = false;
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      const pt = this.toCanvasCoords(e);
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;

      // Right-click erases hovered part
      if (e.button === 2) {
        this.deleteAt(pt.x, pt.y);
        return;
      }
      if (e.button !== 0) return;

      const tool = this.getTool();
      if (tool.mode === 'dragSpan' || tool.mode === 'dragLink' || tool.mode === 'sling') {
        const start = tool.mode === 'sling' ? pt : this.snapPoint(pt.x, pt.y);
        this.drag = {
          startX: start.x,
          startY: start.y,
          curX: start.x,
          curY: start.y,
          toolId: tool.id,
        };
      } else if (tool.mode === 'stamp' || tool.mode === 'stampLink') {
        const p = this.snapPoint(pt.x, pt.y);
        this.placeStamp(tool, p.x, p.y);
      }
    });

    window.addEventListener('pointerup', () => {
      if (!this.drag) return;
      const d = this.drag;
      this.drag = null;
      const tool = findTool(d.toolId);
      if (tool.mode === 'dragSpan') {
        this.finishSpan(tool, d);
      } else if (tool.mode === 'dragLink') {
        this.finishLink(tool, d);
      } else if (tool.mode === 'sling') {
        this.finishSling(tool, d);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const key = e.key.toUpperCase();
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.cb.onTogglePlay) this.cb.onTogglePlay();
        return;
      }
      if (key === 'R') {
        this.rotateBy(e.shiftKey ? -VIEWPORT.rotateStepDeg : VIEWPORT.rotateStepDeg);
        return;
      }
      if (key === 'G') {
        this.toggleSnap();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        this.deleteAt(this.pointer.x, this.pointer.y);
        return;
      }
      const match = ALL_TOOLS.find((t) => t.key.toUpperCase() === key);
      if (match) {
        this.setTool(match.id);
      }
    });
  }

  deleteAt(x, y) {
    const hit = this.world.findBodyAt(x, y, 8);
    if (!hit || hit.role === 'terrain' || hit.role === 'rover') return;
    this.world.physics.removeBody(hit);
    if (this.cb.onBuildMutated) this.cb.onBuildMutated();
    if (this.world.sound) this.world.sound.playClick(240);
  }

  finishSpan(tool, d) {
    const dist = Math.hypot(d.curX - d.startX, d.curY - d.startY);
    if (dist < 24) return;
    const bodyA = this.world.findBodyAt(d.startX, d.startY, 12);
    const bodyB = this.world.findBodyAt(d.curX, d.curY, 12);
    const beam = spawnBeam(this.world.physics, d.startX, d.startY, d.curX, d.curY, tool.material, {
      thickness: tool.thickness,
    });

    // Auto-pin endpoints to overlapping structures or terrain lip
    if (bodyA) {
      this.world.physics.addConstraint({
        type: 'pin',
        bodyA: beam,
        bodyB: bodyA.isStatic ? null : bodyA,
        worldA: { x: d.startX, y: d.startY },
      });
    }
    if (bodyB) {
      this.world.physics.addConstraint({
        type: 'pin',
        bodyA: beam,
        bodyB: bodyB.isStatic ? null : bodyB,
        worldA: { x: d.curX, y: d.curY },
      });
    }

    if (this.world.sound) this.world.sound.playPlace(tool.material);
    if (this.cb.onBuildMutated) this.cb.onBuildMutated();
  }

  finishLink(tool, d) {
    const dist = Math.hypot(d.curX - d.startX, d.curY - d.startY);
    if (dist < 18) return;
    const bodyA = this.world.findBodyAt(d.startX, d.startY, 16);
    const bodyB = this.world.findBodyAt(d.curX, d.curY, 16);
    this.world.physics.addConstraint({
      type: tool.id === 'spring' ? 'spring' : 'rope',
      bodyA: bodyA && !bodyA.isStatic ? bodyA : null,
      bodyB: bodyB && !bodyB.isStatic ? bodyB : null,
      worldA: { x: d.startX, y: d.startY },
      worldB: { x: d.curX, y: d.curY },
      stiffness: tool.id === 'spring' ? 20 : 0.95,
    });

    if (this.world.sound) this.world.sound.playPlace(tool.material);
    if (this.cb.onBuildMutated) this.cb.onBuildMutated();
  }

  placeStamp(tool, x, y) {
    const rad = (this.rotationDeg * Math.PI) / 180;
    const under = this.world.findBodyAt(x, y, 10);

    if (tool.id === 'wheel') {
      const wheel = spawnWheel(this.world.physics, x, y, { radius: tool.radius });
      if (under && !under.isStatic) {
        this.world.physics.addConstraint({ type: 'pin', bodyA: under, bodyB: wheel, worldA: { x, y } });
      }
    } else if (tool.id === 'gear') {
      const gear = spawnGear(this.world.physics, x, y, { radius: tool.radius, drive: 4.5 });
      this.world.physics.addConstraint({
        type: 'pin',
        bodyA: under && !under.isStatic ? under : null,
        bodyB: gear,
        worldA: { x, y },
      });
    } else if (tool.id === 'fan') {
      const fan = spawnFan(this.world.physics, x, y, rad, { isStatic: !under });
      if (under && !under.isStatic) {
        this.world.physics.addConstraint({ type: 'pin', bodyA: under, bodyB: fan, worldA: { x, y } });
      }
    } else if (tool.id === 'balloon') {
      const bal = spawnBalloon(this.world.physics, x, y, { radius: tool.radius });
      // Find nearest body below to tether the lift balloon automatically
      let anchor = null;
      let bestDist = 170;
      for (const b of this.world.physics.bodies) {
        if (b === bal || b.isStatic || b.kind === 'balloon') continue;
        const d = Math.hypot(b.x - x, b.y - (y + 70));
        if (d < bestDist) {
          bestDist = d;
          anchor = b;
        }
      }
      this.world.physics.addConstraint({
        type: 'rope',
        bodyA: bal,
        bodyB: anchor,
        worldA: { x, y: y + tool.radius },
        worldB: anchor ? { x: anchor.x, y: anchor.y } : { x, y: Math.min(VIEWPORT.groundY, y + 95) },
      });
    } else if (tool.id === 'crate') {
      spawnCrate(this.world.physics, x, y, { size: tool.size, angle: rad });
    } else if (tool.id === 'hinge') {
      const hits = [];
      for (const b of this.world.physics.bodies) {
        if (b.kind === 'terrain') continue;
        const dx = x - b.x;
        const dy = y - b.y;
        const maxR = b.shape === 'circle' ? b.r + 12 : Math.hypot(b.w, b.h) * 0.52 + 10;
        if (Math.hypot(dx, dy) <= maxR) hits.push(b);
      }
      if (hits.length >= 2) {
        this.world.physics.addConstraint({
          type: 'pin',
          bodyA: hits[0],
          bodyB: hits[1],
          worldA: { x, y },
        });
      } else if (hits.length === 1) {
        this.world.physics.addConstraint({
          type: 'pin',
          bodyA: hits[0],
          bodyB: null,
          worldA: { x, y },
        });
      }
    }

    if (this.world.sound) this.world.sound.playPlace(tool.material);
    if (this.cb.onBuildMutated) this.cb.onBuildMutated();
  }

  finishSling(tool, d) {
    const pullX = d.startX - d.curX;
    const pullY = d.startY - d.curY;
    const pullLen = Math.hypot(pullX, pullY);
    const scale = 5.4;
    const vx = pullLen > 10 ? Math.max(-1050, Math.min(1050, pullX * scale)) : 0;
    const vy = pullLen > 10 ? Math.max(-980, Math.min(980, pullY * scale)) : 0;

    const sx = d.startX;
    const sy = d.startY;
    if (tool.id === 'bomb') {
      spawnBomb(this.world.physics, sx, sy, { vx, vy, fuseTimer: 1.9, blastRadius: tool.blastRadius });
    } else if (tool.id === 'bowling') {
      spawnBowlingBall(this.world.physics, sx, sy, { vx, vy });
    } else if (tool.id === 'iceCube') {
      spawnIceCube(this.world.physics, sx, sy, { vx, vy });
    } else if (tool.id === 'crateToy') {
      spawnCrate(this.world.physics, sx, sy, { vx, vy, role: 'projectile' });
    } else {
      spawnCannonball(this.world.physics, sx, sy, { vx, vy });
    }

    this.world.shotsFired++;
    if (this.world.sound) this.world.sound.playClick(340);
    if (this.cb.onProjectileFired) this.cb.onProjectileFired();
  }
}
