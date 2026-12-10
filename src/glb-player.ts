import { AnimationMixer, LoopOnce, LoopRepeat, type AnimationAction, type AnimationClip, type Object3D } from 'three';
import { type Activity } from './contract';
import { validateGlbManifest, type GlbManifest } from './glb-profile';
/** Blend from the actual current mix, including transitions interrupted mid-fade. */
export class GlbPlayer {
  readonly mixer: AnimationMixer;
  private actions = new Map<string, AnimationAction>();
  private weights = new Map<string, number>();
  private from = new Map<string, number>();
  private target = ''; private elapsed = 0;
  activity: Activity = 'idle';
  constructor(root: Object3D, clips: AnimationClip[], readonly manifest: GlbManifest) {
    validateGlbManifest(manifest, clips.map(c=>c.name));
    this.mixer = new AnimationMixer(root);
    for(const c of clips){const a=this.mixer.clipAction(c);a.enabled=true;a.clampWhenFinished=true;a.setEffectiveWeight(0); this.actions.set(c.name,a);this.weights.set(c.name,0);}
    this.target=manifest.states.idle.clip;const a=this.actions.get(this.target)!;a.setLoop(LoopRepeat,Infinity).setEffectiveWeight(1).play();this.weights.set(this.target,1);this.elapsed=manifest.transitionMs/1000;
  }
  setActivity(next:Activity) {
    if(next===this.activity)return;this.activity=next;
    this.from=new Map(this.weights);const state=this.manifest.states[next];this.target=state.clip;this.elapsed=0;
    const a=this.actions.get(this.target)!;if((this.weights.get(this.target)??0)===0)a.reset();
    a.enabled=true;a.setLoop(state.loop?LoopRepeat:LoopOnce,state.loop?Infinity:1).play();
  }
  tick(dt:number){
    this.elapsed+=Math.max(0,Math.min(dt,.1));const t=Math.min(1,this.elapsed/(this.manifest.transitionMs/1000));const blend=t*t*(3-2*t);
    for(const [name,a] of this.actions){const w=(this.from.get(name)??(name===this.target?1:0))*(1-blend)+(name===this.target?blend:0);this.weights.set(name,w);a.setEffectiveWeight(w);if(w===0&&name!==this.target)a.stop();}
    this.mixer.update(Math.max(0,Math.min(dt,.1)));
  }
  snapshot(){return Object.fromEntries(this.weights)}
  dispose(){this.mixer.stopAllAction();this.mixer.uncacheRoot(this.mixer.getRoot());}
}
