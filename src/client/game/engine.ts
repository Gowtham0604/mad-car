import {
  COMBO_WINDOW_SECONDS,
  DESPAWN_DISTANCE,
  MAX_COMBO,
  MAX_HEALTH,
  MAX_WANTED_LEVEL,
  PASSIVE_REGEN_PER_SECOND,
  ROAD_WIDTH,
  TRAFFIC_SPAWN_DISTANCE,
  WRECKS_PER_WANTED_LEVEL,
} from './constants';
import { createParticlePool, spawnExplosion, spawnParticle, updateParticles, type Particle } from './particles';
import { createPlayer, updatePlayer, type InputState, type Player } from './player';
import { createPoliceCar, updateBullet, updatePoliceCar, type Bullet, type PoliceCar } from './police';
import { boxesOverlap, clamp, distance, lerp } from './physics';
import { createTrafficCar, launchTrafficCar, updateTrafficCar, type TrafficCar } from './traffic';
import type { GameStats } from '../store/gameStore';

// ── Types ────────────────────────────────────────────────────────────
type HudSink = (stats: Partial<GameStats>) => void;

type Flash = {
  text: string;
  life: number;
  maxLife: number;
};

type Projected = {
  x: number;
  y: number;
  scale: number;
  z: number;
};

// ── Pseudo-3D perspective constants ──────────────────────────────────
const P_DEPTH = 300;
const P_CAM_HEIGHT = 168;
const P_CAM_BEHIND = 200;
const P_HORIZON = 0.36;
const P_DRAW_DIST = 1200;
const P_NEAR_CLIP = 8;
const P_SEGMENTS = 120;
const P_STRIPE_LEN = 28;
const P_CURB_W = 30;
const P_MARKER_W = 3;

const lanes = [-195, -65, 65, 195];
const LANE_DIVIDERS = [-130, 0, 130];

// ═════════════════════════════════════════════════════════════════════
//  ENGINE
// ═════════════════════════════════════════════════════════════════════

export class Engine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private hudSink: HudSink;
  private endGame: () => void;
  private player: Player = createPlayer();
  private traffic: TrafficCar[] = [];
  private cops: PoliceCar[] = [];
  private bullets: Bullet[] = [];
  private particles: Particle[] = createParticlePool(500);
  private cameraX = 0;
  private cameraY = 0;
  private score = 0;
  private wrecks = 0;
  private wantedLevel = 1;
  private combo = 1;
  private comboTimer = 0;
  private elapsedSeconds = 0;
  private trafficId = 0;
  private policeId = 0;
  private bulletId = 0;
  private trafficSpawnY = -450;
  private policeSpawnTimer = 2;
  private shake = 0;
  private turboActive = false;
  private flash: Flash | null = null;

  constructor(canvas: HTMLCanvasElement, hudSink: HudSink, endGame: () => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D context is unavailable');
    }
    this.ctx = context;
    this.hudSink = hudSink;
    this.endGame = endGame;
    this.resize();
    this.reset();
  }

  reset() {
    this.player = createPlayer();
    this.traffic = [];
    this.cops = [];
    this.bullets = [];
    this.particles = createParticlePool(500);
    this.cameraX = 0;
    this.cameraY = this.player.y;
    this.score = 0;
    this.wrecks = 0;
    this.wantedLevel = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.elapsedSeconds = 0;
    this.trafficSpawnY = -500;
    this.policeSpawnTimer = 1.4;
    this.shake = 0;
    this.flash = null;
    for (let i = 0; i < 9; i += 1) {
      this.spawnTraffic();
    }
    this.syncHud();
    this.render();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(320, Math.floor(rect.width));
    const height = Math.max(480, Math.floor(rect.height));
    const ratio = window.devicePixelRatio || 1;
    this.canvas.width = Math.floor(width * ratio);
    this.canvas.height = Math.floor(height * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  step(dt: number, input: InputState) {
    this.elapsedSeconds += dt;
    this.turboActive = updatePlayer(this.player, input, dt);
    this.player.health = clamp(this.player.health + PASSIVE_REGEN_PER_SECOND * dt, 0, MAX_HEALTH);

    // Smooth camera tracking
    this.cameraY = lerp(this.cameraY, this.player.y, 0.08);
    this.cameraX = lerp(this.cameraX, this.player.x * 0.35, 0.06);

    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer === 0) {
      this.combo = 1;
    }

    this.updateSpawns(dt);
    this.updateTraffic(dt);
    this.updatePolice(dt);
    this.updateBullets(dt);
    this.updatePlayerEffects(dt);
    updateParticles(this.particles, dt);
    this.updateFlash(dt);
    this.shake = Math.max(0, this.shake - dt * 18);
    this.syncHud();
    this.render();

    if (this.player.health <= 0) {
      this.hudSink({
        grade: this.grade(),
        gameState: 'gameOver',
      });
      this.endGame();
    }
  }

  // ═══════════════════════════════════════════════════════════════════
  //  GAMEPLAY LOGIC
  // ═══════════════════════════════════════════════════════════════════

  private updateSpawns(dt: number) {
    while (this.trafficSpawnY > this.player.y - TRAFFIC_SPAWN_DISTANCE) {
      this.spawnTraffic();
    }

    this.policeSpawnTimer -= dt;
    const targetCops = clamp(this.wantedLevel, 1, MAX_WANTED_LEVEL);
    if (this.policeSpawnTimer <= 0 && this.cops.length < targetCops) {
      this.policeSpawnTimer = Math.max(0.7, 2.5 - this.wantedLevel * 0.28);
      const side = Math.random() > 0.5 ? -1 : 1;
      const copX = side * (180 + Math.random() * 80);
      const copY = this.player.y - 350 - Math.random() * 300;
      const cop = createPoliceCar(this.policeId, copX, copY, this.wantedLevel);
      cop.angle = Math.atan2(this.player.y - copY, this.player.x - copX);
      this.cops.push(cop);
      this.policeId += 1;
    }
  }

  private spawnTraffic() {
    const laneIndex = Math.floor(Math.random() * lanes.length);
    const laneX = lanes[laneIndex] ?? lanes[0] ?? 0;
    this.traffic.push(createTrafficCar(this.trafficId, laneX, this.trafficSpawnY, laneIndex));
    this.trafficId += 1;
    this.trafficSpawnY -= 120 + Math.random() * 165;
  }

  private updateTraffic(dt: number) {
    for (const car of this.traffic) {
      updateTrafficCar(car, dt);
      if (!car.launched && boxesOverlap(this.bounds(this.player), this.bounds(car))) {
        const impact = this.player.speed + distance({ x: this.player.vx, y: this.player.vy }, { x: 0, y: 0 });
        if (impact > 310) {
          this.wreckTraffic(car);
        } else if (this.player.invulnerableTimer <= 0) {
          this.player.health = clamp(this.player.health - 14, 0, MAX_HEALTH);
          this.player.invulnerableTimer = 0.45;
          this.shake = Math.max(this.shake, 6);
          this.spawnSparks(this.player.x, this.player.y);
        }
      }

      if (car.launched && car.launchTime > car.launchDuration) {
        spawnExplosion(this.particles, car.x, car.y);
        this.shake = Math.max(this.shake, 12);
        car.y = this.player.y + DESPAWN_DISTANCE + 1;
      }
    }

    this.traffic = this.traffic.filter((car) => Math.abs(car.y - this.player.y) < DESPAWN_DISTANCE);
  }

  private updatePolice(dt: number) {
    for (const cop of this.cops) {
      const bullet = updatePoliceCar(cop, this.player, dt, () => {
        this.bulletId += 1;
        return this.bulletId;
      });
      if (bullet) {
        const copZ = (this.cameraY - cop.y) + P_CAM_BEHIND;
        if (copZ > P_NEAR_CLIP) {
          this.bullets.push(bullet);
          this.spawnSparks(bullet.x, bullet.y);
        }
      }

      if (boxesOverlap(this.bounds(this.player), this.bounds(cop))) {
        if (this.player.speed > 360 || this.turboActive) {
          this.wreckCop(cop);
        } else if (this.player.invulnerableTimer <= 0) {
          this.player.health = clamp(this.player.health - 18, 0, MAX_HEALTH);
          this.player.invulnerableTimer = 0.55;
          this.shake = Math.max(this.shake, 9);
        }
      }
    }

    this.cops = this.cops.filter((cop) => Math.abs(cop.y - this.player.y) < DESPAWN_DISTANCE);
  }

  private updateBullets(dt: number) {
    for (const bullet of this.bullets) {
      updateBullet(bullet, dt);
      if (boxesOverlap({ ...bullet, width: 8, height: 8 }, this.bounds(this.player))) {
        bullet.life = 0;
        if (this.player.invulnerableTimer <= 0) {
          this.player.health = clamp(this.player.health - 9, 0, MAX_HEALTH);
          this.player.invulnerableTimer = 0.2;
          this.shake = Math.max(this.shake, 4);
          this.spawnSparks(this.player.x, this.player.y);
        }
      }
    }

    this.bullets = this.bullets.filter(
      (bullet) => bullet.life > 0 && Math.abs(bullet.y - this.player.y) < DESPAWN_DISTANCE
    );
  }

  private updatePlayerEffects(dt: number) {
    const rearY = this.player.y + this.player.height * 0.45;

    // ── Continuous exhaust smoke ──
    for (let i = 0; i < 2; i++) {
      spawnParticle(
        this.particles,
        'smoke',
        this.player.x + (Math.random() - 0.5) * 8,
        rearY + Math.random() * 4,
        (Math.random() - 0.5) * 18,
        6 + Math.random() * 12,
        0.15 + Math.random() * 0.15,
        3 + Math.random() * 2,
        Math.random() > 0.5 ? '#64748b' : '#475569'
      );
    }

    // ── Turbo flames ──
    if (this.turboActive) {
      for (let i = 0; i < 4; i += 1) {
        spawnParticle(
          this.particles,
          'flame',
          this.player.x + (Math.random() - 0.5) * 16,
          rearY + 5 + Math.random() * 6,
          (Math.random() - 0.5) * 60,
          30 + Math.random() * 50,
          0.18 + Math.random() * 0.1,
          6 + Math.random() * 8,
          Math.random() > 0.5 ? '#fb923c' : '#fef08a'
        );
      }
      for (let i = 0; i < 3; i++) {
        spawnParticle(
          this.particles,
          'smoke',
          this.player.x + (Math.random() - 0.5) * 14,
          rearY + 2 + Math.random() * 8,
          (Math.random() - 0.5) * 30,
          10 + Math.random() * 20,
          0.2 + Math.random() * 0.2,
          4 + Math.random() * 4,
          '#94a3b8'
        );
      }
    }

    // ── Drift tire smoke ──
    if (this.player.drift > 0.2) {
      spawnParticle(
        this.particles,
        'smoke',
        this.player.x + (Math.random() - 0.5) * 30,
        this.player.y + this.player.height * 0.25,
        (Math.random() - 0.5) * 50,
        15 + Math.random() * 25,
        0.3 + Math.random() * 0.3,
        5 + Math.random() * 6,
        '#94a3b8'
      );
    }

    this.score += Math.floor(this.player.speed * dt * 0.08);
  }

  private updateFlash(dt: number) {
    if (!this.flash) return;
    this.flash.life -= dt;
    if (this.flash.life <= 0) {
      this.flash = null;
    }
  }

  private wreckTraffic(car: TrafficCar) {
    launchTrafficCar(car);
    this.registerWreck(car.x, car.y);
    const shove = 130 + Math.random() * 90;
    car.x += Math.sign(car.x - this.player.x || 1) * shove * 0.12;
    car.y -= 35;
  }

  private wreckCop(cop: PoliceCar) {
    spawnExplosion(this.particles, cop.x, cop.y);
    this.registerWreck(cop.x, cop.y);
    this.shake = Math.max(this.shake, 14);
    cop.y = this.player.y + DESPAWN_DISTANCE + 1;
  }

  private registerWreck(x: number, y: number) {
    this.combo = this.comboTimer > 0 ? clamp(this.combo + 1, 1, MAX_COMBO) : 1;
    this.comboTimer = COMBO_WINDOW_SECONDS;
    this.wrecks += 1;
    this.wantedLevel = clamp(1 + Math.floor(this.wrecks / WRECKS_PER_WANTED_LEVEL), 1, MAX_WANTED_LEVEL);
    this.score += 500 * this.combo * this.wantedLevel;
    this.flash = {
      text: this.combo === MAX_COMBO ? '🔥 MAX COMBO x8!' : `COMBO x${this.combo}!`,
      life: 0.95,
      maxLife: 0.95,
    };
    this.shake = Math.max(this.shake, 10 + this.combo);
    this.spawnSparks(x, y);
  }

  private spawnSparks(x: number, y: number) {
    for (let i = 0; i < 12; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 190;
      spawnParticle(
        this.particles,
        'spark',
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        0.2 + Math.random() * 0.25,
        2 + Math.random() * 4,
        Math.random() > 0.45 ? '#facc15' : '#fb923c'
      );
    }
  }

  private syncHud() {
    this.hudSink({
      score: this.score,
      health: this.player.health,
      wantedLevel: this.wantedLevel,
      wrecks: this.wrecks,
      speedMph: Math.round(this.player.speed * 0.18),
      turbo: this.player.turbo,
      combo: this.combo,
      elapsedSeconds: this.elapsedSeconds,
      grade: this.grade(),
    });
  }

  private grade() {
    if (this.score > 45000 || this.wrecks > 45) return 'S';
    if (this.score > 24000 || this.wrecks > 26) return 'A';
    if (this.score > 10000 || this.wrecks > 12) return 'B';
    return 'C';
  }

  private bounds(entity: { x: number; y: number; width: number; height: number }) {
    return { x: entity.x, y: entity.y, width: entity.width, height: entity.height };
  }

  // ═══════════════════════════════════════════════════════════════════
  //  PERSPECTIVE PROJECTION
  // ═══════════════════════════════════════════════════════════════════

  private project(worldX: number, worldY: number, w: number, h: number): Projected | null {
    const ahead = this.cameraY - worldY;
    const z = ahead + P_CAM_BEHIND;
    if (z < P_NEAR_CLIP) return null;
    const scale = P_DEPTH / z;
    const horizonPx = h * P_HORIZON;
    return {
      x: w / 2 + (worldX - this.cameraX) * scale,
      y: horizonPx + P_CAM_HEIGHT * scale,
      scale,
      z,
    };
  }

  // ═══════════════════════════════════════════════════════════════════
  //  RENDERING PIPELINE
  // ═══════════════════════════════════════════════════════════════════

  private render() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;

    this.ctx.clearRect(0, 0, w, h);
    this.ctx.save();
    this.ctx.translate(sx, sy);

    this.drawSky(w, h);
    this.drawRoad(w, h);
    this.drawEntities(w, h);
    this.drawParticles3D(w, h);
    if (this.turboActive) this.drawSpeedLines(w, h);
    this.drawFlash(w, h);
    this.drawVignette(w, h);

    this.ctx.restore();
  }

  // ── Gradient sky with stars ──
  private drawSky(w: number, h: number) {
    const hz = h * P_HORIZON;

    const grad = this.ctx.createLinearGradient(0, 0, 0, hz);
    grad.addColorStop(0, '#050520');
    grad.addColorStop(0.55, '#0f0a28');
    grad.addColorStop(1, '#1a0a3a');
    this.ctx.fillStyle = grad;
    this.ctx.fillRect(0, 0, w, hz + 2);

    // Stars (deterministic positions)
    this.ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 35; i++) {
      const starX = (i * 73 + 42) % w;
      const starY = (i * 47 + 126) % (hz * 0.85);
      const sz = i % 3 === 0 ? 2 : 1;
      this.ctx.fillRect(starX, starY, sz, sz);
    }

    // Horizon glow
    const glow = this.ctx.createLinearGradient(0, hz - 25, 0, hz + 8);
    glow.addColorStop(0, 'rgba(139,92,246,0)');
    glow.addColorStop(0.5, 'rgba(139,92,246,0.15)');
    glow.addColorStop(1, 'rgba(139,92,246,0)');
    this.ctx.fillStyle = glow;
    this.ctx.fillRect(0, hz - 25, w, 33);
  }

  // ── Perspective road ──
  private drawRoad(w: number, h: number) {
    const hz = h * P_HORIZON;
    const cx = w / 2;
    const segLen = P_DRAW_DIST / P_SEGMENTS;

    for (let i = P_SEGMENTS - 1; i >= -10; i--) {
      const wzFar = (i + 1) * segLen;
      const wzNear = i * segLen;

      const zFar = Math.max(wzFar + P_CAM_BEHIND, P_NEAR_CLIP);
      const zNear = Math.max(wzNear + P_CAM_BEHIND, P_NEAR_CLIP);
      if (zFar <= zNear) continue;

      const sFar = P_DEPTH / zFar;
      const sNear = P_DEPTH / zNear;
      const yFar = hz + P_CAM_HEIGHT * sFar;
      const yNear = hz + P_CAM_HEIGHT * sNear;

      if (yFar > h + 20 && yNear > h + 20) continue;
      if (yNear < hz - 2) continue;

      const rwFar = (ROAD_WIDTH / 2) * sFar;
      const rwNear = (ROAD_WIDTH / 2) * sNear;
      const cxFar = cx - this.cameraX * sFar;
      const cxNear = cx - this.cameraX * sNear;

      // Stripe based on world Y
      const worldY = this.cameraY - wzNear;
      const stripe = ((Math.floor(worldY / P_STRIPE_LEN) % 2) + 2) % 2;

      // ── Grass ──
      this.ctx.fillStyle = stripe ? '#0a3d0c' : '#0d4d10';
      this.ctx.beginPath();
      this.ctx.moveTo(-10, yFar);
      this.ctx.lineTo(w + 10, yFar);
      this.ctx.lineTo(w + 10, yNear);
      this.ctx.lineTo(-10, yNear);
      this.ctx.fill();

      // ── Road surface ──
      this.ctx.fillStyle = stripe ? '#1c1c2e' : '#22223a';
      this.ctx.beginPath();
      this.ctx.moveTo(cxFar - rwFar, yFar);
      this.ctx.lineTo(cxFar + rwFar, yFar);
      this.ctx.lineTo(cxNear + rwNear, yNear);
      this.ctx.lineTo(cxNear - rwNear, yNear);
      this.ctx.fill();

      // ── Curbs ──
      const cwF = P_CURB_W * sFar;
      const cwN = P_CURB_W * sNear;
      this.ctx.fillStyle = stripe ? '#cc2222' : '#e8e8e8';

      // Left curb
      this.ctx.beginPath();
      this.ctx.moveTo(cxFar - rwFar - cwF, yFar);
      this.ctx.lineTo(cxFar - rwFar, yFar);
      this.ctx.lineTo(cxNear - rwNear, yNear);
      this.ctx.lineTo(cxNear - rwNear - cwN, yNear);
      this.ctx.fill();

      // Right curb
      this.ctx.beginPath();
      this.ctx.moveTo(cxFar + rwFar, yFar);
      this.ctx.lineTo(cxFar + rwFar + cwF, yFar);
      this.ctx.lineTo(cxNear + rwNear + cwN, yNear);
      this.ctx.lineTo(cxNear + rwNear, yNear);
      this.ctx.fill();

      // ── Lane dividers (dashed via stripe toggle) ──
      if (stripe === 0) {
        this.ctx.fillStyle = 'rgba(255,255,255,0.65)';
        for (const lx of LANE_DIVIDERS) {
          const mwF = P_MARKER_W * sFar;
          const mwN = P_MARKER_W * sNear;
          const mxF = cxFar + lx * sFar;
          const mxN = cxNear + lx * sNear;

          this.ctx.beginPath();
          this.ctx.moveTo(mxF - mwF, yFar);
          this.ctx.lineTo(mxF + mwF, yFar);
          this.ctx.lineTo(mxN + mwN, yNear);
          this.ctx.lineTo(mxN - mwN, yNear);
          this.ctx.fill();
        }
      }

      // ── Distance fog ──
      if (i > 0) {
        const fogA = clamp(wzNear / P_DRAW_DIST, 0, 0.75);
        if (fogA > 0.01) {
          this.ctx.fillStyle = `rgba(26,10,58,${fogA.toFixed(3)})`;
          this.ctx.beginPath();
          this.ctx.moveTo(-10, yFar);
          this.ctx.lineTo(w + 10, yFar);
          this.ctx.lineTo(w + 10, yNear);
          this.ctx.lineTo(-10, yNear);
          this.ctx.fill();
        }
      }

      // ── Roadside poles ──
      if (i > 0 && i % 12 === 0) {
        const poleH = 18 * sNear;
        const poleW = Math.max(1, 2 * sNear);
        const lp = cxNear - rwNear - cwN - 12 * sNear;
        const rp = cxNear + rwNear + cwN + 12 * sNear;

        this.ctx.fillStyle = '#94a3b8';
        this.ctx.fillRect(lp - poleW / 2, yNear - poleH, poleW, poleH);
        this.ctx.fillRect(rp - poleW / 2, yNear - poleH, poleW, poleH);

        // Reflector
        this.ctx.fillStyle = '#fbbf24';
        const refH = Math.max(1, 2 * sNear);
        this.ctx.fillRect(lp - poleW, yNear - poleH, poleW * 2, refH);
        this.ctx.fillRect(rp - poleW, yNear - poleH, poleW * 2, refH);
      }
    }
  }

  // ── Z-sorted entity rendering ──
  private drawEntities(w: number, h: number) {
    const list: { kind: string; z: number; ref: unknown }[] = [];

    for (const car of this.traffic) {
      const z = (this.cameraY - car.y) + P_CAM_BEHIND;
      if (z > P_NEAR_CLIP) list.push({ kind: 't', z, ref: car });
    }
    for (const cop of this.cops) {
      const z = (this.cameraY - cop.y) + P_CAM_BEHIND;
      if (z > P_NEAR_CLIP) list.push({ kind: 'c', z, ref: cop });
    }
    for (const b of this.bullets) {
      const z = (this.cameraY - b.y) + P_CAM_BEHIND;
      if (z > P_NEAR_CLIP) list.push({ kind: 'b', z, ref: b });
    }

    // Player always at camera-behind depth
    const playerZ = (this.cameraY - this.player.y) + P_CAM_BEHIND;
    list.push({ kind: 'p', z: playerZ, ref: this.player });

    // Sort far to near (painter's algorithm)
    list.sort((a, b) => b.z - a.z);

    for (const ent of list) {
      switch (ent.kind) {
        case 't':
          this.drawTraffic3D(ent.ref as TrafficCar, w, h);
          break;
        case 'c':
          this.drawCop3D(ent.ref as PoliceCar, w, h);
          break;
        case 'b':
          this.drawBullet3D(ent.ref as Bullet, w, h);
          break;
        case 'p':
          this.drawPlayer3D(w, h);
          break;
      }
    }
  }

  // ── Traffic car (oncoming — front faces camera at bottom) ──
  private drawTraffic3D(car: TrafficCar, w: number, h: number) {
    const proj = this.project(car.x, car.y, w, h);
    if (!proj || proj.x < -80 || proj.x > w + 80 || proj.y < -40 || proj.y > h + 40) return;

    const { x, y, scale } = proj;
    const vw = car.width * scale;
    const vh = car.height * scale;

    const progress = clamp(car.launchTime / car.launchDuration, 0, 1);
    const arc = car.launched ? Math.sin(progress * Math.PI) : 0;
    const liftY = arc * 55 * scale;
    const flyScale = car.launched ? 1 + arc * 0.25 : 1;

    this.ctx.save();
    this.ctx.globalAlpha = 0.35 * (1 - arc * 0.7);
    this.ctx.fillStyle = '#020617';
    this.ctx.beginPath();
    this.ctx.ellipse(x, y + vh * 0.25, vw * 0.85, vh * 0.15, 0, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    this.ctx.save();
    this.ctx.translate(x, y - liftY);
    if (car.launched) {
      this.ctx.scale(flyScale, flyScale);
      this.ctx.rotate(car.rotation);
    }

    // Tires (Front closest to camera)
    this.ctx.fillStyle = '#0f172a';
    this.ctx.fillRect(-vw * 0.45, vh * 0.05, vw * 0.15, vh * 0.25);
    this.ctx.fillRect(vw * 0.3, vh * 0.05, vw * 0.15, vh * 0.25);

    // Tires (Rear)
    this.ctx.fillRect(-vw * 0.35, -vh * 0.35, vw * 0.12, vh * 0.2);
    this.ctx.fillRect(vw * 0.23, -vh * 0.35, vw * 0.12, vh * 0.2);

    // Chassis Base
    this.ctx.fillStyle = '#0f172a'; // dark
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.45, vh * 0.1);
    this.ctx.lineTo(vw * 0.45, vh * 0.1);
    this.ctx.lineTo(vw * 0.35, -vh * 0.4);
    this.ctx.lineTo(-vw * 0.35, -vh * 0.4);
    this.ctx.fill();

    // Main Body
    this.ctx.fillStyle = car.color;
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.45, vh * 0.05);
    this.ctx.lineTo(vw * 0.45, vh * 0.05);
    this.ctx.lineTo(vw * 0.35, -vh * 0.4);
    this.ctx.lineTo(-vw * 0.35, -vh * 0.4);
    this.ctx.fill();

    // Front Fascia/Grill (facing camera)
    this.ctx.fillStyle = car.color === '#94a3b8' ? '#64748b' : '#1e293b';
    this.ctx.beginPath();
    this.ctx.roundRect(-vw * 0.45, vh * 0.05, vw * 0.9, vh * 0.15, vw * 0.05);
    this.ctx.fill();

    // Grill
    this.ctx.fillStyle = '#0f172a';
    this.ctx.fillRect(-vw * 0.25, vh * 0.08, vw * 0.5, vh * 0.08);

    // Headlights (facing camera)
    this.ctx.fillStyle = '#fef3c7';
    this.ctx.fillRect(-vw * 0.4, vh * 0.08, vw * 0.15, vh * 0.06);
    this.ctx.fillRect(vw * 0.25, vh * 0.08, vw * 0.15, vh * 0.06);

    // Roof
    this.ctx.fillStyle = car.color;
    this.ctx.beginPath();
    this.ctx.roundRect(-vw * 0.25, -vh * 0.2, vw * 0.5, vh * 0.25, vw * 0.05);
    this.ctx.fill();

    // Front Windshield (sloped towards camera)
    this.ctx.fillStyle = '#1e3a8a';
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.35, 0);
    this.ctx.lineTo(vw * 0.35, 0);
    this.ctx.lineTo(vw * 0.25, -vh * 0.15);
    this.ctx.lineTo(-vw * 0.25, -vh * 0.15);
    this.ctx.fill();

    // Glare
    this.ctx.fillStyle = 'rgba(255,255,255,0.15)';
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.3, 0);
    this.ctx.lineTo(0, 0);
    this.ctx.lineTo(0, -vh * 0.15);
    this.ctx.lineTo(-vw * 0.2, -vh * 0.15);
    this.ctx.fill();

    // Rear window (sloped away, seen above roof)
    this.ctx.fillStyle = '#172554';
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.25, -vh * 0.2); 
    this.ctx.lineTo(vw * 0.25, -vh * 0.2); 
    this.ctx.lineTo(vw * 0.2, -vh * 0.28); 
    this.ctx.lineTo(-vw * 0.2, -vh * 0.28);
    this.ctx.fill();

    this.ctx.restore();
  }

  // ── Player car (rear view — back faces camera at bottom) ──
  private drawPlayer3D(w: number, h: number) {
    const proj = this.project(this.player.x, this.player.y, w, h);
    if (!proj) return;

    const { x, y, scale } = proj;
    const ds = scale * 1.12;
    const vw = this.player.width * ds;
    const vh = this.player.height * ds;

    const bank = clamp(this.player.vx / 350, -0.18, 0.18);

    if (this.player.invulnerableTimer > 0 && Math.floor(this.player.invulnerableTimer * 12) % 2 === 0) {
      return;
    }

    // Shadow
    this.ctx.save();
    this.ctx.globalAlpha = 0.4;
    this.ctx.fillStyle = '#020617';
    this.ctx.beginPath();
    this.ctx.ellipse(x, y + vh * 0.25, vw * 0.85, vh * 0.15, 0, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    // Headlight glow on road ahead
    this.ctx.save();
    this.ctx.globalAlpha = 0.1;
    const hlGrad = this.ctx.createRadialGradient(x, y - vh * 0.7, 0, x, y - vh * 0.7, vh * 1.2);
    hlGrad.addColorStop(0, '#fef08a');
    hlGrad.addColorStop(1, 'transparent');
    this.ctx.fillStyle = hlGrad;
    this.ctx.fillRect(x - vh * 1.2, y - vh * 1.9, vh * 2.4, vh * 1.2);
    this.ctx.restore();

    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.rotate(bank);

    // 1. Tires (Rear) - drawn lower (higher Y)
    this.ctx.fillStyle = '#0f172a';
    this.ctx.fillRect(-vw * 0.45, vh * 0.1, vw * 0.15, vh * 0.25);
    this.ctx.fillRect(vw * 0.3, vh * 0.1, vw * 0.15, vh * 0.25);

    // 2. Tires (Front) - drawn higher (lower Y) and slightly narrower
    this.ctx.fillRect(-vw * 0.35, -vh * 0.35, vw * 0.12, vh * 0.2);
    this.ctx.fillRect(vw * 0.23, -vh * 0.35, vw * 0.12, vh * 0.2);

    // 3. Main Chassis Base (dark orange)
    this.ctx.fillStyle = '#c2410c';
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.45, vh * 0.15); 
    this.ctx.lineTo(vw * 0.45, vh * 0.15); 
    this.ctx.lineTo(vw * 0.35, -vh * 0.4); 
    this.ctx.lineTo(-vw * 0.35, -vh * 0.4); 
    this.ctx.fill();

    // 4. Main Body Color (orange)
    this.ctx.fillStyle = '#f97316';
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.45, vh * 0.05); 
    this.ctx.lineTo(vw * 0.45, vh * 0.05); 
    this.ctx.lineTo(vw * 0.35, -vh * 0.4); 
    this.ctx.lineTo(-vw * 0.35, -vh * 0.4); 
    this.ctx.fill();

    // 5. Rear Fascia/Bumper (vertical flat back facing camera)
    this.ctx.fillStyle = '#ea580c';
    this.ctx.beginPath();
    this.ctx.roundRect(-vw * 0.45, vh * 0.05, vw * 0.9, vh * 0.2, vw * 0.05);
    this.ctx.fill();

    // 6. License plate area
    this.ctx.fillStyle = '#1e293b';
    this.ctx.fillRect(-vw * 0.15, vh * 0.12, vw * 0.3, vh * 0.08);
    this.ctx.fillStyle = '#f8fafc';
    this.ctx.fillRect(-vw * 0.13, vh * 0.14, vw * 0.26, vh * 0.04);

    // 7. Taillights (on the rear fascia)
    this.ctx.fillStyle = '#ef4444';
    this.ctx.fillRect(-vw * 0.4, vh * 0.08, vw * 0.2, vh * 0.1);
    this.ctx.fillRect(vw * 0.2, vh * 0.08, vw * 0.2, vh * 0.1);

    // 8. Roof (darker orange, flat top)
    this.ctx.fillStyle = '#ea580c';
    this.ctx.beginPath();
    this.ctx.roundRect(-vw * 0.25, -vh * 0.2, vw * 0.5, vh * 0.25, vw * 0.05);
    this.ctx.fill();

    // 9. Rear Window (sloped from roof to trunk)
    this.ctx.fillStyle = '#1e3a8a';
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.35, 0); 
    this.ctx.lineTo(vw * 0.35, 0); 
    this.ctx.lineTo(vw * 0.25, -vh * 0.15); 
    this.ctx.lineTo(-vw * 0.25, -vh * 0.15); 
    this.ctx.fill();

    // Window glare
    this.ctx.fillStyle = 'rgba(255,255,255,0.15)';
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.3, 0);
    this.ctx.lineTo(0, 0);
    this.ctx.lineTo(0, -vh * 0.15);
    this.ctx.lineTo(-vw * 0.2, -vh * 0.15);
    this.ctx.fill();

    // 10. Front Windshield (sloped away, seen above roof)
    this.ctx.fillStyle = '#172554';
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.25, -vh * 0.2); 
    this.ctx.lineTo(vw * 0.25, -vh * 0.2); 
    this.ctx.lineTo(vw * 0.2, -vh * 0.28); 
    this.ctx.lineTo(-vw * 0.2, -vh * 0.28);
    this.ctx.fill();

    // 11. Spoiler (mounts on trunk)
    this.ctx.fillStyle = '#c2410c';
    this.ctx.fillRect(-vw * 0.4, -vh * 0.02, vw * 0.8, vh * 0.06); 
    this.ctx.fillRect(-vw * 0.3, vh * 0.04, vw * 0.06, vh * 0.04); 
    this.ctx.fillRect(vw * 0.24, vh * 0.04, vw * 0.06, vh * 0.04); 

    // 12. Exhaust Pipes (under bumper)
    this.ctx.fillStyle = '#334155';
    this.ctx.fillRect(-vw * 0.25, vh * 0.25, vw * 0.12, vh * 0.08);
    this.ctx.fillRect(vw * 0.13, vh * 0.25, vw * 0.12, vh * 0.08);

    // Taillight glow
    this.ctx.save();
    this.ctx.globalAlpha = 0.35;
    const tg = this.ctx.createRadialGradient(0, vh * 0.15, 0, 0, vh * 0.15, vw * 0.8);
    tg.addColorStop(0, '#ef4444');
    tg.addColorStop(1, 'transparent');
    this.ctx.fillStyle = tg;
    this.ctx.fillRect(-vw * 0.8, vh * 0.15 - vw * 0.8, vw * 1.6, vw * 1.6);
    this.ctx.restore();

    // Exhaust pipe glow
    this.ctx.save();
    this.ctx.globalAlpha = this.turboActive ? 0.6 : 0.18;
    const exGrad = this.ctx.createRadialGradient(0, vh * 0.3, 0, 0, vh * 0.3, vw * 0.4);
    exGrad.addColorStop(0, this.turboActive ? '#fb923c' : '#94a3b8');
    exGrad.addColorStop(1, 'transparent');
    this.ctx.fillStyle = exGrad;
    this.ctx.fillRect(-vw * 0.4, vh * 0.3 - vw * 0.4, vw * 0.8, vw * 0.8);
    this.ctx.restore();

    this.ctx.restore();
  }

  // ── Police car (approaching — front faces camera at bottom) ──
  private drawCop3D(cop: PoliceCar, w: number, h: number) {
    const proj = this.project(cop.x, cop.y, w, h);
    if (!proj || proj.x < -80 || proj.x > w + 80 || proj.y < -40 || proj.y > h + 40) return;

    const { x, y, scale } = proj;
    const vw = cop.width * scale;
    const vh = cop.height * scale;

    this.ctx.save();
    this.ctx.globalAlpha = 0.35;
    this.ctx.fillStyle = '#020617';
    this.ctx.beginPath();
    this.ctx.ellipse(x, y + vh * 0.25, vw * 0.85, vh * 0.15, 0, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    this.ctx.save();
    this.ctx.translate(x, y);

    // Tires (Front closest to camera)
    this.ctx.fillStyle = '#0f172a';
    this.ctx.fillRect(-vw * 0.45, vh * 0.05, vw * 0.15, vh * 0.25);
    this.ctx.fillRect(vw * 0.3, vh * 0.05, vw * 0.15, vh * 0.25);

    // Tires (Rear)
    this.ctx.fillRect(-vw * 0.35, -vh * 0.35, vw * 0.12, vh * 0.2);
    this.ctx.fillRect(vw * 0.23, -vh * 0.35, vw * 0.12, vh * 0.2);

    // Main Body
    this.ctx.fillStyle = '#1e3a8a';
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.45, vh * 0.05);
    this.ctx.lineTo(vw * 0.45, vh * 0.05);
    this.ctx.lineTo(vw * 0.35, -vh * 0.4);
    this.ctx.lineTo(-vw * 0.35, -vh * 0.4);
    this.ctx.fill();

    // Front Fascia/Grill (facing camera)
    this.ctx.fillStyle = '#e2e8f0'; // white bumper for police
    this.ctx.beginPath();
    this.ctx.roundRect(-vw * 0.45, vh * 0.05, vw * 0.9, vh * 0.15, vw * 0.05);
    this.ctx.fill();

    // Grill
    this.ctx.fillStyle = '#0f172a';
    this.ctx.fillRect(-vw * 0.25, vh * 0.08, vw * 0.5, vh * 0.08);

    // Headlights (facing camera)
    this.ctx.fillStyle = '#fef3c7';
    this.ctx.fillRect(-vw * 0.4, vh * 0.08, vw * 0.15, vh * 0.06);
    this.ctx.fillRect(vw * 0.25, vh * 0.08, vw * 0.15, vh * 0.06);

    // Roof (white)
    this.ctx.fillStyle = '#e2e8f0';
    this.ctx.beginPath();
    this.ctx.roundRect(-vw * 0.25, -vh * 0.2, vw * 0.5, vh * 0.25, vw * 0.05);
    this.ctx.fill();

    // Front Windshield (sloped towards camera)
    this.ctx.fillStyle = '#1e3a8a';
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.35, 0);
    this.ctx.lineTo(vw * 0.35, 0);
    this.ctx.lineTo(vw * 0.25, -vh * 0.15);
    this.ctx.lineTo(-vw * 0.25, -vh * 0.15);
    this.ctx.fill();

    // Rear window
    this.ctx.fillStyle = '#172554';
    this.ctx.beginPath();
    this.ctx.moveTo(-vw * 0.25, -vh * 0.2); 
    this.ctx.lineTo(vw * 0.25, -vh * 0.2); 
    this.ctx.lineTo(vw * 0.2, -vh * 0.28); 
    this.ctx.lineTo(-vw * 0.2, -vh * 0.28);
    this.ctx.fill();

    // Siren lights on roof
    const flashRed = Math.sin(cop.sirenPhase) > 0;
    const sirenH = Math.max(2, vh * 0.08);
    this.ctx.fillStyle = flashRed ? '#ef4444' : '#3b82f6';
    this.ctx.fillRect(-vw * 0.2, -vh * 0.15, vw * 0.2, sirenH);
    this.ctx.fillStyle = flashRed ? '#3b82f6' : '#ef4444';
    this.ctx.fillRect(0, -vh * 0.15, vw * 0.2, sirenH);

    // Siren glow
    this.ctx.save();
    this.ctx.globalAlpha = 0.25;
    const sg = this.ctx.createRadialGradient(0, -vh * 0.1, 0, 0, -vh * 0.1, vw * 1.5);
    sg.addColorStop(0, flashRed ? '#ef4444' : '#3b82f6');
    sg.addColorStop(1, 'transparent');
    this.ctx.fillStyle = sg;
    this.ctx.fillRect(-vw * 1.5, -vh * 0.1 - vw * 1.5, vw * 3, vw * 3);
    this.ctx.restore();

    this.ctx.restore();
  }

  // ── Bullet ──
  private drawBullet3D(bullet: Bullet, w: number, h: number) {
    const proj = this.project(bullet.x, bullet.y, w, h);
    if (!proj) return;

    const { x, y, scale } = proj;
    const r = Math.max(1.5, 3.5 * scale);

    // Glow
    this.ctx.save();
    this.ctx.globalAlpha = 0.4;
    const bg = this.ctx.createRadialGradient(x, y, 0, x, y, r * 4);
    bg.addColorStop(0, '#fef08a');
    bg.addColorStop(1, 'transparent');
    this.ctx.fillStyle = bg;
    this.ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
    this.ctx.restore();

    this.ctx.fillStyle = '#fef08a';
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    this.ctx.fill();
  }

  // ── Particles with perspective ──
  private drawParticles3D(w: number, h: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      const proj = this.project(p.x, p.y, w, h);
      if (!proj) continue;

      const alpha = clamp(p.life / p.maxLife, 0, 1);
      const size = p.size * proj.scale * (1 + (1 - alpha) * 0.5);
      const drawX = proj.x;
      let drawY = proj.y;

      // Smoke rises visually
      if (p.kind === 'smoke') {
        const age = p.maxLife - p.life;
        drawY -= age * 20 * proj.scale;
      }

      if (size < 0.4 || drawX < -50 || drawX > w + 50 || drawY < -50 || drawY > h + 50) continue;

      this.ctx.save();
      this.ctx.globalAlpha = alpha;

      if (p.kind === 'smoke') {
        // Soft radial gradient for smoke
        const sg = this.ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, size);
        sg.addColorStop(0, p.color);
        sg.addColorStop(1, 'transparent');
        this.ctx.fillStyle = sg;
        this.ctx.fillRect(drawX - size, drawY - size, size * 2, size * 2);
      } else if (p.kind === 'spark') {
        // Stretched line for sparks
        const len = Math.max(size * 1.5, 2);
        const sa = Math.atan2(p.vy, p.vx);
        this.ctx.strokeStyle = p.color;
        this.ctx.lineWidth = Math.max(0.8, size * 0.4);
        this.ctx.beginPath();
        this.ctx.moveTo(drawX - Math.cos(sa) * len, drawY - Math.sin(sa) * len);
        this.ctx.lineTo(drawX + Math.cos(sa) * len, drawY + Math.sin(sa) * len);
        this.ctx.stroke();
      } else {
        // Circle for flame / explosion
        this.ctx.fillStyle = p.color;
        this.ctx.beginPath();
        this.ctx.arc(drawX, drawY, size, 0, Math.PI * 2);
        this.ctx.fill();

        // Glow bloom for explosion / flame
        if (p.kind === 'explosion' || p.kind === 'flame') {
          this.ctx.globalAlpha = alpha * 0.25;
          const eg = this.ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, size * 2.5);
          eg.addColorStop(0, p.color);
          eg.addColorStop(1, 'transparent');
          this.ctx.fillStyle = eg;
          this.ctx.fillRect(drawX - size * 2.5, drawY - size * 2.5, size * 5, size * 5);
        }
      }

      this.ctx.restore();
    }
  }

  // ── Speed lines ──
  private drawSpeedLines(w: number, h: number) {
    const hz = h * P_HORIZON;
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    this.ctx.lineWidth = 1.5;
    for (let i = 0; i < 18; i++) {
      const lx = Math.random() * w;
      const y1 = hz + Math.random() * (h - hz) * 0.4;
      const y2 = y1 + 25 + Math.random() * 65;
      this.ctx.beginPath();
      this.ctx.moveTo(lx, y1);
      this.ctx.lineTo(lx, Math.min(y2, h));
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  // ── Flash text ──
  private drawFlash(w: number, h: number) {
    if (!this.flash) return;
    const alpha = clamp(this.flash.life / this.flash.maxLife, 0, 1);
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.font = '900 40px ui-monospace, SFMono-Regular, Menlo, monospace';
    this.ctx.textAlign = 'center';
    this.ctx.lineWidth = 8;
    this.ctx.strokeStyle = '#111827';
    this.ctx.fillStyle = this.combo === MAX_COMBO ? '#f97316' : '#facc15';
    this.ctx.strokeText(this.flash.text, w / 2, h * 0.38);
    this.ctx.fillText(this.flash.text, w / 2, h * 0.38);
    this.ctx.restore();
  }

  // ── Speed vignette ──
  private drawVignette(w: number, h: number) {
    const intensity = clamp((this.player.speed - 200) / 400, 0, 0.35);
    if (intensity < 0.01) return;
    const vg = this.ctx.createRadialGradient(
      w / 2, h / 2, Math.min(w, h) * 0.3,
      w / 2, h / 2, Math.max(w, h) * 0.72
    );
    vg.addColorStop(0, 'transparent');
    vg.addColorStop(1, `rgba(0,0,0,${intensity.toFixed(3)})`);
    this.ctx.fillStyle = vg;
    this.ctx.fillRect(0, 0, w, h);
  }


}
