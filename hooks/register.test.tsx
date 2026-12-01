import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'context-bar-of-hope',
  component: 'Pane',
  requestId: 'context-bar-of-hope',
  props: {
    title: 'Context Bar of Hope',
    isFocused: false,
    bodyColumns: 60,
    placement: 'inline',
    scroll: { offset: 0, bodyRows: 2 },
    view: {},
  },
} as const

test('an editor attaching opens the pane, which shows the bar and button', async ($, on) => {
  const opened: string[] = []
  on('session.usage', () => (({ value: { context: { window: 200000, percent: 42 } } }) as never))
  on('session.surfaces', () => ({ value: ['vscode'] }))
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  expect(opened).toContain('context-bar-of-hope')

  for (const surface of ['vscode', 'desktop', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /42%/ })).toBeDefined()
    expect(await ui.find({ type: 'Button' })).toBeDefined()
    await ui.unmount()
  }
})

test('no editor attached: no pane opens', async ($, on) => {
  const opened: string[] = []
  on('session.usage', () => (({ value: { context: { window: 200000, percent: 10 } } }) as never))
  on('session.surfaces', () => ({ value: ['terminal'] }))
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(opened).toEqual([])
})
