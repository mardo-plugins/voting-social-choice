// Candidate indices follow canonical name order. Keep the earlier name on a tie.
function extremes(active, tallies) {
  let high = active[0]
  let low = high
  for (const i of active) {
    if (tallies[i] > tallies[high]) high = i
    if (tallies[i] <= tallies[low]) low = i
  }
  return {high, low}
}

function assign(votes, active) {
  const live = new Set(active)
  return votes.map(v => v.order.find(i => live.has(i)))
}

export function runoff({names, votes, total}) {
  const rounds = []
  const active = names.map((_, i) => i)
  while (active.length) {
    const tally = names.map(() => 0)
    let exhausted = 0
    assign(votes, active).forEach((i, v) => {
      if (i === undefined) exhausted += votes[v].weight
      else tally[i] += votes[v].weight
    })
    const {high, low} = extremes(active, tally)
    const continuing = total - exhausted
    const won = active.length === 1 || 2 * tally[high] > continuing
    const tied = !won && active.some(i => i !== low && tally[i] === tally[low])
    rounds.push({tally, active: continuing, exhausted, tied, eliminated: won ? null : names[low]})
    if (won) return {winner: names[high], rounds}
    active.splice(active.indexOf(low), 1)
  }
}

function commonDivisor(a, b) {
  // Reduction is cosmetic. Very long Euclidean chains can exhaust an editor
  // turn, so keep large non-integral ratios as exact, unreduced fractions.
  if (a === 0n || a % b === 0n) return b
  if (b >= (1n << 960n)) return 1n
  while (b) {
    const remainder = a % b
    a = b
    b = remainder
  }
  return a
}

// JSC's decimal conversion of a multi-thousand-digit surplus is expensive.
// Split at powers of 10, retaining every digit and padding the lower half.
const powers = [10n ** 128n]
function decimal(n) {
  if (n < powers[0]) return String(n)
  let i = 0
  while (true) {
    if (powers.length === i + 1) powers.push(powers[i] * powers[i])
    if (powers[i + 1] > n) break
    i++
  }
  const high = n / powers[i]
  const low = n - high * powers[i]
  return decimal(high) + decimal(low).padStart(128 * (2 ** i), '0')
}

// Inclusive Gregory. Every live ballot has the same denominator. When a quota
// is retained, only the winner's parcels shrink, by the identical exact factor.
export function transferable({names, seats, total, votes}) {
  const quota = Math.floor(total / (seats + 1)) + 1
  const active = names.map((_, i) => i)
  const elected = []
  const rounds = []
  let scale = 1n
  let retained = 0n
  const digits = new Map()
  function format(value) {
    if (value < powers[0]) return String(value)
    if (!digits.has(value)) digits.set(value, decimal(value))
    return digits.get(value)
  }
  function fraction(a, b) {
    if (a === 0n) return '0'
    const common = commonDivisor(a, b)
    return common === b ? String(a / b) : format(a / common) + '/' + format(b / common)
  }
  // Merge equal continuing rankings. Near the end this reduces hundreds
  // of separate big-integer multiplications to just a few distinct tails.
  let parcels = new Map()
  for (const v of votes) {
    const order = String.fromCharCode(...v.order.map(i => 65 + i))
    parcels.set(order, (parcels.get(order) || 0n) + BigInt(v.weight))
  }
  while (elected.length < seats) {
    const tally = names.map(() => 0n)
    const exhausted = parcels.get('') || 0n
    for (const [order, mass] of parcels) {
      if (order) tally[order.charCodeAt(0) - 65] += mass
    }
    const {high, low} = extremes(active, tally)
    // A single seat ends at the IRV majority of continuing ballots. Retain
    // the winner's balance without transferring a surplus after the win.
    const full = active.length === seats - elected.length ||
      (seats === 1 && 2n * tally[high] > BigInt(total) * scale - exhausted)
    const elect = !full && tally[high] >= BigInt(quota) * scale
    const chosen = elect || full ? high : low
    const action = elect ? 'elect' : full ? 'fill' : 'eliminate'
    const keep = elect ? BigInt(quota) * scale : full ? tally[high] : 0n
    const transfer = tally[chosen] - keep
    const divisor = tally[chosen] || 1n
    const common = commonDivisor(transfer, divisor)
    const multiplier = divisor / common
    const round = {
      action, candidate: names[chosen], tally: tally.map(t => fraction(t, scale)),
      tied: active.some(i => i !== chosen && tally[i] === tally[chosen]),
      retained: fraction(retained, scale), exhausted: fraction(exhausted, scale),
      factor: fraction(transfer, divisor), transferred: fraction(transfer, scale)
    }
    if (elect || full) elected.push(names[chosen])
    active.splice(active.indexOf(chosen), 1)
    retained = (retained + keep) * multiplier
    scale *= multiplier
    let continuing = 0n
    let spent = 0n
    const next = new Map()
    const symbol = String.fromCharCode(65 + chosen)
    const reduced = transfer / common
    for (const [order, mass] of parcels) {
      const remaining = order.replace(symbol, '')
      const moved = mass * (order[0] === symbol ? reduced : multiplier)
      if (remaining) continuing += moved
      else spent += moved
      if (moved) next.set(remaining, (next.get(remaining) || 0n) + moved)
    }
    parcels = next
    if (retained + continuing + spent !== BigInt(total) * scale) throw new Error('STV accounting error.')
    rounds.push({...round, retainedAfter: fraction(retained, scale),
      continuingAfter: fraction(continuing, scale), exhaustedAfter: fraction(spent, scale)})
  }
  return {quota, elected, rounds}
}
