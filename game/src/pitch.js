// Pocket Cup Soccer — the pitch: its geometry helpers and its painted lines.
// Nothing here knows about players or the ball; it only knows the field.

import { PITCH, COLORS } from './config.js';

/** The pitch rectangle, as {x, y, w, h}. */
export function pitchRect() {
  return {
    x: PITCH.left,
    y: PITCH.top,
    w: PITCH.right - PITCH.left,
    h: PITCH.bottom - PITCH.top,
  };
}

/** Centre spot of the pitch. */
export function pitchCentre() {
  return { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2 };
}

/** World position of a formation slot (fractions 0..1), mirrored for the away team. */
export function slotPosition(slot, attackDir) {
  const fx = attackDir === 1 ? slot.x : 1 - slot.x;
  return {
    x: PITCH.left + fx * (PITCH.right - PITCH.left),
    y: PITCH.top + slot.y * (PITCH.bottom - PITCH.top),
  };
}

/** The mouth of a goal: {x, y1, y2, depth, dir} where dir is the outward normal. */
export function goalMouth(teamAttackDir) {
  // A team attacks the goal on the side its attackDir points to.
  if (teamAttackDir === 1) {
    return {
      x: PITCH.right,
      y1: pitchCentre().y - PITCH.goalHalf,
      y2: pitchCentre().y + PITCH.goalHalf,
      depth: PITCH.goalDepth,
      dir: 1,
    };
  }
  return {
    x: PITCH.left,
    y1: pitchCentre().y - PITCH.goalHalf,
    y2: pitchCentre().y + PITCH.goalHalf,
    depth: PITCH.goalDepth,
    dir: -1,
  };
}

/** Clamp a point inside the pitch, leaving room for the goals at the ends. */
export function clampToPitch(p, radius) {
  return {
    x: Math.max(PITCH.left + radius, Math.min(PITCH.right - radius, p.x)),
    y: Math.max(PITCH.top + radius, Math.min(PITCH.bottom - radius, p.y)),
  };
}

/** Paint the grass stripes, the touchlines, boxes, spots and arcs. */
export function drawPitch(ctx) {
  const r = pitchRect();
  const c = pitchCentre();

  // Mown stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    ctx.fillRect(r.x + (i * r.w) / stripes, r.y, r.w / stripes, r.h);
  }

  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.fillStyle = COLORS.line;

  // Outer boundary.
  ctx.strokeRect(r.x, r.y, r.w, r.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(c.x, r.y);
  ctx.lineTo(c.x, r.y + r.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.x, c.y, PITCH.centreRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes, spots and arcs, both ends.
  for (const dir of [1, -1]) {
    const edge = dir === 1 ? r.x : r.x + r.w;
    const s = dir === 1 ? 1 : -1;
    ctx.strokeRect(
      Math.min(edge, edge + s * PITCH.boxDepth),
      c.y - PITCH.boxHalf,
      PITCH.boxDepth,
      PITCH.boxHalf * 2,
    );
    ctx.strokeRect(
      Math.min(edge, edge + s * 62),
      c.y - 96,
      62,
      192,
    );
    ctx.beginPath();
    ctx.arc(edge + s * 104, c.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // The D: an arc outside the box around the penalty spot, bulging toward
    // the middle of the pitch. Canvas angles grow clockwise (y points down),
    // so the short way through the middle is the default direction for both ends.
    const a0 = dir === 1 ? -Math.acos(46 / PITCH.arcRadius) : Math.PI - Math.acos(46 / PITCH.arcRadius);
    const a1 = dir === 1 ? Math.acos(46 / PITCH.arcRadius) : Math.PI + Math.acos(46 / PITCH.arcRadius);
    ctx.beginPath();
    ctx.arc(edge + s * 104, c.y, PITCH.arcRadius, a0, a1);
    ctx.stroke();
    // Corner arcs, one quarter-circle each, bulging into the pitch.
    const cornerTop = dir === 1 ? [0, Math.PI / 2] : [Math.PI / 2, Math.PI];
    const cornerBottom = dir === 1 ? [-Math.PI / 2, 0] : [Math.PI, (Math.PI * 3) / 2];
    ctx.beginPath();
    ctx.arc(edge, r.y, 14, cornerTop[0], cornerTop[1]);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(edge, r.y + r.h, 14, cornerBottom[0], cornerBottom[1]);
    ctx.stroke();
  }
}

/** Paint a goal frame and its net at the end a team attacks. */
export function drawGoal(ctx, teamAttackDir) {
  const g = goalMouth(teamAttackDir);
  const netX = g.x + g.dir * g.depth;
  ctx.save();
  // Net: a translucent box behind the line.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(Math.min(g.x, netX), g.y1, Math.abs(netX - g.x), g.y2 - g.y1);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const y = g.y1 + ((g.y2 - g.y1) * i) / 5;
    ctx.beginPath();
    ctx.moveTo(g.x, y);
    ctx.lineTo(netX, y);
    ctx.stroke();
  }
  for (let i = 1; i < 4; i++) {
    const x = g.x + ((netX - g.x) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(x, g.y1);
    ctx.lineTo(x, g.y2);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(g.x, g.y1);
  ctx.lineTo(netX, g.y1);
  ctx.lineTo(netX, g.y2);
  ctx.lineTo(g.x, g.y2);
  ctx.stroke();
  ctx.restore();
}
