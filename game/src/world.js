// EMBERHOLD world simulation — pure logic, no DOM, so the same code runs in
// the browser loop, in the deterministic ?shot= scenes and in the Node
// autopilot proof. One fixed-step update: day-night clock, gathering,
// crafting, placed structures, fire fuel, hunger and health, and the
// ash-wolf AI (stalk, circle, lunge) that owns the night.

import { BIOMES, NODE_KINDS, RECIPES, TUNING, WORLD, FOOD_VALUES } from './config.js';
import { createRng } from './rng.js';

export const EVENT_CHOP = 1;
export const EVENT_PICKUP = 2;
export const EVENT_CRAFT = 4;
export const EVENT_HURT = 8;
export const EVENT_EAT = 16;
export const EVENT_HOWL = 32;
export const EVENT_WOLF_HIT = 64;
export const EVENT_FIRE = 128;
export const EVENT_WIN = 256;
export const EVENT_LOSE = 512;
export const EVENT_SWING = 1024;

const NODE_COUNT = { pine: 26, rock: 16, berry: 12, tidepool: 8, fiber: 18, flint: 9 };

export class World {
  constructor(seed) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.rng = createRng(this.seed);
    this.time = 0;                       // seconds lived, for sound pacing
    this.cycleT = TUNING.startFrac;      // position inside the day cycle, 0..1
    this.day = 1;
    this.over = null;                    // 'survived' | 'perished'
    this.perishReason = '';
    this.player = {
      x: 1240, y: 880, dir: 1, walk: 0, hp: 100, hunger: 82,
      action: null,                      // { tool, t } swing animation timer
      gatherTarget: null, gatherT: 0, hitCooldown: 0,
    };
    this.inv = { wood: 0, stone: 0, fiber: 0, berry: 2, fish: 0, flint: 0, cooked: 0, bandage: 0, rope: 0, plank: 0, beaconKit: 0 };
    this.tools = { spear: false, torch: false, axe: false, lantern: false };
    this.structures = [];                // { type:'campfire'|'shelter'|'snare', x, y, fuel, armed }
    this.wolves = [];
    this.beaconLit = false;
    this.beaconBuilt = false;
    this.stats = { gathered: 0, crafted: 0, wolvesDriven: 0, nightsSurvived: 0, cookedMeals: 0 };
    this.messages = [];
    this.events = 0;
    this.danger = 0;                     // 0..1, nearest wolf pressure
    this.howlTimer = 4;
    this.spawnNodes();
    this.say('Shipwrecked on the Ashen Coast. Survive 7 nights, light the beacon.');
  }

  say(text) {
    this.messages.push({ text, t: 5 });
    if (this.messages.length > 3) this.messages.shift();
  }

  spawnNodes() {
    this.nodes = [];
    for (const biome of BIOMES) {
      for (const kind of biome.nodes) {
        const wanted = Math.round((NODE_COUNT[kind] || 4) / 3);
        for (let i = 0; i < wanted; i += 1) {
          const x = biome.x + 40 + this.rng.next() * Math.max(60, biome.w - 80);
          const y = biome.y + 50 + this.rng.next() * Math.max(60, biome.h - 100);
          if (Math.hypot(x - this.player.x, y - this.player.y) < 90) continue;
          if (Math.hypot(x - TUNING.beaconX, y - TUNING.beaconY) < 110) continue;
          this.nodes.push({ kind, x, y, amount: NODE_KINDS[kind].amount, hitsLeft: NODE_KINDS[kind].hits, sway: this.rng.range(0, 6) });
        }
      }
    }
    // Guarantee a starter cluster near the wreck clearing whatever the seed.
    const fixed = [
      ['pine', 1080, 760], ['pine', 1150, 700], ['berry', 1330, 790],
      ['fiber', 1180, 960], ['rock', 1420, 1010], ['tidepool', 1250, 1330],
      ['flint', 1700, 420], ['pine', 760, 520], ['rock', 1960, 1180],
    ];
    for (const [kind, x, y] of fixed) {
      this.nodes.push({ kind, x, y, amount: NODE_KINDS[kind].amount, hitsLeft: NODE_KINDS[kind].hits, sway: this.rng.range(0, 6) });
    }
  }

  phase() {
    const t = this.cycleT;
    if (t < TUNING.dayFrac) return 'day';
    if (t < TUNING.duskFrac) return 'dusk';
    if (t < TUNING.dawnFrac) return 'night';
    return 'dawn';
  }

  isNight() { return this.phase() === 'night'; }

  nearestFire(x, y) {
    let best = null; let bestD = Infinity;
    for (const s of this.structures) {
      if (s.type !== 'campfire' || s.fuel <= 0) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return { fire: best, dist: bestD };
  }

  lightRadiusAt(x, y) {
    let radius = 0;
    const { fire, dist } = this.nearestFire(x, y);
    if (fire && dist < TUNING.fireLightRadius) radius = Math.max(radius, TUNING.fireLightRadius - dist);
    const p = this.player;
    if (Math.hypot(p.x - x, p.y - y) < 4) {
      if (this.tools.lantern) radius = Math.max(radius, 150);
      else if (this.tools.torch) radius = Math.max(radius, TUNING.torchLightRadius);
    }
    if (this.beaconLit && Math.hypot(TUNING.beaconX - x, TUNING.beaconY - y) < 260) radius = Math.max(radius, 200);
    return radius;
  }

  playerLightRadius() {
    if (this.tools.lantern) return 150;
    if (this.tools.torch) return TUNING.torchLightRadius;
    return 0;
  }

  nearestNode(x, y, range) {
    let best = null; let bestD = range;
    for (const n of this.nodes) {
      if (n.amount <= 0) continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  nearestStructure(x, y, type, range) {
    let best = null; let bestD = range;
    for (const s of this.structures) {
      if (s.type !== type) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  canAfford(recipe) {
    return Object.entries(recipe.cost).every(([item, n]) => (this.inv[item] || 0) >= n);
  }

  craft(recipeId) {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe || this.over) return false;
    if (recipe.tool && this.tools[recipe.tool]) { this.say(`You already carry a ${recipe.name.toLowerCase()}.`); return false; }
    if (recipe.needsFire) {
      const { fire, dist } = this.nearestFire(this.player.x, this.player.y);
      if (!fire || dist > 90) { this.say('Cooking needs a lit campfire beside you.'); return false; }
    }
    if (!this.canAfford(recipe)) { this.say(`Not enough for ${recipe.name}.`); return false; }
    for (const [item, n] of Object.entries(recipe.cost)) this.inv[item] -= n;
    if (recipe.place) {
      const spot = { type: recipe.id, x: this.player.x + this.player.dir * 34, y: this.player.y + 16, fuel: recipe.id === 'campfire' ? 65 : 0, armed: recipe.id === 'snare' };
      this.structures.push(spot);
      if (recipe.id === 'campfire') this.events |= EVENT_FIRE;
    } else if (recipe.tool) {
      this.tools[recipe.tool] = true;
    } else if (recipe.item) {
      this.inv[recipe.item] = (this.inv[recipe.item] || 0) + 1;
      if (recipe.id === 'cooked') this.stats.cookedMeals += 1;
    }
    this.stats.crafted += 1;
    this.events |= EVENT_CRAFT;
    this.say(`Crafted: ${recipe.name}.`);
    return true;
  }

  eatBest() {
    const order = ['cooked', 'berry', 'fish'];
    for (const item of order) {
      if ((this.inv[item] || 0) > 0) {
        this.inv[item] -= 1;
        this.player.hunger = Math.min(100, this.player.hunger + FOOD_VALUES[item]);
        this.events |= EVENT_EAT;
        this.say(item === 'cooked' ? 'Hot cooked fish. Hunger eases.' : item === 'berry' ? 'Tart emberberries.' : 'Raw fish — better than nothing.');
        return true;
      }
    }
    this.say('Nothing to eat. Gather berries or fish.');
    return false;
  }

  useBandage() {
    if ((this.inv.bandage || 0) <= 0) { this.say('No bandage. Craft one from fiber.'); return false; }
    if (this.player.hp >= 100) { this.say('Health is already full.'); return false; }
    this.inv.bandage -= 1;
    this.player.hp = Math.min(100, this.player.hp + 30);
    this.events |= EVENT_PICKUP;
    this.say('Bandaged. +30 health.');
    return true;
  }

  tryBeacon() {
    const d = Math.hypot(TUNING.beaconX - this.player.x, TUNING.beaconY - this.player.y);
    if (d > 110) return false;
    if (this.beaconLit) return true;
    if (!this.beaconBuilt) {
      if ((this.inv.beaconKit || 0) > 0 && (this.inv.rope || 0) > 0 && (this.inv.plank || 0) > 0) {
        this.inv.beaconKit -= 1; this.inv.rope -= 1; this.inv.plank -= 1;
        this.beaconBuilt = true;
        this.say('The beacon is raised. Light it!');
        this.events |= EVENT_CRAFT;
        return true;
      }
      this.say('The beacon needs a beacon kit, a rope and a plank.');
      return false;
    }
    this.beaconLit = true;
    this.over = 'survived';
    this.events |= EVENT_WIN;
    return true;
  }

  sleep() {
    const shelter = this.nearestStructure(this.player.x, this.player.y, 'shelter', 80);
    if (!shelter) return false;
    // Sleeping is a night trade: at full health in broad daylight the
    // keeper works instead — the choice only exists once dusk falls or
    // the body is failing.
    if (this.phase() === 'day' && this.player.hp >= 50) {
      this.say('Too light to sleep. Gather while the sun is up.');
      return false;
    }
    // Sleep trades the night away: dawn comes, health returns, hunger bites.
    this.cycleT = 0.02;
    this.day += 1;
    this.stats.nightsSurvived += 1;
    this.player.hp = Math.min(100, this.player.hp + TUNING.sleepHeal);
    this.player.hunger = Math.max(1, this.player.hunger - 14);
    this.wolves = [];
    for (const n of this.nodes) if (n.amount <= 0 && this.rng.chance(0.7)) { n.amount = NODE_KINDS[n.kind].amount; n.hitsLeft = NODE_KINDS[n.kind].hits; }
    this.say(`You sleep. Dawn of day ${this.day} — ${Math.max(0, TUNING.nightsToWin - this.stats.nightsSurvived)} nights to go.`);
    this.events |= EVENT_PICKUP;
    return true;
  }

  spawnWolves() {
    const wanted = Math.min(2 + this.day, 7);
    while (this.wolves.length < wanted) {
      const side = this.rng.int(0, 3);
      const spots = [
        { x: 1980, y: 420 }, { x: 420, y: 260 }, { x: 2100, y: 1150 }, { x: 300, y: 1250 },
      ];
      const s = spots[side];
      this.wolves.push({
        x: s.x + this.rng.range(-60, 60), y: s.y + this.rng.range(-60, 60),
        hp: this.day >= 4 ? 3 : 2, state: 'stalk', angle: this.rng.range(0, Math.PI * 2),
        dir: 1, hitCooldown: 0, lungeT: 0, circleDir: this.rng.chance(0.5) ? 1 : -1,
      });
    }
  }

  updateWolves(dt) {
    if (!this.isNight() && this.phase() !== 'dusk') {
      // Wolves melt back to the ashfield at dawn.
      this.wolves = this.wolves.filter((w) => this.phase() === 'dawn');
      this.danger = Math.max(0, this.danger - dt * 0.5);
      return;
    }
    if (this.isNight() || this.phase() === 'dusk') this.spawnWolves();
    const p = this.player;
    let nearest = Infinity;
    const survivors = [];
    for (const w of this.wolves) {
      const dx = p.x - w.x; const dy = p.y - w.y;
      const dist = Math.hypot(dx, dy) || 1;
      nearest = Math.min(nearest, dist);
      w.dir = dx >= 0 ? 1 : -1;
      if (w.hitCooldown > 0) w.hitCooldown -= dt;
      // Snares: a placed trap answers one wolf for free.
      let caught = false;
      for (const s of this.structures) {
        if (s.type === 'snare' && s.armed && Math.hypot(s.x - w.x, s.y - w.y) < 26) {
          s.armed = false; caught = true; this.stats.wolvesDriven += 1;
          this.say('A snare snaps shut on a wolf!');
          this.events |= EVENT_WOLF_HIT;
          break;
        }
      }
      if (caught) continue;
      const lit = this.lightRadiusAt(w.x, w.y);
      const nearFire = lit > 30;
      let speed = 0;
      if (w.state === 'stalk') {
        speed = 96;
        if (dist < 200) w.state = 'circle';
        if (!nearFire && dist < 130) { w.state = 'lunge'; w.lungeT = 0.55; }
      } else if (w.state === 'circle') {
        // Circle the light at its edge, waiting for the fire to die.
        const targetR = nearFire ? 165 : 90;
        w.angle += dt * 0.9 * w.circleDir;
        const tx = p.x + Math.cos(w.angle) * targetR;
        const ty = p.y + Math.sin(w.angle) * targetR;
        const mx = tx - w.x; const my = ty - w.y;
        const md = Math.hypot(mx, my) || 1;
        speed = 120;
        w.x += (mx / md) * Math.min(speed * dt, md);
        w.y += (my / md) * Math.min(speed * dt, md);
        if (!nearFire && dist < 120 && w.hitCooldown <= 0) { w.state = 'lunge'; w.lungeT = 0.5; }
        else if (dist > 300) w.state = 'stalk';
        survivors.push(w);
        continue;
      } else if (w.state === 'lunge') {
        speed = 218;
        w.lungeT -= dt;
        if (w.lungeT <= 0) { w.state = 'circle'; w.hitCooldown = 0.8; }
      }
      if (w.state !== 'circle') {
        w.x += (dx / dist) * speed * dt;
        w.y += (dy / dist) * speed * dt;
      }
      // Contact: teeth.
      if (dist < 30 && w.hitCooldown <= 0 && p.hitCooldown <= 0) {
        p.hp -= TUNING.wolfContactDamage;
        p.hitCooldown = TUNING.wolfHitCooldown;
        w.hitCooldown = 1.1;
        w.state = 'circle';
        this.events |= EVENT_HURT;
        this.say('Wolf bite! Drive it off with a spear (Space).');
      }
      survivors.push(w);
    }
    this.wolves = survivors;
    this.danger = nearest === Infinity ? 0 : Math.max(0, Math.min(1, 1 - nearest / 460));
    if (this.wolves.length > 0) {
      this.howlTimer -= dt;
      if (this.howlTimer <= 0) { this.events |= EVENT_HOWL; this.howlTimer = this.rng.range(5, 9); }
    }
  }

  attack() {
    const p = this.player;
    if (!this.tools.spear) { this.say('No spear. Craft one: stone + wood + fiber.'); return; }
    p.action = { tool: 'spear', t: 0.28 };
    this.events |= EVENT_SWING;
    for (const w of this.wolves) {
      const d = Math.hypot(w.x - p.x, w.y - p.y);
      if (d < TUNING.spearRange) {
        w.hp -= TUNING.spearDamage;
        w.x += (w.x - p.x) * 0.35; w.y += (w.y - p.y) * 0.35;
        w.state = 'circle'; w.hitCooldown = 0.7;
        this.events |= EVENT_WOLF_HIT;
        if (w.hp <= 0) {
          w.dead = true;
          this.stats.wolvesDriven += 1;
          this.say('Wolf driven off into the ash!');
        } else {
          this.say('Spear strikes the wolf!');
        }
      }
    }
    this.wolves = this.wolves.filter((w) => !w.dead);
  }

  // cmd: { moveX, moveY, interact, attack, eat, bandage, craftId, feedFire }
  step(dt, cmd) {
    this.events = 0;
    if (this.over) return this.events;
    this.time += dt;
    const p = this.player;

    // Clock: a dawn crossing ends the night.
    const before = this.cycleT;
    this.cycleT += dt / TUNING.cycleSeconds;
    if (this.cycleT >= 1) {
      this.cycleT -= 1;
      this.day += 1;
      this.stats.nightsSurvived += 1;
      for (const n of this.nodes) if (n.amount <= 0 && this.rng.chance(0.6)) { n.amount = NODE_KINDS[n.kind].amount; n.hitsLeft = NODE_KINDS[n.kind].hits; }
      this.say(`Dawn of day ${this.day}. You survived the night.`);
    }

    // Movement with world-edge collision.
    if (cmd.moveX || cmd.moveY) {
      p.x = Math.max(24, Math.min(WORLD.width - 24, p.x + cmd.moveX * TUNING.playerSpeed * dt));
      p.y = Math.max(30, Math.min(WORLD.height - 18, p.y + cmd.moveY * TUNING.playerSpeed * dt));
      if (cmd.moveX) p.dir = cmd.moveX > 0 ? 1 : -1;
      p.walk += dt * 9;
    }
    if (p.action) { p.action.t -= dt; if (p.action.t <= 0) p.action = null; }
    if (p.hitCooldown > 0) p.hitCooldown -= dt;

    // Gathering: hold position near a node and work it.
    const node = this.nearestNode(p.x, p.y, TUNING.gatherRange);
    if (cmd.interact && node) {
      p.gatherTarget = node;
      p.gatherT += dt * (this.tools.axe ? 2 : 1);
      p.action = { tool: this.tools.axe || node.kind === 'pine' || node.kind === 'rock' ? 'axe' : 'spear', t: 0.2 };
      if (node.kind === 'pine') this.events |= EVENT_CHOP;
      const need = TUNING.gatherSeconds;
      if (p.gatherT >= need) {
        p.gatherT = 0;
        node.hitsLeft -= 1;
        if (node.hitsLeft <= 0) {
          node.amount -= 1;
          node.hitsLeft = NODE_KINDS[node.kind].hits;
          const item = NODE_KINDS[node.kind].item;
          this.inv[item] = (this.inv[item] || 0) + NODE_KINDS[node.kind].amount;
          this.stats.gathered += NODE_KINDS[node.kind].amount;
          this.events |= EVENT_PICKUP;
          this.say(`+${NODE_KINDS[node.kind].amount} ${item} from ${NODE_KINDS[node.kind].label}.`);
        }
      }
    } else {
      p.gatherT = 0; p.gatherTarget = null;
      if (cmd.interact) {
        // Context interact, in the order a player means it: the beacon,
        // then feeding a low fire beside you, then sleeping in a shelter.
        if (!this.tryBeacon()) {
          const nearFire = this.nearestStructure(p.x, p.y, 'campfire', 80);
          if (nearFire && nearFire.fuel < 60 && (this.inv.wood || 0) > 0) {
            this.inv.wood -= 1;
            nearFire.fuel = Math.min(TUNING.fireFuelMax, nearFire.fuel + 45);
            this.events |= EVENT_FIRE;
            this.say('You feed the fire with wood.');
          } else {
            this.sleep();
          }
        }
      }
    }

    if (cmd.attack) this.attack();
    if (cmd.eat) this.eatBest();
    if (cmd.bandage) this.useBandage();
    if (cmd.craftId) this.craft(cmd.craftId);

    // Fire fuel burns down; a dead fire at night is an invitation.
    for (const s of this.structures) {
      if (s.type === 'campfire' && s.fuel > 0) {
        s.fuel = Math.max(0, s.fuel - TUNING.fireFuelPerSecond * dt * (this.isNight() ? 1.25 : 0.6));
      }
    }

    // Hunger always drains; starving costs health.
    p.hunger = Math.max(0, p.hunger - TUNING.hungerPerSecond * dt);
    if (p.hunger <= 0) {
      p.hp -= TUNING.starvePerSecond * dt;
      if (this.rng.chance(dt * 0.2)) this.say('Starving — eat something, anything.');
    }

    this.updateWolves(dt);

    for (const m of this.messages) m.t -= dt;
    this.messages = this.messages.filter((m) => m.t > 0);

    if (p.hp <= 0) {
      p.hp = 0;
      this.over = 'perished';
      this.perishReason = this.danger > 0.3 ? 'Taken by the ash-wolves' : 'Starved on the Ashen Coast';
      this.events |= EVENT_LOSE;
    }
    // Surviving the seventh night at dawn also wins if the beacon is lit;
    // the beacon itself ends the game the moment it catches (tryBeacon).
    void before;
    return this.events;
  }
}
