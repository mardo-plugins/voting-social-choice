import { escapeXML } from './art.js'

// Support hosts that return the entire fenced range or just its contents.
function activeBlock(doc, languages) {
  const [caret] = doc.selection()
  const block = doc.codeBlocks().find(({lang, at}) =>
    languages.includes(lang) && at[0] <= caret && caret <= at[1])
  if (!block) throw new Error('Place the cursor inside a ' + languages.join(' / ') + ' block.')
  if (block.at[1] - block.at[0] > 96000) throw new Error('Split this block into smaller studies.')
  const lines = doc.readText({range: block.at}).trim().split(/\r?\n/)
  const open = /^(`{3,}|~{3,})/.exec(lines[0])
  if (open) {
    const end = lines.pop().trim()
    if (end.length < open[1].length || end.split(open[1][0]).join('') !== '' || !lines.length) {
      throw new Error('Close the Markdown fence before running the study.')
    }
    lines.shift()
  }
  return {lang: block.lang, text: lines.join('\n')}
}

export function studio({doc, mardo}, {prefix, languages, examples, analyze}) {
  let scene = []
  let serial = 0
  let pending = null
  const action = name => prefix + '.' + name
  const commands = new Set(['example', 'report', 'svg', 'preview'].map(action))
  function notice(win, text) {
    scene = [{id: action('notice' + ++serial), kind: 'text', at: {window: win, place: 'modal'}, text}]
  }
  function choose(win, title, choices, callback) {
    if (choices.length === 1) return callback(0)
    const id = action('pick' + ++serial)
    pending = {id, window: win, callback, version: doc.version, length: choices.length}
    scene = [{id, kind: 'picker', at: {window: win}, mode: 'filter', placeholder: title,
      choices: choices.map((label, index) => ({title: label, data: {index}}))}]
  }
  async function copy(win, text, label) {
    const ticket = ++serial
    try {
      const ok = await mardo.clipboard({mode: 'write', text})
      if (ticket === serial && mardo.editorInfo({editor: doc.id})?.window === win) {
        notice(win, ok ? label + ' copied.' : 'Clipboard unavailable.')
      }
    } catch (error) {
      if (ticket === serial && mardo.editorInfo({editor: doc.id})?.window === win) {
        notice(win, 'Copy failed. ' + error.message)
      }
    }
  }
  function command({command, editor, window}) {
    if (editor !== doc.id || !commands.has(command)) return
    const info = mardo.editorInfo({editor: doc.id})
    if (!info || info.window !== window) return
    pending = null
    scene = []
    serial++
    if (mardo.editorInfo({editor: doc.id})?.capped) return notice(window, 'This editor exceeds the document size limit.')
    if (command === action('example')) {
      return choose(window, 'Copy an example to paste into Markdown', examples.map(e => e[0]),
        index => copy(window, examples[index][1], 'Example'))
    }
    try {
      const {text, lang} = activeBlock(doc, languages)
      const result = analyze(text, lang)
      if (command === action('report')) return copy(window, result.report, 'Markdown report')
      const exportSVG = command === action('svg')
      return choose(window, exportSVG ? 'Copy SVG' : 'Preview chart', result.charts.map(c => c.title), i => {
        const chart = result.charts[i]
        if (exportSVG) return copy(window, chart.svg, 'SVG')
        const html = `<section class="study-preview" style="width:min(760px,84vw);font:14px -apple-system,sans-serif;color:var(--mardo-text)">
          <div style="margin:0 0 12px;font-weight:600">${escapeXML(result.summary)}</div>
          <div style="display:flex;justify-content:center"><style>.study-preview svg{width:100%;height:auto;max-height:62vh}</style>${chart.svg}</div>
          <div style="margin-top:10px;color:var(--mardo-muted)">Use Copy Markdown for the full audit. Esc closes this preview.</div></section>`
        scene = [{id: action('chart' + ++serial), kind: 'html', at: {window, place: 'modal'}, html}]
      })
    } catch (error) {
      notice(window, error.message.slice(0, 240))
    }
  }
  function pick({id, editor, window, data, cancelled}) {
    if (!pending || pending.id !== id || pending.window !== window || editor !== doc.id) return
    const choice = pending
    pending = null
    scene = []
    if (cancelled || !Number.isInteger(data?.index) || data.index < 0 || data.index >= choice.length) return
    if (mardo.editorInfo({editor: doc.id})?.window !== window) return
    if (mardo.editorInfo({editor: doc.id})?.capped || doc.version !== choice.version) {
      return notice(window, 'The document changed. Run the command again.')
    }
    return choice.callback(data.index)
  }
  function dismiss({id}) {
    if (id === pending?.id) pending = null
    if (id === scene[0]?.id) scene = []
  }
  return {
    on: {command, pick, dismiss},
    onRender() { return scene },
    onUnload() { serial++; scene = []; pending = null }
  }
}
