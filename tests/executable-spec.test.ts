import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import { Object3D, AnimationClip, VectorKeyframeTrack } from 'three';
import { ACTIVITIES } from '../src/contract';
import { inspectGlb, validateGlbManifest, validateGlbPackage } from '../src/glb-profile';
import { compileChoreography, sampleTrack, validateChoreography, type Choreography } from '../src/choreography';
import { runGlbConformance } from '../src/glb-conformance';
import { createRenderer, evolveRenderer, renderPlan } from '../src/renderer-lifecycle';
const json=(path:string)=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const example:Choreography=json('reference/choreography/cube.json');
const manifest=json('public/glb/manifest.json');
const bytes=Uint8Array.from(readFileSync(new URL('../public/glb/avatar.glb',import.meta.url))).buffer;
const root=()=>{const o=new Object3D();o.name='Reference';return o;};
test('JSON Schemas and validators agree on structural examples',()=>{
  const ajv=new Ajv2020({allErrors:true,strict:true});
  const checkGlb=ajv.compile(json('schemas/glb-manifest.schema.json')),checkChoreo=ajv.compile(json('schemas/choreography.schema.json'));
  expect(checkGlb(manifest)).toBe(true);expect(checkChoreo(example)).toBe(true);
  for(const m of [{...manifest,foo:true},{...manifest,states:{idle:manifest.states.idle}},{...manifest,transitionMs:20},{...manifest,states:{...manifest.states,idle:{clip:' ',loop:true}}}]){
    expect(checkGlb(m)).toBe(false);expect(()=>validateGlbManifest(m)).toThrow();
  }
  for(const c of [{...example,fps:61},{...example,controls:{}},{...example,states:{}},{...example,profile:'other'}]){
    expect(checkChoreo(c)).toBe(false);expect(()=>validateChoreography(c)).toThrow();
  }
});
test('validates reference binary and rejects inconsistent shared clip loop modes',()=>{
  expect(validateGlbPackage(bytes,manifest).clips).toHaveLength(9);
  expect(inspectGlb(bytes).nodeNames).toEqual(['Reference']);
  expect(()=>validateGlbManifest({...manifest,states:{...manifest.states,error:{clip:'idle',loop:false}}})).toThrow(/conflicting loop/);
  const corrupted=bytes.slice(0);new DataView(corrupted).setUint32(8,30,true);expect(()=>inspectGlb(corrupted)).toThrow();
});
test('choreography binds named controls, requires sorted keys and closed loop seams',()=>{
  const missing=structuredClone(example);missing.controls.turn!.node='Unknown';expect(()=>compileChoreography(missing,root())).toThrow(/rig node/);
  const duplicate=structuredClone(example);duplicate.controls.other=duplicate.controls.turn!;expect(()=>validateChoreography(duplicate)).toThrow(/Duplicate/);
  const wrong=structuredClone(example);wrong.states.idle.tracks.turn![1]!.atMs=0;expect(()=>validateChoreography(wrong)).toThrow(/Invalid key/);
  const seam=structuredClone(example);seam.states.idle.tracks.breath!.at(-1)!.value=[1.1,1,1];expect(()=>validateChoreography(seam)).toThrow(/Loop seam/);
  const bad=structuredClone(example);bad.controls.turn!.neutral=[1,1,1,1];expect(()=>validateChoreography(bad)).toThrow(/unit length/);
});
test('compiler supplies neutral values to missing tracks, identical coverage and deterministic keyframes',()=>{
  const o=root(),input=structuredClone(example);delete input.states.idle.tracks.breath;
  const a=compileChoreography(input,o),b=compileChoreography(input,o);
  expect(a.clips).toHaveLength(9);expect(a.manifest.states.success.loop).toBe(false);
  for(let i=0;i<9;i++){
    expect(a.clips[i]!.tracks.map(t=>t.name)).toEqual(a.clips[0]!.tracks.map(t=>t.name));
    expect(a.clips[i]!.tracks.map(t=>[...t.values])).toEqual(b.clips[i]!.tracks.map(t=>[...t.values]));
  }
  expect([...a.clips[1]!.tracks.find(t=>t.name.endsWith('.scale'))!.values].every(v=>v===1)).toBe(true);
  expect(sampleTrack(input.controls.breath!,[{atMs:0,value:[1,1,1]},{atMs:100,value:[2,2,2],ease:'smoothstep'}],50)).toEqual([1.5,1.5,1.5]);
});
test('executable conformance exercises real compiled poses and catches broken loop seams',()=>{
  const o=root(),{clips,manifest:m}=compileChoreography(example,o);
  const report=runGlbConformance(o,clips,m);expect(report.failures).toEqual([]);expect(report).toMatchObject({passed:true,orderedTransitions:216,rapidInterruptions:81,sameStateAssignments:9,loopSeams:7,oneShotHolds:2});
  const wrong=clips.map(c=>c.name==='idle'?new AnimationClip('idle',1,[new VectorKeyframeTrack(o.uuid+'.scale',[0,1],[1,1,1,2,2,2])]):c);
  expect(runGlbConformance(o,wrong,m).failures.some(f=>f.includes('Loop seam mismatch'))).toBe(true);
});
test('lifecycle ignores stale readiness, does not expose a blank frame, and never shares a GL surface',()=>{
 let s=createRenderer('chat');
 const event=(e:Parameters<typeof evolveRenderer>[1])=>{s=evolveRenderer(s,e);return renderPlan(s);};
 expect(renderPlan(s).display).toBe('matchingPoster');
 expect(event({type:'load',owner:'chat'})).toMatchObject({display:'matchingPoster',surfaceMounted:true,warmFirstFrame:true,animate:false});
 const generation=s.generation;
 expect(event({type:'presented',owner:'chat',generation,nonBlank:false}).display).toBe('matchingPoster');
 expect(event({type:'load',owner:'chat'}).display).toBe('matchingPoster');
 expect(event({type:'presented',owner:'chat',generation,nonBlank:true}).display).toBe('matchingPoster');
 expect(event({type:'presented',owner:'chat',generation:s.generation,nonBlank:true})).toMatchObject({display:'surface',animate:true});
 expect(event({type:'environment',owner:'chat',focused:false})).toMatchObject({display:'surface',surfaceMounted:true,animate:false,phase:'paused'});
 expect(event({type:'sharedTransition',owner:'chat',active:true})).toMatchObject({display:'matchingPoster',surfaceMounted:true,animate:false,sharedElement:'poster'});
 expect(()=>evolveRenderer(s,{type:'dispose',owner:'profile'})).toThrow(/ownership/);
 expect(event({type:'sharedTransition',owner:'chat',active:false}).display).toBe('surface');
 expect(event({type:'environment',owner:'chat',focused:true,reducedMotion:true})).toMatchObject({display:'surface',animate:false});
 expect(event({type:'failed',owner:'chat',generation:s.generation})).toMatchObject({display:'fallback',surfaceMounted:false});
 expect(event({type:'dispose',owner:'chat'}).display).toBe('none');
 expect(event({type:'load',owner:'chat'}).display).toBe('none');
});
