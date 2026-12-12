// Sparks, dust, ink droplets and stone chips. Particles live in tile coordinates so they stay put in
// the maze while the camera moves.

export function createParticles() {
  return { list: [] };
}

/** Throw `count` particles from (x, y) in tile units. */
export function burst(particles, x, y, options = {}) {
  const {
    count = 12,
    color = '#ffffff',
    speed = 2.5,
    life = 0.7,
    size = 0.08,
    gravity = 0,
    drag = 2.2,
    glow = false,
    rise = 0,
  } = options;
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.65);
    particles.list.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - rise,
      life: life * (0.6 + Math.random() * 0.4),
      age: 0,
      size: size * (0.6 + Math.random() * 0.8),
      color,
      gravity,
      drag,
      glow,
    });
  }
}

/** A ring of particles flying outward evenly, for pools and the beacon. */
export function ring(particles, x, y, options = {}) {
  const { count = 24, color = '#ffffff', speed = 3, life = 0.8, size = 0.07, glow = true } = options;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    particles.list.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, age: 0, size, color, gravity: 0, drag: 1.6, glow });
  }
}

export function updateParticles(particles, dt) {
  for (const p of particles.list) {
    p.age += dt;
    p.vx *= Math.exp(-p.drag * dt);
    p.vy = p.vy * Math.exp(-p.drag * dt) + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  particles.list = particles.list.filter((p) => p.age < p.life);
}

/** Draw particles with `project(x, y)` mapping tile units to screen pixels and `tile` the tile size. */
export function drawParticles(ctx, particles, project, tile) {
  ctx.save();
  for (const p of particles.list) {
    const k = 1 - p.age / p.life;
    const { x, y } = project(p.x, p.y);
    ctx.globalAlpha = Math.max(0, k);
    ctx.globalCompositeOperation = p.glow ? 'lighter' : 'source-over';
    ctx.fillStyle = p.color;
    const r = Math.max(1, p.size * tile * (0.5 + k * 0.5));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
