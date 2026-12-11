/*! Diamond wipe adapted from patch-gg/pixelfx, src/fx/transitions/diamond-wipe.js.
 * MIT, Copyright (c) 2026 Patch and Hugo Duprez. See vendor/pixelfx-blink-in.js. */
const fps = 24, frames = 2 * fps;

// Precompute the diagonal wave in button coordinates. Draw its facets at the
// seal canvas's actual resolution so the leading edge stays sharp on phones.
const wave = Array.from({length: frames}, (_, frame) => {
  const facets = [];
  for (let row = 0; row < 9; row++) {
    const y = 8 + row * 8;
    for (let x = 6 + (row % 2) * 8; x < 86; x += 16) {
      const start = (x + .6 * y) / 145;
      const phase = (frame / fps - start) / .36;
      if (phase <= 0 || phase >= 1) continue;
      const radius = 6.5 * Math.sin(Math.PI * phase);
      facets.push({x, y, radius});
    }
  }
  return facets;
});

// At full size the slam facets meet edge to edge. Keep their gold seams
// inside the same circular clip and below the release label.
function drawSlamFacets(ctx, facets, frame) {
  // The amber glint trails the same diagonal as the growing facets.
  const x = frame / fps * 145 - 52;
  const glint = ctx.createLinearGradient(x - 31, 0, x + 9, 24);
  glint.addColorStop(0, 'rgba(255,172,45,0)');
  glint.addColorStop(.55, 'rgba(255,177,44,.64)');
  glint.addColorStop(1, 'rgba(255,190,55,0)');
  ctx.fillStyle = glint; ctx.fillRect(0, 0, 84, 84);
  ctx.beginPath();
  for (const {x, y, radius} of facets) {
    const r = Math.min(8, radius * 1.8);
    ctx.moveTo(x - r, y); ctx.lineTo(x, y - r);
    ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.closePath();
  }
  ctx.fillStyle = 'rgba(89,34,21,.48)';
  ctx.fill();
  ctx.strokeStyle = '#ffd664'; ctx.lineWidth = .4; ctx.stroke();
  ctx.beginPath();
  for (const {x, y, radius} of facets) {
    const r = Math.min(8, radius * 1.8);
    ctx.moveTo(x - r, y); ctx.lineTo(x, y); ctx.lineTo(x, y - r);
    ctx.moveTo(x + r, y); ctx.lineTo(x, y); ctx.lineTo(x, y + r);
  }
  ctx.fillStyle = 'rgba(255,173,38,.36)'; ctx.fill();
  ctx.strokeStyle = '#fff8b9'; ctx.lineWidth = .52; ctx.stroke();
  ctx.fillStyle = '#fffde1';
  for (const {x, y, radius} of facets) {
    if (radius > 5) ctx.fillRect(x - .65, y - .65, 1.3, 1.3);
  }
}

export function drawReadyDiamonds(ctx, palette, frameIndex, slam = false) {
  const facets = wave[frameIndex];
  if (!facets.length) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(42, 42, 34.7, 0, 2 * Math.PI);
  ctx.clip();
  if (slam) {
    drawSlamFacets(ctx, facets, frameIndex);
    ctx.restore();
    return;
  }

  ctx.beginPath();
  for (const {x, y, radius} of facets) {
    ctx.moveTo(x - radius, y);
    ctx.lineTo(x, y - radius);
    ctx.lineTo(x + radius, y);
    ctx.lineTo(x, y + radius);
    ctx.closePath();
  }
  ctx.fillStyle = palette.rim;
  ctx.globalAlpha = .26;
  ctx.fill();

  // Only the leading facets catch the highlight. The icon remains readable
  // through the sweep, and each facet clears as the wave passes.
  ctx.beginPath();
  for (const {x, y, radius} of facets) {
    ctx.moveTo(x - radius, y);
    ctx.lineTo(x, y - radius);
    ctx.lineTo(x, y - radius * .42);
    ctx.closePath();
  }
  ctx.fillStyle = palette.core;
  ctx.globalAlpha = .78;
  ctx.fill();
  ctx.restore();
}

export function readyDiamondFrame(elapsed) {
  return Math.floor(Math.max(0, elapsed) * fps) % frames;
}
