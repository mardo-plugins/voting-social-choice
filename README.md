# Voting & Social Choice

Compare seven single-winner counts, audit transferable votes and allocate legislative seats in Markdown. Requires Mardo 1.2.8+.

```sh
mardo plugin install mardo.voting-social-choice
```

For a local checkout run `mardo plugin install ./voting-social-choice` from the repository root. In a `.md` or `.markdown` document, open **View → Command Palette** and search for **Voting**. Copy an example, paste it, then place the cursor inside the fence. Preview a chart or copy a Markdown audit or standalone SVG 1.1.

The only permission is `clipboard`. Copy commands write plain text. The plugin never reads the clipboard, edits a document, opens files, uses the network or binds shortcuts.

## Where the methods disagree

```election
seats 2
42: A > B > C
35: B > C > A
23: C > B > A
```

A leads on first choices. C's 23 votes move to B, who wins the runoff 58–42. B also beats C 77–23. With two seats the Droop quota is 34 and STV elects A and B.

![Two rounds showing C's votes moving to B](examples/runoff.svg)

[Inspect the pairwise matrix](examples/pairwise.svg)

```voting
6: A = B > C | approve A,B | score A=9,B=9,C=2
4: score C=10,B=6,A=2
3: approve A,C
```

Both fence names accept the same syntax. Weights are positive integers. Use `>` for preference and `=` for indifference. Declare otherwise absent options with `candidates A,B,C`. Lines starting with `#` are comments.

| Count | Convention |
| --- | --- |
| Plurality and IRV | A tied rank goes to the earliest continuing name. IRV eliminates the latest name tied for last. A majority uses continuing votes. Exhausted ballots remain in the ledger. |
| Borda | Award `n−1` down to zero. Average tied positions, including unlisted options tied last. The audit labels doubled integer totals when half points remain. |
| Pairwise | A cell counts strict row-over-column preferences. Copeland uses wins minus losses. The Smith set strictly defeats everyone outside it. |
| Schulze | Use winning vote counts as direct strengths. Floyd–Warshall maximizes each path's weakest edge. Report every unbeaten candidate, cycles and disagreements with a strict Condorcet winner. |
| Approval | `approve A,B` overrides the default. Use `approve -` with a ranking to approve nobody. Otherwise approve scores ≥6, or the top rank if scores are absent. |
| Score | Use integer scores 0–10. Unscored names receive zero on explicit score ballots. Without scores, listed ranks use Borda points scaled to 10 and rounded. Omitted options receive zero. |

Score-only ballots rank listed names by descending score. Approval-only ballots tie approved names first. Unlisted names never receive transfers. Name order is case-sensitive UTF-16 order. Tied single-winner results are shared except in IRV.

## Multiple seats

`seats S` enables inclusive Gregory STV. The quota is `floor(V / (S + 1)) + 1`. The leading eligible candidate retains one quota and transfers the same exact surplus fraction of every parcel. If none qualifies, eliminate the lowest. When all remaining candidates fit, elect them and retain their balances. Each row reconciles retained, continuing and exhausted mass using integer arithmetic. Large ratios can be unreduced.

With one seat the count stops at the same continuing majority as IRV, even if exhausted ballots put the original quota out of reach. The winner keeps their balance. With one seat per candidate, everyone is elected. Requesting more seats than candidates produces a diagnostic.

```apportion
seats 25
North: 1500
East: 1500
West: 900
South: 500
Central: 500
Islands: 200
```

Compare Hamilton (largest remainders), Jefferson (D’Hondt), Webster (Sainte-Laguë) and Huntington–Hill (equal proportions, one initial seat each). Hill requires at least as many seats as groups. When the house is smaller, the other three methods remain available. A zero-population group receives zero seats under those three methods and one initial seat under Hill. The total population must be positive.

The report checks each group's floor and ceiling quota and shows Gallagher disproportionality in percentage points. At 26 Hamilton seats, Central and South each lose a seat.

[View the chamber and method comparison](examples/chamber.svg)

## Bounds and checks

Each block supports 96,000 UTF-16 units. Elections support 12 candidates and 256 weighted rows. Seat studies support 64 groups and 10,000 seats. Vote weights start at 1 and populations at 0. Both are integers up to 1,000,000,000. Use distinct names up to 20 characters. Charts draw individual seats through 600 seats and 12 groups. Larger allocations show the method comparison.

Run `npm test` for the three standalone Node suites, `npm run bench` for the scale test or `npm run verify` on macOS for Node and Apple JSC from both working directories, byte comparisons and `xmllint` checks. No dependencies to install.

[MIT license](LICENSE)
