// Main game controller for TUMBLEWORKS: state machine, fixed-timestep simulation loop,
// blueprint snapshot/restore, toolbar wiring, and HUD updates.

import { SoundEngine } from './audio.js';
import { ChallengeManager } from './challenges.js';
import { CHALLENGE_MODES, PART_BY_ID, PART_CATALOG, PHYSICS, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { InputController } from './input.js';
import { renderPartIconDataUrl } from './parts.js';
import { PhysicsWorld } from './physics.js';
import { createRng } from './random.js';
import { ParticleSystem, renderScene } from './render.js';
import { applyDeterministicShot, parseShotQuery } from './shots.js';
import {
  buildSuspensionBridge,
  buildTerrainForMode,
  restoreBlueprint,
  serializeBlueprint,
} from './world.js';

export class TumbleworksApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.canvas.width = WORLD_WIDTH;
    this.canvas.height = WORLD_HEIGHT;
    this.ctx = this.canvas.getContext('2d');

    this.rng = createRng(1);
    this.world = new PhysicsWorld();
    this.particles = new ParticleSystem(this.rng);
    this.audio = new SoundEngine();
    this.challenges = new ChallengeManager();

    this.state = 'title'; // 'title' | 'build' | 'play' | 'paused' | 'victory'
    this.meta = null;
    this.blueprint = null;
    this.simTime = 0;
    this.accumulator = 0;
    this.lastRaf = 0;
    this.fps = 60;
    this.fpsFrames = 0;
    this.fpsTimer = 0;
    this.frozenForShot = false;

    this.bindPhysicsCallbacks();

    this.input = new InputController(this.canvas, {
      getWorld: () => this.world,
      getMeta: () => this.meta,
      unlockAudio: () => this.audio.unlock(),
      togglePlayPause: () => this.togglePlayPause(),
      resetBlueprint: () => this.resetToBlueprint(),
      triggerQuake: () => this.triggerQuake(),
      toggleWind: () => this.toggleWind(),
      triggerBomb: () => this.triggerBomb(),
      toggleMute: () => this.toggleMute(),
      onPartSelected: (id) => this.selectPart(id),
      onBlueprintMutated: (action) => this.handleBlueprintMutated(action),
      onUiStateChanged: () => this.syncHud(),
      spawnProjectile: (partId, x, y, vx, vy) => this.spawnProjectile(partId, x, y, vx, vy),
    });

    this.buildToolbarUi();
    this.bindControlsUi();

    const shotReq = parseShotQuery();
    if (shotReq) {
      applyDeterministicShot(this, shotReq.shot, shotReq.seed);
      return;
    }

    // Boot into live animated bridge scene behind the title screen
    this.loadMode('bridge', { showTitle: true, prebuildDemo: true });
    requestAnimationFrame((ts) => this.loop(ts));
  }

  bindPhysicsCallbacks() {
    this.world.onImpact = ({ x, y, nx, ny, impulse, a, b }) => {
      const mat = a.isStatic ? b.material : a.material;
      this.particles.emitImpactDust(x, y, nx, ny, impulse, mat);
      this.audio.playImpact(mat, impulse);
    };
    this.world.onBreak = ({ x, y }) => {
      this.particles.emitJointBreak(x, y);
      this.audio.playSnap();
    };
    this.world.onExplode = ({ x, y, radius }) => {
      this.particles.emitExplosion(x, y, radius);
      this.audio.playExplosion();
    };
  }

  buildToolbarUi() {
    const buildContainer = document.getElementById('build-parts-row');
    const spawnContainer = document.getElementById('spawn-parts-row');
    buildContainer.innerHTML = '';
    spawnContainer.innerHTML = '';

    for (const part of PART_CATALOG) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'part-btn';
      btn.dataset.partId = part.id;
      btn.title = `${part.name} [${part.hotkey}] — ${part.description}`;

      const iconUrl = renderPartIconDataUrl(part.id, 40);
      const img = document.createElement('img');
      img.src = iconUrl;
      img.alt = part.name;
      img.width = 34;
      img.height = 34;

      const label = document.createElement('span');
      label.className = 'part-label';
      label.textContent = part.shortName;

      const keyBadge = document.createElement('span');
      keyBadge.className = 'part-key';
      keyBadge.textContent = part.hotkey;

      btn.appendChild(keyBadge);
      btn.appendChild(img);
      btn.appendChild(label);

      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playUiClick(580);
        this.selectPart(part.id);
      });

      if (part.category === 'build') {
        buildContainer.appendChild(btn);
      } else {
        spawnContainer.appendChild(btn);
      }
    }
  }

  bindControlsUi() {
    // Mode switcher buttons in top HUD
    document.querySelectorAll('[data-mode-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playUiClick(500);
        this.loadMode(btn.dataset.modeBtn, { showTitle: false });
      });
    });

    // Title screen start + mode cards
    document.getElementById('btn-start-workshop').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiClick(660);
      this.loadMode('bridge', { showTitle: false });
    });

    document.querySelectorAll('[data-title-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playUiClick(620);
        this.loadMode(btn.dataset.titleMode, { showTitle: false });
      });
    });

    document.getElementById('btn-play-pause').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiClick(540);
      this.togglePlayPause();
    });
    document.getElementById('btn-reset').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiClick(420);
      this.resetToBlueprint();
    });
    document.getElementById('btn-clear').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiClick(360);
      this.clearPlayerParts();
    });
    document.getElementById('btn-quake').addEventListener('click', () => {
      this.audio.unlock();
      this.triggerQuake();
    });
    document.getElementById('btn-wind').addEventListener('click', () => {
      this.audio.unlock();
      this.toggleWind();
    });
    document.getElementById('btn-bomb').addEventListener('click', () => {
      this.audio.unlock();
      this.triggerBomb();
    });
    document.getElementById('btn-mute').addEventListener('click', () => {
      this.toggleMute();
    });
    document.getElementById('btn-grid-toggle').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiClick(500);
      this.input.gridSnap = !this.input.gridSnap;
      this.syncHud();
    });
    document.getElementById('btn-rotate').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiClick(520);
      this.input.rotateBy(1);
    });

    // Victory overlay actions
    document.getElementById('btn-victory-replay').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiClick(500);
      this.hideVictory();
      this.resetToBlueprint();
    });
    document.getElementById('btn-victory-next').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playUiClick(640);
      const order = CHALLENGE_MODES.map((m) => m.id);
      const nextIdx = (order.indexOf(this.challenges.mode) + 1) % order.length;
      this.hideVictory();
      this.loadMode(order[nextIdx], { showTitle: false });
    });
  }

  loadMode(modeId, options = {}) {
    this.particles.clear();
    this.challenges.setMode(modeId);
    this.meta = buildTerrainForMode(this.world, modeId);
    this.world.windActive = false;

    if (options.prebuildDemo && modeId === 'bridge') {
      buildSuspensionBridge(this.world, 382, 898, 448);
    }

    this.blueprint = serializeBlueprint(this.world, this.meta);
    this.hideVictory();

    if (options.showTitle) {
      this.setState('title');
      this.showTitle();
    } else {
      this.hideTitle();
      if (modeId === 'demolish') {
        this.selectPart('cannonball');
        this.setState('play');
      } else {
        this.selectPart('wood_beam');
        this.setState('build');
      }
    }
    this.syncHud();
  }

  setState(nextState) {
    this.state = nextState;
    this.input.modeState = nextState;
    this.syncHud();
  }

  showTitle() {
    document.getElementById('title-overlay').classList.remove('hidden');
  }

  hideTitle() {
    document.getElementById('title-overlay').classList.add('hidden');
  }

  showVictory() {
    this.setState('victory');
    const panel = document.getElementById('victory-panel');
    panel.classList.remove('hidden');

    const modeDef = this.challenges.getModeDef();
    document.getElementById('victory-title').textContent = `${modeDef.title.toUpperCase()} COMPLETE`;
    document.getElementById('victory-subtitle').textContent = this.challenges.statusLine;

    const starsEl = document.getElementById('victory-stars');
    starsEl.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const span = document.createElement('span');
      span.className = i < this.challenges.stars ? 'star earned' : 'star empty';
      span.textContent = '\u2605';
      starsEl.appendChild(span);
    }

    const statsEl = document.getElementById('victory-stats');
    statsEl.innerHTML = '';
    for (const item of this.challenges.summaryDetails) {
      const row = document.createElement('div');
      row.className = 'stat-cell';
      row.innerHTML = `<span class="stat-k">${item.label}</span><span class="stat-v">${item.value}</span>`;
      statsEl.appendChild(row);
    }
  }

  hideVictory() {
    document.getElementById('victory-panel').classList.add('hidden');
  }

  selectPart(partId) {
    if (!PART_BY_ID[partId]) return;
    this.input.selectedPart = partId;
    this.syncHud();
  }

  handleBlueprintMutated(action) {
    this.audio.playUiClick(action === 'delete' ? 310 : 620);
    if (this.state === 'build') {
      this.blueprint = serializeBlueprint(this.world, this.meta);
    }
    this.syncHud();
  }

  clearPlayerParts() {
    if (this.state !== 'build') {
      this.resetToBlueprint();
    }
    this.world.bodies = this.world.bodies.filter((b) => !b.userBuilt || b.isStatic);
    this.world.constraints = this.world.constraints.filter((c) => !c.userBuilt);
    this.blueprint = serializeBlueprint(this.world, this.meta);
    this.syncHud();
  }

  togglePlayPause() {
    if (this.state === 'title') {
      this.hideTitle();
      this.setState('build');
      return;
    }
    if (this.state === 'build') {
      this.blueprint = serializeBlueprint(this.world, this.meta);
      this.challenges.resetRunStats();
      this.setState('play');
    } else if (this.state === 'play') {
      this.setState('paused');
    } else if (this.state === 'paused' || this.state === 'victory') {
      this.hideVictory();
      this.setState('play');
    }
  }

  resetToBlueprint() {
    if (!this.blueprint) return;
    this.particles.clear();
    this.hideVictory();
    restoreBlueprint(this.world, this.meta, this.blueprint);
    this.challenges.resetRunStats();
    this.setState(this.challenges.mode === 'demolish' ? 'play' : 'build');
    this.syncHud();
  }

  triggerQuake() {
    if (this.state === 'build') {
      this.blueprint = serializeBlueprint(this.world, this.meta);
      this.setState('play');
    }
    this.world.triggerQuake(5.5, 1.0);
    this.audio.playExplosion();
    this.syncHud();
  }

  toggleWind() {
    this.world.windActive = !this.world.windActive;
    this.audio.playUiClick(this.world.windActive ? 680 : 410);
    this.syncHud();
  }

  triggerBomb() {
    if (this.state === 'build') {
      this.blueprint = serializeBlueprint(this.world, this.meta);
      this.setState('play');
    }
    // Detonate any existing TNT kegs first, else blast near center of active dynamic structures
    const tnt = this.world.bodies.find((b) => b.material === 'explosive');
    if (tnt) {
      tnt.detonated = true;
      this.world.step(PHYSICS.fixedDt);
    } else {
      const dynamic = this.world.bodies.filter((b) => !b.isStatic);
      let bx = 640;
      let by = 430;
      if (dynamic.length > 0) {
        const target = dynamic[dynamic.length - 1];
        bx = target.x;
        by = target.y;
      }
      this.world.triggerExplosion(bx, by, 225, 1020);
    }
    this.syncHud();
  }

  toggleMute() {
    this.audio.toggleMute();
    this.syncHud();
  }

  spawnProjectile(partId, x, y, vx, vy) {
    const def = PART_BY_ID[partId] || PART_BY_ID.cannonball;
    if (this.state === 'build') {
      this.blueprint = serializeBlueprint(this.world, this.meta);
      this.setState('play');
    }
    this.world.addBody({
      kind: def.kind,
      partType: def.id,
      material: def.material,
      x,
      y,
      w: def.w,
      h: def.h,
      radius: def.radius,
      vx,
      vy,
      omega: vx > 0 ? 4.2 : -4.2,
      tag: 'projectile',
      userBuilt: true,
    });
    this.challenges.recordShotFired();
    this.audio.playUiClick(340);
    this.syncHud();
  }

  syncHud() {
    const part = PART_BY_ID[this.input.selectedPart] || PART_CATALOG[0];
    const metrics = this.challenges.computeBuildMetrics(this.world);
    const modeDef = this.challenges.getModeDef();

    // Active mode highlight
    document.querySelectorAll('[data-mode-btn]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.modeBtn === this.challenges.mode);
    });

    // Active part highlight
    document.querySelectorAll('.part-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.partId === this.input.selectedPart);
    });

    // Play/Pause button state
    const playBtn = document.getElementById('btn-play-pause');
    if (this.state === 'play') {
      playBtn.textContent = 'PAUSE';
      playBtn.classList.add('running');
    } else {
      playBtn.textContent = 'PLAY';
      playBtn.classList.remove('running');
    }

    // Wind / Quake / Mute active toggles
    document.getElementById('btn-wind').classList.toggle('active', this.world.windActive);
    document.getElementById('btn-quake').classList.toggle('active', this.world.quakeTime > 0);
    document.getElementById('btn-mute').textContent = this.audio.muted ? 'MUTED' : 'SFX ON';
    document.getElementById('btn-grid-toggle').classList.toggle('active', this.input.gridSnap);

    // Status pills
    document.getElementById('hud-mode-badge').textContent =
      this.state === 'build' ? 'BUILD' : this.state === 'play' ? 'LIVE' : this.state.toUpperCase();
    document.getElementById('hud-mode-badge').dataset.state = this.state;
    document.getElementById('hud-parts').textContent = `${metrics.parts}`;
    document.getElementById('hud-score').textContent = `${this.challenges.score}`;
    document.getElementById('hud-fps').textContent = `${this.fps}`;

    // Selected part readout
    const deg = Math.round(((this.input.rotation * 180) / Math.PI + 360) % 360);
    document.getElementById('selected-part-name').textContent = part.name;
    document.getElementById('selected-part-meta').textContent =
      part.category === 'spawn'
        ? 'Drag anywhere to slingshot'
        : `${deg}° • Snap ${this.input.gridSnap ? 'ON' : 'OFF'}`;

    // Challenge objective banner
    const objTitle = document.getElementById('challenge-banner-title');
    const objStatus = document.getElementById('challenge-banner-status');
    objTitle.textContent = modeDef.title;
    objStatus.textContent = this.challenges.statusLine || modeDef.subtitle;
  }

  renderFrame(time) {
    renderScene(this.ctx, this.world, this.meta, this.particles, this.input, time);
  }

  loop(ts) {
    if (this.frozenForShot) return;

    if (!this.lastRaf) this.lastRaf = ts;
    const dt = Math.min(0.05, (ts - this.lastRaf) / 1000);
    this.lastRaf = ts;

    this.fpsFrames++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
      document.getElementById('hud-fps').textContent = `${this.fps}`;
    }

    if (this.state === 'play' || this.state === 'title') {
      this.accumulator += dt;
      while (this.accumulator >= PHYSICS.fixedDt) {
        this.world.step(PHYSICS.fixedDt);
        this.particles.update(PHYSICS.fixedDt);
        this.simTime += PHYSICS.fixedDt;

        if (this.state === 'play') {
          const ev = this.challenges.update(this.world, this.meta, PHYSICS.fixedDt, true);
          if (ev && ev.event === 'victory') {
            this.particles.emitConfetti(ev.x, ev.y, 44);
            this.audio.playVictory();
            this.showVictory();
          }
        } else if (this.state === 'title') {
          // Loop demo rover softly behind title overlay
          const chassis = this.world.bodies.find((b) => b.id === this.meta.roverBodyIds[0]);
          if (chassis && (chassis.x > 1060 || chassis.y > 600)) {
            restoreBlueprint(this.world, this.meta, this.blueprint);
          }
        }
        this.accumulator -= PHYSICS.fixedDt;
      }
      this.syncHud();
    } else {
      this.particles.update(dt);
      this.simTime += dt;
    }

    this.renderFrame(this.simTime);
    requestAnimationFrame((nextTs) => this.loop(nextTs));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__tumbleworks = new TumbleworksApp();
});
