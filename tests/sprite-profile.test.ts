import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {SpritePlayer, validateSpriteManifest,type SpriteManifest} from '../src/sprite-profile';
const fixture=JSON.parse(readFileSync('reference/sprite/manifest.json','utf8')) as SpriteManifest;
describe('sprite atlas profile',()=>{
 it('validates the independent fixture',()=>expect(validateSpriteManifest(fixture)).toBe(fixture));
 it('reverses mid-entry and honours latest request',()=>{const p=new SpritePlayer(fixture);p.setActivity('listening');expect(p.tick()).toBe(2);p.setActivity('thinking');expect(p.tick()).toBe(0);expect(p.tick()).toBe(4)});
 it('exits working immediately on an active bubble',()=>{const p=new SpritePlayer(fixture);p.setActivity('working');expect(p.frame).toBe(5);p.setActivity('success');expect(p.tick()).toBe(7);p.setActivity('error');expect(p.tick()).toBe(0);expect(p.tick()).toBe(11)});
 it('disallows out-of-grid frame indices',()=>{const m=structuredClone(fixture);m.states.idle.loop=[99];expect(()=>validateSpriteManifest(m)).toThrow()});
});
