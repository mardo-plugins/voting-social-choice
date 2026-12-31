export function escapeXML(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

export const ink = '#142D41'
export const muted = '#496374'
export const teal = '#00786F'
export const orange = '#B24B25'
export const pale = '#E5EEF1'
export const palette = ['#126C73', '#CE6339', '#445091', '#BD8937', '#934667', '#3F83AA',
  '#549763', '#82589D', '#A55735', '#377698', '#787436', '#B0445B']

export function number(x, digits = 2) {
  return String(Number(x.toFixed(digits)))
}
export function label(x, y, text, size = 14, fill = ink, anchor = 'start', weight = 500, maxWidth = 0) {
  // A CJK glyph can occupy a full em. Reserve the column width even when
  // the host has no DOM or canvas for measuring the fallback font.
  if (maxWidth) {
    const ems = Array.from(String(text)).reduce((w, c) =>
      w + (c === ' ' ? 0.3 : /[a-z0-9]/.test(c) && c !== 'm' && c !== 'w' ? 0.65 : 1), 0)
    if (ems * size > maxWidth) size = Math.floor(maxWidth / ems)
  }
  return `<text x="${number(x)}" y="${number(y)}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${escapeXML(text)}</text>`
}
export function rect(x, y, w, h, fill, r = 0) {
  return `<rect x="${number(x)}" y="${number(y)}" width="${number(w)}" height="${number(h)}" rx="${r}" fill="${fill}"/>`
}
export function path(d, stroke, width = 2, dash = '') {
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"${dash ? ' stroke-dasharray="' + dash + '"' : ''}/>`
}
export function sheet(category, title, subtitle, height, content, foot) {
  return `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="900" height="${height}" viewBox="0 0 900 ${height}">
<title>${escapeXML(title)}</title><desc>${escapeXML(subtitle + '. ' + foot)}</desc>
<g font-family="Helvetica Neue,Arial,sans-serif">
${rect(0, 0, 900, height, '#FCFDFD', 12)}
${rect(36, 26, 22, 5, teal, 2)}${label(68, 33, category, 12, teal, 'start', 700)}
${label(36, 72, title, 30, ink, 'start', 700)}${label(36, 99, subtitle, 15, muted)}
${content.join('\n')}
${rect(36, height - 52, 828, 1, pale)}${label(36, height - 23, foot, 13, muted)}
</g></svg>`
}
export function table(header, rows) {
  const line = row => '| ' + row.join(' | ') + ' |'
  return [line(header), line(header.map(() => '---')), ...rows.map(line)].join('\n')
}

// A palette command should only render the chart the reader chooses.
export function chart(title, draw, model) {
  let svg
  return {title, get svg() {
    if (svg === undefined) svg = draw(model)
    return svg
  }}
}
