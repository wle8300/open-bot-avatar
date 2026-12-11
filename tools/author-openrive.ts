/**
 * Author original assets through the OpenRive RML import + .riv export core.
 * Run with Bun, passing the root of the documented OpenRive checkout.
 * Does not read, modify or remove watermarks from any existing .riv file.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {makeSolidRig,SOLID_VERTICES} from './solid-gourd';
import {successPose,fitSuccessPose} from './success-pose';

const root = process.argv[2];
if (!root) throw Error('Pass the OpenRive checkout directory.');
const { importRml } = await import(pathToFileURL(resolve(root, 'packages/rive/src/rml.ts')).href);
const { exportRiv } = await import(pathToFileURL(resolve(root, 'packages/rive/src/document.ts')).href);
const states = ['inactive','idle','listening','thinking','working','awaitingApproval','responding','success','error'];
type Vertex = {x:number;y:number;inRotation:number;inDistance:number;outRotation:number;outDistance:number};
type Gourd = {id:string;name:string;color:string;body:{closed:boolean;verts:Vertex[]}[];eyes:{x:number;y:number;w:number;h:number}[]};
const gourds: Gourd[] = JSON.parse(readFileSync('reference/openrive/gourd-geometry.json','utf8'));
const n = (v:number) => String(Math.round(v*1e5)/1e5);
const attr=(o:Record<string,number>)=>Object.entries(o).map(([k,v])=>k+'="'+n(v)+'"').join(' ');
/** Keep the rounded cutout inside the authored silhouette even at grazing angles.
 * The generous rectangular bounds are conservative for capsule-shaped eyes. */
function projectEye(g:Gourd,e:Gourd['eyes'][number],yaw:number,pitch:number,surface=false,solid?:ReturnType<typeof makeSolidRig>) {
  const theta=Math.asin(e.x/170),a=theta+yaw,z=Math.cos(a),depth=z*Math.cos(pitch);
  const visible=Math.max(.001,Math.min(1,depth/.24));
  let x=170*Math.sin(a),y=e.y-105*Math.sin(pitch)*z;
  let roll=-.32*Math.sin(yaw)*Math.cos(pitch);
  let sx=Math.max(.03,z)*visible/Math.cos(theta),sy=visible*Math.max(.03,Math.cos(pitch));
  if(surface && !solid){
    const fitted=surfaceEye(g,e,yaw,pitch);
    ({x,y,roll,sx,sy}=fitted);
  }
  if(solid)({x,y,roll,sx,sy}=solid.eye(e,yaw,pitch));
  const verts=solid?solid.silhouette(yaw,pitch):g.body[0]!.verts;
  function inside(px:number,py:number){
    let hit=false;
    for(let i=0,j=verts.length-1;i<verts.length;j=i++){
      const a=verts[i]!,b=verts[j]!;
      if((a.y>py)!==(b.y>py) && px<(b.x-a.x)*(py-a.y)/(b.y-a.y)+a.x)hit=!hit;
    }
    return hit;
  }
  // If a projected center grazes a concave edge, pull it gently inward.
  for(let i=0;i<20&&!inside(x,y);i++){x*=.94;y=e.y+(y-e.y)*.94;}
  const c=Math.cos(roll),s=Math.sin(roll);
  const fits=(k:number)=>{
    const w=e.w*.4*sx*k+1.5,h=e.h*.55*sy*k+1.5;
    return [-1,1].every(a=>[-1,1].every(b=>inside(x+a*w*c-b*h*s,y+a*w*s+b*h*c)));
  };
  if(!fits(1)){
    let lo=0,hi=1;
    for(let j=0;j<14;j++){const mid=(lo+hi)/2;if(fits(mid))lo=mid;else hi=mid;}
    sx*=Math.max(.001,lo);sy*=Math.max(.001,lo);
  }
  return {x,y,roll,sx,sy};
}
// Reconstruct an approximate pumpkin volume from the actual front outline.
// Horizontal sections are ellipses; depth is inferred, not recoverable from SVG.
const profiles=new Map<Gourd,{top:number;bottom:number;radius:(y:number)=>number}>();
function bodyProfile(g:Gourd){
  const cached=profiles.get(g);if(cached)return cached;
  const verts=g.body[0]!.verts,top=-88,bottom=Math.max(...verts.map(v=>v.y));
  const halfWidth=(y:number)=>{
    const xs:number[]=[];
    for(let i=0;i<verts.length;i++){
      const a=verts[i]!,b=verts[(i+1)%verts.length]!;
      if((a.y>y)!==(b.y>y))xs.push(a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y));
    }
    return xs.length?Math.min(Math.max(...xs),-Math.min(...xs)):0;
  };
  // Stem is not part of the face-bearing body. Taper the shoulder into
  // the upper pole, independently of the stem's asymmetric outline.
  const raw=Array.from({length:Math.ceil(bottom-top)+1},(_,i)=>{
    const y=Math.min(bottom-.001,top+i);
    return Math.max(0,halfWidth(y))*Math.sqrt(Math.min(1,Math.max(0,(y-top)/16)))*Math.sqrt(Math.min(1,Math.max(0,(bottom-y)/8)));
  });
  const radius=(y:number)=>{
    const u=Math.max(0,Math.min(raw.length-1,y-top)),i=Math.floor(u),f=u-i;
    return raw[i]!+(raw[Math.min(i+1,raw.length-1)]!-raw[i]!)*f;
  };
  const profile={top,bottom,radius};profiles.set(g,profile);return profile;
}
function surfaceEye(g:Gourd,e:Gourd['eyes'][number],yaw:number,pitch:number){
  const {top,bottom,radius}=bodyProfile(g),cy=(top+bottom)/2,ry=(bottom-top)/2;
  const lat=Math.asin((cy-e.y)/ry),lon=Math.asin(e.x/radius(e.y));
  const point=(longitude:number,latitude:number,Y:number,P:number)=>{
    const u=Math.sin(longitude)*Math.cos(latitude),v=Math.sin(latitude),w=Math.cos(longitude)*Math.cos(latitude);
    const a=u*Math.cos(Y)+w*Math.sin(Y),b=w*Math.cos(Y)-u*Math.sin(Y);
    const h=v*Math.cos(P)+b*Math.sin(P),d=b*Math.cos(P)-v*Math.sin(P);
    const y=cy-ry*h,r=radius(y),q=Math.hypot(a,d);
    return {x:q>1e-6?r*a/q:0,y,z:q>1e-6?.72*r*d/q:0,depth:d};
  };
  const eps=.004;
  const tangents=(Y:number,P:number)=>{
    const a=point(lon-eps,lat,Y,P), b=point(lon+eps,lat,Y,P);
    const c=point(lon,lat+eps,Y,P), d=point(lon,lat-eps,Y,P);
    return {hx:b.x-a.x,hy:b.y-a.y,vx:d.x-c.x,vy:d.y-c.y};
  };
  const p=point(lon,lat,yaw,pitch),t=tangents(yaw,pitch),rest=tangents(0,0);
  const vlen=Math.hypot(t.vx,t.vy),baseV=Math.hypot(rest.vx,rest.vy);
  // Orthogonalize the horizontal projection relative to the eye's own
  // vertical axis. The determinant fades naturally at a tangent/limb.
  const det=t.hx*t.vy-t.hy*t.vx,baseDet=rest.hx*rest.vy-rest.hy*rest.vx;
  const facing=Math.max(0,Math.min(1,p.depth/.15,det/(baseDet*.12)));
  const sy=Math.max(.001,Math.min(1.5,vlen/baseV)*facing);
  const sx=Math.max(.001,Math.min(1.5,Math.abs(det)/Math.max(.0001,vlen)/Math.max(.0001,Math.hypot(rest.hx,rest.hy)))*facing);
  const roll=Math.max(-Math.PI/2,Math.min(Math.PI/2,Math.atan2(-t.vx,t.vy)))*facing;
  return {x:p.x,y:p.y,roll,sx,sy};
}
// Keep only the keys needed to match the original sampled trajectory to
// subpixel precision. The runtime and inspector share exactly these tracks.
function simplifyTrack(frames:[number,number][],tolerance:number):[number,number][]{
  if(frames.length<3)return frames;
  const keep=new Set([0,frames.length-1]);
  const stack:[[number,number]]=[[0,frames.length-1]];
  while(stack.length){
    const [a,b]=stack.pop()!,[f0,v0]=frames[a]!,[f1,v1]=frames[b]!;
    let worst=tolerance,index=-1;
    for(let i=a+1;i<b;i++){
      const [f,v]=frames[i]!,err=Math.abs(v-(v0+(v1-v0)*(f-f0)/(f1-f0)));
      if(err>worst){worst=err;index=i;}
    }
    if(index>=0){keep.add(index);stack.push([a,index],[index,b]);}
  }
  return frames.filter((_,i)=>keep.has(i));
}
function author(g:Gourd, motionPrototype=false, surface=false, solidVolume=false, compactInspector=false, leanTracks=false):string {
  const solid=solidVolume?makeSolidRig(g):undefined;
  const color='FF'+g.color.slice(1).toUpperCase();
  const lines=['<Rive version="1" kind="fragment">','<Artboard name="BotAvatar" id="0:2" width="512" height="512" defaultStateMachineId="0:3" viewModelId="0:10">','<Node name="Character rig" id="0:5" x="256" y="256">','<Shape name="Original Gourd silhouette" id="0:6">'];
  if(solid){
    lines.push('<PointsPath isClosed="true">');
    solid.silhouette(0,0).forEach((v,i)=>lines.push('<StraightVertex id="0:'+(1000+i)+'" '+attr(v)+'/>'));
    lines.push('</PointsPath>');
  }else for(const contour of g.body){
    lines.push('<PointsPath isClosed="'+contour.closed+'">');
    for(const v of contour.verts)lines.push('<CubicDetachedVertex '+attr(v)+'/>');
    lines.push('</PointsPath>');
  }
  g.eyes.forEach((e,i)=>lines.push('<'+(motionPrototype?'Rectangle cornerRadiusTL="'+n(e.w*.4)+'"':'Ellipse')+' id="0:'+ (20+i)+'" name="Eye hole '+(i+1)+'" '+attr({x:e.x,y:e.y,width:motionPrototype?e.w*.8:e.w,height:motionPrototype?e.h*1.1:e.h,originX:.5,originY:.5})+'/>'));
  lines.push('<Fill fillRule="1"><SolidColor colorValue="'+color+'"><DataBindContext sourcePathIds="0:10-0:14" propertyKey="37"/></SolidColor></Fill>','</Shape>','</Node>','<StateMachine name="BotAvatarV1" id="0:3"><StateMachineLayer name="Activity">','<AnyState x="0" y="-180"/>','<ExitState x="0" y="700"/>','<EntryState x="-220"><StateTransition stateToId="0:101"/></EntryState>');
  for(let i=0;i<states.length;i++){
    lines.push('<AnimationState id="0:'+(100+i)+'" animationId="0:'+(200+i)+'" x="'+(i%3)*240+'" y="'+Math.floor(i/3)*180+'">');
    for(let j=0;j<states.length;j++)if(i!==j){
      lines.push('<StateTransition stateToId="0:'+(100+j)+'" duration="180" enableEarlyExit="true"><TransitionViewModelCondition opValue="equal"><TransitionPropertyViewModelComparator><BindablePropertyEnum><DataBindContext sourcePathIds="0:10-0:12" propertyKey="637"/></BindablePropertyEnum></TransitionPropertyViewModelComparator><TransitionValueEnumComparator value="'+j+'"/></TransitionViewModelCondition></StateTransition>');
    }
    lines.push('</AnimationState>');
  }
  lines.push('</StateMachineLayer></StateMachine>');
  /* Rotation, lift, eye-height, glance-x/y, breath amplitude, loop duration (frames). */
  const pose=[
    [0,9,.22,0,3,0,150], [0,0,1,0,0,3,180], [.035,-2,1.1,0,-2,3,100],
    [-.09,-4,.78,7,-9,4,120], [.055,-5,.92,-4,0,8,65], [-.065,-3,1.22,0,-3,6,95],
    [0,-4,.94,0,-1,6,55], [.08,-12,.7,0,-2,8,70], [-.075,7,.56,0,5,2,100],
  ];
  for(let i=0;i<states.length;i++){
    const [rot,y,eye,lookX,lookY,breath,duration]=pose[i]!;
    const end=duration!;
    lines.push('<LinearAnimation name="'+states[i]+'" id="0:'+(200+i)+'" fps="60" duration="'+end+'" loopValue="loop">');
    const keyed=(target:number,props:[number,[number,number][]][])=>{
      lines.push('<KeyedObject objectId="0:'+target+'">');
      for(const [key,frames] of props){
        lines.push('<KeyedProperty propertyKey="'+key+'">');
        const keys=leanTracks?simplifyTrack(frames,key===15||key===16||key===17?.002:.22):frames;
        for(const [frame,value] of keys)lines.push('<KeyFrameDouble interpolationType="linear" frame="'+frame+'" value="'+n(value)+'"/>');
        lines.push('</KeyedProperty>');
      }
      lines.push('</KeyedObject>');
    };
    const loop=(a:number,b:number):[number,number][]=>[[0,a],[Math.floor(end/2),b],[end,a]];
    if(motionPrototype){
      // Independent 2.5D face projection. The whole character retains its Gourd silhouette;
      // eye holes travel over an imaginary sphere and disappear behind its far side.
      const frames = i===3||i===4 ? 420 : i===2 ? 240 : 180;
      // Retain the exact authored loop length in the Rive animation declaration.
      lines[lines.length-1]=lines[lines.length-1]!.replace('duration="'+end+'"','duration="'+frames+'"');
      const tau=2*Math.PI, smooth=(t:number)=>t*t*(3-2*t);
      const curve=(points:number[],t:number)=>{const u=t*(points.length-1), k=Math.min(points.length-2,Math.floor(u));return points[k]!+(points[k+1]!-points[k]!)*smooth(u-k);};
      const sample=Array.from({length:frames+1},(_,f)=>f);
      const track=(fn:(f:number)=>number):[number,number][]=>sample.map(f=>[f,fn(f)]);
      const blinking=(f:number)=>{
        // Reference screen recording: 15 frames / 250 ms, min visible eye area ~19%.
        const profile=[1,.99,.90,.90,.74,.35,.25,.19,.19,.24,.32,.43,.61,.78,.91,.98,1];
        const k=f-(i===2?72:Math.floor(frames*.54));return profile[k]??1;
      };
      const angles=(f:number)=>{
        const t=f/frames;
        if(i===7&&solid){const {yaw,pitch,roll}=successPose(t);return {yaw,pitch,roll};}
        if(i===4)return {yaw:tau*t,pitch:.30*Math.sin(tau*t),roll:.15*Math.sin(tau*t)};
        if(i===3)return {yaw:curve([0,-.65,-.65,.18,.15,0],t),pitch:curve([0,-.48,-.48,.35,.65,0],t),roll:.16*Math.sin(tau*t)};
        if(i===2)return {yaw:.09*Math.sin(tau*t),pitch:0,roll:0};
        return {yaw:i===0?0:.13*Math.sin(tau*t),pitch:i===0?0:.09*Math.sin(tau*t),roll:i===0?0:.025*Math.sin(tau*t)};
      };
      const scale=(f:number)=>i===2?1+.065*(.5-.5*Math.cos(tau*f/frames)):i===7?1+.035*Math.sin(Math.PI*f/frames):1;
      const celebrate=i===7&&!!solid;
      const celebration=celebrate?sample.map(f=>{const p=successPose(f/frames);return fitSuccessPose(p,solid!.silhouette(p.yaw,p.pitch));}):[];
      keyed(5,[[14,track(f=>256+(celebrate?celebration[f]!.lift:0))],[15,track(f=>angles(f).roll)],[16,track(f=>celebrate?celebration[f]!.sx:scale(f))],[17,track(f=>celebrate?celebration[f]!.sy:scale(f))]]);
      if(solid){
        // Sample the changing outline at 10 fps; interpolate between poses.
        const poses=sample.filter(f=>f%6===0||f===frames).map(f=>({f,pts:solid.silhouette(angles(f).yaw,angles(f).pitch)}));
        for(let v=0;v<SOLID_VERTICES;v++)keyed(1000+v,[[24,poses.map(({f,pts})=>[f,pts[v]!.x])],[25,poses.map(({f,pts})=>[f,pts[v]!.y])]]);
      }
      g.eyes.forEach((e,iEye)=>{
        const projected=(f:number)=>{const {yaw,pitch}=angles(f);return projectEye(g,e,yaw,pitch,surface,solid);};
        const mood=i===0?.2:i===5?1.07:i===8?.67:1;
        keyed(20+iEye,[[13,track(f=>projected(f).x)],[14,track(f=>projected(f).y)],[15,track(f=>projected(f).roll)],[16,track(f=>projected(f).sx)],[17,track(f=>mood*(celebrate?successPose(f/frames).eye:blinking(f))*projected(f).sy)]]);
      });
    }else{
    keyed(5,[[14,loop(256+y!,256+y!-breath!)],[15,loop(rot!,rot!+breath!*.004)],[16,loop(1,1+breath!*.002)],[17,loop(1,1-breath!*.002)]]);
    g.eyes.forEach((e,iEye)=>{
      const eyeKeys = i===1 ? [[0,eye!],[128,eye!],[135,.12],[144,eye!],[end,eye!]] as [number,number][] : loop(eye!,Math.max(.12,eye!-.08));
      keyed(20+iEye,[[13,loop(e.x+lookX!,e.x+lookX!)],[14,loop(e.y+lookY!,e.y+lookY!)],[16,loop(i===5?1.12:1,i===5?1.12:1)],[17,eyeKeys]]);
    });
    }
    lines.push('</LinearAnimation>');
  }
  if(motionPrototype){
    // Optional inspector timeline only. A grid of actual rig poses authored
    // in the same file permits interactive yaw and pitch without scripts.
    const fps=60, yawIncrement=compactInspector?10:5, yawSteps=360/yawIncrement, pitchSteps=30, duration=(yawSteps+1)*(pitchSteps+1)-1;
    lines.push('<LinearAnimation name="'+(compactInspector?'InspectOrbitCompact':'InspectOrbit')+'" id="0:220" fps="'+fps+'" duration="'+duration+'">');
    const frames=Array.from({length:duration+1},(_,f)=>({f,yaw:(f%(yawSteps+1)*yawIncrement-180)*Math.PI/180,pitch:(Math.floor(f/(yawSteps+1))*5-75)*Math.PI/180}));
    const keyed=(target:number,values:[number,(yaw:number,pitch:number)=>number][])=>{
      lines.push('<KeyedObject objectId="0:'+target+'">');
      for(const [key,fn] of values){
        lines.push('<KeyedProperty propertyKey="'+key+'">');
        for(const {f,yaw,pitch} of frames)lines.push('<KeyFrameDouble interpolationType="linear" frame="'+f+'" value="'+n(fn(yaw,pitch))+'"/>');
        lines.push('</KeyedProperty>');
      }
      lines.push('</KeyedObject>');
    };
    keyed(5,[[14,()=>256],[15,()=>0],[16,()=>1],[17,()=>1]]);
    if(solid){
      // Inspector grid retains all 5° authored outline poses.
      const poses=frames.map(({yaw,pitch})=>solid.silhouette(yaw,pitch));
      for(let v=0;v<SOLID_VERTICES;v++){
        lines.push('<KeyedObject objectId="0:'+(1000+v)+'">');
        for(const [key,coord] of [[24,'x'],[25,'y']] as const){
          lines.push('<KeyedProperty propertyKey="'+key+'">');
          for(let f=0;f<poses.length;f++)lines.push('<KeyFrameDouble interpolationType="linear" frame="'+f+'" value="'+n(poses[f]![v]![coord])+'"/>');
          lines.push('</KeyedProperty>');
        }
        lines.push('</KeyedObject>');
      }
    }
    g.eyes.forEach((e,iEye)=>{
      const project=(yaw:number,pitch:number)=>projectEye(g,e,yaw,pitch,surface,solid);
      keyed(20+iEye,[[13,(y,p)=>project(y,p).x],[14,(y,p)=>project(y,p).y],[15,(y,p)=>project(y,p).roll],[16,(y,p)=>project(y,p).sx],[17,(y,p)=>project(y,p).sy]]);
    });
    lines.push('</LinearAnimation>');
  }
  lines.push('</Artboard>','<DataEnumCustom name="Activity" id="0:13">');
  for(const state of states)lines.push('<DataEnumValue key="'+state+'" value="'+state+'"/>');
  lines.push('</DataEnumCustom>','<ViewModel name="BotAvatarV1" id="0:10"><ViewModelPropertyEnumCustom name="activity" id="0:12" enumId="0:13"/><ViewModelPropertyColor name="accent" id="0:14"/><ViewModelInstance name="Default" id="0:11"><ViewModelInstanceEnum propertyValue="1" viewModelPropertyId="0:12"/><ViewModelInstanceColor propertyValue="'+color+'" viewModelPropertyId="0:14"/></ViewModelInstance></ViewModel>','</Rive>');
  return lines.join('\n')+'\n';
}
function compile(source:string) {
  const {doc,warnings}=importRml(source,{keepAnimationNames:true});
  if(warnings.length)throw Error(warnings.join('; '));
  // OpenRive RML import currently elides the first enum comparator (value 0).
  // We explicitly author that value in our new document through the core API.
  let count=0;
  function walk(o:any){if(o.type==='TransitionValueEnumComparator' && o.props.value===undefined){o.props.value=0;count++;}for(const x of o.children??[])walk(x);}
  for(const ab of doc.artboards)for(const sm of ab.stateMachines)walk(sm);
  if(count!==8)throw Error('Expected eight explicit first-enum transitions, found '+count);
  return exportRiv(doc);
}
if(process.argv.includes('--solid-gallery')){
  mkdirSync('public/solid/runtime',{recursive:true});mkdirSync('public/solid/inspect',{recursive:true});
  const selected=process.argv[process.argv.indexOf('--solid-gallery')+1];
  const entries=[];
  for(const g of gourds){
    if(selected&&selected!==g.id)continue;
    const full=author(g,true,true,true,g.id!=='gourd-bot',true);
    const runtime=full.replace(/<LinearAnimation name="InspectOrbit(?:Compact)?"[^>]*>[\s\S]*?<\/LinearAnimation>\n/,'');
    if(runtime===full)throw Error('Inspector timeline was not removed');
    const bytes=compile(runtime),inspection=compile(full);
    if(inspection.length>5*1024*1024)throw Error(g.id+' inspector too large');
    writeFileSync('public/solid/runtime/'+g.id+'.riv',bytes);
    writeFileSync('public/solid/inspect/'+g.id+'.riv',inspection);
    const entry={id:g.id,name:g.name,color:g.color,runtime:'solid/runtime/'+g.id+'.riv',inspect:'solid/inspect/'+g.id+'.riv',runtimeBytes:bytes.length,inspectBytes:inspection.length};
    entries.push(entry);console.log(JSON.stringify(entry));
  }
  if(!selected)writeFileSync('public/solid/index.json',JSON.stringify(entries,null,2)+'\n');
  process.exit(0);
}
if(process.argv.includes('--solid-prototype')){
  const source=author(gourds[0]!,true,true,true);
  writeFileSync('reference/openrive/gourd-solid-prototype.rml',source);
  writeFileSync('public/gourd-solid-prototype.riv',compile(source));
  console.log('Authored whole-body Gourd motion prototype.');
  process.exit(0);
}
if(process.argv.includes('--surface-prototype')){
  const source=author(gourds[0]!,true,true);
  writeFileSync('reference/openrive/gourd-surface-prototype.rml',source);
  writeFileSync('public/gourd-surface-prototype.riv',compile(source));
  console.log('Authored surface-aware Gourd prototype.');
  process.exit(0);
}
if(process.argv.includes('--motion-prototype')){
  const g=gourds[0]!;
  const source=author(g,true);
  writeFileSync('reference/openrive/gourd-motion-prototype.rml',source);
  writeFileSync('public/gourd-motion-prototype.riv',compile(source));
  console.log('Authored one isolated Gourd motion prototype.');
  process.exit(0);
}
mkdirSync('public/gourds',{recursive:true});mkdirSync('reference/openrive/gourds',{recursive:true});
const robot=compile(readFileSync('reference/openrive/robot.rml','utf8'));
writeFileSync('public/openrive-robot.riv',robot);
for(const g of gourds){
  const source=author(g);
  writeFileSync('reference/openrive/gourds/'+g.id+'.rml',source);
  writeFileSync('public/gourds/'+g.id+'.riv',compile(source));
}
writeFileSync('public/gourds/index.json',JSON.stringify(gourds.map(({id,name,color})=>({id,name,color,file:'gourds/'+id+'.riv'})),null,2)+'\n');
console.log('Authored', gourds.length, 'Gourd characters and one robot using OpenRive.');
