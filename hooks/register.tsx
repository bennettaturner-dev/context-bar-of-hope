import { atom, read, update } from 'claude-code'
import type { ElementTable, EngineInterface, Register } from 'claude-code'

const percentAtom = atom({ plugin: 'context-bar', key: 'percent' } as const, null)
const busyAtom = atom({ plugin: 'context-bar', key: 'isBusy' } as const, false)
const warnedAtom = atom({ plugin: 'context-bar', key: 'hasWarned' } as const, false)

const CROWDED = 70
const FULL = 85

// Claude's palette: terracotta normally, amber when crowded, red when full.
const CLAUDE_ORANGE = '#D97757'
const AMBER = '#E0A23B'
const RED = '#D4574E'

const TRACK_W = 140
const TRACK_H = 10

const HANDOFF_ASK = `I'm about to start a brand-new chat and continue this work there. Write the handoff note that will be the new chat's first message. Include:
- the goal and what we're working on
- the project folder / key files involved (absolute paths)
- what is done so far and decisions made
- what is in progress or broken right now
- the immediate next steps
Be concise but complete enough that a fresh assistant can pick up with no other context. Output only the note, no preamble.`

// Where a project keeps its own handoff file, checked in this order.
const HANDOFF_PATHS = ['HANDOFF.md', 'handoff.md', 'docs/HANDOFF.md', 'docs/handoff.md']

const updateAsk = (path: string, current: string) => `I'm about to start a brand-new chat and continue this work there. This project keeps a handoff file at ${path}. Here is its current content:

<current-handoff>
${current}
</current-handoff>

Rewrite this file so it is up to date with everything in this chat. Keep its existing structure, headings and any still-true information; update what changed (done so far, decisions, what is in progress or broken, next steps) and drop what is no longer true. A fresh assistant must be able to pick up from it alone. Output only the full new file content, no preamble and no code fence.`

async function findHandoff($: EngineInterface): Promise<{ path: string; text: string } | null> {
  const root = await $.session.root()
  for (const rel of HANDOFF_PATHS) {
    const path = `${root}/${rel}`
    const st = await $.fs.stat(path).catch(() => undefined)
    if (st?.kind === 'file') return { path, text: await $.fs.read(path) }
  }
  return null
}

async function refresh($: EngineInterface) {
  const { context } = await $.session.usage()
  const pct = context.percent ?? null
  await update($, percentAtom, () => pct)
  if (pct !== null && pct >= FULL && !(await read($, warnedAtom))) {
    await update($, warnedAtom, () => true)
    $.ui.toast(`Context is ${pct}% full. Consider starting a new chat.`)
  }
}

async function newChat($: EngineInterface) {
  if (await read($, busyAtom)) return
  await update($, busyAtom, () => true)
  try {
    const file = await findHandoff($)
    const reply = await $.model.fork({
      prompt: file ? updateAsk(file.path, file.text) : HANDOFF_ASK,
      effort: 'low',
    })
    if (!reply.isAnswered) {
      $.ui.toast(`Couldn't write the handoff (${reply.reason}).`)
      return
    }
    const handoff = reply.text.trim().replace(/^```(?:markdown|md)?\n([\s\S]*)\n```$/, '$1')
    if (file) await $.fs.write(file.path, `${handoff}\n`)
    await $.command.run({ command: 'clear' })
    await update($, percentAtom, () => null)
    await update($, warnedAtom, () => false)
    const intro = file
      ? `Continuing from a previous chat that got too long. I updated the project's handoff file (${file.path}); here it is:`
      : 'Continuing from a previous chat that got too long. Handoff note:'
    await $.prompt.submit({
      text: `${intro}\n\n${handoff}\n\nRead this, briefly confirm where things stand, and ask me what to do next.`,
    })
  } catch (err) {
    $.ui.toast(`New chat failed: ${String(err)}`)
  } finally {
    await update($, busyAtom, () => false)
  }
}

const PANE = 'context-bar'

async function openPaneForEditor($: EngineInterface) {
  const surfaces = await $.session.surfaces()
  if (!surfaces.includes('vscode')) return
  await $.ui.open({ id: PANE, title: 'Context', rows: 2 }).catch(() => undefined)
}

function fillColor(pct: number) {
  return pct >= FULL ? RED : pct >= CROWDED ? AMBER : CLAUDE_ORANGE
}

// A rounded pill: grey track, rounded fill that never shrinks below a dot.
function pillSvg(pct: number | null) {
  const r = TRACK_H / 2
  const p = Math.max(0, Math.min(100, pct ?? 0))
  const w = p === 0 ? 0 : Math.max(TRACK_H, Math.round((TRACK_W * p) / 100))
  const fill =
    w === 0 ? '' : `<rect x="0" y="0" width="${w}" height="${TRACK_H}" rx="${r}" fill="${fillColor(p)}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TRACK_W}" height="${TRACK_H}" viewBox="0 0 ${TRACK_W} ${TRACK_H}"><rect x="0" y="0" width="${TRACK_W}" height="${TRACK_H}" rx="${r}" fill="#8A8A8A" fill-opacity="0.22"/>${fill}</svg>`
}

async function drawBar($: EngineInterface, els: ElementTable) {
  const pct = await read($, percentAtom)
  const isBusy = await read($, busyAtom)
  const { Box, Text, Button } = els

  const shown = pct ?? 0
  const figure = pct === null ? 'new' : `${shown}%`
  const figureColor = pct !== null && shown >= CROWDED ? fillColor(shown) : undefined
  const hint = shown >= FULL ? 'start fresh soon' : shown >= CROWDED ? 'getting crowded' : null

  const button = (
    <Button
      key="new-chat"
      variant="secondary"
      dimColor={!isBusy && shown < CROWDED}
      label={isBusy ? 'Writing handoff…' : 'New chat from here'}
      onPress={() => newChat($)}
    />
  )

  // Graphical surfaces: a real rounded pill.
  if ('Svg' in els) {
    const { Svg } = els
    return (
      <Box
        key="context-bar"
        flexDirection="row"
        alignItems="center"
        gap="sm"
        paddingX="md"
        paddingY="xs"
      >
        <Text size="footnote" dimColor>Context</Text>
        <Svg
          source={pillSvg(pct)}
          alt={pct === null ? 'Context: new chat' : `Context ${shown}% used`}
          width={TRACK_W}
          height={TRACK_H}
        />
        <Text size="footnote" tabular weight="medium" color={figureColor} dimColor={figureColor === undefined}>
          {figure}
        </Text>
        {hint ? <Text size="footnote" color={figureColor}>· {hint}</Text> : null}
        <Box flexGrow={1} />
        {button}
      </Box>
    )
  }

  // Terminal: a thin line bar drawn with box-drawing glyphs.
  const cells = 20
  const filled = Math.round((cells * Math.max(0, Math.min(100, shown))) / 100)
  return (
    <Box flexDirection="row" alignItems="center" gap={1}>
      <Text dimColor>Context</Text>
      <Text>
        <Text color={fillColor(shown)}>{'━'.repeat(filled)}</Text>
        <Text color="subtle">{'━'.repeat(cells - filled)}</Text>
      </Text>
      <Text color={figureColor} dimColor={figureColor === undefined}>{figure}</Text>
      {hint ? <Text color={figureColor}>· {hint}</Text> : null}
      {button}
    </Box>
  )
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await refresh($)
    await openPaneForEditor($)
    return r
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) await refresh($)
    return r
  })

  // VS Code and Cursor don't draw the band above the prompt, so there the
  // bar lives in a small pane instead.
  on('session.attach', { surface: 'vscode' }, async ($, e, next) => {
    const r = await next(e)
    await openPaneForEditor($)
    return r
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    return drawBar($, $.ui.resolve(e))
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => drawBar($, $.ui.resolve(e)))
}
