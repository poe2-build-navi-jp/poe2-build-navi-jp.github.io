// Rebuild the community reference samples on the current (1.0) tree.
// The 0.5.5 poe.ninja routes no longer connect on the 1.0 tree, so each sample's
// passive route is regrown deterministically from its class start on the 1.0 tree.
// Equipment, gems, weapon sets and notes are preserved from the existing samples;
// only the allocated nodes, attribute choices, engine and tree version change.
// The samples stay "reference examples": they are engine-checked, not verified builds.
import {readFile, writeFile} from 'node:fs/promises';
import {Worker} from 'node:worker_threads';
import {resolve} from 'node:path';
import {newPlan, makeSave, parseSave} from '../assets/simulator-model.js';

const root = resolve(import.meta.dirname, '..');
const read = async p => JSON.parse(await readFile(resolve(root, p), 'utf8'));
const [presets, samples] = await Promise.all([
  read('data/simulator-presets.json'),
  read('tools/community-service/src/samples.json'),
]);
const worker = new Worker(new URL('../scripts/fixtures/simulator-worker-node.mjs', import.meta.url));
const pending = new Map();
let sequence = 0;
worker.on('message', m => {
  if (m.progress) return;
  const p = pending.get(m.id);
  if (!p) return;
  pending.delete(m.id);
  m.error ? p.reject(Error(m.error)) : p.resolve(m.result);
});
worker.on('error', e => { for (const p of pending.values()) p.reject(e); pending.clear(); });
const rpc = (action, payload) => new Promise((resolve, reject) => {
  const id = ++sequence;
  pending.set(id, {resolve, reject});
  worker.postMessage({id, action, payload});
});

const kindRank = {keystone: 0, notable: 1, jewel_socket: 2, normal: 3};
const isMainNode = n => n && !n.ascendancy_id && n.kind !== 'ascendancy_start' && n.kind !== 'mastery'
  && ['normal', 'notable', 'keystone', 'jewel_socket'].includes(n.kind);

function grow(adjacency, byId, roots, target, filter) {
  const owned = new Set(roots);
  const result = [];
  while (result.length < target) {
    const frontier = new Map();
    for (const id of owned) {
      for (const next of adjacency.get(id) || []) {
        if (!owned.has(next) && !frontier.has(next)) frontier.set(next, byId.get(next));
      }
    }
    const candidates = [...frontier.values()].filter(n => filter(n));
    if (!candidates.length) break;
    candidates.sort((a, b) => (kindRank[a.kind] ?? 9) - (kindRank[b.kind] ?? 9) || a.skill - b.skill);
    const node = candidates[0];
    owned.add(node.skill);
    result.push(node.skill);
  }
  return result;
}

try {
  const catalog = await rpc('boot');
  const byId = new Map(catalog.tree.map(n => [n.skill, n]));
  // The engine's connection lists are one-directional; make them symmetric like the
  // simulator's own adjacency, or growth stalls in a pocket around the class start.
  const adjacency = new Map(catalog.tree.map(n => [n.skill, new Set(n.connections || [])]));
  for (const node of catalog.tree) for (const next of node.connections || []) adjacency.get(next)?.add(node.skill);
  const ascendancyIdByName = new Map();
  for (const entry of catalog.meta.classes || []) {
    for (const asc of entry.ascendancies || []) ascendancyIdByName.set(asc.name, asc.id);
  }
  const rebuilt = [];
  for (const sample of samples) {
    const old = sample.saved;
    const preset = presets.find(p => p.id === old.preset);
    if (!preset) throw Error('Unknown preset: ' + old.preset);
    const request = newPlan(preset, catalog.gems);
    // Preserve the sample's equipment, gems and weapon sets verbatim.
    request.character.level = old.request.character.level;
    request.enemy_tier = old.request.enemy_tier || 'none';
    request.socket_groups = structuredClone(old.request.socket_groups);
    request.main_socket_group = old.request.main_socket_group ?? 0;
    request.items = structuredClone(old.request.items);
    request.jewels = structuredClone(old.request.jewels || []);
    request.flasks = structuredClone(old.request.flasks || []);
    request.config_inputs = structuredClone(old.request.config_inputs || {});
    request.tree_version = '1_0';
    // Class start from the engine, so the route begins where the game begins it.
    const empty = await rpc('calculate', request);
    const start = empty.tree_effects.class_starts[preset.class.toLowerCase()];
    if (!start) throw Error('No class start for ' + preset.class);
    const oldNormal = (old.request.allocated_nodes || []).filter(id => {
      const n = byId.get(id);
      return n && !n.ascendancy_id;
    }).length;
    // Keep the old passive budget (level 100: 99 + quest points) so questPoints stay valid.
    const targetNormal = Math.min(oldNormal, 99 + 24);
    const questPoints = Math.max(0, targetNormal - 99);
    const main = grow(adjacency, byId, [start], targetNormal, isMainNode);
    if (main.length < 100) throw Error('Sample route too short: ' + sample.id);
    // Ascendancy notables, grown from the ascendancy start (free: no passive points).
    let ascendancy = [];
    const ascId = ascendancyIdByName.get(preset.ascendancy);
    const ascStart = catalog.tree.find(n => n.kind === 'ascendancy_start' && n.ascendancy_id === ascId);
    if (ascStart) {
      ascendancy = grow(adjacency, byId, [ascStart.skill], 9, n => n && n.ascendancy_id === ascId
        && ['normal', 'notable'].includes(n.kind));
    }
    request.allocated_nodes = [...main, ...ascendancy];
    // Attribute nodes take a deterministic choice; both reference builds are Dex-primary.
    request.attribute_choices = Object.fromEntries(
      request.allocated_nodes
        .filter(id => byId.get(id)?.name === 'Attribute')
        .map(id => [String(id), 'dex']));
    const result = await rpc('calculate', request);
    if (result.item_errors?.length) throw Error('Sample has item errors: ' + sample.id + ' ' + JSON.stringify(result.item_errors));
    if (result.tree_effects.warnings?.length) throw Error('Sample has tree warnings: ' + sample.id + ' ' + JSON.stringify(result.tree_effects.warnings));
    const saved = makeSave(old.preset, request, questPoints, old.notes || '', old.equipmentDrafts || {}, old.weaponSets || null);
    delete saved.savedAt;
    parseSave(JSON.stringify(saved));
    rebuilt.push({
      id: sample.id,
      name: sample.name,
      saved,
      verification: {
        engine: catalog.runtime.release,
        data: catalog.runtime.dataVersion,
        allocated: request.allocated_nodes.length,
        normalPoints: main.length,
        ascendancyNodes: ascendancy.length,
        questPoints,
      },
    });
    console.log(`Rebuilt ${sample.id}: ${request.allocated_nodes.length} nodes (${main.length} main + ${ascendancy.length} ascendancy), questPoints ${questPoints}`);
  }
  // The verification block is a build record, not part of the served sample.
  const output = rebuilt.map(({verification, ...sample}) => sample);
  await writeFile(resolve(root, 'tools/community-service/src/samples.json'), JSON.stringify(output, null, 2) + '\n');
  console.log(`Saved ${output.length} community samples on tree 1_0`);
} finally {
  await worker.terminate();
}
