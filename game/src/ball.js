// Pocket Cup Soccer — the ball: rolling, bouncing, shots that rise, and the
// goal-line verdict. Height (z) is visual: a shot climbs, its shadow stays put.

import { BALL_RADIUS, PHYSICS, PITCH } from './config.js';
import { goalMouth, pitchCentre } from './pitch.js';

export function makeBall() {
  const c = pitchCentre();
  return {
    x: c.x,
    y: c.y,
    z: 0, // height above the ground, for the rising-shot look
    vz: 0, // vertical speed
    vx: 0,
    vy: 0,
    owner: null, // the player dribbling it, or null when loose
    lastTouch: null, // team id of the last player to touch it
    spin: 0,
  };
}

/** Place the ball on the centre spot, still. */
export function resetBall(ball) {
  const c = pitchCentre();
  ball.x = c.x;
  ball.y = c.y;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
  ball.lastTouch = null;
}

/** Kick the ball in a direction with a speed, and lift it a little if powered. */
export function kick(ball, angle, speed, lift = 0) {
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 0);
}

/** A shot at goal: full power, rising off the ground. */
export function shootAtGoal(ball, shooter, goalDir) {
  const cy = (PITCH.top + PITCH.bottom) / 2;
  const goalX = goalDir === 1 ? PITCH.right : PITCH.left;
  // Aim inside the posts with a little error that shrinks when the shooter is close.
  const aimY = cy + (Math.random() * 2 - 1) * 52;
  const angle = Math.atan2(aimY - ball.y, goalX - ball.x);
  const power = 0.75 + Math.random() * 0.25;
  kick(ball, angle, PHYSICS.shotSpeed * power, 260 + Math.random() * 90);
  ball.lastTouch = shooter.team;
  shooter.kickCooldown = 0.6;
  return power;
}

/** A pass to a teammate: firm, along the ground, leading the receiver. */
export function passTo(ball, passer, receiver) {
  const lead = 0.25;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const angle = Math.atan2(ty - ball.y, tx - ball.x);
  kick(ball, angle, PHYSICS.passSpeed, 40);
  ball.lastTouch = passer.team;
  passer.kickCooldown = 0.4;
}

/** Step the ball's physics one frame. Returns 'goal-home' | 'goal-away' | null. */
export function stepBall(ball, dt) {
  if (ball.owner) {
    // Dribble: the ball rides just ahead of its owner's feet. The owner is
    // held back at the line so the ball can never be carried past it — a shot
    // always has somewhere to go.
    const o = ball.owner;
    const ahead = BALL_RADIUS + 8;
    if (o.facing > 0) {
      o.x = Math.min(o.x, PITCH.right - BALL_RADIUS - ahead);
    } else {
      o.x = Math.max(o.x, PITCH.left + BALL_RADIUS + ahead);
    }
    ball.x = o.x + o.facing * ahead;
    ball.y = o.y + 4;
    ball.z = 0;
    ball.vx = o.vx;
    ball.vy = o.vy;
    ball.spin += Math.hypot(o.vx, o.vy) * dt * 0.02;
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= 900 * dt; // gravity pulls a rising shot back down
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const decay = Math.exp(-PHYSICS.ballFriction * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  if (Math.hypot(ball.vx, ball.vy) < 8) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.01;

  // Goal-line verdict: the ball must cross the line between the posts.
  const cy = (PITCH.top + PITCH.bottom) / 2;
  const inMouth = ball.y > cy - PITCH.goalHalf && ball.y < cy + PITCH.goalHalf;
  if (ball.x - BALL_RADIUS <= PITCH.left && inMouth) return 'goal-away';
  if (ball.x + BALL_RADIUS >= PITCH.right && inMouth) return 'goal-home';

  // Bounce off the touchlines, the end lines outside the mouth, and the posts.
  if (ball.y - BALL_RADIUS < PITCH.top) {
    ball.y = PITCH.top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.62;
  }
  if (ball.y + BALL_RADIUS > PITCH.bottom) {
    ball.y = PITCH.bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.62;
  }
  if (ball.x - BALL_RADIUS < PITCH.left) {
    if (!inMouth) {
      ball.x = PITCH.left + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.62;
    } else {
      // Inside the mouth but short of the line: it hit a post.
      ball.x = PITCH.left + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.5;
    }
  }
  if (ball.x + BALL_RADIUS > PITCH.right) {
    if (!inMouth) {
      ball.x = PITCH.right - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.62;
    } else {
      ball.x = PITCH.right - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.5;
    }
  }
  // Posts: a hard bounce off either upright.
  for (const gy of [cy - PITCH.goalHalf, cy + PITCH.goalHalf]) {
    for (const gx of [PITCH.left, PITCH.right]) {
      const d = Math.hypot(ball.x - gx, ball.y - gy);
      if (d < BALL_RADIUS + 5 && d > 0.01) {
        const nx = (ball.x - gx) / d;
        const ny = (ball.y - gy) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.7;
          ball.vy *= 0.7;
        }
      }
    }
  }
  return null;
}

/** Pick up a loose ball when a player runs into it. */
export function tryPickup(ball, player) {
  if (ball.owner) return false;
  if (ball.z > 26) return false; // a rising shot cannot be trapped
  const d = Math.hypot(player.x - ball.x, player.y - ball.y);
  if (d < PLAYER_RADIUS_PLUS_BALL) {
    ball.owner = player;
    player.hasBall = true;
    ball.lastTouch = player.team;
    return true;
  }
  return false;
}

const PLAYER_RADIUS_PLUS_BALL = 15 + 9 + 4;
