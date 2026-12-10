import {expect,test} from '@playwright/test';

for(const asset of ['gourd-motion-prototype.riv','gourd-surface-prototype.riv']){
test(asset+' drag and sliders orbit real authored eye poses, wheel zooms, activity resumes',async({page})=>{
  await page.goto('/');
  await page.getByLabel('OpenRive character gallery').selectOption(asset);
  await page.getByRole('button',{name:'Load character'}).click();
  await expect(page.locator('#result')).toContainText('Activity contract detected');
  const canvas=page.locator('canvas'), wrap=page.locator('.canvas-wrap');
  const eyes=()=>canvas.evaluate((c:HTMLCanvasElement)=>{
    const d=c.getContext('2d')!.getImageData(0,0,c.width,c.height).data;
    let count=0,xsum=0,ysum=0;
    for(let y=Math.floor(c.height*.3);y<c.height*.82;y++){
      let left=c.width,right=0;
      for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]!>200){left=Math.min(left,x);right=Math.max(right,x);}
      for(let x=left+2;x<right-2;x++)if(d[(y*c.width+x)*4+3]!<50){count++;xsum+=x;ysum+=y;}
    }
    return {count,x:count?xsum/count:0,y:count?ysum/count:0};
  });
  await page.locator('#yaw').fill('0');
  await expect.poll(async()=>(await eyes()).count).toBeGreaterThan(100);
  const front=await eyes();
  const bounds=(await wrap.boundingBox())!;
  await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await page.mouse.down();await page.mouse.move(bounds.x+bounds.width/2+100,bounds.y+bounds.height/2-35,{steps:8});await page.mouse.up();
  await expect(page.locator('#yaw-value')).toHaveText('60°');
  await expect.poll(async()=>(await eyes()).x).toBeGreaterThan(front.x+30);
  await page.locator('#yaw').fill('175');
  await expect.poll(async()=>(await eyes()).count).toBeLessThan(front.count*.03);
  await page.getByRole('button',{name:'Reset view'}).click();
  await expect.poll(async()=>(await eyes()).count).toBeGreaterThan(front.count*.8);
  await page.locator('#pitch').fill('45');
  await expect.poll(async()=>(await eyes()).y).toBeLessThan(front.y-25);
  await wrap.hover();await page.mouse.wheel(0,-120);
  await expect(page.locator('#zoom-value')).not.toHaveText('100%');
  expect((await canvas.boundingBox())!.width).toBeGreaterThan(bounds.width*1.15);
  await page.getByRole('button',{name:'Reset view'}).click();
  await expect(page.locator('#zoom-value')).toHaveText('100%');
  await page.locator('[data-activity=working]').click();
  await expect(page.getByRole('button',{name:'Resume animation'})).toBeHidden();
  await expect.poll(async()=>(await eyes()).count,{timeout:8000}).toBeLessThan(front.count*.05);
  // The standard assets have zoom but are never assumed to support orbit.
  await page.getByLabel('OpenRive character gallery').selectOption('gourds/gourd-bot.riv');
  await page.getByRole('button',{name:'Load character'}).click();
  await expect(page.locator('#filename')).toHaveText('gourd-bot.riv');
  await expect(page.locator('#orbit-controls')).toBeHidden();
  await expect(page.locator('#zoom')).toBeVisible();
});

test(asset+' steep pitch never produces stray opaque pixels outside the body',async({page})=>{
  await page.goto('/');
  await page.getByLabel('OpenRive character gallery').selectOption(asset);
  await page.getByRole('button',{name:'Load character'}).click();
  await expect(page.locator('#result')).toContainText('Activity contract detected');
  const canvas=page.locator('canvas');
  await canvas.evaluate(c=>{c.style.width='192px';c.style.height='192px';});
  const frame=()=>canvas.evaluate(async(c:HTMLCanvasElement)=>{
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    const {width,height}=c, pixels=c.getContext('2d')!.getImageData(0,0,width,height).data;
    return Array.from({length:width*height},(_,i)=>pixels[i*4+3]!);
  });
  await page.locator('#yaw').fill('175');
  const body=await frame();
  for(const y of ['-75','-45','0','45','60','75']){
    await page.locator('#pitch').fill(y);
    for(const x of ['0','30','60','90','-30','-60','-90']){
      await page.locator('#yaw').fill(x);
      const a=await frame();
      const stray=a.filter((p,i)=>p>220&&body[i]!<20).length;
      expect(stray,`yaw ${x}, pitch ${y}`).toBeLessThan(3);
    }
  }
});

}
