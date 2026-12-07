// Pocket Cup Soccer — main: the game loop that wires input, players, the ball
// and the match together, plus the screenshot modes (?shot=start|play|goal|end)
// that stage a scene for the entry's screenshots.

import { VIEW_W, VIEW_H, PHYSICS, PITCH, TEAMS } from './config.js';
import { makeMatch, startMatch, setPhase, registerGoal, kickoffAfterGoal, checkMatchEnd, checkGoldenGoal, PHASE } from './match.js';
import { makeBall, resetBall, stepBall, shootAtGoal, passTo, tryPickup } from './ball.js';
import { drivePlayer, aiDrive, nearestPlayer, tryTackle, dist } from './players.js';
import { render, stepConfetti, spawnConfetti, crowdExcitement } from './render.js';
import { installInput, actionHeld, actionPressed, moveVector, endFrame } from './input.js';
import { unlockAudio, playKick, playWhistle, playGoalHorn, playCheer, setCrowdBed, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
installInput(canvas);

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot'); // start | play | goal | end, or null for normal play

const match = makeMatch();
// Read-only handle for automated checks (devtools, screenshots, tests).
window.__pocketCup = { match, PHASE };
let lastTime = performance.now();
let time = 0;
let shotCharge = 0; // seconds Space has been held
let shotCharging = false;

/** The best pass target: the teammate furthest upfield in roughly the facing direction. */
function bestPassTarget(passer) {
  const teammates = match.home.filter((p) => p !== passer);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 40) continue;
    // Prefer forward passes and open receivers.
    const forward = dx * TEAMS.home.attackDir;
    const nearestFoe = Math.min(...match.away.map((f) => dist(f.x, f.y, mate.x, mate.y)));
    const score = forward * 1.4 - d * 0.35 + Math.min(120, nearestFoe) * 0.8;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Switch control to the home player nearest the ball (not the goalkeeper). */
function switchPlayer() {
  const outfield = match.home.filter((p) => p.role !== 'GK');
  match.controlled = nearestPlayer(outfield, match.ball.x, match.ball.y);
}

/** Stage a scene for a screenshot: title, mid-match, goal, or full time. */
function applyShotMode(mode) {
  if (mode === 'start') {
    match.phase = PHASE.TITLE;
    return;
  }
  startMatch(match);
  if (mode === 'play') {
    // A lively mid-match frame: 1–0, 48 seconds gone, the Comets attacking.
    match.score = { home: 1, away: 0 };
    match.clock = 72;
    match.phase = PHASE.PLAY;
    const b = match.ball;
    b.x = 880;
    b.y = 330;
    b.owner = match.home[4];
    match.home[4].x = 852;
    match.home[4].y = 330;
    match.home[3].x = 700;
    match.home[3].y = 420;
    match.home[2].x = 560;
    match.home[2].y = 520;
    match.away[1].x = 900;
    match.away[1].y = 280;
    match.away[3].x = 820;
    match.away[3].y = 430;
    match.away[0].x = PITCH.left + 26;
    match.away[0].y = 340;
    match.controlled = match.home[4];
    crowdExcitement(0.4);
    return;
  }
  if (mode === 'goal') {
    match.score = { home: 2, away: 1 };
    match.clock = 41;
    match.scorer = 'home';
    match.scorerName = TEAMS.home.name;
    match.goalMessage = 'The Comets take the lead!';
    match.phase = PHASE.GOAL;
    match.phaseTime = 0.6;
    match.ball.x = PITCH.right - 10;
    match.ball.y = 360;
    match.ball.z = 0;
    crowdExcitement(1);
    spawnConfetti();
    return;
  }
  if (mode === 'end') {
    match.score = { home: 3, away: 1 };
    match.clock = 0;
    match.winner = 'home';
    match.events = [
      { team: 'home', minute: 3, text: 'COMETS score — 3–1' },
      { team: 'away', minute: 2, text: 'ARROWS score — 2–1' },
      { team: 'home', minute: 2, text: 'COMETS score — 2–0' },
      { team: 'home', minute: 1, text: 'COMETS score — 1–0' },
    ];
    match.phase = PHASE.FULLTIME;
    crowdExcitement(0.6);
    return;
  }
}

/** One frame of the match simulation. */
function update(dt) {
  match.phaseTime += dt;
  time += dt;
  stepConfetti(dt);

  if (match.phase === PHASE.TITLE) {
    if (actionPressed('confirm') || actionPressed('shoot') || pressedMouse()) {
      unlockAudio();
      startMatch(match);
      playWhistle(1);
      setCrowdBed(true);
    }
    endFrame();
    return;
  }

  if (match.phase === PHASE.KICKOFF) {
    if (match.phaseTime >= 2.1) {
      setPhase(match, PHASE.PLAY);
      playWhistle(1);
    }
    endFrame();
    return;
  }

  if (match.phase === PHASE.GOAL) {
    crowdExcitement(Math.max(0, 1 - match.phaseTime / 3));
    if (match.phaseTime >= 3.2) {
      if (checkGoldenGoal(match)) {
        setPhase(match, PHASE.FULLTIME);
        playWhistle(3);
        setCrowdBed(false);
      } else {
        kickoffAfterGoal(match, match.scorer === 'home' ? 'away' : 'home');
      }
    }
    endFrame();
    return;
  }

  if (match.phase === PHASE.FULLTIME) {
    crowdExcitement(0.25);
    if (actionPressed('confirm') || pressedMouse()) {
      unlockAudio();
      startMatch(match);
      playWhistle(1);
      setCrowdBed(true);
    }
    // R restarts too (handled below in the play branch's key handling).
    if (actionPressed('shoot')) {
      // Space on the result screen also restarts.
      unlockAudio();
      startMatch(match);
      playWhistle(1);
      setCrowdBed(true);
    }
    endFrame();
    return;
  }

  // --- PHASE.PLAY ---
  match.clock -= dt;
  const ball = match.ball;

  // The human's player.
  const me = match.controlled;
  if (me) {
    drivePlayer(me, moveVector(), actionHeld('sprint'), dt);
    // Charge a shot while Space is held; release to shoot.
    if (ball.owner === me) {
      if (actionHeld('shoot')) {
        shotCharging = true;
        shotCharge = Math.min(PHYSICS.shotChargeMax, shotCharge + dt);
      } else if (shotCharging) {
        const power = 0.45 + (shotCharge / PHYSICS.shotChargeMax) * 0.55;
        const goalDir = TEAMS.home.attackDir;
        const cy = (PITCH.top + PITCH.bottom) / 2;
        const goalX = goalDir === 1 ? PITCH.right : PITCH.left;
        const aimY = cy + (Math.random() * 2 - 1) * 56;
        const angle = Math.atan2(aimY - ball.y, goalX - ball.x);
        ball.owner = null;
        ball.vx = Math.cos(angle) * PHYSICS.shotSpeed * power;
        ball.vy = Math.sin(angle) * PHYSICS.shotSpeed * power;
        ball.vz = 200 + power * 220;
        ball.lastTouch = 'home';
        me.kickCooldown = 0.6;
        match.shots.home += 1;
        playKick(power);
        shotCharging = false;
        shotCharge = 0;
      }
      if (actionPressed('pass')) {
        const target = bestPassTarget(me);
        if (target) {
          passTo(ball, me, target);
          playKick(0.4);
        }
      }
    } else {
      shotCharging = false;
      shotCharge = 0;
    }
    if (actionPressed('switchPlayer')) switchPlayer();
  }

  // Home teammates and the whole away team run on AI. A home teammate with
  // the ball shoots when the AI calls for it, and passes when a marker closes
  // in — so a pass to a teammate keeps the move alive instead of stalling it.
  let homeShot = null;
  for (const p of match.home) {
    if (p === me) continue;
    const ctxAI = { ball, team: TEAMS.home, opponents: match.away, teamPlayers: match.home, controlled: me };
    aiDrive(p, ctxAI, dt);
    if (ctxAI.wantShoot) homeShot = ctxAI.wantShoot;
    if (ball.owner === p && p.kickCooldown <= 0) {
      const marker = nearestPlayer(match.away, p.x, p.y);
      if (dist(marker.x, marker.y, p.x, p.y) < 55) {
        const target = bestPassTarget(p);
        if (target) {
          passTo(ball, p, target);
          playKick(0.4);
        }
      }
    }
  }
  if (homeShot && ball.owner === homeShot) {
    shootAtGoal(ball, homeShot, TEAMS.home.attackDir);
    match.shots.home += 1;
    playKick(0.9);
  }
  let aiShot = null;
  for (const p of match.away) {
    const ctxAI = { ball, team: TEAMS.away, opponents: match.home, teamPlayers: match.away, controlled: null };
    aiDrive(p, ctxAI, dt);
    if (ctxAI.wantShoot) aiShot = ctxAI.wantShoot;
  }
  if (aiShot && ball.owner === aiShot) {
    shootAtGoal(ball, aiShot, TEAMS.away.attackDir);
    match.shots.away += 1;
    playKick(0.9);
  }

  // Tackles and pickups. No tackling in the first moments after kickoff,
  // so the team restarting always gets a touch before the press arrives.
  const tackleOpen = match.phaseTime > 1.5;
  for (const p of [...match.home, ...match.away]) {
    if (tackleOpen && tryTackle(p, ball, dt)) playKick(0.3);
    tryPickup(ball, p);
  }
  // Only one owner: clear the flag on everyone else.
  for (const p of [...match.home, ...match.away]) p.hasBall = ball.owner === p;

  // The ball, and the goal-line verdict.
  const goal = stepBall(ball, dt);
  if (goal === 'goal-home' || goal === 'goal-away') {
    const scoring = goal === 'goal-home' ? 'home' : 'away';
    registerGoal(match, scoring);
    playGoalHorn();
    playCheer(true);
    spawnConfetti();
    crowdExcitement(1);
    shotCharging = false;
    shotCharge = 0;
    endFrame();
    return;
  }

  // If the ball went dead (out of play is handled by bounces, so this is a
  // stuck ball), nudge it back to the centre for a drop-ball restart.
  if (!ball.owner && Math.hypot(ball.vx, ball.vy) < 1 && match.phaseTime > 5) {
    // Rare: both teams standing off. The nearest player picks it up anyway.
  }

  if (checkMatchEnd(match)) {
    playWhistle(3);
    setCrowdBed(false);
    if (match.winner === 'home') {
      playCheer(true);
      spawnConfetti();
    }
  }

  if (actionPressed('confirm') && match.phase === PHASE.PLAY) {
    // Enter does nothing mid-match.
  }
  endFrame();
}

let mousePressed = false;
canvas.addEventListener('mousedown', () => {
  mousePressed = true;
});
function pressedMouse() {
  const v = mousePressed;
  mousePressed = false;
  return v;
}

// M toggles mute, R restarts from full time.
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyR' && match.phase === PHASE.FULLTIME) {
    unlockAudio();
    startMatch(match);
    playWhistle(1);
    setCrowdBed(true);
  }
});

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  render(ctx, match, time, shotCharge / PHYSICS.shotChargeMax);
  requestAnimationFrame(frame);
}

applyShotMode(shotMode);
requestAnimationFrame(frame);
