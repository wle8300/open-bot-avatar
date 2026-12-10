import { describe, expect, it } from 'vitest';
import { ACTIVITIES, MAX_BYTES, validateEnum, validateFile } from '../src/contract';
describe('avatar contract', () => {
  it('accepts a correctly sized .riv', () => expect(() => validateFile('avatar.RIV', 1024)).not.toThrow());
  it('rejects other file types, empty and oversized assets', () => {
    expect(() => validateFile('avatar.gif', 100)).toThrow('.riv');
    expect(() => validateFile('avatar.riv', 0)).toThrow('5 MB');
    expect(() => validateFile('avatar.riv', MAX_BYTES + 1)).toThrow('5 MB');
  });
  it('requires every state and default idle', () => {
    expect(() => validateEnum([...ACTIVITIES], 'idle')).not.toThrow();
    expect(() => validateEnum(ACTIVITIES.filter(s => s !== 'working'), 'idle')).toThrow('working');
    expect(() => validateEnum([...ACTIVITIES], 'thinking')).toThrow('idle');
  });
});
