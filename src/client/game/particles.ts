export type ParticleKind = 'spark' | 'smoke' | 'flame' | 'explosion';

export type Particle = {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
};

export const createParticlePool = (size: number) =>
  Array.from({ length: size }, (): Particle => ({
    active: false,
    kind: 'spark',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    size: 1,
    color: '#ffffff',
  }));

export const spawnParticle = (
  pool: Particle[],
  kind: ParticleKind,
  x: number,
  y: number,
  vx: number,
  vy: number,
  life: number,
  size: number,
  color: string
) => {
  const particle = pool.find((candidate) => !candidate.active);
  if (!particle) {
    return;
  }

  particle.active = true;
  particle.kind = kind;
  particle.x = x;
  particle.y = y;
  particle.vx = vx;
  particle.vy = vy;
  particle.life = life;
  particle.maxLife = life;
  particle.size = size;
  particle.color = color;
};

export const spawnExplosion = (pool: Particle[], x: number, y: number) => {
  for (let i = 0; i < 32; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 80 + Math.random() * 360;
    spawnParticle(
      pool,
      i % 4 === 0 ? 'smoke' : 'explosion',
      x,
      y,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      0.35 + Math.random() * 0.7,
      3 + Math.random() * 9,
      i % 4 === 0 ? '#64748b' : i % 2 === 0 ? '#f97316' : '#fde047'
    );
  }
};

export const updateParticles = (pool: Particle[], dt: number) => {
  for (const particle of pool) {
    if (!particle.active) {
      continue;
    }

    particle.life -= dt;
    if (particle.life <= 0) {
      particle.active = false;
      continue;
    }

    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.pow(0.95, dt * 60);
    particle.vy *= Math.pow(0.95, dt * 60);
    if (particle.kind === 'smoke') {
      particle.size += dt * 15;
    }
  }
};
