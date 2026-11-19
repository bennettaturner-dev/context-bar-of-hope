declare module 'claude-code' {
  interface PluginState {
    'context-bar': { percent: number | null; isBusy: boolean; hasWarned: boolean }
  }
}
export type ContextBar = true
