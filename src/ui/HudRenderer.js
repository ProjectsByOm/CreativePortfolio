// Crisp 1-bit thresholded pixel-serif HUD renderer (matches 3x pixelated WebGL canvas)

const COLOR_NEG = [12, 12, 14];
const COLOR_BLA = [200, 255, 232];

export function renderPixelTextBitmap(text, fontSpec, fg = COLOR_BLA, bg = null, outline = COLOR_NEG) {
  const scratch = document.createElement('canvas');
  const ctx = scratch.getContext('2d', { willReadFrequently: true });
  ctx.font = fontSpec;
  const metrics = ctx.measureText(text);
  const padX = bg ? 4 : 2;
  const padY = bg ? 3 : 2;
  const fontSizeMatch = fontSpec.match(/(\d+)px/);
  const fontPx = fontSizeMatch ? parseInt(fontSizeMatch[1], 10) : 12;

  const w = Math.max(8, Math.ceil(metrics.width) + padX * 2);
  const h = Math.max(10, Math.ceil(fontPx * 1.35) + padY * 2);
  scratch.width = w;
  scratch.height = h;

  ctx.clearRect(0, 0, w, h);
  ctx.font = fontSpec;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, Math.floor(w / 2), Math.floor(h / 2) + 0.5);

  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const mask = new Uint8Array(w * h);

  for (let i = 0; i < w * h; i++) {
    mask[i] = data[i * 4 + 3] >= 108 ? 1 : 0;
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;

      if (mask[idx]) {
        data[p] = fg[0];
        data[p + 1] = fg[1];
        data[p + 2] = fg[2];
        data[p + 3] = 255;
      } else if (bg) {
        data[p] = bg[0];
        data[p + 1] = bg[1];
        data[p + 2] = bg[2];
        data[p + 3] = 255;
      } else if (outline) {
        // 1px dark halo for crisp contrast over dithered tiles
        const hasNeighbor =
          (x > 0 && mask[idx - 1]) ||
          (x < w - 1 && mask[idx + 1]) ||
          (y > 0 && mask[idx - w]) ||
          (y < h - 1 && mask[idx + w]);
        if (hasNeighbor) {
          data[p] = outline[0];
          data[p + 1] = outline[1];
          data[p + 2] = outline[2];
          data[p + 3] = 255;
        } else {
          data[p + 3] = 0;
        }
      } else {
        data[p + 3] = 0;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return scratch;
}

export function renderTitleCanvas(canvasEl, titleText) {
  const bitmap = renderPixelTextBitmap(titleText, '600 16px "Lora", Georgia, serif', COLOR_BLA, null, null);
  const scale = 3;
  canvasEl.width = bitmap.width;
  canvasEl.height = bitmap.height;
  canvasEl.style.width = `${bitmap.width * scale}px`;
  canvasEl.style.height = `${bitmap.height * scale}px`;
  const ctx = canvasEl.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, bitmap.width, bitmap.height);
  ctx.drawImage(bitmap, 0, 0);
}

export class HudRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cache = new Map();
    this.promptAlpha = 1;
    this.liftAlpha = 0;
  }

  _getBitmap(key, text, fontSpec, fg, bg, outline) {
    if (!this.cache.has(key)) {
      this.cache.set(key, renderPixelTextBitmap(text, fontSpec, fg, bg, outline));
    }
    return this.cache.get(key);
  }

  clearCache() {
    this.cache.clear();
  }

  render(state, dt = 0.016) {
    const { lowW, lowH, selectedId, hoveredId, draggedId, hasPannedAway, hideAll, entities } = state;
    if (this.canvas.width !== lowW || this.canvas.height !== lowH) {
      this.canvas.width = lowW;
      this.canvas.height = lowH;
    }

    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, lowW, lowH);
    if (hideAll) return;

    const fontLabel = '600 15px "Lora", Georgia, serif';
    const fontPrompt = '600 16px "Lora", Georgia, serif';

    // Fade "Drag to move around" when panned away or a piece is selected
    const targetPromptAlpha = !selectedId && !hasPannedAway ? 1 : 0;
    this.promptAlpha += (targetPromptAlpha - this.promptAlpha) * Math.min(1, dt * 7);

    // Fade "Lift it to go back" when a piece is selected
    const targetLiftAlpha = selectedId ? 1 : 0;
    this.liftAlpha += (targetLiftAlpha - this.liftAlpha) * Math.min(1, dt * 6);

    if (!selectedId) {
      // Draw interactive piece labels above each standing piece
      for (const item of entities) {
        if (!item.proj) continue;
        const isHovered = hoveredId === item.id || draggedId === item.id;
        let bmp;
        if (isHovered) {
          // Invert badge on hover (#c8ffe8 bg / #0c0c0e text, or inverted on bright tile)
          bmp = item.proj.isLightTile
            ? this._getBitmap(`hov-light-${item.id}`, item.label, fontLabel, COLOR_BLA, COLOR_NEG, null)
            : this._getBitmap(`hov-dark-${item.id}`, item.label, fontLabel, COLOR_NEG, COLOR_BLA, null);
        } else {
          bmp = this._getBitmap(`idle-${item.id}`, item.label, fontLabel, COLOR_BLA, null, COLOR_NEG);
        }

        const x = Math.round(item.proj.topX - bmp.width / 2);
        const y = Math.round(item.proj.topY - bmp.height - 6);
        ctx.drawImage(bmp, x, y);
      }
    } else if (this.liftAlpha > 0.05 && window.innerWidth > 768) {
      // Draw "Lift it to go back" above the fallen piece on desktop/tablet
      const selectedItem = entities.find((e) => e.id === selectedId);
      if (selectedItem && selectedItem.proj) {
        const isHovered = hoveredId === selectedId;
        const bmp = isHovered
          ? this._getBitmap('lift-hov', 'Lift it to go back', fontLabel, COLOR_NEG, COLOR_BLA, null)
          : this._getBitmap('lift-idle', 'Lift it to go back', fontLabel, COLOR_BLA, null, COLOR_NEG);

        let x = Math.round(selectedItem.proj.centerX - bmp.width / 2);
        // Keep "Lift it to go back" inside the left column so it never touches section text
        if (lowW > 384) {
          x = Math.max(8, Math.min(x, Math.round(lowW * 0.34 - bmp.width)));
        }
        const y = Math.round(selectedItem.proj.topY - bmp.height - 14);
        ctx.save();
        ctx.globalAlpha = this.liftAlpha;
        ctx.drawImage(bmp, x, y);
        ctx.restore();
      }
    }

    // Draw "Drag to move around" centered near bottom
    if (this.promptAlpha > 0.04) {
      const promptBmp = this._getBitmap(
        'drag-prompt',
        'Drag to move around',
        fontPrompt,
        COLOR_BLA,
        null,
        COLOR_NEG
      );
      const px = Math.round((lowW - promptBmp.width) / 2);
      const py = Math.round(lowH - promptBmp.height - 22);
      ctx.save();
      ctx.globalAlpha = this.promptAlpha;
      ctx.drawImage(promptBmp, px, py);
      ctx.restore();
    }
  }
}
