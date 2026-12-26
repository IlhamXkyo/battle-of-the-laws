(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./scientists.js'), require('./physics.js'));
  } else {
    root.BattleOfLaws = root.BattleOfLaws || {};
    root.BattleOfLaws.Tournament = factory(root.BattleOfLaws.Data, root.BattleOfLaws.Physics);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Data, Physics) {
  'use strict';

  const C = Data.CONSTANTS;

  function shuffle(array, rng) {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function makeFighterState(sci, slotNumber, x, y) {
    return {
      sci: sci,
      slotNumber: slotNumber,
      x: x,
      y: y,
      radiusAU: Math.hypot(x, y),
      ep: C.BASE_EP,
      immobilize: 0,
      immobilizeReason: null,
      alive: true,
      eliminatedTick: null,
      eliminatedBy: null,
      eliminationCause: null,
      eliminations: 0,
      loopholesTriggered: 0,
      totalSpentEP: 0,
      totalWasteEP: 0,
      totalDamageDealt: 0
    };
  }

  function createScar(params) {
    return {
      id: params.id,
      stage: params.stage,
      stageIndex: params.stageIndex,
      roundLabel: params.roundLabel,
      tick: params.tick,
      x: Physics.round2(params.x),
      y: Physics.round2(params.y),
      targetX: params.targetX !== undefined ? Physics.round2(params.targetX) : Physics.round2(params.x),
      targetY: params.targetY !== undefined ? Physics.round2(params.targetY) : Physics.round2(params.y),
      radius: Physics.round2(params.radius),
      intensity: Physics.round2(params.intensity),
      clan: params.clan,
      scientistId: params.scientistId,
      scientistName: params.scientistName,
      targetName: params.targetName,
      formula: params.formula,
      skill: params.skill,
      loopholeName: params.loopholeName || null,
      loopholeEquation: params.loopholeEquation || null,
      energyEP: Physics.round2(params.energyEP),
      energyJoules: Physics.formatJoules(Physics.epToJoules(params.energyEP)),
      outcome: params.outcome,
      isChampionFinisher: Boolean(params.isChampionFinisher),
      seedAngle: params.seedAngle || 0
    };
  }

  function runPreliminaryBattleRoyale(rng, audit) {
    const ordered = shuffle(Data.SCIENTISTS, rng);
    const fighters = ordered.map(function (sci, idx) {
      // Distribute across 5 concentric orbital rings inside the 50 AU Solar System with jitter.
      const ring = idx % 5;
      const baseR = 8 + ring * 7.2 + (rng() - 0.5) * 4.2;
      const angle = (idx / ordered.length) * Math.PI * 2 + (rng() - 0.5) * 0.42;
      const x = Math.cos(angle) * baseR;
      const y = Math.sin(angle) * baseR;
      return makeFighterState(sci, idx + 1, x, y);
    });

    const scars = [];
    const eliminationLog = [];
    const keyEvents = [];
    let scarSeq = 1;
    let tick = 0;

    while (fighters.filter(function (f) { return f.alive; }).length > 8 && tick < 95) {
      tick += 1;
      const active = fighters.filter(function (f) { return f.alive; });

      // Orbital drift + preference seeking toward optimal engagement range.
      for (let i = 0; i < active.length; i++) {
        const f = active[i];
        const ang = Math.atan2(f.y, f.x) + (0.09 + rng() * 0.08) * (i % 2 === 0 ? 1 : -1);
        const targetR = Physics.clamp(
          f.radiusAU + (f.sci.preferredRangeAU - f.radiusAU) * 0.14 + (rng() - 0.5) * 2.2,
          4,
          44
        );
        f.radiusAU = targetR;
        f.x = Math.cos(ang) * targetR;
        f.y = Math.sin(ang) * targetR;
      }

      // Greedy nearest-neighbor simultaneous pairing so proximity governs who clashes.
      const unpaired = shuffle(active, rng);
      const pairs = [];
      const used = {};
      for (let i = 0; i < unpaired.length; i++) {
        const a = unpaired[i];
        if (used[a.sci.id]) continue;
        let bestTarget = null;
        let bestDist = Infinity;
        for (let j = 0; j < unpaired.length; j++) {
          const b = unpaired[j];
          if (a === b || used[b.sci.id]) continue;
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < bestDist) {
            bestDist = d;
            bestTarget = b;
          }
        }
        if (bestTarget) {
          used[a.sci.id] = true;
          used[bestTarget.sci.id] = true;
          pairs.push({ a: a, b: bestTarget, dist: bestDist });
        }
      }

      const tickElimCandidates = [];

      for (let p = 0; p < pairs.length; p++) {
        const pair = pairs[p];
        const res = Physics.resolveExchange(pair.a, pair.b, {
          distanceAU: Math.max(3, pair.dist),
          mode: 'royale',
          turn: tick
        }, rng);

        if (!res.conservationOk) audit.conservationViolations += 1;
        audit.totalExchanges += 1;
        audit.totalEnergyConvertedEP += res.a.spent + res.b.spent;
        audit.totalWasteEntropyEP += res.a.wasteHeat + res.b.wasteHeat;

        if (res.a.loophole) {
          pair.a.loopholesTriggered += 1;
          audit.totalLoopholesTriggered += 1;
        }
        if (res.b.loophole) {
          pair.b.loopholesTriggered += 1;
          audit.totalLoopholesTriggered += 1;
        }

        // Record notable loophole scars during Preliminary clashes.
        if (res.a.loophole && (tick % 2 === 0 || res.b.status.eliminated)) {
          scars.push(createScar({
            id: 'scar-p-' + (scarSeq++),
            stage: 'prelim',
            stageIndex: 1,
            roundLabel: 'Preliminary Battle Royale (Tick ' + tick + ')',
            tick: tick,
            x: pair.b.x,
            y: pair.b.y,
            targetX: pair.a.x,
            targetY: pair.a.y,
            radius: 3.4 + Math.min(4.2, res.a.spent / 380),
            intensity: res.b.status.eliminated ? 0.88 : 0.56,
            clan: pair.a.sci.clan,
            scientistId: pair.a.sci.id,
            scientistName: pair.a.sci.name,
            targetName: pair.b.sci.name,
            formula: pair.a.sci.signature_formula,
            skill: pair.a.sci.signature_skill,
            loopholeName: res.a.loophole.name,
            loopholeEquation: res.a.loophole.equation,
            energyEP: res.a.spent,
            outcome: res.b.status.eliminated ? 'ELIMINATION' : 'LOOPHOLE_TRIGGER',
            seedAngle: rng() * Math.PI * 2
          }));
        } else if (res.b.loophole && (tick % 2 === 1 || res.a.status.eliminated)) {
          scars.push(createScar({
            id: 'scar-p-' + (scarSeq++),
            stage: 'prelim',
            stageIndex: 1,
            roundLabel: 'Preliminary Battle Royale (Tick ' + tick + ')',
            tick: tick,
            x: pair.a.x,
            y: pair.a.y,
            targetX: pair.b.x,
            targetY: pair.b.y,
            radius: 3.4 + Math.min(4.2, res.b.spent / 380),
            intensity: res.a.status.eliminated ? 0.88 : 0.56,
            clan: pair.b.sci.clan,
            scientistId: pair.b.sci.id,
            scientistName: pair.b.sci.name,
            targetName: pair.a.sci.name,
            formula: pair.b.sci.signature_formula,
            skill: pair.b.sci.signature_skill,
            loopholeName: res.b.loophole.name,
            loopholeEquation: res.b.loophole.equation,
            energyEP: res.b.spent,
            outcome: res.a.status.eliminated ? 'ELIMINATION' : 'LOOPHOLE_TRIGGER',
            seedAngle: rng() * Math.PI * 2
          }));
        }

        if (res.a.status.eliminated) {
          tickElimCandidates.push({
            victim: pair.a,
            killer: pair.b,
            cause: res.a.status.cause,
            score: res.a.rawNextEp - pair.a.immobilize * 12 - Math.max(0, pair.a.radiusAU - 50) * 100,
            loophole: res.b.loophole,
            energyEP: res.b.spent,
            res: res
          });
        }
        if (res.b.status.eliminated) {
          tickElimCandidates.push({
            victim: pair.b,
            killer: pair.a,
            cause: res.b.status.cause,
            score: res.b.rawNextEp - pair.b.immobilize * 12 - Math.max(0, pair.b.radiusAU - 50) * 100,
            loophole: res.a.loophole,
            energyEP: res.a.spent,
            res: res
          });
        }
      }

      // Resolve eliminations while strictly stopping at Top 8 survivors.
      if (tickElimCandidates.length > 0) {
        tickElimCandidates.sort(function (x, y) {
          return x.score - y.score;
        });
        let aliveCount = fighters.filter(function (f) { return f.alive; }).length;
        for (let k = 0; k < tickElimCandidates.length; k++) {
          const ev = tickElimCandidates[k];
          if (aliveCount <= 8) {
            // Cut-off reached cleanly at Top 8: survivor barely endures on tick boundary.
            if (ev.victim.ep <= 0) ev.victim.ep = 12;
            if (ev.victim.immobilize >= 100) ev.victim.immobilize = 95;
            if (ev.victim.radiusAU > C.ARENA_RADIUS_AU) ev.victim.radiusAU = 49.4;
            continue;
          }
          ev.victim.alive = false;
          ev.victim.eliminatedTick = tick;
          ev.victim.eliminatedBy = ev.killer.sci.name;
          ev.victim.eliminationCause = ev.cause;
          ev.killer.eliminations += 1;
          aliveCount -= 1;

          audit.eliminationMethods[ev.cause] = (audit.eliminationMethods[ev.cause] || 0) + 1;

          const elimRecord = {
            order: eliminationLog.length + 1,
            tick: tick,
            victimId: ev.victim.sci.id,
            victimName: ev.victim.sci.name,
            victimClan: ev.victim.sci.clan,
            killerId: ev.killer.sci.id,
            killerName: ev.killer.sci.name,
            killerClan: ev.killer.sci.clan,
            killerFormula: ev.killer.sci.signature_formula,
            cause: ev.cause,
            loophole: ev.loophole ? ev.loophole.name : null,
            coordsAU: { x: Physics.round2(ev.victim.x), y: Physics.round2(ev.victim.y) }
          };
          eliminationLog.push(elimRecord);
          keyEvents.push(elimRecord);

          // Every Preliminary elimination permanently scars the White Void Arena.
          scars.push(createScar({
            id: 'scar-pe-' + (scarSeq++),
            stage: 'prelim',
            stageIndex: 1,
            roundLabel: 'Preliminary Elimination #' + elimRecord.order + ' (Tick ' + tick + ')',
            tick: tick,
            x: ev.victim.x,
            y: ev.victim.y,
            targetX: ev.killer.x,
            targetY: ev.killer.y,
            radius: 4.8 + Math.min(3.5, ev.energyEP / 420),
            intensity: 0.90,
            clan: ev.killer.sci.clan,
            scientistId: ev.killer.sci.id,
            scientistName: ev.killer.sci.name,
            targetName: ev.victim.sci.name,
            formula: ev.killer.sci.signature_formula,
            skill: ev.killer.sci.signature_skill,
            loopholeName: ev.loophole ? ev.loophole.name : ev.cause,
            loopholeEquation: ev.loophole ? ev.loophole.equation : ev.killer.sci.signature_formula,
            energyEP: ev.energyEP,
            outcome: 'ELIMINATION',
            seedAngle: rng() * Math.PI * 2
          }));
        }
      }
    }

    // Safety fallback if battle ever hit max ticks with > 8 alive: rank strictly by remaining EP.
    const stillAlive = fighters.filter(function (f) { return f.alive; });
    if (stillAlive.length > 8) {
      stillAlive.sort(function (a, b) {
        return b.ep - a.ep;
      });
      for (let i = 8; i < stillAlive.length; i++) {
        stillAlive[i].alive = false;
        stillAlive[i].eliminatedTick = tick;
        stillAlive[i].eliminatedBy = 'Arena Decay Cutoff';
        stillAlive[i].eliminationCause = 'Energy Depletion (Cutoff)';
        eliminationLog.push({
          order: eliminationLog.length + 1,
          tick: tick,
          victimId: stillAlive[i].sci.id,
          victimName: stillAlive[i].sci.name,
          victimClan: stillAlive[i].sci.clan,
          killerId: null,
          killerName: 'Solar System Decay',
          killerClan: 'thermo',
          killerFormula: 'ΔS ≥ 0',
          cause: 'Energy Depletion (Cutoff)',
          loophole: null,
          coordsAU: { x: Physics.round2(stillAlive[i].x), y: Physics.round2(stillAlive[i].y) }
        });
      }
    }

    const survivors = fighters
      .filter(function (f) { return f.alive; })
      .sort(function (a, b) {
        if (b.ep !== a.ep) return b.ep - a.ep;
        return b.eliminations - a.eliminations;
      });

    const rosterResults = fighters
      .map(function (f) {
        const seedRank = survivors.indexOf(f);
        return {
          id: f.sci.id,
          slotNumber: f.slotNumber,
          qualified: f.alive,
          seed: seedRank !== -1 ? seedRank + 1 : null,
          remainingEP: Physics.round2(f.ep),
          remainingJoules: Physics.formatJoules(Physics.epToJoules(f.ep)),
          eliminations: f.eliminations,
          loopholesTriggered: f.loopholesTriggered,
          immobilize: Physics.round2(f.immobilize),
          finalRadiusAU: Physics.round2(f.radiusAU),
          eliminatedTick: f.eliminatedTick,
          eliminatedBy: f.eliminatedBy,
          eliminationCause: f.eliminationCause,
          startCoordsAU: { x: Physics.round2(f.x), y: Physics.round2(f.y) }
        };
      })
      .sort(function (a, b) {
        if (a.qualified !== b.qualified) return a.qualified ? -1 : 1;
        if (a.qualified) return a.seed - b.seed;
        return (b.eliminatedTick || 0) - (a.eliminatedTick || 0);
      });

    return {
      ticks: tick,
      survivors: survivors.map(function (f, idx) {
        return {
          seed: idx + 1,
          sci: f.sci,
          prelimRemainingEP: Physics.round2(f.ep),
          prelimEliminations: f.eliminations,
          prelimLoopholes: f.loopholesTriggered
        };
      }),
      rosterResults: rosterResults,
      eliminationLog: eliminationLog,
      scars: scars
    };
  }

  function buildMatchSummary(winner, loser, winCause, marginText, decisiveLoophole, clanNote, turns) {
    const s1 =
      winner.sci.name +
      ' defeated ' +
      loser.sci.name +
      ' in ' +
      turns +
      ' physics turns via ' +
      winCause +
      ' (' +
      marginText +
      '), deploying ' +
      winner.sci.signature_formula +
      '.';
    const s2 = decisiveLoophole
      ? 'The decisive turn exploited ' +
        decisiveLoophole.name +
        ' (' +
        decisiveLoophole.equation +
        '): ' +
        decisiveLoophole.mathDetail
      : clanNote ||
        'Sustained conversion efficiency (' +
          Math.round(winner.avgEta * 100) +
          '% mean work conversion) preserved Mercury energy while exhausting ' +
          loser.sci.shortName +
          "'s shielding.";
    const s3 =
      'Energy conservation held across all exchanges (' +
      Math.round(winner.totalSpentEP) +
      ' EP converted vs ' +
      Math.round(loser.totalSpentEP) +
      ' EP by ' +
      loser.sci.shortName +
      ').';
    return s1 + ' ' + s2 + ' ' + s3;
  }

  function runKnockoutMatch(matchId, stage, stageIndex, roundLabel, entryA, entryB, arenaAnchor, rng, audit) {
    // Full Mercury Energy reset (10,000 EP) for every 1v1 knockout match.
    const startDist = Physics.clamp(
      (entryA.sci.preferredRangeAU + entryB.sci.preferredRangeAU) * 0.52 + (rng() - 0.5) * 8,
      7,
      34
    );
    const angle = rng() * Math.PI * 2;
    const fA = makeFighterState(entryA.sci, entryA.seed, arenaAnchor.x + Math.cos(angle) * 6, arenaAnchor.y + Math.sin(angle) * 6);
    const fB = makeFighterState(entryB.sci, entryB.seed, arenaAnchor.x - Math.cos(angle) * 6, arenaAnchor.y - Math.sin(angle) * 6);
    fA.radiusAU = 18 + rng() * 14;
    fB.radiusAU = 18 + rng() * 14;

    const turns = [];
    const matchScars = [];
    let currentDist = startDist;
    let turn = 0;
    let winner = null;
    let loser = null;
    let winCause = null;
    let etaSumA = 0;
    let etaSumB = 0;
    let decisiveLoophole = null;
    let decisiveActorId = null;

    while (turn < 40 && !winner) {
      turn += 1;
      // Combatants pull distance slightly toward their preferred engagement range based on efficiency.
      const pullA = (fA.sci.preferredRangeAU - currentDist) * 0.14;
      const pullB = (fB.sci.preferredRangeAU - currentDist) * 0.14;
      currentDist = Physics.clamp(currentDist + (pullA + pullB) * 0.5 + (rng() - 0.5) * 3.2, 3.5, 42);

      const ex = Physics.resolveExchange(fA, fB, {
        distanceAU: currentDist,
        mode: 'duel',
        turn: turn
      }, rng);

      if (!ex.conservationOk) audit.conservationViolations += 1;
      audit.totalExchanges += 1;
      audit.totalEnergyConvertedEP += ex.a.spent + ex.b.spent;
      audit.totalWasteEntropyEP += ex.a.wasteHeat + ex.b.wasteHeat;
      etaSumA += ex.a.eta;
      etaSumB += ex.b.eta;

      if (ex.a.loophole) {
        fA.loopholesTriggered += 1;
        audit.totalLoopholesTriggered += 1;
        if (!decisiveLoophole || ex.a.damageDealt >= ex.b.damageDealt) {
          decisiveLoophole = ex.a.loophole;
          decisiveActorId = fA.sci.id;
        }
      }
      if (ex.b.loophole) {
        fB.loopholesTriggered += 1;
        audit.totalLoopholesTriggered += 1;
        if (!decisiveLoophole || ex.b.damageDealt > ex.a.damageDealt) {
          decisiveLoophole = ex.b.loophole;
          decisiveActorId = fB.sci.id;
        }
      }

      turns.push(ex);

      // Generate localized high-intensity scars inside this match's Solar System sector.
      if (ex.a.loophole || ex.b.loophole || turn === 1) {
        const dominant = ex.a.damageDealt >= ex.b.damageDealt ? fA : fB;
        const victim = dominant === fA ? fB : fA;
        const domEx = dominant === fA ? ex.a : ex.b;
        const spread = stageIndex === 4 ? 11 : stageIndex === 3 ? 9 : 7.5;
        const sx = Physics.clamp(arenaAnchor.x + (rng() - 0.5) * spread, -42, 42);
        const sy = Physics.clamp(arenaAnchor.y + (rng() - 0.5) * spread, -42, 42);
        matchScars.push(createScar({
          id: 'scar-' + matchId + '-t' + turn,
          stage: stage,
          stageIndex: stageIndex,
          roundLabel: roundLabel + ' (Turn ' + turn + ')',
          tick: turn,
          x: sx,
          y: sy,
          targetX: sx + (rng() - 0.5) * 9,
          targetY: sy + (rng() - 0.5) * 9,
          radius: (stageIndex === 4 ? 7.8 : stageIndex === 3 ? 6.4 : 5.2) + Math.min(4, domEx.spent / 500),
          intensity: stageIndex === 4 ? 0.94 : 0.78,
          clan: dominant.sci.clan,
          scientistId: dominant.sci.id,
          scientistName: dominant.sci.name,
          targetName: victim.sci.name,
          formula: dominant.sci.signature_formula,
          skill: dominant.sci.signature_skill,
          loopholeName: domEx.loophole ? domEx.loophole.name : 'Direct Formula Clash',
          loopholeEquation: domEx.loophole ? domEx.loophole.equation : dominant.sci.signature_formula,
          energyEP: domEx.spent,
          outcome: domEx.loophole ? 'LOOPHOLE_TRIGGER' : 'CLASH',
          seedAngle: rng() * Math.PI * 2
        }));
      }

      if (ex.a.status.eliminated && ex.b.status.eliminated) {
        // Simultaneous mutual elimination: decide objectively by remaining physical margin before zero-clamp.
        const scoreA = ex.a.rawNextEp - fA.immobilize * 10 - Math.max(0, fA.radiusAU - 50) * 120;
        const scoreB = ex.b.rawNextEp - fB.immobilize * 10 - Math.max(0, fB.radiusAU - 50) * 120;
        if (scoreA >= scoreB) {
          winner = fA;
          loser = fB;
          winCause = ex.b.status.cause;
          fA.ep = Math.max(15, fA.ep);
        } else {
          winner = fB;
          loser = fA;
          winCause = ex.a.status.cause;
          fB.ep = Math.max(15, fB.ep);
        }
      } else if (ex.b.status.eliminated) {
        winner = fA;
        loser = fB;
        winCause = ex.b.status.cause;
      } else if (ex.a.status.eliminated) {
        winner = fB;
        loser = fA;
        winCause = ex.a.status.cause;
      }
    }

    if (!winner) {
      if (fA.ep >= fB.ep) {
        winner = fA;
        loser = fB;
      } else {
        winner = fB;
        loser = fA;
      }
      winCause = 'Energy Conservation Advantage';
    }

    audit.eliminationMethods[winCause] = (audit.eliminationMethods[winCause] || 0) + 1;

    winner.avgEta = (winner === fA ? etaSumA : etaSumB) / Math.max(1, turn);
    loser.avgEta = (loser === fA ? etaSumA : etaSumB) / Math.max(1, turn);

    // Pick winner's most impactful loophole if available.
    let winnerLoophole = decisiveActorId === winner.sci.id ? decisiveLoophole : null;
    if (!winnerLoophole) {
      for (let t = turns.length - 1; t >= 0; t--) {
        const side = winner === fA ? turns[t].a : turns[t].b;
        if (side.loophole) {
          winnerLoophole = side.loophole;
          break;
        }
      }
    }

    const clanKey = winner.sci.clan + '>' + loser.sci.clan;
    const clanNote = Data.CLAN_COUNTER_REASONS[clanKey] || null;
    const clanDelta = Data.CLAN_COUNTER_MATRIX[winner.sci.clan][loser.sci.clan];

    const marginText =
      winCause.indexOf('Ejection') !== -1
        ? 'ejected at ' + loser.radiusAU.toFixed(1) + ' AU; ' + Math.round(winner.ep) + ' EP left'
        : winCause.indexOf('Immobilization') !== -1
          ? '100% lock; ' + Math.round(winner.ep) + ' EP left'
          : '+' + Math.round(winner.ep) + ' EP remaining';

    // Keep at most 4 scars per knockout match, always adding a dramatic decisive finishing scar.
    const keptScars = matchScars.slice(-3);
    const isFinal = stageIndex === 4;
    keptScars.push(createScar({
      id: 'scar-' + matchId + '-finish',
      stage: stage,
      stageIndex: stageIndex,
      roundLabel: isFinal ? 'Grand Final Decisive Strike (Turn ' + turn + ')' : roundLabel + ' Finish (Turn ' + turn + ')',
      tick: turn,
      x: isFinal ? arenaAnchor.x : Physics.clamp(arenaAnchor.x + (rng() - 0.5) * 4, -38, 38),
      y: isFinal ? arenaAnchor.y : Physics.clamp(arenaAnchor.y + (rng() - 0.5) * 4, -38, 38),
      targetX: arenaAnchor.x + Math.cos(angle) * (isFinal ? 16 : 9),
      targetY: arenaAnchor.y + Math.sin(angle) * (isFinal ? 16 : 9),
      radius: isFinal ? 16.5 : stageIndex === 3 ? 10.2 : 8.0,
      intensity: isFinal ? 1.0 : 0.92,
      clan: winner.sci.clan,
      scientistId: winner.sci.id,
      scientistName: winner.sci.name,
      targetName: loser.sci.name,
      formula: winner.sci.signature_formula,
      skill: winner.sci.signature_skill,
      loopholeName: winnerLoophole ? winnerLoophole.name : winCause,
      loopholeEquation: winnerLoophole ? winnerLoophole.equation : winner.sci.signature_formula,
      energyEP: turns[turns.length - 1][winner === fA ? 'a' : 'b'].spent,
      outcome: isFinal ? 'CHAMPION_FINISHER' : 'ELIMINATION',
      isChampionFinisher: isFinal,
      seedAngle: rng() * Math.PI * 2
    }));

    const summary = buildMatchSummary(winner, loser, winCause, marginText, winnerLoophole, clanNote, turn);

    return {
      id: matchId,
      stage: stage,
      stageIndex: stageIndex,
      roundLabel: roundLabel,
      turnsCount: turn,
      fighterA: {
        id: entryA.sci.id,
        seed: entryA.seed,
        name: entryA.sci.name,
        shortName: entryA.sci.shortName,
        clan: entryA.sci.clan,
        formula: entryA.sci.signature_formula,
        skill: entryA.sci.signature_skill,
        finalEP: Physics.round2(fA.ep),
        totalSpentEP: Physics.round2(fA.totalSpentEP),
        avgEta: Physics.round2((etaSumA / Math.max(1, turn)) * 100),
        loopholesTriggered: fA.loopholesTriggered,
        immobilize: Physics.round2(fA.immobilize),
        radiusAU: Physics.round2(fA.radiusAU)
      },
      fighterB: {
        id: entryB.sci.id,
        seed: entryB.seed,
        name: entryB.sci.name,
        shortName: entryB.sci.shortName,
        clan: entryB.sci.clan,
        formula: entryB.sci.signature_formula,
        skill: entryB.sci.signature_skill,
        finalEP: Physics.round2(fB.ep),
        totalSpentEP: Physics.round2(fB.totalSpentEP),
        avgEta: Physics.round2((etaSumB / Math.max(1, turn)) * 100),
        loopholesTriggered: fB.loopholesTriggered,
        immobilize: Physics.round2(fB.immobilize),
        radiusAU: Physics.round2(fB.radiusAU)
      },
      winnerId: winner.sci.id,
      winnerName: winner.sci.name,
      winnerClan: winner.sci.clan,
      loserId: loser.sci.id,
      loserName: loser.sci.name,
      winCause: winCause,
      marginText: marginText,
      clanDeltaPct: Math.round(clanDelta * 100),
      clanNote: clanNote || 'Symmetric clan matchup (0% baseline affinity delta).',
      decisiveLoophole: winnerLoophole,
      summary: summary,
      turns: turns,
      scars: keptScars,
      winnerEntry: {
        seed: winner === fA ? entryA.seed : entryB.seed,
        sci: winner.sci,
        prelimRemainingEP: winner === fA ? entryA.prelimRemainingEP : entryB.prelimRemainingEP,
        prelimEliminations: (winner === fA ? entryA.prelimEliminations : entryB.prelimEliminations) + 1,
        prelimLoopholes: (winner === fA ? entryA.prelimLoopholes : entryB.prelimLoopholes) + winner.loopholesTriggered
      }
    };
  }

  function runTournament(seedInput) {
    const seed =
      typeof seedInput === 'number' && Number.isFinite(seedInput)
        ? (Math.floor(Math.abs(seedInput)) >>> 0) || 1
        : Math.floor(Math.random() * 900000 + 100000);
    const rng = Physics.createRng(seed);

    const audit = {
      seed: seed,
      conservationViolations: 0,
      totalExchanges: 0,
      totalEnergyConvertedEP: 0,
      totalWasteEntropyEP: 0,
      totalLoopholesTriggered: 0,
      eliminationMethods: {}
    };

    const prelim = runPreliminaryBattleRoyale(rng, audit);
    const s = prelim.survivors;

    // World Cup seeding: 1v8, 4v5, 2v7, 3v6 across four quadrants of the Solar System arena.
    const qfPairs = [
      { id: 'QF-1', label: 'Quarter-Final 1', a: s[0], b: s[7], anchor: { x: -24, y: -18 } },
      { id: 'QF-2', label: 'Quarter-Final 2', a: s[3], b: s[4], anchor: { x: 24, y: -18 } },
      { id: 'QF-3', label: 'Quarter-Final 3', a: s[1], b: s[6], anchor: { x: -24, y: 18 } },
      { id: 'QF-4', label: 'Quarter-Final 4', a: s[2], b: s[5], anchor: { x: 24, y: 18 } }
    ];

    const quarterFinals = qfPairs.map(function (q) {
      return runKnockoutMatch(q.id, 'qf', 2, q.label, q.a, q.b, q.anchor, rng, audit);
    });

    const semiFinals = [
      runKnockoutMatch('SF-1', 'sf', 3, 'Semi-Final 1', quarterFinals[0].winnerEntry, quarterFinals[1].winnerEntry, { x: -13, y: 0 }, rng, audit),
      runKnockoutMatch('SF-2', 'sf', 3, 'Semi-Final 2', quarterFinals[2].winnerEntry, quarterFinals[3].winnerEntry, { x: 13, y: 0 }, rng, audit)
    ];

    const grandFinal = runKnockoutMatch(
      'FINAL',
      'final',
      4,
      'Grand Final',
      semiFinals[0].winnerEntry,
      semiFinals[1].winnerEntry,
      { x: 0, y: 0 },
      rng,
      audit
    );

    const allMatches = quarterFinals.concat(semiFinals).concat([grandFinal]);
    const matchById = {};
    allMatches.forEach(function (m) {
      matchById[m.id] = m;
    });

    const allScars = prelim.scars.slice();
    allMatches.forEach(function (m) {
      for (let i = 0; i < m.scars.length; i++) {
        allScars.push(m.scars[i]);
      }
    });

    // Aggregate champion lifetime stats across Prelim + 3 Knockout wins.
    const champId = grandFinal.winnerId;
    const champSci = Data.SCIENTISTS_BY_ID[champId];
    const champPrelim = prelim.rosterResults.find(function (r) { return r.id === champId; });
    let champKnockoutEffSum = 0;
    let champKnockoutCount = 0;
    let champLoopholes = champPrelim ? champPrelim.loopholesTriggered : 0;
    let champFinalEP = 0;

    allMatches.forEach(function (m) {
      if (m.fighterA.id === champId) {
        champKnockoutEffSum += m.fighterA.avgEta;
        champKnockoutCount += 1;
        champLoopholes += m.fighterA.loopholesTriggered;
        if (m.id === 'FINAL') champFinalEP = m.fighterA.finalEP;
      } else if (m.fighterB.id === champId) {
        champKnockoutEffSum += m.fighterB.avgEta;
        champKnockoutCount += 1;
        champLoopholes += m.fighterB.loopholesTriggered;
        if (m.id === 'FINAL') champFinalEP = m.fighterB.finalEP;
      }
    });

    const champion = {
      id: champSci.id,
      name: champSci.name,
      era: champSci.era,
      clan: champSci.clan,
      clanName: Data.CLANS[champSci.clan].name,
      signature_formula: champSci.signature_formula,
      signature_skill: champSci.signature_skill,
      wiki_query: champSci.wiki_query,
      initials: champSci.initials,
      totalEliminations: (champPrelim ? champPrelim.eliminations : 0) + 3,
      prelimEliminations: champPrelim ? champPrelim.eliminations : 0,
      loopholesExploited: champLoopholes,
      meanConversionEfficiency: Physics.round2(champKnockoutEffSum / Math.max(1, champKnockoutCount)),
      finalMatchRemainingEP: champFinalEP,
      finalMatchRemainingJoules: Physics.formatJoules(Physics.epToJoules(champFinalEP)),
      finalWinCause: grandFinal.winCause,
      finalSummary: grandFinal.summary
    };

    audit.totalEnergyConvertedEP = Physics.round2(audit.totalEnergyConvertedEP);
    audit.totalWasteEntropyEP = Physics.round2(audit.totalWasteEntropyEP);
    audit.totalEnergyConvertedJoules = Physics.formatJoules(Physics.epToJoules(audit.totalEnergyConvertedEP));

    return {
      seed: seed,
      constants: C,
      prelim: prelim,
      bracket: {
        quarterFinals: quarterFinals,
        semiFinals: semiFinals,
        grandFinal: grandFinal,
        allMatches: allMatches,
        matchById: matchById
      },
      champion: champion,
      scars: allScars,
      audit: audit
    };
  }

  return {
    runTournament: runTournament
  };
});
