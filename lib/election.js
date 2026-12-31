import {parseElection} from './profile.js'
import {runoff, transferable} from './transfer.js'

function strongestPaths(matrix) {
  const paths = matrix.map(row => row.slice())
  for (let k = 0; k < paths.length; k++) {
    for (let i = 0; i < paths.length; i++) {
      for (let j = 0; j < paths.length; j++) {
        if (i !== j) paths[i][j] = Math.max(paths[i][j], Math.min(paths[i][k], paths[k][j]))
      }
    }
  }
  return paths
}

export function election(source) {
  const profile = parseElection(source)
  const {names, total, votes} = profile
  const pairwise = names.map(() => names.map(() => 0))
  const approval = names.map(() => 0)
  const score = names.map(() => 0)
  const borda = names.map(() => 0)
  for (const vote of votes) {
    for (let i = 0; i < names.length; i++) {
      if (vote.approval[i]) approval[i] += vote.weight
      score[i] += vote.score[i] * vote.weight
      borda[i] += vote.points[i] * vote.weight
      for (let j = 0; j < names.length; j++) {
        if (vote.rank[i] < vote.rank[j]) pairwise[i][j] += vote.weight
      }
    }
  }
  const scale = borda.some(x => x % 2) ? 2 : 1
  if (scale === 1) for (let i = 0; i < names.length; i++) borda[i] /= 2
  const irv = runoff(profile)
  const plurality = irv.rounds[0].tally
  const copeland = pairwise.map((row, i) => row.reduce((s, x, j) => s + Math.sign(x - pairwise[j][i]), 0))
  const condorcet = names[copeland.indexOf(names.length - 1)] || null
  const paths = strongestPaths(pairwise.map((row, i) => row.map((x, j) => x > pairwise[j][i] ? x : 0)))
  const schulze = names.filter((_, i) => paths[i].every((x, j) => x >= paths[j][i]))
  // In the weak-majority graph the source SCC is exactly the smallest set
  // whose every member strictly defeats every outsider, including with ties.
  const weak = strongestPaths(pairwise.map((row, i) => row.map((x, j) => Number(x >= pairwise[j][i]))))
  const smith = names.filter((_, i) => weak[i].every(Boolean))
  const cycle = paths.some((row, i) => row.some((x, j) => x > 0 && paths[j][i] > 0))
  const top = values => names.filter((_, i) => values[i] === Math.max(...values))
  const winners = {plurality: top(plurality), irv: [irv.winner], borda: top(borda),
    copeland: top(copeland), schulze, approval: top(approval), score: top(score)}
  const conflicts = condorcet ? Object.keys(winners).filter(k => !winners[k].includes(condorcet)) : []
  return {names, total, plurality, irv, borda, scale, pairwise, copeland, condorcet, paths, smith,
    cycle, approval, score, winners, conflicts, stv: profile.seats === null ? null : transferable(profile)}
}
