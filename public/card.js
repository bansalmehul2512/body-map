// Draws the picture people can save or share. It is made in the browser and sent nowhere.
const W = 1080, H = 1350, SIDE = 64;

export function drawCard({ title, sub, stats, shots, captions, legend, heading, rows, footer, look }) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;
  const write = (text, x, y, { size = 28, weight = 400, colour = look.text, align = 'left', max } = {}) => {
    c.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`; c.fillStyle = colour; c.textAlign = align; c.fillText(text, x, y, max);
  };
  const box = (x, y, w, h, r, colour) => { c.fillStyle = colour; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  c.fillStyle = look.page; c.fillRect(0, 0, W, H);

  write(title, SIDE, 104, { size: 54, weight: 700, max: W - SIDE * 2 });
  write(sub, SIDE, 148, { size: 26, colour: look.muted });
  box(SIDE, 180, W - SIDE * 2, 730, 24, look.surface);
  const half = (W - SIDE * 2) / 2;
  shots.forEach((shot, i) => {
    c.drawImage(shot, SIDE + half * i, 230, half, 590);
    write(captions[i], SIDE + half * (i + 0.5), 222, { size: 24, weight: 600, align: 'center', max: half - 30 });
  });
  write(legend.title, SIDE + 32, 850, { size: 22, colour: look.muted });
  const step = 90, left = W - SIDE - 32 - step * legend.colours.length;
  legend.colours.forEach((colour, i) => { box(left + i * step, 834, step - 4, 16, 3, colour); write(legend.labels[i], left + i * step, 880, { size: 20, colour: look.muted }); });

  stats.forEach(([value, label], i) => {
    const x = SIDE + ((W - SIDE * 2) / 3) * i;
    write(value, x, 974, { size: 42, weight: 700 }); write(label, x, 1006, { size: 22, colour: look.muted });
  });
  write(heading, SIDE, 1062, { size: 24, weight: 600 });
  rows.forEach(([name, share, value], i) => {
    const y = 1100 + i * 40;
    write(name, SIDE, y, { size: 24 });
    if (share > 0) box(250, y - 17, Math.max(3, (W - SIDE - 250 - 210) * share), 18, [0, 6, 6, 0], look.bar);
    write(value, W - SIDE, y, { size: 24, weight: 600, align: 'right' });
  });
  write(footer, SIDE, H - 34, { size: 20, colour: look.muted });
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('No picture'))), 'image/png'));
}

/** Phones get their share sheet; computers get a file. */
export async function handOver(blob, name) {
  const file = new File([blob], name, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (error) { if (error.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10e3);
}
