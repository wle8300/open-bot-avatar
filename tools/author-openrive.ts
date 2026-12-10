/**
 * Author original assets through the OpenRive RML import + .riv export core.
 * Run with Bun, passing the root of the documented OpenRive checkout.
 * Does not read, modify or remove watermarks from any existing .riv file.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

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
function author(g:Gourd):string {
  const color='FF'+g.color.slice(1).toUpperCase();
  const lines=['<Rive version="1" kind="fragment">','<Artboard name="BotAvatar" id="0:2" width="512" height="512" defaultStateMachineId="0:3" viewModelId="0:10">','<Node name="Character rig" id="0:5" x="256" y="256">','<Shape name="Original Gourd silhouette" id="0:6">'];
  for(const contour of g.body){
    lines.push('<PointsPath isClosed="'+contour.closed+'">');
    for(const v of contour.verts)lines.push('<CubicDetachedVertex '+attr(v)+'/>');
    lines.push('</PointsPath>');
  }
  g.eyes.forEach((e,i)=>lines.push('<Ellipse id="0:'+ (20+i)+'" name="Eye hole '+(i+1)+'" '+attr({x:e.x,y:e.y,width:e.w,height:e.h,originX:.5,originY:.5})+'/>'));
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
        for(const [frame,value] of frames)lines.push('<KeyFrameDouble interpolationType="linear" frame="'+frame+'" value="'+n(value)+'"/>');
        lines.push('</KeyedProperty>');
      }
      lines.push('</KeyedObject>');
    };
    const loop=(a:number,b:number):[number,number][]=>[[0,a],[Math.floor(end/2),b],[end,a]];
    keyed(5,[[14,loop(256+y!,256+y!-breath!)],[15,loop(rot!,rot!+breath!*.004)],[16,loop(1,1+breath!*.002)],[17,loop(1,1-breath!*.002)]]);
    g.eyes.forEach((e,iEye)=>{
      const eyeKeys = i===1 ? [[0,eye!],[128,eye!],[135,.12],[144,eye!],[end,eye!]] as [number,number][] : loop(eye!,Math.max(.12,eye!-.08));
      keyed(20+iEye,[[13,loop(e.x+lookX!,e.x+lookX!)],[14,loop(e.y+lookY!,e.y+lookY!)],[16,loop(i===5?1.12:1,i===5?1.12:1)],[17,eyeKeys]]);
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
