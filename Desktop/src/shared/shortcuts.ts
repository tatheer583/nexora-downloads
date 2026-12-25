export interface KeyboardShortcutSpec {
  keys: string;
  label: string;
  scope: 'global' | 'chat';
}

export const DESKTOP_SHORTCUTS: readonly KeyboardShortcutSpec[] = Object.freeze([
  { keys: 'Alt + ←', label: 'Navigate Back', scope: 'global' },
  { keys: 'Alt + →', label: 'Navigate Forward', scope: 'global' },
  { keys: 'Ctrl + K', label: 'Focus Chat Composer', scope: 'chat' },
  { keys: 'Ctrl + 1..6', label: 'Switch Primary Workspace Views', scope: 'global' },
  { keys: 'Enter', label: 'Send Chat Message', scope: 'chat' },
  { keys: 'Shift + Enter', label: 'Insert New Line in Chat', scope: 'chat' },
  { keys: 'Escape', label: 'Clear Draft Composer Input', scope: 'chat' },
]);
