/* global CBOH_SITES, cbohSiteFor, chrome */
// Context Bar of Hope for web chats.
//
// These sites don't say how full a chat is, so the bar estimates it from the
// conversation text on the page (about 4 characters per token) against the
// site's usual context window, which you can change in the extension's options.
// "New chat" asks the current chat for a handoff note, opens a fresh chat and
// puts the note in its message box.
;(() => {
  const site = cbohSiteFor(location.hostname)
  if (!site || window.__cboh) return
  window.__cboh = true

  const CROWDED = 70
  const FULL = 85
  const AMBER = '#E0A23B'
  const RED = '#D4574E'
  const START = '[[HANDOFF-START]]'
  const END = '[[HANDOFF-END]]'
  const LAST_LINE = 'Write the note now.'
  const PENDING_KEY = 'cbohPending'

  const HANDOFF_ASK = `I'm about to start a brand-new chat and continue this conversation there. Write the handoff note that will be the new chat's first message, so a fresh assistant can pick up with no other context.

Use these sections, in this order, and keep it under about 150 lines:
- Goal: what we're doing and why, in two or three sentences.
- Where things stand: what is done, and what is in progress right now.
- Decisions: each decision with its reason, one line each.
- Ruled out: approaches we tried or rejected and why, so they aren't repeated. Never leave this out if anything was ruled out.
- Key facts: names, numbers, links, code, file paths or wording the next chat must not get wrong.
- Next steps: concrete actions the new chat can start on without asking anything.
- Open questions: anything still waiting on me.

Mark anything you're not sure of with (unverified). Don't pad: an empty section is better than an invented one.
Put a line with exactly ${START} before the note and a line with exactly ${END} after it, and nothing else outside them.
${LAST_LINE}`

  // ---------- finding things on the page ----------

  const visible = el => {
    const r = el.getBoundingClientRect()
    return r.width > 100 && r.height > 10 && getComputedStyle(el).visibility !== 'hidden'
  }

  // The message box: the lowest visible text box on the page.
  function composer() {
    const boxes = [...document.querySelectorAll('textarea, [contenteditable="true"], [role="textbox"]')]
      .filter(el => visible(el) && !el.closest('#cboh-host'))
    boxes.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)
    return boxes[0] || null
  }

  function conversationText() {
    const root = document.querySelector('main') || document.body
    let text = root.innerText || ''
    const box = composer()
    if (box && root.contains(box)) text = text.replace(box.innerText || box.value || '', '')
    return text
  }

  // ~4 characters per token for Latin text; CJK and similar scripts run near 1 per character.
  function estimateTokens(text) {
    let wide = 0
    for (const ch of text) if (ch.charCodeAt(0) > 0x2e80) wide++
    return Math.round((text.length - wide) / 4 + wide)
  }

  function isDark() {
    let el = document.body
    while (el) {
      const bg = getComputedStyle(el).backgroundColor
      const m = bg.match(/\d+(\.\d+)?/g)
      if (m && (m.length < 4 || Number(m[3]) > 0.5)) {
        const [r, g, b] = m.map(Number)
        return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128
      }
      el = el.parentElement
    }
    return matchMedia('(prefers-color-scheme: dark)').matches
  }

  // ---------- writing into the message box and sending ----------

  function setComposerText(box, text) {
    box.focus()
    if (box.tagName === 'TEXTAREA') {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set
      setter.call(box, text)
      box.dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    const sel = getSelection()
    sel.selectAllChildren(box)
    // Rich editors (ProseMirror, Quill, Lexical) take inserted text as typing.
    if (!document.execCommand('insertText', false, text)) {
      box.textContent = text
      box.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }))
    }
  }

  function sendButton(box) {
    const form = box.closest('form') || box.parentElement?.parentElement?.parentElement || document
    const buttons = [...(form.querySelectorAll ? form.querySelectorAll('button') : [])]
      .concat([...document.querySelectorAll('button')])
    return buttons.find(b => /send|submit/i.test(`${b.getAttribute('aria-label') || ''} ${b.dataset.testid || ''}`) && !b.disabled && visible(b)) || null
  }

  async function submit(box) {
    await sleep(300)
    const btn = sendButton(box)
    if (btn) return btn.click()
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }))
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms))

  // Waits for the reply to contain the whole note and stop changing.
  async function waitForNote(timeoutMs = 240000) {
    const started = Date.now()
    let last = ''
    let stableSince = 0
    while (Date.now() - started < timeoutMs) {
      await sleep(1000)
      const text = conversationText()
      const after = text.lastIndexOf(LAST_LINE)
      const s = text.lastIndexOf(START)
      const e = text.lastIndexOf(END)
      if (s > after && e > s) {
        const note = text.slice(s + START.length, e).trim()
        if (note === last) {
          if (Date.now() - stableSince > 2000) return note
        } else {
          last = note
          stableSince = Date.now()
        }
      }
    }
    return null
  }

  // ---------- the bar ----------

  const host = document.createElement('div')
  host.id = 'cboh-host'
  const shadow = host.attachShadow({ mode: 'open' })
  // Built with DOM calls, not innerHTML: sites like Gemini enforce Trusted Types.
  const el = (tag, attrs = {}, kids = []) => {
    const n = document.createElement(tag)
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'text') n.textContent = v
      else n.setAttribute(k, v)
    }
    for (const kid of kids) n.appendChild(kid)
    return n
  }
  shadow.appendChild(el('style', { text: `
    :host { all: initial; }
    .bar { position: fixed; z-index: 2147483000; display: flex; align-items: center; gap: 8px;
      padding: 5px 6px 5px 12px; font: 500 12px/1.2 var(--font); color: var(--muted);
      background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius);
      box-shadow: 0 1px 2px rgba(0,0,0,.06); user-select: none; }
    .bar[hidden] { display: none; }
    .track { width: 96px; height: 6px; border-radius: 999px; background: var(--track); overflow: hidden; }
    .fill { height: 100%; width: 0; border-radius: 999px; background: var(--fill); transition: width .4s ease; }
    .fig { font-variant-numeric: tabular-nums; min-width: 34px; }
    .hint { color: var(--warn); }
    button { font: 600 12px/1 var(--font); border: 0; cursor: pointer; padding: 6px 10px;
      border-radius: var(--radius); background: transparent; color: var(--muted); }
    button.ready { background: var(--buttonBg); color: var(--buttonText); }
    button:disabled { opacity: .6; cursor: default; }
    button:focus-visible { outline: 2px solid var(--fill-solid); outline-offset: 2px; }
    .x { padding: 4px 6px; font-weight: 400; }` }))
  shadow.appendChild(el('div', { class: 'bar', hidden: '', role: 'status', 'aria-live': 'polite' }, [
    el('span', { text: 'Context' }),
    el('div', { class: 'track' }, [el('div', { class: 'fill' })]),
    el('span', { class: 'fig', text: '0%' }),
    el('span', { class: 'hint', hidden: '' }),
    el('button', { class: 'go', type: 'button', text: 'New chat' }),
    el('button', { class: 'x', type: 'button', title: 'Hide until this page reloads', 'aria-label': 'Hide the context bar', text: '×' }),
  ]))
  const bar = shadow.querySelector('.bar')
  const fill = shadow.querySelector('.fill')
  const fig = shadow.querySelector('.fig')
  const hint = shadow.querySelector('.hint')
  const go = shadow.querySelector('.go')
  const track = shadow.querySelector('.track')
  document.documentElement.appendChild(host)

  let windowTokens = site.window
  let isBusy = false
  let isHidden = false
  let pct = 0
  let tokens = 0
  let darkCache = null

  chrome.storage.sync.get('windows', ({ windows }) => {
    if (windows && windows[site.id]) windowTokens = windows[site.id]
    refresh()
  })
  chrome.storage.onChanged.addListener(changes => {
    if (changes.windows) {
      windowTokens = (changes.windows.newValue || {})[site.id] || site.window
      refresh()
    }
  })

  function applyTheme() {
    const dark = isDark()
    if (dark === darkCache) return
    darkCache = dark
    const t = dark ? site.dark : site.light
    const s = host.style
    for (const [k, v] of Object.entries(t)) s.setProperty(`--${k}`, v)
    s.setProperty('--fill-solid', t.fill.startsWith('linear') ? t.buttonBg : t.fill)
    s.setProperty('--radius', site.radius)
    s.setProperty('--font', site.font)
  }

  function place() {
    const box = composer()
    // Nothing to measure on an empty new-chat page, and the bar would cover its greeting.
    if (!box || isHidden || (tokens < 50 && !isBusy)) return (bar.hidden = true)
    bar.hidden = false
    // Sit just above the message box, lined up with its right edge.
    let frame = box
    for (let i = 0; i < 6 && frame.parentElement; i++) {
      const r = frame.parentElement.getBoundingClientRect()
      if (r.width > frame.getBoundingClientRect().width + 400) break
      frame = frame.parentElement
    }
    const r = frame.getBoundingClientRect()
    const b = bar.getBoundingClientRect()
    const right = Math.max(8, innerWidth - r.right)
    const top = Math.max(8, r.top - b.height - 8)
    bar.style.right = `${right}px`
    bar.style.top = `${top}px`
  }

  function refresh() {
    applyTheme()
    if (!isBusy) {
      tokens = estimateTokens(conversationText())
      pct = Math.min(100, Math.round((tokens / windowTokens) * 100))
      track.title = `About ${tokens.toLocaleString()} of ${windowTokens.toLocaleString()} tokens (an estimate)`
    }
    const warn = pct >= FULL ? RED : pct >= CROWDED ? AMBER : null
    fill.style.width = `${pct === 0 ? 0 : Math.max(6, pct)}%`
    fill.style.background = warn || 'var(--fill)'
    host.style.setProperty('--warn', warn || 'inherit')
    fig.textContent = `~${pct}%`
    fig.style.color = warn || ''
    hint.hidden = !warn
    hint.textContent = pct >= FULL ? '· start fresh soon' : '· getting crowded'
    if (!isBusy) {
      go.textContent = pct >= CROWDED ? 'New chat from here' : 'New chat'
      go.classList.toggle('ready', pct >= CROWDED)
    }
    place()
  }

  let timer = null
  new MutationObserver(() => {
    if (timer) return
    timer = setTimeout(() => { timer = null; refresh() }, 1500)
  }).observe(document.body, { childList: true, subtree: true, characterData: true })
  addEventListener('resize', place)
  setInterval(place, 1000)

  shadow.querySelector('.x').addEventListener('click', () => { isHidden = true; place() })

  // ---------- the handoff ----------

  go.addEventListener('click', async () => {
    if (isBusy) return
    const box = composer()
    if (!box) return toast("Couldn't find this site's message box.")
    if (estimateTokens(conversationText()) < 50) {
      location.href = site.newChat
      return
    }
    isBusy = true
    go.disabled = true
    go.textContent = 'Writing handoff…'
    try {
      setComposerText(box, HANDOFF_ASK)
      await submit(box)
      const note = await waitForNote()
      if (!note) throw new Error("the handoff didn't arrive. You can still ask for one yourself.")
      const message = `Continuing from a previous chat that got too long. Handoff note:\n\n${note}\n\nRead this, briefly confirm where things stand, and ask me what to do next.`
      await navigator.clipboard.writeText(message).catch(() => undefined)
      await chrome.storage.local.set({ [PENDING_KEY]: { message, site: site.id, at: Date.now() } })
      location.href = site.newChat
    } catch (err) {
      toast(`New chat failed: ${err.message || err}`)
      isBusy = false
      go.disabled = false
      refresh()
    }
  })

  // A fresh chat opened by the button: put the handoff in the message box.
  chrome.storage.local.get(PENDING_KEY, async res => {
    const p = res[PENDING_KEY]
    if (!p || p.site !== site.id || Date.now() - p.at > 5 * 60 * 1000) return
    for (let i = 0; i < 30; i++) {
      const box = composer()
      if (box) {
        await chrome.storage.local.remove(PENDING_KEY)
        setComposerText(box, p.message)
        toast('Handoff ready. Check it, then send.')
        return
      }
      await sleep(500)
    }
    toast('Handoff is on your clipboard. Paste it into the message box.')
  })

  function toast(text) {
    const t = document.createElement('div')
    t.textContent = text
    t.setAttribute('role', 'alert')
    t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483001;padding:10px 14px;font:500 13px/1.3 var(--font);color:var(--buttonText);background:var(--buttonBg);border-radius:var(--radius);box-shadow:0 4px 16px rgba(0,0,0,.18);max-width:420px'
    shadow.appendChild(t)
    setTimeout(() => t.remove(), 5000)
  }

  refresh()
  void CBOH_SITES
})()
