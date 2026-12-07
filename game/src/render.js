// Pocket Cup Soccer — render: everything the eye sees, drawn on one canvas.
// Stands and crowd, the pitch, the players in their kits, the ball with its
// shadow, the scoreboard, and the title, goal and full-time screens.

import { VIEW_W, VIEW_H, PITCH, PLAYER_RADIUS, BALL_RADIUS, TEAMS, COLORS } from './config.js';
import { drawPitch, drawGoal, pitchCentre } from './pitch.js';
import { clockText, PHASE } from './match.js';

// Deterministic crowd dots, so the stands look the same every run.
const CROWD = [];
{
  let seed = 1234567;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const cols = [COLORS.crowdA, COLORS.crowdB, COLORS.crowdC, COLORS.crowdD];
  for (let i = 0; i < 900; i++) {
    CROWD.push({
      x: rnd() * VIEW_W,
      y: rnd() < 0.5 ? 8 + rnd() * 66 : 646 + rnd() * 66,
      r: 2.5 + rnd() * 2.5,
      c: cols[Math.floor(rnd() * cols.length)],
      bob: rnd() * Math.PI * 2,
    });
  }
}

let confetti = [];
let cheerLevel = 0; // 0..1, how wildly the crowd is bouncing

export function crowdExcitement(level) {
  cheerLevel = level;
}

/** Throw confetti from the top of the screen for a goal. */
export function spawnConfetti() {
  const cols = ['#ffd23f', '#e33b3b', '#2f6fe0', '#ffffff', '#7fd4ff'];
  for (let i = 0; i < 160; i++) {
    confetti.push({
      x: Math.random() * VIEW_W,
      y: -10 - Math.random() * 120,
      vx: (Math.random() - 0.5) * 60,
      vy: 120 + Math.random() * 160,
      w: 5 + Math.random() * 6,
      h: 3 + Math.random() * 4,
      c: cols[i % cols.length],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 6,
    });
  }
}

function drawCrowd(ctx, t) {
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, 0, VIEW_W, 84);
  ctx.fillRect(0, 636, VIEW_W, 84);
  for (const dot of CROWD) {
    const bounce = cheerLevel > 0 ? Math.sin(t * 9 + dot.bob) * 3.5 * cheerLevel : 0;
    ctx.fillStyle = dot.c;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y + bounce, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between the stands and the pitch.
  ctx.fillStyle = '#f5f0e1';
  ctx.fillRect(0, 84, VIEW_W, 6);
  ctx.fillRect(0, 630, VIEW_W, 6);
}

function drawPlayer(ctx, p, isControlled, t) {
  const team = TEAMS[p.team];
  const bob = Math.hypot(p.vx, p.vy) > 40 ? Math.sin(t * 14 + p.number) * 1.5 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Control ring under the human's player.
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 16);
    ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 26);
    ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Kit: shirt circle, shorts, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 3 + bob, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 3 + bob, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 6 + bob, 7, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 4 + bob);
  // Stamina arc: a thin ring that drains as the player tires.
  if (p.stamina < 55) {
    ctx.strokeStyle = p.stamina < 25 ? '#ff5a5a' : '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 3, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z * 0.35; // the ball rises above its shadow when shot
  const scale = 1 + ball.z / 900;
  // Shadow stays on the ground.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_RADIUS - 1, BALL_RADIUS * (1 - ball.z / 1200), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = ball.x;
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, BALL_RADIUS * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bx, by, BALL_RADIUS * scale, 0, Math.PI * 2);
  ctx.stroke();
  // Classic pentagon patches, rotated by the ball's spin so speed reads.
  ctx.fillStyle = '#1f2937';
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(ball.spin);
  ctx.beginPath();
  ctx.arc(0, 0, 3.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 6.5 * scale, Math.sin(a) * 6.5 * scale, 2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Motion trail when the ball is flying.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 420) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - (ball.vx / speed) * 34, by - (ball.vy / speed) * 34);
    ctx.stroke();
  }
}

function drawScoreboard(ctx, m) {
  const w = 420;
  const h = 52;
  const x = (VIEW_W - w) / 2;
  const y = 12;
  ctx.fillStyle = 'rgba(12,16,22,0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('COMETS', x + 16, y + h / 2);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.textAlign = 'right';
  ctx.fillText('ARROWS', x + w - 16, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${m.score.home}  –  ${m.score.away}`, x + w / 2 - 34, y + h / 2 + 1);
  // Clock.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = m.overtime ? '#ffd23f' : '#ffffff';
  ctx.fillText(clockText(m), x + w / 2 + 62, y + h / 2 + 1);
  if (m.overtime) {
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('GOLDEN GOAL', x + w / 2, y + h - 12);
  }
}

function drawChargeBar(ctx, charge) {
  if (charge <= 0) return;
  const w = 120;
  const h = 10;
  const x = (VIEW_W - w) / 2;
  const y = VIEW_H - 40;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 6);
  ctx.fill();
  ctx.fillStyle = charge > 0.75 ? '#ff5a5a' : '#ffd23f';
  ctx.fillRect(x, y, w * Math.min(1, charge), h);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOT POWER', x + w / 2, y - 12);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,20,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawTitle(ctx, m) {
  panel(ctx, 290, 150, 700, 400);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('POCKET CUP', 640, 205);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('SOCCER', 640, 252);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Crimson Comets  vs  Azure Arrows  •  5-a-side  •  2-minute match, first to 3', 640, 296);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows — move    SPACE — shoot (hold to charge)', 640, 340);
  ctx.fillText('X — pass    SHIFT — sprint (uses stamina)    Q — switch player', 640, 368);
  ctx.fillText('M — mute    R — restart after full time', 640, 396);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', 640, 452);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Pass to shape the move. Sprinting drains stamina — a tired team cannot press.', 640, 500);
}

function drawKickoff(ctx, m) {
  const n = 3 - Math.floor(m.phaseTime / 0.7);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,14,20,0.6)';
  ctx.beginPath();
  ctx.arc(640, 320, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(n > 0 ? String(n) : 'GO!', 640, 322);
}

function drawGoalBanner(ctx, m) {
  panel(ctx, 340, 230, 600, 130);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('GOAL!', 640, 272);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(m.goalMessage, 640, 316);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.short} ${m.score.home} – ${m.score.away} ${TEAMS.away.short}`, 640, 344);
}

function drawFullTime(ctx, m) {
  panel(ctx, 280, 140, 720, 420);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('FULL TIME', 640, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(m.winner === 'draw' ? 'A hard-fought draw' : `${TEAMS[m.winner].name} win the Pocket Cup!`, 640, 244);
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.short}  ${m.score.home} – ${m.score.away}  ${TEAMS.away.short}`, 640, 306);
  if (m.events.length > 0) {
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    m.events.slice(0, 4).forEach((e, i) => {
      ctx.fillText(e.text, 640, 362 + i * 26);
    });
  }
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R or click to play again', 640, 500);
  if (m.goldenGoal) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Decided by a golden goal in overtime.', 640, 532);
  }
}

/** Draw one frame of the match. `t` is the wall-clock seconds for animation. */
export function render(ctx, m, t, charge) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawCrowd(ctx, t);
  drawPitch(ctx);
  drawGoal(ctx, 1);
  drawGoal(ctx, -1);
  // Players, away first so the home team draws on top.
  for (const p of m.away) drawPlayer(ctx, p, false, t);
  for (const p of m.home) drawPlayer(ctx, p, p === m.controlled && m.phase === PHASE.PLAY, t);
  drawBall(ctx, m.ball);
  // Confetti falls over everything.
  for (const c of confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.c;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  drawScoreboard(ctx, m);
  if (m.phase === PHASE.TITLE) drawTitle(ctx, m);
  if (m.phase === PHASE.KICKOFF) drawKickoff(ctx, m);
  if (m.phase === PHASE.GOAL) drawGoalBanner(ctx, m);
  if (m.phase === PHASE.FULLTIME) drawFullTime(ctx, m);
  if (m.phase === PHASE.PLAY) drawChargeBar(ctx, charge);
}

/** Step the confetti particles one frame. */
export function stepConfetti(dt) {
  for (const c of confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
  }
  confetti = confetti.filter((c) => c.y < VIEW_H + 20);
}
