import {expect,test} from '@playwright/test';
test('whole-body rig changes silhouette and keeps eye cuts attached',async({page})=>{
  test.setTimeout(45_000);
  await page.goto('/?gallery=all');
  await page.getByLabel('Avatar showcase').selectOption('gourd-solid-prototype.riv');
  await page.getByRole('button',{name:'Load character'}).click();
  await expect(page.locator('#result')).toContainText('Activity contract detected');
  await page.locator('canvas').evaluate(c=>{c.style.width='192px';c.style.height='192px';});
  const capture=()=>page.locator('canvas').evaluate(async(c:HTMLCanvasElement)=>{
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    const w=c.width,h=c.height,d=c.getContext('2d')!.getImageData(0,0,w,h).data;
    const mask=Uint8Array.from({length:w*h},(_,i)=>d[i*4+3]!>128?1:0);
    let minX=w,maxX=0,minY=h,maxY=0,count=0;
    for(let i=0;i<mask.length;i++)if(mask[i]){count++;const x=i%w,y=Math.floor(i/w);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
    let largest=0,parts=0;
    for(let i=0;i<mask.length;i++)if(mask[i]){
      const stack=[i];mask[i]=0;let size=0;
      while(stack.length){const p=stack.pop()!;size++;const x=p%w;const ns=[x>0?p-1:-1,x<w-1?p+1:-1,p-w,p+w];for(const n of ns)if(n>=0&&n<mask.length&&mask[n]){mask[n]=0;stack.push(n);}}
      if(size>2)parts++;largest=Math.max(largest,size);
    }
    return {width:maxX-minX,height:maxY-minY,count,largest,parts};
  });
  await page.locator('#yaw').fill('0'); const front=await capture();
  await page.locator('#yaw').fill('90'); const side=await capture();
  expect(side.width).toBeLessThan(front.width*.85);
  await page.locator('#yaw').fill('0');await page.locator('#pitch').fill('65');
  const up=await capture();expect(up.height).toBeLessThan(front.height*.95);
  for(const pitch of [-75,-45,0,45,75]){
    await page.locator('#pitch').fill(String(pitch));
    for(const yaw of [-180,-60,0,60,180]){
      await page.locator('#yaw').fill(String(yaw));
      const pose=await capture();
      expect(pose.largest/pose.count,`yaw ${yaw}, pitch ${pitch}`).toBeGreaterThan(.999);
      expect(pose.parts).toBe(1);
    }
  }
  await page.getByRole('button',{name:'Reset view'}).click();
  const reset=await capture();expect(reset.width).toBe(front.width);
});
