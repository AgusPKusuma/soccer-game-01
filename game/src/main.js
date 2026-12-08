// Boot and the frame loop. Two ways in: a normal visit plays the game (title screen,
// fixed-step simulation, sound on the world's events), and a visit with ?shot=<scene>
// stages one deterministic frame for the maker's screenshots and says so on
// window.__shotReady when it is drawn.

import { STEP, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, EV, IDLE_INTENT, PHASE } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW.width, innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

function toWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW.width,
    y: ((clientY - rect.top) / rect.height) * VIEW.height,
  };
}

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;
const world = createWorld(seed);
window.__world = world;

if (shotName) {
  // Screenshot mode: stage the scene, draw it once, and stay silent and still.
  stageShot(shotName, world, seed);
  renderer.draw(world);
  window.__shotReady = true;
} else {
  const input = createInput(canvas, toWorld);
  let last = performance.now();
  let accumulator = 0;
  let announcedPhase = '';

  function announce() {
    if (world.phase === announcedPhase) return;
    announcedPhase = world.phase;
    if (world.phase === PHASE.GOAL && world.lastScorer) {
      status.textContent = `Goal for ${world.lastScorer.team === 0 ? 'Elmwood Rovers' : 'Portside Athletic'}. Score ${world.score[0]} to ${world.score[1]}.`;
    } else if (world.phase === PHASE.FULLTIME) {
      status.textContent = `Full time. Elmwood Rovers ${world.score[0]}, Portside Athletic ${world.score[1]}.`;
    } else if (world.phase === PHASE.HALFTIME) {
      status.textContent = `Half time. Score ${world.score[0]} to ${world.score[1]}.`;
    }
  }

  function playEvents(events) {
    if (events & EV.GOAL) audio.goal();
    if (events & EV.KICK) audio.kick();
    if (events & EV.TACKLE) audio.tackle();
    if (events & EV.SAVE) audio.save();
    if (events & EV.POST) audio.post();
    if (events & EV.BOUNCE) audio.bounce();
    if (events & EV.WHISTLE && !(events & EV.GOAL)) audio.whistle();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const intent = input.intent();
      if (intent.confirm) audio.unlock();
      if (world.phase === PHASE.TITLE && intent.confirm) {
        world.startMatch();
        audio.whistle(1);
      } else if (world.phase === PHASE.FULLTIME && intent.confirm) {
        world.startMatch();
        audio.whistle(1);
      }
      const events = world.step(
        world.phase === PHASE.PLAY || world.phase === PHASE.RESTART ? intent : IDLE_INTENT,
      );
      playEvents(events);
      announce();
    }
    const aim = input.mouse.inside ? { aimX: input.mouse.x, aimY: input.mouse.y } : { aimX: null, aimY: null };
    renderer.draw(world, aim);
  }
  requestAnimationFrame(frame);
}
