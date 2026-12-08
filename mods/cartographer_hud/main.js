// Cartographer: a live minimap in the top-right corner with coordinates,
// biome and time of day. Press M to switch between small, large and hidden.
//
// The minimap and its key are drawn and read with the page (document, keydown, pointer lock):
// mod API 1.3 has no way to draw on the screen or read a key (see docs/api-gaps.md).

const WATER_RGB = [52, 92, 140];
// Per api: block id -> its name if it is a fluid, else null (blocks.info is looked up once per id).
const fluidNames = new WeakMap();

/**
 * The biome name the info line shows for a player at x, y, z: below ground (under the column's top
 * solid block) in an underground biome, that biome's name; otherwise the surface biome's. Names come
 * from api.biomes.info.
 */
export function biomeText(api, x, y, z) {
  const under = Math.floor(y) < api.world.topY(x, z) ? api.world.underBiome(x, y, z) : null;
  const key = under || api.world.biome(x, z);
  return api.biomes.info(key)?.name ?? key;
}

/**
 * How the minimap draws the column at x, z: { rgb, height, fluid }. The top solid block's colour
 * (colorOf(id)), under any fluid standing on it (water sources and flowing water, lava, a mod's
 * fluid; up to 12 deep): water tints it blue by depth, any other fluid is drawn in its own colour.
 * `fluid` is the fluid's block name or null; `height` the top of the ground or the fluid.
 */
export function column(api, x, z, colorOf) {
  const y = api.world.topY(x, z);
  let rgb = colorOf(api.world.getBlock(x, y, z));
  if (!fluidNames.has(api)) fluidNames.set(api, new Map());
  const names = fluidNames.get(api);
  const fluidName = (b) => {
    if (!names.has(b)) { const info = b ? api.blocks.info(b) : null; names.set(b, info && info.shape === 'fluid' ? info.name : null); }
    return names.get(b);
  };
  let depth = 0, fluid = null, fluidId = 0;
  while (depth < 12) {
    const b = api.world.getBlock(x, y + 1 + depth, z);
    const name = fluidName(b);
    if (!name) break;
    if (!fluid) { fluid = name; fluidId = b; }
    depth++;
  }
  if (!depth) return { rgb, height: y, fluid: null };
  if (fluid === 'Water') {
    const t = Math.min(1, 0.45 + depth * 0.06);
    rgb = rgb.map((v, i) => v + (WATER_RGB[i] - v) * t);
  } else rgb = colorOf(fluidId);
  return { rgb, height: y + depth, fluid };
}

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
  const colors = new Map();
  const colorOf = (id) => {
    if (!colors.has(id)) {
      const b = api.blocks.info(id);
      colors.set(id, (b && b.color) || [90, 90, 90]);
    }
    return colors.get(id);
  };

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
        const c = column(api, x, z, colorOf);
        let k = 1;
        if (!c.fluid) {
          // Light from the north-west: brighter going uphill, darker going down.
          const prev = heights[col];
          if (prev >= 0) k = c.height > prev ? 1.14 : c.height < prev ? 0.84 : 1;
        }
        heights[col] = c.height;
        d[i] = c.rgb[0] * k; d[i + 1] = c.rgb[1] * k; d[i + 2] = c.rgb[2] * k; d[i + 3] = 255;
      }
    }
  }

  const clock = (t) => {
    const mins = Math.floor((((t * 24 + 6) % 24) * 60));
    return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  };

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
      info.textContent = `${Math.floor(px)}, ${Math.floor(py)}, ${Math.floor(pz)} · ${biomeText(api, px, py, pz)} · ${clock(t)}${api.world.isNight() ? ' ☾' : ''}`;
    }
  });
}
