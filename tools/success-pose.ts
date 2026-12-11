// Original Gourd celebration, normalized time. Two elastic hops with a
// cheerful squint; neutral endpoints keep loop and activity transitions clean.
type Pose={lift:number;sx:number;sy:number;yaw:number;pitch:number;roll:number;eye:number};
const neutral:Pose={lift:0,sx:1,sy:1,yaw:0,pitch:0,roll:0,eye:1};
const beats:readonly [number,Pose][]=[
 [0,neutral],
 [.09,{lift:4,sx:1.045,sy:.955,yaw:-.08,pitch:.04,roll:-.045,eye:.83}],
 [.22,{lift:-23,sx:1.025,sy:1.10,yaw:.17,pitch:-.13,roll:.11,eye:.52}],
 [.34,{lift:4,sx:1.065,sy:.94,yaw:.07,pitch:.07,roll:.025,eye:.49}],
 [.45,{lift:-13,sx:1.015,sy:1.065,yaw:-.16,pitch:-.08,roll:-.09,eye:.63}],
 [.58,{lift:1,sx:1.025,sy:.98,yaw:0,pitch:0,roll:.025,eye:.69}],
 [.70,{lift:-2,sx:1.01,sy:1.01,yaw:.06,pitch:-.04,roll:0,eye:.76}],
 [.85,neutral],
 [1,neutral],
];
export function successPose(phase:number):Pose{
 const t=Math.max(0,Math.min(1,phase));
 const i=beats.findIndex(([time])=>time>=t);
 if(i<=0)return {...neutral};
 const [a,x]=beats[i-1]!,[b,y]=beats[i]!;
 const u=(t-a)/(b-a),s=u*u*(3-2*u);
 return Object.fromEntries(Object.keys(x).map(k=>[k,x[k as keyof Pose]+(y[k as keyof Pose]-x[k as keyof Pose])*s])) as Pose;
}

/** Fit the actual projected silhouette, not a nominal bounding sphere. Preserve
 * the hop's lift and rotation; reduce squash/stretch only when the authoring
 * artboard would otherwise clip a tall or asymmetric species. */
export function fitSuccessPose(pose:Pose,points:readonly {x:number;y:number}[]):Pose{
 const c=Math.cos(pose.roll),s=Math.sin(pose.roll),limit=248;
 let x=0,top=0,bottom=0;
 for(const point of points){
  const px=point.x*pose.sx,py=point.y*pose.sy;
  x=Math.max(x,Math.abs(px*c-py*s));
  const y=px*s+py*c;
  top=Math.max(top,-y);bottom=Math.max(bottom,y);
 }
 const factor=Math.min(1,limit/Math.max(1,x),(limit+pose.lift)/Math.max(1,top),(limit-pose.lift)/Math.max(1,bottom));
 return {...pose,sx:pose.sx*factor,sy:pose.sy*factor};
}
