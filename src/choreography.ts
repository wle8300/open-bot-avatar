import { AnimationClip, NumberKeyframeTrack, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack, type KeyframeTrack, type Object3D } from 'three';
import { ACTIVITIES, type Activity } from './contract.ts';
import { exactKeys, record, type GlbManifest } from './glb-profile.ts';

export const CONTROL_PROPERTIES=['position','quaternion','scale','morphTargetInfluences'] as const;
export type ControlProperty=typeof CONTROL_PROPERTIES[number];
export type Ease='linear'|'smoothstep'|'hold';
export interface RigControl {node:string;property:ControlProperty;neutral:number[]}
export interface Cue {atMs:number;value:number[];ease?:Ease}
export interface ChoreographyState {durationMs:number;loop:boolean;tracks:Record<string,Cue[]>}
export interface Choreography {
  version:1;profile:'glb-choreography';fps:number;transitionMs:number;
  controls:Record<string,RigControl>;states:Record<Activity,ChoreographyState>;
}
const integer=(v:unknown,lo:number,hi:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=lo&&v<=hi;
const finite=(v:unknown,lo:number,hi:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi;
const id=/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;
const approx=(x:number,y:number)=>Math.abs(x-y)<=1e-5;
function valueFor(control:RigControl,value:unknown,where:string):number[]{
  const dim=control.property==='quaternion'?4:control.property==='morphTargetInfluences'?control.neutral.length:3;
  if(!Array.isArray(value)||value.length!==dim||dim<1||dim>64||value.some(v=>!finite(v,-1e4,1e4)))throw Error('Invalid vector at '+where);
  if(control.property==='quaternion'&&!approx(Math.hypot(...value),1))throw Error('Quaternion must be unit length at '+where);
  if(control.property==='scale'&&value.some(v=>v<=0))throw Error('Scale must be positive at '+where);
  if(control.property==='morphTargetInfluences'&&value.some(v=>v<0||v>1))throw Error('Morph weights must be 0–1 at '+where);
  return value;
}
function equalValue(control:RigControl,a:number[],b:number[]){
  if(control.property==='quaternion')return approx(Math.abs(a.reduce((sum,x,i)=>sum+x*b[i]!,0)),1);
  return a.every((x,i)=>approx(x,b[i]!));
}
/** Validate structure plus cross-field constraints that JSON Schema cannot express. */
export function validateChoreography(input:unknown,nodeNames?:readonly string[]):Choreography{
  if(!record(input)||!exactKeys(input,['version','profile','fps','transitionMs','controls','states'])||input.version!==1||input.profile!=='glb-choreography'||!integer(input.fps,1,60)||!finite(input.transitionMs,50,500)||!record(input.controls)||!record(input.states)||!exactKeys(input.states,ACTIVITIES))throw Error('Invalid choreography profile');
  const controls=input.controls;
  if(Object.keys(controls).length<1||Object.keys(controls).length>128)throw Error('Control count out of bounds');
  const bindings=new Set<string>();
  for(const [name,raw] of Object.entries(controls)){
    if(!id.test(name)||!record(raw)||!exactKeys(raw,['node','property','neutral'])||typeof raw.node!=='string'||!raw.node.trim()||raw.node.length>128||!CONTROL_PROPERTIES.includes(raw.property as ControlProperty)||!Array.isArray(raw.neutral))throw Error('Invalid control: '+name);
    if(nodeNames&&nodeNames.filter(n=>n===raw.node).length!==1)throw Error('Missing or ambiguous rig node: '+raw.node);
    const control=raw as unknown as RigControl;valueFor(control,control.neutral,name+'.neutral');
    const binding=control.node+':'+control.property;if(bindings.has(binding))throw Error('Duplicate physical control: '+binding);bindings.add(binding);
  }
  let samples=0, authoredKeys=0;
  for(const activity of ACTIVITIES){
    const state=input.states[activity];
    if(!record(state)||!exactKeys(state,['durationMs','loop','tracks'])||!integer(state.durationMs,100,30000)||typeof state.loop!=='boolean'||!record(state.tracks)||Object.keys(state.tracks).length>128)throw Error('Invalid choreography state: '+activity);
    samples+=(Math.ceil(state.durationMs*input.fps/1000)+1)*Object.values(controls).reduce<number>((n,c)=>n+(c as RigControl).neutral.length,0);
    if(samples>2_000_000)throw Error('Compiled sample budget exceeded');
    for(const [name,rawTrack] of Object.entries(state.tracks)){
      if(!Object.hasOwn(controls,name)||!Array.isArray(rawTrack)||rawTrack.length<2||rawTrack.length>1801)throw Error('Unknown or invalid track: '+activity+'.'+name);
      authoredKeys+=rawTrack.length;if(authoredKeys>100_000)throw Error('Authored key budget exceeded');
      const control=controls[name] as unknown as RigControl;let previous=-1;
      for(const [i,key] of rawTrack.entries()){
        if(!record(key)||!exactKeys(key,Object.hasOwn(key,'ease')?['atMs','value','ease']:['atMs','value'])||!integer(key.atMs,0,state.durationMs)||key.atMs<=previous||Object.hasOwn(key,'ease')&&!['linear','smoothstep','hold'].includes(key.ease as string))throw Error('Invalid key: '+activity+'.'+name+'['+i+']');
        valueFor(control,key.value,activity+'.'+name+'['+i+']');previous=key.atMs;
      }
      const track=rawTrack as Cue[];
      if(track[0]!.atMs!==0||track.at(-1)!.atMs!==state.durationMs)throw Error('Track must cover full clip: '+activity+'.'+name);
      if(state.loop&&!equalValue(control,track[0]!.value,track.at(-1)!.value))throw Error('Loop seam does not match: '+activity+'.'+name);
    }
  }
  return input as unknown as Choreography;
}
export function sampleTrack(control:RigControl,track:readonly Cue[]|undefined,t:number):number[]{
  if(!track)return [...control.neutral];
  if(t<=track[0]!.atMs)return [...track[0]!.value];
  if(t>=track.at(-1)!.atMs)return [...track.at(-1)!.value];
  let lo=1,hi=track.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(track[mid]!.atMs<t)lo=mid+1;else hi=mid;}
  const right=lo;
  const a=track[right-1]!,b=track[right]!;
  let u=(t-a.atMs)/(b.atMs-a.atMs);
  switch(b.ease){case 'smoothstep':u=u*u*(3-2*u);break;case 'hold':u=u===1?1:0;break;}
  if(control.property==='quaternion')return new Quaternion().fromArray(a.value).slerp(new Quaternion().fromArray(b.value),u).normalize().toArray();
  return a.value.map((v,i)=>v+(b.value[i]!-v)*u);
}
/** Compile every control into every activity, filling omitted tracks with neutral poses.
 * UUID bindings are safe for the supplied rig; export/remap them with that same rig. */
export function compileChoreography(input:unknown,root:Object3D):{clips:AnimationClip[];manifest:GlbManifest}{
  const nodes:Object3D[]=[];root.traverse(n=>nodes.push(n));
  const data=validateChoreography(input,nodes.map(n=>n.name));
  const bindings=Object.entries(data.controls).map(([name,control])=>{
    const node=nodes.find(n=>n.name===control.node)!;
    if(control.property==='morphTargetInfluences'){
      const morph=(node as Object3D & {morphTargetInfluences?:number[]}).morphTargetInfluences;
      if(!morph||morph.length!==control.neutral.length)throw Error('Morph binding length mismatch: '+name);
    }
    return {name,control,node};
  });
  const clips=ACTIVITIES.map(activity=>{
    const state=data.states[activity],count=Math.ceil(state.durationMs*data.fps/1000);
    const ms=Array.from({length:count+1},(_,i)=>i===count?state.durationMs:i*1000/data.fps);
    const seconds=ms.map(t=>t/1000),tracks:KeyframeTrack[]=[];
    for(const {name,control,node} of bindings){
      const samples=ms.map(t=>sampleTrack(control,state.tracks[name],t));
      const path=node.uuid+'.'+control.property;
      if(control.property==='morphTargetInfluences'){
        for(let i=0;i<control.neutral.length;i++)tracks.push(new NumberKeyframeTrack(path+'['+i+']',seconds,samples.map(v=>v[i]!)));
      }else if(control.property==='quaternion')tracks.push(new QuaternionKeyframeTrack(path,seconds,samples.flat()));
      else tracks.push(new VectorKeyframeTrack(path,seconds,samples.flat()));
    }
    return new AnimationClip(activity,state.durationMs/1000,tracks);
  });
  return {clips,manifest:{version:1,profile:'glb',model:'avatar.glb',transitionMs:data.transitionMs,states:Object.fromEntries(ACTIVITIES.map(a=>[a,{clip:a,loop:data.states[a].loop}])) as GlbManifest['states']}};
}
