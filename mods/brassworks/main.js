// Brassworks Engineering: three simple machines that work while their chunk is loaded.
//
//   Cobblestone Generator - makes one cobblestone every 3 seconds.
//   Drill Rig             - burns coal (16 blocks per coal) to mine the shaft below it.
//   Crop Harvester        - harvests ripe crops within 4 blocks and replants them
//                           (needs Hearthside Kitchen or another mod sharing havenCrops).
//
// Right-click a machine to collect what it made; sneak + right-click for its status;
// right-click a drill rig while holding coal to fuel it. Breaking a machine drops its contents.
export default function init(api) {
  const M = (k) => api.id(`brassworks:${k}`);
  const TYPES = new Map([[M('cobble_generator'), 'generator'], [M('drill_rig'), 'drill'], [M('crop_harvester'), 'harvester']]);
  const COBBLE = api.id('COBBLE'), COAL = api.id('COAL'), WATER = api.id('WATER');
  const CAP = 256, OPS_PER_COAL = 16;
  const PERIOD = { generator: 3, drill: 1.5, harvester: 4 };
  let machines = null;
  let dirty = false;

  const key = (x, y, z) => `${x},${y},${z}`;
  const held = (m) => Object.values(m.buf).reduce((a, n) => a + n, 0);
  const add = (m, id, n) => {
    const room = CAP - held(m);
    if (room <= 0) return false;
    m.buf[id] = (m.buf[id] || 0) + Math.min(room, n);
    dirty = true;
    return true;
  };

  api.events.on('ready', () => { machines = api.storage.get('machines', {}); });
  const save = () => { if (dirty) { api.storage.set('machines', machines); dirty = false; } };

  api.events.on('blockPlaced', ({ x, y, z, id }) => {
    const type = TYPES.get(id);
    if (!type || !machines) return;
    machines[key(x, y, z)] = { type, buf: {}, fuel: 0, depth: 0, t: 0, done: false };
    dirty = true; save();
  });

  api.events.on('blockBroken', ({ x, y, z }) => {
    const m = machines && machines[key(x, y, z)];
    if (!m) return;
    for (const [id, n] of Object.entries(m.buf)) api.world.dropItem(x + 0.5, y + 0.5, z + 0.5, +id, n);
    if (m.fuel >= OPS_PER_COAL) api.world.dropItem(x + 0.5, y + 0.5, z + 0.5, COAL, Math.floor(m.fuel / OPS_PER_COAL));
    delete machines[key(x, y, z)];
    dirty = true; save();
  });

  // ---------- machine steps ----------
  function stepDrill(m, x, y, z) {
    if (m.done || m.fuel <= 0) return;
    // Skip through air without using fuel, up to a few blocks per step.
    for (let tries = 0; tries < 8; tries++) {
      const ty = y - 1 - m.depth;
      const b = ty >= 1 ? api.world.getBlock(x, ty, z) : -1;
      const info = b > 0 ? api.blocks.info(b) : null;
      if (b === -1 || b === WATER || (info && info.hardness < 0)) { m.done = true; dirty = true; return; }
      m.depth++; dirty = true;
      if (b === 0 || (info && info.shape === 'cross')) { if (b) api.world.breakBlock(x, ty, z, { drops: false }); continue; }
      const drops = api.blocks.drops(b);
      if (held(m) + drops.reduce((a, [, n]) => a + n, 0) > CAP) { m.depth--; return; } // full: wait to be emptied
      api.world.breakBlock(x, ty, z, { drops: false });
      for (const [id, n] of drops) add(m, id, n);
      m.fuel--;
      return;
    }
  }

  function stepHarvester(m, x, y, z) {
    const crops = globalThis.havenCrops;
    if (!crops) return;
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) for (let dy = -1; dy <= 1; dy++) {
      const px = x + dx, py = y + dy, pz = z + dz, b = api.world.getBlock(px, py, pz);
      const ripe = crops.ripe.get(b);
      if (!ripe) continue;
      const out = crops.harvest(b);
      if (held(m) + out.reduce((a, [, n]) => a + n, 0) > CAP) return;
      for (const [id, n] of out) add(m, id, n);
      api.world.setBlock(px, py, pz, ripe.resetTo);
      crops.track(px, py, pz);
    }
  }

  api.events.on('tick', ({ dt }) => {
    if (!machines) return;
    for (const [k, m] of Object.entries(machines)) {
      if ((m.t += dt) < PERIOD[m.type]) continue;
      m.t = 0;
      const [x, y, z] = k.split(',').map(Number);
      if (!api.world.isLoaded(x, z)) continue;
      if (!TYPES.has(api.world.getBlock(x, y, z))) { delete machines[k]; dirty = true; continue; } // removed some other way
      if (m.type === 'generator') add(m, COBBLE, 1);
      else if (m.type === 'drill') stepDrill(m, x, y, z);
      else stepHarvester(m, x, y, z);
    }
    save();
  });

  // ---------- interaction ----------
  const label = (id) => (api.items.info(+id) || { name: '?' }).name;
  api.events.on('useItem', (e) => {
    if (!e.hit || !machines) return;
    const k = key(e.hit.x, e.hit.y, e.hit.z), m = machines[k];
    if (!m) {
      if (!TYPES.has(e.hit.id)) return;
      // A machine from before this world tracked it: adopt it.
      machines[k] = { type: TYPES.get(e.hit.id), buf: {}, fuel: 0, depth: 0, t: 0, done: false };
      dirty = true; save();
      e.preventDefault();
      api.ui.toast('Machine connected');
      return;
    }
    e.preventDefault();
    if (m.type === 'drill' && e.item === COAL) {
      const n = Math.min(e.count, 8);
      if (api.player.take(COAL, n)) { m.fuel += n * OPS_PER_COAL; dirty = true; save(); api.ui.toast(`Drill fuel: ${m.fuel} blocks`); }
      return;
    }
    if (api.player.stats().sneaking) {
      const parts = Object.entries(m.buf).map(([id, n]) => `${n} ${label(id)}`);
      let status = parts.length ? `Holding ${parts.join(', ')}` : 'Empty';
      if (m.type === 'drill') status += ` · fuel ${m.fuel} · depth ${m.depth}${m.done ? ' · finished' : ''}`;
      if (m.type === 'harvester' && !globalThis.havenCrops) status += ' · no crop mod installed';
      api.ui.toast(status);
      return;
    }
    const entries = Object.entries(m.buf);
    if (!entries.length) { api.ui.toast(m.type === 'drill' && m.fuel <= 0 && !m.done ? 'The drill needs coal' : 'Nothing to collect yet'); return; }
    for (const [id, n] of entries) api.player.give(+id, n);
    m.buf = {}; dirty = true; save();
    api.ui.sound('place', [e.hit.x + 0.5, e.hit.y + 0.5, e.hit.z + 0.5]);
  });
}
