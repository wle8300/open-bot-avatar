import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ACTIVITIES } from '../src/contract';
const gallery: {id:string;name:string;color:string;file:string}[] = JSON.parse(readFileSync('public/gourds/index.json','utf8'));

test('OpenRive robot visibly changes pose; first enum value is reachable', async ({page}) => {
  await page.goto('/?gallery=all');
  await page.getByLabel('Avatar showcase').selectOption('openrive-robot.riv');
  await page.getByRole('button',{name:'Load character'}).click();
  await expect(page.locator('#filename')).toHaveText('openrive-robot.riv');
  const eyes = () => page.locator('canvas').evaluate((c:HTMLCanvasElement) => {
    const d=c.getContext('2d')!.getImageData(0,0,c.width,c.height).data;
    let count=0;
    for(let i=0;i<d.length;i+=4)if(d[i+3]!>200&&d[i]!>240&&d[i+1]!>240&&d[i+2]!>220)count++;
    return count;
  });
  await expect.poll(eyes).toBeGreaterThan(500);
  const idle=await eyes();
  await page.locator('[data-activity=inactive]').click();
  await expect.poll(eyes,{timeout:2000}).toBeLessThan(idle*.45);
  await page.locator('[data-activity=listening]').click();
  await expect.poll(eyes,{timeout:2000}).toBeGreaterThan(idle*.8);
});

test('all 33 Gourd silhouettes load and survive every ordered rapid transition', async ({page}) => {
  test.setTimeout(420_000);
  await page.goto('/?gallery=all');
  const failures:string[]=[];
  // Stress at a realistic 192-pixel avatar size, keeping the Mac responsive.
  await page.locator('canvas').evaluate(c=>{c.style.width='192px';c.style.height='192px';});
  for(const entry of gallery){
    await page.getByLabel('Avatar showcase').selectOption(entry.file);
    await page.getByRole('button',{name:'Load character'}).click();
    await expect(page.locator('#filename')).toHaveText(entry.id+'.riv');
    await expect(page.locator('#result')).toContainText('Activity contract detected');
    const observations=await page.evaluate(async({states})=>{
      const c=document.querySelector('canvas')!;
      const ctx=c.getContext('2d')!;
      const sequence=states.flatMap(from=>states.filter(to=>to!==from).flatMap(to=>[from,to]));
      const capture=()=>{
        const d=ctx.getImageData(0,0,c.width,c.height).data;
        let count=0,x=0,y=0;
        // Sparse sample of opaque artwork, not CSS background pixels.
        for(let py=0;py<c.height;py+=4)for(let px=0;px<c.width;px+=4){
          if(d[(py*c.width+px)*4+3]!>180){count++;x+=px;y+=py;}
        }
        return {count,x:count?x/count:0,y:count?y/count:0};
      };
      let min=Infinity,maxStep=0,prev:{count:number;x:number;y:number}|undefined;
      // Allow the first authored frame to render.
      await new Promise(r=>setTimeout(r,90));
      let index=0,begin=performance.now(),next=begin,frames=0;
      while(index<sequence.length||performance.now()<next+240){
        await new Promise(requestAnimationFrame);
        const now=performance.now();
        if(index<sequence.length&&now>=next){
          (document.querySelector('[data-activity="'+sequence[index++]+'"]') as HTMLButtonElement).click();
          // Send each event at approximately 30 ms, even under low frame rate,
          // rather than skipping state assignments to catch up.
          next=now+30;
        }
        const f=capture();frames++;min=Math.min(min,f.count);
        if(prev&&f.count&&prev.count)maxStep=Math.max(maxStep,Math.hypot(f.x-prev.x,f.y-prev.y));
        prev=f;
      }
      return {frames,min,maxStep,final:document.querySelector('#status')?.textContent};
    },{states:[...ACTIVITIES]});
    if(observations.min<100||observations.maxStep>12||observations.frames<144)failures.push(entry.id+': '+JSON.stringify(observations));
    console.log(entry.id,JSON.stringify(observations));
  }
  expect(gallery).toHaveLength(33);
  expect(failures).toEqual([]);
});

test('Gourd optional accent updates actual pixels without changing avatar', async ({page}) => {
  await page.goto('/?gallery=all');
  await page.getByLabel('Avatar showcase').selectOption('gourds/gourd-bot.riv');
  await page.getByRole('button',{name:'Load character'}).click();
  await expect(page.locator('#filename')).toHaveText('gourd-bot.riv');
  const input=page.getByLabel('Avatar accent color (optional)');
  await expect(input).toBeEnabled();
  await input.fill('#287bc1');
  await expect.poll(()=>page.locator('canvas').evaluate((c:HTMLCanvasElement)=>{
    const d=c.getContext('2d')!.getImageData(0,0,c.width,c.height).data;
    let count=0;
    for(let i=0;i<d.length;i+=4)if(d[i+3]!>200&&d[i]!<60&&d[i+1]!>100&&d[i+2]!>170)count++;
    return count;
  })).toBeGreaterThan(1000);
  await expect(page.locator('#filename')).toHaveText('gourd-bot.riv');
});

test('idle artwork empirically matches canonical SVG-derived silhouette and cutout eyes', async ({page}) => {
  test.setTimeout(120_000);
  const geometry: {id:string;body:{closed:boolean;verts:{x:number;y:number;inRotation:number;inDistance:number;outRotation:number;outDistance:number}[]}[];eyes:{x:number;y:number;w:number;h:number}[]}[] = JSON.parse(readFileSync('reference/openrive/gourd-geometry.json','utf8'));
  await page.goto('/?gallery=all');
  const failures:string[]=[];
  let worst=1;
  for(const g of geometry){
    await page.getByLabel('Avatar showcase').selectOption('gourds/'+g.id+'.riv');
    await page.getByRole('button',{name:'Load character'}).click();
    await expect(page.locator('#filename')).toHaveText(g.id+'.riv');
    await page.waitForTimeout(80);
    const evidence=await page.evaluate(({body,eyes})=>{
      const actual=document.querySelector('canvas')!;
      const ac=actual.getContext('2d')!;
      const expected=document.createElement('canvas');expected.width=actual.width;expected.height=actual.height;
      const ec=expected.getContext('2d')!;ec.translate(actual.width/2,actual.height/2);ec.scale(actual.width/512,actual.height/512);
      ec.beginPath();
      for(const contour of body){
        const v=contour.verts;
        if(!v.length)continue;
        ec.moveTo(v[0]!.x,v[0]!.y);
        for(let i=0;i<v.length;i++){
          const a=v[i]!,b=v[(i+1)%v.length]!;
          if(!contour.closed && i===v.length-1)break;
          ec.bezierCurveTo(a.x+Math.cos(a.outRotation)*a.outDistance,a.y+Math.sin(a.outRotation)*a.outDistance,b.x+Math.cos(b.inRotation)*b.inDistance,b.y+Math.sin(b.inRotation)*b.inDistance,b.x,b.y);
        }
        if(contour.closed)ec.closePath();
      }
      for(const e of eyes){ec.moveTo(e.x+e.w/2,e.y);ec.ellipse(e.x,e.y,e.w/2,e.h/2,0,0,2*Math.PI);}
      ec.fill('evenodd');
      const a=ac.getImageData(0,0,actual.width,actual.height).data;
      const b=ec.getImageData(0,0,expected.width,expected.height).data;
      let union=0,intersection=0;
      for(let i=3;i<a.length;i+=4){const x=a[i]!>150,y=b[i]!>150;if(x||y)union++;if(x&&y)intersection++;}
      const holes=eyes.every(e=>{
        const x=Math.round((e.x+256)*actual.width/512),y=Math.round((e.y+256)*actual.height/512);
        return a[(y*actual.width+x)*4+3]!<40;
      });
      return {iou:intersection/Math.max(union,1),holes};
    },g);
    worst=Math.min(worst,evidence.iou);
    if(evidence.iou<.9||!evidence.holes)failures.push(g.id+': '+JSON.stringify(evidence));
  }
  console.log('worst idle mask IoU',worst);
  expect(failures).toEqual([]);
});
