// Autopilot proof for EMBERHOLD — runs the real World simulation headless
// in Node with a deterministic scripted pilot and asserts the game can be
// played through: the pilot gathers, crafts a campfire + shelter + spear,
// survives a full night by the fire, then works the long game (plank, rope,
// beacon kit) and lights the beacon for the SURVIVED ending. A second,
// passive run walks into the night with nothing and asserts the PERISHED
// ending. Run: node tools/autopilot-proof.mjs — exits 1 on any failure.

import { World } from '../game/src/world.js';
import { autopilotPrepare } from '../game/src/shots.js';
import { TUNING } from '../game/src/config.js';

const DT = 1 / 60;
let failures = 0;
function check(label, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

function toward(world, tx, ty, extra = {}) {
  const p = world.player;
  const dx = tx - p.x; const dy = ty - p.y;
  if (Math.hypot(dx, dy) < 14) return { moveX: 0, moveY: 0, ...extra };
  return {
    moveX: Math.abs(dx) > 6 ? Math.sign(dx) : 0,
    moveY: Math.abs(dy) > 6 ? Math.sign(dy) : 0,
    ...extra,
  };
}

function runFor(world, seconds, makeCmd) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps && !world.over; i += 1) world.step(DT, makeCmd(world, i));
}

function nearestLiveNode(world, kind) {
  let best = null; let bestD = Infinity;
  for (const n of world.nodes) {
    if (n.kind !== kind || n.amount <= 0) continue;
    const d = Math.hypot(n.x - world.player.x, n.y - world.player.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

// Gather until the satchel holds `want` of the node's item (or time out).
function gatherKind(world, kind, item, want, budgetSeconds = 90) {
  let spent = 0;
  while ((world.inv[item] || 0) < want && spent < budgetSeconds && !world.over) {
    const node = nearestLiveNode(world, kind);
    if (!node) { runFor(world, 2, () => ({})); spent += 2; continue; }
    runFor(world, 1.2, (w) => toward(w, node.x, node.y));
    spent += 1.2;
    const before = world.inv[item] || 0;
    runFor(world, 3.4, (w) => toward(w, node.x, node.y, { interact: true }));
    spent += 3.4;
    if ((world.inv[item] || 0) === before && world.phase() === 'day') {
      // Node may be exhausted mid-swing; move on next iteration.
    }
    if (world.player.hunger < 30) world.step(DT, { eat: true });
  }
  return (world.inv[item] || 0) >= want;
}

function campfireOf(world) {
  return world.structures.find((s) => s.type === 'campfire');
}

// One night watch: stand in the firelight, feed the fire when it gutters,
// eat when hungry, spear anything that lunges.
function surviveNight(world, maxSeconds = 200) {
  const startNights = world.stats.nightsSurvived;
  let spent = 0;
  while (spent < maxSeconds && !world.over) {
    if (world.stats.nightsSurvived > startNights || world.phase() === 'day') return true;
    const fire = campfireOf(world);
    const anchor = fire || world.player;
    runFor(world, 0.5, (w) => {
      const cmd = toward(w, anchor.x - 20, anchor.y - 6);
      const wolf = w.wolves[0];
      if (wolf && Math.hypot(wolf.x - w.player.x, wolf.y - w.player.y) < TUNING.spearRange - 6) cmd.attack = true;
      return cmd;
    });
    spent += 0.5;
    if (fire && fire.fuel < 26 && (world.inv.wood || 0) > 0) {
      runFor(world, 0.4, (w) => toward(w, fire.x, fire.y, { interact: true }));
      spent += 0.4;
    }
    if (world.player.hunger < 34) { world.step(DT, { eat: true }); }
  }
  return world.stats.nightsSurvived > startNights && !world.over;
}

// ---- Run 1: the full winning game -------------------------------------
const world = new World(7);
autopilotPrepare(world);
check('prepare crafts a campfire', world.structures.some((s) => s.type === 'campfire'), `structures=${world.structures.map((s) => s.type).join(',')}`);
check('prepare crafts a shelter', world.structures.some((s) => s.type === 'shelter'));
check('prepare crafts a spear', world.tools.spear === true);
check('prepare gathered resources', world.stats.gathered >= 10, `gathered=${world.stats.gathered}`);

// Fast-forward to dusk of day 1 by idling at camp, then live the night.
runFor(world, (TUNING.duskFrac - world.cycleT + 1) % 1 * TUNING.cycleSeconds - 4, () => ({}));
check('reached nightfall alive', !world.over && (world.phase() === 'night' || world.phase() === 'dusk'), `phase=${world.phase()}`);
check('wolves came out at night', (() => { runFor(world, 6, () => ({})); return world.wolves.length > 0; })(), `wolves=${world.wolves.length}`);
check('survived night 1 by the fire', surviveNight(world), `hp=${Math.ceil(world.player.hp)} nights=${world.stats.nightsSurvived}`);

// The long game: stock for plank (5 wood), rope (3 fiber), beacon kit
// (6 wood, 4 stone, 2 flint) — gathering by day, sheltering by night.
let guard = 0;
while (!world.over && world.day <= 9 && guard < 40) {
  guard += 1;
  if (world.isNight()) { surviveNight(world); continue; }
  if (world.phase() === 'dusk') { runFor(world, 3, (w) => toward(w, campfireOf(w)?.x || 1240, campfireOf(w)?.y || 880)); continue; }
  gatherKind(world, 'flint', 'flint', 2, 60);
  gatherKind(world, 'pine', 'wood', 11, 60);
  gatherKind(world, 'rock', 'stone', 4, 60);
  gatherKind(world, 'fiber', 'fiber', 3, 60);
  if ((world.inv.wood || 0) >= 11 && (world.inv.stone || 0) >= 4 && (world.inv.flint || 0) >= 2 && (world.inv.fiber || 0) >= 3) break;
  if (world.player.hunger < 30) world.step(DT, { eat: true });
}
check('stocked for the beacon', (world.inv.flint || 0) >= 2 && (world.inv.wood || 0) >= 11, `inv=${JSON.stringify(world.inv)} day=${world.day}`);
world.step(DT, { craftId: 'plank' });
world.step(DT, { craftId: 'rope' });
world.step(DT, { craftId: 'beaconKit' });
check('crafted plank, rope and beacon kit', (world.inv.plank || 0) > 0 && (world.inv.rope || 0) > 0 && (world.inv.beaconKit || 0) > 0, `inv=${JSON.stringify(world.inv)}`);
runFor(world, 30, (w) => toward(w, TUNING.beaconX - 40, TUNING.beaconY + 60));
world.step(DT, { interact: true });
check('beacon raised on Signal Cliff', world.beaconBuilt === true);
world.step(DT, { interact: true });
check('SURVIVED ending reached', world.over === 'survived', `over=${world.over}`);

// ---- Run 2: the losing game --------------------------------------------
const doomed = new World(7);
doomed.cycleT = 0.7; // straight into the night, no fire, no spear, no food
doomed.player.hunger = 12;
runFor(doomed, 240, () => ({}));
check('PERISHED ending reached', doomed.over === 'perished', `over=${doomed.over} reason="${doomed.perishReason}" hp=${Math.ceil(doomed.player.hp)}`);

console.log(failures === 0 ? 'PROOF OK — gather, craft, survive, both endings.' : `PROOF FAILED (${failures})`);
process.exit(failures === 0 ? 0 : 1);
