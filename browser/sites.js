// Each chat site: where a new chat starts, its usual context window (tokens),
// and a look that matches the company's own design.
//   fill: the bar's colour while there's room; track: the empty part.
//   radius: the corner style; button: how the "New chat" button looks.
// Light and dark variants follow the page's own background.
/* exported CBOH_SITES, cbohSiteFor */
const CBOH_SITES = {
  chatgpt: {
    name: 'ChatGPT',
    hosts: ['chatgpt.com', 'chat.openai.com'],
    newChat: 'https://chatgpt.com/',
    window: 128000,
    // OpenAI: monochrome, fully round, quiet grey surfaces.
    light: { fill: '#0D0D0D', track: '#E5E5E5', surface: '#FFFFFF', border: '#E5E5E5', text: '#0D0D0D', muted: '#5D5D5D', buttonBg: '#0D0D0D', buttonText: '#FFFFFF' },
    dark: { fill: '#FFFFFF', track: '#424242', surface: '#303030', border: '#3F3F3F', text: '#FFFFFF', muted: '#AFAFAF', buttonBg: '#FFFFFF', buttonText: '#0D0D0D' },
    radius: '999px',
    font: '"Söhne", ui-sans-serif, -apple-system, system-ui, "Segoe UI", sans-serif',
  },
  claude: {
    name: 'Claude',
    hosts: ['claude.ai'],
    newChat: 'https://claude.ai/new',
    window: 200000,
    // Anthropic: terracotta on warm ivory, soft rounded corners.
    light: { fill: '#D97757', track: '#E8E6DC', surface: '#FAF9F5', border: '#E8E6DC', text: '#141413', muted: '#73726C', buttonBg: '#C96442', buttonText: '#FFFFFF' },
    dark: { fill: '#D97757', track: '#3D3D3A', surface: '#30302E', border: '#4A4A47', text: '#FAF9F5', muted: '#A6A39B', buttonBg: '#C96442', buttonText: '#FFFFFF' },
    radius: '12px',
    font: '"Anthropic Sans", ui-sans-serif, -apple-system, system-ui, sans-serif',
  },
  gemini: {
    name: 'Gemini',
    hosts: ['gemini.google.com'],
    newChat: 'https://gemini.google.com/app',
    window: 1000000,
    // Google: the Gemini blue-to-violet gradient, pill buttons, Google Sans.
    light: { fill: 'linear-gradient(90deg, #4285F4, #9B72CB, #D96570)', track: '#E9EEF6', surface: '#F0F4F9', border: '#DDE3EA', text: '#1F1F1F', muted: '#444746', buttonBg: '#0B57D0', buttonText: '#FFFFFF' },
    dark: { fill: 'linear-gradient(90deg, #4285F4, #9B72CB, #D96570)', track: '#333537', surface: '#1E1F20', border: '#444746', text: '#E3E3E3', muted: '#C4C7C5', buttonBg: '#A8C7FA', buttonText: '#062E6F' },
    radius: '999px',
    font: '"Google Sans", "Google Sans Text", Roboto, system-ui, sans-serif',
  },
  grok: {
    name: 'Grok',
    hosts: ['grok.com'],
    newChat: 'https://grok.com/',
    window: 128000,
    // xAI: stark black and white.
    light: { fill: '#000000', track: '#E7E7E7', surface: '#FFFFFF', border: '#E0E0E0', text: '#000000', muted: '#6B6B6B', buttonBg: '#000000', buttonText: '#FFFFFF' },
    dark: { fill: '#FFFFFF', track: '#2A2A2A', surface: '#141414', border: '#2A2A2A', text: '#FFFFFF', muted: '#8C8C8C', buttonBg: '#FFFFFF', buttonText: '#000000' },
    radius: '999px',
    font: 'ui-sans-serif, -apple-system, system-ui, sans-serif',
  },
  deepseek: {
    name: 'DeepSeek',
    hosts: ['chat.deepseek.com'],
    newChat: 'https://chat.deepseek.com/',
    window: 128000,
    // DeepSeek: its signature blue.
    light: { fill: '#4D6BFE', track: '#E6EBFF', surface: '#FFFFFF', border: '#E3E7F1', text: '#262626', muted: '#71717A', buttonBg: '#4D6BFE', buttonText: '#FFFFFF' },
    dark: { fill: '#4D6BFE', track: '#2D3348', surface: '#292A2D', border: '#3A3B3F', text: '#F8FAFF', muted: '#A1A1AA', buttonBg: '#4D6BFE', buttonText: '#FFFFFF' },
    radius: '14px',
    font: 'Inter, ui-sans-serif, -apple-system, system-ui, sans-serif',
  },
  perplexity: {
    name: 'Perplexity',
    hosts: ['www.perplexity.ai', 'perplexity.ai'],
    newChat: 'https://www.perplexity.ai/',
    window: 32000,
    // Perplexity: true teal on paper white.
    light: { fill: '#20808D', track: '#E5EEEE', surface: '#FCFCF9', border: '#E4E3DD', text: '#13343B', muted: '#64645F', buttonBg: '#20808D', buttonText: '#FFFFFF' },
    dark: { fill: '#20B8CD', track: '#2B3B3E', surface: '#202222', border: '#353838', text: '#E8E8E6', muted: '#8D9191', buttonBg: '#20B8CD', buttonText: '#091717' },
    radius: '8px',
    font: '"FK Grotesk", ui-sans-serif, -apple-system, system-ui, sans-serif',
  },
  mistral: {
    name: 'Le Chat',
    hosts: ['chat.mistral.ai'],
    newChat: 'https://chat.mistral.ai/chat',
    window: 128000,
    // Mistral: the orange end of its rainbow, squared-off corners.
    light: { fill: 'linear-gradient(90deg, #FFD800, #FF8205, #FA500F, #E10500)', track: '#F1EDE6', surface: '#FFFAF0', border: '#EAE3D6', text: '#1E1E1E', muted: '#6E6A63', buttonBg: '#FA500F', buttonText: '#FFFFFF' },
    dark: { fill: 'linear-gradient(90deg, #FFD800, #FF8205, #FA500F, #E10500)', track: '#33302B', surface: '#1E1E1E', border: '#38352F', text: '#F4F1EA', muted: '#A39E94', buttonBg: '#FA500F', buttonText: '#FFFFFF' },
    radius: '4px',
    font: 'ui-sans-serif, -apple-system, system-ui, sans-serif',
  },
  copilot: {
    name: 'Copilot',
    hosts: ['copilot.microsoft.com'],
    newChat: 'https://copilot.microsoft.com/',
    window: 128000,
    // Microsoft Copilot: the blue-teal-green sweep, soft warm surfaces.
    light: { fill: 'linear-gradient(90deg, #0F6CBD, #1AA1B5, #6BB33C)', track: '#ECE7E1', surface: '#FAF7F3', border: '#E6DFD6', text: '#272320', muted: '#6E655D', buttonBg: '#272320', buttonText: '#FFFFFF' },
    dark: { fill: 'linear-gradient(90deg, #479EF5, #4DC3D3, #8FD15D)', track: '#3A3532', surface: '#262321', border: '#3E3936', text: '#F7F3EF', muted: '#ADA49B', buttonBg: '#F7F3EF', buttonText: '#272320' },
    radius: '999px',
    font: '"Segoe UI Variable", "Segoe UI", ui-sans-serif, system-ui, sans-serif',
  },
}

function cbohSiteFor(host) {
  for (const [id, site] of Object.entries(CBOH_SITES)) {
    if (site.hosts.includes(host)) return { id, ...site }
  }
  return null
}
