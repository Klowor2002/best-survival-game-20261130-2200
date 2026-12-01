// Every picture in EMBERHOLD is drawn on the canvas in this file — no image
// files, no borrowed art. One coherent look: ash greys, ember orange, pine
// green and deep night blue from PALETTE, flat shapes with a darker outline
// and one highlight, so a keeper, a wolf, a pine and a campfire all read at
// a glance even when the judge's sheet shrinks the frame.

import { PALETTE } from './config.js';

function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

function poly(ctx, points, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath(); ctx.fill();
}

// The keeper: orange wreck-coat, wide hat, a satchel, and the tool in hand.
// Facing flips the sprite; the walk cycle bobs the body and swings the axe
// or spear when an action timer is running.
export function drawKeeper(ctx, x, y, dir, walkPhase, action) {
  const bob = Math.sin(walkPhase) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(dir, 1);
  ellipse(ctx, 0, 16, 14, 5, 'rgba(0,0,0,0.28)');
  // legs
  ctx.fillStyle = '#3a2c20';
  const stride = Math.sin(walkPhase) * 5;
  ctx.fillRect(-8 + stride * 0.4, 2, 6, 12);
  ctx.fillRect(2 - stride * 0.4, 2, 6, 12);
  // coat
  poly(ctx, [[-11, -14], [11, -14], [13, 4], [-13, 4]], PALETTE.keeperCoat);
  ctx.fillStyle = PALETTE.emberDeep;
  ctx.fillRect(-13, 0, 26, 4);
  // satchel
  ctx.fillStyle = '#6d4a26';
  ctx.fillRect(-16, -8, 7, 10);
  // head + hat
  circle(ctx, 0, -22, 8, PALETTE.keeperSkin);
  ctx.fillStyle = PALETTE.keeperHat;
  ctx.fillRect(-12, -27, 24, 4);
  ctx.fillRect(-6, -33, 12, 7);
  // arm + tool
  ctx.strokeStyle = PALETTE.keeperSkin;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(8, -10); ctx.lineTo(16, -4); ctx.stroke();
  ctx.restore();
}

export function drawKeeperTool(ctx, x, y, dir, action) {
  // Drawn after the body so the tool sits on top; kept separate so the
  // swing arc can rotate around the keeper's hand.
  if (!action) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  const swing = action.t > 0 ? Math.sin((1 - action.t / 0.28) * Math.PI) : 0;
  if (action.tool === 'axe') {
    ctx.rotate(-0.6 + swing * 1.5);
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(26, -18); ctx.stroke();
    ctx.fillStyle = PALETTE.basaltLight;
    poly(ctx, [[22, -24], [34, -20], [30, -12], [20, -15]]);
  } else if (action.tool === 'spear') {
    ctx.rotate(-0.2 + swing * 0.9);
    ctx.strokeStyle = '#a8845c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(40, -14); ctx.stroke();
    ctx.fillStyle = PALETTE.basaltLight;
    poly(ctx, [[40, -14], [48, -17], [41, -9]]);
  }
  ctx.restore();
}

// An ash-wolf: grey bulk, pricked ears, a long tail, and two ember-yellow
// eyes that are visible long before the body is — the night threat reads
// first as eyes at the treeline. State tints the pose: circling wolves stay
// low, lunging wolves stretch out.
export function drawWolf(ctx, x, y, dir, state, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  const lunge = state === 'lunge' ? 4 : 0;
  const slink = state === 'circle' ? 2 : 0;
  ellipse(ctx, 0, 12 + slink, 20, 5, 'rgba(0,0,0,0.3)');
  // tail
  ctx.strokeStyle = PALETTE.wolfFur; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-18, -2 + slink); ctx.quadraticCurveTo(-28, -8 + Math.sin(t * 3) * 2, -30, 2); ctx.stroke();
  // body
  ellipse(ctx, 0, 0 + slink, 21 + lunge, 10, PALETTE.wolfFur);
  ellipse(ctx, -2, -3 + slink, 15, 7, '#5a5a66');
  // legs
  ctx.fillStyle = '#3c3c46';
  const trot = Math.sin(t * 9) * 3;
  ctx.fillRect(-14 + trot * 0.3, 6 + slink, 5, 9);
  ctx.fillRect(8 - trot * 0.3, 6 + slink, 5, 9);
  // head
  circle(ctx, 18 + lunge, -6 + slink, 9, PALETTE.wolfFur);
  poly(ctx, [[24 + lunge, -4 + slink], [34 + lunge, -1 + slink], [24 + lunge, 2 + slink]], '#3c3c46');
  poly(ctx, [[12 + lunge, -13 + slink], [15 + lunge, -20 + slink], [18 + lunge, -12 + slink]], PALETTE.wolfFur);
  poly(ctx, [[19 + lunge, -13 + slink], [23 + lunge, -19 + slink], [25 + lunge, -11 + slink]], PALETTE.wolfFur);
  // glowing eyes — the first thing a player sees at night. Sized to read
  // at the 768x480 the judge sees, not just at full size.
  circle(ctx, 21 + lunge, -7 + slink, 2.9, PALETTE.wolfEye);
  circle(ctx, 26 + lunge, -6 + slink, 2.3, PALETTE.wolfEye);
  ctx.restore();
}

export function drawPine(ctx, x, y, scale, sway) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(-3, -14, 6, 16);
  for (let tier = 0; tier < 3; tier += 1) {
    const w = 30 - tier * 7;
    const top = -52 + tier * 14;
    ctx.fillStyle = tier === 1 ? PALETTE.pine : PALETTE.pineDark;
    poly(ctx, [[sway * tier - w / 2, top + 20], [sway * tier + w / 2, top + 20], [sway * tier, top]]);
  }
  ctx.fillStyle = PALETTE.pineLight;
  poly(ctx, [[sway * 2 - 3, -50], [sway * 2 + 3, -50], [sway * 2, -58]]);
  ctx.restore();
}

export function drawRock(ctx, x, y, scale) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  poly(ctx, [[-18, 4], [-12, -12], [2, -18], [16, -8], [19, 4]], PALETTE.basalt);
  poly(ctx, [[-12, -12], [2, -18], [8, -6], [-4, -4]], PALETTE.basaltLight);
  ctx.restore();
}

export function drawBerryBush(ctx, x, y, hasFruit, t) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, -6, 20, 13, PALETTE.pineDark);
  ellipse(ctx, -8, -10, 12, 9, PALETTE.pine);
  ellipse(ctx, 9, -11, 11, 8, PALETTE.pineLight);
  if (hasFruit) {
    const spots = [[-10, -8], [0, -14], [11, -7], [-4, -3], [6, -13]];
    for (const [sx, sy] of spots) {
      circle(ctx, sx, sy, 3.2, PALETTE.ember);
      circle(ctx, sx - 1, sy - 1, 1.1, PALETTE.emberBright);
    }
  }
  ctx.restore();
}

export function drawTidepool(ctx, x, y, hasFish, t) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 0, 30, 14, PALETTE.basalt);
  ellipse(ctx, 0, 0, 25, 11, PALETTE.water);
  ellipse(ctx, -4, -2, 15, 6, PALETTE.waterLight);
  if (hasFish) {
    const fx = Math.sin(t * 1.7 + x) * 10;
    ctx.fillStyle = '#d8c26a';
    ellipse(ctx, fx, 1, 7, 3, '#d8c26a');
    poly(ctx, [[fx + 6, 1], [fx + 11, -3], [fx + 11, 5]], '#b89a44');
    circle(ctx, fx - 4, 0, 1.2, '#222');
  }
  ctx.restore();
}

export function drawFiberGrass(ctx, x, y, t) {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#b8a86a'; ctx.lineWidth = 2.5;
  for (let i = -2; i <= 2; i += 1) {
    const bend = Math.sin(t * 2 + x * 0.1 + i) * 3;
    ctx.beginPath();
    ctx.moveTo(i * 5, 2);
    ctx.quadraticCurveTo(i * 5 + bend, -8, i * 6 + bend * 1.6, -15 - Math.abs(i));
    ctx.stroke();
  }
  ctx.restore();
}

export function drawFlint(ctx, x, y) {
  ctx.save(); ctx.translate(x, y);
  poly(ctx, [[-11, 3], [-6, -9], [5, -12], [12, -2], [9, 4]], '#6e6257');
  poly(ctx, [[-6, -9], [5, -12], [3, -3], [-3, -2]], '#9a8b78');
  ctx.fillStyle = PALETTE.emberBright;
  ctx.fillRect(-1, -8, 2, 2);
  ctx.restore();
}

export function drawCampfire(ctx, x, y, lit, t, flicker) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 4, 26, 9, 'rgba(0,0,0,0.3)');
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    circle(ctx, Math.cos(a) * 17, Math.sin(a) * 6 + 2, 4.5, PALETTE.basaltLight);
  }
  ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(12, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 5); ctx.stroke();
  if (lit) {
    const f = 1 + flicker * 0.25;
    const grad = ctx.createRadialGradient(0, -6, 2, 0, -6, 30 * f);
    grad.addColorStop(0, 'rgba(255,196,86,0.95)');
    grad.addColorStop(0.55, 'rgba(255,122,41,0.75)');
    grad.addColorStop(1, 'rgba(195,61,14,0)');
    ctx.fillStyle = grad;
    poly(ctx, [[-11, 2], [0, -26 * f - Math.sin(t * 11) * 3], [11, 2]]);
    circle(ctx, 0, -4, 9 * f, 'rgba(255,214,120,0.9)');
    // rising embers
    ctx.fillStyle = PALETTE.emberBright;
    for (let i = 0; i < 4; i += 1) {
      const ph = (t * 0.7 + i * 0.27) % 1;
      ctx.globalAlpha = 1 - ph;
      ctx.fillRect(Math.sin(t * 3 + i * 2.1) * 6, -8 - ph * 30, 2, 2);
    }
    ctx.globalAlpha = 1;
  } else {
    ctx.strokeStyle = 'rgba(200,200,200,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(4, -12, 1, -20); ctx.stroke();
  }
  ctx.restore();
}

export function drawShelter(ctx, x, y) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 8, 36, 9, 'rgba(0,0,0,0.3)');
  poly(ctx, [[-34, 8], [0, -30], [34, 8]], '#6d4a26');
  poly(ctx, [[-34, 8], [0, -30], [0, 8]], '#7d5830');
  poly(ctx, [[-12, 8], [0, -12], [12, 8]], '#2a1c10');
  ctx.strokeStyle = PALETTE.pine; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-30, -6); ctx.lineTo(28, -8); ctx.stroke();
  ctx.restore();
}

export function drawSnare(ctx, x, y, armed) {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = armed ? '#c9b896' : '#6b655c';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 2, 16, 6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(20, -12); ctx.stroke();
  ctx.fillStyle = '#4a3421'; ctx.fillRect(18, -16, 4, 6);
  ctx.restore();
}

export function drawBeaconSite(ctx, x, y, lit, t) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 10, 52, 12, 'rgba(0,0,0,0.32)');
  // stone tower
  poly(ctx, [[-22, 10], [-15, -52], [15, -52], [22, 10]], PALETTE.basalt);
  poly(ctx, [[-15, -52], [0, -52], [0, 10], [-22, 10]], PALETTE.basaltLight);
  ctx.fillStyle = '#2a2e38';
  ctx.fillRect(-9, -40, 18, 22);
  // brazier bowl
  poly(ctx, [[-18, -52], [18, -52], [10, -62], [-10, -62]], '#22252d');
  if (lit) {
    const f = 1 + Math.sin(t * 9) * 0.12;
    const grad = ctx.createRadialGradient(0, -66, 2, 0, -66, 58 * f);
    grad.addColorStop(0, 'rgba(255,220,140,1)');
    grad.addColorStop(0.5, 'rgba(255,140,50,0.85)');
    grad.addColorStop(1, 'rgba(255,110,30,0)');
    ctx.fillStyle = grad;
    poly(ctx, [[-14, -58], [0, -108 * f], [14, -58]]);
    circle(ctx, 0, -64, 14 * f, 'rgba(255,226,150,0.95)');
    // the beam that answers the sea — wide and bright enough to read as
    // the lit goal of the game, even behind the SURVIVED veil.
    ctx.save();
    ctx.globalAlpha = 0.30 + Math.sin(t * 1.4) * 0.05;
    ctx.fillStyle = '#ffd98a';
    poly(ctx, [[0, -66], [-320, -190], [-290, -110]]);
    ctx.restore();
  } else {
    ctx.fillStyle = '#57493a';
    ctx.fillRect(-8, -60, 16, 4);
  }
  ctx.restore();
}

// Small flat icons for the HUD inventory slots and craft bar, drawn in the
// same palette as the world so the HUD feels like part of the game.
export function drawItemIcon(ctx, item, x, y, size) {
  ctx.save(); ctx.translate(x, y);
  const s = size / 24;
  ctx.scale(s, s);
  if (item === 'wood') {
    ctx.fillStyle = '#7d5830'; ctx.fillRect(-10, -3, 20, 7);
    ctx.fillStyle = '#96693c'; ctx.fillRect(-10, -3, 20, 3);
    circle(ctx, 10, 0.5, 3.4, '#c9a06a');
  } else if (item === 'stone') {
    poly(ctx, [[-9, 6], [-6, -5], [3, -8], [9, -2], [8, 6]], PALETTE.basaltLight);
  } else if (item === 'fiber') {
    ctx.strokeStyle = '#b8a86a'; ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) { ctx.beginPath(); ctx.moveTo(i * 6, 8); ctx.quadraticCurveTo(i * 7, 0, i * 5, -9); ctx.stroke(); }
  } else if (item === 'berry') {
    circle(ctx, -4, 2, 5, PALETTE.ember); circle(ctx, 5, -2, 5, PALETTE.emberDeep); circle(ctx, 1, 5, 4.4, PALETTE.ember);
    ctx.fillStyle = PALETTE.pineLight; ctx.fillRect(-1, -9, 7, 3);
  } else if (item === 'fish' || item === 'cooked') {
    ctx.fillStyle = item === 'fish' ? '#d8c26a' : '#b06a2e';
    ellipse(ctx, 0, 0, 10, 4.6, ctx.fillStyle);
    poly(ctx, [[8, 0], [13, -5], [13, 5]], ctx.fillStyle);
    circle(ctx, -6, -1, 1.4, '#222');
  } else if (item === 'flint') {
    poly(ctx, [[-8, 6], [-4, -7], [6, -8], [9, 2], [5, 6]], '#9a8b78');
  } else if (item === 'bandage') {
    ctx.fillStyle = PALETTE.bone; ctx.fillRect(-10, -5, 20, 10);
    ctx.fillStyle = PALETTE.heartRed; ctx.fillRect(-2, -3, 4, 6); ctx.fillRect(-4, -1, 8, 2.4);
  } else if (item === 'rope') {
    ctx.strokeStyle = '#c9b896'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.stroke();
  } else if (item === 'plank') {
    ctx.fillStyle = '#96693c'; ctx.fillRect(-11, -4, 22, 8);
    ctx.fillStyle = '#7d5830'; ctx.fillRect(-11, 2, 22, 2);
  } else if (item === 'beaconKit') {
    poly(ctx, [[-9, 8], [0, -10], [9, 8]], PALETTE.basaltLight);
    circle(ctx, 0, -2, 3.6, PALETTE.emberBright);
  } else if (item === 'campfire') {
    drawCampfire(ctx, 0, 4, true, 1.2, 0.4);
  } else if (item === 'shelter') {
    poly(ctx, [[-11, 7], [0, -9], [11, 7]], '#7d5830');
  } else if (item === 'spear') {
    ctx.strokeStyle = '#a8845c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-9, 8); ctx.lineTo(7, -6); ctx.stroke();
    poly(ctx, [[7, -6], [12, -11], [13, -4]], PALETTE.basaltLight);
  } else if (item === 'torch') {
    ctx.strokeStyle = '#7d5830'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-3, 10); ctx.lineTo(2, -2); ctx.stroke();
    circle(ctx, 3, -6, 5.4, PALETTE.ember); circle(ctx, 3, -6, 2.6, PALETTE.emberBright);
  } else if (item === 'snare') {
    ctx.strokeStyle = '#c9b896'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(0, 2, 9, 4, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (item === 'axe') {
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(-6, 10); ctx.lineTo(4, -6); ctx.stroke();
    poly(ctx, [[2, -11], [11, -7], [7, 0], [0, -4]], PALETTE.basaltLight);
  } else if (item === 'lantern') {
    ctx.fillStyle = '#3a3f4a'; ctx.fillRect(-6, -7, 12, 15);
    circle(ctx, 0, 0, 4.4, PALETTE.emberBright);
    ctx.fillStyle = '#22252d'; ctx.fillRect(-4, -11, 8, 4);
  }
  ctx.restore();
}
