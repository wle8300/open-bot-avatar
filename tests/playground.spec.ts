import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';

test('reject invalid files and keeps playback controls disabled', async ({ page }) => {
  const network: string[] = [];
  page.on('request', r => network.push(r.url()));
  await page.goto('/?gallery=all');
  await expect(page.getByRole('heading', { name: 'Bring your avatar to life.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Thinking', exact: true })).toBeDisabled();
  await page.locator('#file').setInputFiles({name:'bad.riv', mimeType:'application/octet-stream', buffer:Buffer.from('BAD!')});
  await expect(page.locator('#result')).toContainText('Not a valid Rive file header');
  await page.locator('#file').setInputFiles({name:'corrupt.riv', mimeType:'application/octet-stream', buffer:Buffer.from('RIVEinvalid')});
  await expect(page.locator('#result')).toContainText(/required BotAvatar|Missing BotAvatar/);
  await expect(page.getByRole('button', { name: 'Thinking', exact: true })).toBeDisabled();
  expect(network.every(u => u.startsWith('http://127.0.0.1:4176/'))).toBe(true);
});

test('reference avatar: real file, all states, stress and unload', async ({ page }) => {
  const reference = process.env.GOURD_TEST_RIVE_AVATAR || resolve('public/gourd-reference-avatar.riv');
  await page.goto('/?gallery=all');
  await page.locator('#file').setInputFiles(reference);
  await expect(page.locator('#result')).toContainText('Activity contract detected');
  if (!process.env.GOURD_TEST_RIVE_AVATAR) {
    await expect.poll(() => page.locator('canvas').evaluate((c: HTMLCanvasElement) => {
      const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let green = 0;
      for (let i=0; i<data.length; i+=4) if (data[i+3]! > 100 && data[i+1]! > data[i]! + 20 && data[i+1]! > data[i+2]! + 20) green++;
      return green;
    }), {timeout: 10000}).toBeGreaterThan(1000);
  }
  for (const name of ['Inactive','Idle','Listening','Thinking','Working','Awaiting approval','Responding','Success','Error']) {
    await page.getByRole('button', { name, exact:true }).click();
    await expect(page.locator('#status')).toHaveText(name);
  }
  await page.getByRole('button', { name:'Run stress test' }).click();
  await expect(page.locator('#log li').first()).toContainText(/Inactive|Idle|Thinking/);
  await page.getByRole('button', { name:'Stop', exact:true }).click();
  await page.getByLabel('Reduced motion').check();
  await expect(page.getByRole('button', { name:'Run stress test' })).toBeDisabled();
  await page.getByRole('button', { name:'Remove', exact:true }).click();
  await expect(page.getByRole('button', { name:'Thinking', exact:true })).toBeDisabled();
});

 test("included reference opens without a local file picker", async ({ page }) => {
  await page.goto("/?gallery=all");
  await page.getByRole("button", {name:"Try reference avatar"}).click();
  await expect(page.locator("#result")).toContainText("Activity contract detected");
  await expect(page.getByRole("link", {name:"Download .riv"})).toHaveAttribute("download", "");
});
