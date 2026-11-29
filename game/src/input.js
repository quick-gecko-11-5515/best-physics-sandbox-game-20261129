// Mouse & keyboard controller for TUMBLEWORKS: grid snap, 15-degree rotation,
// click/drag part placement, auto-pinning joints, right-click delete, and slingshot.

import { PART_BY_ID, PART_CATALOG, PHYSICS, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { localToWorld, worldToLocal } from './physics.js';
import { findNearestSnapPoint } from './world.js';

export class InputController {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.cb = callbacks;

    this.selectedPart = 'wood_beam';
    this.gridSnap = true;
    this.rotation = 0;
    this.modeState = 'title'; // 'title' | 'build' | 'play' | 'paused' | 'victory'
    this.pointerInCanvas = false;
    this.rawPointer = { x: WORLD_WIDTH * 0.5, y: WORLD_HEIGHT * 0.5 };
    this.cursor = { x: WORLD_WIDTH * 0.5, y: WORLD_HEIGHT * 0.5 };
    this.snapPoint = null;
    this.dragStart = null;
    this.slingshot = { active: false, originX: 0, originY: 0, currX: 0, currY: 0, partId: 'cannonball' };

    this.bindEvents();
  }

  getCanvasCoords(evt) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = WORLD_WIDTH / rect.width;
    const scaleY = WORLD_HEIGHT / rect.height;
    return {
      x: (evt.clientX - rect.left) * scaleX,
      y: (evt.clientY - rect.top) * scaleY,
    };
  }

  updateCursorSnap(wx, wy) {
    this.rawPointer.x = wx;
    this.rawPointer.y = wy;

    const world = this.cb.getWorld();
    const meta = this.cb.getMeta();
    const snap = findNearestSnapPoint(world, meta, wx, wy, PHYSICS.snapRadius);

    if (snap && (snap.kind === 'anchor' || snap.kind === 'body')) {
      this.snapPoint = snap;
      this.cursor.x = snap.x;
      this.cursor.y = snap.y;
      return;
    }

    this.snapPoint = snap;
    if (this.gridSnap) {
      this.cursor.x = Math.round(wx / PHYSICS.gridSize) * PHYSICS.gridSize;
      this.cursor.y = Math.round(wy / PHYSICS.gridSize) * PHYSICS.gridSize;
    } else {
      this.cursor.x = wx;
      this.cursor.y = wy;
    }
  }

  bindEvents() {
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointerenter', () => {
      this.pointerInCanvas = true;
    });
    this.canvas.addEventListener('pointerleave', () => {
      this.pointerInCanvas = false;
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const pt = this.getCanvasCoords(e);
      this.pointerInCanvas = true;
      if (this.slingshot.active) {
        this.slingshot.currX = pt.x;
        this.slingshot.currY = pt.y;
        return;
      }
      this.updateCursorSnap(pt.x, pt.y);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.cb.unlockAudio();
      if (this.modeState === 'title') return;
      const pt = this.getCanvasCoords(e);
      this.updateCursorSnap(pt.x, pt.y);

      const part = PART_BY_ID[this.selectedPart];
      const isRight = e.button === 2;

      // Right-click in Build mode deletes hovered player part; in Play mode launches slingshot
      if (isRight) {
        if (this.modeState === 'build') {
          this.deleteAt(pt.x, pt.y);
        } else {
          const projectileId = part && part.category === 'spawn' ? part.id : 'cannonball';
          this.beginSlingshot(pt.x, pt.y, projectileId);
        }
        return;
      }

      if (e.button !== 0) return;

      // Spawn projectiles always use slingshot drag (even if currently in Build, auto-switches to Play on fire)
      if (part && part.category === 'spawn') {
        this.beginSlingshot(pt.x, pt.y, part.id);
        return;
      }

      if (this.modeState !== 'build') {
        // In Play mode, left-drag also slingshots a cannonball for instant fun
        this.beginSlingshot(pt.x, pt.y, 'cannonball');
        return;
      }

      // Build mode left click
      if (part.id === 'hinge') {
        this.placeHinge(this.cursor.x, this.cursor.y);
        return;
      }

      if (part.kind === 'constraint' || part.minLen) {
        this.dragStart = {
          x: this.cursor.x,
          y: this.cursor.y,
          snap: this.snapPoint ? { ...this.snapPoint } : null,
        };
      } else {
        this.placeSimplePart(part, this.cursor.x, this.cursor.y);
      }
    });

    window.addEventListener('pointerup', () => {
      if (this.slingshot.active) {
        this.releaseSlingshot();
        return;
      }
      if (this.dragStart && this.modeState === 'build') {
        this.finishBuildDrag();
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.modeState !== 'build') return;
        e.preventDefault();
        this.rotateBy(e.deltaY > 0 ? 1 : -1);
      },
      { passive: false }
    );

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const key = e.key.toLowerCase();

      if (key === ' ') {
        e.preventDefault();
        this.cb.togglePlayPause();
      } else if (key === 'r') {
        this.rotateBy(e.shiftKey ? -1 : 1);
      } else if (key === 'g') {
        this.gridSnap = !this.gridSnap;
        this.cb.onUiStateChanged();
      } else if (key === 'delete' || key === 'backspace') {
        if (this.modeState === 'build') {
          this.deleteAt(this.rawPointer.x, this.rawPointer.y);
        }
      } else if (key === 'q') {
        this.cb.triggerQuake();
      } else if (key === 'w') {
        this.cb.toggleWind();
      } else if (key === 'b') {
        this.cb.triggerBomb();
      } else if (key === 'm') {
        this.cb.toggleMute();
      } else if (key === 'enter') {
        this.cb.resetBlueprint();
      } else {
        const match = PART_CATALOG.find((p) => p.hotkey.toLowerCase() === key);
        if (match) {
          this.selectedPart = match.id;
          this.cb.onPartSelected(match.id);
        }
      }
    });
  }

  rotateBy(steps) {
    this.rotation = (this.rotation + steps * PHYSICS.rotationStep) % (Math.PI * 2);
    if (this.rotation < 0) this.rotation += Math.PI * 2;
    this.cb.onUiStateChanged();
  }

  beginSlingshot(x, y, partId) {
    const meta = this.cb.getMeta();
    const useAnchor =
      meta.mode === 'demolish' && meta.slingshotOrigin && Math.hypot(x - meta.slingshotOrigin.x, y - meta.slingshotOrigin.y) < 160;
    this.slingshot = {
      active: true,
      originX: useAnchor ? meta.slingshotOrigin.x : x,
      originY: useAnchor ? meta.slingshotOrigin.y : y,
      currX: x,
      currY: y,
      partId,
    };
  }

  releaseSlingshot() {
    const sl = this.slingshot;
    this.slingshot.active = false;
    const dx = sl.originX - sl.currX;
    const dy = sl.originY - sl.currY;
    const dist = Math.min(180, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const vx = dist > 10 ? Math.cos(ang) * dist * 6.4 : 0;
    const vy = dist > 10 ? Math.sin(ang) * dist * 6.4 : 0;

    this.cb.spawnProjectile(sl.partId, sl.originX, sl.originY, vx, vy);
  }

  placeSimplePart(part, x, y) {
    const world = this.cb.getWorld();
    const overlapping = world.findBodiesAt(x, y, 4).filter((b) => !b.isStatic);

    const body = world.addBody({
      kind: part.kind,
      partType: part.id,
      material: part.material,
      x,
      y,
      angle: this.rotation,
      w: part.w,
      h: part.h,
      radius: part.radius,
      isMotor: Boolean(part.isMotor),
      motorSpeed: part.motorSpeed || 0,
      motorTorque: part.motorTorque || 0,
      collisionGroup: part.id === 'wheel' && overlapping.length > 0 ? overlapping[0].collisionGroup || -30 : 0,
      userBuilt: true,
      tag: 'player',
    });

    // Auto-pin motorized wheels onto any overlapping beam/frame so vehicles work effortlessly!
    if (part.id === 'wheel' && overlapping.length > 0) {
      const host = overlapping[0];
      if (!host.collisionGroup) host.collisionGroup = -30;
      body.collisionGroup = host.collisionGroup;
      const loc = worldToLocal(host, x, y);
      world.addConstraint({
        type: 'pin',
        bodyA: host,
        bodyB: body,
        localAx: loc.x,
        localAy: loc.y,
        localBx: 0,
        localBy: 0,
        maxForce: 9000,
        userBuilt: true,
      });
    }

    this.cb.onBlueprintMutated('place');
  }

  finishBuildDrag() {
    const start = this.dragStart;
    this.dragStart = null;
    const endX = this.cursor.x;
    const endY = this.cursor.y;
    const endSnap = this.snapPoint;
    const part = PART_BY_ID[this.selectedPart];
    const world = this.cb.getWorld();

    const dx = endX - start.x;
    const dy = endY - start.y;
    const dist = Math.hypot(dx, dy);

    if (part.kind === 'constraint') {
      if (dist < 16) return;
      const bodyA = start.snap ? start.snap.body : null;
      const bodyB = endSnap ? endSnap.body : null;
      if (bodyA && bodyB && bodyA === bodyB) return;

      const locA = bodyA ? worldToLocal(bodyA, start.x, start.y) : { x: start.x, y: start.y };
      const locB = bodyB ? worldToLocal(bodyB, endX, endY) : { x: endX, y: endY };
      world.addConstraint({
        type: part.constraintType,
        bodyA,
        bodyB,
        localAx: locA.x,
        localAy: locA.y,
        localBx: locB.x,
        localBy: locB.y,
        length: dist,
        stiffness: part.constraintType === 'spring' ? 36 : 0.9,
        damping: part.constraintType === 'spring' ? 2.8 : 0.3,
        userBuilt: true,
      });
      this.cb.onBlueprintMutated('place');
      return;
    }

    // Beam / Girder: click places standard length at current rotation; drag spans start→end and bolts!
    let cx = start.x;
    let cy = start.y;
    let len = part.w;
    let angle = this.rotation;
    let dragged = false;

    if (dist >= 28) {
      dragged = true;
      len = Math.max(part.minLen, Math.min(part.maxLen, dist));
      angle = Math.atan2(dy, dx);
      cx = start.x + Math.cos(angle) * len * 0.5;
      cy = start.y + Math.sin(angle) * len * 0.5;
    }

    const beam = world.addBody({
      kind: 'box',
      partType: part.id,
      material: part.material,
      x: cx,
      y: cy,
      w: len,
      h: part.h,
      angle,
      collisionGroup: -20,
      userBuilt: true,
      tag: 'player',
    });

    if (dragged) {
      const endOffset = len * 0.5 - 6;
      if (start.snap) {
        world.addConstraint({
          type: 'pin',
          bodyA: start.snap.body,
          bodyB: beam,
          localAx: start.snap.localX,
          localAy: start.snap.localY,
          localBx: -endOffset,
          localBy: 0,
          maxForce: part.material === 'steel' ? 14000 : 8500,
          userBuilt: true,
        });
      }
      if (endSnap && endSnap.body !== beam) {
        const endWorld = localToWorld(beam, endOffset, 0);
        const locEnd = endSnap.body
          ? worldToLocal(endSnap.body, endWorld.x, endWorld.y)
          : { x: endSnap.x, y: endSnap.y };
        world.addConstraint({
          type: 'pin',
          bodyA: beam,
          bodyB: endSnap.body,
          localAx: endOffset,
          localAy: 0,
          localBx: locEnd.x,
          localBy: locEnd.y,
          maxForce: part.material === 'steel' ? 14000 : 8500,
          userBuilt: true,
        });
      }
    }

    this.cb.onBlueprintMutated('place');
  }

  placeHinge(x, y) {
    const world = this.cb.getWorld();
    const hits = world.findBodiesAt(x, y, 8).filter((b) => b.tag !== 'boundary');
    if (hits.length === 0) return;

    if (hits.length >= 2) {
      const a = hits[0];
      const b = hits[1];
      const locA = worldToLocal(a, x, y);
      const locB = worldToLocal(b, x, y);
      world.addConstraint({
        type: 'pin',
        bodyA: a,
        bodyB: b,
        localAx: locA.x,
        localAy: locA.y,
        localBx: locB.x,
        localBy: locB.y,
        userBuilt: true,
      });
      this.cb.onBlueprintMutated('place');
    } else if (!hits[0].isStatic) {
      // Pin body directly to world / terrain anchor
      const a = hits[0];
      const locA = worldToLocal(a, x, y);
      world.addConstraint({
        type: 'pin',
        bodyA: null,
        bodyB: a,
        localAx: x,
        localAy: y,
        localBx: locA.x,
        localBy: locA.y,
        userBuilt: true,
      });
      this.cb.onBlueprintMutated('place');
    }
  }

  deleteAt(x, y) {
    const world = this.cb.getWorld();
    const body = world.findBodyAt(x, y, (b) => b.userBuilt && !b.isStatic);
    if (body) {
      world.removeBody(body);
      this.cb.onBlueprintMutated('delete');
      return;
    }

    // Otherwise check nearby player constraints
    for (let i = world.constraints.length - 1; i >= 0; i--) {
      const c = world.constraints[i];
      if (!c.userBuilt) continue;
      const pA = localToWorld(c.bodyA, c.localAx, c.localAy);
      const pB = localToWorld(c.bodyB, c.localBx, c.localBy);
      const mx = (pA.x + pB.x) * 0.5;
      const my = (pA.y + pB.y) * 0.5;
      if (Math.hypot(mx - x, my - y) < 22 || Math.hypot(pA.x - x, pA.y - y) < 16) {
        world.removeConstraint(c);
        this.cb.onBlueprintMutated('delete');
        return;
      }
    }
  }
}
