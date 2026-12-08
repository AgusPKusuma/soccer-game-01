// The match simulation: two five-a-side teams, a ball with height, and the rules that
// join them — dribbling, passing, shooting, tackling, goalkeepers, throw-ins, corners,
// goal kicks, kickoffs, two halves and a full-time whistle. Everything moves in fixed
// steps and draws randomness only from the seeded generator, so a staged scene with a
// given seed always plays out the same way.

import { BALL, FORMATION, GOAL, MATCH, PITCH, PLAYER, STEP } from './config.js';
import { makeRandom } from './random.js';

export const EV = { KICK: 1, GOAL: 2, WHISTLE: 4, TACKLE: 8, SAVE: 16, POST: 32, BOUNCE: 64 };

export const PHASE = {
  TITLE: 'title',
  PLAY: 'play',
  GOAL: 'goal',
  RESTART: 'restart',
  HALFTIME: 'halftime',
  FULLTIME: 'fulltime',
};

export const IDLE_INTENT = {
  moveX: 0, moveY: 0, sprint: false, pass: false, tackle: false,
  shootHeld: false, shootTap: false, switchPlayer: false, confirm: false,
  aimX: null, aimY: null,
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export function createWorld(seed = 1) {
  const rng = makeRandom(seed);
  const world = {
    rng,
    players: [],
    ball: null,
    score: [0, 0],
    shots: [0, 0],
    clock: 0,
    half: 1,
    phase: PHASE.TITLE,
    phaseTime: 0,
    attackDir: [1, -1],       // team 0 attacks right in the first half
    controlled: 3,            // index into players of the human's current player (team 0)
    charge: -1,               // shot charge of the controlled player, -1 when not charging
    lastScorer: null,
    restartInfo: null,
    switchTimer: 0,
    events: 0,
    time: 0,
  };

  const homeSpot = (team, spot) => {
    const d = world.attackDir[team];
    const fx = d === 1 ? spot.x : 1 - spot.x;
    return {
      x: PITCH.left + fx * PITCH.width,
      y: PITCH.top + spot.y * PITCH.height,
    };
  };

  const ownGoalX = (team) => (world.attackDir[team] === 1 ? PITCH.left : PITCH.right);
  const oppGoalX = (team) => (world.attackDir[team] === 1 ? PITCH.right : PITCH.left);

  function buildTeams() {
    world.players = [];
    for (let team = 0; team < 2; team += 1) {
      for (const spot of FORMATION) {
        const home = homeSpot(team, spot);
        world.players.push({
          team, role: spot.role, num: spot.num,
          x: home.x, y: home.y, vx: 0, vy: 0,
          homeX: home.x, homeY: home.y,
          faceX: world.attackDir[team], faceY: 0,
          stamina: 1, kickCd: 0, tackleCd: 0, lunge: 0, stun: 0, holdTime: 0,
          runPhase: rng.range(0, Math.PI * 2),
        });
      }
    }
    world.ball = {
      x: PITCH.cx, y: PITCH.cy, vx: 0, vy: 0, z: 0, vz: 0,
      owner: null, lastTouch: null, loose: 0,
    };
  }

  function refreshHomes() {
    for (const p of world.players) {
      const spot = FORMATION.find((s) => s.num === p.num);
      const home = homeSpot(p.team, spot);
      p.homeX = home.x;
      p.homeY = home.y;
    }
  }

  /** Everyone back to formation; `team` takes the kickoff with the ball at the centre. */
  function kickoff(team) {
    refreshHomes();
    for (const p of world.players) {
      const home = homeSpot(p.team, FORMATION.find((s) => s.num === p.num));
      p.x = home.x; p.y = home.y; p.vx = 0; p.vy = 0; p.stun = 0; p.lunge = 0;
    }
    const taker = world.players[team * 5 + 3];
    taker.x = PITCH.cx - world.attackDir[team] * 14;
    taker.y = PITCH.cy;
    const ball = world.ball;
    ball.x = PITCH.cx; ball.y = PITCH.cy; ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    ball.owner = taker;
    ball.lastTouch = taker;
    world.controlled = team === 0 ? 3 : world.controlled;
    setPhase(PHASE.RESTART, MATCH.kickoffPause);
    world.restartInfo = { kind: 'kickoff', team };
  }

  function setPhase(phase, seconds) {
    world.phase = phase;
    world.phaseTime = seconds;
  }

  function giveBall(player) {
    world.ball.owner = player;
    world.ball.lastTouch = player;
    world.ball.vx = 0; world.ball.vy = 0;
    player.holdTime = 0;
  }

  function kickBall(player, tx, ty, speed, loft = 0) {
    const ball = world.ball;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.owner = null;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.vz = loft;
    ball.loose = 0;
    ball.lastTouch = player;
    player.kickCd = PLAYER.kickCooldown;
    world.events |= EV.KICK;
  }

  function passTo(player, mate) {
    // Lead the receiver a little and keep the pass on the ground.
    const lead = 0.22;
    kickBall(player, mate.x + mate.vx * lead, mate.y + mate.vy * lead, BALL.passSpeed, 0);
  }

  function shootFrom(player, power) {
    const team = player.team;
    const gx = oppGoalX(team);
    const corner = world.rng.range(-1, 1) * (GOAL.halfWidth - 16);
    const ty = PITCH.cy + (player.y < PITCH.cy ? Math.abs(corner) * 0.7 : -Math.abs(corner) * 0.7) + corner * 0.3;
    const d = dist(player.x, player.y, gx, ty);
    const speed = BALL.shotSpeed * (0.72 + 0.38 * power);
    const loft = 120 + power * 300 * clamp(d / 420, 0.3, 1);
    kickBall(player, gx, clamp(ty, PITCH.cy - GOAL.halfWidth + 8, PITCH.cy + GOAL.halfWidth - 8), speed, loft);
    world.shots[team] += 1;
  }

  function nearestMate(player, predicate = () => true) {
    let best = null;
    let bestD = Infinity;
    for (const p of world.players) {
      if (p.team !== player.team || p === player || !predicate(p)) continue;
      const d = dist(player.x, player.y, p.x, p.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function bestPassTarget(player, aimX, aimY) {
    // The teammate most nearly in the aim direction, preferring forward options.
    const d = world.attackDir[player.team];
    let best = null;
    let bestScore = -Infinity;
    for (const mate of world.players) {
      if (mate.team !== player.team || mate === player || mate.role === 'GK') continue;
      const dx = mate.x - player.x;
      const dy = mate.y - player.y;
      const len = Math.hypot(dx, dy) || 1;
      const align = aimX === null
        ? (dx / len) * d
        : ((dx / len) * (aimX - player.x) + (dy / len) * (aimY - player.y)) / (Math.hypot(aimX - player.x, aimY - player.y) || 1);
      const forward = (dx * d) / 300;
      const score = align * 2 + forward - len / 900;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    return best ?? nearestMate(player, (p) => p.role !== 'GK') ?? nearestMate(player);
  }

  function moveToward(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 2) { p.vx = 0; p.vy = 0; return; }
    const arrive = clamp(len / 60, 0.25, 1);
    const v = speed * arrive;
    p.vx = (dx / len) * v;
    p.vy = (dy / len) * v;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.faceX = dx / len;
    p.faceY = dy / len;
  }

  function goalkeeperStep(p, dt) {
    const ball = world.ball;
    const d = world.attackDir[p.team];
    const lineX = ownGoalX(p.team) + d * 17;
    const owner = ball.owner;
    if (owner === p) {
      p.vx = 0; p.vy = 0;
      if (p.holdTime > 0.75) {
        const mate = world.players[p.team * 5 + 3];
        kickBall(p, mate.x + world.rng.range(-30, 30), mate.y + world.rng.range(-50, 50), BALL.puntSpeed, 300);
      }
      return;
    }
    const ballClose = dist(p.x, p.y, ball.x, ball.y) < 110 && !owner;
    const targetX = ballClose ? ball.x : lineX;
    const targetY = ballClose ? ball.y : clamp(PITCH.cy + (ball.y - PITCH.cy) * 0.74, PITCH.cy - GOAL.halfWidth - 6, PITCH.cy + GOAL.halfWidth + 6);
    moveToward(p, targetX, targetY, PLAYER.keeperSpeed, dt);
  }

  function carrierStep(p, dt) {
    // A computer carrier: run at the goal, slip a pass when pressed, shoot in range.
    const d = world.attackDir[p.team];
    const gx = oppGoalX(p.team);
    const goalDist = dist(p.x, p.y, gx, PITCH.cy);
    let presser = null;
    let presserD = Infinity;
    for (const o of world.players) {
      if (o.team === p.team) continue;
      const dd = dist(p.x, p.y, o.x, o.y);
      if (dd < presserD) { presserD = dd; presser = o; }
    }
    if (p.kickCd <= 0 && p.holdTime > 0.45 && goalDist < 245 && Math.abs(p.y - PITCH.cy) < 190) {
      shootFrom(p, clamp(1 - goalDist / 340, 0.35, 1));
      return;
    }
    if (p.kickCd <= 0 && presserD < 54) {
      const mate = bestPassTarget(p, null, null);
      if (mate && world.rng.chance(0.75)) { passTo(p, mate); return; }
    }
    let tx = gx;
    let ty = PITCH.cy + (p.y < PITCH.cy ? 26 : -26);
    if (presser && presserD < 70) {
      // Veer away from the presser while still heading goalward.
      ty = p.y + (p.y - presser.y) * 1.4;
      tx = p.x + d * 120;
    }
    moveToward(p, tx, ty, PLAYER.runSpeed, dt);
  }

  function outfieldStep(p, dt, humanIntent) {
    const ball = world.ball;
    const owner = ball.owner;
    const d = world.attackDir[p.team];
    const isControlled = p.team === 0 && world.players.indexOf(p) === world.controlled;

    if (isControlled) {
      // The human player, steered directly, with or without the ball.
      const speed = humanIntent.sprint && p.stamina > 0.02 ? PLAYER.sprintSpeed : PLAYER.runSpeed;
      if (humanIntent.sprint && (humanIntent.moveX || humanIntent.moveY)) p.stamina = Math.max(0, p.stamina - dt * 0.30);
      if (humanIntent.moveX || humanIntent.moveY) {
        moveToward(p, p.x + humanIntent.moveX * 100, p.y + humanIntent.moveY * 100, speed, dt);
      } else { p.vx = 0; p.vy = 0; }
      if (owner !== p && humanIntent.tackle && p.tackleCd <= 0) startLunge(p, ball.x, ball.y);
      return;
    }
    if (owner === p) { carrierStep(p, dt); return; }

    // Team shape: homes lean toward the ball; the rest follows from who has it.
    const shiftX = (ball.x - PITCH.cx) * 0.34;
    const shiftY = (ball.y - PITCH.cy) * 0.22;
    let tx = p.homeX + shiftX * (p.role === 'GK' ? 0 : 1);
    let ty = p.homeY + shiftY;
    let speed = PLAYER.walkSpeed;

    const mates = world.players.filter((q) => q.team === p.team && q.role !== 'GK');
    const byBall = [...mates].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));

    if (owner && owner.team !== p.team) {
      // Defending: nearest presses, second screens the goal, the rest hold shape goal-side.
      if (byBall[0] === p) {
        tx = owner.x; ty = owner.y; speed = PLAYER.runSpeed;
        if (dist(p.x, p.y, owner.x, owner.y) < PLAYER.tackleRadius + 4 && p.tackleCd <= 0) startLunge(p, owner.x, owner.y);
      } else if (byBall[1] === p) {
        tx = (owner.x + ownGoalX(p.team)) / 2; ty = (owner.y + PITCH.cy) / 2; speed = PLAYER.runSpeed;
      } else {
        tx += (ownGoalX(p.team) - PITCH.cx) * 0.06;
      }
    } else if (owner && owner.team === p.team) {
      // Attacking support: forwards run beyond the ball, others offer an angle.
      if (p.role === 'FW') { tx = Math.max(tx, ball.x + d * 110); ty = ball.y + (p.homeY - PITCH.cy) * 0.5; speed = PLAYER.runSpeed; }
      else if (p.role === 'MF') { tx = ball.x - d * 60; ty = ball.y + (p.y < ball.y ? -70 : 70); }
    } else {
      // Loose ball: the nearest two go and win it.
      if (byBall[0] === p || byBall[1] === p) {
        const lead = 0.18;
        tx = ball.x + ball.vx * lead; ty = ball.y + ball.vy * lead;
        speed = PLAYER.sprintSpeed * 0.92;
      }
    }
    moveToward(p, tx, ty, speed, dt);
  }

  function startLunge(p, tx, ty) {
    p.tackleCd = PLAYER.tackleCooldown;
    p.lunge = PLAYER.lungeTime;
    const len = Math.hypot(tx - p.x, ty - p.y) || 1;
    p.vx = ((tx - p.x) / len) * 430;
    p.vy = ((ty - p.y) / len) * 430;
  }

  function resolveTackles(dt) {
    const ball = world.ball;
    const owner = ball.owner;
    if (!owner) return;
    for (const p of world.players) {
      if (p.team === owner.team || p.lunge <= 0) continue;
      if (dist(p.x, p.y, owner.x, owner.y) < PLAYER.tackleRadius + 6) {
        world.events |= EV.TACKLE;
        if (world.rng.chance(p.team === 0 ? 0.66 : 0.5)) {
          giveBall(p);
          owner.stun = PLAYER.stunTime;
          if (p.team === 0) world.controlled = world.players.indexOf(p);
        } else {
          p.stun = PLAYER.stunTime * 0.7;
        }
        p.lunge = 0;
      }
    }
  }

  function ballStep(dt) {
    const ball = world.ball;
    const owner = ball.owner;
    if (owner) {
      const reach = PLAYER.radius + BALL.radius + 3;
      ball.x = owner.x + owner.faceX * reach;
      ball.y = owner.y + owner.faceY * reach;
      ball.vx = owner.vx; ball.vy = owner.vy;
      ball.z = 0; ball.vz = 0;
      return;
    }
    ball.loose += dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const keep = Math.pow(ball.z > 0 ? BALL.airFriction : BALL.friction, dt);
    ball.vx *= keep;
    ball.vy *= keep;
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= BALL.gravity * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        if (Math.abs(ball.vz) > 170) { ball.vz = -ball.vz * BALL.bounceKeep; world.events |= EV.BOUNCE; }
        else ball.vz = 0;
      }
    }
    // Goal posts: a hard round bounce when the ball strikes one.
    for (const gx of [PITCH.left, PITCH.right]) {
      for (const gy of [PITCH.cy - GOAL.halfWidth, PITCH.cy + GOAL.halfWidth]) {
        const d = dist(ball.x, ball.y, gx, gy);
        if (d < GOAL.postRadius + BALL.radius && d > 0) {
          const nx = (ball.x - gx) / d;
          const ny = (ball.y - gy) / d;
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            ball.vx *= 0.8; ball.vy *= 0.8;
            if (Math.abs(dot) > 120) world.events |= EV.POST;
          }
          ball.x = gx + nx * (GOAL.postRadius + BALL.radius + 0.5);
          ball.y = gy + ny * (GOAL.postRadius + BALL.radius + 0.5);
        }
      }
    }
    // A player meeting a free ball: control it, deflect it, or (keeper) catch it.
    for (const p of world.players) {
      if (ball.owner) break;
      if (ball.z > 34) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d > PLAYER.controlRadius + BALL.radius) continue;
      const speed = Math.hypot(ball.vx, ball.vy);
      const isKeeperSave = p.role === 'GK' && p.team !== (ball.lastTouch?.team ?? -1)
        && dist(p.x, p.y, ownGoalX(p.team), PITCH.cy) < 210;
      if (isKeeperSave && speed < 760) {
        if (speed > 330 && world.rng.chance(0.45)) {
          // Parried away rather than held.
          ball.vx = -ball.vx * 0.35 + world.rng.range(-60, 60);
          ball.vy = (ball.y < PITCH.cy ? -1 : 1) * world.rng.range(140, 260);
          ball.lastTouch = p;
          world.events |= EV.SAVE;
        } else {
          giveBall(p);
          world.events |= EV.SAVE;
        }
      } else if (speed < 430 || ball.loose < 0.12) {
        if (p.stun <= 0) giveBall(p);
      } else {
        ball.vx *= 0.32;
        ball.vy *= 0.32;
        ball.lastTouch = p;
      }
    }
  }

  function rulesStep() {
    const ball = world.ball;
    if (ball.owner || world.phase !== PHASE.PLAY) return;
    const inMouth = Math.abs(ball.y - PITCH.cy) < GOAL.halfWidth - 2;
    // Goals: over a line, inside the mouth, under the bar. The scorer is whichever team
    // attacks that end in this half.
    if (ball.x < PITCH.left - 6 && inMouth && ball.z < GOAL.barHeight) return goalScored(world.attackDir[0] === -1 ? 0 : 1);
    if (ball.x > PITCH.right + 6 && inMouth && ball.z < GOAL.barHeight) return goalScored(world.attackDir[0] === 1 ? 0 : 1);
    // Behind a goal line, not a goal: corner or goal kick.
    if (ball.x < PITCH.left - 4 || ball.x > PITCH.right + 4) {
      const leftSide = ball.x < PITCH.cx;
      const attackedTeam = world.attackDir[0] === (leftSide ? -1 : 1) ? 0 : 1;
      const defendingTeam = 1 - attackedTeam;
      const lineX = leftSide ? PITCH.left : PITCH.right;
      if (ball.lastTouch && ball.lastTouch.team === defendingTeam) {
        setPiece('corner', attackedTeam, lineX, ball.y < PITCH.cy ? PITCH.top : PITCH.bottom);
      } else {
        setPiece('goalkick', defendingTeam, lineX, PITCH.cy);
      }
      return;
    }
    // Over a touchline: a throw-in for the other team.
    if (ball.y < PITCH.top - 2 || ball.y > PITCH.bottom + 2) {
      const team = ball.lastTouch ? 1 - ball.lastTouch.team : 0;
      setPiece('throw', team, clamp(ball.x, PITCH.left + 20, PITCH.right - 20), ball.y < PITCH.cy ? PITCH.top : PITCH.bottom);
    }
  }

  function setPiece(kind, team, x, y) {
    world.events |= EV.WHISTLE;
    const taker = world.players
      .filter((p) => p.team === team && p.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))[0];
    const ball = world.ball;
    if (kind === 'goalkick') {
      const keeper = world.players[team * 5];
      ball.x = x + world.attackDir[team] * 62;
      ball.y = PITCH.cy;
      giveBall(keeper);
      keeper.x = ball.x - world.attackDir[team] * 12;
      keeper.y = ball.y;
    } else {
      ball.x = x;
      ball.y = y;
      taker.x = x;
      taker.y = y;
      giveBall(taker);
    }
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    // Opponents give the taker room.
    for (const p of world.players) {
      if (p.team !== team && dist(p.x, p.y, ball.x, ball.y) < 62) {
        const away = Math.atan2(p.y - ball.y, p.x - ball.x);
        p.x = ball.x + Math.cos(away) * 66;
        p.y = clamp(ball.y + Math.sin(away) * 66, PITCH.top + 14, PITCH.bottom - 14);
      }
    }
    if (team === 0) world.controlled = world.players.indexOf(ball.owner);
    setPhase(PHASE.RESTART, MATCH.restartPause);
    world.restartInfo = { kind, team };
  }

  function goalScored(team) {
    world.score[team] += 1;
    world.lastScorer = { team, num: world.ball.lastTouch?.num ?? 9 };
    world.events |= EV.GOAL | EV.WHISTLE;
    const ball = world.ball;
    ball.vx *= 0.2;
    ball.vy *= 0.2;
    setPhase(PHASE.GOAL, MATCH.goalCelebration);
    world.restartInfo = { kind: 'goal', team: 1 - team };
  }

  function endHalf() {
    world.events |= EV.WHISTLE;
    if (world.half >= MATCH.halves) {
      setPhase(PHASE.FULLTIME, Infinity);
      return;
    }
    setPhase(PHASE.HALFTIME, MATCH.halfTimePause);
  }

  function humanBallActions(intent) {
    const me = world.players[world.controlled];
    const ball = world.ball;
    if (!me || ball.owner !== me || me.kickCd > 0) { world.charge = -1; return; }
    if (intent.pass) {
      const mate = bestPassTarget(me, intent.aimX, intent.aimY);
      if (mate) passTo(me, mate);
      world.charge = -1;
      return;
    }
    if (intent.shootTap && world.charge < 0) world.charge = 0.12;
    if (world.charge >= 0) {
      if (intent.shootHeld) {
        world.charge = Math.min(1, world.charge + STEP / 0.65);
      } else {
        shootFrom(me, 0.4 + 0.6 * world.charge);
        world.charge = -1;
      }
    }
  }

  function separation() {
    const players = world.players;
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (d > 0 && d < min) {
          const push = ((min - d) / 2) * 0.7;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
  }

  function clampToPitch(p) {
    p.x = clamp(p.x, PITCH.left - GOAL.depth + 6, PITCH.right + GOAL.depth - 6);
    p.y = clamp(p.y, PITCH.top - 16, PITCH.bottom + 16);
  }

  buildTeams();

  world.reset = (seed) => {
    world.rng = makeRandom(seed);
    world.score = [0, 0];
    world.shots = [0, 0];
    world.clock = 0;
    world.half = 1;
    world.attackDir = [1, -1];
    world.controlled = 3;
    world.charge = -1;
    world.lastScorer = null;
    buildTeams();
    world.phase = PHASE.TITLE;
    world.phaseTime = 0;
  };

  world.startMatch = () => {
    world.score = [0, 0];
    world.shots = [0, 0];
    world.clock = 0;
    world.half = 1;
    world.attackDir = [1, -1];
    kickoff(1);
  };

  /** Set shorter halves for staged screenshot matches. */
  world.setHalfSeconds = (seconds) => { world.halfSeconds = seconds; };
  world.halfSeconds = MATCH.halfSeconds;

  world.step = (intent = IDLE_INTENT) => {
    world.events = 0;
    const dt = STEP;
    world.time += dt;
    const phase = world.phase;

    if (phase === PHASE.TITLE || phase === PHASE.FULLTIME) {
      // Idle drift: players sway at their spots so the scene behind a panel is alive.
      for (const p of world.players) {
        p.x += Math.sin(world.time * 1.1 + p.runPhase) * 0.02;
      }
      return world.events;
    }

    if (phase === PHASE.GOAL || phase === PHASE.RESTART || phase === PHASE.HALFTIME) {
      world.phaseTime -= dt;
      if (phase === PHASE.GOAL) {
        // The scorer hops; everyone else walks back toward shape.
        for (const p of world.players) {
          if (world.ball.lastTouch === p) continue;
          moveToward(p, p.homeX, p.homeY, PLAYER.walkSpeed * 0.7, dt);
        }
        ballStep(dt);
        // The net holds the ball: it settles inside the goal it crossed into.
        const b = world.ball;
        b.x = clamp(b.x, PITCH.left - GOAL.depth + BALL.radius, PITCH.right + GOAL.depth - BALL.radius);
        if (b.x < PITCH.left || b.x > PITCH.right) {
          b.y = clamp(b.y, PITCH.cy - GOAL.halfWidth + BALL.radius, PITCH.cy + GOAL.halfWidth - BALL.radius);
        }
      }
      if (world.phaseTime <= 0) {
        if (phase === PHASE.GOAL) kickoff(world.restartInfo.team);
        else if (phase === PHASE.HALFTIME) {
          world.half = 2;
          world.clock = 0;
          world.attackDir = [-world.attackDir[0], -world.attackDir[1]];
          refreshHomes();
          kickoff(0);
        } else {
          world.phase = PHASE.PLAY;
          world.phaseTime = 0;
        }
      }
      return world.events;
    }

    // PHASE.PLAY
    world.clock += dt;
    if (world.ball.owner) world.ball.owner.holdTime += dt;
    if (world.clock >= world.halfSeconds) { endHalf(); return world.events; }

    if (intent.switchPlayer) {
      const mates = world.players.filter((p) => p.team === 0 && p.role !== 'GK');
      mates.sort((a, b) => dist(a.x, a.y, world.ball.x, world.ball.y) - dist(b.x, b.y, world.ball.x, world.ball.y));
      const current = world.players[world.controlled];
      const next = mates.find((p) => p !== current) ?? mates[0];
      if (next) world.controlled = world.players.indexOf(next);
    }
    world.switchTimer -= dt;
    if (world.switchTimer <= 0) {
      world.switchTimer = 0.25;
      const owner = world.ball.owner;
      if (owner && owner.team === 0) world.controlled = world.players.indexOf(owner);
      else {
        const current = world.players[world.controlled];
        if (current && current.role !== 'GK') {
          const mates = world.players.filter((p) => p.team === 0 && p.role !== 'GK');
          const nearest = mates.sort((a, b) => dist(a.x, a.y, world.ball.x, world.ball.y) - dist(b.x, b.y, world.ball.x, world.ball.y))[0];
          if (nearest && dist(nearest.x, nearest.y, world.ball.x, world.ball.y) < dist(current.x, current.y, world.ball.x, world.ball.y) * 0.55) {
            world.controlled = world.players.indexOf(nearest);
          }
        }
      }
    }

    humanBallActions(intent);

    for (const p of world.players) {
      p.kickCd = Math.max(0, p.kickCd - dt);
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.stun = Math.max(0, p.stun - dt);
      p.stamina = Math.min(1, p.stamina + dt * 0.10);
      if (p.lunge > 0) {
        p.lunge -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.stun > 0) {
        p.vx = 0; p.vy = 0;
      } else if (p.role === 'GK') {
        goalkeeperStep(p, dt);
      } else {
        outfieldStep(p, dt, intent);
      }
      clampToPitch(p);
    }
    resolveTackles(dt);
    separation();
    ballStep(dt);
    rulesStep();
    return world.events;
  };

  return world;
}
