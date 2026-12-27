(function () {
  'use strict';

  const Data = window.BattleOfLaws.Data;
  const Physics = window.BattleOfLaws.Physics;
  const Tournament = window.BattleOfLaws.Tournament;
  const Portraits = window.BattleOfLaws.Portraits;
  const WhiteVoidArena = window.BattleOfLaws.WhiteVoidArena;

  const STAGE_TITLES = [
    'Pristine White Void (Pre-Tournament)',
    'Post-Preliminary (25-Scientist Battle Royale)',
    'Post-Quarter-Finals (Top 8 Localized Duels)',
    'Post-Semi-Finals (Final 4 Escalation)',
    'Grand Final & Champion Aftermath'
  ];

  let currentSim = null;
  let currentRosterFilter = 'all';
  let arenaController = null;

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderPortraitSlot(sci, cssClass, priority) {
    const clan = Data.CLANS[sci.clan];
    return (
      '<div class="portrait-slot is-loading ' +
      cssClass +
      '" data-portrait-id="' +
      escapeHtml(sci.id) +
      '" data-portrait-name="' +
      escapeHtml(sci.name) +
      '" data-portrait-priority="' +
      priority +
      '" style="border-color:' +
      clan.darkBorder +
      ';">' +
      '<span class="portrait-initials" aria-hidden="true">' +
      escapeHtml(sci.initials) +
      '</span>' +
      '</div>'
    );
  }

  function renderClanTag(clanId) {
    const clan = Data.CLANS[clanId];
    return '<span class="clan-tag" data-clan="' + escapeHtml(clanId) + '">' + escapeHtml(clan.shortName) + '</span>';
  }

  function renderChampionBillboard(sim) {
    const c = sim.champion;
    const sci = Data.SCIENTISTS_BY_ID[c.id];
    const billboard = document.getElementById('championBillboard');

    billboard.innerHTML =
      '<div class="champion-inner">' +
        renderPortraitSlot(sci, 'champion-portrait-wrap', 'high') +
        '<div>' +
          '<span class="champion-eyebrow">Ultimate Champion &middot; ' + escapeHtml(c.clanName) + '</span>' +
          '<h2 class="champion-name">' + escapeHtml(c.name) + '</h2>' +
          '<div class="champion-formula">' + escapeHtml(c.signature_formula) + '</div>' +
          '<p class="champion-summary">' + escapeHtml(c.finalSummary) + '</p>' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
            '<button type="button" class="poly-btn" id="inspectFinalBtn">Inspect Grand Final Math Log</button>' +
            '<span class="clan-tag" data-clan="' + escapeHtml(c.clan) + '">' + escapeHtml(c.signature_skill) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="champion-metrics-panel">' +
          '<div class="metric-box">' +
            '<span class="metric-label">Total Eliminations</span>' +
            '<span class="metric-value">' + c.totalEliminations + '</span>' +
            '<span class="metric-sub">' + c.prelimEliminations + ' Prelim + 3 Knockout</span>' +
          '</div>' +
          '<div class="metric-box">' +
            '<span class="metric-label">Mean Work Eff.</span>' +
            '<span class="metric-value">' + c.meanConversionEfficiency.toFixed(1) + '%</span>' +
            '<span class="metric-sub">Second-Law Bounded</span>' +
          '</div>' +
          '<div class="metric-box">' +
            '<span class="metric-label">Final Match EP</span>' +
            '<span class="metric-value">' + Math.round(c.finalMatchRemainingEP).toLocaleString() + ' EP</span>' +
            '<span class="metric-sub">' + escapeHtml(c.finalMatchRemainingJoules) + '</span>' +
          '</div>' +
          '<div class="metric-box">' +
            '<span class="metric-label">Loopholes Exploited</span>' +
            '<span class="metric-value">' + c.loopholesExploited + '</span>' +
            '<span class="metric-sub">' + escapeHtml(c.finalWinCause) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';

    const inspectBtn = document.getElementById('inspectFinalBtn');
    if (inspectBtn) {
      inspectBtn.addEventListener('click', function () {
        openMatchModal(sim.bracket.grandFinal);
      });
    }

    const strip = document.getElementById('telemetryStrip');
    const conservationText = sim.audit.conservationViolations === 0 ? '0 Violations' : sim.audit.conservationViolations + ' Flagged';
    strip.innerHTML =
      '<div class="telemetry-cell"><span class="metric-label">Total Energy Converted</span><span class="metric-value">' +
        Math.round(sim.audit.totalEnergyConvertedEP).toLocaleString() +
        ' EP</span><span class="metric-sub">' +
        escapeHtml(sim.audit.totalEnergyConvertedJoules) +
      '</span></div>' +
      '<div class="telemetry-cell"><span class="metric-label">Waste Entropy Dissipated</span><span class="metric-value">' +
        Math.round(sim.audit.totalWasteEntropyEP).toLocaleString() +
        ' EP</span><span class="metric-sub">Closed-System Carnot Pool</span></div>' +
      '<div class="telemetry-cell"><span class="metric-label">Physics Loopholes Fired</span><span class="metric-value">' +
        sim.audit.totalLoopholesTriggered +
        '</span><span class="metric-sub">Across ' +
        sim.audit.totalExchanges +
        ' Exchanges</span></div>' +
      '<div class="telemetry-cell"><span class="metric-label">Conservation Audit</span><span class="metric-value" style="color:var(--poly-success);">' +
        conservationText +
        '</span><span class="metric-sub">Persistent Scars: ' +
        sim.scars.length +
      '</span></div>';
  }

  function renderMatchCard(match, isFinal) {
    const sciA = Data.SCIENTISTS_BY_ID[match.fighterA.id];
    const sciB = Data.SCIENTISTS_BY_ID[match.fighterB.id];
    const aWon = match.winnerId === match.fighterA.id;

    return (
      '<button type="button" class="match-node' + (isFinal ? ' is-final' : '') + '" data-match-id="' + escapeHtml(match.id) + '">' +
        '<div class="match-node-inner">' +
          '<div class="match-node-meta">' +
            '<span>' + escapeHtml(match.roundLabel) + '</span>' +
            '<span>' + match.turnsCount + ' turns</span>' +
          '</div>' +
          '<div class="match-fighter-row ' + (aWon ? 'is-winner' : 'is-loser') + '">' +
            renderPortraitSlot(sciA, 'match-avatar', 'lazy') +
            '<div style="min-width:0;">' +
              '<div class="match-fighter-name">#' + match.fighterA.seed + ' ' + escapeHtml(sciA.name) + '</div>' +
              '<div class="match-fighter-sub">' + escapeHtml(sciA.signature_formula) + '</div>' +
            '</div>' +
            '<span class="match-ep-val">' + Math.round(match.fighterA.finalEP) + ' EP</span>' +
          '</div>' +
          '<div class="match-fighter-row ' + (!aWon ? 'is-winner' : 'is-loser') + '">' +
            renderPortraitSlot(sciB, 'match-avatar', 'lazy') +
            '<div style="min-width:0;">' +
              '<div class="match-fighter-name">#' + match.fighterB.seed + ' ' + escapeHtml(sciB.name) + '</div>' +
              '<div class="match-fighter-sub">' + escapeHtml(sciB.signature_formula) + '</div>' +
            '</div>' +
            '<span class="match-ep-val">' + Math.round(match.fighterB.finalEP) + ' EP</span>' +
          '</div>' +
          '<div class="match-footer-line">' +
            '<span>' + escapeHtml(match.marginText) + '</span>' +
            '<span class="inspect-cta">View Math Log</span>' +
          '</div>' +
        '</div>' +
      '</button>'
    );
  }

  function renderBracket(sim) {
    const grid = document.getElementById('bracketGrid');
    const qfs = sim.bracket.quarterFinals;
    const sfs = sim.bracket.semiFinals;
    const gf = sim.bracket.grandFinal;

    grid.innerHTML =
      '<div class="bracket-column">' +
        '<div class="bracket-col-title">Quarter-Finals (Top 8)</div>' +
        '<div class="bracket-matches">' +
          qfs.map(function (m) { return renderMatchCard(m, false); }).join('') +
        '</div>' +
      '</div>' +
      '<div class="bracket-connector-col" aria-hidden="true">' +
        '<div class="connector-fork"></div>' +
        '<div class="connector-fork"></div>' +
      '</div>' +
      '<div class="bracket-column">' +
        '<div class="bracket-col-title">Semi-Finals (Top 4)</div>' +
        '<div class="bracket-matches">' +
          sfs.map(function (m) { return renderMatchCard(m, false); }).join('') +
        '</div>' +
      '</div>' +
      '<div class="bracket-connector-col is-final-fork" aria-hidden="true">' +
        '<div class="connector-fork"></div>' +
      '</div>' +
      '<div class="bracket-column">' +
        '<div class="bracket-col-title">Grand Final</div>' +
        '<div class="bracket-matches">' +
          renderMatchCard(gf, true) +
        '</div>' +
      '</div>';

    grid.querySelectorAll('.match-node').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-match-id');
        const match = sim.bracket.matchById[id];
        if (match) openMatchModal(match);
      });
    });
  }

  function renderRoster(sim) {
    const grid = document.getElementById('rosterGrid');
    const filtered = sim.prelim.rosterResults.filter(function (row) {
      const sci = Data.SCIENTISTS_BY_ID[row.id];
      if (currentRosterFilter === 'all') return true;
      if (currentRosterFilter === 'qualified') return row.qualified;
      return sci.clan === currentRosterFilter;
    });

    if (!filtered.length) {
      grid.innerHTML = '<div class="empty-state">No scientists match this filter in the current simulation run.</div>';
      return;
    }

    grid.innerHTML = filtered
      .map(function (row) {
        const sci = Data.SCIENTISTS_BY_ID[row.id];
        const statusAttr = row.qualified ? 'qualified' : 'eliminated';
        const statusHtml = row.qualified
          ? '<div class="status-row"><span class="status-qualified">TOP 8 &middot; SEED #' + row.seed + '</span><span>' + Math.round(row.remainingEP).toLocaleString() + ' EP</span></div>' +
            '<div class="elim-detail">Orbital slot #' + row.slotNumber + ' &middot; ' + row.eliminations + ' prelim KOs &middot; ' + row.loopholesTriggered + ' loopholes</div>'
          : '<div class="status-row"><span class="status-eliminated">ELIMINATED &middot; TICK ' + (row.eliminatedTick || '-') + '</span><span>0 EP</span></div>' +
            '<div class="elim-detail">' + escapeHtml(row.eliminationCause || 'Depleted') + ' by ' + escapeHtml(row.eliminatedBy || 'Arena') + '</div>';

        return (
          '<article class="scientist-tile" data-status="' + statusAttr + '">' +
            '<div class="scientist-tile-inner">' +
              '<div class="tile-top">' +
                renderPortraitSlot(sci, 'tile-portrait', 'lazy') +
                '<div style="min-width:0;display:flex;flex-direction:column;gap:4px;">' +
                  '<h3 class="tile-name">' + escapeHtml(sci.name) + '</h3>' +
                  '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
                    renderClanTag(sci.clan) +
                    '<span class="tile-era">' + escapeHtml(sci.era) + '</span>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div class="tile-formula" title="' + escapeHtml(sci.signature_skill) + '">' + escapeHtml(sci.signature_formula) + '</div>' +
              '<div class="stat-grid" aria-label="Balanced physics stats totaling 310">' +
                '<div class="stat-cell"><span class="stat-k">ATK</span><span class="stat-v">' + sci.attack_output + '</span></div>' +
                '<div class="stat-cell"><span class="stat-k">DEF</span><span class="stat-v">' + sci.defense_rating + '</span></div>' +
                '<div class="stat-cell"><span class="stat-k">EFF</span><span class="stat-v">' + sci.energy_efficiency + '</span></div>' +
                '<div class="stat-cell"><span class="stat-k">HAX</span><span class="stat-v">' + sci.hax_counter + '</span></div>' +
              '</div>' +
              '<div class="tile-footer">' + statusHtml + '</div>' +
            '</div>' +
          '</article>'
        );
      })
      .join('');

    Portraits.hydratePortraitContainers(grid);
  }

  function renderPreliminaryReferences(sim) {
    document.getElementById('prelimTickBadge').textContent = 'Resolved in ' + sim.prelim.ticks + ' ticks (17 eliminations)';

    const elimList = document.getElementById('prelimElimList');
    elimList.innerHTML = sim.prelim.eliminationLog
      .map(function (ev) {
        return (
          '<div class="elim-log-item">' +
            '<span>#' + ev.order + ' [T' + ev.tick + '] </span>' +
            '<strong>' + escapeHtml(ev.victimName) + '</strong> eliminated by ' +
            '<strong>' + escapeHtml(ev.killerName) + '</strong> (' + escapeHtml(ev.cause) + ')' +
            (ev.loophole ? ' &middot; Exploit: ' + escapeHtml(ev.loophole) : '') +
            ' at (' + ev.coordsAU.x + ', ' + ev.coordsAU.y + ') AU' +
          '</div>'
        );
      })
      .join('');

    const matrixWrap = document.getElementById('clanMatrixWrap');
    const clanIds = Object.keys(Data.CLANS);
    let html = '<table class="physics-table"><thead><tr><th>Attacker \\ Target</th>';
    clanIds.forEach(function (cid) {
      html += '<th>' + escapeHtml(Data.CLANS[cid].code) + '</th>';
    });
    html += '</tr></thead><tbody>';

    clanIds.forEach(function (rowId) {
      html += '<tr><td>' + renderClanTag(rowId) + '</td>';
      clanIds.forEach(function (colId) {
        const val = Math.round(Data.CLAN_COUNTER_MATRIX[rowId][colId] * 100);
        const cls = val > 0 ? 'delta-pos' : val < 0 ? 'delta-neg' : 'delta-zero';
        const txt = val > 0 ? '+' + val + '%' : val + '%';
        html += '<td class="' + cls + '">' + txt + '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table>';
    matrixWrap.innerHTML = html;
  }

  function updateScarTooltip(scar, screenPos, pinned) {
    const el = document.getElementById('scarTooltip');
    if (!scar || !screenPos) {
      el.setAttribute('data-visible', 'false');
      el.setAttribute('data-pinned', 'false');
      return;
    }

    const clan = Data.CLANS[scar.clan];
    el.innerHTML =
      '<div class="tooltip-head">' +
        '<span class="tooltip-scientist">' + escapeHtml(scar.scientistName) + '</span>' +
        renderClanTag(scar.clan) +
      '</div>' +
      '<div class="tooltip-round">' + escapeHtml(scar.roundLabel) + ' &middot; Target: ' + escapeHtml(scar.targetName) + '</div>' +
      '<div class="tooltip-formula">' + escapeHtml(scar.formula) + '</div>' +
      '<div style="font-size:0.76rem;color:#e2e8f0;margin-bottom:6px;">' +
        escapeHtml(scar.loopholeName || clan.scarName) +
        (scar.loopholeEquation ? '<br><span class="poly-mono" style="color:#94a3b8;font-size:0.7rem;">' + escapeHtml(scar.loopholeEquation) + '</span>' : '') +
      '</div>' +
      '<div class="tooltip-meta">' +
        '<span>Coords: (' + scar.x + ', ' + scar.y + ') AU</span>' +
        '<span>Energy: ' + Math.round(scar.energyEP) + ' EP</span>' +
        '<span>Work: ' + escapeHtml(scar.energyJoules) + '</span>' +
        '<span>' + (pinned ? 'Pinned (click void to close)' : 'Click scar to pin') + '</span>' +
      '</div>';

    const tipW = Math.min(310, screenPos.width - 24);
    const left = Math.max(12, Math.min(screenPos.width - tipW - 12, screenPos.x + 16));
    const top = Math.max(12, Math.min(screenPos.height - 170, screenPos.y - 24));
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    el.setAttribute('data-visible', 'true');
    el.setAttribute('data-pinned', pinned ? 'true' : 'false');
  }

  function syncArenaUI(stageIndex) {
    document.querySelectorAll('.stage-btn').forEach(function (btn) {
      btn.setAttribute('aria-pressed', Number(btn.getAttribute('data-stage')) === stageIndex ? 'true' : 'false');
    });
    const slider = document.getElementById('arenaTimelineRange');
    slider.value = String(stageIndex);
    slider.style.setProperty('--progress', (stageIndex / 4) * 100 + '%');
    document.getElementById('timelineStageLabel').textContent = STAGE_TITLES[stageIndex] || STAGE_TITLES[4];

    const visible = arenaController.getVisibleScars();
    document.getElementById('scarCountReadout').textContent = visible.length + ' anomalies displayed';

    const quickSelect = document.getElementById('scarQuickSelect');
    quickSelect.innerHTML =
      '<option value="">Inspect anomaly (' + visible.length + ')...</option>' +
      visible
        .slice(-24)
        .reverse()
        .map(function (s) {
          return '<option value="' + escapeHtml(s.id) + '">' + escapeHtml(s.scientistName + ' - ' + s.roundLabel) + '</option>';
        })
        .join('');
  }

  // Modern Web Guidance: Top-layer exit animation detection (Firefox bug 1882408 probe)
  let supportsDisplayTransitionCache;
  function canTransitionDisplay() {
    if (supportsDisplayTransitionCache !== undefined) return supportsDisplayTransitionCache;
    if (!window.CSS || !window.CSS.supports || !window.CSS.supports('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransitionCache = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransitionCache;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS && window.CSS.supports && window.CSS.supports('overlay', 'auto') && canTransitionDisplay());
  }

  async function closeMatchDialog(dialog) {
    if (!dialog.open) return;
    if (!supportsTopLayerExit()) {
      dialog.setAttribute('data-closing', '');
      const animations = dialog.getAnimations ? dialog.getAnimations({ subtree: true }) : [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map(function (a) { return a.finished; })),
          new Promise(function (resolve) { setTimeout(resolve, 400); })
        ]);
      }
      if (!dialog.hasAttribute('data-closing')) return;
      dialog.removeAttribute('data-closing');
    }
    dialog.close();
  }

  function openMatchModal(match) {
    const dialog = document.getElementById('matchModal');
    const sciA = Data.SCIENTISTS_BY_ID[match.fighterA.id];
    const sciB = Data.SCIENTISTS_BY_ID[match.fighterB.id];
    const aWon = match.winnerId === match.fighterA.id;

    document.getElementById('matchModalTitle').textContent = match.roundLabel + ': ' + sciA.name + ' vs ' + sciB.name;
    document.getElementById('matchModalSub').textContent =
      'Winner: ' + match.winnerName + ' (' + match.winCause + ') · ' + match.turnsCount + ' turns · 10,000 EP Mercury Reset';

    const loopholeBlock = match.decisiveLoophole
      ? '<div class="modal-loophole-highlight">' +
          '<span class="metric-label">Decisive Physics Loophole Exploited</span>' +
          '<div style="font-weight:700;color:var(--poly-ink-primary);">' + escapeHtml(match.decisiveLoophole.name) + '</div>' +
          '<div class="loophole-eq">' + escapeHtml(match.decisiveLoophole.equation) + '</div>' +
          '<div style="font-size:0.84rem;color:var(--poly-ink-secondary);">' + escapeHtml(match.decisiveLoophole.mathDetail) + '</div>' +
        '</div>'
      : '';

    const turnsHtml = match.turns
      .map(function (t) {
        return (
          '<div class="turn-row">' +
            '<div class="turn-row-head">' +
              '<span>Turn ' + t.turn + ' &middot; Separation r = ' + t.distanceAU.toFixed(1) + ' AU</span>' +
              '<span>Conservation: ' + (t.conservationOk ? 'Verified' : 'Flagged') + '</span>' +
            '</div>' +
            '<div class="turn-sides">' +
              '<div class="turn-side">' +
                '<strong style="color:var(--poly-ink-primary);">' + escapeHtml(t.a.shortName) + ': ' + Math.round(t.a.epBefore) + ' → ' + Math.round(t.a.epAfter) + ' EP</strong>' +
                '<span>Alloc ' + Math.round(t.a.spent) + ' EP (η=' + Math.round(t.a.eta * 100) + '%, waste ' + Math.round(t.a.wasteHeat) + ' EP) &middot; Dmg dealt ' + Math.round(t.a.damageDealt) + ' EP</span>' +
                (t.a.siphonedEP > 0 ? '<span style="color:var(--poly-success);">Carnot siphon +' + Math.round(t.a.siphonedEP) + ' EP (from waste heat)</span>' : '') +
                (t.a.loophole ? '<span class="turn-loophole-tag">Exploit: ' + escapeHtml(t.a.loophole.name) + ' [' + escapeHtml(t.a.loophole.equation) + ']</span>' : '') +
              '</div>' +
              '<div class="turn-side">' +
                '<strong style="color:var(--poly-ink-primary);">' + escapeHtml(t.b.shortName) + ': ' + Math.round(t.b.epBefore) + ' → ' + Math.round(t.b.epAfter) + ' EP</strong>' +
                '<span>Alloc ' + Math.round(t.b.spent) + ' EP (η=' + Math.round(t.b.eta * 100) + '%, waste ' + Math.round(t.b.wasteHeat) + ' EP) &middot; Dmg dealt ' + Math.round(t.b.damageDealt) + ' EP</span>' +
                (t.b.siphonedEP > 0 ? '<span style="color:var(--poly-success);">Carnot siphon +' + Math.round(t.b.siphonedEP) + ' EP (from waste heat)</span>' : '') +
                (t.b.loophole ? '<span class="turn-loophole-tag">Exploit: ' + escapeHtml(t.b.loophole.name) + ' [' + escapeHtml(t.b.loophole.equation) + ']</span>' : '') +
              '</div>' +
            '</div>' +
          '</div>'
        );
      })
      .join('');

    const body = document.getElementById('matchModalBody');
    body.innerHTML =
      '<div class="modal-matchup-grid">' +
        '<div class="modal-fighter-box ' + (aWon ? 'is-winner' : '') + '">' +
          renderPortraitSlot(sciA, 'modal-portrait', 'low') +
          '<div style="min-width:0;">' +
            '<div style="font-weight:700;">' + escapeHtml(sciA.name) + (aWon ? ' (Winner)' : '') + '</div>' +
            '<div class="poly-mono" style="font-size:0.74rem;color:var(--poly-accent);">' + escapeHtml(sciA.signature_formula) + '</div>' +
            '<div class="poly-mono" style="font-size:0.72rem;color:var(--poly-ink-secondary);margin-top:4px;">Final: ' + Math.round(match.fighterA.finalEP) + ' EP · Mean η: ' + match.fighterA.avgEta + '% · r=' + match.fighterA.radiusAU + ' AU</div>' +
          '</div>' +
        '</div>' +
        '<span class="vs-divider">VS</span>' +
        '<div class="modal-fighter-box ' + (!aWon ? 'is-winner' : '') + '">' +
          renderPortraitSlot(sciB, 'modal-portrait', 'low') +
          '<div style="min-width:0;">' +
            '<div style="font-weight:700;">' + escapeHtml(sciB.name) + (!aWon ? ' (Winner)' : '') + '</div>' +
            '<div class="poly-mono" style="font-size:0.74rem;color:var(--poly-accent);">' + escapeHtml(sciB.signature_formula) + '</div>' +
            '<div class="poly-mono" style="font-size:0.72rem;color:var(--poly-ink-secondary);margin-top:4px;">Final: ' + Math.round(match.fighterB.finalEP) + ' EP · Mean η: ' + match.fighterB.avgEta + '% · r=' + match.fighterB.radiusAU + ' AU</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="modal-summary-block">' +
        '<span class="metric-label">Objective Technical Combat Summary</span>' +
        '<p style="margin:0;color:var(--poly-ink-primary);font-size:0.9rem;">' + escapeHtml(match.summary) + '</p>' +
        '<div class="poly-mono" style="font-size:0.75rem;color:var(--poly-ink-secondary);">Clan Interaction: ' + escapeHtml(match.clanNote) + '</div>' +
      '</div>' +
      loopholeBlock +
      '<div>' +
        '<span class="metric-label" style="margin-bottom:8px;">Turn-by-Turn Energy Conservation &amp; Formula Ledger</span>' +
        '<div class="turn-ledger">' + turnsHtml + '</div>' +
      '</div>';

    Portraits.hydratePortraitContainers(body);
    dialog.removeAttribute('data-closing');
    dialog.showModal();
  }

  function runAndRender(seed) {
    const rootEl = document.getElementById('appRoot');
    rootEl.setAttribute('data-state', 'updating');

    currentSim = Tournament.runTournament(seed);

    document.getElementById('seedValue').textContent = String(currentSim.seed);
    document.getElementById('conservationBadge').textContent =
      currentSim.audit.conservationViolations === 0 ? 'Energy Conserved' : 'Check Audit';

    renderChampionBillboard(currentSim);
    renderBracket(currentSim);
    renderRoster(currentSim);
    renderPreliminaryReferences(currentSim);

    arenaController.setData(currentSim.scars, 4);
    syncArenaUI(4);

    Portraits.hydratePortraitContainers(document);
    Portraits.fetchAllPortraits(Data.SCIENTISTS).then(function () {
      Portraits.hydratePortraitContainers(document);
    });

    rootEl.setAttribute('data-state', 'ready');
  }

  function bindGlobalEvents() {
    document.getElementById('runNewSimBtn').addEventListener('click', function () {
      runAndRender();
    });

    document.querySelectorAll('.stage-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = Number(btn.getAttribute('data-stage'));
        arenaController.setStage(idx);
        syncArenaUI(idx);
      });
    });

    const timelineSlider = document.getElementById('arenaTimelineRange');
    timelineSlider.addEventListener('input', function (e) {
      const idx = Number(e.target.value);
      arenaController.setStage(idx);
      syncArenaUI(idx);
    });

    document.getElementById('voidClanFilter').addEventListener('change', function (e) {
      arenaController.setClanFilter(e.target.value);
      syncArenaUI(Number(timelineSlider.value));
    });

    document.getElementById('voidCumulativeToggle').addEventListener('change', function (e) {
      arenaController.setCumulative(e.target.checked);
      syncArenaUI(Number(timelineSlider.value));
    });

    document.getElementById('scarQuickSelect').addEventListener('change', function (e) {
      if (e.target.value) {
        arenaController.selectScarById(e.target.value);
      }
    });

    document.querySelectorAll('.filter-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        currentRosterFilter = tab.getAttribute('data-filter');
        document.querySelectorAll('.filter-tab').forEach(function (t) {
          t.setAttribute('aria-pressed', t === tab ? 'true' : 'false');
        });
        if (currentSim) renderRoster(currentSim);
      });
    });

    // Dialog close controls + modern-web-guidance light-dismiss fallback & cancel routing
    const dialog = document.getElementById('matchModal');
    document.getElementById('closeMatchModalBtn').addEventListener('click', function () {
      closeMatchDialog(dialog);
    });

    dialog.addEventListener('cancel', function (event) {
      event.preventDefault();
      closeMatchDialog(dialog);
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('click', function (event) {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isDialogContent =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (isDialogContent) return;
        closeMatchDialog(dialog);
      });
    }
  }

  const MOTION_TURNS = [
    { turn: 1, start: 5.5, end: 7.7, r: 16.25, e: 8214, m: 8448, ev: 'Opening Gravity vs Poynting Flux' },
    { turn: 2, start: 7.7, end: 9.9, r: 16.54, e: 6660, m: 7028, ev: 'Maxwell +352 EP Flux Surge' },
    { turn: 3, start: 9.9, end: 12.6, r: 17.98, e: 5448, m: 5683, ev: 'Einstein Light-Cone (t_lag = 8,971 s)' },
    { turn: 4, start: 12.6, end: 15.5, r: 16.43, e: 4342, m: 4664, ev: 'Dual Light-Cone Clash (t_lag = 8,200 s)' },
    { turn: 5, start: 15.5, end: 17.5, r: 17.65, e: 3583, m: 3967, ev: 'Sustained Field Exchange' },
    { turn: 6, start: 17.5, end: 21.3, r: 18.92, e: 2781, m: 3361, ev: 'Turning Point: +12% EM Coupling (+580 EP Lead)' },
    { turn: 7, start: 21.3, end: 22.5, r: 19.03, e: 2207, m: 2799, ev: 'Dual Light-Cone Montage (t_lag = 9,497 s)' },
    { turn: 8, start: 22.5, end: 23.7, r: 20.05, e: 1799, m: 2325, ev: 'Einstein Light-Cone (t_lag = 10,005 s)' },
    { turn: 9, start: 23.7, end: 24.9, r: 19.57, e: 1282, m: 1891, ev: 'Dual Light-Cone Montage (t_lag = 9,765 s)' },
    { turn: 10, start: 24.9, end: 26.1, r: 19.28, e: 823, m: 1419, ev: 'Maxwell Shield & 151 EP Counter' },
    { turn: 11, start: 26.1, end: 27.3, r: 20.37, e: 427, m: 1026, ev: 'Peak Separation 20.37 AU (t_lag = 10,167 s)' },
    { turn: 12, start: 27.3, end: 28.5, r: 20.06, e: 119, m: 678, ev: 'Einstein Critical (119 EP Remaining)' },
    { turn: 13, start: 28.5, end: 33.4, r: 19.29, e: 0, m: 418, ev: 'Finisher: t_lag = 9,624 s (+32% Flux, 144 EP Hit)' }
  ];

  function formatTimecode(sec) {
    const s = Math.max(0, Number.isFinite(sec) ? sec : 0);
    const m = Math.floor(s / 60);
    const rem = s - m * 60;
    return String(m).padStart(2, '0') + ':' + rem.toFixed(1).padStart(4, '0');
  }

  function setupMotionTheater() {
    const video = document.getElementById('grandFinalVideo');
    const playBtn = document.getElementById('motionPlayBtn');
    const replayBtn = document.getElementById('motionReplayBtn');
    const muteBtn = document.getElementById('motionMuteBtn');
    const seekRange = document.getElementById('motionSeekRange');
    const timecodeEl = document.getElementById('motionTimecode');
    const turnEl = document.getElementById('syncTurnVal');
    const einEl = document.getElementById('syncEinsteinVal');
    const maxEl = document.getElementById('syncMaxwellVal');
    const evEl = document.getElementById('syncEventVal');
    const phaseBtns = document.querySelectorAll('.phase-jump-btn');

    if (!video || !playBtn) return;

    function syncAtTime(t) {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 38.0;
      seekRange.max = String(dur);
      seekRange.value = String(t);
      seekRange.style.setProperty('--progress', (t / dur) * 100 + '%');
      timecodeEl.textContent = formatTimecode(t) + ' / ' + formatTimecode(dur);

      phaseBtns.forEach(function (btn) {
        const ps = Number(btn.getAttribute('data-phase-start'));
        const pe = Number(btn.getAttribute('data-phase-end'));
        const active = t >= ps && (t < pe || (pe >= 38 && t >= pe));
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      if (t < 5.5) {
        turnEl.textContent = 'Phase 1: Face-Off (16.25 AU)';
        einEl.textContent = '10,000 EP';
        maxEl.textContent = '10,000 EP';
        evEl.textContent = 'Mercury Budget Locked (2.97 x 10^40 J)';
        return;
      }
      if (t >= 33.4) {
        turnEl.textContent = 'Champion Monograph';
        einEl.textContent = '0 EP (Depleted)';
        maxEl.textContent = '418 EP (1.24e39 J)';
        evEl.textContent = 'ULTIMATE CHAMPION: MAXWELL (0 Violations)';
        return;
      }

      let active = MOTION_TURNS[0];
      for (let i = 0; i < MOTION_TURNS.length; i++) {
        if (t >= MOTION_TURNS[i].start) active = MOTION_TURNS[i];
      }
      turnEl.textContent = 'Turn ' + active.turn + ' / 13 · r = ' + active.r.toFixed(2) + ' AU';
      einEl.textContent = active.e.toLocaleString() + ' EP';
      maxEl.textContent = active.m.toLocaleString() + ' EP';
      evEl.textContent = active.ev;
    }

    function updatePlayLabel() {
      const playing = !video.paused && !video.ended;
      playBtn.textContent = playing ? 'Pause' : 'Play';
      playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    }

    playBtn.addEventListener('click', function () {
      if (video.paused || video.ended) {
        if (video.ended) video.currentTime = 0;
        video.play().catch(function () {});
      } else {
        video.pause();
      }
    });

    replayBtn.addEventListener('click', function () {
      video.currentTime = 0;
      syncAtTime(0);
      video.play().catch(function () {});
    });

    muteBtn.addEventListener('click', function () {
      video.muted = !video.muted;
      muteBtn.textContent = video.muted ? 'Muted' : 'Audio On';
      muteBtn.setAttribute('aria-pressed', video.muted ? 'true' : 'false');
    });

    seekRange.addEventListener('input', function (e) {
      const target = Number(e.target.value);
      video.currentTime = target;
      syncAtTime(target);
    });

    phaseBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const start = Number(btn.getAttribute('data-phase-start'));
        video.currentTime = start;
        syncAtTime(start);
        video.play().catch(function () {});
      });
    });

    video.addEventListener('play', updatePlayLabel);
    video.addEventListener('pause', updatePlayLabel);
    video.addEventListener('ended', updatePlayLabel);
    video.addEventListener('timeupdate', function () {
      syncAtTime(video.currentTime);
    });
    video.addEventListener('loadedmetadata', function () {
      syncAtTime(video.currentTime);
    });

    syncAtTime(0);
  }

  function init() {
    const canvas = document.getElementById('whiteVoidCanvas');
    arenaController = new WhiteVoidArena.WhiteVoidArenaController(canvas, {
      clans: Data.CLANS,
      onInspect: updateScarTooltip
    });

    bindGlobalEvents();
    setupMotionTheater();
    runAndRender(202612);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
