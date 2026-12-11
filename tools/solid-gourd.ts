// Offline, script-free Rive authoring geometry. A front SVG supplies only
// horizontal cross-sections; the depth of the body and stem is inferred.
type P={x:number;y:number};
type V=P&{z:number};
type Geometry={id?:string;body:{verts:P[]}[];eyes:{x:number;y:number;w:number;h:number}[]};
const TAU=Math.PI*2;
export const SOLID_VERTICES=64;
export function makeSolidRig(g:Geometry){
  const original=g.id==='gourd-bot',cy=original?45:0,outline=g.body[0]!.verts;
  function bounds(y:number){
    const xs:number[]=[];
    for(let i=0;i<outline.length;i++){
      const a=outline[i]!,b=outline[(i+1)%outline.length]!;
      if((a.y>y)!==(b.y>y))xs.push(a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y));
    }
    return xs.length?[Math.min(...xs),Math.max(...xs)] as const:[0,0] as const;
  }
  const body:V[]=[],stem:V[]=[],groups:V[][]=[];
  const top=original?-88:Math.min(...outline.map(p=>p.y)),bottom=original?180:Math.max(...outline.map(p=>p.y));
  const section=(y:number)=>{
    const [a,b]=bounds(Math.max(top+.1,Math.min(bottom-.1,y)));
    return original?{cx:0,r:Math.max(0,Math.min(-a,b))}:{cx:(a+b)/2,r:Math.max(0,(b-a)/2)};
  };
  const ring=(target:V[],y:number,cx:number,rx:number,rz:number)=>{
    const N=original?40:24;
    for(let i=0;i<N;i++){const a=i*TAU/N;target.push({x:cx+rx*Math.sin(a),y,z:rz*Math.cos(a)});}
  };
  if(original){
    // Preserve the accepted prototype exactly.
    for(let y=top;y<=bottom;y+=4){const {r}=section(y);ring(body,y,0,r,r*.72);}
    for(let y=-180;y<=-88;y+=3){
      const [a,b]=bounds(y+.1),r=(b-a)/2;
      ring(stem,y,(a+b)/2,r,r*.72);
    }
    const [a,b]=bounds(-90);ring(stem,-75,(a+b)/2,(b-a)/2,(b-a)*.36);
    groups.push(body,stem);
  }else{
    // Short overlapping bands preserve necks, stems and concave shoulder
    // transitions instead of convex-hulling an entire species.
    const rows=Math.ceil((bottom-top)/4),rings:V[][]=[];
    for(let i=0;i<=rows;i++){
      const y=top+(bottom-top)*i/rows,{cx,r}=section(y),row:V[]=[];
      ring(row,y,cx,r,r*.72);rings.push(row);
    }
    for(let i=0;i<rows;i+=4)groups.push(rings.slice(i,Math.min(i+5,rings.length)).flat());
  }
  function rotate(v:V,yaw:number,pitch:number):V{
    const c=Math.cos(yaw),s=Math.sin(yaw),p=Math.cos(pitch),q=Math.sin(pitch);
    const x=v.x*c+v.z*s,z=v.z*c-v.x*s,dy=v.y-cy;
    return {x,y:cy+dy*p-z*q,z:dy*q+z*p};
  }
  const cross=(a:P,b:P,c:P)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  function hull(points:P[]){
    points.sort((a,b)=>a.x-b.x||a.y-b.y);
    const chain=(values:P[])=>{const h:P[]=[];for(const p of values){while(h.length>1&&cross(h[h.length-2]!,h[h.length-1]!,p)<=0)h.pop();h.push(p);}return h.slice(0,-1);};
    return [...chain(points),...chain(points.reverse())];
  }
  function ray(poly:P[],ux:number,uy:number){
    let far=0;
    for(let i=0;i<poly.length;i++){
      const a=poly[i]!,b=poly[(i+1)%poly.length]!,dx=b.x-a.x,dy=b.y-a.y;
      const den=ux*dy-uy*dx;if(Math.abs(den)<1e-8)continue;
      const t=(a.x*dy-(a.y-cy)*dx)/den;
      const u=(a.x*uy-(a.y-cy)*ux)/den;
      if(t>=0&&u>=0&&u<=1)far=Math.max(far,t);
    }return far;
  }
  const cache=new Map<string,P[]>();
  function silhouette(yaw:number,pitch:number){
    const key=yaw.toFixed(6)+','+pitch.toFixed(6),old=cache.get(key);if(old)return old;
    const polys=groups.map(mesh=>hull(mesh.map(v=>rotate(v,yaw,pitch))));
    const pts=Array.from({length:SOLID_VERTICES},(_,i)=>{
      const angle=i*TAU/SOLID_VERTICES,ux=Math.sin(angle),uy=-Math.cos(angle);
      const r=Math.max(...polys.map(poly=>ray(poly,ux,uy)));
      return {x:ux*r,y:cy+uy*r};
    });cache.set(key,pts);return pts;
  }
  function eye(e:Geometry['eyes'][number],yaw:number,pitch:number){
    const at=(x:number,y:number):V=>{
      const {cx,r}=section(y),u=Math.min(.999,Math.max(-.999,(x-cx)/Math.max(.01,r)));
      return rotate({x,y,z:.72*r*Math.sqrt(1-u*u)},yaw,pitch);
    };
    const p=at(e.x,e.y),left=at(e.x-1,e.y),right=at(e.x+1,e.y),top=at(e.x,e.y-1),bottom=at(e.x,e.y+1);
    const hx=(right.x-left.x)/2,hy=(right.y-left.y)/2,vx=(bottom.x-top.x)/2,vy=(bottom.y-top.y)/2;
    const det=hx*vy-hy*vx,vlen=Math.hypot(vx,vy),facing=Math.max(0,Math.min(1,det/.15));
    const sy=Math.max(.001,Math.min(1.5,vlen)*facing),sx=Math.max(.001,Math.min(1.5,Math.abs(det)/Math.max(.001,vlen))*facing);
    const roll=Math.max(-Math.PI/2,Math.min(Math.PI/2,Math.atan2(-vx,vy)))*facing;
    return {x:p.x,y:p.y,sx,sy,roll};
  }
  return {silhouette,eye};
}
