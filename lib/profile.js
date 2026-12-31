export function integer(raw, max = 1000000000, minimum = 1) {
  const text = String(raw).trim()
  if (!/^[0-9]+$/.test(text) || Number(text) < minimum || Number(text) > max) {
    throw new Error('Expected an integer from ' + minimum + ' to ' + max + '.')
  }
  return Number(text)
}

export function name(value) {
  const text = value.trim()
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} &.'’-]{0,19}$/u.test(text)) {
    throw new Error('Use a short name (1–20 letters, numbers, spaces or & . ’ -).')
  }
  return text
}

export function rows(source, apply) {
  if (source.length > 96000) throw new Error('Block too large.')
  const lines = source.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const row = lines[i].trim()
    if (!row || row.startsWith('#')) continue
    try { apply(row) } catch (error) { throw new Error('Line ' + (i + 1) + ' · ' + error.message) }
  }
}

function distinct(list) {
  if (new Set(list).size !== list.length) throw new Error('Duplicate candidate.')
  return list
}

function parseBallot(row, collect) {
  const parts = row.split(':')
  if (parts.length !== 2) throw new Error('Use a weight and ballot, e.g. 42: A > B > C.')
  const weight = integer(parts[0])
  let groups = null
  let approvals = null
  let scores = null
  for (const field of parts[1].split('|')) {
    const text = field.trim()
    if (/^approve\s/i.test(text)) {
      if (approvals) throw new Error('Duplicate approval list.')
      const list = text.slice(7).trim()
      approvals = list === '-' ? [] : distinct(list.split(',').map(name))
    } else if (/^score\s/i.test(text)) {
      if (scores) throw new Error('Duplicate score list.')
      scores = new Map()
      for (const pair of text.slice(5).split(',')) {
        const bits = pair.split('=')
        if (bits.length !== 2) throw new Error('Use score A=10, B=4.')
        const id = name(bits[0])
        if (scores.has(id)) throw new Error('Duplicate score.')
        scores.set(id, integer(bits[1], 10, 0))
      }
    } else {
      if (groups) throw new Error('Use one ranking per row.')
      groups = text.split('>').map(group => group.split('=').map(name))
      distinct(groups.flat())
    }
  }
  if (!groups) {
    if (scores) {
      const levels = Array.from(new Set(scores.values())).sort((a, b) => b - a)
      groups = levels.map(level => Array.from(scores.keys()).filter(id => scores.get(id) === level))
    } else if (approvals?.length) groups = [approvals]
    else throw new Error('A ballot needs a ranking, a score or at least one approval.')
  }
  for (const id of [...groups.flat(), ...(approvals || []), ...(scores?.keys() || [])]) collect(id)
  return {weight, groups, approvals, scores}
}

export function parseElection(source) {
  const candidates = new Set()
  let seats = null
  const ballots = []
  function add(id) {
    candidates.add(id)
    if (candidates.size > 12) throw new Error('At most 12 candidates.')
  }
  rows(source, row => {
    if (/^seats\s/i.test(row)) {
      if (seats !== null) throw new Error('Duplicate seat count.')
      seats = integer(row.slice(5), 12)
    } else if (/^candidates\s/i.test(row)) {
      distinct(row.slice(10).split(',').map(name)).forEach(add)
    } else {
      if (ballots.length >= 256) throw new Error('Combine identical ballots into at most 256 weighted rows.')
      ballots.push(parseBallot(row, add))
    }
  })
  if (!ballots.length) throw new Error('Add at least one weighted ballot.')
  if (seats > candidates.size) throw new Error('More seats than candidates.')
  const names = Array.from(candidates).sort()
  const n = names.length
  const votes = ballots.map(({weight, groups, approvals, scores}) => {
    const rank = names.map(id => {
      const level = groups.findIndex(group => group.includes(id))
      return level < 0 ? groups.length : level
    })
    const order = groups.flatMap(group => group.map(id => names.indexOf(id)).sort((a, b) => a - b))
    // Twice the mean Borda points in each tied class, including the omitted tail.
    const points = rank.map(r => rank.reduce((sum, other) =>
      sum + (other > r ? 2 : other === r ? 1 : 0), -1))
    const approval = names.map((id, i) => approvals ? approvals.includes(id) :
      scores ? (scores.get(id) || 0) >= 6 : rank[i] === 0)
    const score = names.map((id, i) => scores ? scores.get(id) || 0 :
      rank[i] === groups.length ? 0 : n === 1 ? 10 : Math.round(5 * points[i] / (n - 1)))
    return {weight, rank, order, points, approval, score}
  })
  return {names, votes, seats, total: votes.reduce((s, v) => s + v.weight, 0)}
}
