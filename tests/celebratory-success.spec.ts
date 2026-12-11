import {expect,test} from '@playwright/test';
import {readFileSync} from 'node:fs';
const entries: {id:string;inspect:string;runtime:string}[]=JSON.parse(readFileSync('public/solid/index.json','utf8'));
test('all 33 success states visibly celebrate without clipping or blanking',async({page})=>{
 test.setTimeout(240_000);
 await page.goto('/?gallery=all');
 await page.locator('canvas').evaluate(c=>{c.style.width='192px';c.style.height='192px';});
 const failed:string[]=[];
 for(const entry of entries){
  await page.getByLabel('Avatar showcase').selectOption(entry.inspect);
  await page.getByRole('button',{name:'Load lean runtime'}).click();
  await expect(page.locator('#filename')).toHaveText(entry.id+'.riv');
  await expect(page.locator('#result')).toContainText('Activity contract detected');
  await page.locator('[data-activity="success"]').click();
  const metrics=await page.locator('canvas').evaluate(async(c:HTMLCanvasElement)=>{
   const ctx=c.getContext('2d')!,ys:number[]=[],areas:number[]=[];
   const end=performance.now()+3100;let clip=0,blank=0;
   while(performance.now()<end){
    await new Promise(requestAnimationFrame);
    const w=c.width,h=c.height,data=ctx.getImageData(0,0,w,h).data;
    let n=0,ySum=0;
    for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=3)if(data[(y*w+x)*4+3]!>180){
     n++;ySum+=y;if(x===0||y===0||x>=w-3||y>=h-3)clip++;
    }
    if(n<100){blank++;continue;}
    ys.push(ySum/n*192/h);areas.push(n);
   }
   return {rangeY:Math.max(...ys)-Math.min(...ys),areaRatio:Math.max(...areas)/Math.min(...areas),clip,blank,frames:ys.length};
  });
  console.log(entry.id,JSON.stringify(metrics));
  if(metrics.blank||metrics.clip||metrics.rangeY<3||metrics.areaRatio<1.05||metrics.frames<30)failed.push(entry.id+': '+JSON.stringify(metrics));
 }
 expect(entries).toHaveLength(33);expect(failed).toEqual([]);
});
