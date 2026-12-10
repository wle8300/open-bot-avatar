/** Experimental Open Bot Avatar sprite profile. No executable code in a manifest. */
export const SPRITE_ACTIVITIES = ['inactive','idle','listening','thinking','working','awaitingApproval','responding','success','error'] as const;
export type SpriteActivity = typeof SPRITE_ACTIVITIES[number];
export type SpriteTrack = { entry?: readonly number[]; loop: readonly number[]; exit?: 'reverse' | readonly number[]; exitWhenFrames?: readonly number[] };
export type SpriteManifest = { version: 1; profile: 'sprite-atlas'; columns: number; rows: number; frameSize: number; fps: number; anchor: number; states: Record<SpriteActivity,SpriteTrack> };
export function validateSpriteManifest(m: SpriteManifest) {
  if(m.version!==1||m.profile!=='sprite-atlas'||!Number.isInteger(m.columns)||!Number.isInteger(m.rows)||m.columns<1||m.rows<1||m.columns*m.rows>256||!Number.isInteger(m.frameSize)||m.frameSize<16||m.frameSize>512||!Number.isInteger(m.fps)||m.fps<8||m.fps>60)throw new Error('Invalid sprite atlas dimensions or version');
  const valid=(f:number)=>Number.isInteger(f)&&f>=0&&f<m.columns*m.rows;
  if(!valid(m.anchor))throw new Error('Invalid anchor');
  if(!m.states||Object.keys(m.states).length!==SPRITE_ACTIVITIES.length||Object.keys(m.states).some(k=>!SPRITE_ACTIVITIES.includes(k as SpriteActivity)))throw new Error('Unexpected activity keys');
  for(const state of SPRITE_ACTIVITIES){
    const t=m.states?.[state];if(!t||!Array.isArray(t.loop)||!t.loop.length||t.loop.length>m.fps*30)throw new Error('Missing or invalid state: '+state);
    if(t.exit!==undefined&&t.exit!=='reverse'&&!Array.isArray(t.exit))throw new Error('Unknown exit mode');
    for(const track of [t.entry,t.loop,typeof t.exit==='string'?undefined:t.exit,t.exitWhenFrames])if(track&&(!Array.isArray(track)||!track.every(valid)))throw new Error('Invalid frame index');
    if(t.entry&&(!t.entry.length||t.entry[0]!==m.anchor||t.entry.length>m.fps*2))throw new Error('Entry must start at anchor and be at most 2 seconds');
    if(t.exit==='reverse'&&(!t.entry||t.loop.some(f=>f!==t.entry![t.entry!.length-1])))throw new Error('Reverse exit requires an entry and held endpoint');
    if(Array.isArray(t.exit)&&(!t.exit.length||t.exit[t.exit.length-1]!==m.anchor||t.exit.length>m.fps*2))throw new Error('Exit must end at anchor and be at most 2 seconds');
  }
  return m;
}
/** State changes start the outgoing interrupt immediately. The latest target wins. */
export class SpritePlayer {
  private active:SpriteActivity='idle';private target:SpriteActivity='idle';
  private mode:'entry'|'loop'|'reverse'|'exit'='loop';private index=0;
  frame:number;
  constructor(readonly manifest:SpriteManifest){validateSpriteManifest(manifest);this.frame=manifest.states.idle.loop[0]!;}
  setActivity(next:SpriteActivity){
    if(next===this.target)return;
    this.target=next;
    const t=this.manifest.states[this.active];
    if(this.mode==='reverse'){if(next===this.active)this.mode='entry';return;}
    if(this.mode==='exit')return;
    if(next===this.active)return;
    if(t.exit==='reverse'){
      if(this.mode==='loop')this.index=t.entry!.length-1;
      this.mode='reverse';return;
    }
    if(Array.isArray(t.exit)&&(!t.exitWhenFrames||t.exitWhenFrames.includes(this.frame))){this.mode='exit';this.index=-1;return;}
    this.start(next);
  }
  private start(state:SpriteActivity){this.active=state;const t=this.manifest.states[state];this.mode=t.entry?'entry':'loop';this.index=0;this.frame=(t.entry??t.loop)[0]!;}
  tick():number{
    const t=this.manifest.states[this.active];
    switch(this.mode){
      case 'entry':if(++this.index>=t.entry!.length){this.mode='loop';this.index=0;this.frame=t.loop[0]!;}else this.frame=t.entry![this.index]!;break;
      case 'reverse':if(--this.index<0){this.start(this.target);}else this.frame=t.entry![this.index]!;break;
      case 'exit':{const frames=t.exit as readonly number[];if(++this.index>=frames.length)this.start(this.target);else this.frame=frames[this.index]!;break;}
      case 'loop':this.index=(this.index+1)%t.loop.length;this.frame=t.loop[this.index]!;break;
    }
    return this.frame;
  }
}
