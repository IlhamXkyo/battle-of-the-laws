(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./scientists.js'));
  } else {
    root.BattleOfLaws = root.BattleOfLaws || {};
    root.BattleOfLaws.Physics = factory(root.BattleOfLaws.Data);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Data) {
  'use strict';

  const C = Data.CONSTANTS;

  function createRng(seed) {
    let s = (seed >>> 0) || 1;
    return function next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function round2(val) {
    return Math.round(val * 100) / 100;
  }

  function epToJoules(ep) {
    return ep * C.JOULES_PER_EP;
  }

  function formatJoules(joules) {
    if (!Number.isFinite(joules) || joules <= 0) return '0.00e0 J';
    const exp = Math.floor(Math.log10(joules));
    const mantissa = joules / Math.pow(10, exp);
    return mantissa.toFixed(2) + 'x10^' + exp + ' J';
  }

  function computeRangeEfficiency(clan, distanceAU) {
    if (clan === 'em') {
      // Poynting flux S = |E x B|/mu0 scales strongly at short range (< 14 AU)
      if (distanceAU <= 12) return 1.11 - (distanceAU / 12) * 0.04;
      return clamp(1.04 - (distanceAU - 12) * 0.0045, 0.90, 1.07);
    }
    if (clan === 'gravity') {
      // Gravitational wells maintain tidal leverage across large orbital baselines
      if (distanceAU >= 18) return clamp(1.03 + ((distanceAU - 18) / 32) * 0.07, 1.0, 1.10);
      return clamp(0.93 + (distanceAU / 18) * 0.09, 0.93, 1.02);
    }
    if (clan === 'quantum') {
      // Coherence peaks at intermediate separation before long-baseline decoherence
      const delta = Math.abs(distanceAU - 16);
      return clamp(1.06 - delta * 0.0038, 0.94, 1.06);
    }
    if (clan === 'thermo') {
      // Entropy gradients steepen in dense local thermal exchange zones
      return clamp(1.07 - Math.abs(distanceAU - 14) * 0.0035, 0.95, 1.07);
    }
    // Math: scale-invariant structural optimization with mild stability bonus
    return clamp(1.03 - Math.abs(distanceAU - 20) * 0.0018, 0.97, 1.03);
  }

  function computeConversionEfficiency(scientist, distanceAU) {
    // Second Law bound: no formula can reach eta >= 1.00 (no perpetual motion).
    const baseEta = 0.76 + ((scientist.energy_efficiency - 77.5) / 100) * 0.32;
    const rangeFactor = computeRangeEfficiency(scientist.clan, distanceAU);
    return clamp(baseEta * (0.96 + (rangeFactor - 1) * 0.45), 0.66, 0.90);
  }

  function allocateMercuryEnergy(fighter, opponent, distanceAU, mode, rng) {
    const sci = fighter.sci;
    const ep = fighter.ep;
    if (ep <= 0) {
      return {
        spent: 0,
        attackEP: 0,
        defenseEP: 0,
        arenaEP: 0,
        eta: 0.72,
        usefulAttackWork: 0,
        usefulDefenseWork: 0,
        usefulArenaWork: 0,
        wasteHeat: 0,
        rangeFactor: 1,
        arenaStress: 0,
        realityClamped: false
      };
    }

    // Balanced spend pacing so high attack_output increases force-per-EP rather than self-draining.
    const baseFraction = mode === 'duel' ? 0.14 : 0.115;
    const aggressionBias = ((sci.attack_output - 77.5) / 100) * 0.04;
    const conservationBias = ((sci.energy_efficiency - 77.5) / 100) * -0.04;
    const desperationFactor = ep < 2000 ? 0.14 : 0;
    const noise = (rng() - 0.5) * 0.024;

    const spendFraction = clamp(baseFraction + aggressionBias + conservationBias + desperationFactor + noise, 0.095, 0.24);
    let totalSpent = Math.min(ep, Math.max(Math.min(ep, 260), ep * spendFraction));

    // Split finite budget across Attack, Defense, and Local Arena Manipulation (strict sum = 1.0).
    let wAtk = 0.40 + ((sci.attack_output - 70) / 100) * 0.20;
    let wDef = 0.28 + ((sci.defense_rating - 70) / 100) * 0.18;
    let wArena = 0.18 + ((sci.hax_counter - 70) / 100) * 0.15;

    if (opponent.sci.attack_output > sci.defense_rating + 8) {
      wDef += 0.06;
    }
    if (fighter.immobilize >= 55 || fighter.radiusAU >= 39) {
      wArena += 0.10;
      wAtk -= 0.05;
    }

    const weightSum = wAtk + wDef + wArena;
    const attackEP = totalSpent * (wAtk / weightSum);
    const defenseEP = totalSpent * (wDef / weightSum);
    const arenaEP = totalSpent - attackEP - defenseEP;

    const eta = computeConversionEfficiency(sci, distanceAU);
    const rangeFactor = computeRangeEfficiency(sci.clan, distanceAU);

    const usefulAttackWork = attackEP * eta;
    const usefulDefenseWork = defenseEP * eta;
    const usefulArenaWork = arenaEP * eta;
    const wasteHeat = totalSpent - (usefulAttackWork + usefulDefenseWork + usefulArenaWork);

    const metricConcentration = (attackEP + arenaEP) / C.BASE_EP;
    const clanStressWeight = sci.clan === 'gravity' ? 1.15 : sci.clan === 'quantum' ? 1.06 : 0.94;
    const arenaStress = clamp(metricConcentration * clanStressWeight * (1 + (sci.attack_output / 120)), 0, 1.05);

    let realityClamped = false;
    let effectiveAttackWork = usefulAttackWork;
    let extraWaste = 0;
    if (arenaStress > 0.94) {
      realityClamped = true;
      const excess = effectiveAttackWork * 0.22;
      effectiveAttackWork -= excess;
      extraWaste = excess;
    }

    return {
      spent: totalSpent,
      attackEP: attackEP,
      defenseEP: defenseEP,
      arenaEP: arenaEP,
      eta: eta,
      usefulAttackWork: effectiveAttackWork,
      usefulDefenseWork: usefulDefenseWork,
      usefulArenaWork: usefulArenaWork,
      wasteHeat: wasteHeat + extraWaste,
      rangeFactor: rangeFactor,
      arenaStress: arenaStress,
      realityClamped: realityClamped
    };
  }

  function hasTag(sci, tag) {
    return sci.tags.indexOf(tag) !== -1;
  }

  function evaluateLoophole(actor, target, actorAlloc, targetAlloc, distanceAU, turn, rng) {
    const a = actor.sci;
    const b = target.sci;
    const candidates = [];

    // 1. Hawking Horizon Evaporation vs concentrated Gravity / high-stress wells
    if (
      (hasTag(a, 'hawking_evaporation') || a.clan === 'quantum') &&
      (b.clan === 'gravity' || targetAlloc.arenaStress >= 0.44) &&
      targetAlloc.attackEP >= 460
    ) {
      const score = a.hax_counter * 0.92 + (a.id === 'hawking' ? 16 : 0) + (b.clan === 'gravity' ? 12 : 0);
      const rMeters = Math.max(1e9, distanceAU * C.AU_METERS);
      const evapRatio = clamp(0.18 + (a.hax_counter - 68) * 0.004, 0.18, 0.30);
      candidates.push({
        code: 'HAWKING_HORIZON_EVAPORATION',
        name: 'Hawking Horizon Evaporation',
        score: score,
        equation: 'P_H = ħc⁶ / (15360πG²M²)',
        mathDetail:
          'Converted ' +
          Math.round(evapRatio * 100) +
          '% of ' +
          b.shortName +
          "'s " +
          Math.round(targetAlloc.attackEP) +
          ' EP metric well at r=' +
          (rMeters / C.AU_METERS).toFixed(1) +
          ' AU into radiative backlash.',
        attackBoost: 1 + evapRatio * 0.50,
        shieldBypass: 0.16,
        mitigateRatio: evapRatio * 0.55,
        siphonFraction: 0,
        backlashFromTargetAttack: evapRatio * 0.34,
        immobilizeType: null,
        immobilizeGain: 0,
        knockbackAU: 0.8
      });
    }

    // 2. Carnot / Second-Law Entropy Waste Siphon vs genuine high waste-heat output (blocked by Quantum coherence)
    if (
      (hasTag(a, 'entropy_siphon') || a.clan === 'thermo') &&
      b.clan !== 'quantum' &&
      targetAlloc.wasteHeat >= 255
    ) {
      const th = 3000 + targetAlloc.spent * 2.2;
      const tc = 320 + Math.max(0, 100 - a.energy_efficiency) * 4;
      const carnotEta = clamp(1 - tc / th, 0.35, 0.72);
      const siphonRatio = clamp(carnotEta * 0.52, 0.22, 0.40);
      const score = a.energy_efficiency * 0.52 + a.hax_counter * 0.48 + (targetAlloc.wasteHeat / 14) + (a.id === 'carnot' ? 10 : 0);
      candidates.push({
        code: 'ENTROPY_WASTE_SIPHON',
        name: 'Carnot Waste-Heat Siphon',
        score: score,
        equation: 'η_C = 1 − T_c/T_h = ' + carnotEta.toFixed(2) + ', ΔE_rec ≤ η_C·Q_waste',
        mathDetail:
          'Harvested ' +
          Math.round(siphonRatio * 100) +
          '% of ' +
          b.shortName +
          "'s " +
          Math.round(targetAlloc.wasteHeat) +
          ' EP waste heat (T_h=' +
          Math.round(th) +
          ' K, T_c=' +
          Math.round(tc) +
          ' K) without violating energy conservation.',
        attackBoost: 1.06,
        shieldBypass: 0.08,
        mitigateRatio: 0.10,
        siphonFraction: siphonRatio,
        backlashFromTargetAttack: 0,
        immobilizeType: null,
        immobilizeGain: 0,
        knockbackAU: 0
      });
    }

    // 3. Heisenberg Uncertainty Evasion & Quantum Tunneling vs deterministic strikes
    if (
      (hasTag(a, 'uncertainty_evasion') || a.clan === 'quantum') &&
      (b.attack_output >= 74 || b.clan === 'thermo' || hasTag(b, 'deterministic'))
    ) {
      const evadeRatio = clamp(0.20 + (a.hax_counter - 70) * 0.0055, 0.19, 0.34);
      const tunnelBypass = clamp(0.22 + (a.hax_counter - 70) * 0.005, 0.20, 0.34);
      const score = a.hax_counter * 0.95 + (a.id === 'heisenberg' ? 12 : 0) + (b.clan === 'thermo' ? 10 : 0);
      candidates.push({
        code: 'HEISENBERG_UNCERTAINTY_EVASION',
        name: 'Uncertainty Evasion & Quantum Tunneling',
        score: score,
        equation: 'Δx·Δp ≥ ħ/2, T ≈ exp(−2κL) = ' + tunnelBypass.toFixed(2),
        mathDetail:
          'Delocalized phase-space coordinates to deflect ' +
          Math.round(evadeRatio * 100) +
          '% of ' +
          b.shortName +
          "'s strike while tunneling past " +
          Math.round(tunnelBypass * 100) +
          '% of classical shielding.',
        attackBoost: 1.12,
        shieldBypass: tunnelBypass,
        mitigateRatio: evadeRatio,
        siphonFraction: 0,
        backlashFromTargetAttack: 0,
        immobilizeType: null,
        immobilizeGain: 0,
        knockbackAU: 0
      });
    }

    // 4. Short-Range Poynting Flux Overdrive for EM clan (r <= 15 AU)
    if (a.clan === 'em' && distanceAU <= 15.5) {
      const fluxGain = clamp(0.18 + (15.5 - distanceAU) * 0.012, 0.18, 0.32);
      const score = a.attack_output * 0.55 + a.energy_efficiency * 0.45 + (16 - distanceAU) * 1.1;
      candidates.push({
        code: 'POYNTING_SHORT_RANGE_SURGE',
        name: 'Poynting Short-Range Flux Overdrive',
        score: score,
        equation: 'S = (1/μ₀)|E×B| ∝ 1/r² at r=' + distanceAU.toFixed(1) + ' AU',
        mathDetail:
          'Concentrated coherent electromagnetic flux at short range (' +
          distanceAU.toFixed(1) +
          ' AU), boosting net strike coupling by +' +
          Math.round(fluxGain * 100) +
          '% and bypassing 26% of static defense.',
        attackBoost: 1 + fluxGain,
        shieldBypass: 0.26,
        mitigateRatio: 0.14,
        siphonFraction: 0,
        backlashFromTargetAttack: 0,
        immobilizeType: null,
        immobilizeGain: 0,
        knockbackAU: 0.8
      });
    }

    // 5. Light-Speed Causal Lag Exploit vs Gravity / long-baseline attacks
    if (
      (hasTag(a, 'causal_lag') || a.clan === 'em') &&
      (b.clan === 'gravity' || distanceAU >= 13)
    ) {
      const lagSec = (distanceAU * C.AU_METERS) / C.SPEED_OF_LIGHT;
      const boost = clamp(0.18 + Math.min(lagSec, 15000) / 70000, 0.18, 0.33);
      const score = a.energy_efficiency * 0.5 + a.hax_counter * 0.5 + (b.clan === 'gravity' ? 16 : 2) + Math.min(10, distanceAU * 0.35);
      candidates.push({
        code: 'LIGHT_SPEED_CAUSAL_LAG',
        name: 'Relativistic Light-Cone Preemption',
        score: score,
        equation: 't_lag = r / c = ' + Math.round(lagSec) + ' s',
        mathDetail:
          'Exploited ' +
          Math.round(lagSec) +
          ' s field-propagation delay across ' +
          distanceAU.toFixed(1) +
          ' AU to land a phase-leading strike (+' +
          Math.round(boost * 100) +
          '% effective flux).',
        attackBoost: 1 + boost,
        shieldBypass: 0.20,
        mitigateRatio: 0.16,
        siphonFraction: 0,
        backlashFromTargetAttack: 0,
        immobilizeType: null,
        immobilizeGain: 0,
        knockbackAU: 0.9
      });
    }

    // 6. Faraday / Gauss Enclosure Nullification vs EM or high-flux radial strikes
    if (
      hasTag(a, 'faraday_cage') &&
      (b.clan === 'em' || targetAlloc.attackEP >= 560)
    ) {
      const groundRatio = clamp(0.22 + (a.defense_rating - 72) * 0.006, 0.20, 0.33);
      const score = a.defense_rating * 0.95 + (b.clan === 'em' ? 18 : 4);
      candidates.push({
        code: 'FARADAY_GAUSS_NULLIFICATION',
        name: 'Gauss-Faraday Flux Nullification',
        score: score,
        equation: '∮ E·dA = Q_enc / ε₀ → E_in = 0',
        mathDetail:
          'Grounded ' +
          Math.round(groundRatio * 100) +
          '% of incoming flux across a zero-field closed Gaussian shell.',
        attackBoost: 1.06,
        shieldBypass: 0.10,
        mitigateRatio: groundRatio,
        siphonFraction: 0,
        backlashFromTargetAttack: 0.14,
        immobilizeType: null,
        immobilizeGain: 0,
        knockbackAU: 0
      });
    }

    // 7. Noether Conservation Rebound vs heavy single-turn bursts
    if (
      (hasTag(a, 'noether_rebound') || a.clan === 'math') &&
      targetAlloc.attackEP >= 600
    ) {
      const reboundRatio = clamp(0.16 + (a.hax_counter - 70) * 0.0045, 0.15, 0.26);
      const score = a.hax_counter * 0.6 + a.defense_rating * 0.4 + (targetAlloc.attackEP / 75) + (a.id === 'noether' ? 10 : 0);
      candidates.push({
        code: 'NOETHER_CONSERVATION_REBOUND',
        name: 'Noether Symmetry Rebound',
        score: score,
        equation: '∂_μ J^μ = 0 → Δp_recoil = −Δp_in',
        mathDetail:
          'Enforced local translational symmetry against ' +
          b.shortName +
          "'s " +
          Math.round(targetAlloc.attackEP) +
          ' EP burst, reflecting ' +
          Math.round(reboundRatio * 100) +
          '% uncompensated momentum.',
        attackBoost: 1.05,
        shieldBypass: 0.10,
        mitigateRatio: reboundRatio * 0.62,
        siphonFraction: 0,
        backlashFromTargetAttack: reboundRatio * 0.40,
        immobilizeType: null,
        immobilizeGain: 0,
        knockbackAU: 1.0
      });
    }

    // 8. Planck Quantization Cutoff vs continuous classical waves
    if (
      hasTag(a, 'quantization_cutoff') &&
      (b.clan === 'em' || b.clan === 'gravity')
    ) {
      const cutoffRatio = clamp(0.18 + (a.hax_counter - 70) * 0.0055, 0.18, 0.30);
      const score = a.hax_counter * 0.88 + (a.id === 'planck' ? 14 : 6);
      candidates.push({
        code: 'PLANCK_QUANTIZATION_CUTOFF',
        name: 'Planck Spectral Cutoff',
        score: score,
        equation: 'E = nhν (sub-threshold modes suppressed)',
        mathDetail:
          'Discretized continuous classical flux into sub-threshold quanta, suppressing ' +
          Math.round(cutoffRatio * 100) +
          '% of transmitted work.',
        attackBoost: 1.12,
        shieldBypass: 0.18,
        mitigateRatio: cutoffRatio,
        siphonFraction: 0,
        backlashFromTargetAttack: 0,
        immobilizeType: null,
        immobilizeGain: 0,
        knockbackAU: 0
      });
    }

    // 9. Turing Undecidable Deadlock Trap
    if (hasTag(a, 'turing_deadlock') && turn >= 3 && (b.clan === 'quantum' || b.attack_output >= 76)) {
      const score = a.hax_counter * 0.90 + (a.id === 'turing' ? 12 : 0) + Math.min(8, turn * 1.1);
      candidates.push({
        code: 'TURING_DECISION_DEADLOCK',
        name: 'Halting-Problem State Deadlock',
        score: score,
        equation: 'HALT(M_opp, state_' + turn + ') = undecidable',
        mathDetail:
          'Constructed a self-referential targeting paradox on turn ' +
          turn +
          ', stalling ' +
          b.shortName +
          "'s allocation efficiency and adding immobilization lock.",
        attackBoost: 1.10,
        shieldBypass: 0.16,
        mitigateRatio: 0.15,
        siphonFraction: 0,
        backlashFromTargetAttack: 0,
        immobilizeType: 'Algorithmic Stasis',
        immobilizeGain: 14 + (a.hax_counter - 72) * 0.28,
        knockbackAU: 0
      });
    }

    // 10. Dirac Antimatter Pair Annihilation vs high-energy beams
    if (hasTag(a, 'antimatter_annihilation') && targetAlloc.usefulAttackWork >= 340) {
      const score = a.attack_output * 0.55 + a.hax_counter * 0.45 + (a.id === 'dirac' ? 14 : 6);
      candidates.push({
        code: 'DIRAC_ANTIMATTER_ANNIHILATION',
        name: 'Conjugate Pair Annihilation',
        score: score,
        equation: 'e⁻ + e⁺ → 2γ (E_γ = m_e c² scaled)',
        mathDetail:
          'Generated conjugate antimatter counter-flux matching ' +
          Math.round(targetAlloc.usefulAttackWork) +
          ' EP incident momentum for coherent gamma rebound.',
        attackBoost: 1.24,
        shieldBypass: 0.24,
        mitigateRatio: 0.16,
        siphonFraction: 0,
        backlashFromTargetAttack: 0.15,
        immobilizeType: null,
        immobilizeGain: 0,
        knockbackAU: 0.7
      });
    }

    // 11. Kelvin / Gibbs Absolute-Zero Entropy Freeze (late-match thermodynamic lock)
    if (hasTag(a, 'entropy_freeze') && target.ep <= 4600) {
      const freezeGain = 15 + (a.hax_counter - 70) * 0.32 + (target.ep < 2600 ? 7 : 0);
      const score = a.defense_rating * 0.45 + a.hax_counter * 0.55 + (target.ep < 3200 ? 12 : 4);
      candidates.push({
        code: 'KELVIN_ENTROPY_FREEZE',
        name: 'Gibbs-Kelvin Absolute-Zero Lock',
        score: score,
        equation: 'ΔG = ΔH − TΔS → 0 as T → 0 K',
        mathDetail:
          'Collapsed free-energy availability (' +
          Math.round(target.ep) +
          ' EP remaining), driving +' +
          Math.round(freezeGain) +
          '% irreversible Entropy Freeze.',
        attackBoost: 1.06,
        shieldBypass: 0.12,
        mitigateRatio: 0.12,
        siphonFraction: 0,
        backlashFromTargetAttack: 0,
        immobilizeType: 'Entropy Freeze',
        immobilizeGain: freezeGain,
        knockbackAU: 0
      });
    }

    // 12. Kepler / Hubble / Newton Hyperbolic Orbital Ejection
    if (hasTag(a, 'orbital_ejection') && target.radiusAU >= 26) {
      const pushAU = clamp(3.6 + (a.attack_output - 70) * 0.12 + (target.radiusAU > 36 ? 2.4 : 0), 3.2, 7.8);
      const score = a.energy_efficiency * 0.45 + a.attack_output * 0.55 + (target.radiusAU - 24) * 0.9;
      candidates.push({
        code: 'KEPLER_HYPERBOLIC_EJECTION',
        name: 'Hyperbolic Escape-Velocity Slingshot',
        score: score,
        equation: 'v_esc = √(2GM/r), Δr = +' + pushAU.toFixed(1) + ' AU',
        mathDetail:
          'Accelerated ' +
          b.shortName +
          ' outward from ' +
          target.radiusAU.toFixed(1) +
          ' AU by +' +
          pushAU.toFixed(1) +
          ' AU toward the 50 AU Solar System escape boundary.',
        attackBoost: 1.12,
        shieldBypass: 0.14,
        mitigateRatio: 0.08,
        siphonFraction: 0,
        backlashFromTargetAttack: 0,
        immobilizeType: null,
        immobilizeGain: 0,
        knockbackAU: pushAU
      });
    }

    // 13. Einstein / Lorentz Relativistic Time Dilation Trap
    if (hasTag(a, 'time_dilation') && turn >= 2) {
      const beta = clamp(0.68 + (actorAlloc.arenaEP / 2600) * 0.24, 0.65, 0.93);
      const gamma = 1 / Math.sqrt(1 - beta * beta);
      const dilationGain = clamp(14 + (gamma - 1.3) * 14, 14, 24);
      const score = a.hax_counter * 0.65 + a.attack_output * 0.35 + (gamma - 1.3) * 10;
      candidates.push({
        code: 'LORENTZ_TIME_DILATION_TRAP',
        name: 'Relativistic Time-Dilation Trap',
        score: score,
        equation: 'Δt′ = γΔt (β=' + beta.toFixed(2) + ', γ=' + gamma.toFixed(2) + ')',
        mathDetail:
          'Imposed Lorentz factor γ=' +
          gamma.toFixed(2) +
          ' across local proper time, trapping ' +
          b.shortName +
          ' with +' +
          Math.round(dilationGain) +
          '% Time Dilation Lock.',
        attackBoost: 1.10,
        shieldBypass: 0.14,
        mitigateRatio: 0.14,
        siphonFraction: 0,
        backlashFromTargetAttack: 0,
        immobilizeType: 'Time Dilation Lock',
        immobilizeGain: dilationGain,
        knockbackAU: 0.5
      });
    }

    if (!candidates.length) return null;

    candidates.sort(function (x, y) {
      return y.score - x.score;
    });
    const best = candidates[0];
    const triggerProb = clamp(0.30 + (a.hax_counter - 68) * 0.011 + (best.score - 80) * 0.005, 0.26, 0.68);
    if (rng() > triggerProb) return null;
    return best;
  }

  function resolveExchange(fighterA, fighterB, context, rng) {
    const distanceAU = clamp(context.distanceAU, 2.5, 48);
    const mode = context.mode || 'duel';
    const turn = context.turn || 1;

    const allocA = allocateMercuryEnergy(fighterA, fighterB, distanceAU, mode, rng);
    const allocB = allocateMercuryEnergy(fighterB, fighterA, distanceAU, mode, rng);

    const loopA = evaluateLoophole(fighterA, fighterB, allocA, allocB, distanceAU, turn, rng);
    const loopB = evaluateLoophole(fighterB, fighterA, allocB, allocA, distanceAU, turn, rng);

    const clanAdvA = Data.CLAN_COUNTER_MATRIX[fighterA.sci.clan][fighterB.sci.clan];
    const clanAdvB = Data.CLAN_COUNTER_MATRIX[fighterB.sci.clan][fighterA.sci.clan];

    function computeStrike(attacker, defender, atkAlloc, defAlloc, atkLoop, defLoop, clanAdv) {
      const outputScale = 0.78 + (attacker.sci.attack_output / 100) * 0.52;
      const defenseScale = 0.72 + (defender.sci.defense_rating / 100) * 0.46;
      const loopAttackMult = atkLoop ? atkLoop.attackBoost : 1.0;
      const shieldBypass = atkLoop && atkLoop.shieldBypass ? atkLoop.shieldBypass : 0.0;
      const defMitigate = defLoop ? defLoop.mitigateRatio : 0.0;

      const grossImpulse =
        atkAlloc.usefulAttackWork *
        outputScale *
        atkAlloc.rangeFactor *
        (1 + clanAdv) *
        loopAttackMult;

      const shieldAbsorption = defAlloc.usefulDefenseWork * defenseScale * (1 - shieldBypass) * 1.12;
      const postMitigation = grossImpulse * (1 - defMitigate);
      const netEnergyDamage = Math.max(0, postMitigation - shieldAbsorption * 0.76);

      const backlashDamage =
        defLoop && defLoop.backlashFromTargetAttack > 0
          ? atkAlloc.usefulAttackWork * defLoop.backlashFromTargetAttack
          : 0;

      // Siphon recovery is strictly bounded by opponent's ACTUAL waste heat (Conservation of Energy).
      const siphonedEP =
        atkLoop && atkLoop.siphonFraction > 0
          ? Math.min(defAlloc.wasteHeat, defAlloc.wasteHeat * atkLoop.siphonFraction)
          : 0;

      return {
        grossImpulse: grossImpulse,
        shieldAbsorption: shieldAbsorption,
        netEnergyDamage: netEnergyDamage,
        backlashDamage: backlashDamage,
        siphonedEP: siphonedEP
      };
    }

    const strikeAtoB = computeStrike(fighterA, fighterB, allocA, allocB, loopA, loopB, clanAdvA);
    const strikeBtoA = computeStrike(fighterB, fighterA, allocB, allocA, loopB, loopA, clanAdvB);

    // Simultaneous conservation-enforced EP updates.
    const epBeforeA = fighterA.ep;
    const epBeforeB = fighterB.ep;

    // A pays allocated energy, receives damage from B + any backlash from B's counter, recovers Carnot-bounded siphon.
    const nextEpA = epBeforeA - allocA.spent - strikeBtoA.netEnergyDamage - strikeAtoB.backlashDamage + strikeAtoB.siphonedEP;
    const nextEpB = epBeforeB - allocB.spent - strikeAtoB.netEnergyDamage - strikeBtoA.backlashDamage + strikeBtoA.siphonedEP;

    // Conservation invariant audit: siphon never exceeds opponent's waste heat, spent never exceeds epBefore.
    const conservationOk =
      allocA.spent <= epBeforeA + 1e-6 &&
      allocB.spent <= epBeforeB + 1e-6 &&
      strikeAtoB.siphonedEP <= allocB.wasteHeat + 1e-6 &&
      strikeBtoA.siphonedEP <= allocA.wasteHeat + 1e-6;

    fighterA.ep = Math.max(0, nextEpA);
    fighterB.ep = Math.max(0, nextEpB);
    fighterA.totalSpentEP += allocA.spent;
    fighterB.totalSpentEP += allocB.spent;
    fighterA.totalWasteEP += Math.max(0, allocA.wasteHeat - strikeBtoA.siphonedEP);
    fighterB.totalWasteEP += Math.max(0, allocB.wasteHeat - strikeAtoB.siphonedEP);
    fighterA.totalDamageDealt += strikeAtoB.netEnergyDamage + strikeBtoA.backlashDamage;
    fighterB.totalDamageDealt += strikeBtoA.netEnergyDamage + strikeAtoB.backlashDamage;

    // Immobilization accumulation (Time Dilation Lock / Entropy Freeze / Algorithmic Stasis).
    if (loopA && loopA.immobilizeGain > 0) {
      fighterB.immobilize = clamp(fighterB.immobilize + loopA.immobilizeGain, 0, 100);
      fighterB.immobilizeReason = loopA.immobilizeType;
    } else if (fighterB.immobilize > 0) {
      // Partial thermal/temporal decay if not re-applied
      fighterB.immobilize = Math.max(0, fighterB.immobilize - 3.5);
    }

    if (loopB && loopB.immobilizeGain > 0) {
      fighterA.immobilize = clamp(fighterA.immobilize + loopB.immobilizeGain, 0, 100);
      fighterA.immobilizeReason = loopB.immobilizeType;
    } else if (fighterA.immobilize > 0) {
      fighterA.immobilize = Math.max(0, fighterA.immobilize - 3.5);
    }

    // Radial orbital displacement toward or away from Solar System 50 AU boundary.
    const pushB = (loopA ? loopA.knockbackAU : 0) + (strikeAtoB.netEnergyDamage > 420 ? 0.65 : 0);
    const pushA = (loopB ? loopB.knockbackAU : 0) + (strikeBtoA.netEnergyDamage > 420 ? 0.65 : 0);
    const stabilizeA = clamp((allocA.usefulArenaWork / 650) * 1.1, 0, 1.8);
    const stabilizeB = clamp((allocB.usefulArenaWork / 650) * 1.1, 0, 1.8);

    fighterB.radiusAU = clamp(fighterB.radiusAU + pushB - stabilizeB * 0.45, 2.5, 56);
    fighterA.radiusAU = clamp(fighterA.radiusAU + pushA - stabilizeA * 0.45, 2.5, 56);

    // Update 2D coordinates along radial direction so Battle Royale and Arena scars stay physically consistent.
    function syncCoords(f) {
      const ang = Math.atan2(f.y, f.x);
      f.x = Math.cos(ang) * f.radiusAU;
      f.y = Math.sin(ang) * f.radiusAU;
    }
    syncCoords(fighterA);
    syncCoords(fighterB);

    function checkStatus(f, rawNextEp) {
      if (f.radiusAU > C.ARENA_RADIUS_AU) {
        return { eliminated: true, cause: 'Solar System Ejection', marginValue: f.radiusAU };
      }
      if (f.immobilize >= 100) {
        return { eliminated: true, cause: 'Permanent Immobilization (' + (f.immobilizeReason || 'Temporal Lock') + ')', marginValue: 100 };
      }
      if (f.ep <= 0 || rawNextEp <= 0) {
        return { eliminated: true, cause: 'Energy Depletion (0 EP)', marginValue: rawNextEp };
      }
      return { eliminated: false, cause: null, marginValue: f.ep };
    }

    const statusA = checkStatus(fighterA, nextEpA);
    const statusB = checkStatus(fighterB, nextEpB);

    return {
      turn: turn,
      distanceAU: round2(distanceAU),
      conservationOk: conservationOk,
      a: {
        id: fighterA.sci.id,
        name: fighterA.sci.name,
        shortName: fighterA.sci.shortName,
        clan: fighterA.sci.clan,
        epBefore: round2(epBeforeA),
        epAfter: round2(fighterA.ep),
        rawNextEp: round2(nextEpA),
        spent: round2(allocA.spent),
        attackEP: round2(allocA.attackEP),
        defenseEP: round2(allocA.defenseEP),
        arenaEP: round2(allocA.arenaEP),
        eta: round2(allocA.eta),
        wasteHeat: round2(allocA.wasteHeat),
        damageDealt: round2(strikeAtoB.netEnergyDamage + strikeBtoA.backlashDamage),
        damageTaken: round2(strikeBtoA.netEnergyDamage + strikeAtoB.backlashDamage),
        siphonedEP: round2(strikeAtoB.siphonedEP),
        immobilize: round2(fighterA.immobilize),
        radiusAU: round2(fighterA.radiusAU),
        clanAdvantage: clanAdvA,
        loophole: loopA,
        realityClamped: allocA.realityClamped,
        status: statusA
      },
      b: {
        id: fighterB.sci.id,
        name: fighterB.sci.name,
        shortName: fighterB.sci.shortName,
        clan: fighterB.sci.clan,
        epBefore: round2(epBeforeB),
        epAfter: round2(fighterB.ep),
        rawNextEp: round2(nextEpB),
        spent: round2(allocB.spent),
        attackEP: round2(allocB.attackEP),
        defenseEP: round2(allocB.defenseEP),
        arenaEP: round2(allocB.arenaEP),
        eta: round2(allocB.eta),
        wasteHeat: round2(allocB.wasteHeat),
        damageDealt: round2(strikeBtoA.netEnergyDamage + strikeAtoB.backlashDamage),
        damageTaken: round2(strikeAtoB.netEnergyDamage + strikeBtoA.backlashDamage),
        siphonedEP: round2(strikeBtoA.siphonedEP),
        immobilize: round2(fighterB.immobilize),
        radiusAU: round2(fighterB.radiusAU),
        clanAdvantage: clanAdvB,
        loophole: loopB,
        realityClamped: allocB.realityClamped,
        status: statusB
      }
    };
  }

  return {
    createRng: createRng,
    clamp: clamp,
    round2: round2,
    epToJoules: epToJoules,
    formatJoules: formatJoules,
    computeRangeEfficiency: computeRangeEfficiency,
    computeConversionEfficiency: computeConversionEfficiency,
    allocateMercuryEnergy: allocateMercuryEnergy,
    evaluateLoophole: evaluateLoophole,
    resolveExchange: resolveExchange
  };
});
