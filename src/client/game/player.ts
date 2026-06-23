import {
  BASE_MAX_SPEED,
  MAX_HEALTH,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  ROAD_WIDTH,
  TURBO_MULTIPLIER,
} from './constants';
import { clamp } from './physics';

export type Player = {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  health: number;
  turbo: number;
  drift: number;
  invulnerableTimer: number;
};

export type InputState = {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  handbrake: boolean;
  turbo: boolean;
};

export const createPlayer = (): Player => ({
  x: 0,
  y: 0,
  width: PLAYER_WIDTH,
  height: PLAYER_HEIGHT,
  vx: 0,
  vy: -190,
  angle: -Math.PI / 2,
  speed: 190,
  health: MAX_HEALTH,
  turbo: 1,
  drift: 0,
  invulnerableTimer: 0,
});

export const updatePlayer = (player: Player, input: InputState, dt: number) => {
  const turboActive = input.turbo && player.turbo > 0.05;
  const maxSpeed = BASE_MAX_SPEED * (turboActive ? TURBO_MULTIPLIER : 1);
  const acceleration = turboActive ? 760 : 470;
  const braking = 620;
  const drag = input.handbrake ? 0.9 : 0.985;
  const steerPower = input.handbrake ? 4.7 : 3.1;

  if (input.up) {
    player.speed += acceleration * dt;
  }
  if (input.down) {
    player.speed -= braking * dt;
  }

  player.speed = clamp(player.speed * Math.pow(drag, dt * 60), 80, maxSpeed);

  const steer = Number(input.right) - Number(input.left);
  const steerScale = clamp(player.speed / BASE_MAX_SPEED, 0.35, 1.25);
  player.angle += steer * steerPower * steerScale * dt;

  const forwardX = Math.cos(player.angle);
  const forwardY = Math.sin(player.angle);
  const slide = input.handbrake ? 0.84 : 0.18;
  player.drift = input.handbrake ? clamp(player.drift + dt * 3, 0, 1) : clamp(player.drift - dt * 4, 0, 1);
  player.vx = player.vx * slide + forwardX * player.speed * (1 - slide);
  player.vy = player.vy * slide + forwardY * player.speed * (1 - slide);

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  const roadLimit = ROAD_WIDTH / 2 - player.width / 2;
  if (Math.abs(player.x) > roadLimit) {
    player.x = clamp(player.x, -roadLimit, roadLimit);
    player.vx *= -0.25;
    player.speed *= 0.8;
    if (player.invulnerableTimer <= 0) {
      player.health = clamp(player.health - 8, 0, MAX_HEALTH);
      player.invulnerableTimer = 0.35;
    }
  }

  player.invulnerableTimer = Math.max(0, player.invulnerableTimer - dt);
  player.turbo = clamp(player.turbo + (turboActive ? -0.34 : 0.18) * dt, 0, 1);

  return turboActive;
};
