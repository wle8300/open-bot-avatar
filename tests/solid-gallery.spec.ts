import {expect,test} from '@playwright/test';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {ACTIVITIES} from '../src/contract';

type Entry={id:string;name:string;color:string;runtime:string;inspect:string;runtimeBytes:number;inspectBytes:number};
const entries:Entry[]=JSON.parse(readFileSync('public/solid/index.json','utf8'));
type Geometry={id:string;body:{closed:boolean;verts:{x:number;y:number;inRotation:number;inDistance:number;outRotation:number;outDistance:number}[]}[];eyes:{x:number;y:number;w:number;h:number}[]};
const geometry:Geometry[]=JSON.parse(readFileSync('reference/openrive/gourd-geometry.json','utf8'));

test('all 33 whole-body inspectors preserve face identity and connected orbit silhouettes',async({page})=>{
  test.setTimeout(480_000);
  await page.goto('/?gallery=all');
  const canvas=page.locator('canvas');await canvas.evaluate(c=>{c.style.width='192px';c.style.height='192px';});
  const failures:string[]=[];let worst=1;
  for(const item of entries){
    const g=geometry.find(g=>g.id===item.id)!;
    await page.getByLabel('Avatar showcase').selectOption(item.inspect);
    await page.getByRole('button',{name:'Load character'}).click();
    await expect(page.locator('#filename')).toHaveText(item.id+'.riv');
    await expect(page.locator('#yaw')).toBeVisible();
    const evidence=await page.evaluate(async({g})=>{
      const c=document.querySelector('canvas')!,ctx=c.getContext('2d')!,w=c.width,h=c.height;
      const set=(id:string,v:number)=>{const el=document.querySelector<HTMLInputElement>('#'+id)!;el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));};
      async function capture(){await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);return ctx.getImageData(0,0,w,h).data;}
      const expected=document.createElement('canvas');expected.width=w;expected.height=h;
      const ec=expected.getContext('2d')!;ec.translate(w/2,h/2);ec.scale(w/512,h/512);ec.beginPath();
      for(const contour of g.body){
        const v=contour.verts;ec.moveTo(v[0]!.x,v[0]!.y);
        for(let i=0;i<v.length;i++){
          const a=v[i]!,b=v[(i+1)%v.length]!;
          ec.bezierCurveTo(a.x+Math.cos(a.outRotation)*a.outDistance,a.y+Math.sin(a.outRotation)*a.outDistance,b.x+Math.cos(b.inRotation)*b.inDistance,b.y+Math.sin(b.inRotation)*b.inDistance,b.x,b.y);
        }ec.closePath();
      }ec.fill('evenodd');
      set('yaw',0);set('pitch',0);const front=await capture(),base=ec.getImageData(0,0,w,h).data;
      let both=0,either=0;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        // Exclude the deliberate rounded-rectangle eye redesign from silhouette comparison.
        const px=x*512/w-256,py=y*512/h-256;
        if(g.eyes.some(e=>Math.abs(px-e.x)<e.w*.65&&Math.abs(py-e.y)<e.h*.7))continue;
        const a=front[(y*w+x)*4+3]!>150,b=base[(y*w+x)*4+3]!>150;
        if(a&&b)both++;if(a||b)either++;
      }
      const holes=g.eyes.every(e=>front[(Math.round((e.y+256)*h/512)*w+Math.round((e.x+256)*w/512))*4+3]!<40);
      const frontPng=c.toDataURL();let sidePng="";
      let stray=0,clip=0,min=Infinity;
      for(const p of [-75,-45,0,45,75])for(const y of [-180,-65,0,65,180]){
        set('pitch',p);set('yaw',y);const a=await capture();
        if(p===0&&y===65)sidePng=c.toDataURL();
        const mask=Uint8Array.from({length:w*h},(_,i)=>a[i*4+3]!>128?1:0);let count=0,largest=0,edge=0;
        for(let i=0;i<mask.length;i++)if(mask[i]){
          count++;const x=i%w,yy=Math.floor(i/w);if(x===0||x===w-1||yy===0||yy===h-1)edge++;
        }
        for(let i=0;i<mask.length;i++)if(mask[i]){
          const stack=[i];mask[i]=0;let size=0;
          while(stack.length){const q=stack.pop()!;size++;const x=q%w;for(const j of [x>0?q-1:-1,x<w-1?q+1:-1,q-w,q+w])if(j>=0&&j<mask.length&&mask[j]){mask[j]=0;stack.push(j);}}
          largest=Math.max(largest,size);
        }
        stray=Math.max(stray,count-largest);clip=Math.max(clip,edge);min=Math.min(min,count);
      }
      return {iou:both/Math.max(1,either),holes,stray,clip,min,frontPng,sidePng};
    },{g});
    const {frontPng,sidePng,...metrics}=evidence;
    // Artifacts of actual rendered surfaces for visual review.
    mkdirSync('test-results/solid-gallery',{recursive:true});
    for(const [name,png] of ([['front',frontPng],['side',sidePng]] as const))writeFileSync('test-results/solid-gallery/'+item.id+'-'+name+'.png',Buffer.from(png.split(',')[1]||'','base64'));
    worst=Math.min(worst,metrics.iou);
    console.log(item.id,JSON.stringify(metrics));
    if(metrics.iou<.9||!metrics.holes||metrics.stray>3||metrics.clip||metrics.min<1000)failures.push(item.id+': '+JSON.stringify(metrics));
  }
  console.log('worst silhouette IoU',worst);
  expect(entries).toHaveLength(33);expect(failures).toEqual([]);
});

test('all 33 lean runtime variants survive every ordered 30ms state interruption',async({page})=>{
  test.setTimeout(480_000);
  await page.goto('/?gallery=all');await page.locator('canvas').evaluate(c=>{c.style.width='192px';c.style.height='192px';});
  const failures:string[]=[];
  for(const item of entries){
    await page.getByLabel('Avatar showcase').selectOption(item.inspect);
    await page.getByRole('button',{name:'Load lean runtime'}).click();
    await expect(page.locator('#filename')).toHaveText(item.id+'.riv');
    await expect(page.locator('#orbit-controls')).toBeHidden();
    await expect(page.locator('#result')).toContainText('Activity contract detected');
    const observed=await page.evaluate(async({states})=>{
      const c=document.querySelector('canvas')!,ctx=c.getContext('2d')!;
      const sequence=states.flatMap(from=>states.filter(to=>to!==from).flatMap(to=>[from,to]));
      const capture=()=>{
        const {width:w,height:h}=c,a=ctx.getImageData(0,0,w,h).data;let n=0,x=0,y=0,edge=0;
        for(let py=0;py<h;py+=3)for(let px=0;px<w;px+=3)if(a[(py*w+px)*4+3]!>180){n++;x+=px;y+=py;if(px===0||py===0||px>=w-3||py>=h-3)edge++;}
        return {n,x:n?x/n:0,y:n?y/n:0,edge};
      };
      await new Promise(r=>setTimeout(r,100));
      let min=Infinity,maxStep=0,maxEdge=0,prev:ReturnType<typeof capture>|undefined,index=0,frames=0,next=performance.now();
      while(index<sequence.length||performance.now()<next+220){
        await new Promise(requestAnimationFrame);
        const now=performance.now();if(index<sequence.length&&now>=next){(document.querySelector('[data-activity="'+sequence[index++]+'"]') as HTMLButtonElement).click();next=now+30;}
        const a=capture();frames++;min=Math.min(min,a.n);maxEdge=Math.max(maxEdge,a.edge);
        if(prev&&prev.n&&a.n)maxStep=Math.max(maxStep,Math.hypot(a.x-prev.x,a.y-prev.y));prev=a;
      }
      return {min,maxStep,maxEdge,frames,final:document.querySelector('#status')?.textContent};
    },{states:[...ACTIVITIES]});
    console.log(item.id,JSON.stringify(observed));
    if(observed.min<100||observed.maxStep>12||observed.maxEdge>4||observed.frames<144||observed.final!=='Success')failures.push(item.id+': '+JSON.stringify(observed));
    expect(item.runtimeBytes).toBeLessThan(item.inspectBytes*.2);
  }
  expect(entries).toHaveLength(33);expect(failures).toEqual([]);
});
