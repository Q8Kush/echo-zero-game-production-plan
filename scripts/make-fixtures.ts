/** Writes input logs with expected state hashes, used to check browsers bit-for-bit against Node. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { compileLevel } from '../src/core/level';
import { encodeInputs } from '../src/core/replay';
import { createState, hashState, step } from '../src/core/sim';
import { LEVELS } from '../src/levels';
import { TEST_LEVELS } from '../tests/levels';
import { ARENA, fuzzInputs, solvePoc01, solvePoc02, solveW104 } from '../tests/core/bot';

const defs = [...TEST_LEVELS, ARENA, ...LEVELS];
const levels = defs.map(compileLevel);
const cases = [
  { name: 'solve-poc-01', level: 0, inputs: solvePoc01(levels[0]!).inputs },
  { name: 'solve-poc-02', level: 1, inputs: solvePoc02(levels[1]!).inputs },
  { name: 'solve-w1-04', level: 3, inputs: solveW104(levels[3]!).inputs },
  ...[1, 2, 3, 4, 5, 6].map((seed) => ({ name: `fuzz-${seed}`, level: seed <= 2 ? seed - 1 : 2, inputs: fuzzInputs(seed, 5000) })),
];
const out = cases.map((c) => {
  const level = levels[c.level]!, s = createState(level);
  const hashes: number[] = [];
  c.inputs.forEach((i, n) => { step(level, s, i); if (n % 50 === 49) hashes.push(hashState(s)); });
  hashes.push(hashState(s));
  return { name: c.name, level: defs[c.level], won: s.won, ticks: c.inputs.length, inputs: encodeInputs(c.inputs), hashes };
});
mkdirSync('tests/fixtures', { recursive: true });
writeFileSync('tests/fixtures/parity.json', JSON.stringify(out));
console.log(out.map((c) => `${c.name}: ${c.ticks} ticks, won=${c.won}, final=${c.hashes.at(-1)}`).join('\n'));
