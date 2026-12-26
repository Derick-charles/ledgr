// Draws a shareable recap card (1080 x 1350 PNG) on a canvas. Nothing is
// uploaded: the picture is made in the browser and downloaded.
const W = 1080, H = 1350;
const POS = '#3DDC97', NEG = '#FF6B8A';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// spec: { kicker, title, headline, headTone ('pos'|'neg'|''), headSub, tiles: [{label,value}], bars?: [{label,value}], goalsLine?, footer }
export function drawShareCard(spec) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const display = '"Space Grotesk", "Inter", system-ui, sans-serif';
  const mono = '"JetBrains Mono", ui-monospace, monospace';
  const body = '"Inter", system-ui, sans-serif';

  ctx.fillStyle = '#0A0C16'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.85, 0, 0, W * 0.85, 0, 900);
  g.addColorStop(0, 'rgba(79,216,232,0.22)'); g.addColorStop(1, 'rgba(79,216,232,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(0, H, 0, 0, H, 900);
  g2.addColorStop(0, 'rgba(139,127,255,0.2)'); g2.addColorStop(1, 'rgba(139,127,255,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#4FD8E8'; ctx.font = `600 28px ${body}`;
  ctx.fillText(spec.kicker.toUpperCase().split('').join(String.fromCharCode(8202)), 80, 120);

  ctx.fillStyle = '#E8EAF6'; ctx.font = `700 76px ${display}`;
  ctx.fillText(spec.title, 80, 240);

  ctx.fillStyle = '#9AA0C0'; ctx.font = `500 30px ${body}`;
  ctx.fillText(spec.label || 'Net result', 80, 340);
  ctx.fillStyle = spec.headTone === 'neg' ? NEG : spec.headTone === 'pos' ? POS : '#E8EAF6';
  ctx.font = `700 150px ${mono}`;
  ctx.fillText(spec.headline, 76, 490);
  if (spec.headSub) { ctx.fillStyle = '#9AA0C0'; ctx.font = `500 40px ${mono}`; ctx.fillText(spec.headSub, 80, 560); }

  let y = 640;
  if (spec.bars && spec.bars.length) {
    const max = Math.max(1e-9, ...spec.bars.map((b) => Math.abs(b.value)));
    const bw = 62, gap = 14, base = y + 130, startX = 80;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(startX, base); ctx.lineTo(startX + spec.bars.length * (bw + gap) - gap, base); ctx.stroke();
    spec.bars.forEach((b, i) => {
      const h = Math.max(b.value === 0 ? 0 : 6, (Math.abs(b.value) / max) * 120);
      const x = startX + i * (bw + gap);
      ctx.fillStyle = b.value >= 0 ? POS : NEG;
      if (b.empty) ctx.fillStyle = 'rgba(255,255,255,0.1)';
      roundRect(ctx, x, b.value >= 0 ? base - h : base, bw, b.empty ? 6 : h, 8); ctx.fill();
      ctx.fillStyle = '#9AA0C0'; ctx.font = `500 20px ${body}`; ctx.textAlign = 'center'; ctx.fillText(b.label, x + bw / 2, base + 150); ctx.textAlign = 'left';
    });
    y = base + 190;
  }

  const tiles = spec.tiles || [];
  const tw = (W - 160 - (tiles.length - 1) * 20) / Math.max(1, tiles.length);
  tiles.forEach((t, i) => {
    const x = 80 + i * (tw + 20);
    ctx.fillStyle = '#12152A'; roundRect(ctx, x, y, tw, 180, 24); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 2; roundRect(ctx, x, y, tw, 180, 24); ctx.stroke();
    ctx.fillStyle = '#9AA0C0'; ctx.font = `600 22px ${body}`; ctx.fillText(t.label.toUpperCase(), x + 28, y + 50);
    ctx.fillStyle = t.tone === 'neg' ? NEG : t.tone === 'pos' ? POS : '#E8EAF6'; ctx.font = `700 52px ${mono}`;
    let size = 52; while (ctx.measureText(t.value).width > tw - 56 && size > 26) { size -= 2; ctx.font = `700 ${size}px ${mono}`; }
    ctx.fillText(t.value, x + 28, y + 125);
  });
  y += 180 + 40;

  if (spec.goalsLine) {
    ctx.fillStyle = 'rgba(61,220,151,0.1)'; roundRect(ctx, 80, y, W - 160, 96, 24); ctx.fill();
    ctx.fillStyle = POS; ctx.font = `600 34px ${body}`; ctx.fillText(spec.goalsLine, 112, y + 60);
  }

  ctx.fillStyle = '#7F86A8'; ctx.font = `500 24px ${body}`;
  ctx.fillText(spec.footer || 'Made with LEDGR', 80, H - 70);
  return canvas;
}

export function downloadCanvas(canvas, filename) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) { reject(new Error('Could not make the image.')); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      resolve();
    }, 'image/png');
  });
}
