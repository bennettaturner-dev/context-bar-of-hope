/* global CBOH_SITES, chrome */
const form = document.getElementById('f')
chrome.storage.sync.get('windows', ({ windows = {} }) => {
  for (const [id, site] of Object.entries(CBOH_SITES)) {
    const label = document.createElement('label')
    label.textContent = site.name
    const input = document.createElement('input')
    input.type = 'number'
    input.min = '1000'
    input.step = '1000'
    input.value = windows[id] || site.window
    input.addEventListener('change', () => {
      const n = Math.max(1000, Number(input.value) || site.window)
      chrome.storage.sync.get('windows', ({ windows: w = {} }) => {
        chrome.storage.sync.set({ windows: { ...w, [id]: n } }, () => {
          document.getElementById('saved').textContent = `Saved: ${site.name} ${n.toLocaleString()} tokens`
        })
      })
    })
    label.appendChild(input)
    form.appendChild(label)
  }
})
