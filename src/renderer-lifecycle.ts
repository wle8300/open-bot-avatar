/** Host-independent surface lifecycle. No GPU surface is transferred between owners. */
export type RendererPhase='cold'|'loading'|'ready'|'failed'|'disposed';
export interface RendererState {
  readonly owner:string; readonly generation:number; readonly phase:RendererPhase;
  readonly visible:boolean; readonly focused:boolean; readonly foreground:boolean;
  readonly reducedMotion:boolean; readonly sharedTransition:boolean;
}
export type RendererEvent =
 | {type:'load';owner:string}
 | {type:'presented';owner:string;generation:number;nonBlank:boolean}
 | {type:'failed';owner:string;generation:number}
 | {type:'environment';owner:string;visible?:boolean;focused?:boolean;foreground?:boolean;reducedMotion?:boolean}
 | {type:'sharedTransition';owner:string;active:boolean}
 | {type:'dispose';owner:string};
export function createRenderer(owner:string):RendererState{
 if(!owner.trim())throw Error('A surface requires a stable layout owner');
 return {owner,generation:0,phase:'cold',visible:true,focused:true,foreground:true,reducedMotion:false,sharedTransition:false};
}
export function evolveRenderer(state:RendererState,event:RendererEvent):RendererState{
 if(event.owner!==state.owner)throw Error('Surface ownership is immutable; create a separate renderer');
 if(state.phase==='disposed')return state;
 switch(event.type){
  case 'load':return {...state,generation:state.generation+1,phase:'loading'};
  case 'presented':return event.generation===state.generation&&state.phase==='loading'&&event.nonBlank?{...state,phase:'ready'}:state;
  case 'failed':return event.generation===state.generation&&(state.phase==='loading'||state.phase==='ready')?{...state,phase:'failed'}:state;
  case 'environment':return {...state,visible:event.visible??state.visible,focused:event.focused??state.focused,foreground:event.foreground??state.foreground,reducedMotion:event.reducedMotion??state.reducedMotion};
  case 'sharedTransition':return {...state,sharedTransition:event.active};
  case 'dispose':return {...state,phase:'disposed',generation:state.generation+1,sharedTransition:false};
 }
}
export interface RenderPlan {
 readonly display:'matchingPoster'|'surface'|'fallback'|'none';
 readonly surfaceMounted:boolean;readonly warmFirstFrame:boolean;readonly animate:boolean;
 readonly sharedElement:'poster'|'none';readonly phase:RendererPhase|'paused';
}
export function renderPlan(s:RendererState):RenderPlan{
 if(s.phase==='disposed')return {display:'none',surfaceMounted:false,warmFirstFrame:false,animate:false,sharedElement:'none',phase:'disposed'};
 const onscreen=s.visible&&s.focused&&s.foreground;
 const animate=s.phase==='ready'&&onscreen&&!s.reducedMotion&&!s.sharedTransition;
 return {
  display:s.phase==='failed'?'fallback':s.phase==='ready'&&!s.sharedTransition?'surface':'matchingPoster',
  surfaceMounted:s.phase==='loading'||s.phase==='ready',
  warmFirstFrame:s.phase==='loading'&&onscreen,
  animate,sharedElement:s.sharedTransition&&s.phase!=='failed'?'poster':'none',
  phase:s.phase==='ready'&&!animate?'paused':s.phase,
 };
}
