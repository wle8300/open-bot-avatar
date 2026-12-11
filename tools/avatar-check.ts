import { readFileSync } from 'node:fs';
import { inspectGlb, validateGlbPackage } from '../src/glb-profile.ts';
import { validateChoreography } from '../src/choreography.ts';
const [command,...args]=process.argv.slice(2);
const json=(path:string)=>{const bytes=readFileSync(path);if(bytes.length>2*1024*1024)throw Error('JSON input exceeds 2 MiB');return JSON.parse(bytes.toString('utf8')) as unknown;};
const glb=(path:string)=>Uint8Array.from(readFileSync(path)).buffer;
try{
 if(command==='glb'&&args.length===2){
  const result=validateGlbPackage(glb(args[0]!),json(args[1]!));
  console.log(JSON.stringify({valid:true,profile:'glb',nodes:result.nodeNames.length,clips:result.clips,states:result.manifest.states},null,2));
 }else if(command==='choreography'&&(args.length===1||args.length===2)){
  const info=args[1]?inspectGlb(glb(args[1])):undefined;
  const data=validateChoreography(json(args[0]!),info?.nodeNames);
  console.log(JSON.stringify({valid:true,profile:data.profile,controls:Object.keys(data.controls),states:Object.keys(data.states),rigChecked:!!info},null,2));
 }else throw Error('Usage: pnpm avatar:check glb <avatar.glb> <manifest.json> OR pnpm avatar:check choreography <choreography.json> [rig.glb]');
}catch(e){console.error(JSON.stringify({valid:false,error:e instanceof Error?e.message:String(e)}));process.exitCode=1;}
