import * as THREE from 'three';
import {
  GAME_STATES,
  LANES,
  CHUNK_LENGTH,
  VISIBLE_CHUNKS,
  CHUNKS_BEHIND,
  PHYSICS,
  POWERUP_TYPES,
  POWERUP_META,
} from './constants.js';
import { createSkyGradientTexture } from './textures.js';
import { VivekCharacter } from './character.js';
import { AssetFactory } from './obstacles.js';
import { EnvironmentBuilder } from './environment.js';

export class VillageRunnerEngine {
  constructor({ canvas, world, skin, lightingMode, quality, audio, onStateChange, onHudUpdate, onGameOver, onPowerupPickup }) {
    this.canvas = canvas;
    this.world = world;
    this.skin = skin;
    this.lightingMode = lightingMode || 'day';
    this.quality = quality || 'auto';
    this.audio = audio;

    this.onStateChange = onStateChange;
    this.onHudUpdate = onHudUpdate;
    this.onGameOver = onGameOver;
    this.onPowerupPickup = onPowerupPickup;

    this.gameState = GAME_STATES.MENU;
    this.powerupLevels = {};

    // Core Three.js setup
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = this.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 290);

    // Dynamic world containers
    this.chunks = [];
    this.chunkCounter = 0;
    this.entities = []; // obstacles
    this.coins = [];
    this.powerups = [];
    this.particles = [];
    this.clouds = [];
    this.birds = [];
    this.skyGroup = new THREE.Group();
    this.scene.add(this.skyGroup);

    this.assetFactory = new AssetFactory();
    this.envBuilder = new EnvironmentBuilder();

    this._setupLights();
    this._setupAtmosphere();

    // Character
    this.vivek = new VivekCharacter(this.skin);
    this.scene.add(this.vivek.root);

    // Gameplay runtime values
    this.targetLane = 1; // 0=left, 1=center, 2=right
    this.playerX = 0;
    this.playerY = 0;
    this.velY = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.invulnTimer = 0;
    this.runSpeed = PHYSICS.BASE_SPEED;
    this.distance = 0;
    this.runCoins = 0;
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.footstepTimer = 0;
    this.nextSpawnZ = -24;
    this.spawnRowCount = 0;
    this.shakeTimer = 0;
    this.shakeStrength = 0;
    this.elapsedTime = 0;
    this.hudThrottle = 0;
    this.menuOrbit = 0;

    this.activePowerups = {
      magnet: 0,
      speed: 0,
      shield: 0,
      double: 0,
      fly: 0,
    };

    // Shared particle geometry
    this.particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

    this._applyLighting();
    this._resetWorldChunks();
    this._positionForMenu();

    this._handleResize = this._handleResize.bind(this);
    window.addEventListener('resize', this._handleResize);
    this._handleResize();

    this._lastFrame = performance.now();
    this._raf = null;
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);
  }

  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight('#b7e2ff', '#d89b63', 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff1cc', 2.35);
    this.sunLight.position.set(38, 48, -55);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 160;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  _setupAtmosphere() {
    // Distant sky dome
    this.skyDomeMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(210, 20, 14), this.skyDomeMat);
    this.skyGroup.add(this.skyDome);

    // Stylized glowing sun/moon disc
    this.sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(18, 24),
      new THREE.MeshBasicMaterial({ color: '#fff3b0', fog: false })
    );
    this.skyGroup.add(this.sunDisc);

    // Distant soft mountain / desert dune horizon silhouettes
    this.horizonRing = new THREE.Group();
    this.horizonMats = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dist = 132 + (i % 3) * 16;
      const rad = 26 + (i % 4) * 9;
      const hScale = 0.42 + (i % 4) * 0.14;
      const mMat = new THREE.MeshBasicMaterial({ color: '#c9885b', fog: true });
      this.horizonMats.push(mMat);
      const hill = new THREE.Mesh(new THREE.SphereGeometry(rad, 12, 8), mMat);
      hill.scale.set(1.45, hScale, 0.9);
      hill.position.set(Math.cos(a) * dist, -2 + (i % 3) * 1.5, Math.sin(a) * dist);
      hill.rotation.y = a + Math.PI / 2;
      this.horizonRing.add(hill);
    }
    this.skyGroup.add(this.horizonRing);

    // Puffy stylized clouds
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.82, fog: false });
    for (let i = 0; i < 10; i++) {
      const cg = new THREE.Group();
      const s = 1.2 + Math.random() * 1.4;
      [[0, 0, 0, 3.2], [-2.5, -0.4, 0, 2.2], [2.6, -0.3, 0, 2.4]].forEach(([x, y, z, r]) => {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), cloudMat);
        puff.position.set(x, y, z);
        cg.add(puff);
      });
      cg.scale.set(s * 1.4, s * 0.6, s * 0.85);
      cg.position.set((Math.random() - 0.5) * 120, 32 + Math.random() * 18, -40 - Math.random() * 110);
      this.skyGroup.add(cg);
      this.clouds.push({ mesh: cg, speed: 1.5 + Math.random() * 2.2 });
    }

    // Small circling village birds
    const birdMat = new THREE.MeshBasicMaterial({ color: '#2b2420', side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const bg = new THREE.Group();
      const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.22), birdMat);
      wL.position.x = -0.32;
      const wR = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.22), birdMat);
      wR.position.x = 0.32;
      bg.add(wL, wR);
      bg.userData = { wL, wR, angle: (i / 6) * Math.PI * 2, radius: 14 + Math.random() * 12, height: 15 + Math.random() * 8, speed: 0.4 + Math.random() * 0.25 };
      this.scene.add(bg);
      this.birds.push(bg);
    }

    // Ambient floating dust/petal/firefly particles
    const moteCount = 90;
    const pos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 28;
      pos[i * 3 + 1] = 0.8 + Math.random() * 9;
      pos[i * 3 + 2] = -Math.random() * 55;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.moteMat = new THREE.PointsMaterial({
      color: '#ffe599',
      size: 0.22,
      transparent: true,
      opacity: 0.65,
    });
    this.motes = new THREE.Points(moteGeo, this.moteMat);
    this.scene.add(this.motes);
  }

  _applyLighting() {
    const preset = this.world.lighting[this.lightingMode] || this.world.lighting.day;
    const skyTex = createSkyGradientTexture(preset.skyTop, preset.skyHorizon);
    if (this.skyDomeMat.map) this.skyDomeMat.map.dispose();
    this.skyDomeMat.map = skyTex;
    this.skyDomeMat.needsUpdate = true;

    this.scene.fog = new THREE.FogExp2(preset.fog, preset.fogDensity);
    this.scene.background = new THREE.Color(preset.fog);

    this.sunLight.color.set(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.sunLight.position.set(...preset.sunPos);

    this.hemiLight.color.set(preset.hemiSky);
    this.hemiLight.groundColor.set(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;

    const sunDir = new THREE.Vector3(...preset.sunPos).normalize().multiplyScalar(175);
    this.sunDisc.position.copy(sunDir);
    this.sunDisc.lookAt(0, 0, 0);
    this.sunDisc.material.color.set(this.lightingMode === 'festival' ? '#fff3d6' : preset.sunColor);

    this.horizonMats.forEach((m) => m.color.set(this.world.mountainColor));
    this.moteMat.color.set(this.lightingMode === 'festival' ? '#ffcf6e' : '#fff0c2');
    this.moteMat.size = this.lightingMode === 'festival' ? 0.34 : 0.2;
  }

  setWorld(world) {
    this.world = world;
    this.audio.setWorld(world.musicKey);
    this._applyLighting();
    this._resetWorldChunks();
  }

  setSkin(skin) {
    this.skin = skin;
    this.vivek.applySkin(skin);
  }

  setLightingMode(mode) {
    this.lightingMode = mode;
    this._applyLighting();
  }

  setQuality(quality) {
    this.quality = quality;
    this.renderer.shadowMap.enabled = quality !== 'low';
    this._handleResize();
  }

  setPowerupLevels(levels) {
    this.powerupLevels = levels || {};
  }

  _clearEntities() {
    this.entities.forEach((e) => this.scene.remove(e.mesh));
    this.entities = [];
    this.coins.forEach((c) => this.scene.remove(c.mesh));
    this.coins = [];
    this.powerups.forEach((p) => this.scene.remove(p.mesh));
    this.powerups = [];
    this.particles.forEach((pt) => this.scene.remove(pt.mesh));
    this.particles = [];
  }

  _resetWorldChunks() {
    this.chunks.forEach((c) => this.scene.remove(c.group));
    this.chunks = [];
    this._clearEntities();
    this.chunkCounter = 0;

    for (let i = -CHUNKS_BEHIND; i < VISIBLE_CHUNKS; i++) {
      this._spawnChunk(i * -CHUNK_LENGTH);
    }
  }

  _spawnChunk(zCenter) {
    const isRailCrossing = this.chunkCounter > 2 && this.chunkCounter % 5 === 0;
    const chunk = this.envBuilder.buildChunk(this.world, this.chunkCounter, isRailCrossing);
    chunk.group.position.z = zCenter;
    chunk.z = zCenter;
    this.scene.add(chunk.group);
    this.chunks.push(chunk);
    this.chunkCounter++;
    return chunk;
  }

  _positionForMenu() {
    this.vivek.root.position.set(0, 0, 0);
    this.vivek.root.rotation.set(0, Math.PI, 0); // Face the camera warmly on main menu!
    this.vivek.setState('idle');
    this.vivek.setPowerupVisuals({});
    this.camera.position.set(2.4, 2.55, 6.2);
    this.camera.lookAt(0, 1.5, -1.5);
  }

  startGame() {
    this.audio.unlock();
    this.audio.setWorld(this.world.musicKey);
    this.audio.startMusic();

    this.gameState = GAME_STATES.PLAYING;
    this.targetLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.velY = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.invulnTimer = 0;
    this.runSpeed = PHYSICS.BASE_SPEED;
    this.distance = 0;
    this.runCoins = 0;
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.nextSpawnZ = -26;
    this.spawnRowCount = 0;
    this.shakeTimer = 0;
    this.activePowerups = { magnet: 0, speed: 0, shield: 0, double: 0, fly: 0 };

    this._resetWorldChunks();
    this.vivek.root.position.set(0, 0, 0);
    this.vivek.root.rotation.set(0, 0, 0);
    this.vivek.setState('run');
    this.vivek.setPowerupVisuals({});

    // Spawn an inviting welcome line of golden coins right ahead!
    this._spawnCoinLine(1, -10, 6, 0.95);
    this._spawnAheadRows();

    this.onStateChange?.(this.gameState);
    this._emitHud();
  }

  pauseGame() {
    if (this.gameState !== GAME_STATES.PLAYING) return;
    this.gameState = GAME_STATES.PAUSED;
    this.onStateChange?.(this.gameState);
  }

  resumeGame() {
    if (this.gameState !== GAME_STATES.PAUSED) return;
    this.gameState = GAME_STATES.PLAYING;
    this._lastFrame = performance.now();
    this.onStateChange?.(this.gameState);
  }

  goHome() {
    this.gameState = GAME_STATES.MENU;
    this.audio.stopMusic();
    this._resetWorldChunks();
    this._positionForMenu();
    this.onStateChange?.(this.gameState);
  }

  // Controls
  moveLeft() {
    if (this.gameState !== GAME_STATES.PLAYING) return;
    if (this.targetLane > 0) {
      this.targetLane--;
      this.audio.playLane();
    }
  }

  moveRight() {
    if (this.gameState !== GAME_STATES.PLAYING) return;
    if (this.targetLane < 2) {
      this.targetLane++;
      this.audio.playLane();
    }
  }

  jump() {
    if (this.gameState !== GAME_STATES.PLAYING) return;
    if (this.activePowerups.fly > 0) return;
    if (this.isGrounded || this.playerY < 0.35) {
      this.velY = PHYSICS.JUMP_VELOCITY;
      this.isGrounded = false;
      this.slideTimer = 0;
      this.vivek.setState('jump');
      this.audio.playJump();
      this._spawnBurst(this.playerX, 0.15, 0, '#e6c8a0', 7, 2.2);
    }
  }

  slide() {
    if (this.gameState !== GAME_STATES.PLAYING) return;
    if (this.activePowerups.fly > 0) return;
    if (!this.isGrounded) {
      this.velY = PHYSICS.FAST_FALL_VELOCITY;
    }
    this.slideTimer = PHYSICS.SLIDE_DURATION;
    this.vivek.setState('slide');
    this.audio.playSlide();
    this._spawnBurst(this.playerX, 0.18, 0.2, '#e6c8a0', 6, 2.0);
  }

  _weightedObstacleType() {
    const weights = this.world.obstacleWeights;
    const entries = Object.entries(weights);
    let total = 0;
    for (const [, w] of entries) total += w;
    let r = Math.random() * total;
    for (const [key, w] of entries) {
      r -= w;
      if (r <= 0) return key;
    }
    return 'bullock';
  }

  _spawnAheadRows() {
    while (this.nextSpawnZ > -165) {
      this._spawnRow(this.nextSpawnZ);
      const spacing = Math.max(17, 26 - (this.runSpeed - PHYSICS.BASE_SPEED) * 0.25);
      this.nextSpawnZ -= spacing + Math.random() * 6;
    }
  }

  _spawnRow(z) {
    this.spawnRowCount++;
    const difficulty = Math.min(1, this.distance / 1400);

    // Determine how many lanes to block (always leave at least 1 lane passable!)
    const blockCount = Math.random() < 0.35 + difficulty * 0.35 ? 2 : 1;
    const laneIndices = [0, 1, 2];
    // Shuffle
    for (let i = laneIndices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [laneIndices[i], laneIndices[j]] = [laneIndices[j], laneIndices[i]];
    }

    const blockedLanes = laneIndices.slice(0, blockCount);
    const openLane = laneIndices[blockCount];

    blockedLanes.forEach((laneIdx, idx) => {
      let type = this._weightedObstacleType();
      // Only put train in center lane on larger rows
      if (type === 'train' && laneIdx !== 1) type = 'auto';
      if (type === 'train' && idx > 0) type = 'barrierLow';

      const obs = this.assetFactory.createObstacle(type, this.world);
      obs.lane = laneIdx;
      obs.z = type === 'train' ? z - 28 : z;
      obs.mesh.position.set(LANES[laneIdx], 0, obs.z);
      obs.hornPlayed = false;
      this.scene.add(obs.mesh);
      this.entities.push(obs);

      // Invite jump arcs over jumpable obstacles!
      if (obs.action === 'jump' && Math.random() < 0.65) {
        this._spawnCoinArc(laneIdx, obs.z);
      }
      // Invite slide rewards under high barriers!
      if (obs.action === 'slide' && Math.random() < 0.7) {
        this._spawnCoinLine(laneIdx, obs.z + 3, 3, 0.55);
      }
    });

    // Coin line in the open lane
    if (openLane !== undefined && Math.random() < 0.8) {
      this._spawnCoinLine(openLane, z + 2, 4 + Math.floor(Math.random() * 3), 0.95);
    }

    // Occasional floating power-up!
    if (this.spawnRowCount % 5 === 0 && openLane !== undefined) {
      const allTypes = Object.values(POWERUP_TYPES);
      const pType = allTypes[Math.floor(Math.random() * allTypes.length)];
      const pMesh = this.assetFactory.createPowerup(pType);
      const py = 1.3;
      pMesh.position.set(LANES[openLane], py, z - 6);
      this.scene.add(pMesh);
      this.powerups.push({ type: pType, mesh: pMesh, baseY: py, x: LANES[openLane], z: z - 6 });
    }
  }

  _spawnCoinLine(laneIdx, startZ, count, y = 0.95) {
    const x = LANES[laneIdx];
    for (let i = 0; i < count; i++) {
      const mesh = this.assetFactory.createCoin();
      const cz = startZ - i * 2.35;
      mesh.position.set(x, y, cz);
      this.scene.add(mesh);
      this.coins.push({ mesh, x, y, z: cz, phase: i * 0.45 });
    }
  }

  _spawnCoinArc(laneIdx, centerZ) {
    const x = LANES[laneIdx];
    const count = 5;
    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      const y = 0.95 + (1 - t * t) * 2.25;
      const cz = centerZ + t * 4.2;
      const mesh = this.assetFactory.createCoin();
      mesh.position.set(x, y, cz);
      this.scene.add(mesh);
      this.coins.push({ mesh, x, y, z: cz, phase: i * 0.35 });
    }
  }

  _spawnSkyCoinRibbon(startZ) {
    const laneIdx = Math.floor(Math.random() * 3);
    this._spawnCoinLine(laneIdx, startZ, 6, PHYSICS.FLY_HEIGHT + 0.65);
  }

  _activatePowerup(type) {
    const meta = POWERUP_META[type];
    const lvl = this.powerupLevels[type] || 0;
    const duration = meta.baseDuration + lvl * 2.2;
    this.activePowerups[type] = Math.max(this.activePowerups[type], duration);
    this.audio.playPowerup();
    this._spawnBurst(this.playerX, this.playerY + 1.2, 0, meta.accent, 14, 5.2);
    this.onPowerupPickup?.(meta);

    if (type === POWERUP_TYPES.FLY) {
      this._spawnSkyCoinRibbon(-18);
      this._spawnSkyCoinRibbon(-40);
      this._spawnSkyCoinRibbon(-64);
    }
  }

  _spawnBurst(x, y, z, color, count = 10, speed = 4) {
    const pMat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, pMat);
      mesh.position.set(x, y, z);
      const vx = (Math.random() - 0.5) * speed * 2;
      const vy = 1.5 + Math.random() * speed;
      const vz = (Math.random() - 0.5) * speed * 1.6;
      this.scene.add(mesh);
      this.particles.push({ mesh, vx, vy, vz, life: 0.45 + Math.random() * 0.25, maxLife: 0.7 });
    }
  }

  _triggerCrash(hitObstacle) {
    // Speed boost smashes obstacles away safely!
    if (this.activePowerups.speed > 0) {
      this._spawnBurst(hitObstacle.mesh.position.x, 1.2, hitObstacle.z, '#ff9800', 18, 7.5);
      this.scene.remove(hitObstacle.mesh);
      hitObstacle.dead = true;
      this.score += 75;
      this.shakeTimer = 0.2;
      this.shakeStrength = 0.35;
      this.audio.playPowerup();
      return;
    }

    // Shield absorbs the crash!
    if (this.activePowerups.shield > 0) {
      this.activePowerups.shield = 0;
      this.invulnTimer = 1.3;
      this.shakeTimer = 0.28;
      this.shakeStrength = 0.45;
      this._spawnBurst(this.playerX, this.playerY + 1.1, 0, '#29b6f6', 22, 6.8);
      this.scene.remove(hitObstacle.mesh);
      hitObstacle.dead = true;
      this.audio.playShieldBreak();
      return;
    }

    if (this.invulnTimer > 0) return;

    // Real Game Over!
    this.gameState = GAME_STATES.GAMEOVER;
    this.audio.playCrash();
    this.audio.stopMusic();
    this.vivek.setState('fall');
    this.vivek.setPowerupVisuals({});
    this.shakeTimer = 0.48;
    this.shakeStrength = 0.65;
    this._spawnBurst(this.playerX, 1.0, 0, '#ffd166', 18, 6.5);

    this.onStateChange?.(this.gameState);
    this.onGameOver?.({
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.runCoins,
    });
  }

  _handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pr = this.quality === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _emitHud() {
    this.onHudUpdate?.({
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.runCoins,
      speedKmh: Math.round(this._getCurrentSpeed() * 1.45),
      combo: this.combo,
      powerups: { ...this.activePowerups },
    });
  }

  _getCurrentSpeed() {
    return this.runSpeed * (this.activePowerups.speed > 0 ? PHYSICS.BOOST_SPEED_MULT : 1);
  }

  _updateEnvironmentVisuals(dt, moveDist) {
    this.elapsedTime += dt;

    // Clouds drift softly
    this.clouds.forEach((c) => {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 75) c.mesh.position.x = -75;
    });

    // Birds circle & flap wings
    this.birds.forEach((b) => {
      const u = b.userData;
      u.angle += u.speed * dt;
      b.position.set(Math.cos(u.angle) * u.radius, u.height + Math.sin(u.angle * 2) * 1.2, -25 + Math.sin(u.angle) * 14);
      b.rotation.y = -u.angle;
      const flap = Math.sin(this.elapsedTime * 11 + u.angle * 4) * 0.55;
      u.wL.rotation.z = flap;
      u.wR.rotation.z = -flap;
    });

    // Ambient floating dust/fireflies
    const posAttr = this.motes.geometry.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + Math.sin(this.elapsedTime * 1.5 + i) * dt * 0.45;
      let z = posAttr.getZ(i) + moveDist * 0.55;
      if (z > 8) z -= 60;
      if (y < 0.5) y = 8;
      posAttr.setY(i, y);
      posAttr.setZ(i, z);
    }
    posAttr.needsUpdate = true;

    // Swaying kites in chunks
    this.chunks.forEach((ch) => {
      ch.animables.forEach((a) => {
        if (a.userData.kind === 'kite') {
          a.rotation.z = Math.sin(this.elapsedTime * 2.2 + a.userData.phase) * 0.2;
          a.position.y += Math.sin(this.elapsedTime * 1.6 + a.userData.phase) * dt * 0.28;
        }
      });
    });
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      const s = Math.max(0.05, p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
    }
  }

  _loop(now) {
    this._raf = requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastFrame) / 1000));
    this._lastFrame = now;

    if (this.gameState === GAME_STATES.MENU) {
      this.menuOrbit += dt * 0.28;
      this.vivek.update(dt, 1, 0, 0);
      this._updateEnvironmentVisuals(dt, 0);
      this.camera.position.set(Math.sin(this.menuOrbit) * 2.4 + 0.5, 2.35 + Math.sin(this.menuOrbit * 1.5) * 0.14, 5.9);
      this.camera.lookAt(0, 1.45, -1.8);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.gameState === GAME_STATES.PAUSED) {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.gameState === GAME_STATES.GAMEOVER) {
      this.vivek.update(dt, 1, 0, 0);
      this._updateParticles(dt);
      this._updateEnvironmentVisuals(dt, 0);
      // Gentle crash camera settle + shake
      let sx = 0;
      let sy = 0;
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        sx = (Math.random() - 0.5) * this.shakeStrength;
        sy = (Math.random() - 0.5) * this.shakeStrength;
      }
      this.camera.position.lerp(new THREE.Vector3(this.playerX * 0.6 + sx + 2.4, 3.6 + sy, 7.6), dt * 3);
      this.camera.lookAt(this.playerX, 0.9, -1);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // === PLAYING STATE ===
    this.runSpeed = Math.min(PHYSICS.MAX_SPEED, this.runSpeed + PHYSICS.SPEED_RAMP_PER_SEC * dt);
    const activeSpeed = this._getCurrentSpeed();
    const moveDist = activeSpeed * dt;
    this.distance += moveDist;
    this.score += moveDist * 0.95 * (this.activePowerups.speed > 0 ? 1.5 : 1);

    // Tick power-ups
    Object.keys(this.activePowerups).forEach((k) => {
      if (this.activePowerups[k] > 0) {
        this.activePowerups[k] = Math.max(0, this.activePowerups[k] - dt);
      }
    });
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.vivek.root.visible = Math.floor(this.invulnTimer * 16) % 2 === 0;
    } else {
      this.vivek.root.visible = true;
    }
    this.vivek.setPowerupVisuals({
      shield: this.activePowerups.shield > 0,
      magnet: this.activePowerups.magnet > 0,
      speed: this.activePowerups.speed > 0,
      fly: this.activePowerups.fly > 0,
    });

    // Combo timer decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    // Smooth horizontal lane steering
    const targetX = LANES[this.targetLane];
    const dx = targetX - this.playerX;
    this.playerX += dx * Math.min(1, PHYSICS.LANE_SWITCH_SPEED * dt);
    const lean = Math.max(-1, Math.min(1, dx * 0.45));

    // Vertical physics (Jump / Slide / Kite Flight)
    if (this.activePowerups.fly > 0) {
      this.playerY += (PHYSICS.FLY_HEIGHT - this.playerY) * Math.min(1, PHYSICS.FLY_TRANSITION_SPEED * dt);
      this.velY = 0;
      this.isGrounded = false;
      this.slideTimer = 0;
      this.vivek.setState('fly');
      // Keep sky coins flowing while flying
      if (Math.random() < dt * 0.7) {
        this._spawnSkyCoinRibbon(-95);
      }
    } else {
      if (this.slideTimer > 0) {
        this.slideTimer = Math.max(0, this.slideTimer - dt);
      }
      if (!this.isGrounded || this.playerY > 0) {
        this.velY += PHYSICS.GRAVITY * dt;
        this.playerY += this.velY * dt;
        if (this.playerY <= 0) {
          this.playerY = 0;
          this.velY = 0;
          this.isGrounded = true;
          this._spawnBurst(this.playerX, 0.12, 0, '#e6c8a0', 6, 1.8);
        }
      }
      if (this.isGrounded) {
        this.vivek.setState(this.slideTimer > 0 ? 'slide' : 'run');
        // Subtle running footsteps SFX & dust puffs
        if (this.slideTimer <= 0) {
          this.footstepTimer -= dt * (activeSpeed / PHYSICS.BASE_SPEED);
          if (this.footstepTimer <= 0) {
            this.footstepTimer = 0.24;
            this.audio.playFootstep();
            this._spawnBurst(this.playerX, 0.08, 0.25, '#e8cfa9', 1, 1.1);
          }
        }
      } else {
        this.vivek.setState(this.slideTimer > 0 ? 'slide' : 'jump');
      }
    }

    this.vivek.root.position.set(this.playerX, this.playerY, 0);
    this.vivek.update(dt, activeSpeed / PHYSICS.BASE_SPEED, lean, 0);

    // Move endless world chunks toward player (+Z)
    for (const ch of this.chunks) {
      ch.z += moveDist;
      ch.group.position.z = ch.z;
    }
    while (this.chunks.length && this.chunks[0].z > CHUNK_LENGTH * 1.45) {
      const old = this.chunks.shift();
      this.scene.remove(old.group);
      const farthest = this.chunks[this.chunks.length - 1];
      this._spawnChunk(farthest.z - CHUNK_LENGTH);
    }

    // Spawn ahead rows
    this.nextSpawnZ += moveDist;
    this._spawnAheadRows();

    // Update obstacles & forgiving collision detection
    const playerHalfW = 0.44;
    const playerHalfD = 0.42;
    const playerMinY = this.playerY + 0.05;
    const playerMaxY = this.playerY + (this.slideTimer > 0 ? 0.92 : 1.72);

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const obs = this.entities[i];
      if (obs.dead) {
        this.entities.splice(i, 1);
        continue;
      }
      const extraSpeed = obs.speed || 0;
      obs.z += (activeSpeed + extraSpeed) * dt;
      obs.mesh.position.z = obs.z;

      if (obs.isTrain && !obs.hornPlayed && obs.z > -72 && obs.z < -20) {
        obs.hornPlayed = true;
        this.audio.playTrainHorn();
      }

      // Check collision
      if (this.activePowerups.fly <= 0) {
        const hitX = Math.abs(this.playerX - obs.mesh.position.x) < playerHalfW + obs.halfW - 0.14;
        const hitZ = Math.abs(obs.z) < playerHalfD + obs.halfD - 0.22;
        const hitY = playerMaxY > obs.minY + 0.1 && playerMinY < obs.maxY - 0.14;
        if (hitX && hitZ && hitY) {
          this._triggerCrash(obs);
          if (this.gameState === GAME_STATES.GAMEOVER) break;
          continue;
        }
      }

      if (obs.z > 22) {
        this.scene.remove(obs.mesh);
        this.entities.splice(i, 1);
      }
    }

    // Update golden coins & magnet attraction
    const magnetOn = this.activePowerups.magnet > 0;
    const coinMult = this.activePowerups.double > 0 ? 2 : 1;

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.z += moveDist;
      c.mesh.rotation.y += dt * 3.8;
      const bob = Math.sin(this.elapsedTime * 4.5 + c.phase) * 0.12;

      if (magnetOn) {
        const dist = Math.hypot(this.playerX - c.x, this.playerY + 1.0 - c.y, -c.z);
        if (dist < 11.5) {
          c.x += (this.playerX - c.x) * Math.min(1, dt * 13);
          c.y += (this.playerY + 1.0 - c.y) * Math.min(1, dt * 13);
          c.z += (0 - c.z) * Math.min(1, dt * 13);
        }
      }

      c.mesh.position.set(c.x, c.y + bob, c.z);

      // Collect check
      if (
        Math.abs(this.playerX - c.x) < 1.15 &&
        Math.abs(this.playerY + 0.95 - c.y) < 1.45 &&
        Math.abs(c.z) < 1.25
      ) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
        this.runCoins += coinMult;
        this.score += 12 * coinMult;
        this.comboTimer = 2.5;
        this.combo = Math.min(5, 1 + Math.floor(this.runCoins / 25));
        this.audio.playCoin();
        this.vivek.triggerCoinFlash();
        this._spawnBurst(c.x, c.y, 0, '#ffd54f', 5, 3.2);
        continue;
      }

      if (c.z > 16) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    // Update power-up pickups
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.z += moveDist;
      p.mesh.rotation.y += dt * 2.6;
      const py = p.baseY + Math.sin(this.elapsedTime * 3.8 + i) * 0.22;
      p.mesh.position.set(p.x, py, p.z);

      if (
        Math.abs(this.playerX - p.x) < 1.35 &&
        Math.abs(this.playerY + 1.0 - py) < 1.9 &&
        Math.abs(p.z) < 1.35
      ) {
        this.scene.remove(p.mesh);
        this.powerups.splice(i, 1);
        this._activatePowerup(p.type);
        continue;
      }
      if (p.z > 16) {
        this.scene.remove(p.mesh);
        this.powerups.splice(i, 1);
      }
    }

    this._updateParticles(dt);
    this._updateEnvironmentVisuals(dt, moveDist);

    // Dynamic chase camera with FOV kick & gentle shake
    const targetFov = this.activePowerups.speed > 0 ? 70 : this.activePowerups.fly > 0 ? 64 : 58 + (activeSpeed - PHYSICS.BASE_SPEED) * 0.16;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      shakeX = (Math.random() - 0.5) * this.shakeStrength;
      shakeY = (Math.random() - 0.5) * this.shakeStrength;
    }

    const camTargetX = this.playerX * 0.58 + shakeX;
    const camTargetY = 4.65 + this.playerY * 0.62 + shakeY;
    const camTargetZ = this.activePowerups.fly > 0 ? 8.8 : 7.65;
    this.camera.position.x += (camTargetX - this.camera.position.x) * Math.min(1, dt * 9);
    this.camera.position.y += (camTargetY - this.camera.position.y) * Math.min(1, dt * 8);
    this.camera.position.z += (camTargetZ - this.camera.position.z) * Math.min(1, dt * 6);
    this.camera.lookAt(this.playerX * 0.72, 1.5 + this.playerY * 0.5, -14);

    // Throttled HUD updates
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.06) {
      this.hudThrottle = 0;
      this._emitHud();
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this._raf) cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._handleResize);
    this.renderer.dispose();
  }
}
