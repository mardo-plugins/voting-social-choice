import {table, number} from './art.js'

const list = items => items.join(', ') || 'None'
const named = (names, rows) => names.map((name, i) => [name, ...rows.map(row => row[i])])

export function electionReport(r) {
  const {names, irv, stv} = r
  const labels = ['Plurality', 'Instant runoff', 'Borda', 'Copeland', 'Schulze', 'Approval', 'Score']
  const tie = vote => vote.tied ? ' (tie-break)' : ''
  const sections = [
    '## Election audit',
    `${r.total} votes · ${names.length} candidates · Condorcet winner **${r.condorcet || 'none'}**`,
    table(['Method', 'Winner(s)'], Object.values(r.winners).map((w, i) => [labels[i], list(w)])),
    `Smith set **${list(r.smith)}** · Majority cycle ${r.cycle ? 'present' : 'absent'}`,
    r.conflicts.length ? 'Methods excluding the Condorcet winner — ' + list(r.conflicts) : '',
    table(['Candidate', 'First', r.scale === 2 ? 'Borda ×2' : 'Borda', 'Copeland', 'Approval', 'Score'],
      named(names, [r.plurality, r.borda, r.copeland, r.approval, r.score])),
    '### Instant runoff',
    table(['Round', ...names, 'Active', 'Exhausted', 'Decision'], irv.rounds.map((v, i) =>
      [i + 1, ...v.tally, v.active, v.exhausted, v.eliminated ? 'Out ' + v.eliminated + tie(v) : 'Win ' + irv.winner])),
    '### Pairwise votes',
    table(['Row over column', ...names], names.map((id, i) => [id, ...r.pairwise[i]])),
    '### Schulze strongest paths',
    table(['From / to', ...names], names.map((id, i) => [id, ...r.paths[i]]))
  ]
  if (stv) sections.push(
    '### Single transferable vote',
    `Droop quota **${stv.quota}** · Elected **${list(stv.elected)}**`,
    stv.elected.length === 1 ? 'One seat uses the IRV majority of continuing votes. The winner keeps the full balance.' : '',
    table(['Round', ...names, 'Decision', 'Transfer factor', 'Transferred'],
      stv.rounds.map((v, i) => [i + 1, ...v.tally, v.action + ' ' + v.candidate + tie(v), v.factor, v.transferred])),
    'After each decision, retained + continuing + exhausted equals the initial vote.',
    table(['Round', 'Retained', 'Continuing', 'Exhausted'], stv.rounds.map((v, i) =>
      [i + 1, v.retainedAfter, v.continuingAfter, v.exhaustedAfter])))
  sections.push('Equal ranks use name order for first choices and transfers. Tied eliminations remove the last name. Unlisted choices exhaust.')
  return sections.filter(Boolean).join('\n\n')
}

export function seatReport(r) {
  return ['## Seat allocation', `${r.house} seats · ${r.total} total weight`,
    table(['Group', 'Weight', 'Quota', ...r.methods.map(m => m.method)],
      named(r.names, [r.pop, r.quotas.map(q => number(q, 4)), ...r.methods.map(m => m.seats)])),
    table(['Method', 'Seats', 'Outside quota', 'Gallagher index'], r.methods.map(m =>
      [m.method, m.seats.reduce((a,b) => a+b, 0), list(m.violations), number(m.gallagher, 4)])),
    r.hillNotice,
    r.alabama.length ? 'Alabama paradox — adding one Hamilton seat costs a seat for ' + list(r.alabama) + '.' :
      'No Hamilton seat losses when adding one seat.',
    'Equal priorities favor the earlier name. Gallagher is measured in percentage points.'].filter(Boolean).join('\n\n')
}
