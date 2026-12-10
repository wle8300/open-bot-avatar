export const ACTIVITIES = ['inactive', 'idle', 'listening', 'thinking', 'working', 'awaitingApproval', 'responding', 'success', 'error'] as const;
export type Activity = typeof ACTIVITIES[number];
export const LABELS: Record<Activity, string> = {
  inactive: 'Inactive', idle: 'Idle', listening: 'Listening', thinking: 'Thinking', working: 'Working',
  awaitingApproval: 'Awaiting approval', responding: 'Responding', success: 'Success', error: 'Error',
};
export const MAX_BYTES = 5 * 1024 * 1024;
export function validateFile(name: string, size: number) {
  if (!name.toLowerCase().endsWith('.riv')) throw Error('Choose a .riv file.');
  if (size < 4 || size > MAX_BYTES) throw Error('File must be between 4 bytes and 5 MB.');
}
export function validateEnum(values: string[], initial: string) {
  const missing = ACTIVITIES.filter(v => !values.includes(v));
  if (missing.length) throw Error('Activity enum is missing: ' + missing.join(', '));
  if (initial !== 'idle') throw Error('Default activity must be idle.');
}
