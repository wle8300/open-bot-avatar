import {test,expect} from '@playwright/test';
import {ACTIVITIES} from '../src/contract';

for (const asset of ['gourd-motion-prototype.riv','gourd-surface-prototype.riv','gourd-solid-prototype.riv']) {
test(asset+' motion prototype: listening scale, blink, back-face, interrupted state changes',async({page})=>{
  test.setTimeout(50_000);
  await page.goto('/?gallery=all');
  await page.getByLabel('Avatar showcase').selectOption(asset);
  await page.getByRole('button',{name:'Load character'}).click();
  await expect(page.locator('#result')).toContainText('Activity contract detected');
  await expect(page.locator('#filename')).toHaveText(asset);
  await page.locator('canvas').evaluate(c=>{c.style.width='192px';c.style.height='192px';});
  const stats=await page.evaluate(async({states})=>{
    const canvas=document.querySelector('canvas')!;
    const ctx=canvas.getContext('2d')!;
    const capture=()=>{
      const {width:w,height:h}=canvas; const d=ctx.getImageData(0,0,w,h).data;
      let minX=w,maxX=0,minY=h,maxY=0,count=0,holes=0;
      for(let y=0;y<h;y++){
        let left=w,right=-1;
        for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]!>200){left=Math.min(left,x);right=Math.max(right,x);count++;}
        if(right>=0){minX=Math.min(left,minX);maxX=Math.max(right,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY);}
        for(let x=left+2;x<right-1;x++)if(d[(y*w+x)*4+3]!<50)holes++;
      }
      return {width:maxX-minX,height:maxY-minY,count,holes};
    };
    const set=(s:string)=>(document.querySelector('[data-activity="'+s+'"]') as HTMLButtonElement).click();
    async function collect(ms:number){const end=performance.now()+ms, out=[];while(performance.now()<end){await new Promise(requestAnimationFrame);out.push(capture());}return out;}
    await new Promise(r=>setTimeout(r,220));
    const idle=await collect(3000);
    set('listening'); const listening=await collect(4100);
    set('working');const working=await collect(7100);
    const interrupted=[];
    for(const from of states)for(const to of states)if(from!==to){
      set(from); await new Promise(r=>setTimeout(r,30)); interrupted.push(capture());
      set(to); await new Promise(r=>setTimeout(r,30)); interrupted.push(capture());
    }
    set('listening'); await new Promise(r=>setTimeout(r,300));
    return {idleWidth:Math.max(...idle.map(x=>x.width)),idleEyeMin:Math.min(...idle.map(x=>x.holes)),idleEyeMax:Math.max(...idle.map(x=>x.holes)),listeningWidth:Math.max(...listening.map(x=>x.width)),backEyeMin:Math.min(...working.map(x=>x.holes)),frontEyeMax:Math.max(...working.map(x=>x.holes)),minBody:Math.min(...interrupted.map(x=>x.count)),settled:capture(),status:document.querySelector('#status')?.textContent};
  },{states:[...ACTIVITIES]});
  console.log(stats);
  expect(stats.idleEyeMin).toBeLessThan(stats.idleEyeMax*.4);
  expect(stats.listeningWidth).toBeGreaterThan(stats.idleWidth*1.04);
  expect(stats.backEyeMin).toBeLessThan(stats.frontEyeMax*.08);
  expect(stats.minBody).toBeGreaterThan(2000);
  expect(stats.status).toBe('Listening');
  expect(stats.settled.holes).toBeGreaterThan(100);
});

}
