declare module 'claude-code' {
  interface PluginState {
    'context-bar-of-hope': { percent: number | null; isBusy: boolean; hasWarned: boolean }
  }
}
export type ContextBar = true
