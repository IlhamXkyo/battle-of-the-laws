#!/usr/bin/env node
'use strict';

const Data = require('./scientists.js');
const Tournament = require('./tournament.js');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    process.exit(1);
  }
}

console.log('=== Battle of the Laws: Physics & Fairness Audit ===');

// 1. Dataset integrity & exact stat balance
assert(Data.SCIENTISTS.length === 25, 'Expected exactly 25 scientists');
const clanCounts = {};
for (const sci of Data.SCIENTISTS) {
  const sum = sci.attack_output + sci.defense_rating + sci.energy_efficiency + sci.hax_counter;
  assert(sum === Data.CONSTANTS.STAT_BUDGET_SUM, `Stat sum mismatch for ${sci.name}: ${sum}`);
  clanCounts[sci.clan] = (clanCounts[sci.clan] || 0) + 1;
}
for (const clanId of Object.keys(Data.CLANS)) {
  assert(clanCounts[clanId] === 5, `Clan ${clanId} expected 5 scientists, got ${clanCounts[clanId]}`);
}
console.log('[PASS] 25 scientists across 5 clans; every scientist sums strictly to 310 stat points.');

// 2. Clan counter matrix antisymmetry & zero-sum
const clanIds = Object.keys(Data.CLANS);
for (const a of clanIds) {
  let rowSum = 0;
  for (const b of clanIds) {
    const ab = Data.CLAN_COUNTER_MATRIX[a][b];
    const ba = Data.CLAN_COUNTER_MATRIX[b][a];
    assert(Math.abs(ab + ba) < 1e-9, `Matrix not antisymmetric for ${a}/${b}`);
    rowSum += ab;
  }
  assert(Math.abs(rowSum) < 1e-9, `Row ${a} not zero-sum: ${rowSum}`);
}
console.log('[PASS] 5-clan counter matrix is strictly antisymmetric and zero-sum.');

// 3. Monte Carlo 200-seed objective conservation, determinism, and fairness check
const RUNS = 200;
const clanWins = { gravity: 0, quantum: 0, em: 0, thermo: 0, math: 0 };
const uniqueChampions = new Set();
const winCauses = {};
let totalConservationViolations = 0;
let totalLoopholes = 0;

const deterministicA = Tournament.runTournament(202604);
const deterministicB = Tournament.runTournament(202604);
assert(
  deterministicA.champion.id === deterministicB.champion.id &&
    deterministicA.scars.length === deterministicB.scars.length,
  'Same seed did not produce identical deterministic output'
);

for (let i = 0; i < RUNS; i++) {
  const sim = Tournament.runTournament(10000 + i * 37);
  assert(sim.prelim.survivors.length === 8, `Seed ${sim.seed}: expected 8 survivors`);
  assert(sim.bracket.quarterFinals.length === 4, 'Expected 4 QFs');
  assert(sim.bracket.semiFinals.length === 2, 'Expected 2 SFs');
  assert(Boolean(sim.bracket.grandFinal.winnerId), 'Expected Final winner');
  assert(sim.scars.some((s) => s.stageIndex === 1), 'Missing Stage 1 scars');
  assert(sim.scars.some((s) => s.stageIndex === 2), 'Missing Stage 2 scars');
  assert(sim.scars.some((s) => s.stageIndex === 3), 'Missing Stage 3 scars');
  assert(sim.scars.some((s) => s.stageIndex === 4 && s.isChampionFinisher), 'Missing Stage 4 finisher scar');

  totalConservationViolations += sim.audit.conservationViolations;
  totalLoopholes += sim.audit.totalLoopholesTriggered;
  clanWins[sim.champion.clan] += 1;
  uniqueChampions.add(sim.champion.name);
  for (const [k, v] of Object.entries(sim.audit.eliminationMethods)) {
    winCauses[k] = (winCauses[k] || 0) + v;
  }
}

assert(totalConservationViolations === 0, `Conservation violations detected: ${totalConservationViolations}`);
console.log(`[PASS] ${RUNS} tournaments verified: 0 energy conservation violations, ${totalLoopholes} loopholes triggered.`);
console.log('Clan Champion Distribution (200 seeds):', clanWins);
console.log(`Distinct Scientists Crowned Champion: ${uniqueChampions.size}/25`);
console.log('Elimination Mechanism Breakdown:', winCauses);

for (const clanId of clanIds) {
  assert(clanWins[clanId] > 0, `Bias warning: clan ${clanId} won 0 times in ${RUNS} seeds`);
}
console.log('[PASS] All 5 clans produce Champions across Monte Carlo seeds (no hardcoded winner bias).');
