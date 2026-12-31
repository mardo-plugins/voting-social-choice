import {studio} from './lib/editor.js'
import {chart} from './lib/art.js'
import {election} from './lib/election.js'
import {apportion} from './lib/apportion.js'
import {runoffChart, matrixChart, seatChart} from './lib/charts.js'
import {electionReport, seatReport} from './lib/report.js'

export const examples = [
  ['Ranked vote and two seats', '```election\nseats 2\n42: A > B > C\n35: B > C > A\n23: C > B > A\n```'],
  ['Approval and score', '```voting\n6: A = B > C | approve A,B | score A=9,B=9,C=2\n4: score C=10,B=6,A=2\n3: approve A,C\n```'],
  ['Seat allocation', '```apportion\nseats 25\nNorth: 1500\nEast: 1500\nWest: 900\nSouth: 500\nCentral: 500\nIslands: 200\n```']
]

export function analyze(text, lang = 'election') {
  if (lang === 'apportion') {
    const r = apportion(text)
    return {summary: r.house + ' seats · ' + r.methods.length + ' methods · ' +
      (r.alabama.length ? 'Alabama paradox detected' : 'No Hamilton losses at one extra seat') +
      (r.hillNotice ? ' · ' + r.hillNotice : ''),
      get report() { return seatReport(r) }, charts: [chart('Seat allocation', seatChart, r)]}
  }
  const r = election(text)
  const leaders = ids => ids.length > 2 ? ids.length + ' tied' : ids.join(', ')
  return {summary: 'Plurality ' + leaders(r.winners.plurality) + ' · IRV ' + r.irv.winner +
    ' · Borda ' + leaders(r.winners.borda) + ' · Schulze ' + leaders(r.winners.schulze) +
    (r.stv ? ' · STV ' + r.stv.elected.join(', ') : ''),
    get report() { return electionReport(r) }, charts: [
      chart('Instant runoff', runoffChart, r),
      chart('Pairwise dominance', matrixChart, r)]}
}

export function onLoad(context) {
  return studio(context, {prefix: 'voting', languages: ['election', 'voting', 'apportion'], examples, analyze})
}
