// Pocket Cup Soccer — players: movement, stamina, tackling, and the AI that
// runs the away team and the home team's off-ball players.

import { FORMATION, PHYSICS, PLAYER_RADIUS, PITCH, TEAMS } from './config.js';
import { clampToPitch, slotPosition } from './pitch.js';

/** Build a team's five players at their formation slots. */
export function makeTeam(team) {
  return FORMATION.map((slot, i) => ({
    id: `${team.id}-${i}`,
    team: team.id,
    role: slot.role,
    number: i + 1,
    home: slotPosition(slot, team.attackDir),
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: team.attackDir,
    stamina: 100,
    sprinting: false,
    kickCooldown: 0,
    hasBall: false,
  })).map((p) => {
    p.x = p.home.x;
    p.y = p.home.y;
    return p;
  });
}

/** Reset a team to its formation slots (kickoff positions). */
export function resetTeamPositions(players, team) {
  for (let i = 0; i < players.length; i++) {
    const home = slotPosition(FORMATION[i], team.attackDir);
    players[i].x = home.x;
    players[i].y = home.y;
    players[i].vx = 0;
    players[i].vy = 0;
    players[i].stamina = Math.min(100, players[i].stamina + 25);
    players[i].hasBall = false;
  }
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The player of a team nearest to a point. */
export function nearestPlayer(players, x, y) {
  let best = players[0];
  let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Move a player toward a target at up to `speed`, with simple acceleration. */
function steerToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const wantX = (dx / d) * speed;
  const wantY = (dy / d) * speed;
  p.vx += (wantX - p.vx) * Math.min(1, dt * 8);
  p.vy += (wantY - p.vy) * Math.min(1, dt * 8);
  if (d > 12) p.facing = dx >= 0 ? 1 : -1;
}

/** Spend or recover stamina; returns whether sprinting is allowed right now. */
function spendStamina(p, wantSprint, dt) {
  if (wantSprint && p.stamina > PHYSICS.staminaMinToSprint) {
    p.stamina = Math.max(0, p.stamina - PHYSICS.sprintDrain * dt);
    p.sprinting = true;
    return true;
  }
  p.sprinting = false;
  p.stamina = Math.min(100, p.stamina + PHYSICS.staminaRegen * dt);
  return false;
}

/**
 * Drive the human-controlled player: WASD/arrows move, Shift sprints (stamina
 * permitting). Returns the movement vector used, for the dribble logic.
 */
export function drivePlayer(p, move, wantSprint, dt) {
  const sprinting = spendStamina(p, wantSprint, dt);
  const speed = PHYSICS.playerMaxSpeed * (sprinting ? PHYSICS.sprintMultiplier : 1);
  const accel = PHYSICS.playerAccel;
  p.vx += move.x * accel * dt;
  p.vy += move.y * accel * dt;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > speed) {
    p.vx = (p.vx / sp) * speed;
    p.vy = (p.vy / sp) * speed;
  }
  if (move.x !== 0) p.facing = move.x > 0 ? 1 : -1;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const c = clampToPitch(p, PLAYER_RADIUS);
  p.x = c.x;
  p.y = c.y;
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  return move;
}

/**
 * The AI brain, run for every non-controlled player each frame.
 * Defenders hold shape, midfielders press the ball carrier, forwards hunt the
 * goal; the goalkeeper guards the line and dives at close shots. A tired
 * player presses less hard, so stamina shapes the match.
 */
export function aiDrive(p, ctx, dt) {
  const { ball, team, opponents, controlled } = ctx;
  const tired = p.stamina < 30;
  const speedCap = PHYSICS.playerMaxSpeed * (tired ? 0.78 : 0.92);
  const goalX = team.attackDir === 1 ? PITCH.right : PITCH.left;
  const ownGoalX = team.attackDir === 1 ? PITCH.left : PITCH.right;
  const cy = (PITCH.top + PITCH.bottom) / 2;

  let tx = p.home.x;
  let ty = p.home.y;

  if (p.role === 'GK') {
    // Guard the mouth, stepping out only when the ball is close and central.
    const ballNear = Math.abs(ball.x - ownGoalX) < 260;
    tx = ownGoalX + (team.attackDir === 1 ? 26 : -26);
    ty = cy + (ball.y - cy) * (ballNear ? 0.55 : 0.3);
    if (ballNear && Math.abs(ball.y - cy) < 120) {
      tx = ball.x + (team.attackDir === 1 ? -14 : 14);
      ty = ball.y;
    }
  } else if (ball.owner === p) {
    // I have the ball: carry it upfield, veering away from the nearest marker.
    const marker = nearestPlayer(opponents, p.x, p.y);
    const md = dist(p.x, p.y, marker.x, marker.y);
    tx = p.x + team.attackDir * 220;
    ty = p.y + (md < 90 ? (p.y < cy ? 90 : -90) : 0);
    // Shoot if I am in range and the lane looks open.
    if (Math.abs(goalX - p.x) < 330 && Math.abs(p.y - cy) < 170 && p.kickCooldown <= 0) {
      ctx.wantShoot = p;
    }
  } else if (ball.owner && ball.owner.team === p.team) {
    // A teammate has it: spread out to offer a passing lane.
    tx = p.home.x + team.attackDir * 60;
    ty = p.home.y + (p.role === 'FW' ? team.attackDir * 0 : 0);
    if (p.role === 'FW') {
      tx = goalX - team.attackDir * 190;
      ty = cy + (p.id.endsWith('4') ? -90 : 90) * 0.5;
    }
  } else {
    // The other team has it, or it is loose: press, but hold shape when tired.
    const ballCarrier = ball.owner;
    const presser = nearestPlayer(
      ctx.teamPlayers.filter((q) => q.role !== 'GK'),
      ball.x,
      ball.y,
    );
    if (presser === p && !tired) {
      tx = ball.x;
      ty = ball.y;
    } else if (ballCarrier) {
      // Cut the lane between the carrier and our goal.
      tx = p.home.x * 0.6 + ball.x * 0.4;
      ty = p.home.y * 0.6 + ball.y * 0.4;
    } else {
      // Loose ball: the nearest two chase it.
      const rank = ctx.teamPlayers
        .filter((q) => q.role !== 'GK')
        .map((q) => ({ q, d: dist(q.x, q.y, ball.x, ball.y) }))
        .sort((a, b) => a.d - b.d);
      if (rank[0] && rank[0].q === p) {
        tx = ball.x;
        ty = ball.y;
      } else if (rank[1] && rank[1].q === p) {
        tx = ball.x - team.attackDir * 60;
        ty = ball.y;
      }
    }
  }

  // The controlled player's teammates never outrun the human's lead.
  if (controlled && p.team === controlled.team && p !== controlled) {
    // Teammates keep their shape a little deeper so the human leads the attack.
    tx = tx * 0.92 + p.home.x * 0.08;
  }

  steerToward(p, tx, ty, speedCap, dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const c = clampToPitch(p, PLAYER_RADIUS);
  p.x = c.x;
  p.y = c.y;
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  spendStamina(p, Math.hypot(p.vx, p.vy) > PHYSICS.playerMaxSpeed * 0.95, dt);
}

/** A tackle: if an opponent is close to the ball carrier, knock the ball loose. */
export function tryTackle(defender, ball, dt) {
  if (!ball.owner || ball.owner.team === defender.team) return false;
  if (defender.kickCooldown > 0) return false;
  const d = dist(defender.x, defender.y, ball.x, ball.y);
  if (d < PHYSICS.tackleRadius) {
    defender.kickCooldown = 0.7;
    ball.owner = null;
    ball.vx = (ball.x - defender.x) * 6 + (Math.random() - 0.5) * 120;
    ball.vy = (ball.y - defender.y) * 6 + (Math.random() - 0.5) * 120;
    ball.z = 0;
    return true;
  }
  return false;
}
