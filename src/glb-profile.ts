import { ACTIVITIES, type Activity } from './contract.ts';

/** Draft, declarative glTF runtime profile. The JSON Schema is in schemas/. */
export interface GlbClip { clip: string; loop: boolean }
export interface GlbManifest {
  version: 1; profile: 'glb'; model: 'avatar.glb'; transitionMs: number;
  states: Record<Activity, GlbClip>;
}
export const MAX_GLB_BYTES = 32 * 1024 * 1024;
export const GLB_LIMITS = { jsonBytes: 2 * 1024 * 1024, nodes: 512, meshes: 128, clips: 64, accessors: 4096, animationValues: 2_000_000 } as const;
export function record(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}
export function exactKeys(input: Record<string, unknown>, keys: readonly string[]) {
  return Object.keys(input).length === keys.length && keys.every(k => Object.hasOwn(input,k));
}
export function validateGlbManifest(input: unknown, clipNames?: readonly string[]): GlbManifest {
  if (!record(input) || !exactKeys(input,['version','profile','model','transitionMs','states'])) throw Error('Invalid GLB manifest fields');
  const m = input;
  if (m.version !== 1 || m.profile !== 'glb' || m.model !== 'avatar.glb' || typeof m.transitionMs !== 'number' || !Number.isFinite(m.transitionMs) || m.transitionMs < 50 || m.transitionMs > 500) throw Error('Invalid GLB profile or transition duration');
  if (!record(m.states) || !exactKeys(m.states, ACTIVITIES)) throw Error('Exactly nine activities required');
  const loopByClip=new Map<string,boolean>();
  for (const a of ACTIVITIES) {
    const state = m.states[a];
    if (!record(state) || !exactKeys(state,['clip','loop']) || typeof state.clip !== 'string' || !state.clip.trim() || state.clip.length > 128 || typeof state.loop !== 'boolean' || (clipNames && !clipNames.includes(state.clip))) throw Error('Invalid clip for '+a);
    if(loopByClip.has(state.clip)&&loopByClip.get(state.clip)!==state.loop)throw Error('Shared clip has conflicting loop modes: '+state.clip);
    loopByClip.set(state.clip,state.loop);
  }
  return input as unknown as GlbManifest;
}
type ClipInfo={name:string;durationMs:number;channels:string[]};
/** Bounded structural/animation checks, not a security certificate for decoding. */
export function inspectGlb(bytes: ArrayBuffer) {
  if (bytes.byteLength < 20 || bytes.byteLength > MAX_GLB_BYTES) throw Error('GLB size out of bounds');
  const d = new DataView(bytes);
  if (d.getUint32(0,true)!==0x46546c67 || d.getUint32(4,true)!==2 || d.getUint32(8,true)!==bytes.byteLength) throw Error('Expected GLB 2.0');
  const n=d.getUint32(12,true);
  if (d.getUint32(16,true)!==0x4e4f534a || n>bytes.byteLength-20 || n%4!==0 || n>GLB_LIMITS.jsonBytes) throw Error('Invalid GLB JSON chunk');
  const j=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
  const pending:unknown[]=[j];
  while(pending.length){const v=pending.pop();if(record(v)||Array.isArray(v))for(const [k,x] of Object.entries(v)){if(k==='uri')throw Error('GLB must use embedded binary resources');if(x&&typeof x==='object')pending.push(x);}}
  if(j.asset?.version!=='2.0'||!Array.isArray(j.scenes)||!Array.isArray(j.nodes)||j.nodes.length>GLB_LIMITS.nodes||!Array.isArray(j.meshes)||j.meshes.length>GLB_LIMITS.meshes||!Array.isArray(j.animations??[])||(j.animations??[]).length>GLB_LIMITS.clips||!Array.isArray(j.accessors)||j.accessors.length>GLB_LIMITS.accessors)throw Error('Unsupported GLB structure');
  if(j.extensionsRequired?.length)throw Error('Required glTF extensions are not supported by this reference');
  const bin=20+n;
  if(bin+8>bytes.byteLength||d.getUint32(bin+4,true)!==0x004e4942||bin+8+d.getUint32(bin,true)!==bytes.byteLength||!Array.isArray(j.buffers)||j.buffers.length!==1)throw Error('Expected a single embedded binary chunk');
  const binLength=d.getUint32(bin,true), payload=bin+8;
  const int=(x:unknown,min=0):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min;
  if(!int(j.buffers[0]?.byteLength)||j.buffers[0].byteLength>binLength||binLength-j.buffers[0].byteLength>3||!Array.isArray(j.bufferViews))throw Error('Invalid embedded buffer length');
  for(const view of j.bufferViews){if(!int(view.byteOffset??0)||!int(view.byteLength,1)||view.buffer!==0||(view.byteOffset??0)+view.byteLength>j.buffers[0].byteLength)throw Error('Buffer view out of bounds');}
  let valuesRead=0;
  const readFloatAccessor=(index:unknown)=>{
    if(!int(index)||index>=j.accessors.length)throw Error('Missing animation accessor');
    const a=j.accessors[index], dims:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
    const size=dims[a?.type];
    if(!a||!size||a.componentType!==5126||!int(a.count,1)||!int(a.bufferView)||a.bufferView>=j.bufferViews.length||a.sparse||!int(a.byteOffset??0))throw Error('Unsupported animation accessor');
    const view=j.bufferViews[a.bufferView], start=(view.byteOffset??0)+(a.byteOffset??0), stride=view.byteStride??size*4;
    if(!int(stride,size*4)||stride%4||start%4||(a.byteOffset??0)+(a.count-1)*stride+size*4>view.byteLength)throw Error('Animation accessor out of bounds');
    valuesRead+=a.count*size;if(valuesRead>GLB_LIMITS.animationValues)throw Error('Animation value budget exceeded');
    const result:number[]=[];for(let i=0;i<a.count;i++)for(let k=0;k<size;k++){const v=d.getFloat32(payload+start+i*stride+k*4,true);if(!Number.isFinite(v))throw Error('Non-finite animation value');result.push(v);}
    return {type:a.type as string,count:a.count as number,values:result};
  };
  const clips:ClipInfo[]=[],names=new Set<string>();
  for(const animation of j.animations??[]){
    if(typeof animation?.name!=='string'||!animation.name.trim()||animation.name.length>128||names.has(animation.name)||!Array.isArray(animation.channels)||!animation.channels.length||!Array.isArray(animation.samplers)||animation.channels.length>4096)throw Error('Invalid animation clip');
    names.add(animation.name);const channels=new Set<string>();let duration=0;
    for(const channel of animation.channels){
      const {node,path}=channel.target??{};
      if(!int(node)||node>=j.nodes.length||!['translation','rotation','scale','weights'].includes(path)||!int(channel.sampler)||channel.sampler>=animation.samplers.length)throw Error('Invalid animation channel');
      const key=node+':'+path;if(channels.has(key))throw Error('Duplicate animation channel: '+key);channels.add(key);
      const sampler=animation.samplers[channel.sampler],interpolation=sampler.interpolation??'LINEAR';
      if(!['LINEAR','STEP','CUBICSPLINE'].includes(interpolation))throw Error('Unsupported animation interpolation');
      const times=readFloatAccessor(sampler.input),out=readFloatAccessor(sampler.output);
      if(times.type!=='SCALAR'||times.values[0]!<0||times.values.some((v,i)=>i>0&&v<=times.values[i-1]!))throw Error('Animation times must be finite and strictly increasing');
      const expected=path==='rotation'?'VEC4':path==='weights'?'SCALAR':'VEC3',factor=interpolation==='CUBICSPLINE'?3:1;
      if(out.type!==expected||(path==='weights'?out.count%(times.count*factor)!==0:out.count!==times.count*factor))throw Error('Animation output length/type mismatch');
      duration=Math.max(duration,times.values[times.values.length-1]!);
    }
    if(!(duration>0)||duration>30)throw Error('Clip duration must be between 0 and 30 seconds');
    clips.push({name:animation.name,durationMs:duration*1000,channels:[...channels].sort()});
  }
  const nodeNames:string[]=j.nodes.map((node:{name?:string})=>typeof node?.name==='string'?node.name:'');
  return {clipNames:[...names],clips,nodeNames};
}
export function validateGlbPackage(bytes:ArrayBuffer, manifest:unknown){
  const info=inspectGlb(bytes),m=validateGlbManifest(manifest,info.clipNames);
  const used=[...new Set(ACTIVITIES.map(a=>m.states[a].clip))].map(name=>info.clips.find(c=>c.name===name)!);
  const coverage=JSON.stringify(used[0]!.channels);
  if(used.some(c=>JSON.stringify(c.channels)!==coverage))throw Error('Activity clips must animate the same target channels; fill missing channels with neutral poses');
  return {manifest:m,...info};
}
