import { angleTo, clamp, distance } from './physics';
import type { Player } from './player';

export type Bullet = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
};

export type PoliceCar = {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  angle: number;
  shootCooldown: number;
  sirenPhase: number;
};

export const createPoliceCar = (id: number, x: number, y: number, wantedLevel: number): PoliceCar => ({
  id,
  x,
  y,
  width: 42,
  height: 76,
  speed: 205 + wantedLevel * 34,
  angle: -Math.PI / 2,
  shootCooldown: 1.2 + Math.random(),
  sirenPhase: Math.random() * Math.PI * 2,
});

export const updatePoliceCar = (
  cop: PoliceCar,
  player: Player,
  dt: number,
  nextBulletId: () => number
) => {
  const targetAngle = angleTo(cop, player);
  let delta = targetAngle - cop.angle;
  while (delta > Math.PI) {
    delta -= Math.PI * 2;
  }
  while (delta < -Math.PI) {
    delta += Math.PI * 2;
  }

  cop.angle += clamp(delta, -2.8 * dt, 2.8 * dt);
  cop.x += Math.cos(cop.angle) * cop.speed * dt;
  cop.y += Math.sin(cop.angle) * cop.speed * dt;
  cop.sirenPhase += dt * 11;
  cop.shootCooldown -= dt;

  if (cop.shootCooldown <= 0 && distance(cop, player) < 330) {
    cop.shootCooldown = 1.2 - Math.min(0.65, player.speed / 1000);
    const shotAngle = angleTo(cop, player);
    return {
      id: nextBulletId(),
      x: cop.x + Math.cos(shotAngle) * 28,
      y: cop.y + Math.sin(shotAngle) * 28,
      vx: Math.cos(shotAngle) * 560,
      vy: Math.sin(shotAngle) * 560,
      life: 1.3,
    };
  }

  return undefined;
};

export const updateBullet = (bullet: Bullet, dt: number) => {
  bullet.x += bullet.vx * dt;
  bullet.y += bullet.vy * dt;
  bullet.life -= dt;
};
