import {
  mat4Multiply,
  mat4LookAt,
  mat4Translate,
  mat4RotateX,
  mat4RotateY,
  mat4RotateZ,
  mat4Scale,
  clamp,
  lerp,
} from './math.js';
import { DevilChatService } from './DevilChatService.js';
import { sfx } from './sfx.js';

function mat4Perspective(fovY, aspect, near, far) {
  const f = 1.0 / Math.tan(fovY / 2);
  const nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

// Hyper-Detailed 1024x1280 Dual-Map Generator (Albedo+Occlusion + 3D Height Relief)
// Builds the Seated 6-Winged Stone Architect / Statue of God on a towering Carved Stone Throne:
// - Spiked iron-stone Halo-Crown + tall draped hood/cowl over chiseled horror face
// - Hollow dark sockets with glowing crimson-violet eyes, wide carved stone-tooth grin & cyan crack
// - 6 massive cracked stone wings spreading out behind the monolithic throne backrest
// - Segmented armored collar mantle, flowing seated sleeves, and cracked granite claw hands
//   tightly gripping Celtic-carved stone throne armrests
// - Sculpted forward knees & cascading pleated lower robes with shattered black abyss cavity
function createArchitectThroneTextures() {
  const W = 1024;
  const H = 1280;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const hCan = document.createElement('canvas');
  hCan.width = W;
  hCan.height = H;
  const hCtx = hCan.getContext('2d');

  ctx.clearRect(0, 0, W, H);
  hCtx.fillStyle = '#000000';
  hCtx.fillRect(0, 0, W, H);

  const cx = W * 0.5;
  const headY = H * 0.215; // Leaves ample vertical room above for spiked halo-crown

  let seed = 7331;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Helper to stamp grayscale depth into height map alongside albedo shapes
  const stampHeight = (drawPath, shade, blurPx = 0) => {
    hCtx.save();
    if (blurPx > 0) hCtx.filter = `blur(${blurPx}px)`;
    drawPath(hCtx);
    hCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    hCtx.fill();
    hCtx.restore();
  };

  // Subtle cold atmospheric cathedral haze behind upper wings & halo crown
  const backGlow = ctx.createRadialGradient(cx, headY + 40, 20, cx, headY + 90, 440);
  backGlow.addColorStop(0, 'rgba(135, 178, 225, 0.24)');
  backGlow.addColorStop(0.5, 'rgba(55, 85, 120, 0.09)');
  backGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = backGlow;
  ctx.fillRect(0, 0, W, H);

  // =========================================================================
  // 1. SIX MASSIVE CRACKED STONE WINGS BEHIND THRONE BACKREST (3 Tiers)
  // =========================================================================
  const drawStoneWing = (dir, tier) => {
    const traceWing = (g) => {
      g.beginPath();
      if (tier === 0) {
        g.moveTo(cx + dir * 75, headY + 35);
        g.lineTo(cx + dir * 270, headY - 105);
        g.lineTo(cx + dir * 498, headY - 220);
        g.lineTo(cx + dir * 504, headY - 140);
        g.lineTo(cx + dir * 395, headY - 68);
        g.lineTo(cx + dir * 432, headY - 40);
        g.lineTo(cx + dir * 315, headY + 18);
        g.lineTo(cx + dir * 345, headY + 38);
        g.lineTo(cx + dir * 215, headY + 88);
        g.lineTo(cx + dir * 95, headY + 115);
      } else if (tier === 1) {
        g.moveTo(cx + dir * 95, headY + 95);
        g.lineTo(cx + dir * 315, headY + 5);
        g.lineTo(cx + dir * 504, headY + 2);
        g.lineTo(cx + dir * 452, headY + 64);
        g.lineTo(cx + dir * 488, headY + 86);
        g.lineTo(cx + dir * 365, headY + 128);
        g.lineTo(cx + dir * 392, headY + 148);
        g.lineTo(cx + dir * 245, headY + 174);
        g.lineTo(cx + dir * 110, headY + 166);
      } else {
        g.moveTo(cx + dir * 112, headY + 162);
        g.lineTo(cx + dir * 338, headY + 146);
        g.lineTo(cx + dir * 505, headY + 184);
        g.lineTo(cx + dir * 455, headY + 240);
        g.lineTo(cx + dir * 492, headY + 268);
        g.lineTo(cx + dir * 362, headY + 296);
        g.lineTo(cx + dir * 384, headY + 314);
        g.lineTo(cx + dir * 235, headY + 288);
        g.lineTo(cx + dir * 140, headY + 245);
      }
      g.closePath();
    };

    stampHeight(traceWing, 95 - tier * 10, 2);

    ctx.save();
    traceWing(ctx);
    const wg = ctx.createLinearGradient(
      cx + dir * 90, headY + tier * 85 - 60,
      cx + dir * 410, headY + tier * 95 + 145
    );
    if (dir < 0) {
      wg.addColorStop(0, '#8ba3bd');
      wg.addColorStop(0.45, '#4b5f75');
      wg.addColorStop(0.88, '#232e3b');
      wg.addColorStop(1, '#111821');
    } else {
      wg.addColorStop(0, '#7289a3');
      wg.addColorStop(0.45, '#3b4d61');
      wg.addColorStop(0.88, '#1b2430');
      wg.addColorStop(1, '#0e131b');
    }
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.clip();

    // Curved carved stone feather grooves (etched into both albedo and height)
    for (let s = 0; s < 4; s++) {
      const fOff = s * 28;
      const yBase = headY + tier * 92 - 28 + fOff;
      const traceCh = (g) => {
        g.beginPath();
        g.moveTo(cx + dir * 92, yBase + (tier === 0 ? 40 : 12));
        g.quadraticCurveTo(
          cx + dir * 250, yBase + (tier === 0 ? -48 : 2),
          cx + dir * (485 - s * 36), yBase + (tier === 0 ? -130 + s * 36 : 24 + s * 24)
        );
      };
      ctx.strokeStyle = 'rgba(4, 7, 12, 0.85)';
      ctx.lineWidth = 4.0 - s * 0.4;
      traceCh(ctx);
      ctx.stroke();

      hCtx.save();
      traceWing(hCtx);
      hCtx.clip();
      hCtx.strokeStyle = 'rgb(22, 22, 22)';
      hCtx.lineWidth = 5.0;
      traceCh(hCtx);
      hCtx.stroke();
      hCtx.restore();

      ctx.strokeStyle = 'rgba(195, 218, 242, 0.30)';
      ctx.lineWidth = 1.6;
      traceCh(ctx);
      ctx.stroke();
    }

    // Jagged stone fracture cracks
    for (let k = 0; k < 10; k++) {
      const kx = cx + dir * (150 + rand() * 310);
      const ky = headY - 105 + tier * 96 + rand() * 165;
      ctx.strokeStyle = 'rgba(4, 6, 10, 0.85)';
      ctx.lineWidth = 2.0 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(kx, ky);
      ctx.lineTo(kx + dir * (16 + rand() * 24), ky + (rand() - 0.5) * 26);
      ctx.lineTo(kx + dir * (32 + rand() * 30), ky + (rand() - 0.5) * 40);
      ctx.stroke();
    }
    ctx.restore();
  };

  for (const tier of [0, 1, 2]) {
    drawStoneWing(-1, tier);
    drawStoneWing(1, tier);
  }

  // =========================================================================
  // 2. MONOLITHIC CARVED STONE THRONE BACKREST & ARMREST SUPPORTS
  // =========================================================================
  const traceBackrest = (g) => {
    g.beginPath();
    // Towering pointed Gothic monolith throne slab with chipped left/right top corners
    g.moveTo(cx, headY - 220);
    g.lineTo(cx + 158, headY - 135);
    g.lineTo(cx + 188, headY - 115);
    g.lineTo(cx + 178, headY - 92); // Broken rock notch
    g.lineTo(cx + 216, headY - 62);
    g.lineTo(cx + 245, headY + 465);
    g.lineTo(cx - 245, headY + 465);
    g.lineTo(cx - 218, headY - 62);
    g.lineTo(cx - 182, headY - 115);
    g.lineTo(cx - 140, headY - 148);
    g.closePath();
  };
  stampHeight(traceBackrest, 76, 1);

  ctx.save();
  traceBackrest(ctx);
  const thrGrad = ctx.createLinearGradient(cx - 220, headY - 180, cx + 220, headY + 450);
  thrGrad.addColorStop(0, '#445568');
  thrGrad.addColorStop(0.4, '#24303e');
  thrGrad.addColorStop(1, '#0d131b');
  ctx.fillStyle = thrGrad;
  ctx.fill();

  // Inner carved recessed panel molding on throne slab
  ctx.clip();
  ctx.strokeStyle = 'rgba(130, 158, 188, 0.25)';
  ctx.lineWidth = 4;
  ctx.strokeRect(cx - 178, headY - 85, 356, 520);
  ctx.strokeStyle = 'rgba(3, 5, 9, 0.85)';
  ctx.lineWidth = 6;
  ctx.strokeRect(cx - 172, headY - 79, 344, 508);

  // Heavy fracture cracks across stone throne slab
  const thrCracks = [
    [[cx - 185, headY - 40], [cx - 132, headY + 15], [cx - 148, headY + 62]],
    [[cx + 172, headY - 65], [cx + 125, headY - 18], [cx + 155, headY + 35]],
  ];
  ctx.strokeStyle = '#040609';
  ctx.lineWidth = 4;
  for (const pts of thrCracks) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0], pts[j][1]);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp left moonlight rim on monolith throne bevel
  ctx.strokeStyle = 'rgba(178, 204, 232, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, headY - 220);
  ctx.lineTo(cx - 140, headY - 148);
  ctx.lineTo(cx - 182, headY - 115);
  ctx.lineTo(cx - 218, headY - 62);
  ctx.lineTo(cx - 235, headY + 350);
  ctx.stroke();

  // Throne lower seat plinth & dark shadow recess behind legs
  ctx.fillStyle = '#090d14';
  ctx.fillRect(cx - 295, headY + 465, 590, H - (headY + 465) - 65);
  stampHeight((g) => {
    g.beginPath();
    g.rect(cx - 295, headY + 465, 590, H - (headY + 465) - 65);
  }, 60, 0);

  // Carved Stone Throne Armrests (Front Pillars with Celtic Knotwork Relief)
  const drawThroneArmrest = (dir) => {
    const outerX = cx + dir * 320;
    const innerX = cx + dir * 218;
    const topY = headY + 422;
    const botY = H - 72;
    const minX = Math.min(outerX, innerX);
    const w = Math.abs(outerX - innerX);

    const traceArm = (g) => {
      g.beginPath();
      g.moveTo(minX - 6, topY + 26);
      g.lineTo(minX + w + 6, topY + 26);
      g.lineTo(minX + w, botY);
      g.lineTo(minX, botY);
      g.closePath();
    };
    stampHeight(traceArm, 188, 1);

    // Top stone armrest cap block
    const traceCap = (g) => {
      g.beginPath();
      g.moveTo(minX - 10, topY + 28);
      g.lineTo(cx + dir * 185, topY - 18);
      g.lineTo(cx + dir * 278, topY - 18);
      g.lineTo(minX + w + 10, topY + 28);
      g.closePath();
    };
    stampHeight(traceCap, 205, 1);

    ctx.save();
    traceCap(ctx);
    const capG = ctx.createLinearGradient(minX, topY - 18, minX + w, topY + 28);
    capG.addColorStop(0, dir < 0 ? '#788fa6' : '#586e85');
    capG.addColorStop(1, '#263342');
    ctx.fillStyle = capG;
    ctx.fill();

    traceArm(ctx);
    const armG = ctx.createLinearGradient(minX, topY, minX + w, botY);
    armG.addColorStop(0, dir < 0 ? '#5c728a' : '#435568');
    armG.addColorStop(0.55, '#2b3847');
    armG.addColorStop(1, '#121821');
    ctx.fillStyle = armG;
    ctx.fill();

    // Recessed Celtic knotwork / interlaced runic panel inside front face of armrest
    ctx.clip();
    const px = minX + 16;
    const pw = w - 32;
    const py = topY + 52;
    const ph = botY - py - 24;
    ctx.strokeStyle = 'rgba(4, 7, 12, 0.85)';
    ctx.lineWidth = 4;
    ctx.strokeRect(px, py, pw, ph);

    const drawKnot = (g, stroke, lw) => {
      g.strokeStyle = stroke;
      g.lineWidth = lw;
      const loops = 5;
      const step = ph / loops;
      for (let i = 0; i < loops; i++) {
        const ly = py + 12 + i * step;
        const mid = px + pw * 0.5;
        g.beginPath();
        g.ellipse(mid, ly + step * 0.42, pw * 0.34, step * 0.38, 0, 0, Math.PI * 2);
        g.stroke();
        g.beginPath();
        g.moveTo(mid - pw * 0.28, ly);
        g.bezierCurveTo(mid + pw * 0.32, ly + step * 0.35, mid - pw * 0.32, ly + step * 0.65, mid + pw * 0.28, ly + step);
        g.stroke();
      }
    };
    drawKnot(ctx, 'rgba(5, 8, 14, 0.88)', 5.5);
    drawKnot(ctx, 'rgba(155, 184, 212, 0.36)', 2.2);

    // Stamp interlaced knotwork directly into Height Map for 3D chisel relief!
    hCtx.save();
    traceArm(hCtx);
    hCtx.clip();
    drawKnot(hCtx, 'rgb(110,110,110)', 6.5);
    drawKnot(hCtx, 'rgb(232,232,232)', 2.5);
    hCtx.restore();

    ctx.restore();
  };

  drawThroneArmrest(-1);
  drawThroneArmrest(1);

  // =========================================================================
  // 3. SEATED ARCHITECT / STATUE OF GOD — LOWER LEGS, KNEES & SKIRT DRAPERY
  // =========================================================================
  const traceSeatedLower = (g) => {
    g.beginPath();
    // Waist -> draped sleeves resting outward -> broad seated thighs/knees -> cascading floor skirt
    g.moveTo(cx - 128, headY + 255);
    g.lineTo(cx + 128, headY + 255);
    // Seated lap widening to knees
    g.bezierCurveTo(cx + 218, headY + 340, cx + 245, headY + 425, cx + 228, headY + 510);
    g.bezierCurveTo(cx + 248, headY + 675, cx + 265, H - 140, cx + 275, H - 48);
    // Tattered lower stone hem
    g.lineTo(cx + 175, H - 48);
    g.lineTo(cx + 158, H - 72);
    g.lineTo(cx + 135, H - 48);
    g.lineTo(cx + 18, H - 48);
    g.lineTo(cx - 4, H - 68);
    g.lineTo(cx - 26, H - 48);
    g.lineTo(cx - 148, H - 48);
    g.lineTo(cx - 168, H - 66);
    g.lineTo(cx - 185, H - 48);
    g.lineTo(cx - 275, H - 48);
    g.bezierCurveTo(cx - 265, H - 140, cx - 248, headY + 675, cx - 228, headY + 510);
    g.bezierCurveTo(cx - 245, headY + 425, cx - 218, headY + 340, cx - 128, headY + 255);
    g.closePath();
  };
  stampHeight(traceSeatedLower, 155, 2);

  // Raise knee volumes prominently forward in height map so 3D lighting wraps knees!
  for (const dir of [-1, 1]) {
    stampHeight((g) => {
      g.beginPath();
      g.ellipse(cx + dir * 132, headY + 478, 72, 62, dir * 0.16, 0, Math.PI * 2);
    }, 222, 16);
  }
  // Depress center valley between seated thighs in height map
  stampHeight((g) => {
    g.beginPath();
    g.moveTo(cx - 58, headY + 380);
    g.lineTo(cx + 58, headY + 380);
    g.lineTo(cx + 88, H - 50);
    g.lineTo(cx - 88, H - 50);
    g.closePath();
  }, 102, 12);

  ctx.save();
  traceSeatedLower(ctx);
  const lapG = ctx.createLinearGradient(cx - 240, headY + 260, cx + 250, H - 60);
  lapG.addColorStop(0, '#8098b2');
  lapG.addColorStop(0.35, '#4b5f75');
  lapG.addColorStop(0.72, '#283645');
  lapG.addColorStop(1, '#121a24');
  ctx.fillStyle = lapG;
  ctx.fill();
  ctx.clip();

  // Deep dramatic shadows & ridges cascading from lap & knees down to hem
  const legFolds = [
    { x0: -170, y0: 445, x1: -232, y1: H - 48, w: 68 },
    { x0: -102, y0: 430, x1: -138, y1: H - 48, w: 64 },
    { x0: -32, y0: 365, x1: -56, y1: H - 48, w: 66 },
    { x0: 36, y0: 365, x1: 58, y1: H - 48, w: 66 },
    { x0: 108, y0: 430, x1: 146, y1: H - 48, w: 64 },
    { x0: 170, y0: 445, x1: 230, y1: H - 48, w: 68 },
  ];
  for (const lf of legFolds) {
    const fg = ctx.createLinearGradient(cx + lf.x1 - lf.w * 0.55, 0, cx + lf.x1 + lf.w * 0.55, 0);
    fg.addColorStop(0, 'rgba(175, 202, 230, 0.34)');
    fg.addColorStop(0.35, 'rgba(92, 118, 145, 0.14)');
    fg.addColorStop(0.68, 'rgba(6, 10, 16, 0.80)');
    fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(cx + lf.x0 - 16, headY + lf.y0);
    ctx.quadraticCurveTo(cx + lerp(lf.x0, lf.x1, 0.5) - lf.w * 0.28, H * 0.78, cx + lf.x1 - lf.w * 0.55, lf.y1);
    ctx.lineTo(cx + lf.x1 + lf.w * 0.55, lf.y1);
    ctx.quadraticCurveTo(cx + lerp(lf.x0, lf.x1, 0.5) + lf.w * 0.24, H * 0.78, cx + lf.x0 + 18, headY + lf.y0);
    ctx.closePath();
    ctx.fill();

    // Stamp cloth ridge crest into height map for razor-sharp 3D drapery relief
    hCtx.save();
    traceSeatedLower(hCtx);
    hCtx.clip();
    hCtx.strokeStyle = 'rgb(212,212,212)';
    hCtx.lineWidth = 14;
    hCtx.filter = 'blur(4px)';
    hCtx.beginPath();
    hCtx.moveTo(cx + lf.x0 - 6, headY + lf.y0);
    hCtx.quadraticCurveTo(cx + lerp(lf.x0, lf.x1, 0.5) - 10, H * 0.78, cx + lf.x1 - 14, lf.y1);
    hCtx.stroke();
    hCtx.restore();
  }

  // Soft curved knee highlight caps
  for (const dir of [-1, 1]) {
    const kg = ctx.createRadialGradient(cx + dir * 130, headY + 462, 10, cx + dir * 130, headY + 478, 86);
    kg.addColorStop(0, dir < 0 ? 'rgba(182, 208, 236, 0.45)' : 'rgba(145, 172, 200, 0.34)');
    kg.addColorStop(0.65, 'rgba(40, 54, 70, 0.14)');
    kg.addColorStop(1, 'rgba(4, 7, 12, 0.55)');
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.arc(cx + dir * 130, headY + 478, 86, 0, Math.PI * 2);
    ctx.fill();
  }

  // Granite stone cracks + signature shattered black lower-center cavity
  const legCracks = [
    [[cx - 142, headY + 490], [cx - 88, headY + 545], [cx - 45, headY + 610]],
    [[cx + 42, headY + 560], [cx + 104, headY + 620], [cx + 148, headY + 710]],
    [[cx - 122, headY + 720], [cx - 32, headY + 768], [cx + 46, headY + 802]],
  ];
  ctx.strokeStyle = '#030508';
  ctx.lineWidth = 3.8;
  for (const pts of legCracks) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0], pts[j][1]);
    ctx.stroke();
  }

  ctx.fillStyle = '#020305';
  ctx.beginPath();
  ctx.moveTo(cx + 28, headY + 540);
  ctx.lineTo(cx + 66, headY + 570);
  ctx.lineTo(cx + 56, headY + 634);
  ctx.lineTo(cx + 72, headY + 678);
  ctx.lineTo(cx + 30, headY + 694);
  ctx.lineTo(cx + 12, headY + 646);
  ctx.closePath();
  ctx.fill();
  stampHeight((g) => {
    g.beginPath();
    g.moveTo(cx + 28, headY + 540);
    g.lineTo(cx + 66, headY + 570);
    g.lineTo(cx + 56, headY + 634);
    g.lineTo(cx + 72, headY + 678);
    g.lineTo(cx + 30, headY + 694);
    g.lineTo(cx + 12, headY + 646);
    g.closePath();
  }, 15, 0);

  ctx.restore();

  // =========================================================================
  // 4. TORSO, SEGMENTED STONE COLLAR MANTLE, SLEEVES & GRIPPING CLAW HANDS
  // =========================================================================
  // Flowing stone sleeves draping outward onto throne armrests + inner tunic
  const traceTorso = (g) => {
    g.beginPath();
    g.moveTo(cx - 72, headY + 68);
    g.bezierCurveTo(cx - 145, headY + 95, cx - 215, headY + 180, cx - 292, headY + 392);
    g.lineTo(cx - 255, headY + 412);
    g.lineTo(cx - 212, headY + 372);
    g.lineTo(cx - 146, headY + 345);
    g.lineTo(cx + 146, headY + 345);
    g.lineTo(cx + 212, headY + 372);
    g.lineTo(cx + 255, headY + 412);
    g.lineTo(cx + 292, headY + 392);
    g.bezierCurveTo(cx + 215, headY + 180, cx + 145, headY + 95, cx + 72, headY + 68);
    g.closePath();
  };
  stampHeight(traceTorso, 168, 2);

  ctx.save();
  traceTorso(ctx);
  const torsoG = ctx.createLinearGradient(cx - 250, headY + 65, cx + 250, headY + 400);
  torsoG.addColorStop(0, '#8ba3bd');
  torsoG.addColorStop(0.45, '#52677e');
  torsoG.addColorStop(1, '#243140');
  ctx.fillStyle = torsoG;
  ctx.fill();
  ctx.clip();

  // Central tunic V-drapes & lapel folds
  for (let i = 0; i < 3; i++) {
    const off = i * 24;
    const dg = ctx.createLinearGradient(cx - 110, headY + 210 + off, cx + 110, headY + 295 + off);
    dg.addColorStop(0, 'rgba(6, 10, 16, 0.72)');
    dg.addColorStop(0.5, 'rgba(18, 26, 36, 0.35)');
    dg.addColorStop(1, 'rgba(180, 206, 232, 0.25)');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.moveTo(cx - 120, headY + 210 + off);
    ctx.quadraticCurveTo(cx, headY + 315 + off, cx + 120, headY + 225 + off);
    ctx.quadraticCurveTo(cx, headY + 342 + off, cx - 120, headY + 235 + off);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Segmented Carved Stone Shoulder Mantle / Collar Armor (signature Statue of God armor!)
  const traceMantle = (g) => {
    g.beginPath();
    g.moveTo(cx - 72, headY + 62);
    g.bezierCurveTo(cx - 148, headY + 76, cx - 198, headY + 125, cx - 222, headY + 190);
    g.quadraticCurveTo(cx, headY + 252, cx + 222, headY + 190);
    g.bezierCurveTo(cx + 198, headY + 125, cx + 148, headY + 76, cx + 72, headY + 62);
    g.closePath();
  };
  stampHeight(traceMantle, 198, 2);

  ctx.save();
  traceMantle(ctx);
  const manG = ctx.createLinearGradient(cx - 190, headY + 65, cx + 190, headY + 235);
  manG.addColorStop(0, '#9eb7d1');
  manG.addColorStop(0.45, '#5a7087');
  manG.addColorStop(1, '#263444');
  ctx.fillStyle = manG;
  ctx.fill();
  ctx.clip();

  // Radial plate seams across stone mantle + height grooves
  for (let i = -3; i <= 3; i++) {
    const topX = cx + i * 24;
    const botX = cx + i * 58;
    const drawPlateSeam = (g, col, lw) => {
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(topX, headY + 64);
      g.quadraticCurveTo(lerp(topX, botX, 0.5), headY + 148, botX, headY + 236);
      g.stroke();
    };
    drawPlateSeam(ctx, 'rgba(5, 8, 13, 0.88)', 4.5);
    drawPlateSeam(ctx, 'rgba(205, 226, 248, 0.35)', 1.8);

    hCtx.save();
    traceMantle(hCtx);
    hCtx.clip();
    drawPlateSeam(hCtx, 'rgb(75,75,75)', 6);
    hCtx.restore();
  }
  ctx.restore();

  // Crisp stone mantle lower rim bevel
  ctx.strokeStyle = 'rgba(210, 232, 255, 0.65)';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(cx - 220, headY + 188);
  ctx.quadraticCurveTo(cx, headY + 250, cx + 220, headY + 188);
  ctx.stroke();

  // Thick Cracked Stone Forearms & Carved Fingers Gripping Front of Both Throne Armrests
  for (const dir of [-1, 1]) {
    const elbowX = cx + dir * 240;
    const elbowY = headY + 342;
    const wrX = cx + dir * 255;
    const wrY = headY + 412;

    // Stone forearm block emerging from bell sleeve onto armrest top
    const traceArm = (g) => {
      g.beginPath();
      g.moveTo(elbowX - dir * 20, elbowY - 14);
      g.lineTo(wrX - dir * 16, wrY - 10);
      g.lineTo(wrX + dir * 24, wrY + 12);
      g.lineTo(elbowX + dir * 26, elbowY + 18);
      g.closePath();
    };
    stampHeight(traceArm, 212, 1);

    ctx.save();
    traceArm(ctx);
    const fg = ctx.createLinearGradient(elbowX - 20, elbowY, wrX + 20, wrY + 15);
    fg.addColorStop(0, dir < 0 ? '#788fa6' : '#61778e');
    fg.addColorStop(1, '#263342');
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.restore();

    // Sculpted jointed stone fingers curling cleanly down over front cap of armrest
    const handX = wrX + dir * 6;
    const handY = wrY + 4;
    for (let f = 0; f < 4; f++) {
      const fx = handX - dir * 22 + dir * f * 15;
      const fy = handY + 2;
      const traceFinger = (g) => {
        g.beginPath();
        g.moveTo(fx - 6, fy);
        g.lineTo(fx + 6, fy);
        g.lineTo(fx + 5, fy + 24);
        g.lineTo(fx + dir * 3, fy + 38);
        g.lineTo(fx - 5 + dir * 2, fy + 38);
        g.lineTo(fx - 6, fy + 24);
        g.closePath();
      };
      stampHeight(traceFinger, 232, 1);

      ctx.save();
      traceFinger(ctx);
      ctx.fillStyle = dir < 0 ? '#5c728a' : '#4a5f75';
      ctx.fill();
      ctx.strokeStyle = 'rgba(205, 226, 248, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Knuckle crack line
      ctx.strokeStyle = '#05080d';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(fx - 5, fy + 16);
      ctx.lineTo(fx + 5, fy + 16);
      ctx.stroke();
      ctx.restore();
    }
  }

  // =========================================================================
  // 5. SPIKED HALO-CROWN, DRAPED STONE VEIL & TERRIFYING CARVED HORROR FACE
  // =========================================================================
  // A. Halo Ring Behind Crown Head (spiked circular diadem)
  const haloCX = cx;
  const haloCY = headY - 38;
  const haloR = 96;
  const traceHalo = (g) => {
    g.beginPath();
    g.arc(haloCX, haloCY, haloR + 8, 0, Math.PI * 2);
    g.arc(haloCX, haloCY, haloR - 7, 0, Math.PI * 2, true);
  };
  stampHeight(traceHalo, 220, 0);

  ctx.save();
  traceHalo(ctx);
  const haloG = ctx.createLinearGradient(haloCX - haloR, haloCY - haloR, haloCX + haloR, haloCY + haloR);
  haloG.addColorStop(0, '#c8ddf2');
  haloG.addColorStop(0.5, '#6e869e');
  haloG.addColorStop(1, '#2a3746');
  ctx.fillStyle = haloG;
  ctx.fill('evenodd');

  // Sharp radial halo spikes projecting outward (top, diagonals, left/right spears)
  const spikeAngles = [-Math.PI * 0.5, -Math.PI * 0.25, 0.04, Math.PI * 0.96, -Math.PI * 0.75];
  const spikeLens = [58, 52, 68, 68, 52];
  for (let i = 0; i < spikeAngles.length; i++) {
    const a = spikeAngles[i];
    const len = spikeLens[i];
    const bx = haloCX + Math.cos(a) * haloR;
    const by = haloCY + Math.sin(a) * haloR;
    const tx = haloCX + Math.cos(a) * (haloR + len);
    const ty = haloCY + Math.sin(a) * (haloR + len);
    const px = -Math.sin(a) * 11;
    const py = Math.cos(a) * 11;

    const traceSpk = (g) => {
      g.beginPath();
      g.moveTo(bx + px, by + py);
      g.lineTo(tx, ty);
      g.lineTo(bx - px, by - py);
      g.closePath();
    };
    stampHeight(traceSpk, 232, 0);
    traceSpk(ctx);
    ctx.fillStyle = '#9bb4ce';
    ctx.fill();
    ctx.strokeStyle = 'rgba(225, 242, 255, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();

  // B. Tall Draped Stone Cowl / Veil Framing Face + Twin Front Crown Horns
  const traceHood = (g) => {
    g.beginPath();
    g.moveTo(cx, headY - 96);
    g.bezierCurveTo(cx + 55, headY - 82, cx + 70, headY + 18, cx + 82, headY + 108);
    g.lineTo(cx + 42, headY + 148);
    g.lineTo(cx, headY + 178);
    g.lineTo(cx - 42, headY + 148);
    g.lineTo(cx - 82, headY + 108);
    g.bezierCurveTo(cx - 70, headY + 18, cx - 55, headY - 82, cx, headY - 96);
    g.closePath();
  };
  stampHeight(traceHood, 205, 2);

  ctx.save();
  traceHood(ctx);
  const hoodG = ctx.createLinearGradient(cx - 65, headY - 85, cx + 65, headY + 135);
  hoodG.addColorStop(0, '#9db6cf');
  hoodG.addColorStop(0.5, '#546980');
  hoodG.addColorStop(1, '#202b38');
  ctx.fillStyle = hoodG;
  ctx.fill();
  ctx.restore();

  // Crown Front Band + Tall Twin Crown Horns
  const drawCrownFront = (g) => {
    g.beginPath();
    g.moveTo(cx - 56, headY - 50);
    g.lineTo(cx - 48, headY - 76);
    g.lineTo(cx - 32, headY - 148); // Left horn peak
    g.lineTo(cx - 14, headY - 78);
    g.lineTo(cx, headY - 104); // Center diamond spire
    g.lineTo(cx + 14, headY - 78);
    g.lineTo(cx + 32, headY - 148); // Right horn peak
    g.lineTo(cx + 48, headY - 76);
    g.lineTo(cx + 56, headY - 50);
    g.quadraticCurveTo(cx, headY - 68, cx - 56, headY - 50);
    g.closePath();
  };
  stampHeight(drawCrownFront, 245, 0);
  ctx.save();
  drawCrownFront(ctx);
  const crG = ctx.createLinearGradient(cx - 50, headY - 145, cx + 50, headY - 50);
  crG.addColorStop(0, '#b5cee6');
  crG.addColorStop(0.5, '#687f96');
  crG.addColorStop(1, '#2a3746');
  ctx.fillStyle = crG;
  ctx.fill();
  ctx.strokeStyle = 'rgba(225, 242, 255, 0.78)';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Crown-like throne crest: oversized broken points radiating around the skull
  for (const dir of [-1, 1]) {
    const crest = (g) => {
      g.beginPath();
      g.moveTo(cx + dir * 48, headY - 58);
      g.lineTo(cx + dir * 76, headY - 112);
      g.lineTo(cx + dir * 92, headY - 178);
      g.lineTo(cx + dir * 106, headY - 106);
      g.lineTo(cx + dir * 82, headY - 46);
      g.closePath();
    };
    stampHeight(crest, 238, 0);
    ctx.save();
    crest(ctx);
    const crestGrad = ctx.createLinearGradient(cx + dir * 48, headY - 170, cx + dir * 106, headY - 40);
    crestGrad.addColorStop(0, '#b5cee6');
    crestGrad.addColorStop(0.55, '#5c738a');
    crestGrad.addColorStop(1, '#1a2531');
    ctx.fillStyle = crestGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 238, 255, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Three ember-red crown inlays
  for (const [gx, gy, gr] of [[cx - 46, headY - 57, 5], [cx, headY - 82, 7], [cx + 46, headY - 57, 5]]) {
    ctx.save();
    ctx.shadowColor = '#ff2b45';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ff4258';
    ctx.beginPath();
    ctx.moveTo(gx, gy - gr);
    ctx.lineTo(gx + gr * 0.72, gy);
    ctx.lineTo(gx, gy + gr);
    ctx.lineTo(gx - gr * 0.72, gy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // C. Pitch-Black Recessed Inner Face Shadow & Sculpted Gaunt Stone Face Anatomy
  const traceFaceVoid = (g) => {
    g.beginPath();
    g.moveTo(cx, headY - 58);
    g.bezierCurveTo(cx + 42, headY - 48, cx + 48, headY + 12, cx + 38, headY + 94);
    g.lineTo(cx + 16, headY + 135);
    g.lineTo(cx, headY + 158);
    g.lineTo(cx - 16, headY + 135);
    g.lineTo(cx - 38, headY + 94);
    g.bezierCurveTo(cx - 48, headY + 12, cx - 42, headY - 48, cx, headY - 58);
    g.closePath();
  };
  stampHeight(traceFaceVoid, 128, 2);

  ctx.save();
  traceFaceVoid(ctx);
  ctx.fillStyle = '#070a0f';
  ctx.fill();
  ctx.clip();

  // Subtle chiseled stone brow, sunken gaunt cheekbones & nose bridge emerging from darkness
  const skullGrad = ctx.createRadialGradient(cx, headY + 8, 8, cx, headY + 14, 52);
  skullGrad.addColorStop(0, 'rgba(135, 160, 188, 0.52)');
  skullGrad.addColorStop(0.55, 'rgba(58, 74, 92, 0.34)');
  skullGrad.addColorStop(1, 'rgba(3, 5, 9, 0.96)');
  ctx.fillStyle = skullGrad;
  ctx.fillRect(cx - 50, headY - 55, 100, 155);

  // Deep pitch-black orbital eye sockets so glowing eyes burn out of abyssal hollows
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#020305';
    ctx.beginPath();
    ctx.ellipse(cx + dir * 18, headY + 2, 13, 10, dir * -0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sculpted stone nose ridge & deep sunken cheek grooves
  ctx.strokeStyle = 'rgba(175, 200, 228, 0.45)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx, headY - 8);
  ctx.lineTo(cx - 4, headY + 22);
  ctx.lineTo(cx + 4, headY + 22);
  ctx.stroke();

  for (const dir of [-1, 1]) {
    ctx.strokeStyle = 'rgba(3, 5, 8, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + dir * 32, headY + 12);
    ctx.quadraticCurveTo(cx + dir * 26, headY + 34, cx + dir * 24, headY + 58);
    ctx.stroke();

    // Broken skin wrinkles and stretched scar ridges make the face less flat
    ctx.strokeStyle = 'rgba(162, 184, 205, 0.34)';
    ctx.lineWidth = 1.4;
    for (let w = 0; w < 4; w++) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * (12 + w * 7), headY + 18 + w * 5);
      ctx.quadraticCurveTo(
        cx + dir * (18 + w * 7),
        headY + 34 + w * 7,
        cx + dir * (11 + w * 5),
        headY + 48 + w * 4
      );
      ctx.stroke();
    }
  }

  // Chilling Carved Stone-Teeth Grin (two detailed arched rows with bevel cracks)
  const grinY = headY + 48;
  ctx.fillStyle = '#010204';
  ctx.beginPath();
  ctx.ellipse(cx, grinY + 2, 30, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  const teethCount = 11;
  for (let i = -5; i <= 5; i++) {
    const t = i / 5;
    const tx = cx + t * 25;
    const ty = grinY - (1 - t * t) * 4;
    const tw = 4.2;
    const th = 7.5 - Math.abs(t) * 2.2;
    // Upper stone tooth
    ctx.fillStyle = Math.abs(i) < 3 ? '#dce9f7' : '#9eb6cf';
    ctx.fillRect(tx - tw * 0.44, ty - th * 0.9, tw * 0.88, th);
    // Lower stone tooth
    ctx.fillStyle = Math.abs(i) < 3 ? '#c8daee' : '#859db5';
    ctx.fillRect(tx - tw * 0.44, ty + 2, tw * 0.88, th * 0.85);
  }

  // Jagged lower fangs and torn, wet-looking lip edges
  ctx.fillStyle = '#eef7ff';
  ctx.beginPath();
  ctx.moveTo(cx - 21, grinY + 7);
  ctx.lineTo(cx - 16, grinY + 23);
  ctx.lineTo(cx - 12, grinY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 21, grinY + 7);
  ctx.lineTo(cx + 16, grinY + 23);
  ctx.lineTo(cx + 12, grinY + 8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(132, 16, 28, 0.82)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 31, grinY + 2);
  ctx.quadraticCurveTo(cx, grinY + 17, cx + 31, grinY + 2);
  ctx.stroke();

  // Fine pores and mottled stone/skin grain across the exposed face
  for (let i = 0; i < 90; i++) {
    const px = cx - 34 + rand() * 68;
    const py = headY - 32 + rand() * 148;
    if (Math.abs(px - cx) > 38 && py > headY + 20) continue;
    const pr = 0.35 + rand() * 1.15;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(4, 7, 11, 0.46)' : 'rgba(196, 214, 232, 0.18)';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // D. Electric Cyan-Blue Facial Crack Through Viewer's Right Eye Down Across Cheek
  ctx.save();
  ctx.shadowColor = '#28e6ff';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = '#40eeff';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 17, headY - 34);
  ctx.lineTo(cx + 22, headY - 12);
  ctx.lineTo(cx + 17, headY + 2);
  ctx.lineTo(cx + 25, headY + 22);
  ctx.lineTo(cx + 20, headY + 42);
  ctx.lineTo(cx + 29, headY + 58);
  ctx.stroke();

  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(cx + 17, headY + 2);
  ctx.lineTo(cx + 32, headY + 12);
  ctx.lineTo(cx + 35, headY + 24);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx + 17, headY - 34);
  ctx.lineTo(cx + 22, headY - 12);
  ctx.lineTo(cx + 17, headY + 2);
  ctx.lineTo(cx + 25, headY + 22);
  ctx.stroke();
  ctx.restore();

  // E. Two Piercing Glowing Crimson-Violet Pinpoint Eyes Inside Hollow Sockets
  for (const dir of [-1, 1]) {
    const ex = cx + dir * 18;
    const ey = headY + 2;
    const eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, 22);
    eg.addColorStop(0, '#ffffff');
    eg.addColorStop(0.12, '#fff5df');
    eg.addColorStop(0.18, '#ff2644');
    eg.addColorStop(0.48, 'rgba(215, 22, 95, 0.68)');
    eg.addColorStop(0.72, 'rgba(70, 0, 38, 0.40)');
    eg.addColorStop(1, 'rgba(180, 0, 60, 0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(ex, ey, 22, 0, Math.PI * 2);
    ctx.fill();

    // Narrow lethal pupil slit and reflected rim
    ctx.fillStyle = '#090006';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 2.0, 7.2, dir * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9e8';
    ctx.beginPath();
    ctx.arc(ex - dir * 2.8, ey - 3.2, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // F. Floating Crumbling Stone Shards & Dust Around Throne
  for (let i = 0; i < 42; i++) {
    const side = rand() > 0.5 ? 1 : -1;
    const sx = cx + side * (185 + rand() * 305);
    const sy = headY - 40 + rand() * (H - headY - 90);
    const sz = 4 + rand() * 8;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = side < 0 ? '#8ba2ba' : '#46586b';
    ctx.beginPath();
    ctx.moveTo(-sz, -sz * 0.4);
    ctx.lineTo(sz * 0.7, -sz * 0.8);
    ctx.lineTo(sz, sz * 0.5);
    ctx.lineTo(-sz * 0.5, sz * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  return { colorCanvas: c, heightCanvas: hCan };
}

const FULLSCREEN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const BAYER_8X8 = `
float bayer8x8(vec2 pos) {
  int x = int(mod(floor(pos.x), 8.0));
  int y = int(mod(floor(pos.y), 8.0));
  int b0 = (x & 1) ^ (y & 1);
  int b1 = y & 1;
  int b2 = ((x >> 1) & 1) ^ ((y >> 1) & 1);
  int b3 = (y >> 1) & 1;
  int b4 = ((x >> 2) & 1) ^ ((y >> 2) & 1);
  int b5 = (y >> 2) & 1;
  int m = (b0 << 5) | (b1 << 4) | (b2 << 3) | (b3 << 2) | (b4 << 1) | b5;
  return (float(m) + 0.5) / 64.0;
}
`;

const TUNNEL_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform float uTime;
uniform float uDuration;
uniform vec2 uRes;

${BAYER_8X8}

vec3 hsv2rgb(float h, float s, float v) {
  vec3 k = vec3(1.0, 2.0 / 3.0, 1.0 / 3.0);
  vec3 p = abs(fract(vec3(h) + k) * 6.0 - 3.0);
  return v * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), s);
}

void main() {
  float prog = clamp(uTime / uDuration, 0.0, 1.0);
  vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0) * 2.0;

  float r = max(length(p), 0.001);
  float angle = atan(p.y, p.x);
  float twist = 0.55 * sin(uTime * 1.4 + 0.8 / r) + uTime * 0.45;
  float a = angle + twist;

  float depth = 1.65 / r + uTime * (2.6 + prog * 4.5);
  float ribs = 0.5 + 0.5 * sin(a * 14.0 + sin(depth * 0.7) * 2.0);
  float rings = smoothstep(0.65, 0.98, sin(depth * 2.4));

  float huePulse = 0.5 + 0.5 * sin(depth * 0.28 + uTime * 0.32);
  vec3 lampCol = mix(vec3(1.0, 0.012, 0.20), vec3(0.34, 0.06, 0.96), huePulse);
  lampCol = mix(lampCol, vec3(1.0, 0.035, 0.48), smoothstep(0.12, 0.86, prog) * 0.28);

  float lum = (0.14 + 0.48 * ribs + 0.75 * rings) * smoothstep(0.02, 0.45, r);
  float fadeIn = smoothstep(0.0, 0.14, prog);
  float fadeOut = 1.0 - smoothstep(0.84, 1.0, prog);
  lum *= fadeIn * fadeOut;

  float b = bayer8x8(gl_FragCoord.xy);
  float bit = step(b, clamp(lum, 0.0, 1.0));
  vec3 col = mix(vec3(0.0), lampCol, bit);
  outColor = vec4(col, 1.0);
}
`;

const VOID_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uYaw;
uniform float uPitch;
uniform float uQuake;
uniform float uShakeX;
uniform float uShakeY;
uniform float uVoiceEnergy;
uniform float uHatchGlow;
uniform float uPieceCount;
uniform vec4 uPiecesXZR[6]; // xz = pos, y = radius, w = active

${BAYER_8X8}

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Multi-octave granite & fractured temple rock FBM
float fbmGranite(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    v += amp * valueNoise(p);
    p = p * 2.07 + vec2(17.3, 31.7);
    amp *= 0.5;
  }
  return v;
}

// Sharp ridged fracture veins for cracked cathedral stone
float stoneCracks(vec2 p) {
  float n1 = abs(valueNoise(p * 3.5) - 0.5);
  float n2 = abs(valueNoise(p * 7.8 + 11.2) - 0.5);
  return smoothstep(0.045, 0.004, min(n1, n2));
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  return sdBox(p, b - vec3(r)) - r;
}

float sdEllipsoid(vec3 p, vec3 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k1 > 0.0001 ? k0 * (k0 - 1.0) / k1 : -min(r.x, min(r.y, r.z));
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdTaperedCapsule(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 ba = b - a;
  float h = clamp(dot(p - a, ba) / dot(ba, ba), 0.0, 1.0);
  return length(p - a - ba * h) - mix(ra, rb, h);
}

float cross2D(vec2 a, vec2 b) {
  return a.x * b.y - a.y * b.x;
}

float segmentDistanceSquared2D(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  vec2 delta = pa - ba * h;
  return dot(delta, delta);
}

float sdTriangle2D(vec2 p, vec2 a, vec2 b, vec2 c) {
  float sideA = cross2D(b - a, p - a);
  float sideB = cross2D(c - b, p - b);
  float sideC = cross2D(a - c, p - c);
  bool inside = (sideA >= 0.0 && sideB >= 0.0 && sideC >= 0.0)
    || (sideA <= 0.0 && sideB <= 0.0 && sideC <= 0.0);
  float distanceSquared = min(
    segmentDistanceSquared2D(p, a, b),
    min(segmentDistanceSquared2D(p, b, c), segmentDistanceSquared2D(p, c, a))
  );
  return (inside ? -1.0 : 1.0) * sqrt(distanceSquared);
}

float sdTriangleMembrane(vec3 p, vec2 a, vec2 b, vec2 c, float planeZ, float thickness) {
  float shapeDistance = sdTriangle2D(p.xy, a, b, c);
  float depthDistance = abs(p.z - planeZ) - thickness;
  return length(max(vec2(shapeDistance, depthDistance), 0.0))
    + min(max(shapeDistance, depthDistance), 0.0);
}

float sdTorusXZ(vec3 p, vec2 t) {
  return length(vec2(length(p.xz) - t.x, p.y)) - t.y;
}

float sdTorusXY(vec3 p, vec2 t) {
  return length(vec2(length(p.xy) - t.x, p.z)) - t.y;
}

vec2 unionSdf(vec2 a, vec2 b) {
  return a.x < b.x ? a : b;
}

vec2 smoothUnionSdf(vec2 a, vec2 b, float k) {
  float h = clamp(0.5 + 0.5 * (b.x - a.x) / k, 0.0, 1.0);
  return vec2(mix(b.x, a.x, h) - k * h * (1.0 - h), mix(b.y, a.y, h));
}

// Hooded shadow colossus, animated around a slow hand-to-mouth cigarette draw.
vec2 mapDevil(vec3 p) {
  p.y += 1.1;
  p.x += sin(uTime * 0.42) * 0.045;
  vec2 d = vec2(1000.0, 7.0);
  float breath = sin(uTime * 1.1) * 0.055;
  float drawPhase = mod(uTime + 2.6, 10.0);
  float sip = smoothstep(0.45, 1.25, drawPhase) * (1.0 - smoothstep(5.6, 6.8, drawPhase));

  d = smoothUnionSdf(d, vec2(sdEllipsoid(p - vec3(0.0, 0.92, 5.78), vec3(0.94, 1.42, 0.70)), 1.0), 0.18);
  d = smoothUnionSdf(d, vec2(sdEllipsoid(p - vec3(0.0, 2.12 + breath, 5.52), vec3(1.04, 0.86, 0.72)), 1.0), 0.18);
  d = smoothUnionSdf(d, vec2(sdEllipsoid(p - vec3(0.0, 2.62 + breath, 5.67), vec3(1.48, 0.52, 0.76)), 2.0), 0.14);
  d = smoothUnionSdf(d, vec2(sdEllipsoid(p - vec3(0.0, 1.10, 5.02), vec3(0.78, 1.32, 0.24)), 2.0), 0.12);
  d = smoothUnionSdf(d, vec2(sdEllipsoid(p - vec3(0.0, 2.82, 5.13), vec3(0.50, 0.30, 0.42)), 2.0), 0.10);

  for (int side = -1; side <= 1; side += 2) {
    float s = float(side);
    d = smoothUnionSdf(d, vec2(sdEllipsoid(p - vec3(s * 1.18, 2.55, 5.36), vec3(0.67, 0.48, 0.64)), 2.0), 0.12);
    d = unionSdf(d, vec2(sdTaperedCapsule(p, vec3(s * 1.38, 2.68, 5.30), vec3(s * 1.78, 2.42, 5.38), 0.16, 0.012), 3.0));
    d = smoothUnionSdf(d, vec2(sdTaperedCapsule(p, vec3(s * 0.55, 1.55, 5.20), vec3(s * 0.88, -0.45, 5.38), 0.32, 0.16), 2.0), 0.10);
  }

  vec3 shoulder = vec3(1.12, 2.52, 5.28);
  vec3 restElbow = vec3(1.66, 1.48, 4.92);
  vec3 restWrist = vec3(1.98, 0.58, 4.30);
  vec3 drawElbow = vec3(1.00, 3.10, 4.40);
  vec3 drawWrist = vec3(0.50, 3.12, 3.50);
  vec3 elbow = mix(restElbow, drawElbow, sip);
  vec3 wrist = mix(restWrist, drawWrist, sip);
  d = smoothUnionSdf(d, vec2(sdTaperedCapsule(p, vec3(-1.12, 2.52, 5.28), vec3(-1.62, 1.45, 4.92), 0.44, 0.34), 1.0), 0.12);
  d = smoothUnionSdf(d, vec2(sdTaperedCapsule(p, vec3(-1.62, 1.45, 4.92), vec3(-1.96, 0.58, 4.30), 0.34, 0.25), 1.0), 0.10);
  d = smoothUnionSdf(d, vec2(sdEllipsoid(p - vec3(-2.00, 0.42, 4.18), vec3(0.36, 0.26, 0.34)), 1.0), 0.08);
  d = smoothUnionSdf(d, vec2(sdTaperedCapsule(p, shoulder, elbow, 0.46, 0.34), 1.0), 0.12);
  d = smoothUnionSdf(d, vec2(sdTaperedCapsule(p, elbow, wrist, 0.34, 0.24), 1.0), 0.10);
  d = smoothUnionSdf(d, vec2(sdEllipsoid(p - wrist, vec3(0.24, 0.18, 0.22)), 3.0), 0.08);
  for (int finger = 0; finger < 4; finger++) {
    float f = float(finger) - 1.5;
    vec3 fingerBase = wrist + vec3(-0.08 + f * 0.095, -0.06, -0.10);
    vec3 fingerTip = wrist + vec3(-0.19 + f * 0.095, -0.15, -0.18);
    d = unionSdf(d, vec2(sdTaperedCapsule(p, fingerBase, fingerTip, 0.052, 0.024), 3.0));
  }

  d = smoothUnionSdf(d, vec2(sdEllipsoid(p - vec3(0.0, 3.48, 5.30), vec3(0.79, 0.93, 0.60)), 2.0), 0.08);
  d = smoothUnionSdf(d, vec2(sdEllipsoid(p - vec3(0.0, 3.43, 4.82), vec3(0.47, 0.64, 0.43)), 1.0), 0.06);
  d = smoothUnionSdf(d, vec2(sdEllipsoid(p - vec3(0.0, 2.91, 4.89), vec3(0.48, 0.19, 0.40)), 2.0), 0.05);
  for (int side = -1; side <= 1; side += 2) {
    float s = float(side);
    d = unionSdf(d, vec2(sdEllipsoid(p - vec3(s * 0.19, 3.52, 4.43), vec3(0.13, 0.055, 0.045)), 4.0));
    d = unionSdf(d, vec2(sdTaperedCapsule(p, vec3(s * 0.12, 3.22, 4.40), vec3(s * 0.38, 3.14, 4.43), 0.055, 0.025), 3.0));
  }
  d = unionSdf(d, vec2(sdBox(p - vec3(0.0, 3.06, 4.40), vec3(0.24, 0.055 + uVoiceEnergy * 0.10, 0.045)), 5.0));

  for (int tooth = 0; tooth < 5; tooth++) {
    float x = (float(tooth) - 2.0) * 0.09;
    d = unionSdf(d, vec2(sdTaperedCapsule(p, vec3(x, 3.10, 4.35), vec3(x + 0.008, 3.04, 4.35), 0.03, 0.006), 3.0));
  }

  vec3 cigaretteStart = mix(vec3(2.11, 0.62, 4.10), vec3(0.43, 3.16, 3.12), sip);
  vec3 cigaretteEnd = mix(vec3(1.78, 0.67, 4.08), vec3(-0.30, 3.12, 3.12), sip);
  d = unionSdf(d, vec2(sdTaperedCapsule(p, cigaretteStart, cigaretteEnd, 0.075, 0.055), 6.0));
  d = unionSdf(d, vec2(sdEllipsoid(p - cigaretteStart, vec3(0.11, 0.11, 0.11)), 4.0));
  for (int puff = 0; puff < 4; puff++) {
    float f = float(puff);
    float drift = sin(uTime * 1.35 + f * 1.7) * (0.035 + f * 0.018);
    vec3 smokePos = vec3(0.46 + drift + f * 0.035, 3.28 + f * 0.20, 3.08 + f * 0.025);
    vec3 smokeSize = vec3(0.14 + f * 0.03, 0.17 + f * 0.04, 0.12 + f * 0.025) * (0.03 + sip * 0.97);
    d = unionSdf(d, vec2(sdEllipsoid(p - smokePos, smokeSize), 7.0));
  }

  for (int crest = 0; crest < 5; crest++) {
    float f = float(crest);
    float offset = (f - 2.0) * 0.13;
    float flicker = sin(uTime * 2.4 + f * 1.7) * 0.045;
    float tipY = 4.04 + (1.0 - abs(f - 2.0) * 0.27) + flicker;
    float tipX = offset + sin(uTime * 1.6 + f) * 0.035;
    d = unionSdf(d, vec2(sdTaperedCapsule(p, vec3(offset, 3.74, 4.90), vec3(tipX, tipY, 4.96), 0.085, 0.004), 3.0));
  }
  return d;
}

vec3 devilNormal(vec3 p) {
  const float e = 0.003;
  const vec3 k = vec3(1.0, -1.0, 0.0);
  return normalize(
    k.xyy * mapDevil(p + k.xyy * e).x
    + k.yyx * mapDevil(p + k.yyx * e).x
    + k.yxy * mapDevil(p + k.yxy * e).x
    + k.xxx * mapDevil(p + k.xxx * e).x
  );
}

vec4 traceDevil(vec3 ro, vec3 rd, float maxT) {
  vec3 boundsMin = vec3(-3.8, -1.3, 3.0);
  vec3 boundsMax = vec3(3.5, 7.5, 7.8);
  vec3 invRd = 1.0 / rd;
  vec3 t0 = (boundsMin - ro) * invRd;
  vec3 t1 = (boundsMax - ro) * invRd;
  vec3 tMin = min(t0, t1);
  vec3 tMax = max(t0, t1);
  float nearT = max(max(tMin.x, tMin.y), max(tMin.z, 0.0));
  float farT = min(min(tMax.x, tMax.y), min(tMax.z, maxT));
  if (nearT > farT) return vec4(0.0, 0.0, 0.0, 1e9);

  float t = nearT;
  float material = 7.0;
  bool hit = false;
  for (int i = 0; i < 75; i++) {
    vec3 p = ro + rd * t;
    vec2 scene = mapDevil(p);
    if (scene.x < 0.004) {
      material = scene.y;
      hit = true;
      break;
    }
    t += max(scene.x * 0.75, 0.005);
    if (t > farT) break;
  }
  if (!hit || t >= maxT) return vec4(0.0, 0.0, 0.0, 1e9);

  vec3 p = ro + rd * t;
  vec3 n = devilNormal(p);
  vec3 v = normalize(-rd);
  vec3 lightDir = normalize(vec3(-0.55, 0.8, -0.72));
  float diffuse = max(dot(n, lightDir), 0.0);
  float specular = pow(max(dot(reflect(-lightDir, n), v), 0.0), material == 3.0 ? 44.0 : 24.0);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 1.8);
  float grain = fbmGranite(p.xy * 4.2 + p.zy * 1.9);
  float cracks = stoneCracks(p.xy * 1.8 + p.zy * 1.1);
  float devilSurface = 1.0 - step(3.5, material);
  float crackGlow = smoothstep(0.95, 0.995, cracks) * devilSurface * 0.12;

  vec3 albedo = vec3(0.08, 0.008, 0.012);
  if (material < 1.5) {
    albedo = vec3(0.16, 0.018, 0.022) * (0.68 + grain * 0.72);
  } else if (material < 2.5) {
    albedo = vec3(0.12, 0.01, 0.016);
  } else if (material < 3.5) {
    albedo = vec3(0.32, 0.055, 0.035);
  } else if (material < 4.5) {
    float ember = 0.82 + 0.18 * sin(uTime * 19.0 + p.x * 8.0 + p.y * 3.0);
    albedo = vec3(1.0, 0.018, 0.006) * ember;
  } else if (material < 5.5) {
    albedo = vec3(0.009, 0.002, 0.004);
  } else if (material < 6.5) {
    albedo = vec3(0.76, 0.72, 0.58);
  } else {
    albedo = vec3(0.55, 0.58, 0.58);
  }

  float ambient = 0.1 + 0.17 * max(n.y, 0.0);
  float specularStrength = material > 2.5 && material < 3.5 ? 0.48 : 0.22;

  vec3 scarlet = vec3(1.0, 0.018, 0.008);
  vec3 emberRim = vec3(0.32, 0.012, 0.008);
  vec3 rimGlowCol = mix(emberRim, scarlet, (1.0 - diffuse) * 0.24);
  vec3 color = albedo * (ambient + diffuse * 0.82)
    + rimGlowCol * rim * 1.12
    + vec3(0.42, 0.095, 0.055) * specular * specularStrength
    + scarlet * crackGlow * (0.34 + uVoiceEnergy * 0.28)
    + emberRim * (1.0 - diffuse) * 0.42;

  if (material > 3.5 && material < 4.5) {
    color += scarlet * (0.9 + uVoiceEnergy * 1.1);
  } else if (material > 5.5 && material < 6.5) {
    color += vec3(0.36, 0.22, 0.08);
  } else if (material > 6.5) {
    color += vec3(0.18, 0.28, 0.36);
  }
  if (material > 5.5 && material < 6.5) {
    color = vec3(1.0, 0.68, 0.32);
  } else if (material > 6.5) {
    color = mix(color, vec3(0.62, 0.72, 0.82), 0.72);
  }

  float brightness = max(color.r, max(color.g, color.b));
  float threshold = bayer8x8(gl_FragCoord.xy);
  float dither = step(threshold, clamp(brightness * 1.8, 0.0, 0.72));
  float eyeGlow = material > 3.5 && material < 4.5 ? 0.9 : 0.0;
  float highlight = step(threshold, clamp(rim * 1.45 + specular * 0.35 + eyeGlow - 0.18, 0.0, 0.92));
  float hotCrack = step(threshold, clamp(crackGlow * (0.45 + uVoiceEnergy * 0.18), 0.0, 0.1));
  vec3 ink = vec3(0.009, 0.002, 0.004);
  vec3 devilTone = material > 5.5 && material < 6.5
    ? vec3(0.9, 0.42, 0.12)
    : (material > 6.5
      ? vec3(0.38, 0.4, 0.42)
      : (material > 2.5 && material < 3.5
        ? vec3(0.38, 0.08, 0.05)
        : (material > 1.5 && material < 2.5 ? vec3(0.13, 0.012, 0.02) : vec3(0.22, 0.025, 0.03))));
  vec3 halftone = mix(ink, devilTone, dither);
  halftone = mix(halftone, vec3(0.42, 0.08, 0.05), highlight);
  if (material > 3.5 && material < 4.5) halftone = mix(halftone, scarlet, highlight);
  if (material > 5.5 && material < 6.5) halftone = mix(halftone, vec3(1.0, 0.62, 0.2), highlight);
  if (material > 6.5) halftone = mix(halftone, vec3(0.56, 0.6, 0.62), highlight);
  halftone = mix(halftone, scarlet, hotCrack);
  return vec4(halftone, t);
}

void main() {
  vec2 screen = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0) * 2.0;
  screen += vec2(uShakeX, uShakeY);

  vec3 ro = vec3(0.0, 0.72, -2.5);
  vec3 rd0 = normalize(vec3(screen.x * 0.72, screen.y * 0.72, 1.28));

  float cp = cos(uPitch), sp = sin(uPitch);
  rd0.yz = mat2(cp, -sp, sp, cp) * rd0.yz;
  float cy = cos(uYaw), sy = sin(uYaw);
  rd0.xz = mat2(cy, -sy, sy, cy) * rd0.xz;
  vec3 rd = normalize(rd0);

  vec3 col = vec3(0.006, 0.002, 0.018);
  float lum = 0.04;
  float bestGeomT = 1e9;

  // Cartenon-inspired temple nave: deep stone, a monumental arch and flanking pillars.
  float tBack = rd.z > 0.02 ? (10.0 - ro.z) / rd.z : -1.0;
  if (tBack > 0.0 && tBack < 50.0) {
    vec3 backPos = ro + rd * tBack;
    vec2 wallPos = backPos.xy;
    float stone = fbmGranite(wallPos * 2.1 + vec2(3.7, 1.2));
    float pulse = 0.5 + 0.5 * sin(uTime * 0.8 + uVoiceEnergy * 1.6);
    vec3 wall = vec3(0.012, 0.022, 0.04) + vec3(0.055, 0.095, 0.15) * stone;

    vec2 archPos = wallPos - vec2(0.0, 2.35);
    float archWidth = 3.05;
    bool insideArch = abs(wallPos.x) < archWidth && wallPos.y > -1.4
      && (wallPos.y < 2.35 || dot(archPos, archPos) < archWidth * archWidth);
    float archSides = 1.0 - smoothstep(0.055, 0.16, abs(abs(wallPos.x) - archWidth));
    archSides *= smoothstep(-1.55, -1.25, wallPos.y) * (1.0 - smoothstep(2.25, 2.5, wallPos.y));
    float archCrown = 1.0 - smoothstep(0.055, 0.17, abs(length(archPos) - archWidth));
    archCrown *= smoothstep(2.2, 2.55, wallPos.y);
    float archTrim = max(archSides, archCrown);
    float altarGlow = exp(-dot(wallPos - vec2(0.0, 1.55), wallPos - vec2(0.0, 1.55)) * 0.34)
      * (0.42 + pulse * 0.24);
    vec3 altar = vec3(0.004, 0.009, 0.02) + vec3(0.025, 0.09, 0.18) * stone
      + vec3(0.38, 0.055, 0.025) * altarGlow;
    wall = mix(wall, altar, insideArch ? 1.0 : 0.0);

    float pillarA = 1.0 - smoothstep(0.25, 0.4, abs(abs(wallPos.x) - 2.85));
    float pillarB = 1.0 - smoothstep(0.3, 0.5, abs(abs(wallPos.x) - 4.85));
    float pillarHeight = smoothstep(-1.55, -1.25, wallPos.y) * (1.0 - smoothstep(6.15, 6.55, wallPos.y));
    float pillars = max(pillarA, pillarB * 0.82) * pillarHeight;
    float flutes = 0.72 + 0.28 * sin(wallPos.x * 32.0);
    float capitals = max(1.0 - smoothstep(0.22, 0.36, abs(wallPos.y - 5.55)),
      1.0 - smoothstep(0.18, 0.32, abs(wallPos.y + 0.85)));
    wall += vec3(0.11, 0.19, 0.29) * pillars * flutes;
    wall += vec3(0.13, 0.21, 0.31) * max(pillarA, pillarB * 0.82) * capitals;
    wall += vec3(0.09, 0.17, 0.28) * archTrim;

    float wallGrooves = 1.0 - smoothstep(0.018, 0.055, abs(fract(wallPos.y * 1.6) - 0.5));
    float panelEdge = 1.0 - smoothstep(0.025, 0.075, abs(abs(wallPos.x) - 4.05));
    float runeLines = wallGrooves * panelEdge * (1.0 - step(0.5, sin(wallPos.y * 13.0)));
    vec2 masonryPos = abs(fract((wallPos + vec2(floor(wallPos.y * 0.34) * 1.4, 0.0)) * vec2(0.46, 0.36)) - 0.5);
    float masonryJoints = 1.0 - smoothstep(0.014, 0.045, min(masonryPos.x, masonryPos.y));
    wall += vec3(0.035, 0.09, 0.14) * runeLines + vec3(0.028, 0.052, 0.08) * masonryJoints;
    wall += vec3(0.028, 0.085, 0.17) * altarGlow;

    vec2 idolPos = wallPos - vec2(0.0, 5.35);
    float idolFace = 1.0 - smoothstep(1.82, 2.08, length(vec2(idolPos.x * 0.62, idolPos.y)));
    float idolHalo = 1.0 - smoothstep(0.045, 0.15, abs(length(idolPos + vec2(0.0, 0.22)) - 2.35));
    float idolEyeLeft = exp(-dot(wallPos - vec2(-1.65, 5.55), wallPos - vec2(-1.65, 5.55)) * 34.0);
    float idolEyeRight = exp(-dot(wallPos - vec2(1.65, 5.55), wallPos - vec2(1.65, 5.55)) * 34.0);
    float idolMouth = (1.0 - smoothstep(0.035, 0.1, abs(wallPos.y - 4.55)))
      * (1.0 - smoothstep(0.8, 1.05, abs(wallPos.x)));
    float idolEyes = (idolEyeLeft + idolEyeRight) * (0.55 + pulse * 0.25);
    wall += vec3(0.045, 0.08, 0.12) * idolFace + vec3(0.05, 0.12, 0.2) * idolHalo;
    wall += vec3(0.42, 0.025, 0.012) * idolEyes + vec3(0.025, 0.04, 0.06) * idolMouth;

    float wallLight = pillars * 0.48 + archTrim * 0.56 + capitals * max(pillarA, pillarB * 0.82) * 0.28
      + runeLines * 0.18 + masonryJoints * 0.1 + altarGlow * 0.5 + idolHalo * 0.2 + idolEyes * 0.56 + stone * 0.12;
    col = wall;
    lum = clamp(0.055 + wallLight, 0.0, 0.82);
    bestGeomT = tBack;
  }

  // A small temple skylight remains the return route when the player looks up.
  if (rd.y > 0.02) {
    float tExit = (11.0 - ro.y) / rd.y;
    if (tExit > 0.0 && tExit < 45.0) {
      vec3 exitPos = ro + rd * tExit;
      vec2 exitUv = (exitPos.xz - vec2(0.0, 3.6)) / vec2(1.35, 1.55);
      float exitRadius = length(exitUv);
      float exitRing = 1.0 - smoothstep(0.035, 0.16, abs(exitRadius - 1.0));
      float exitCore = 1.0 - smoothstep(0.48, 0.9, exitRadius);
      float exitGlow = (exitRing * 0.85 + exitCore * 0.24) * (0.12 + 0.88 * uHatchGlow);
      if (exitRadius < 1.15) {
        vec3 exitColor = mix(vec3(0.035, 0.22, 0.72), vec3(0.7, 0.1, 0.035),
          0.5 + 0.5 * sin(uTime * 1.4 + atan(exitUv.y, exitUv.x) * 3.0));
        col = mix(col, exitColor, clamp(exitGlow, 0.0, 1.0));
        lum = max(lum, exitGlow * 0.9);
      }
    }
  }

  // A long, worn stone aisle leads toward the temple altar.
  if (rd.y < -0.01) {
    float tFloor = (-1.4 - ro.y) / rd.y;
    vec3 hitF = ro + rd * tFloor;
    if (tFloor > 0.0 && tFloor < 40.0 && tFloor < bestGeomT) {
      bestGeomT = tFloor;
      vec2 floorPos = hitF.xz;
      vec2 tilePos = abs(fract(floorPos * 0.58) - 0.5);
      float grout = 1.0 - smoothstep(0.012, 0.045, min(tilePos.x, tilePos.y));
      float floorCracks = stoneCracks(hitF.xz * 0.62 + vec2(uTime * 0.008, 0.0));
      float floorGrain = fbmGranite(hitF.xz * 0.72);
      float floorFade = 1.0 - smoothstep(7.0, 22.0, length(hitF.xz - vec2(0.0, 5.0)));
      float altarDistance = length(floorPos - vec2(0.0, 7.5));
      float altarPulse = 0.5 + 0.5 * sin(uTime * 0.8 + uVoiceEnergy * 1.6);
      float altarPool = exp(-altarDistance * 0.34) * (0.35 + altarPulse * 0.18);
      float centerAisle = 1.0 - smoothstep(1.1, 1.8, abs(hitF.x));
      float floorRune = 1.0 - smoothstep(0.025, 0.07, abs(length(floorPos - vec2(0.0, 5.8)) - 1.05));
      float quakeWave = exp(-pow((length(floorPos - vec2(0.0, 4.0)) - 1.0 - uTime * 0.65) * 1.15, 2.0)) * uQuake;

      vec3 floorColor = vec3(0.008, 0.015, 0.026)
        + vec3(0.055, 0.09, 0.14) * floorFade * (0.24 + floorGrain * 0.65)
        + vec3(0.03, 0.055, 0.08) * grout
        + vec3(0.05, 0.15, 0.27) * centerAisle * altarPool
        + vec3(0.055, 0.15, 0.24) * floorRune
        + vec3(0.08, 0.03, 0.02) * quakeWave
        + vec3(0.06, 0.13, 0.2) * floorCracks * 0.16;

      float pShadow = 0.0;
      for (int i = 0; i < 6; i++) {
        if (float(i) >= uPieceCount) break;
        vec4 pd = uPiecesXZR[i];
        if (pd.w > 0.5) {
          float sd = length(hitF.xz - pd.xz);
          pShadow = max(pShadow, 1.0 - smoothstep(pd.y * 0.45, pd.y * 1.35, sd));
        }
      }
      col = floorColor * (1.0 - pShadow * 0.82);
      lum = clamp((0.075 + floorFade * 0.2 + grout * 0.16 + altarPool * centerAisle * 0.28
        + floorRune * 0.1 + quakeWave * 0.24) * (1.0 - pShadow * 0.75), 0.0, 0.78);
    }
  }

  float ditherThreshold = bayer8x8(gl_FragCoord.xy);
  float ditherBit = step(ditherThreshold, clamp(lum, 0.0, 1.0));
  float scanline = 0.96 + 0.04 * sin(gl_FragCoord.y * 0.75);
  float glitch = step(0.985, hash21(vec2(floor(gl_FragCoord.y / 5.0), floor(uTime * 3.0))))
    * (0.08 * uVoiceEnergy + 0.18 * uQuake);
  vec3 finalCol = mix(vec3(0.004, 0.001, 0.013), col * 1.2, ditherBit) * scanline;
  finalCol = mix(finalCol, vec3(1.0, 0.075, 0.018), glitch);

  // Keep the colossus in front of the rift, but behind any closer room geometry.
  vec4 devilHit = traceDevil(ro, rd, bestGeomT);
  if (devilHit.a < bestGeomT) finalCol = devilHit.rgb;
  outColor = vec4(finalCol, 1.0);
}
`;

const VOID_PIECE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
uniform mat4 uModel;
uniform mat4 uViewProj;
out vec3 vNorm;
out vec3 vWorld;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNorm = normalize(mat3(uModel) * aNorm);
  gl_Position = uViewProj * w;
}
`;

const VOID_PIECE_FS = `#version 300 es
precision highp float;
in vec3 vNorm;
in vec3 vWorld;
out vec4 outColor;

uniform vec3 uCamPos;
uniform float uVoiceEnergy;

${BAYER_8X8}

void main() {
  vec3 N = normalize(vNorm);
  vec3 V = normalize(uCamPos - vWorld);

  // Rift-lit obsidian chess pieces with magenta and violet edge light.
  vec3 devilLight = normalize(vec3(0.0, 2.4, 6.2) - vWorld);
  vec3 rimDir = normalize(vec3(-0.6, 0.8, -0.4));
  vec3 halfV = normalize(devilLight + V);

  float ndotl = max(dot(N, devilLight), 0.0);
  float spec = pow(max(dot(N, halfV), 0.0001), 22.0) * 0.55;
  float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.4) * 0.45;
  float rim = max(dot(N, rimDir), 0.0) * 0.28;

  float lum = (pow(max(ndotl, 0.0001), 0.78) * (0.78 + uVoiceEnergy * 0.2) + spec + fresnel + rim + 0.06);
  lum = clamp(lum, 0.0, 1.0);

  float b = bayer8x8(gl_FragCoord.xy);
  float bit = step(b, lum);

  vec3 pieceCol = mix(vec3(0.22, 0.045, 0.34), vec3(1.0, 0.18, 0.56), clamp(spec + fresnel * 0.6, 0.0, 1.0));
  pieceCol = mix(pieceCol, vec3(0.55, 0.22, 1.0), 0.22);
  pieceCol = mix(pieceCol, vec3(1.0, 0.02, 0.22), uVoiceEnergy * 0.42);
  outColor = vec4(mix(vec3(0.012, 0.003, 0.025), pieceCol, bit), 1.0);
}
`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s));
  }
  return s;
}

function makeProg(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p));
  }
  return p;
}

export class VoidRoomEngine {
  constructor(gl, hudCanvas, pieceMeshes, trapConfig, callbacks) {
    this.gl = gl;
    this.hudCanvas = hudCanvas;
    this.hudCtx = hudCanvas.getContext('2d');
    this.pieceMeshes = pieceMeshes;
    this.config = trapConfig || {};
    this.callbacks = callbacks || {};

    this.mode = 'inactive'; // 'inactive' | 'tunnel' | 'void' | 'exiting'
    this.tunnelT = 0;
    this.tunnelDuration = 5.5;
    this.voidT = 0;

    // Camera look inside VOID room
    this.yaw = 0;
    this.pitch = 0.08;
    this.targetYaw = 0;
    this.targetPitch = 0.08;
    this.isDragging = false;
    this.dragMoved = false;
    this.startClientX = 0;
    this.startClientY = 0;
    this.lastClientX = 0;
    this.lastClientY = 0;

    // Chaos physics: quakes, heavy falling chess pieces, camera micro-shake
    this.quake = 0;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.nextVolleyTimer = 2.0;
    this.fallingPieces = [];
    this.hatchGlow = 0.1;
    this.hatchRevealed = false;
    this.exitHintShown = false;

    // Devil spoken voice & interactive Gemini conversation state
    this.chatService = new DevilChatService();
    this.scriptActive = true;
    this.lastSpokenLineIdx = -1;
    this.currentSubtitle = '';
    this.isThinking = false;
    this.voiceGeneration = 0;
    this.voiceSpeaking = false;
    this.voicePulse = 0;
    this.voiceTimer = 0;
    this.voiceEnergy = 0;
    this._bindChatUI();

    // Fullscreen quad VAO
    this.quadVao = gl.createVertexArray();
    gl.bindVertexArray(this.quadVao);
    const qb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.tunnelProg = makeProg(gl, FULLSCREEN_VS, TUNNEL_FS);
    this.voidProg = makeProg(gl, FULLSCREEN_VS, VOID_FS);
    this.voidPieceProg = makeProg(gl, VOID_PIECE_VS, VOID_PIECE_FS);

    this._bindEvents();
  }

  _bindChatUI() {
    this.chatEl = document.getElementById('void-chat');
    this.lineEl = document.getElementById('void-devil-line');
    this.badgeEl = document.getElementById('void-voice-badge');
    this.historyEl = document.getElementById('void-history');
    this.formEl = document.getElementById('void-form');
    this.inputEl = document.getElementById('void-input');
    this.apiStatusEl = document.getElementById('void-api-status');

    if (!this.chatEl) return;

    // Prevent clicks inside chat box from triggering canvas pointer handlers
    ['pointerdown', 'pointermove', 'pointerup', 'wheel'].forEach((evt) => {
      this.chatEl.addEventListener(evt, (e) => e.stopPropagation());
    });

    this.formEl?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = this.inputEl?.value.trim();
      if (!text || this.isThinking) return;
      this.inputEl.value = '';
      await this.sendUserMessage(text);
    });

    this.apiConfigured = null;
    this._setApiStatus('Checking local Gemini configuration...', 'ready');
    this.chatService.checkAvailability().then((configured) => {
      this.apiConfigured = configured;
      this._setApiStatus(configured
        ? 'A Gemini API key was found. Send a message to check whether it works.'
        : 'Add GEMINI_API_KEY to .env and restart serve.ps1 to enable live replies.', 'ready');
    }).catch((err) => {
      this._setApiStatus(`Local chat service unavailable: ${err.message}`, 'error');
    });
  }

  _setApiStatus(message, state = 'ready') {
    if (!this.apiStatusEl) return;
    this.apiStatusEl.textContent = message;
    this.apiStatusEl.dataset.state = state;
  }

  _appendHistory(who, text) {
    if (!this.historyEl) return;
    this.historyEl.hidden = false;
    const row = document.createElement('div');
    row.textContent = `${who}: ${text}`;
    this.historyEl.appendChild(row);
    while (this.historyEl.children.length > 6) {
      this.historyEl.removeChild(this.historyEl.firstChild);
    }
    this.historyEl.scrollTop = this.historyEl.scrollHeight;
  }

  _speakAndDisplay(text, source = null) {
    this.currentSubtitle = text;
    const generation = ++this.voiceGeneration;
    const fallbackDuration = Math.min(3.4, Math.max(1.3, text.length * 0.068));
    this.voiceSpeaking = false;
    this.voicePulse = 0;
    if (this.lineEl) this.lineEl.textContent = text;
    if (this.badgeEl) {
      this.badgeEl.textContent = source === 'gemini' ? 'DEVIL · AI' : 'DEVIL';
      this.badgeEl.classList.add('speaking');
    }
    const voice = sfx.speakDevilLine(text, {
      onStart: () => {
        if (generation === this.voiceGeneration) this.voiceSpeaking = true;
      },
      onBoundary: () => {
        if (generation === this.voiceGeneration) this.voicePulse = 1;
      },
      onEnd: () => {
        if (generation === this.voiceGeneration) {
          this.voiceSpeaking = false;
          this.voicePulse = 0;
        }
      },
      onError: () => {
        if (generation === this.voiceGeneration) {
          this.voiceSpeaking = false;
          this.voiceTimer = Math.max(this.voiceTimer, fallbackDuration);
        }
      },
    });
    this.voiceTimer = voice.duration;
  }

  async sendUserMessage(text) {
    this.scriptActive = false;
    this.isThinking = true;
    this._appendHistory('YOU', text);
    if (this.lineEl) this.lineEl.textContent = '...';
    if (this.badgeEl) this.badgeEl.classList.remove('speaking');
    this._setApiStatus(this.apiConfigured === false ? 'Replying in local demo mode...' : 'The Devil is listening...', 'ready');

    // Dramatic reaction if user provokes the Devil
    if (/(die|kill|fight|hell|devil|no|hate)/i.test(text)) {
      this.shake = Math.max(this.shake, 0.45);
      this._spawnPieceVolley();
    }

    let response;
    try {
      response = await this.chatService.sendMessage(text);
    } catch (err) {
      this.isThinking = false;
      this._setApiStatus(`Gemini request failed: ${err.message}`, 'error');
      if (this.lineEl) this.lineEl.textContent = 'The oracle cannot answer. Read the status below; share only the HTTP code and error, never your API key.';
      return;
    }
    this.isThinking = false;
    if (this.mode !== 'void') return;

    this._appendHistory('DEVIL', response.reply);
    if (response.source === 'gemini') {
      this.apiConfigured = true;
      this._setApiStatus('Gemini is connected. Conversation context is preserved for this visit.', 'ready');
    } else {
      this.apiConfigured = false;
      this._setApiStatus('Local demo response. Add GEMINI_API_KEY to .env for live AI replies.', 'ready');
    }
    this._speakAndDisplay(response.reply, response.source);
  }

  _bindEvents() {
    window.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'void') return;
      sfx.unlock();
      this.isDragging = true;
      this.dragMoved = false;
      this.startClientX = e.clientX;
      this.startClientY = e.clientY;
      this.lastClientX = e.clientX;
      this.lastClientY = e.clientY;
    });

    window.addEventListener('pointermove', (e) => {
      if (this.mode !== 'void') return;
      if (this.isDragging) {
        const total = Math.hypot(e.clientX - this.startClientX, e.clientY - this.startClientY);
        if (total > 5) this.dragMoved = true;
        const dx = e.clientX - this.lastClientX;
        const dy = e.clientY - this.lastClientY;
        this.targetYaw = clamp(this.targetYaw - dx * 0.0028, -0.55, 0.55);
        this.targetPitch = clamp(this.targetPitch + dy * 0.0028, -0.18, 0.88);
      } else if (e.pointerType === 'mouse') {
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
        this.targetYaw = clamp(nx * 0.42, -0.55, 0.55);
        this.targetPitch = clamp(ny * 0.58 + 0.14, -0.18, 0.88);
      }
      this.lastClientX = e.clientX;
      this.lastClientY = e.clientY;

      const overHatch = this._isPointerOnCeilingHatch(e.clientX, e.clientY);
      document.getElementById('c')?.classList.toggle('hovering', overHatch);
    });

    window.addEventListener('pointerup', (e) => {
      if (this.mode !== 'void') return;
      this.isDragging = false;
      if (this._isPointerOnCeilingHatch(e.clientX, e.clientY)) {
        this.exit();
      }
    });
  }

  _isPointerOnCeilingHatch(clientX, clientY) {
    if (this.mode !== 'void') return false;
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const nx = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = -(clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    const screenX = nx * aspect + this.shakeX;
    const screenY = ny + this.shakeY;

    let rx = screenX * 0.72;
    let ry = screenY * 0.72;
    let rz = 1.28;
    const len = Math.hypot(rx, ry, rz) || 1;
    rx /= len; ry /= len; rz /= len;

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const ry1 = ry * cp + rz * sp;
    const rz1 = -ry * sp + rz * cp;

    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const rx2 = rx * cy + rz1 * sy;
    const rz2 = -rx * sy + rz1 * cy;
    const ry2 = ry1;

    if (ry2 <= 0.02) return false;
    const tCeil = (11.0 - 0.72) / ry2;
    const hx = 0 + rx2 * tCeil;
    const hz = -2.5 + rz2 * tCeil;
    const exitRadius = Math.hypot(hx / 1.35, (hz - 3.6) / 1.55);
    return exitRadius < 1.15;
  }

  enterTunnel() {
    this.mode = 'tunnel';
    this.voiceGeneration += 1;
    this.voiceSpeaking = false;
    this.voicePulse = 0;
    this.tunnelT = 0;
    this.voidT = 0;
    this.fallingPieces = [];
    this.hatchGlow = 0.1;
    this.hatchRevealed = false;
    this.lastSpokenLineIdx = -1;
    this.voiceTimer = 0;
    this.voiceEnergy = 0;
    sfx.stopVoice();
    sfx.startTunnel();
  }

  enterVoid() {
    this.mode = 'void';
    this.voidT = 0;
    this.yaw = 0;
    this.pitch = 0.08;
    this.targetYaw = 0;
    this.targetPitch = 0.08;
    this.nextVolleyTimer = 2.2;
    this.scriptActive = true;
    this.lastSpokenLineIdx = -1;
    this.currentSubtitle = '';
    this.isThinking = false;
    this.voiceGeneration += 1;
    this.voiceSpeaking = false;
    this.voicePulse = 0;
    this.voiceTimer = 0;
    this.voiceEnergy = 0;
    this.exitHintShown = false;
    this.shake = 0.45;
    this.chatService.resetSession();
    if (this.historyEl) {
      this.historyEl.innerHTML = '';
      this.historyEl.hidden = true;
    }
    if (this.chatEl) this.chatEl.hidden = false;
    sfx.playArrival();
  }

  exit() {
    if (this.mode !== 'void') return;
    this.mode = 'exiting';
    this.tunnelT = 0;
    this.voiceGeneration += 1;
    this.voiceSpeaking = false;
    this.voiceTimer = 0;
    this.voiceEnergy = 0;
    if (this.chatEl) this.chatEl.hidden = true;
    sfx.stopVoice();
    sfx.stopVoidAmbience();
    sfx.stopTunnel();
    sfx.startTunnel();
    document.getElementById('c')?.classList.remove('hovering');
  }

  _spawnPieceVolley() {
    const types = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];
    const count = 2 + Math.floor(Math.random() * 2);
    this.quake = 1.0;

    for (let i = 0; i < count; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = side * (1.2 + Math.random() * 3.4);
      const z = 0.6 + Math.random() * 4.2;
      this.fallingPieces.push({
        type: types[Math.floor(Math.random() * types.length)],
        x,
        y: 10.5 + Math.random() * 3.0,
        z,
        vy: -2.0,
        scale: 1.05 + Math.random() * 0.45,
        rotX: (Math.random() - 0.5) * 1.6,
        rotY: Math.random() * Math.PI * 2,
        rotZ: (Math.random() - 0.5) * 1.6,
        vRotX: (Math.random() - 0.5) * 5.0,
        vRotZ: (Math.random() - 0.5) * 5.0,
        bounces: 0,
        settled: false,
        age: 0,
      });
    }
    if (this.fallingPieces.length > 6) {
      this.fallingPieces = this.fallingPieces.slice(-6);
    }
  }

  update(dt) {
    if (this.mode === 'inactive') return;

    if (this.mode === 'tunnel' || this.mode === 'exiting') {
      this.tunnelT += dt;
      if (this.tunnelT >= this.tunnelDuration) {
        if (this.mode === 'tunnel') {
          this.enterVoid();
        } else {
          this.mode = 'inactive';
          sfx.stopTunnel();
          sfx.playExit();
          if (this.callbacks.onExit) this.callbacks.onExit();
        }
      }
      return;
    }

    // VOID Room simulation
    this.voidT += dt;
    this.yaw = lerp(this.yaw, this.targetYaw, 1 - Math.exp(-8 * dt));
    this.pitch = lerp(this.pitch, this.targetPitch, 1 - Math.exp(-8 * dt));
    this.quake = Math.max(0, this.quake - dt * 0.7);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.shakeX = (Math.random() - 0.5) * 0.03 * this.shake;
    this.shakeY = (Math.random() - 0.5) * 0.03 * this.shake;

    // Let the visitor start the conversation after one short greeting.
    const lines = this.config.colossusLines || [];
    const slotDur = 3.6;
    if (this.scriptActive) {
      const lineIdx = Math.floor(this.voidT / slotDur);
      if (lineIdx >= 0 && lineIdx < lines.length && lineIdx !== this.lastSpokenLineIdx) {
        this.lastSpokenLineIdx = lineIdx;
        this._speakAndDisplay(lines[lineIdx], 'script');
      } else if (lineIdx >= lines.length) {
        this.scriptActive = false;
      }
    }

    if (this.voiceTimer > 0) {
      this.voiceTimer = Math.max(0, this.voiceTimer - dt);
    }
    if (this.voiceSpeaking || this.voiceTimer > 0) {
      const targetE = Math.min(1, 0.1 + 0.55 * Math.abs(Math.sin(this.voidT * 11.5)) + this.voicePulse * 0.35);
      this.voiceEnergy = lerp(this.voiceEnergy, targetE, 1 - Math.exp(-14 * dt));
      this.voicePulse = Math.max(0, this.voicePulse - dt * 7);
    } else {
      this.voiceEnergy = lerp(this.voiceEnergy, 0, 1 - Math.exp(-6 * dt));
      if (this.badgeEl && !this.isThinking) {
        this.badgeEl.classList.remove('speaking');
      }
    }

    if (!this.exitHintShown && this.voidT >= 20 && !this.isThinking && !this.voiceSpeaking && this.voiceTimer <= 0) {
      this.exitHintShown = true;
      this._speakAndDisplay('Want to leave? Click the circle above me.', 'script');
    }

    // Reveal ceiling hatch after opening lines finish or when looking up
    if (!this.hatchRevealed && (this.voidT > lines.length * slotDur || this.pitch > 0.45)) {
      this.hatchRevealed = true;
      sfx.playHatchLight();
    }
    this.hatchGlow = lerp(this.hatchGlow, this.hatchRevealed ? 1.0 : 0.12, 1 - Math.exp(-3 * dt));

    // Realistic heavy chess piece drops
    this.nextVolleyTimer -= dt;
    if (this.nextVolleyTimer <= 0) {
      this.nextVolleyTimer = 7.5 + Math.random() * 6.0;
      this._spawnPieceVolley();
    }

    for (const p of this.fallingPieces) {
      p.age += dt;
      if (!p.settled) {
        p.vy -= 22.0 * dt;
        p.y += p.vy * dt;
        p.rotX += p.vRotX * dt;
        p.rotZ += p.vRotZ * dt;

        // Calculate clean resting floor contact height so fallen sideways pieces sit ON the floor, not buried
        const tiltSin = Math.max(Math.abs(Math.sin(p.rotX)), Math.abs(Math.sin(p.rotZ)));
        const restY = -1.4 + 0.44 * p.scale * tiltSin;

        if (p.y <= restY) {
          p.y = restY;
          if (Math.abs(p.vy) > 2.2 && p.bounces < 3) {
            const impactStrength = Math.min(1.0, Math.abs(p.vy) / 14.0);
            sfx.playPieceDrop(impactStrength);
            this.shake = Math.max(this.shake, impactStrength * 0.65);
            p.vy = -p.vy * 0.36;
            // Torque on impact tips the piece naturally onto its side
            p.vRotX = p.vRotX * 0.4 + (Math.random() - 0.5) * 4.5;
            p.vRotZ = p.vRotZ * 0.4 + (Math.random() - 0.5) * 4.5;
            p.bounces += 1;
          } else {
            p.vy = 0;
            p.vRotX = 0;
            p.vRotZ = 0;
            p.settled = true;
            // Snap gently onto side rest angle
            if (Math.abs(p.rotX) >= Math.abs(p.rotZ)) {
              p.rotX = (p.rotX >= 0 ? 1 : -1) * 1.46;
              p.rotZ = 0;
            } else {
              p.rotZ = (p.rotZ >= 0 ? 1 : -1) * 1.46;
              p.rotX = 0;
            }
            p.y = -1.4 + 0.44 * p.scale;
          }
        }
      }
    }
    this.fallingPieces = this.fallingPieces.filter((p) => p.age < 15);
  }

  render(lowW, lowH) {
    if (this.mode === 'inactive') return;
    const gl = this.gl;

    if (this.mode === 'tunnel' || this.mode === 'exiting') {
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(this.tunnelProg);
      gl.bindVertexArray(this.quadVao);
      const tunnelTime = this.mode === 'exiting'
        ? this.tunnelDuration - this.tunnelT
        : this.tunnelT;
      gl.uniform1f(gl.getUniformLocation(this.tunnelProg, 'uTime'), tunnelTime);
      gl.uniform1f(gl.getUniformLocation(this.tunnelProg, 'uDuration'), this.tunnelDuration);
      gl.uniform2f(gl.getUniformLocation(this.tunnelProg, 'uRes'), lowW, lowH);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
      this._renderHud(lowW, lowH);
      return;
    }

    // 1. Fractured rift scene and the original Devil sculpt
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.voidProg);
    gl.bindVertexArray(this.quadVao);

    gl.uniform2f(gl.getUniformLocation(this.voidProg, 'uRes'), lowW, lowH);
    gl.uniform1f(gl.getUniformLocation(this.voidProg, 'uTime'), this.voidT);
    gl.uniform1f(gl.getUniformLocation(this.voidProg, 'uYaw'), this.yaw);
    gl.uniform1f(gl.getUniformLocation(this.voidProg, 'uPitch'), this.pitch);
    gl.uniform1f(gl.getUniformLocation(this.voidProg, 'uQuake'), this.quake);
    gl.uniform1f(gl.getUniformLocation(this.voidProg, 'uShakeX'), this.shakeX);
    gl.uniform1f(gl.getUniformLocation(this.voidProg, 'uShakeY'), this.shakeY);
    gl.uniform1f(gl.getUniformLocation(this.voidProg, 'uVoiceEnergy'), this.voiceEnergy);
    gl.uniform1f(gl.getUniformLocation(this.voidProg, 'uHatchGlow'), this.hatchGlow);
    const pieceData = new Float32Array(24);
    const activeCount = Math.min(6, this.fallingPieces.length);
    for (let i = 0; i < activeCount; i++) {
      const fp = this.fallingPieces[i];
      pieceData[i * 4] = fp.x;
      pieceData[i * 4 + 1] = 0.65 * fp.scale;
      pieceData[i * 4 + 2] = fp.z;
      pieceData[i * 4 + 3] = 1.0;
    }
    gl.uniform1f(gl.getUniformLocation(this.voidProg, 'uPieceCount'), activeCount);
    gl.uniform4fv(gl.getUniformLocation(this.voidProg, 'uPiecesXZR'), pieceData);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // 2. Render Realistic 3D Falling & Resting Staunton Chess Pieces
    if (this.fallingPieces.length) {
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);

      const aspect = lowW / Math.max(1, lowH);
      const fovY = 2 * Math.atan(0.78 / 1.28);
      const proj = mat4Perspective(fovY, aspect, 0.2, 60);

      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
      const lookDir = [-sy * cp, sp, cy * cp];
      const eye = [0, 0.72, -2.5];
      const target = [eye[0] + lookDir[0], eye[1] + lookDir[1], eye[2] + lookDir[2]];
      const view = mat4LookAt(eye, target, [0, 1, 0]);
      const vp = mat4Multiply(proj, view);

      gl.useProgram(this.voidPieceProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.voidPieceProg, 'uViewProj'), false, vp);
      gl.uniform3f(gl.getUniformLocation(this.voidPieceProg, 'uCamPos'), eye[0], eye[1], eye[2]);
      gl.uniform1f(gl.getUniformLocation(this.voidPieceProg, 'uVoiceEnergy'), this.voiceEnergy);
      const locM = gl.getUniformLocation(this.voidPieceProg, 'uModel');

      for (const fp of this.fallingPieces) {
        const mesh = this.pieceMeshes[fp.type];
        if (!mesh) continue;
        let m = mat4Translate(fp.x, fp.y, fp.z);
        m = mat4Multiply(m, mat4Scale(fp.scale, fp.scale, fp.scale));
        m = mat4Multiply(m, mat4RotateX(fp.rotX));
        m = mat4Multiply(m, mat4RotateY(fp.rotY));
        m = mat4Multiply(m, mat4RotateZ(fp.rotZ));
        gl.bindVertexArray(mesh.vao);
        gl.uniformMatrix4fv(locM, false, m);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      }
      gl.bindVertexArray(null);
    }

    this._renderHud(lowW, lowH);
  }

  _renderHud(lowW, lowH) {
    const ctx = this.hudCtx;
    if (this.hudCanvas.width !== lowW || this.hudCanvas.height !== lowH) {
      this.hudCanvas.width = lowW;
      this.hudCanvas.height = lowH;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, lowW, lowH);

    if (this.mode !== 'void') return;
  }
}
