import { type AnimationClip, type Object3D } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { ACTIVITIES, type Activity } from './contract.ts';
import { GlbPlayer } from './glb-player.ts';
import { validateGlbManifest, type GlbManifest } from './glb-profile.ts';
export interface ConformanceReport {
  passed:boolean;orderedTransitions:number;rapidInterruptions:number;sameStateAssignments:number;loopSeams:number;oneShotHolds:number;failures:string[];
}
const near=(a:number,b:number,tolerance=1e-4)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tolerance;
function pose(root:Object3D){
 const out:number[][]=[];
 root.traverse(node=>{out.push(node.position.toArray(),node.quaternion.toArray(),node.scale.toArray());const morph=(node as Object3D&{morphTargetInfluences?:number[]}).morphTargetInfluences;if(morph)out.push([...morph]);});
 return out;
}
function samePose(a:number[][],b:number[][]){return a.length===b.length&&a.every((v,i)=>v.length===b[i]?.length&&v.every((x,j)=>near(x,b[i]![j]!)));}
function durationFor(clips:AnimationClip[],m:GlbManifest,a:Activity){return clips.find(c=>c.name===m.states[a].clip)!.duration;}
function advance(p:GlbPlayer,seconds:number){for(let left=seconds;left>1e-8;left-=.05)p.tick(Math.min(.05,left));}
/** Deterministic animation-math conformance. Does not claim GPU frame or visual correctness. */
export function runGlbConformance(source:Object3D,clips:AnimationClip[],manifest:GlbManifest):ConformanceReport{
 const m=validateGlbManifest(manifest,clips.map(c=>c.name));
 const result:ConformanceReport={passed:false,orderedTransitions:0,rapidInterruptions:0,sameStateAssignments:0,loopSeams:0,oneShotHolds:0,failures:[]};
 const fail=(s:string)=>{if(result.failures.length<100)result.failures.push(s);};
 const root=clone(source);
 // Compiler tracks may bind by UUID; remap them to this isolated clone.
 const originals:Object3D[]=[],copies:Object3D[]=[];source.traverse(n=>originals.push(n));root.traverse(n=>copies.push(n));
 const uuids=new Map(originals.map((n,i)=>[n.uuid,copies[i]!.uuid]));
 clips=clips.map(clip=>{const c=clip.clone();for(const track of c.tracks){const dot=track.name.indexOf('.');if(dot>0){const uuid=uuids.get(track.name.slice(0,dot));if(uuid)track.name=uuid+track.name.slice(dot);}}return c;});
 const transition=(p:GlbPlayer,target:Activity,at:string)=>{
  const snapshot=p.snapshot(),before=pose(root);p.setActivity(target);p.tick(0);
  if(Object.entries(snapshot).some(([k,v])=>!near(v,p.snapshot()[k]!))||!samePose(before,pose(root)))fail('Interrupted pose changed at zero time: '+at);
  p.tick(.016);const w=Object.values(p.snapshot());if(w.some(n=>!Number.isFinite(n)||n<0||n>1)||!near(w.reduce((sum,x)=>sum+x,0),1))fail('Invalid composite weights: '+at);
 };
 // Three entry points per ordered pair: beginning, middle, and loop/clip boundary.
 for(const from of ACTIVITIES)for(const to of ACTIVITIES)if(from!==to)for(const fraction of [0,.5,.98]){
  const p=new GlbPlayer(root,clips,m,from);
  advance(p,Math.min(30,durationFor(clips,m,from)*fraction));
  transition(p,to,from+' → '+to+' @ '+fraction);advance(p,m.transitionMs/1000+.03);
  if(!near(p.snapshot()[m.states[to].clip]!,1))fail('Latest target did not settle: '+from+' → '+to);
  result.orderedTransitions++;p.dispose();
 }
 const p=new GlbPlayer(root,clips,m);
 for(let i=0;i<81;i++){const a=ACTIVITIES[(i*5+2)%ACTIVITIES.length]!;transition(p,a,'rapid '+i);advance(p,[.03,.05,.08][i%3]!);result.rapidInterruptions++;}
 const latest=p.activity;advance(p,m.transitionMs/1000+.03);if(!near(p.snapshot()[m.states[latest].clip]!,1))fail('Rapid sequence failed to settle');
 p.dispose();
 for(const activity of ACTIVITIES){
  const player=new GlbPlayer(root,clips,m,activity),clip=clips.find(c=>c.name===m.states[activity].clip)!;
  advance(player,Math.min(.1,clip.duration/2));const before=pose(root),weights=player.snapshot();player.setActivity(activity);player.tick(0);
  if(!samePose(before,pose(root))||Object.entries(weights).some(([k,v])=>!near(v,player.snapshot()[k]!)))fail('Same activity restarted: '+activity);
  result.sameStateAssignments++;
  if(m.states[activity].loop){
    for(const track of clip.tracks){
      const interpolant=(track as unknown as {createInterpolant():{evaluate(t:number):ArrayLike<number>}}).createInterpolant(),start=Array.from(interpolant.evaluate(0)),end=Array.from(interpolant.evaluate(clip.duration));
      const equal=track.ValueTypeName==='quaternion'?near(Math.abs(start.reduce((sum,v,i)=>sum+v*end[i]!,0)),1):start.length===end.length&&start.every((v,i)=>near(v,end[i]!));
      if(!equal)fail('Loop seam mismatch: '+activity+' / '+track.name);
    }result.loopSeams++;
  }else{
    advance(player,Math.min(30,clip.duration)+.1);const held=pose(root);advance(player,.3);if(!samePose(held,pose(root)))fail('One-shot did not hold final pose: '+activity);result.oneShotHolds++;
  }
  player.dispose();
 }
 result.passed=result.failures.length===0;return result;
}
