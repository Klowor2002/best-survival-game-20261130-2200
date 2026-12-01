// EMBERHOLD — the loop and the screens. A fixed 60 Hz simulation step
// (accumulator, so the game plays identically on any display), keyboard
// and mouse translated into world commands, synthesized sound driven by
// the world's event flags, and the screen flow: title -> play -> survived
// or perished -> restart. With ?shot=<name>&seed=<n> the page renders one
// deterministic staged frame instead, which is how the screenshots in
// screenshots/ were taken; window.__EMBERHOLD exposes the world so a
// play-test (human or scripted) can inspect the run.

import { RECIPES, STEP, VIEW } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { World, EVENT_CHOP, EVENT_CRAFT, EVENT_EAT, EVENT_FIRE, EVENT_HOWL, EVENT_HURT, EVENT_LOSE, EVENT_PICKUP, EVENT_SWING, EVENT_WIN, EVENT_WOLF_HIT } from './world.js';
import { renderFrame, SCREEN_PERISHED, SCREEN_PLAY, SCREEN_SURVIVED, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const sound = new SoundBank();
const input = new Input(canvas);
input.onFirstGesture = () => sound.ensure();

let world = new World(seed);
let screen = SCREEN_TITLE;
const statusEl = document.getElementById('status');

function playEvents(events, now) {
  if (events & EVENT_CHOP) sound.chop();
  if (events & EVENT_PICKUP) sound.pickup();
  if (events & EVENT_CRAFT) sound.craft();
  if (events & EVENT_EAT) sound.eat();
  if (events & EVENT_HURT) sound.hurt();
  if (events & EVENT_SWING) sound.swing();
  if (events & EVENT_WOLF_HIT) sound.wolfHit();
  if (events & EVENT_FIRE) sound.fire();
  if (events & EVENT_HOWL) sound.howl(now);
  if (events & EVENT_WIN) sound.fanfare();
  if (events & EVENT_LOSE) sound.perished();
}

function commandFromInput() {
  const axis = input.axis();
  const cmd = { moveX: axis.x, moveY: axis.y, interact: false, attack: false, eat: false, bandage: false, craftId: null };
  cmd.interact = input.down.has('KeyE');
  if (input.wasPressed('Space')) cmd.attack = true;
  if (input.wasPressed('KeyF')) cmd.eat = true;
  if (input.wasPressed('KeyQ')) cmd.bandage = true;
  for (const recipe of RECIPES) {
    const code = recipe.key === '-' ? 'Minus' : recipe.key === '=' ? 'Equal' : `Digit${recipe.key}`;
    if (input.wasPressed(code)) cmd.craftId = recipe.id;
  }
  return cmd;
}

function handleClick() {
  const click = input.takeClick();
  if (!click) return;
  if (screen === SCREEN_TITLE) { screen = SCREEN_PLAY; return; }
  if (screen === SCREEN_SURVIVED || screen === SCREEN_PERISHED) { restart(); return; }
  // Clicking a craft-bar recipe builds it; clicking the world walks there
  // is left to the keys — a click on a node within reach gathers instead.
  for (const recipe of RECIPES) {
    const b = recipe._box;
    if (b && click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
      world.craft(recipe.id);
      sound.craft();
      return;
    }
  }
}

function restart() {
  world = new World(seed);
  screen = SCREEN_PLAY;
  window.__EMBERHOLD.world = world;
}

let last = performance.now();
let acc = 0;
function frame(nowMs) {
  requestAnimationFrame(frame);
  let dt = (nowMs - last) / 1000;
  last = nowMs;
  if (dt > 0.25) dt = 0.25;
  acc += dt;
  handleClick();
  if (screen === SCREEN_TITLE) {
    // The title world idles at dusk behind the panel: fire lit, wolves out.
    while (acc >= STEP) { world.step(STEP, { moveX: 0, moveY: 0 }); world.cycleT = 0.565; acc -= STEP; }
    if (input.wasPressed('Enter')) screen = SCREEN_PLAY;
  } else if (screen === SCREEN_PLAY) {
    while (acc >= STEP) {
      const events = world.step(STEP, commandFromInput());
      playEvents(events, world.time);
      if (world.player.hp < 30 && world.player.hp > 0) sound.heartbeat(world.time);
      acc -= STEP;
      if (world.over) break;
    }
    if (world.over === 'survived') screen = SCREEN_SURVIVED;
    else if (world.over === 'perished') screen = SCREEN_PERISHED;
  } else {
    while (acc >= STEP) { acc -= STEP; }
    if (input.wasPressed('KeyR')) restart();
  }
  input.endStep();
  renderFrame(ctx, world, screen);
  if (statusEl) {
    statusEl.textContent = `Emberhold. Day ${world.day} of 7. Health ${Math.ceil(world.player.hp)}, hunger ${Math.ceil(world.player.hunger)}. ${screen}.`;
  }
}

// Screenshot mode: stage one deterministic frame and hold it.
const shotName = params.get('shot');
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  renderFrame(ctx, world, screen);
  document.title = `EMBERHOLD shot=${shotName} seed=${seed}`;
} else {
  requestAnimationFrame(frame);
}

window.__EMBERHOLD = { world, stageShot, restart, getScreen: () => screen };
