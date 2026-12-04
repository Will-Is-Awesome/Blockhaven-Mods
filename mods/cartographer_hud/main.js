// Cartographer: a live minimap in the top-right corner with coordinates,
// biome and time of day. Press M to switch between small, large and hidden.
export default function init(api) {
  const SIZES = [{ px: 152, scale: 1 }, { px: 260, scale: 2 }, null];
  let mode = 0;
  const RES = 128; // map cells (blocks) across
  const BAND = 16; // rows redrawn per tick

  const wrap = document.createElement('div');
  wrap.id = 'cartographer';
  wrap.style.cssText = 'position:fixed;top:12px;right:12px;pointer-events:none;display:flex;flex-direction:column;align-items:stretch;gap:4px;font:11.5px/1.35 system-ui,sans-serif;color:rgba(236,235,230,.85);';
  const frame = document.createElement('div');
  frame.style.cssText = 'position:relative;border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,.12);box-shadow:0 6px 24px rgba(0,0,0,.3);background:#111';
  const map = document.createElement('canvas');
  map.width = map.height = RES;
  map.style.cssText = 'display:block;width:100%;height:100%;image-rendering:pixelated';
  const arrow = document.createElement('canvas');
  arrow.width = arrow.height = 64;
  arrow.style.cssText = 'position:absolute;left:50%;top:50%;width:18px;height:18px;transform:translate(-50%,-50%)';
  const info = document.createElement('div');
  info.style.cssText = 'padding:5px 9px;border-radius:8px;background:rgba(14,15,17,.5);backdrop-filter:blur(6px);font-variant-numeric:tabular-nums;white-space:nowrap';
  frame.append(map, arrow);
  wrap.append(frame, info);

  const ctx = map.getContext('2d');
  const img = ctx.createImageData(RES, RES);
  const actx = arrow.getContext('2d');
  actx.fillStyle = '#f3ead2'; actx.strokeStyle = 'rgba(0,0,0,.7)'; actx.lineWidth = 5;
  actx.beginPath(); actx.moveTo(32, 4); actx.lineTo(56, 58); actx.lineTo(32, 46); actx.lineTo(8, 58); actx.closePath();
  actx.stroke(); actx.fill();

  function layout() {
    const s = SIZES[mode];
    wrap.style.display = s ? 'flex' : 'none';
    if (s) { frame.style.width = frame.style.height = `${s.px}px`; wrap.style.width = `${s.px}px`; }
  }
  layout();

  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' || e.repeat || !document.pointerLockElement) return;
    mode = (mode + 1) % SIZES.length;
    layout();
    row = 0;
  });

  // ---------- colors ----------
  const WATER = api.id('WATER');
  const colors = new Map();
  const colorOf = (id) => {
    if (!colors.has(id)) {
      const b = api.blocks.info(id);
      colors.set(id, (b && b.color) || [90, 90, 90]);
    }
    return colors.get(id);
  };
  const WATER_RGB = [52, 92, 140];

  let center = null, row = 0, heights = new Int16Array(RES);
  function drawRows(scale) {
    const [cx, cz] = center;
    const half = (RES * scale) / 2;
    const d = img.data;
    for (let n = 0; n < BAND && row < RES; n++, row++) {
      const z = Math.floor(cz - half + row * scale);
      for (let col = 0; col < RES; col++) {
        const x = Math.floor(cx - half + col * scale);
        const i = (row * RES + col) * 4;
        if (!api.world.isLoaded(x, z)) { d[i] = d[i + 1] = d[i + 2] = 17; d[i + 3] = 255; heights[col] = -1; continue; }
        const y = api.world.topY(x, z);
        let rgb = colorOf(api.world.getBlock(x, y, z));
        let k = 1;
        // Water over the ground: tint by depth.
        let depth = 0;
        while (depth < 12 && api.world.getBlock(x, y + 1 + depth, z) === WATER) depth++;
        if (depth) {
          const t = Math.min(1, 0.45 + depth * 0.06);
          rgb = [rgb[0] + (WATER_RGB[0] - rgb[0]) * t, rgb[1] + (WATER_RGB[1] - rgb[1]) * t, rgb[2] + (WATER_RGB[2] - rgb[2]) * t];
        } else {
          // Light from the north-west: brighter going uphill, darker going down.
          const prev = heights[col];
          if (prev >= 0) k = y > prev ? 1.14 : y < prev ? 0.84 : 1;
        }
        heights[col] = depth ? y + depth : y;
        d[i] = rgb[0] * k; d[i + 1] = rgb[1] * k; d[i + 2] = rgb[2] * k; d[i + 3] = 255;
      }
    }
  }

  const clock = (t) => {
    const mins = Math.floor((((t * 24 + 6) % 24) * 60));
    return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  };
  const pretty = (b) => b.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

  let mounted = false, infoTimer = 0;
  api.events.on('tick', ({ dt }) => {
    if (!mounted) {
      const game = document.getElementById('game');
      (game ? game.after(wrap) : document.body.append(wrap));
      mounted = true;
    }
    const s = SIZES[mode];
    if (!s) return;
    const [px, py, pz] = api.player.position();
    // Start a new sweep around the current position once the last one finishes.
    if (row >= RES || !center) {
      if (center) ctx.putImageData(img, 0, 0);
      center = [px, pz];
      row = 0;
      heights.fill(-1);
    }
    drawRows(s.scale);
    // The map is drawn around where the sweep started; keep the arrow on the player.
    const off = (v, c) => ((v - c) / (RES * s.scale)) * s.px;
    const [lx, , lz] = api.player.look();
    arrow.style.transform = `translate(calc(-50% + ${off(px, center[0])}px), calc(-50% + ${off(pz, center[1])}px)) rotate(${Math.atan2(lx, -lz)}rad)`;
    if ((infoTimer -= dt) <= 0) {
      infoTimer = 0.25;
      const t = api.world.getTime();
      info.textContent = `${Math.floor(px)}, ${Math.floor(py)}, ${Math.floor(pz)} · ${pretty(api.world.biome(px, pz))} · ${clock(t)}${api.world.isNight() ? ' ☾' : ''}`;
    }
  });
}
