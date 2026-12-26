#!/usr/bin/env node
'use strict';

const Tournament = require('./tournament.js');

const args = process.argv.slice(2);
const seedIdx = args.indexOf('--seed');
const asJson = args.indexOf('--json') !== -1;
const seed = seedIdx !== -1 && args[seedIdx + 1] ? Number(args[seedIdx + 1]) : undefined;

const sim = Tournament.runTournament(seed);

if (asJson) {
  console.log(JSON.stringify(sim, null, 2));
  process.exit(0);
}

console.log('========================================================================');
console.log(`BATTLE OF THE LAWS // Seed #${sim.seed}`);
console.log('Arena: Closed Solar System (50 AU) | Energy Budget: 2.97e40 J (10,000 EP)');
console.log('========================================================================');
console.log(`Stage 1 Preliminary Battle Royale: resolved in ${sim.prelim.ticks} ticks`);
console.log('Top 8 Survivors:');
sim.prelim.survivors.forEach((s) => {
  console.log(
    `  #${s.seed} ${s.sci.name.padEnd(22)} | ${s.sci.clan.toUpperCase().padEnd(7)} | ${Math.round(s.prelimRemainingEP).toString().padStart(5)} EP | ${s.prelimEliminations} KOs`
  );
});

console.log('\nStage 2 Knockout Bracket (10,000 EP Reset per Match):');
sim.bracket.allMatches.forEach((m) => {
  console.log(`  [${m.id}] ${m.fighterA.name} vs ${m.fighterB.name} -> Winner: ${m.winnerName} (${m.winCause}, ${m.marginText})`);
});

console.log('\nUltimate Champion:');
console.log(`  ${sim.champion.name} (${sim.champion.clanName})`);
console.log(`  Formula: ${sim.champion.signature_formula}`);
console.log(`  Total Eliminations: ${sim.champion.totalEliminations} | Mean Eff: ${sim.champion.meanConversionEfficiency}% | Final EP: ${Math.round(sim.champion.finalMatchRemainingEP)} EP`);
console.log(`  Audit: ${sim.audit.conservationViolations} conservation violations | ${sim.audit.totalLoopholesTriggered} loopholes | ${sim.scars.length} arena scars`);
