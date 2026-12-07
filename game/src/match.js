// Pocket Cup Soccer — the match: its state machine, the clock, the score,
// and the moments between play (kickoff, goal celebration, full time).

import { MATCH_SECONDS, OVERTIME_SECONDS, WIN_GOALS, TEAMS } from './config.js';
import { makeBall, resetBall } from './ball.js';
import { makeTeam, resetTeamPositions } from './players.js';

export const PHASE = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

export function makeMatch() {
  return {
    phase: PHASE.TITLE,
    phaseTime: 0,
    clock: MATCH_SECONDS,
    overtime: false,
    score: { home: 0, away: 0 },
    scorer: null, // 'home' | 'away' | null — who scored the last goal
    scorerName: '',
    goalMessage: '',
    ball: makeBall(),
    home: makeTeam(TEAMS.home),
    away: makeTeam(TEAMS.away),
    controlled: null, // the home player the human drives
    winner: null,
    goldenGoal: false,
    shots: { home: 0, away: 0 },
    events: [], // goal log, newest first
  };
}

/** Start a fresh match from the title screen. */
export function startMatch(m) {
  m.score = { home: 0, away: 0 };
  m.clock = MATCH_SECONDS;
  m.overtime = false;
  m.goldenGoal = false;
  m.winner = null;
  m.scorer = null;
  m.events = [];
  m.shots = { home: 0, away: 0 };
  resetBall(m.ball);
  resetTeamPositions(m.home, TEAMS.home);
  resetTeamPositions(m.away, TEAMS.away);
  m.controlled = m.home[3]; // the midfielder takes kickoff
  m.ball.owner = m.controlled;
  m.controlled.hasBall = true;
  setPhase(m, PHASE.KICKOFF);
}

/** Move the match into a phase, resetting its timer. */
export function setPhase(m, phase) {
  m.phase = phase;
  m.phaseTime = 0;
}

/** The clock as "MM:SS" counting down. */
export function clockText(m) {
  const t = Math.max(0, Math.ceil(m.clock));
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(t % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

/** Kickoff after a goal: teams reset, the conceding team restarts with the ball. */
export function kickoffAfterGoal(m, concedingTeam) {
  resetBall(m.ball);
  resetTeamPositions(m.home, TEAMS.home);
  resetTeamPositions(m.away, TEAMS.away);
  const restartTeam = concedingTeam === 'home' ? m.home : m.away;
  const taker = restartTeam[3];
  m.ball.owner = taker;
  taker.hasBall = true;
  if (concedingTeam === 'home') m.controlled = m.home[3];
  setPhase(m, PHASE.KICKOFF);
}

/** A goal has been scored: update the score, the log, and the celebration. */
export function registerGoal(m, scoringTeam) {
  m.score[scoringTeam] += 1;
  m.scorer = scoringTeam;
  m.scorerName = TEAMS[scoringTeam].name;
  const lead = m.score.home - m.score.away;
  m.goalMessage =
    scoringTeam === 'home'
      ? lead > 0
        ? 'The Comets take the lead!'
        : 'The Comets level it!'
      : lead < 0
        ? 'The Arrows take the lead!'
        : 'The Arrows level it!';
  if (m.score.home === m.score.away) m.goalMessage = 'All square again!';
  m.events.unshift({
    team: scoringTeam,
    minute: Math.max(1, Math.ceil((MATCH_SECONDS - m.clock) / 30)),
    text: `${TEAMS[scoringTeam].short} score — ${m.score.home}–${m.score.away}`,
  });
  setPhase(m, PHASE.GOAL);
}

/** Decide whether the match is over, and who won it. */
export function checkMatchEnd(m) {
  if (m.phase !== PHASE.PLAY) return false;
  if (m.score.home >= WIN_GOALS || m.score.away >= WIN_GOALS) {
    m.winner = m.score.home > m.score.away ? 'home' : 'away';
    m.goldenGoal = false;
    setPhase(m, PHASE.FULLTIME);
    return true;
  }
  if (m.clock <= 0) {
    if (!m.overtime && m.score.home === m.score.away) {
      // Level at full time: golden-goal overtime.
      m.overtime = true;
      m.goldenGoal = true;
      m.clock = OVERTIME_SECONDS;
      return false;
    }
    m.winner = m.score.home === m.score.away ? 'draw' : m.score.home > m.score.away ? 'home' : 'away';
    setPhase(m, PHASE.FULLTIME);
    return true;
  }
  return false;
}

/** A golden-goal winner ends the match at once. */
export function checkGoldenGoal(m) {
  if (m.overtime && m.phase === PHASE.GOAL) {
    m.winner = m.scorer;
    return true;
  }
  return false;
}

/** The full-time headline for the result screen. */
export function resultHeadline(m) {
  if (m.winner === 'draw') return 'A hard-fought draw';
  if (m.winner === 'home') return `${TEAMS.home.name} win the Pocket Cup!`;
  return `${TEAMS.away.name} win the Pocket Cup!`;
}
