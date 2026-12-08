// The screenshot scenes behind ?shot=start|play|goal|end&seed=N. Each one plays the real
// match forward from a fresh world, steered by a simple autopilot that drives the human's
// player the way a person would (chase, dribble, pass under pressure, shoot in range), so
// every frame is a moment a real game produced and the same seed gives the same frame.

import { MATCH, PITCH } from './config.js';
import { IDLE_INTENT, PHASE } from './world.js';

const STEP_SECONDS = 1 / 60;

/** An intent that steers the controlled player toward a point, with optional actions. */
function steer(world, tx, ty, extra = {}) {
  const me = world.players[world.controlled];
  if (!me) return IDLE_INTENT;
  const dx = tx - me.x;
  const dy = ty - me.y;
  const len = Math.hypot(dx, dy);
  if (len < 4) return { ...IDLE_INTENT, ...extra };
  return { ...IDLE_INTENT, moveX: dx / len, moveY: dy / len, sprint: len > 190, ...extra };
}

/** One step of autopilot: what a reasonable player would do with the controlled shirt. */
function autopilot(world, shootRange = 255) {
  if (world.phase !== PHASE.PLAY) return IDLE_INTENT;
  const me = world.players[world.controlled];
  const ball = world.ball;
  if (!me || !ball) return IDLE_INTENT;
  const goalX = world.attackDir[0] === 1 ? PITCH.right : PITCH.left;
  const owner = ball.owner;

  if (owner === me) {
    const goalDist = Math.hypot(goalX - me.x, PITCH.cy - me.y);
    if (goalDist < shootRange && Math.abs(me.y - PITCH.cy) < 200) {
      return { ...IDLE_INTENT, shootTap: true };
    }
    let nearestFoe = Infinity;
    for (const p of world.players) {
      if (p.team !== 0) nearestFoe = Math.min(nearestFoe, Math.hypot(p.x - me.x, p.y - me.y));
    }
    if (nearestFoe < 48 && goalDist > 200) return { ...IDLE_INTENT, pass: true };
    // Dribble at the goal, shading toward the middle.
    return steer(world, goalX, PITCH.cy + (me.y < PITCH.cy ? 30 : -30), { sprint: goalDist > 320 });
  }
  if (owner && owner.team === 0) {
    // A team-mate has it: make a forward run to be an option.
    return steer(world, ball.x + world.attackDir[0] * 90, me.homeY);
  }
  if (owner) {
    // Their ball: press it, and lunge when close enough to matter.
    const d = Math.hypot(owner.x - me.x, owner.y - me.y);
    return steer(world, owner.x, owner.y, d < 58 ? { tackle: true } : {});
  }
  // Loose ball: go and win it.
  return steer(world, ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15);
}

function runSteps(world, steps, shootRange) {
  for (let i = 0; i < steps; i += 1) world.step(autopilot(world, shootRange));
}

/** A lively open-play moment: the ball in an attacking third with bodies around it. */
function isActionMoment(world) {
  if (world.phase !== PHASE.PLAY || !world.ball.owner) return false;
  const ball = world.ball;
  const inThird = ball.x < PITCH.left + PITCH.width * 0.3 || ball.x > PITCH.right - PITCH.width * 0.3;
  if (!inThird) return false;
  let near = 0;
  for (const p of world.players) {
    if (Math.hypot(p.x - ball.x, p.y - ball.y) < 150) near += 1;
  }
  return near >= 4;
}

function stagePlay(world, seed) {
  world.reset(seed);
  world.setHalfSeconds(MATCH.halfSeconds);
  world.startMatch();
  const cap = Math.floor(70 / STEP_SECONDS);
  for (let i = 0; i < cap; i += 1) {
    world.step(autopilot(world));
    if (i > 8 / STEP_SECONDS && isActionMoment(world)) break;
  }
}

function stageGoal(world, seed) {
  for (const s of [seed, seed + 7, seed + 13]) {
    world.reset(s);
    world.setHalfSeconds(MATCH.halfSeconds);
    world.startMatch();
    const cap = Math.floor(110 / STEP_SECONDS);
    let scored = false;
    for (let i = 0; i < cap; i += 1) {
      world.step(autopilot(world, 330));
      if (world.phase === PHASE.GOAL) { scored = true; break; }
    }
    if (scored) {
      // Let the celebration run a moment: banner up, crowd bouncing, scorer hopping.
      runSteps(world, 40, 330);
      return;
    }
  }
}

function stageEnd(world, seed) {
  // Short halves so a whole match plays out; keep the seed whose match has most goals.
  let best = null;
  for (const s of [seed, seed + 3, seed + 11, seed + 23]) {
    world.reset(s);
    world.setHalfSeconds(16);
    world.startMatch();
    const cap = Math.floor(150 / STEP_SECONDS);
    for (let i = 0; i < cap && world.phase !== PHASE.FULLTIME; i += 1) {
      world.step(autopilot(world, 300));
    }
    if (world.phase !== PHASE.FULLTIME) continue;
    const goals = world.score[0] + world.score[1];
    if (!best || goals > best.goals) best = { seed: s, goals };
    if (goals >= 3) break;
  }
  if (best) {
    world.reset(best.seed);
    world.setHalfSeconds(16);
    world.startMatch();
    const cap = Math.floor(150 / STEP_SECONDS);
    for (let i = 0; i < cap && world.phase !== PHASE.FULLTIME; i += 1) {
      world.step(autopilot(world, 300));
    }
  }
}

/** Set `world` to the named scene and leave it ready to draw. */
export function stageShot(name, world, seed = 7) {
  if (name === 'play') stagePlay(world, seed);
  else if (name === 'goal') stageGoal(world, seed);
  else if (name === 'end') stageEnd(world, seed);
  else {
    world.reset(seed);
    for (let i = 0; i < 90; i += 1) world.step(IDLE_INTENT);
  }
}
