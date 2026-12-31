import {rows, name, integer} from './profile.js'

function largestRemainder(pop, house, total) {
  const shares = pop.map(p => p * house)
  const seats = shares.map(s => Math.floor(s / total))
  const order = shares.map((_, i) => i).sort((i, j) =>
    shares[j] % total - shares[i] % total || i - j)
  const left = house - seats.reduce((a, b) => a + b, 0)
  for (let i = 0; i < left; i++) seats[order[i]]++
  return seats
}

// The heap root wins the next seat. Only its priority decreases. Cross-products
// are safe integers under the input limits, except squared Hill priorities.
function divisor(pop, house, method) {
  const hill = method === 'hill'
  const seats = pop.map(() => hill ? 1 : 0)
  const priority = hill ? pop.map(p => BigInt(p) * BigInt(p)) : pop
  function divisorAt(s) {
    if (hill) return BigInt(s * (s + 1))
    return method === 'webster' ? 2 * s + 1 : s + 1
  }
  const den = seats.map(divisorAt)
  const heap = pop.map((_, i) => i)
  function higher(a, b) {
    const left = priority[a] * den[b]
    const right = priority[b] * den[a]
    return left === right ? a < b : left > right
  }
  function sink(i) {
    while (2 * i + 1 < heap.length) {
      let child = 2 * i + 1
      if (child + 1 < heap.length && higher(heap[child + 1], heap[child])) child++
      if (!higher(heap[child], heap[i])) break
      const old = heap[i]
      heap[i] = heap[child]
      heap[child] = old
      i = child
    }
  }
  for (let i = Math.floor(heap.length / 2) - 1; i >= 0; i--) sink(i)
  for (let i = hill ? pop.length : 0; i < house; i++) {
    const next = heap[0]
    den[next] = divisorAt(++seats[next])
    sink(0)
  }
  return seats
}

export function apportion(source) {
  const groups = new Map()
  let house = null
  rows(source, row => {
    if (/^seats\s/i.test(row) && !row.includes(':')) {
      if (house !== null) throw new Error('Duplicate seat count.')
      house = integer(row.slice(5), 10000)
      return
    }
    const parts = row.split(':')
    if (parts.length !== 2) throw new Error('Use group: population.')
    const id = name(parts[0])
    if (groups.has(id)) throw new Error('Duplicate group.')
    if (groups.size >= 64) throw new Error('At most 64 groups.')
    groups.set(id, integer(parts[1], 1000000000, 0))
  })
  if (!house || !groups.size) throw new Error('Supply seats and group populations.')
  const names = Array.from(groups.keys()).sort()
  const pop = names.map(id => groups.get(id))
  const total = pop.reduce((a, b) => a + b, 0)
  if (!total) throw new Error('Supply at least one positive population.')
  const quotas = pop.map(p => p * house / total)
  function audit(method, seats) {
    if (seats.reduce((a, b) => a + b, 0) !== house) throw new Error('Seat accounting error.')
    const violations = names.filter((_, i) =>
      seats[i] < Math.floor(quotas[i]) || seats[i] > Math.ceil(quotas[i]))
    const squared = seats.reduce((s, x, i) => {
      const diff = 100 * (x / house - pop[i] / total)
      return s + diff * diff
    }, 0)
    return {method, seats, violations, gallagher: Math.sqrt(squared / 2)}
  }
  const hamilton = largestRemainder(pop, house, total)
  const next = largestRemainder(pop, house + 1, total)
  const alabama = names.filter((_, i) => next[i] < hamilton[i])
  const methods = [audit('Hamilton', hamilton),
    audit('Jefferson', divisor(pop, house, 'jefferson')),
    audit('Webster', divisor(pop, house, 'webster'))]
  const hillNotice = house < names.length ? 'Huntington-Hill requires at least one seat per group.' : ''
  if (!hillNotice) methods.push(audit('Huntington-Hill', divisor(pop, house, 'hill')))
  return {names, pop, total, house, quotas, methods, alabama, hillNotice}
}
