import { HemisphereLight, Box3, DirectionalLight, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Object3D, type AnimationClip, Mesh, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ACTIVITIES, LABELS, type Activity } from './contract';
import { inspectGlb, validateGlbPackage, type GlbManifest } from './glb-profile';
import { compileChoreography } from './choreography';
import { runGlbConformance } from './glb-conformance';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GlbPlayer } from './glb-player';
import './style.css';
const get=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const stage=get('glb-stage'), status=get('status');
const renderer=new WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,3));stage.append(renderer.domElement);
const scene=new Scene(), camera=new PerspectiveCamera(32,1,.01,100);scene.add(new HemisphereLight(0xffffff,0x8993aa,1.1));const light=new DirectionalLight(0xffffff,1.5);light.position.set(3,4,5);scene.add(light);
let frameTarget=new Vector3(), frameDistance=1;
let player:GlbPlayer|undefined, model:Object3D|undefined, clips:AnimationClip[]=[], manifest:GlbManifest|undefined, generation=0, stress:number|undefined, compiled=false;
function resize(){const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}new ResizeObserver(resize).observe(stage);resize();
function disposeModel(object:Object3D){object.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]) { for(const v of Object.values(m))if(v instanceof Texture)v.dispose();m.dispose();}}});}
function dispose(){player?.dispose();if(model){scene.remove(model);disposeModel(model);}player=undefined;model=undefined;clips=[];manifest=undefined;}
function install(root:Object3D,animations:AnimationClip[],m:GlbManifest,authored:boolean){
 const next=new GlbPlayer(root,animations,m);dispose();model=root;clips=animations;manifest=m;player=next;compiled=authored;scene.add(model);
 const bounds=new Box3().setFromObject(model), center=bounds.getCenter(new Vector3()), size=bounds.getSize(new Vector3());const radius=Math.max(size.length()/2,.01);frameTarget.copy(center);frameDistance=radius*4;camera.position.copy(frameTarget).add(new Vector3(0,0,frameDistance));camera.lookAt(frameTarget);
 status.textContent=authored?'Choreography compiled · nine activities':'GLB loaded · nine activities';get<HTMLButtonElement>('conformance').disabled=false;get<HTMLButtonElement>('export').disabled=!authored;get('conformance-result').textContent='';choose('idle');
}
async function load(bytes:ArrayBuffer,data:unknown,authoring=false,id=++generation,robot=false){
 if(id!==generation)return;
 let candidate:Object3D|undefined;
 try{
  const info=authoring?inspectGlb(bytes):validateGlbPackage(bytes,data);
  const gltf=await new GLTFLoader().parseAsync(bytes,'');candidate=gltf.scene;
  if(id!==generation){disposeModel(candidate);return;}
  if(authoring){const next=compileChoreography(data,candidate);install(candidate,next.clips,next.manifest,true);}
  else install(candidate,gltf.animations,(info as ReturnType<typeof validateGlbPackage>).manifest,false);
  get('robot-credit').hidden=!robot;candidate=undefined;
 }catch(e){if(candidate)disposeModel(candidate);if(id===generation)status.textContent=e instanceof Error?e.message:String(e);}
}
const buttons=ACTIVITIES.map(a=>{const b=document.createElement('button');b.textContent=LABELS[a];b.dataset.activity=a;b.onclick=()=>choose(a);get('states').append(b);return b;});
function choose(a:Activity){player?.setActivity(a);buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.activity===a)));}
async function loadExample(robot:boolean){
 const id=++generation;
 const base=robot?'./glb/robot/':'./glb/';
 try{const [b,m]=await Promise.all([fetch(base+'avatar.glb').then(x=>x.arrayBuffer()),fetch(base+'manifest.json').then(x=>x.json())]);await load(b,m,false,id,robot);}catch(e){if(id===generation)status.textContent=String(e);}
}
get('reference').onclick=()=>void loadExample(false);
get('robot').onclick=()=>void loadExample(true);
get('load').onclick=async()=>{const id=++generation;try{const b=get<HTMLInputElement>('model').files?.[0],m=get<HTMLInputElement>('manifest').files?.[0];if(!b||!m||m.size>65536)throw Error('Select GLB and manifest JSON');if(b.size>32*1024*1024)throw Error('GLB exceeds 32 MiB');await load(await b.arrayBuffer(),JSON.parse(await m.text()),false,id);}catch(e){if(id===generation)status.textContent=String(e);}};
get('compile').onclick=async()=>{const id=++generation;try{const b=get<HTMLInputElement>('model').files?.[0],c=get<HTMLInputElement>('choreography').files?.[0];if(!b||!c||c.size>2*1024*1024||b.size>32*1024*1024)throw Error('Select a local rig GLB and choreography JSON within the size limits');await load(await b.arrayBuffer(),JSON.parse(await c.text()),true,id);}catch(e){if(id===generation)status.textContent=String(e);}};
get('conformance').onclick=()=>{if(!model||!manifest)return;try{const report=runGlbConformance(model,clips,manifest);get('conformance-result').textContent=JSON.stringify(report,null,2);}catch(e){get('conformance-result').textContent=String(e);}};
function download(name:string,blob:Blob){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
get('export').onclick=async()=>{if(!model||!manifest||!compiled)return;const button=get<HTMLButtonElement>('export');button.disabled=true;try{const data=await new GLTFExporter().parseAsync(model,{binary:true,animations:clips,onlyVisible:false});if(!(data instanceof ArrayBuffer))throw Error('Expected binary GLB');validateGlbPackage(data,manifest);download('avatar.glb',new Blob([data],{type:'model/gltf-binary'}));download('manifest.json',new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'}));}catch(e){status.textContent=String(e);}finally{button.disabled=!compiled;}};
get('face').onclick=()=>{if(!model)return;const head=model.getObjectByName('head')??model.getObjectByName('Head');if(!head)return;const bounds=new Box3().setFromObject(model);head.getWorldPosition(frameTarget);frameDistance=bounds.getSize(new Vector3()).y*.54;camera.position.copy(frameTarget).add(new Vector3(0,0,frameDistance));camera.lookAt(frameTarget);};
get('body').onclick=()=>{if(!model)return;const bounds=new Box3().setFromObject(model);bounds.getCenter(frameTarget);frameDistance=bounds.getSize(new Vector3()).length()*2;camera.position.copy(frameTarget).add(new Vector3(0,0,frameDistance));camera.lookAt(frameTarget);};
get('stress').onclick=()=>{clearInterval(stress);let i=0;stress=window.setInterval(()=>choose(ACTIVITIES[i++%9]!),60);};get('stop').onclick=()=>clearInterval(stress);
let last=performance.now();renderer.setAnimationLoop(now=>{const dt=(now-last)/1000;last=now;if(!document.hidden&&!get<HTMLInputElement>('motion').checked){player?.tick(dt);renderer.render(scene,camera);}get('weights').textContent=player?JSON.stringify(Object.fromEntries(Object.entries(player.snapshot()).filter(([_,w])=>w>.01).map(([n,w])=>[n,Math.round(w*100)/100]))):'';});
window.addEventListener('pagehide',()=>{clearInterval(stress);dispose();renderer.dispose();});

if(new URLSearchParams(location.search).get('example')==='robot')void loadExample(true);
