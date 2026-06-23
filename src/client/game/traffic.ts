import { TRAFFIC_COLORS } from './constants';

export type TrafficCar = {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  color: string;
  lane: number;
  launched: boolean;
  launchTime: number;
  launchDuration: number;
  spin: number;
  rotation: number;
  wrecked: boolean;
};

export const createTrafficCar = (id: number, x: number, y: number, lane: number): TrafficCar => {
  const sizeJitter = Math.random() * 12;
  return {
    id,
    x,
    y,
    width: 38 + sizeJitter * 0.35,
    height: 68 + sizeJitter,
    speed: 110 + Math.random() * 150,
    color: TRAFFIC_COLORS[id % TRAFFIC_COLORS.length] ?? '#ef4444',
    lane,
    launched: false,
    launchTime: 0,
    launchDuration: 0.75 + Math.random() * 0.35,
    spin: (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 7),
    rotation: 0,
    wrecked: false,
  };
};

export const updateTrafficCar = (car: TrafficCar, dt: number) => {
  if (car.launched) {
    car.launchTime += dt;
    car.rotation += car.spin * dt;
    return;
  }

  car.y += car.speed * dt;
};

export const launchTrafficCar = (car: TrafficCar) => {
  car.launched = true;
  car.launchTime = 0;
  car.wrecked = true;
};
