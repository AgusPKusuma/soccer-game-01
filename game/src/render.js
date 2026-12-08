// Canvas drawing for Meadow Cup 5s: the stands and crowd, a striped pitch with full
// markings, both goals, the players and ball, the scoreboard and clock, and the title,
// goal, half-time and full-time screens. Everything is drawn from the world state each
// frame; nothing here changes the game.

import { BALL, FONT, FONT_MONO, GOAL, PALETTE, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { PHASE } from './world.js';
import { makeRandom } from './random.js';

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  // The crowd is a fixed scatter of dots in the stands, drawn from a fixed seed so the
  // scene is the same in every screenshot; on a goal they bounce.
  const crowd = [];
  {
    const rng = makeRandom(20261208);
    const colours = ['#e8e3d5', '#c94f42', '#e9b949', '#7fb2e0', '#f0f0f0', '#8fce7a', '#d98cb3'];
    for (let i = 0; i < 1500; i += 1) {
      const x = rng.range(8, VIEW.width - 8);
      const y = rng.range(8, VIEW.height - 8);
      const inPitch = x > PITCH.left - 26 && x < PITCH.right + 26 && y > PITCH.top - 26 && y < PITCH.bottom + 26;
      if (inPitch) continue;
      crowd.push({ x, y, r: rng.range(1.6, 3.1), c: rng.pick(colours), ph: rng.range(0, TAU) });
    }
  }

  const boards = ['MEADOW CUP 5s', 'ELMWOOD ROVERS', 'FRESH LIME SODA', 'PORTSIDE ATHLETIC', 'HARBOUR BOATS', 'MEADOW CUP 5s'];

  function text(str, x, y, size, colour, align = 'center', weight = 700, font = FONT) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();
  }

  function drawStands(world) {
    ctx.fillStyle = PALETTE.surround;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const bounce = world.phase === PHASE.GOAL ? 2.6 : 0;
    for (const dot of crowd) {
      const lift = bounce ? Math.abs(Math.sin(world.time * 9 + dot.ph)) * bounce : 0;
      ctx.fillStyle = dot.c;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - lift, dot.r, 0, TAU);
      ctx.fill();
    }
    // Advertising boards along the top and bottom of the pitch.
    ctx.fillStyle = PALETTE.board;
    ctx.fillRect(PITCH.left - 6, 64, PITCH.width + 12, 32);
    ctx.fillRect(PITCH.left - 6, PITCH.bottom + 10, PITCH.width + 12, 30);
    ctx.fillStyle = PALETTE.boardText;
    ctx.font = `700 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = (PITCH.width + 12) / boards.length;
    boards.forEach((label, i) => {
      const cx = PITCH.left - 6 + step * (i + 0.5);
      ctx.fillText(label, cx, 81);
      ctx.fillText(label, cx, PITCH.bottom + 26);
    });
  }

  function drawPitch() {
    // Mowing stripes along the length of the pitch.
    const bands = 12;
    for (let i = 0; i < bands; i += 1) {
      ctx.fillStyle = i % 2 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.left + (PITCH.width / bands) * i, PITCH.top, PITCH.width / bands + 1, PITCH.height);
    }
    ctx.fillStyle = PALETTE.grassEdge;
    ctx.fillRect(PITCH.left - 10, PITCH.top - 10, PITCH.width + 20, 10);
    ctx.fillRect(PITCH.left - 10, PITCH.bottom, PITCH.width + 20, 10);
    ctx.fillRect(PITCH.left - 10, PITCH.top, 10, PITCH.height);
    ctx.fillRect(PITCH.right, PITCH.top, 10, PITCH.height);

    ctx.strokeStyle = PALETTE.line;
    ctx.fillStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.cx, PITCH.top);
    ctx.lineTo(PITCH.cx, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, 82, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, 4, 0, TAU);
    ctx.fill();
    // Boxes, spots and corner arcs at both ends.
    for (const side of [0, 1]) {
      const dir = side === 0 ? 1 : -1;
      const lineX = side === 0 ? PITCH.left : PITCH.right;
      const boxX = dir === 1 ? lineX : lineX - 132;
      ctx.strokeRect(boxX, PITCH.cy - 192, 132, 384);
      const sixX = dir === 1 ? lineX : lineX - 52;
      ctx.strokeRect(sixX, PITCH.cy - 104, 52, 208);
      ctx.beginPath();
      ctx.arc(lineX + dir * 92, PITCH.cy, 4, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lineX + dir * 132, PITCH.cy, 62, dir === 1 ? -0.9 : Math.PI - 0.9, dir === 1 ? 0.9 : Math.PI + 0.9, dir !== 1);
      ctx.stroke();
    }
    for (const [cx, cy, a0] of [
      [PITCH.left, PITCH.top, 0], [PITCH.right, PITCH.top, Math.PI / 2],
      [PITCH.right, PITCH.bottom, Math.PI], [PITCH.left, PITCH.bottom, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 13, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
    drawGoals();
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const dir = side === 0 ? 1 : -1;
      const lineX = side === 0 ? PITCH.left : PITCH.right;
      const netX = dir === 1 ? lineX - GOAL.depth : lineX;
      // Net: a pale box with a grid.
      ctx.fillStyle = 'rgba(240,246,240,0.30)';
      ctx.fillRect(netX, PITCH.cy - GOAL.halfWidth, GOAL.depth, GOAL.halfWidth * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= GOAL.depth; gx += 7) {
        ctx.beginPath();
        ctx.moveTo(netX + gx, PITCH.cy - GOAL.halfWidth);
        ctx.lineTo(netX + gx, PITCH.cy + GOAL.halfWidth);
        ctx.stroke();
      }
      for (let gy = -GOAL.halfWidth; gy <= GOAL.halfWidth; gy += 12) {
        ctx.beginPath();
        ctx.moveTo(netX, PITCH.cy + gy);
        ctx.lineTo(netX + GOAL.depth, PITCH.cy + gy);
        ctx.stroke();
      }
      // Posts and crossbar line.
      ctx.fillStyle = '#ffffff';
      for (const gy of [PITCH.cy - GOAL.halfWidth, PITCH.cy + GOAL.halfWidth]) {
        ctx.beginPath();
        ctx.arc(lineX, gy, GOAL.postRadius, 0, TAU);
        ctx.fill();
      }
      ctx.fillRect(dir === 1 ? lineX - 2 : lineX - 1, PITCH.cy - GOAL.halfWidth, 3, GOAL.halfWidth * 2);
    }
  }

  function drawPlayer(p, world) {
    const team = TEAMS[p.team];
    const kit = p.role === 'GK' ? (p.team === 0 ? '#f2b134' : '#3b4a6b') : team.kit;
    const kitDark = p.role === 'GK' ? (p.team === 0 ? '#c78d1d' : '#27324a') : team.kitDark;
    const speed = Math.hypot(p.vx, p.vy);
    const bob = speed > 25 ? Math.sin(world.time * 15 + p.runPhase) * 1.6 : 0;
    // Shadow.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 13, 5, 0, 0, TAU);
    ctx.fill();
    // Running legs: two feet alternating across the facing direction.
    if (speed > 25) {
      const px = -p.faceY;
      const py = p.faceX;
      const stride = Math.sin(world.time * 15 + p.runPhase) * 6;
      ctx.fillStyle = team.shorts;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(p.x + px * 6 * s + p.faceX * stride * s, p.y + 6 + py * 6 * s + p.faceY * stride * s, 3.6, 0, TAU);
        ctx.fill();
      }
    }
    // Body and shorts band.
    ctx.fillStyle = kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob * 0.3, PLAYER.radius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = kitDark;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob * 0.3, PLAYER.radius, Math.PI * 0.15, Math.PI * 0.85);
    ctx.fill();
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob * 0.3 + 4, PLAYER.radius - 3.5, Math.PI * 0.2, Math.PI * 0.8);
    ctx.fill();
    // Head.
    ctx.fillStyle = team.skin;
    ctx.beginPath();
    ctx.arc(p.x + p.faceX * 4, p.y - 3 + bob * 0.3 + p.faceY * 4, 5.4, 0, TAU);
    ctx.fill();
    // Shirt number.
    text(String(p.num), p.x, p.y + 1 + bob * 0.3, 10, '#ffffff');
    // The human's player wears a bright ring and a bobbing arrow.
    if (p.team === 0 && world.players.indexOf(p) === world.controlled && world.phase === PHASE.PLAY) {
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 5, 0, TAU);
      ctx.stroke();
      const lift = Math.sin(world.time * 5) * 2.5;
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 30 + lift);
      ctx.lineTo(p.x - 6, p.y - 39 + lift);
      ctx.lineTo(p.x + 6, p.y - 39 + lift);
      ctx.closePath();
      ctx.fill();
    }
    if (p.stun > 0.1) text('*', p.x + 10, p.y - 14, 13, PALETTE.accent);
  }

  function drawBall(world) {
    const ball = world.ball;
    const lift = ball.z * 0.55;
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 5, BALL.radius * (1 - Math.min(0.4, ball.z / 260)), BALL.radius * 0.45, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, BALL.radius + ball.z * 0.012, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(38,50,56,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ballSpot;
    const spin = ball.x * 0.04 + ball.y * 0.02;
    for (let i = 0; i < 3; i += 1) {
      const a = spin + (i * TAU) / 3;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 4.4, ball.y - lift + Math.sin(a) * 4.4, 1.9, 0, TAU);
      ctx.fill();
    }
  }

  function clockText(world) {
    const shown = (world.clock / world.halfSeconds) * 45 * 60;
    const total = (world.half - 1) * 45 * 60 + shown;
    const mm = Math.floor(total / 60);
    const ss = Math.floor(total % 60);
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  function drawScoreboard(world) {
    const w = 430;
    const x = VIEW.width / 2 - w / 2;
    panel(x, 8, w, 50);
    text(TEAMS[0].short, x + 52, 34, 21, '#7fe0a4');
    text(String(world.score[0]), x + 108, 34, 25, PALETTE.text);
    text('–', x + w / 2 - 42, 34, 22, PALETTE.muted);
    text(clockText(world), x + w / 2, 30, 23, PALETTE.accent, 'center', 700, FONT_MONO);
    text(world.half === 1 ? '1ST HALF' : '2ND HALF', x + w / 2, 49, 10, PALETTE.muted);
    text(String(world.score[1]), x + w - 108, 34, 25, PALETTE.text);
    text(TEAMS[1].short, x + w - 52, 34, 21, '#ff9aa6');
  }

  function drawHud(world, ui) {
    drawScoreboard(world);
    // Stamina of the controlled player, top-left where nothing else lives.
    const me = world.players[world.controlled];
    if (me && world.phase === PHASE.PLAY) {
      ctx.fillStyle = 'rgba(10,24,14,0.65)';
      ctx.beginPath();
      ctx.roundRect(16, 14, 176, 24, 6);
      ctx.fill();
      ctx.fillStyle = me.stamina > 0.25 ? '#7fe0a4' : '#e0a44a';
      ctx.beginPath();
      ctx.roundRect(58, 20, 126 * me.stamina, 12, 4);
      ctx.fill();
      text('SPRINT', 36, 27, 10, PALETTE.text, 'center');
      // Shot charge above the carrier.
      if (world.charge >= 0 && world.ball.owner === me) {
        ctx.fillStyle = 'rgba(10,24,14,0.7)';
        ctx.fillRect(me.x - 22, me.y - 34, 44, 7);
        ctx.fillStyle = PALETTE.accent;
        ctx.fillRect(me.x - 21, me.y - 33, 42 * world.charge, 5);
      }
      // Aim guide toward the pointer.
      if (ui.aimX !== null && world.ball.owner === me) {
        ctx.strokeStyle = 'rgba(255,217,77,0.55)';
        ctx.setLineDash([5, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(me.x, me.y);
        const len = Math.hypot(ui.aimX - me.x, ui.aimY - me.y) || 1;
        ctx.lineTo(me.x + ((ui.aimX - me.x) / len) * 52, me.y + ((ui.aimY - me.y) / len) * 52);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    text('WASD / arrows move · SHIFT sprint · X pass / tackle · SPACE shoot (hold to charge) · Q switch · mouse aims, click shoots',
      VIEW.width / 2, VIEW.height - 10, 12, 'rgba(245,248,242,0.75)');
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(8,20,10,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 330, 218, 660, 330);
    // A big ball crest.
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(VIEW.width / 2, 292, 30, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.ballSpot;
    for (let i = 0; i < 5; i += 1) {
      const a = (i * TAU) / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(VIEW.width / 2 + Math.cos(a) * 17, 292 + Math.sin(a) * 17, 5.5, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(VIEW.width / 2, 292, 6.5, 0, TAU);
    ctx.fill();
    text('MEADOW CUP 5s', VIEW.width / 2, 356, 44, PALETTE.text);
    text(`${TEAMS[0].name}  vs  ${TEAMS[1].name} — five a side, two halves, winner takes the meadow`,
      VIEW.width / 2, 392, 15, PALETTE.muted, 'center', 400);
    text('Move with WASD or the arrow keys. SHIFT sprints while your stamina lasts.',
      VIEW.width / 2, 432, 16, PALETTE.text, 'center', 400);
    text('X passes (and tackles without the ball). Hold SPACE to charge a shot, release to fire.',
      VIEW.width / 2, 458, 16, PALETTE.text, 'center', 400);
    text('Q switches player. The mouse aims: left click shoots at it, right click passes to it.',
      VIEW.width / 2, 484, 16, PALETTE.text, 'center', 400);
    if (Math.floor(world.time * 1.6) % 2 === 0) {
      text('PRESS ENTER OR CLICK TO KICK OFF', VIEW.width / 2, 524, 18, PALETTE.accent);
    }
  }

  function drawGoalBanner(world) {
    const scorer = world.lastScorer;
    ctx.fillStyle = 'rgba(8,20,10,0.35)';
    ctx.fillRect(0, 300, VIEW.width, 150);
    text('GOAL!', VIEW.width / 2, 352, 64, PALETTE.accent);
    if (scorer) {
      text(`${TEAMS[scorer.team].name} — No. ${scorer.num} scores`, VIEW.width / 2, 408, 21, PALETTE.text);
    }
    text(`${TEAMS[0].short} ${world.score[0]} – ${world.score[1]} ${TEAMS[1].short}`, VIEW.width / 2, 436, 17, PALETTE.muted, 'center', 700, FONT_MONO);
  }

  function drawEndPanel(world, isFinal) {
    ctx.fillStyle = 'rgba(8,20,10,0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 300, 246, 600, 300);
    text(isFinal ? 'FULL TIME' : 'HALF TIME', VIEW.width / 2, 300, 40, PALETTE.text);
    text(`${TEAMS[0].short}  ${world.score[0]} – ${world.score[1]}  ${TEAMS[1].short}`,
      VIEW.width / 2, 356, 34, PALETTE.accent, 'center', 700, FONT_MONO);
    if (isFinal) {
      const verdict = world.score[0] === world.score[1]
        ? 'Honours even — a draw on the meadow'
        : `${TEAMS[world.score[0] > world.score[1] ? 0 : 1].name} win the Meadow Cup!`;
      text(verdict, VIEW.width / 2, 402, 19, PALETTE.text);
      text(`Shots: ${TEAMS[0].short} ${world.shots[0]} · ${TEAMS[1].short} ${world.shots[1]}`,
        VIEW.width / 2, 440, 16, PALETTE.muted, 'center', 400);
      if (Math.floor(world.time * 1.6) % 2 === 0) {
        text('PRESS ENTER OR CLICK TO PLAY AGAIN', VIEW.width / 2, 500, 17, PALETTE.accent);
      }
    } else {
      text('The teams swap ends for the second half', VIEW.width / 2, 402, 17, PALETTE.muted, 'center', 400);
    }
  }

  return {
    draw(world, ui = { aimX: null, aimY: null }) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      drawStands(world);
      drawPitch();
      // Players sorted by y so lower ones overlap higher ones naturally.
      const order = [...world.players].sort((a, b) => a.y - b.y);
      for (const p of order) drawPlayer(p, world);
      drawBall(world);
      drawHud(world, ui);
      if (world.phase === PHASE.GOAL) drawGoalBanner(world);
      if (world.phase === PHASE.TITLE) drawTitle(world);
      if (world.phase === PHASE.HALFTIME) drawEndPanel(world, false);
      if (world.phase === PHASE.FULLTIME) drawEndPanel(world, true);
    },
  };
}
