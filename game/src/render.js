// Crash Yard — the renderer: sky, ground and canyon, every material with
// its own texture, stress glowing red on strained beams, dust, and the
// drag preview. The canvas is the yard; the toolbar and panels are HTML.

import { FIELD, GAP } from './config.js';
import { FLAG_X } from './challenges.js';

const WOOD = '#a4713a';
const WOOD_DARK = '#7d5226';
const WOOD_LIGHT = '#c08d4e';
const STEEL = '#8b98a5';
const STEEL_DARK = '#5d6a76';

function lerpColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => Number.parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => Number.parseInt(b.slice(i, i + 2), 16));
  const mixed = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  // Speckles in the dirt and clouds in the sky, fixed for the session.
  const speckles = [];
  for (let i = 0; i < 130; i += 1) {
    speckles.push({
      x: (i * 97.3) % FIELD.width,
      y: FIELD.groundY + 12 + ((i * 53.7) % 64),
      r: 1 + (i % 3),
    });
  }
  const clouds = [
    { x: 140, y: 70, s: 1.1, v: 6 },
    { x: 480, y: 110, s: 0.8, v: 4 },
    { x: 820, y: 60, s: 1.3, v: 7 },
    { x: 1120, y: 130, s: 0.9, v: 5 },
  ];

  function drawSky(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, '#7ec3ee');
    sky.addColorStop(0.62, '#bfe3f7');
    sky.addColorStop(1, '#e8f3d8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(1120, 84, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,217,77,0.25)';
    ctx.beginPath();
    ctx.arc(1120, 84, 52, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const cloud of clouds) {
      const x = ((cloud.x + time * cloud.v) % (FIELD.width + 220)) - 110;
      ctx.beginPath();
      ctx.ellipse(x, cloud.y, 62 * cloud.s, 20 * cloud.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 34 * cloud.s, cloud.y + 6, 44 * cloud.s, 16 * cloud.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 36 * cloud.s, cloud.y + 7, 40 * cloud.s, 15 * cloud.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = '#9dc98f';
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.quadraticCurveTo(220, FIELD.groundY - 90, 460, FIELD.groundY);
    ctx.quadraticCurveTo(700, FIELD.groundY - 60, 940, FIELD.groundY);
    ctx.quadraticCurveTo(1120, FIELD.groundY - 80, FIELD.width, FIELD.groundY);
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround() {
    // Dirt, in two slabs with the canyon between them; the pit floor below.
    ctx.fillStyle = '#8a5f36';
    ctx.fillRect(0, FIELD.groundY, GAP.x0, FIELD.height - FIELD.groundY);
    ctx.fillRect(GAP.x1, FIELD.groundY, FIELD.width - GAP.x1, FIELD.height - FIELD.groundY);
    ctx.fillStyle = '#6d4a28';
    ctx.fillRect(GAP.x0, FIELD.groundY + 26, GAP.x1 - GAP.x0, FIELD.height - FIELD.groundY - 26);
    ctx.fillStyle = '#5d3f22';
    ctx.fillRect(GAP.x0, FIELD.height - 14, GAP.x1 - GAP.x0, 14);
    // Speckles.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (const s of speckles) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Grass on top, skipping the canyon.
    ctx.fillStyle = '#5da24a';
    ctx.fillRect(0, FIELD.groundY - 8, GAP.x0, 12);
    ctx.fillRect(GAP.x1, FIELD.groundY - 8, FIELD.width - GAP.x1, 12);
    ctx.fillStyle = '#6fb457';
    ctx.fillRect(0, FIELD.groundY - 8, GAP.x0, 5);
    ctx.fillRect(GAP.x1, FIELD.groundY - 8, FIELD.width - GAP.x1, 5);
    // Canyon warning stripes at both edges.
    ctx.fillStyle = '#f2c230';
    ctx.fillRect(GAP.x0 - 14, FIELD.groundY - 8, 10, 12);
    ctx.fillRect(GAP.x1 + 4, FIELD.groundY - 8, 10, 12);
  }

  function drawFlag(time) {
    ctx.strokeStyle = '#4a4a4a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(FLAG_X, FIELD.groundY);
    ctx.lineTo(FLAG_X, FIELD.groundY - 92);
    ctx.stroke();
    const wave = Math.sin(time * 5) * 5;
    ctx.fillStyle = '#e8483f';
    ctx.beginPath();
    ctx.moveTo(FLAG_X, FIELD.groundY - 92);
    ctx.lineTo(FLAG_X + 44, FIELD.groundY - 80 + wave);
    ctx.lineTo(FLAG_X, FIELD.groundY - 66);
    ctx.closePath();
    ctx.fill();
  }

  function strainOf(constraint) {
    const len = Math.hypot(constraint.b.x - constraint.a.x, constraint.b.y - constraint.a.y);
    return Math.abs(len - constraint.rest) / constraint.rest;
  }

  function drawBeam(body) {
    const c = body.constraints[0];
    const a = c.a;
    const b = c.b;
    const strain = strainOf(c);
    const hot = Math.min(1, strain / 0.12);
    const base = body.material === 'steel' ? STEEL : WOOD;
    const dark = body.material === 'steel' ? STEEL_DARK : WOOD_DARK;
    const color = hot > 0.05 ? lerpColor(base, '#e8382a', hot) : base;
    ctx.strokeStyle = color;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    // Grain along the beam.
    ctx.strokeStyle = dark;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 3;
    const ny = (dx / len) * 3;
    ctx.beginPath();
    ctx.moveTo(a.x + nx, a.y + ny);
    ctx.lineTo(b.x + nx, b.y + ny);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Bolts at the ends.
    ctx.fillStyle = dark;
    for (const p of [a, b]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSpring(body) {
    const c = body.constraints[0];
    const a = c.a;
    const b = c.b;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const coils = 7;
    ctx.strokeStyle = '#c7d0d8';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i < coils; i += 1) {
      const t = i / coils;
      const off = (i % 2 === 0 ? -1 : 1) * 9;
      ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
    }
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = STEEL_DARK;
    for (const p of [a, b]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBox(body) {
    const [p0, p1, p2, p3] = body.particles;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.fillStyle = WOOD;
    ctx.fill();
    ctx.strokeStyle = WOOD_DARK;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Cross planks.
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.stroke();
  }

  function drawBall(body, time) {
    const p = body.particles[0];
    const r = body.radius;
    const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.15, p.x, p.y, r);
    const colors = {
      rubber: ['#ff5d4d', '#c22f22'],
      gold: ['#ffe066', '#d9a400'],
      steel: ['#aeb9c4', '#4a545e'],
    };
    const [c1, c2] = colors[body.material] ?? ['#ff5d4d', '#c22f22'];
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawWheel(body) {
    const p = body.particles[0];
    const r = body.radius;
    ctx.fillStyle = '#2b2f33';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#565e66';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    // Spokes, turning with the roll.
    ctx.strokeStyle = '#d7dde2';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const a = body.angle + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x - Math.cos(a) * r * 0.55, p.y - Math.sin(a) * r * 0.55);
      ctx.lineTo(p.x + Math.cos(a) * r * 0.55, p.y + Math.sin(a) * r * 0.55);
      ctx.stroke();
    }
    ctx.fillStyle = '#22262a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBomb(body, time) {
    const p = body.particles[0];
    const r = body.radius;
    const grad = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.2, p.x, p.y, r);
    grad.addColorStop(0, '#5a5f66');
    grad.addColorStop(1, '#17191c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    // Fuse, sparking faster as it burns down.
    const fuse = Math.max(0, body.fuse ?? 0);
    ctx.strokeStyle = '#c98f4e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r + 2);
    ctx.quadraticCurveTo(p.x + 8, p.y - r - 10, p.x + 14, p.y - r - 8);
    ctx.stroke();
    const spark = 2 + (fuse < 1 ? 3 : 0) + Math.sin(time * 30) * 1.5;
    ctx.fillStyle = fuse < 1 ? '#ff5a2a' : '#ffd94d';
    ctx.beginPath();
    ctx.arc(p.x + 14, p.y - r - 8, Math.max(2, spark), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(fuse)), p.x, p.y + 5);
  }

  function drawEgg(body) {
    const p = body.particles[0];
    const r = body.radius;
    ctx.fillStyle = body.cracked ? '#e8dcc0' : '#fff8e6';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.82, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbb98d';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (body.cracked) {
      ctx.strokeStyle = '#8a7a52';
      ctx.beginPath();
      ctx.moveTo(p.x - 8, p.y - 10);
      ctx.lineTo(p.x - 2, p.y - 2);
      ctx.lineTo(p.x - 8, p.y + 6);
      ctx.moveTo(p.x + 4, p.y - 12);
      ctx.lineTo(p.x + 8, p.y - 2);
      ctx.lineTo(p.x + 2, p.y + 8);
      ctx.stroke();
    } else {
      // Sleepy face.
      ctx.fillStyle = '#5a4a30';
      ctx.beginPath();
      ctx.arc(p.x - 5, p.y - 2, 1.8, 0, Math.PI * 2);
      ctx.arc(p.x + 5, p.y - 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStar(body, time) {
    const p = body.particles[0];
    const r = body.radius;
    const pulse = 1 + Math.sin(time * 4) * 0.08;
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#c98f00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r * pulse : r * 0.45 * pulse;
      const x = p.x + Math.cos(a) * rr;
      const y = p.y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function drawCart(body) {
    const [f0, f1] = body.frame;
    const w0 = body.wheels[0];
    const w1 = body.wheels[1];
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(f0.x, f0.y);
    ctx.lineTo(f1.x, f1.y);
    ctx.stroke();
    ctx.strokeStyle = WOOD_DARK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(f0.x, f0.y);
    ctx.lineTo(f1.x, f1.y);
    ctx.stroke();
    for (const w of [w0, w1]) {
      const fake = { kind: 'wheel', radius: 14, angle: body.angle, particles: [w] };
      drawWheel(fake);
    }
    // A little flag on the cart.
    ctx.strokeStyle = '#4a4a4a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(f1.x, f1.y - 4);
    ctx.lineTo(f1.x, f1.y - 22);
    ctx.stroke();
    ctx.fillStyle = '#e8483f';
    ctx.beginPath();
    ctx.moveTo(f1.x, f1.y - 22);
    ctx.lineTo(f1.x + 14, f1.y - 18);
    ctx.lineTo(f1.x, f1.y - 13);
    ctx.closePath();
    ctx.fill();
  }

  function drawBody(body, time) {
    if (body.kind === 'beam' || body.kind === 'plank') drawBeam(body);
    else if (body.kind === 'spring') drawSpring(body);
    else if (body.kind === 'box') drawBox(body);
    else if (body.kind === 'ball' || body.kind === 'wreck') drawBall(body, time);
    else if (body.kind === 'wheel') drawWheel(body);
    else if (body.kind === 'bomb') drawBomb(body, time);
    else if (body.kind === 'egg') drawEgg(body);
    else if (body.kind === 'star') drawStar(body, time);
    else if (body.kind === 'cart') drawCart(body);
    // A frozen body wears a blue pin with a snowflake mark.
    if (body.frozen) {
      const p = body.particles[0];
      ctx.fillStyle = '#3fa7ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 16, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i += 1) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(p.x - Math.cos(a) * 4, p.y - 16 - Math.sin(a) * 4);
        ctx.lineTo(p.x + Math.cos(a) * 4, p.y - 16 + Math.sin(a) * 4);
        ctx.stroke();
      }
    }
  }

  function drawDust(world) {
    for (const d of world.dust) {
      ctx.globalAlpha = Math.max(0, d.life / d.maxLife) * 0.85;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPreview(world, pointer) {
    if (world.preview) {
      const { x1, y1, x2, y2 } = world.preview;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      const len = Math.round(Math.hypot(x2 - x1, y2 - y1));
      ctx.fillStyle = '#222';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${len} px`, (x1 + x2) / 2, (y1 + y2) / 2 - 12);
    }
    // The grab line from the hand to the held part.
    const grabbed = world.engine.grabbedBody;
    if (grabbed) {
      const p = grabbed.particles[0];
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(pointer.x, pointer.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  return {
    draw(world, screen, pointer, time) {
      ctx.save();
      if (world.shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
      }
      drawSky(time);
      drawGround();
      if (world.challenge === 'bridge') drawFlag(time);
      for (const body of world.bodies) drawBody(body, time);
      drawDust(world);
      if (screen === 'play') drawPreview(world, pointer);
      ctx.restore();
    },
  };
}
