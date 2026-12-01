// EMBERHOLD renderer: the world, the light, and the HUD. The camera follows
// the keeper and always shows the nearest wolf before it arrives. Night is
// a real darkness layer with holes of light punched around fires, the
// keeper's torch or lantern, and the beacon — so the campfire ring the
// wolves circle is something you see, not something you are told.
// The HUD is one strip across the top in the same palette as the world:
// hearts, hunger bar, a day/night dial, the night counter, inventory
// slots, the fire meter and a red DANGER meter for the nearest wolf.

import { BIOMES, ITEM_NAMES, PALETTE, RECIPES, TUNING, VIEW, WORLD } from './config.js';
import { tileHash } from './rng.js';
import {
  drawBeaconSite, drawBerryBush, drawCampfire, drawFiberGrass, drawFlint,
  drawItemIcon, drawKeeper, drawKeeperTool, drawPine, drawRock, drawShelter,
  drawSnare, drawTidepool, drawWolf,
} from './sprites.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SURVIVED = 'survived';
export const SCREEN_PERISHED = 'perished';

const INVENTORY_ORDER = ['wood', 'stone', 'fiber', 'berry', 'fish', 'flint', 'cooked', 'bandage', 'rope', 'plank', 'beaconKit'];

export function phaseLight(world) {
  // 0 = full day, 1 = full night; smooth through dusk and dawn.
  const t = world.cycleT;
  if (t < TUNING.dayFrac) return 0;
  if (t < TUNING.duskFrac) return (t - TUNING.dayFrac) / (TUNING.duskFrac - TUNING.dayFrac) * 0.85;
  if (t < TUNING.dawnFrac) return 1;
  return 1 - (t - TUNING.dawnFrac) / (1 - TUNING.dawnFrac);
}

export function cameraFor(world) {
  const p = world.player;
  return {
    x: Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2)),
  };
}

function drawGround(ctx, cam, world) {
  // A base ash tone under everything first: the biome zones do not tile
  // the whole coast, and the seams between them are ash flats, not void.
  ctx.fillStyle = '#6f675c';
  ctx.fillRect(-cam.x, -cam.y, WORLD.width, WORLD.height);
  for (const biome of BIOMES) {
    ctx.fillStyle = biome.ground;
    ctx.fillRect(biome.x - cam.x, biome.y - cam.y, biome.w, biome.h);
  }
  // Deterministic speckle so each biome has a texture of its own.
  const tile = 46;
  const x0 = Math.floor(cam.x / tile); const x1 = Math.floor((cam.x + VIEW.width) / tile);
  const y0 = Math.floor(cam.y / tile); const y1 = Math.floor((cam.y + VIEW.height) / tile);
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const h = tileHash(tx, ty);
      if (h < 0.45) continue;
      const wx = tx * tile + h * 30; const wy = ty * tile + (h * 57) % 30;
      const biome = BIOMES.find((b) => wx >= b.x && wx < b.x + b.w && wy >= b.y && wy < b.y + b.h);
      ctx.fillStyle = biome ? biome.groundAlt : PALETTE.ashDark;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(wx - cam.x, wy - cam.y, 9, 5);
      ctx.globalAlpha = 1;
    }
  }
  // The sea along the south edge and the cliff face in the north-east.
  ctx.fillStyle = PALETTE.water;
  ctx.fillRect(-cam.x, WORLD.height - 26 - cam.y, WORLD.width, 26);
  ctx.fillStyle = PALETTE.waterLight;
  for (let x = 0; x < WORLD.width; x += 90) {
    ctx.fillRect(x - cam.x + ((world.time * 12 + x) % 30), WORLD.height - 20 - cam.y, 34, 3);
  }
  ctx.fillStyle = PALETTE.basalt;
  ctx.fillRect(1760 - cam.x, -cam.y, 640, 26);
}

function drawNode(ctx, node, cam, t) {
  const x = node.x - cam.x; const y = node.y - cam.y;
  if (x < -70 || y < -80 || x > VIEW.width + 70 || y > VIEW.height + 80) return;
  const dim = node.amount <= 0;
  ctx.save();
  if (dim) ctx.globalAlpha = 0.35;
  if (node.kind === 'pine') drawPine(ctx, x, y, 1.05, Math.sin(t * 1.3 + node.sway) * 1.4);
  else if (node.kind === 'rock') drawRock(ctx, x, y, 1.1);
  else if (node.kind === 'berry') drawBerryBush(ctx, x, y, node.amount > 0, t);
  else if (node.kind === 'tidepool') drawTidepool(ctx, x, y, node.amount > 0, t);
  else if (node.kind === 'fiber') drawFiberGrass(ctx, x, y, t);
  else if (node.kind === 'flint') drawFlint(ctx, x, y);
  ctx.restore();
}

function drawWorld(ctx, world) {
  const cam = cameraFor(world);
  const t = world.time;
  drawGround(ctx, cam, world);
  drawBeaconSite(ctx, TUNING.beaconX - cam.x, TUNING.beaconY - cam.y, world.beaconLit, t);
  // Biome name signs at the heart of each zone.
  ctx.font = '600 15px Georgia, serif';
  ctx.textAlign = 'center';
  for (const biome of BIOMES) {
    const lx = biome.x + biome.w / 2 - cam.x; const ly = biome.y + 34 - cam.y;
    if (lx < -100 || ly < -20 || lx > VIEW.width + 100 || ly > VIEW.height + 20) continue;
    ctx.fillStyle = 'rgba(10,8,6,0.45)';
    ctx.fillText(biome.name.toUpperCase(), lx + 1, ly + 1);
    ctx.fillStyle = 'rgba(243,234,216,0.75)';
    ctx.fillText(biome.name.toUpperCase(), lx, ly);
  }
  for (const node of world.nodes) drawNode(ctx, node, cam, t);
  for (const s of world.structures) {
    const x = s.x - cam.x; const y = s.y - cam.y;
    if (s.type === 'campfire') drawCampfire(ctx, x, y, s.fuel > 0, t, Math.sin(t * 13 + s.x) * 0.5 + Math.sin(t * 29) * 0.5);
    else if (s.type === 'shelter') drawShelter(ctx, x, y);
    else if (s.type === 'snare') drawSnare(ctx, x, y, s.armed);
  }
  for (const w of world.wolves) drawWolf(ctx, w.x - cam.x, w.y - cam.y, w.dir, w.state, t + w.x * 0.01);
  const p = world.player;
  const px = p.x - cam.x; const py = p.y - cam.y;
  if (p.hitCooldown > 0.4) { ctx.save(); ctx.globalAlpha = 0.65; }
  drawKeeper(ctx, px, py, p.dir, p.walk, p.action);
  if (p.hitCooldown > 0.4) ctx.restore();
  drawKeeperTool(ctx, px, py, p.dir, p.action);
  // Gather progress ring over the keeper's head.
  if (p.gatherTarget && p.gatherT > 0) {
    ctx.strokeStyle = PALETTE.emberBright; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(px, py - 44, 12, -Math.PI / 2, -Math.PI / 2 + Math.min(1, p.gatherT / TUNING.gatherSeconds) * Math.PI * 2);
    ctx.stroke();
  }
  drawLighting(ctx, world, cam);
  return cam;
}

function drawLighting(ctx, world, cam) {
  const dark = phaseLight(world);
  if (dark <= 0.02) return;
  ctx.save();
  ctx.fillStyle = `rgba(8,10,32,${0.25 + dark * 0.55})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Light is drawn additively over the dark: a warm glow at every lit
  // fire, at the keeper's own light, and at the beacon.
  ctx.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, colour, alpha) => {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, colour.replace('A', String(alpha)));
    g.addColorStop(1, colour.replace('A', '0'));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const s of world.structures) {
    if (s.type === 'campfire' && s.fuel > 0) glow(s.x - cam.x, s.y - cam.y - 8, TUNING.fireLightRadius, 'rgba(255,150,50,A)', 0.34 * dark + 0.1);
  }
  const p = world.player;
  const pr = world.playerLightRadius();
  if (pr > 0) glow(p.x - cam.x, p.y - cam.y - 6, pr, 'rgba(255,170,70,A)', 0.30 * dark + 0.08);
  if (world.beaconLit) glow(TUNING.beaconX - cam.x, TUNING.beaconY - cam.y - 60, 340, 'rgba(255,190,90,A)', 0.5);
  ctx.restore();
  // Wolf eyes stay visible through the dark — drawn again on top.
  for (const w of world.wolves) {
    const x = w.x - cam.x; const y = w.y - cam.y;
    if (x < -30 || y < -30 || x > VIEW.width + 30 || y > VIEW.height + 30) continue;
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.globalAlpha = 0.55 + dark * 0.45;
    ctx.beginPath(); ctx.arc(x + 20 * w.dir, y - 6, 3.0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 25 * w.dir, y - 5, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawHeart(ctx, x, y, filled) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = filled ? PALETTE.heartRed : 'rgba(120,110,100,0.5)';
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-11, -4, -6, -13, 0, -7);
  ctx.bezierCurveTo(6, -13, 11, -4, 0, 6);
  ctx.fill();
  ctx.restore();
}

export function drawHUD(ctx, world) {
  const p = world.player;
  ctx.fillStyle = PALETTE.uiPanel;
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.fillStyle = PALETTE.uiEdge;
  ctx.fillRect(0, 64, VIEW.width, 2);
  // Hearts: five, each worth 20 health.
  for (let i = 0; i < 5; i += 1) drawHeart(ctx, 26 + i * 27, 30, p.hp > i * 20 + 4);
  ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.textMain;
  ctx.fillText(`${Math.ceil(p.hp)} HP`, 162, 36);
  // Hunger bar.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(226, 20, 150, 16);
  ctx.fillStyle = p.hunger < 25 ? PALETTE.dangerRed : PALETTE.hungerGold;
  ctx.fillRect(228, 22, 146 * Math.max(0, p.hunger) / 100, 12);
  ctx.fillStyle = PALETTE.textMain;
  ctx.fillText('HUNGER', 226, 52);
  if (p.hunger < 25) {
    ctx.fillStyle = PALETTE.dangerRed;
    ctx.fillText('EAT! (F)', 330, 52);
  }
  // Day / night dial: a small sun-moon wheel plus the night counter.
  const cx = 452; const cy = 30;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.fill();
  const ang = world.cycleT * Math.PI * 2 - Math.PI / 2;
  const isDay = phaseLight(world) < 0.5;
  ctx.fillStyle = isDay ? PALETTE.emberBright : '#cfd6ff';
  ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * 11, cy + Math.sin(ang) * 11, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`Night ${Math.min(world.day, TUNING.nightsToWin)}/${TUNING.nightsToWin}`, 484, 30);
  ctx.font = '600 12px Georgia, serif';
  ctx.fillStyle = PALETTE.textDim;
  const phaseNames = { day: 'DAY — gather & build', dusk: 'DUSK — light the fire', night: 'NIGHT — wolves hunt', dawn: 'DAWN' };
  ctx.fillText(phaseNames[world.phase()], 484, 50);
  // Inventory slots.
  let sx = 646;
  ctx.font = '700 12px Georgia, serif';
  for (const item of INVENTORY_ORDER) {
    const n = world.inv[item] || 0;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx, 12, 36, 36);
    ctx.strokeStyle = n > 0 ? PALETTE.uiEdge : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx, 12, 36, 36);
    if (n > 0) {
      drawItemIcon(ctx, item, sx + 18, 26, 20);
      ctx.fillStyle = PALETTE.textMain;
      ctx.textAlign = 'right';
      ctx.fillText(String(n), sx + 33, 44);
      ctx.textAlign = 'left';
    }
    sx += 39;
  }
  // Fire meter + DANGER meter on the right of the strip.
  const { fire } = world.nearestFire(p.x, p.y);
  const fuel = fire ? fire.fuel : 0;
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '600 12px Georgia, serif';
  ctx.fillText('FIRE', VIEW.width - 180, 24);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(VIEW.width - 112, 12, 100, 13);
  ctx.fillStyle = PALETTE.ember;
  ctx.fillRect(VIEW.width - 110, 14, 96 * fuel / 100, 9);
  ctx.fillStyle = world.danger > 0.45 ? PALETTE.dangerRed : PALETTE.textDim;
  ctx.fillText('DANGER', VIEW.width - 180, 48);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(VIEW.width - 112, 36, 100, 13);
  ctx.fillStyle = PALETTE.dangerRed;
  ctx.fillRect(VIEW.width - 110, 38, 96 * world.danger, 9);
  // Tools carried.
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = '600 12px Georgia, serif';
  const tools = Object.entries(world.tools).filter(([, v]) => v).map(([k]) => k.toUpperCase());
  if (tools.length) ctx.fillText(`Tools: ${tools.join(' · ')}`, 16, 84);
}

export function drawCraftBar(ctx, world) {
  // The bottom craft bar: twelve recipes, green when affordable, with the
  // key that builds each. Mouse clicks land here too (see main.js).
  const w = 100; const h = 54; const gap = 4;
  const total = RECIPES.length * (w + gap) - gap;
  let x = (VIEW.width - total) / 2;
  const y = VIEW.height - h - 10;
  ctx.font = '600 10.5px Georgia, serif';
  for (const recipe of RECIPES) {
    const afford = world.canAfford(recipe);
    const owned = recipe.tool && world.tools[recipe.tool];
    ctx.fillStyle = PALETTE.uiPanel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = owned ? PALETTE.pineLight : afford ? PALETTE.uiEdge : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = afford && !owned ? 2 : 1;
    ctx.strokeRect(x, y, w, h);
    drawItemIcon(ctx, recipe.id, x + 13, y + 20, 18);
    ctx.fillStyle = owned ? PALETTE.pineLight : afford ? PALETTE.textMain : PALETTE.textDim;
    ctx.textAlign = 'left';
    ctx.fillText(recipe.name, x + 24, y + 18);
    ctx.fillStyle = PALETTE.textDim;
    const cost = Object.entries(recipe.cost).map(([k, v]) => `${v}${ITEM_NAMES[k][0]}`).join(' ');
    ctx.fillText(owned ? 'carried' : cost, x + 24, y + 33);
    ctx.fillStyle = afford && !owned ? PALETTE.emberBright : PALETTE.textDim;
    ctx.fillText(`[${recipe.key}]`, x + 24, y + 47);
    recipe._box = { x, y, w, h };
    x += w + gap;
  }
  // Context prompt + messages above the bar.
  ctx.textAlign = 'center';
  ctx.font = '600 15px Georgia, serif';
  const prompt = contextPrompt(world);
  if (prompt) {
    ctx.fillStyle = 'rgba(10,8,6,0.6)';
    ctx.fillText(prompt, VIEW.width / 2 + 1, y - 33);
    ctx.fillStyle = PALETTE.emberBright;
    ctx.fillText(prompt, VIEW.width / 2, y - 34);
  }
  ctx.font = '600 14px Georgia, serif';
  world.messages.forEach((m, i) => {
    ctx.globalAlpha = Math.min(1, m.t);
    ctx.fillStyle = PALETTE.textMain;
    ctx.fillText(m.text, VIEW.width / 2, y - 62 - i * 20);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function contextPrompt(world) {
  const p = world.player;
  if (Math.hypot(TUNING.beaconX - p.x, TUNING.beaconY - p.y) < 110) {
    return world.beaconBuilt ? 'E — LIGHT THE BEACON' : 'E — raise the beacon (kit + rope + plank)';
  }
  const node = world.nearestNode(p.x, p.y, TUNING.gatherRange);
  if (node) return `Hold E — gather from the ${node.kind}`;
  if (world.nearestStructure(p.x, p.y, 'shelter', 80)) return 'E — sleep until dawn (+health)';
  const deadFire = world.nearestStructure(p.x, p.y, 'campfire', 80);
  if (deadFire) return 'E — feed the fire (1 wood)';
  return '';
}

export function drawTitle(ctx, world) {
  drawWorld(ctx, world);
  ctx.fillStyle = 'rgba(10,8,20,0.16)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.emberBright;
  ctx.font = '900 96px Georgia, serif';
  ctx.fillText('EMBERHOLD', VIEW.width / 2, 218);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = '600 26px Georgia, serif';
  ctx.fillText('Survive 7 nights on the Ashen Coast', VIEW.width / 2, 262);
  ctx.font = '500 19px Georgia, serif';
  ctx.fillStyle = PALETTE.bone;
  ctx.fillText('Gather by day. Craft fire, shelter and spear. At dawn of day 8, light the signal beacon —', VIEW.width / 2, 316);
  ctx.fillText('or let the ash-wolves take the coast back.', VIEW.width / 2, 342);
  ctx.fillStyle = PALETTE.uiPanel;
  ctx.fillRect(VIEW.width / 2 - 300, 380, 600, 118);
  ctx.strokeStyle = PALETTE.uiEdge; ctx.lineWidth = 2;
  ctx.strokeRect(VIEW.width / 2 - 300, 380, 600, 118);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = '600 17px Georgia, serif';
  ctx.fillText('WASD / arrows — move      E — gather · use · sleep', VIEW.width / 2, 416);
  ctx.fillText('Space — spear      F — eat      Q — bandage      1-0 — craft', VIEW.width / 2, 444);
  ctx.fillStyle = PALETTE.emberBright;
  ctx.font = '700 22px Georgia, serif';
  ctx.fillText('Click or press Enter to begin', VIEW.width / 2, 478);
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, world, survived) {
  drawWorld(ctx, world);
  ctx.fillStyle = survived ? 'rgba(20,26,10,0.45)' : 'rgba(26,6,6,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = '900 84px Georgia, serif';
  ctx.fillStyle = survived ? PALETTE.emberBright : PALETTE.dangerRed;
  ctx.fillText(survived ? 'SURVIVED' : 'PERISHED', VIEW.width / 2, 240);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = '600 24px Georgia, serif';
  ctx.fillText(
    survived
      ? `The beacon burns over the Ashen Coast. A ship answers at dawn.`
      : world.perishReason || 'The coast keeps its keeper.',
    VIEW.width / 2, 292,
  );
  ctx.font = '600 20px Georgia, serif';
  ctx.fillStyle = PALETTE.bone;
  ctx.fillText(`Nights survived: ${world.stats.nightsSurvived} / ${TUNING.nightsToWin}`, VIEW.width / 2, 356);
  ctx.fillText(`Gathered ${world.stats.gathered} · Crafted ${world.stats.crafted} · Wolves driven off ${world.stats.wolvesDriven} · Cooked meals ${world.stats.cookedMeals}`, VIEW.width / 2, 390);
  const left = Object.entries(world.inv).filter(([, n]) => n > 0).map(([k, n]) => `${ITEM_NAMES[k]} ${n}`).join(' · ');
  ctx.fillText(left ? `Left in the satchel: ${left}` : 'The satchel is empty.', VIEW.width / 2, 424);
  ctx.fillStyle = PALETTE.emberBright;
  ctx.font = '700 22px Georgia, serif';
  ctx.fillText('Press R or click to play again', VIEW.width / 2, 486);
  ctx.textAlign = 'left';
}

export function renderFrame(ctx, world, screen) {
  if (screen === SCREEN_TITLE) { drawTitle(ctx, world); drawHUD(ctx, world); return; }
  if (screen === SCREEN_SURVIVED) { drawEnd(ctx, world, true); drawHUD(ctx, world); return; }
  if (screen === SCREEN_PERISHED) { drawEnd(ctx, world, false); drawHUD(ctx, world); return; }
  drawWorld(ctx, world);
  drawHUD(ctx, world);
  drawCraftBar(ctx, world);
}
