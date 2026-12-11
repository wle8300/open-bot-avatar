import {expect,test} from 'vitest';
import {successPose,fitSuccessPose} from '../tools/success-pose';
test('celebration returns to neutral and retains readable eyes',()=>{
 expect(successPose(0)).toEqual(successPose(1));
 const samples=Array.from({length:181},(_,i)=>successPose(i/180));
 expect(Math.min(...samples.map(s=>s.lift))).toBeLessThan(-20);
 expect(Math.min(...samples.map(s=>s.eye))).toBeGreaterThan(.45);
 expect(Math.min(...samples.map(s=>s.eye))).toBeLessThan(.55);
 expect(Math.max(...samples.map(s=>s.sy))).toBeGreaterThan(1.09);
 expect(Math.max(...samples.map(s=>s.sx))).toBeGreaterThan(1.06);
 expect(samples.every(s=>Object.values(s).every(Number.isFinite))).toBe(true);
});

test('a tall silhouette gets room for the hop while the normal pose is unchanged',()=>{
 const points=[{x:-60,y:-230},{x:60,y:-230},{x:60,y:230},{x:-60,y:230}];
 const p=successPose(.22),fitted=fitSuccessPose(p,points);
 expect(fitted.sy).toBeLessThan(p.sy);
 expect(fitted.lift).toBe(p.lift);
 const c=Math.cos(fitted.roll),s=Math.sin(fitted.roll);
 for(const v of points){
  const x=v.x*fitted.sx,y=v.y*fitted.sy;
  expect(Math.abs(x*c-y*s)).toBeLessThanOrEqual(248.0001);
  expect(Math.abs(x*s+y*c+fitted.lift)).toBeLessThanOrEqual(248.0001);
 }
 expect(fitSuccessPose(successPose(0),points)).toEqual(successPose(0));
});
