// Cartographer: a live minimap in the top-right corner with coordinates, biome and time of day.
// Press M (rebindable in Settings > Controls, under Mods) to switch between a close view, a wide
// view and hidden.
//
// The map is drawn in the HUD panel the game gives a mod (api.ui.panel, mod API 1.4): the game
// places it, hides it with the HUD (F1), behind screens and menus and on the death screen, and never
// lets it cover its own bars. The key is a mod key (api.keys). Everything shown comes from the API.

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

/** The minimap's views, switched with its key: how many blocks one map cell covers (cells are whole pixels: 2 x 2); null is hidden. */
export const VIEWS = [{ name: 'close', scale: 4 / 3 }, { name: 'wide', scale: 8 / 3 }, null];
/** The panel's size on screen: the map, and two lines of text under it. */
export const MAP_PX = 192, TEXT_PX = 32;

export default function init(api) {
  // A client mod (mod API 2.0): it only reads and draws, in the game of the player who has it. A
  // server needs no copy of it, and players without it can join the same server.
  if (api.side !== 'client') return;
  let mode = 0;
  const RES = 96; // map cells across: 128 blocks in the close view, 256 in the wide one; each cell 2 x 2 pixels
  const BAND = 16; // rows redrawn per tick

  // The map is swept into an off-screen canvas, then scaled onto the panel with the arrow and text.
  const map = new OffscreenCanvas(RES, RES);
  const ctx = map.getContext('2d');
  const img = ctx.createImageData(RES, RES);
  let panel = null, pctx = null;

  api.keys.register('Minimap view', 'KeyM', () => {
    mode = (mode + 1) % VIEWS.length;
    if (panel) panel.show(VIEWS[mode] !== null);
    center = null;
  });
  api.events.on('ready', () => {
    panel = api.ui.panel({ corner: 'top-right', width: MAP_PX, height: MAP_PX + TEXT_PX });
    pctx = panel.canvas.getContext('2d');
    panel.show(VIEWS[mode] !== null);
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

  // The player's arrow, pointing the way they look, at panel position px, py.
  function arrow(px, py, angle) {
    pctx.save();
    pctx.translate(px, py); pctx.rotate(angle); pctx.scale(0.28, 0.28);
    pctx.fillStyle = '#f3ead2'; pctx.strokeStyle = 'rgba(0,0,0,.7)'; pctx.lineWidth = 5;
    pctx.beginPath(); pctx.moveTo(0, -28); pctx.lineTo(24, 26); pctx.lineTo(0, 14); pctx.lineTo(-24, 26); pctx.closePath();
    pctx.stroke(); pctx.fill();
    pctx.restore();
  }

  let lines = ['', ''], infoTimer = 0;
  api.events.on('tick', ({ dt }) => {
    const view = VIEWS[mode];
    if (!panel || !view) return;
    const [px, py, pz] = api.player.position();
    // Start a new sweep around the current position once the last one finishes.
    if (row >= RES || !center) {
      if (center) ctx.putImageData(img, 0, 0);
      center = [px, pz];
      row = 0;
      heights.fill(-1);
    }
    drawRows(view.scale);
    if ((infoTimer -= dt) <= 0) {
      infoTimer = 0.25;
      const t = api.world.getTime();
      lines = [`${Math.floor(px)}, ${Math.floor(py)}, ${Math.floor(pz)}`, `${biomeText(api, px, py, pz)} · ${clock(t)}${api.world.isNight() ? ' ☾' : ''}`];
    }
    // The map is drawn around where the sweep started; keep the arrow on the player.
    pctx.imageSmoothingEnabled = false;
    pctx.clearRect(0, 0, MAP_PX, MAP_PX + TEXT_PX);
    pctx.drawImage(map, 0, 0, MAP_PX, MAP_PX);
    const off = (v, c) => MAP_PX / 2 + ((v - c) / (RES * view.scale)) * MAP_PX;
    const [lx, , lz] = api.player.look();
    arrow(off(px, center[0]), off(pz, center[1]), Math.atan2(lx, -lz));
    pctx.fillStyle = 'rgba(236,235,230,.9)';
    pctx.font = '11px system-ui, sans-serif';
    pctx.textBaseline = 'top';
    pctx.fillText(lines[0], 2, MAP_PX + 3, MAP_PX - 4);
    pctx.fillText(lines[1], 2, MAP_PX + 17, MAP_PX - 4);
  });
}
