import { ACTIVITIES, type Activity } from './contract';

/** Draft, declarative glTF runtime profile. A manifest and self-contained GLB are separate files. */
export interface GlbClip { clip: string; loop: boolean }
export interface GlbManifest {
  version: 1; profile: 'glb'; model: 'avatar.glb'; transitionMs: number;
  states: Record<Activity, GlbClip>;
}
export const MAX_GLB_BYTES = 32 * 1024 * 1024;
export function validateGlbManifest(input: unknown, clipNames?: readonly string[]): GlbManifest {
  if (!input || typeof input !== 'object') throw Error('Missing GLB manifest');
  const m = input as GlbManifest;
  if (m.version !== 1 || m.profile !== 'glb' || m.model !== 'avatar.glb' || !Number.isFinite(m.transitionMs) || m.transitionMs < 50 || m.transitionMs > 500) throw Error('Invalid GLB profile or transition duration');
  if (!m.states || Object.keys(m.states).length !== ACTIVITIES.length) throw Error('Exactly nine activities required');
  for (const a of ACTIVITIES) {
    const state = m.states[a];
    if (!state || typeof state.clip !== 'string' || !state.clip.trim() || state.clip.length > 128 || typeof state.loop !== 'boolean' || (clipNames && !clipNames.includes(state.clip))) throw Error('Invalid clip for '+a);
  }
  return m;
}
/** Reject external references before handing bytes to a renderer. This is not a full security audit. */
export function inspectGlb(bytes: ArrayBuffer) {
  if (bytes.byteLength < 20 || bytes.byteLength > MAX_GLB_BYTES) throw Error('GLB size out of bounds');
  const d = new DataView(bytes);
  if (d.getUint32(0,true)!==0x46546c67 || d.getUint32(4,true)!==2 || d.getUint32(8,true)!==bytes.byteLength) throw Error('Expected GLB 2.0');
  const n=d.getUint32(12,true);
  if (d.getUint32(16,true)!==0x4e4f534a || n>bytes.byteLength-20 || n%4!==0 || n>2*1024*1024) throw Error('Invalid GLB JSON chunk');
  const j=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
  function visit(v:unknown){if(v&&typeof v==='object')for(const [k,x] of Object.entries(v)){if(k==='uri')throw Error('GLB must use embedded binary resources');visit(x);}}
  visit(j);
  if(j.asset?.version!=='2.0'||!Array.isArray(j.scenes)||!Array.isArray(j.nodes)||j.nodes.length>512||j.meshes?.length>128||j.animations?.length>64)throw Error('Unsupported GLB structure');
  if(j.extensionsRequired?.length)throw Error('Required glTF extensions are not supported by this reference');
  const names=(j.animations??[]).map((x:{name?:string})=>x.name);
  if(names.some((x:unknown)=>typeof x!=='string'||!x)||new Set(names).size!==names.length)throw Error('Animation clips must have unique names');
  return {clipNames:names as string[]};
}
