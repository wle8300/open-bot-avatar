import { expect, test } from '@playwright/test';
import {readFileSync} from 'node:fs';
test('reference GLB loads and latest state wins under interruptions', async({page})=>{await page.goto('/glb.html');await page.getByRole('button',{name:'Load reference'}).click();await expect(page.getByRole('status')).toContainText('GLB loaded');await page.getByRole('button',{name:'Rapid switching'}).click();await page.waitForTimeout(500);await page.getByRole('button',{name:'Stop',exact:true}).click();await page.getByRole('button',{name:'Thinking',exact:true}).click();await expect(page.locator('#weights')).toHaveText('{"thinking":1}');await expect(page.locator('#glb-stage canvas')).toBeVisible();});

test('compile a local rig, exercise conformance, export and revalidate the authored package',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/glb.html');
 await page.locator('#model').setInputFiles('public/glb/avatar.glb');
 await page.locator('#choreography').setInputFiles('reference/choreography/cube.json');
 await page.getByRole('button',{name:'Compile local rig + choreography'}).click();
 await expect(page.getByRole('status')).toContainText('Choreography compiled');
 await page.getByRole('button',{name:'Run deterministic conformance'}).click();
 await expect(page.locator('#conformance-result')).toContainText('"passed": true');
 await expect(page.locator('#conformance-result')).toContainText('"orderedTransitions": 216');
 const downloads:import('@playwright/test').Download[]=[];page.on('download',d=>downloads.push(d));
 await page.getByRole('button',{name:'Export compiled GLB + manifest'}).click();
 await expect.poll(()=>downloads.map(d=>d.suggestedFilename()).sort()).toEqual(['avatar.glb','manifest.json']);
 const glb=downloads.find(d=>d.suggestedFilename()==='avatar.glb')!,manifest=downloads.find(d=>d.suggestedFilename()==='manifest.json')!;
 await page.locator('#model').setInputFiles({name:'avatar.glb',mimeType:'model/gltf-binary',buffer:readFileSync((await glb.path())!)});
 await page.locator('#manifest').setInputFiles({name:'manifest.json',mimeType:'application/json',buffer:readFileSync((await manifest.path())!)});
 await page.getByRole('button',{name:'Load local avatar'}).click();
 await expect(page.getByRole('status')).toContainText('GLB loaded');
 expect(errors).toEqual([]);
});
