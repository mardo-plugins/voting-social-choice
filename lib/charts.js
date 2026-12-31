import {sheet, label, rect, palette, number, muted, ink, teal, orange, pale, escapeXML} from './art.js'

const code = i => String.fromCharCode(65 + i)
const short = id => Array.from(id).length > 14 ? Array.from(id).slice(0, 13).join('') + '…' : id

function namedLabel(id, markup) {
  return short(id) === id ? markup : '<g><title>' + escapeXML(id) + '</title>' + markup + '</g>'
}

function legend(names, y, notes = []) {
  return names.map((id, i) => {
    const x = 36 + (i % 3) * 278
    const baseline = y + Math.floor(i / 3) * 27
    return rect(x, baseline - 12, 12, 12, palette[i] || '#CBD7DC', 3) +
      namedLabel(id, label(x + 19, baseline, id === code(i) ? id : code(i) + '   ' + short(id),
        14, ink, 'start', 500, notes.length ? 190 : 240)) +
      label(x + 246, baseline, notes[i] ?? '', 14, muted, 'end', 700)
  })
}

export function runoffChart(result) {
  const {names, total, irv} = result
  const body = [label(36, 141, 'ROUND', 12, muted), label(121, 141, 'SHARE OF INITIAL VOTE', 12, muted),
    label(783, 141, 'DECISION', 12, muted)]
  irv.rounds.forEach(({tally, exhausted, eliminated, tied}, round) => {
    const y = 154 + round * 52
    body.push(label(39, y + 23, String(round + 1).padStart(2, '0'), 17, ink, 'start', 700))
    let x = 121
    tally.concat(exhausted).forEach((count, i) => {
      const w = 630 * count / total
      if (!count) return
      const spent = i === names.length
      const tag = (spent ? '–' : code(i)) + '  ' + count
      body.push(`<g><title>${names[i] ? code(i) : 'Exhausted'} · ${count}</title>`,
        rect(x, y, w, 34, spent ? '#CBD7DC' : palette[i]))
      if (w > 21) body.push(label(x + w / 2, y + 22,
        w > tag.length * 8 + 10 ? tag : tag[0], 14, spent ? ink : '#FFFFFF', 'middle', 700))
      body.push('</g>')
      x += w
    })
    body.push(label(783, y + 23, eliminated ? 'Out  ' + code(names.indexOf(eliminated)) + (tied ? '*' : '') :
      'Win  ' + code(names.indexOf(irv.winner)), 15, eliminated ? orange : teal, 'start', 700))
  })
  const y = 176 + 52 * irv.rounds.length
  body.push(...legend(names, y))
  const height = y + 27 * Math.ceil(names.length / 3) + 58
  return sheet('VOTING    /    TRANSFERS', 'Instant runoff', total + ' votes   ·   Winner   ' + irv.winner,
    height, body, 'Grey shows exhausted ballots. A star marks a tied elimination. Majority uses continuing votes.')
}

export function matrixChart({names, pairwise, condorcet, cycle}) {
  const n = names.length
  const w = Math.min(154, 640 / n)
  const h = Math.min(87, w * 0.82)
  const start = (n <= 4 ? 492 : 536) - n * w / 2
  // Mixing a short name such as B with another candidate's column code B
  // would leave two indistinguishable column headers.
  const useCodes = names.some(id => Array.from(id).length * 15 > w - 10)
  const body = []
  names.forEach((id, i) => {
    const y = 152 + h * i
    const x = start + w * i
    const row = useCodes && id !== code(i) ? short(id) + '   ' + code(i) : id
    body.push(label(x + w / 2, 138, useCodes ? code(i) : id, 15, muted, 'middle', 700),
      namedLabel(id, label(start - 16, y + h / 2 + 5, row,
        14, ink, 'end', 700, start - 30)))
    pairwise[i].forEach((v, j) => {
      const left = start + w * j
      const other = pairwise[j][i]
      const win = v > other
      const tie = v === other
      const digits = String(v).length
      body.push(rect(left, y, w - 3, h - 3, i === j ? pale : win ? teal : tie ? '#D7E3E8' : '#FCE0D2', 5),
        label(left + (w - 3) / 2, y + h / 2 + 4, i === j ? '–' : v,
          Math.min(19, Math.floor((w - 7) / (0.6 * digits))), win ? '#FFFFFF' : tie ? muted : '#86381F', 'middle', 700))
    })
  })
  return sheet('VOTING    /    HEAD TO HEAD', 'Pairwise dominance',
    condorcet ? 'Condorcet winner   ' + condorcet : cycle ? 'Majority cycle   ·   No Condorcet winner' :
      'No strict Condorcet winner', Math.ceil(152 + h * n + 83), body,
    'Each cell counts votes for the row over the column. Teal wins, peach loses and grey ties.')
}

function chamber(result, body) {
  const seats = result.methods[0].seats
  const total = result.house
  const rows = Math.max(1, Math.round(Math.sqrt(total * 185 / (Math.PI * 194.5))))
  const gap = 185 / rows
  let diameter = gap
  const dots = []
  let assigned = 0
  for (let i = 0; i < rows; i++) {
    const r = 102 + (i + 0.5) * gap
    const end = i === rows - 1 ? total : assigned + Math.round(total * r / (194.5 * rows))
    const count = end - assigned
    if (count > 1) diameter = Math.min(diameter, 2 * r * Math.sin(Math.PI / (2 * count)))
    for (let j = 0; j < count; j++) {
      const angle = Math.PI * (j + 0.5) / count
      dots.push({angle, x: 450 - Math.cos(angle) * r, y: 422 - Math.sin(angle) * r})
    }
    assigned = end
  }
  dots.sort((a, b) => a.angle - b.angle)
  let index = 0
  seats.forEach((count, i) => {
    for (let j = 0; j < count; j++) {
      const dot = dots[index++]
      body.push(`<circle cx="${number(dot.x)}" cy="${number(dot.y)}" r="${number(Math.min(20, diameter * 0.41))}" fill="${palette[i]}"/>`)
    }
  })
  body.push(label(450, 392, total, 34, ink, 'middle', 700), label(450, 415, 'SEATS', 13, muted, 'middle'),
    ...legend(result.names, 474, seats))
}

export function seatChart(result) {
  const body = []
  const small = result.house <= 600 && result.names.length <= 12
  if (small) chamber(result, body)
  const y = small ? 494 + Math.ceil(result.names.length / 3) * 27 : 150
  body.push(label(36, y, 'METHOD', 12, muted), label(238, y, 'GALLAGHER INDEX', 12, muted),
    label(864, y, 'QUOTA BREACHES', 12, muted, 'end'))
  const peak = Math.max(0.001, ...result.methods.map(m => m.gallagher))
  result.methods.forEach((m, i) => {
    const top = y + i * 36 + 13
    body.push(label(36, top + 15, m.method, 15, ink, 'start', 700),
      rect(238, top, 337, 18, pale, 4), rect(238, top, 337 * m.gallagher / peak, 18, teal, 4),
      label(649, top + 15, number(m.gallagher, 3), 15, muted, 'end'),
      label(864, top + 15, m.violations.length, 15, m.violations.length ? orange : ink, 'end', 700))
  })
  return sheet('VOTING    /    APPORTIONMENT', small ? 'Hamilton chamber' : 'Seat proportionality',
    result.house + ' seats   ·   ' + result.names.length + ' groups   ·   ' + result.total + ' total weight',
    y + result.methods.length * 36 + 83, body, result.hillNotice ||
      'Lower Gallagher values mean seat shares track population shares more closely.')
}
