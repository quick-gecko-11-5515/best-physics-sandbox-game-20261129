// TUMBLEWORKS V2 — Application entry point, fixed-timestep game loop, and HUD controller

import { VIEWPORT, BUILD_TOOLS, SPAWN_TOOLS, findTool } from './config.js';
import { GameWorld } from './world.js';
import { SceneRenderer } from './render.js';
import { ChallengeManager, CHALLENGE_LIST } from './challenges.js';
import { InputController } from './input.js';
import { SoundEngine } from './audio.js';
import { drawToolIcon } from './parts.js';
import { getShotParams, runShotDirector } from './shots.js';

class TumbleworksApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.canvas.width = VIEWPORT.width;
    this.canvas.height = VIEWPORT.height;

    this.sound = new SoundEngine();
    this.world = new GameWorld(1);
    this.world.sound = this.sound;
    this.renderer = new SceneRenderer(this.canvas);
    this.challenges = new ChallengeManager();

    this.isPlaying = false;
    this.accumulator = 0;
    this.lastTime = 0;
    this.fps = 60;
    this.fpsFrames = 0;
    this.fpsClock = 0;

    this.input = new InputController(this.canvas, this.world, {
      onToolChange: () => this.syncToolUI(),
      onTogglePlay: () => this.togglePlay(),
      onBuildMutated: () => {
        if (!this.isPlaying) this.world.captureSnapshot();
        this.syncHUD();
      },
      onProjectileFired: () => {
        if (!this.isPlaying) this.setPlaying(true);
        this.syncHUD();
      },
    });

    this.buildToolbarDOM();
    this.buildModeButtonsDOM();
    this.wireControls();

    const shotParams = getShotParams();
    if (shotParams) {
      runShotDirector(this, shotParams.shot, shotParams.seed);
      window.__TUMBLEWORKS_SHOT_READY = true;
    } else {
      this.loadMode('bridge', 1);
      this.syncHUD();
      this.renderFrame();
      requestAnimationFrame((ts) => this.loop(ts));
    }
  }

  buildModeButtonsDOM() {
    const host = document.getElementById('mode-tabs');
    host.innerHTML = '';
    for (const ch of CHALLENGE_LIST) {
      const btn = document.createElement('button');
      btn.className = 'mode-tab';
      btn.dataset.mode = ch.id;
      btn.textContent = ch.short;
      btn.addEventListener('click', () => {
        this.sound.playClick(480);
        this.loadMode(ch.id, 1);
      });
      host.appendChild(btn);
    }
  }

  buildToolbarDOM() {
    const buildHost = document.getElementById('build-tools');
    const spawnHost = document.getElementById('spawn-tools');
    buildHost.innerHTML = '';
    spawnHost.innerHTML = '';

    const makeTile = (tool) => {
      const btn = document.createElement('button');
      btn.className = 'tool-tile';
      btn.dataset.tool = tool.id;
      btn.title = `${tool.name} (${tool.key}) — ${tool.hint}`;

      const badge = document.createElement('span');
      badge.className = 'tool-key';
      badge.textContent = tool.key;

      const icon = document.createElement('canvas');
      icon.width = 36;
      icon.height = 30;
      icon.className = 'tool-icon';
      drawToolIcon(icon, tool.id);

      const lbl = document.createElement('span');
      lbl.className = 'tool-name';
      lbl.textContent = tool.short;

      btn.appendChild(badge);
      btn.appendChild(icon);
      btn.appendChild(lbl);
      btn.addEventListener('click', () => {
        this.sound.playClick(540);
        this.input.setTool(tool.id);
      });
      return btn;
    };

    for (const t of BUILD_TOOLS) buildHost.appendChild(makeTile(t));
    for (const t of SPAWN_TOOLS) spawnHost.appendChild(makeTile(t));
    this.syncToolUI();
  }

  wireControls() {
    document.getElementById('btn-start').addEventListener('click', () => {
      this.sound.playClick(620);
      this.hideTitleOverlay();
    });

    document.getElementById('btn-play').addEventListener('click', () => {
      this.sound.playClick(560);
      this.togglePlay();
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
      this.sound.playClick(360);
      this.resetCurrentBuild();
    });

    document.getElementById('btn-clear').addEventListener('click', () => {
      this.sound.playClick(260);
      this.clearBuiltParts();
    });

    document.getElementById('btn-quake').addEventListener('click', () => {
      if (!this.isPlaying) this.setPlaying(true);
      this.world.physics.triggerQuake(5.5, 1.0);
      this.sound.playImpact('steel', 0.8);
    });

    document.getElementById('btn-wind').addEventListener('click', () => {
      if (!this.isPlaying) this.setPlaying(true);
      this.world.physics.triggerWind(6.0, 1);
      this.sound.playClick(420);
    });

    document.getElementById('btn-bomb').addEventListener('click', () => {
      if (!this.isPlaying) this.setPlaying(true);
      const targets = this.world.physics.bodies.filter((b) => !b.isStatic);
      const cx = targets.length ? targets[Math.floor(targets.length / 2)].x : 640;
      const cy = targets.length ? targets[Math.floor(targets.length / 2)].y : 380;
      this.world.physics.detonateBomb(cx, cy, 175, 1080, null);
    });

    document.getElementById('btn-sfx').addEventListener('click', () => {
      const muted = this.sound.toggleMute();
      document.getElementById('btn-sfx').textContent = muted ? 'SFX OFF' : 'SFX ON';
    });

    document.getElementById('btn-rotate').addEventListener('click', () => {
      this.input.rotateBy(15);
      this.sound.playClick(520);
    });

    document.getElementById('btn-snap').addEventListener('click', () => {
      this.input.toggleSnap();
      this.sound.playClick(520);
    });

    document.getElementById('btn-replay').addEventListener('click', () => {
      this.sound.playClick(440);
      this.resetCurrentBuild();
    });

    document.getElementById('btn-next').addEventListener('click', () => {
      this.sound.playClick(640);
      this.loadMode(this.challenges.nextMode(), 1);
    });
  }

  hideTitleOverlay() {
    const el = document.getElementById('title-overlay');
    if (el) el.classList.add('hidden');
  }

  showVictoryOverlay() {
    const card = document.getElementById('victory-card');
    const info = this.challenges.getInfo();
    document.getElementById('victory-title').textContent = `${info.title} COMPLETE`;
    document.getElementById('victory-sub').textContent = this.challenges.statusLine;

    const starsEl = document.getElementById('victory-stars');
    starsEl.innerHTML = '';
    for (let i = 1; i <= 3; i++) {
      const span = document.createElement('span');
      span.className = i <= this.challenges.stars ? 'star earned' : 'star';
      span.textContent = '★';
      starsEl.appendChild(span);
    }

    const m = this.challenges.metrics;
    document.getElementById('m-a-label').textContent = m.aLabel || 'RESULT';
    document.getElementById('m-a-val').textContent = m.aVal || '100%';
    document.getElementById('m-b-label').textContent = m.bLabel || 'PARTS';
    document.getElementById('m-b-val').textContent = m.bVal || '0';
    document.getElementById('m-c-label').textContent = m.cLabel || 'TIME';
    document.getElementById('m-c-val').textContent = m.cVal || '0.0s';
    document.getElementById('m-d-label').textContent = m.dLabel || 'FINAL SCORE';
    document.getElementById('m-d-val').textContent = m.dVal || `${this.challenges.score}`;

    card.classList.remove('hidden');
  }

  hideVictoryOverlay() {
    document.getElementById('victory-card').classList.add('hidden');
  }

  loadMode(mode, seed = 1) {
    this.isPlaying = false;
    this.hideVictoryOverlay();
    this.world.setupMode(mode, seed);
    this.challenges.reset(mode);

    if (mode === 'demolish' || mode === 'target') {
      this.input.setTool('bomb');
    } else {
      this.input.setTool('woodBeam');
    }

    this.syncHUD();
    this.renderFrame();
  }

  setPlaying(flag) {
    if (flag && !this.isPlaying) {
      this.world.captureSnapshot();
    }
    this.isPlaying = flag;
    this.syncHUD();
  }

  togglePlay() {
    this.setPlaying(!this.isPlaying);
  }

  resetCurrentBuild() {
    this.isPlaying = false;
    this.hideVictoryOverlay();
    this.world.restoreSnapshot();
    this.challenges.reset(this.world.mode);
    this.syncHUD();
    this.renderFrame();
  }

  clearBuiltParts() {
    this.isPlaying = false;
    this.hideVictoryOverlay();
    this.world.physics.bodies = this.world.physics.bodies.filter((b) => b.role !== 'build');
    this.world.physics.constraints = this.world.physics.constraints.filter((c) => c.role !== 'build');
    this.world.captureSnapshot();
    this.syncHUD();
    this.renderFrame();
  }

  syncToolUI() {
    const active = this.input.getTool();
    document.querySelectorAll('.tool-tile').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === active.id);
    });
    document.getElementById('active-tool-name').textContent = active.name;
    document.getElementById('active-tool-meta').textContent =
      active.mode === 'sling'
        ? 'Drag anywhere to slingshot'
        : `${this.input.rotationDeg}° • Snap ${this.input.snapEnabled ? 'ON' : 'OFF'}`;
    document.getElementById('btn-snap').classList.toggle('active', this.input.snapEnabled);
  }

  syncHUD() {
    const info = this.challenges.getInfo();
    const statePill = document.getElementById('state-pill');
    if (this.challenges.completed) {
      statePill.textContent = 'VICTORY';
      statePill.className = 'state-pill victory';
    } else if (this.isPlaying) {
      statePill.textContent = 'LIVE';
      statePill.className = 'state-pill live';
    } else {
      statePill.textContent = 'BUILD';
      statePill.className = 'state-pill build';
    }

    document.querySelectorAll('.mode-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.mode === this.world.mode);
    });

    const playBtn = document.getElementById('btn-play');
    playBtn.textContent = this.isPlaying ? 'PAUSE' : 'PLAY';
    playBtn.classList.toggle('playing', this.isPlaying);

    document.getElementById('hud-parts').textContent = `${this.world.getBuiltPartCount()}`;
    document.getElementById('hud-score').textContent = `${this.challenges.score}`;
    document.getElementById('hud-fps').textContent = `${this.fps} FPS`;
    document.getElementById('banner-title').textContent = info.title;
    document.getElementById('banner-desc').textContent = this.challenges.statusLine || info.desc;

    this.syncToolUI();
  }

  renderFrame() {
    this.renderer.render(this.world, this.input, {
      isBuildMode: !this.isPlaying,
      mode: this.world.mode,
    });
  }

  loop(ts) {
    if (!this.lastTime) this.lastTime = ts;
    const rawDt = Math.min(0.05, (ts - this.lastTime) / 1000);
    this.lastTime = ts;

    this.fpsFrames++;
    this.fpsClock += rawDt;
    if (this.fpsClock >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsClock);
      this.fpsFrames = 0;
      this.fpsClock = 0;
    }

    const fixedDt = 1 / 60;
    this.accumulator += rawDt;
    const wasCompleted = this.challenges.completed;

    while (this.accumulator >= fixedDt) {
      this.world.step(fixedDt, this.isPlaying);
      this.challenges.update(this.world, fixedDt, this.isPlaying);
      this.accumulator -= fixedDt;
    }

    if (!wasCompleted && this.challenges.completed) {
      this.showVictoryOverlay();
    }

    this.syncHUD();
    this.renderFrame();
    requestAnimationFrame((nextTs) => this.loop(nextTs));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__tumbleworks = new TumbleworksApp();
});
