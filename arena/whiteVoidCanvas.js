(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BattleOfLaws = root.BattleOfLaws || {};
    root.BattleOfLaws.WhiteVoidArena = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function hashSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeLocalRng(seedVal) {
    let s = seedVal >>> 0 || 1;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function WhiteVoidArenaController(canvas, options) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onInspect = (options && options.onInspect) || function () {};
    this.clans = (options && options.clans) || {};
    this.allScars = [];
    this.visibleScars = [];
    this.stageIndex = 4;
    this.clanFilter = 'all';
    this.cumulative = true;
    this.hoveredScar = null;
    this.pinnedScar = null;
    this.width = 960;
    this.height = 540;
    this.scale = 1;
    this.cx = 480;
    this.cy = 270;
    this.auToPx = 4.5;

    this._bindEvents();
    this.resize();
  }

  WhiteVoidArenaController.prototype._bindEvents = function () {
    const self = this;

    this.canvas.addEventListener('pointermove', function (e) {
      const hit = self._hitTest(e.clientX, e.clientY);
      if (hit !== self.hoveredScar) {
        self.hoveredScar = hit;
        self.canvas.style.cursor = hit ? 'pointer' : 'crosshair';
        self.render();
        if (!self.pinnedScar) {
          self.onInspect(hit, self._toCanvasScreenPos(hit), false);
        }
      } else if (hit && !self.pinnedScar) {
        self.onInspect(hit, self._toCanvasScreenPos(hit), false);
      }
    });

    this.canvas.addEventListener('pointerleave', function () {
      if (self.hoveredScar) {
        self.hoveredScar = null;
        self.render();
        if (!self.pinnedScar) {
          self.onInspect(null, null, false);
        }
      }
    });

    this.canvas.addEventListener('click', function (e) {
      const hit = self._hitTest(e.clientX, e.clientY);
      if (hit) {
        self.pinnedScar = self.pinnedScar && self.pinnedScar.id === hit.id ? null : hit;
        self.render();
        self.onInspect(self.pinnedScar, self._toCanvasScreenPos(self.pinnedScar), Boolean(self.pinnedScar));
      } else if (self.pinnedScar) {
        self.pinnedScar = null;
        self.render();
        self.onInspect(null, null, false);
      }
    });

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(function () {
        self.resize();
      });
      this._ro.observe(this.canvas.parentElement || this.canvas);
    } else {
      window.addEventListener('resize', function () {
        self.resize();
      });
    }
  };

  WhiteVoidArenaController.prototype.resize = function () {
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(320, Math.min(580, Math.floor(w * 0.56)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.cx = w * 0.5;
    this.cy = h * 0.5;
    this.auToPx = (Math.min(w, h) * 0.445) / 50;
    this.render();
  };

  WhiteVoidArenaController.prototype.setData = function (scars, stageIndex) {
    this.allScars = scars || [];
    if (typeof stageIndex === 'number') this.stageIndex = stageIndex;
    this.hoveredScar = null;
    this.pinnedScar = null;
    this._recomputeVisible();
    this.render();
    this.onInspect(null, null, false);
  };

  WhiteVoidArenaController.prototype.setStage = function (stageIndex) {
    this.stageIndex = stageIndex;
    this.pinnedScar = null;
    this.hoveredScar = null;
    this._recomputeVisible();
    this.render();
    this.onInspect(null, null, false);
  };

  WhiteVoidArenaController.prototype.setClanFilter = function (clanId) {
    this.clanFilter = clanId || 'all';
    this.pinnedScar = null;
    this._recomputeVisible();
    this.render();
    this.onInspect(null, null, false);
  };

  WhiteVoidArenaController.prototype.setCumulative = function (flag) {
    this.cumulative = Boolean(flag);
    this.pinnedScar = null;
    this._recomputeVisible();
    this.render();
    this.onInspect(null, null, false);
  };

  WhiteVoidArenaController.prototype.selectScarById = function (scarId) {
    const found = this.visibleScars.find(function (s) {
      return s.id === scarId;
    });
    this.pinnedScar = found || null;
    this.render();
    this.onInspect(this.pinnedScar, this._toCanvasScreenPos(this.pinnedScar), Boolean(this.pinnedScar));
  };

  WhiteVoidArenaController.prototype.getVisibleScars = function () {
    return this.visibleScars;
  };

  WhiteVoidArenaController.prototype._recomputeVisible = function () {
    const self = this;
    if (this.stageIndex <= 0) {
      this.visibleScars = [];
      return;
    }
    this.visibleScars = this.allScars.filter(function (s) {
      const stageMatch = self.cumulative ? s.stageIndex <= self.stageIndex : s.stageIndex === self.stageIndex;
      const clanMatch = self.clanFilter === 'all' || s.clan === self.clanFilter;
      return stageMatch && clanMatch;
    });
  };

  WhiteVoidArenaController.prototype._auToCanvas = function (xAU, yAU) {
    return {
      x: this.cx + xAU * this.auToPx,
      y: this.cy + yAU * this.auToPx
    };
  };

  WhiteVoidArenaController.prototype._toCanvasScreenPos = function (scar) {
    if (!scar) return null;
    const pt = this._auToCanvas(scar.x, scar.y);
    return {
      x: pt.x,
      y: pt.y,
      width: this.width,
      height: this.height
    };
  };

  WhiteVoidArenaController.prototype._hitTest = function (clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    // Search top-most (latest stage) scars first so Grand Final / Knockout scars prioritize cleanly.
    let best = null;
    let bestDist = Infinity;
    for (let i = this.visibleScars.length - 1; i >= 0; i--) {
      const s = this.visibleScars[i];
      const pos = this._auToCanvas(s.x, s.y);
      const hitRadius = Math.max(14, s.radius * this.auToPx * 0.95);
      const d = Math.hypot(px - pos.x, py - pos.y);
      if (d <= hitRadius && d < bestDist) {
        best = s;
        bestDist = d;
      }
    }
    return best;
  };

  WhiteVoidArenaController.prototype._warpPoint = function (x, y, gravityWells) {
    let wx = x;
    let wy = y;
    for (let i = 0; i < gravityWells.length; i++) {
      const g = gravityWells[i];
      const dx = wx - g.x;
      const dy = wy - g.y;
      const distSq = dx * dx + dy * dy;
      const soft = g.r * g.r * 1.1 + 120;
      const pull = (g.strength * g.r * g.r) / (distSq + soft);
      const clampPull = Math.min(0.42, pull);
      wx -= dx * clampPull;
      wy -= dy * clampPull;
    }
    return { x: wx, y: wy };
  };

  WhiteVoidArenaController.prototype._drawSpacetimeGrid = function (ctx, gravityWells) {
    // Sterile Pure White Void base (#FFFFFF with faint radial gallery depth to #F8F9FA)
    const bgGrad = ctx.createRadialGradient(this.cx, this.cy, 20, this.cx, this.cy, Math.max(this.width, this.height) * 0.65);
    bgGrad.addColorStop(0, '#ffffff');
    bgGrad.addColorStop(1, '#f8f9fa');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Ultra-thin light-grey spacetime Cartesian coordinate grid with live gravitational warping
    const step = Math.max(22, Math.round(this.auToPx * 5));
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 0.75;

    const cols = Math.ceil(this.width / step);
    const rows = Math.ceil(this.height / step);
    const subSamples = 18;

    for (let x = this.cx % step; x <= this.width; x += step) {
      ctx.beginPath();
      for (let s = 0; s <= subSamples; s++) {
        const py = (s / subSamples) * this.height;
        const p = gravityWells.length ? this._warpPoint(x, py, gravityWells) : { x: x, y: py };
        if (s === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    for (let y = this.cy % step; y <= this.height; y += step) {
      ctx.beginPath();
      for (let s = 0; s <= subSamples; s++) {
        const px = (s / subSamples) * this.width;
        const p = gravityWells.length ? this._warpPoint(px, y, gravityWells) : { x: px, y: y };
        if (s === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    // Primary axes
    ctx.strokeStyle = '#d4d8e0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, this.cy);
    ctx.lineTo(this.width, this.cy);
    ctx.moveTo(this.cx, 0);
    ctx.lineTo(this.cx, this.height);
    ctx.stroke();

    // Solar System radial AU boundary rings (10, 25, 40, 50 AU escape limit)
    const rings = [10, 25, 40, 50];
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < rings.length; i++) {
      const au = rings[i];
      const radPx = au * this.auToPx;
      ctx.save();
      ctx.beginPath();
      if (au === 50) {
        ctx.strokeStyle = '#9ca3af';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([5, 5]);
      } else {
        ctx.strokeStyle = '#e2e6ed';
        ctx.lineWidth = 0.85;
      }
      ctx.arc(this.cx, this.cy, radPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = au === 50 ? '#4b5563' : '#9ca3af';
      ctx.fillText(au === 50 ? '50 AU LIMIT' : au + ' AU', this.cx + radPx + 5, this.cy - 8);
    }

    // Origin marker (Solar barycenter)
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  };

  WhiteVoidArenaController.prototype._drawGravityScar = function (ctx, scar, pos, radPx, rng) {
    // Deep black gravitational lensing rings, warped orbit arcs, and micro-singularity core
    const grad = ctx.createRadialGradient(pos.x, pos.y, radPx * 0.08, pos.x, pos.y, radPx * 1.45);
    grad.addColorStop(0, 'rgba(9, 10, 14, ' + (0.94 * scar.intensity).toFixed(2) + ')');
    grad.addColorStop(0.28, 'rgba(17, 19, 24, ' + (0.62 * scar.intensity).toFixed(2) + ')');
    grad.addColorStop(0.55, 'rgba(30, 41, 59, ' + (0.16 * scar.intensity).toFixed(2) + ')');
    grad.addColorStop(1, 'rgba(17, 19, 24, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radPx * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Crisp Einstein lensing rings
    const ringCount = scar.isChampionFinisher ? 5 : 3;
    for (let i = 1; i <= ringCount; i++) {
      ctx.strokeStyle = i === 1 ? 'rgba(9, 10, 14, 0.85)' : 'rgba(30, 41, 59, ' + (0.55 / i).toFixed(2) + ')';
      ctx.lineWidth = i === 1 ? 1.6 : 0.9;
      ctx.beginPath();
      ctx.ellipse(
        pos.x,
        pos.y,
        radPx * (0.42 + i * 0.28),
        radPx * (0.34 + i * 0.24),
        scar.seedAngle + i * 0.2,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    // Event horizon singularity pinhole
    ctx.fillStyle = '#050608';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, Math.max(3, radPx * 0.22), 0, Math.PI * 2);
    ctx.fill();

    // Subtle white photon-ring rim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, Math.max(3.8, radPx * 0.25), 0, Math.PI * 2);
    ctx.stroke();
  };

  WhiteVoidArenaController.prototype._drawQuantumScar = function (ctx, scar, pos, radPx, rng) {
    // Ghostly overlapping wave-interference ripples (double-slit pattern)
    const offset = radPx * 0.34;
    const p1 = { x: pos.x - Math.cos(scar.seedAngle) * offset, y: pos.y - Math.sin(scar.seedAngle) * offset };
    const p2 = { x: pos.x + Math.cos(scar.seedAngle) * offset, y: pos.y + Math.sin(scar.seedAngle) * offset };

    const ripples = scar.isChampionFinisher ? 6 : 4;
    for (let r = 1; r <= ripples; r++) {
      const rr = (radPx * 1.35 * r) / ripples;
      ctx.strokeStyle = 'rgba(2, 132, 199, ' + (0.48 - r * 0.06).toFixed(2) + ')';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.arc(p1.x, p1.y, rr, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(14, 116, 144, ' + (0.40 - r * 0.05).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(p2.x, p2.y, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Static / glitch probability cloud + missing pixelated void patches
    const blocks = scar.isChampionFinisher ? 26 : 14;
    for (let b = 0; b < blocks; b++) {
      const ang = rng() * Math.PI * 2;
      const dist = rng() * radPx * 1.15;
      const bx = pos.x + Math.cos(ang) * dist;
      const by = pos.y + Math.sin(ang) * dist;
      const sz = 2.5 + rng() * (scar.isChampionFinisher ? 6 : 4);
      const isVoidPatch = b % 3 === 0;
      ctx.fillStyle = isVoidPatch
        ? 'rgba(15, 23, 42, ' + (0.72 * scar.intensity).toFixed(2) + ')'
        : 'rgba(3, 105, 161, ' + (0.28 + rng() * 0.35).toFixed(2) + ')';
      ctx.fillRect(Math.round(bx), Math.round(by), Math.round(sz), Math.round(sz));
      if (isVoidPatch) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(Math.round(bx), Math.round(by), Math.round(sz), Math.round(sz));
      }
    }
  };

  WhiteVoidArenaController.prototype._drawEMScar = function (ctx, scar, pos, radPx, rng) {
    const targetPos = this._auToCanvas(scar.targetX, scar.targetY);

    // High-contrast plasma burn trail from source to target
    const trailGrad = ctx.createLinearGradient(targetPos.x, targetPos.y, pos.x, pos.y);
    trailGrad.addColorStop(0, 'rgba(234, 88, 12, 0.08)');
    trailGrad.addColorStop(0.6, 'rgba(194, 65, 12, 0.45)');
    trailGrad.addColorStop(1, 'rgba(28, 25, 23, 0.78)');
    ctx.strokeStyle = trailGrad;
    ctx.lineWidth = scar.isChampionFinisher ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(targetPos.x, targetPos.y);
    const segs = 6;
    for (let s = 1; s < segs; s++) {
      const t = s / segs;
      const jx = (rng() - 0.5) * radPx * 0.55;
      const jy = (rng() - 0.5) * radPx * 0.55;
      ctx.lineTo(targetPos.x + (pos.x - targetPos.x) * t + jx, targetPos.y + (pos.y - targetPos.y) * t + jy);
    }
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    // Prismatic radiation rings
    const prismColors = ['rgba(2, 132, 199, 0.35)', 'rgba(217, 119, 6, 0.55)', 'rgba(190, 18, 60, 0.35)'];
    for (let p = 0; p < prismColors.length; p++) {
      ctx.strokeStyle = prismColors[p];
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radPx * (0.72 + p * 0.19), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sharp jagged Lichtenberg arc-scorch forks
    const branches = scar.isChampionFinisher ? 8 : 5;
    for (let b = 0; b < branches; b++) {
      let curX = pos.x;
      let curY = pos.y;
      const baseAngle = scar.seedAngle + (b / branches) * Math.PI * 2 + (rng() - 0.5) * 0.4;
      ctx.strokeStyle = b % 2 === 0 ? 'rgba(28, 25, 23, 0.84)' : 'rgba(194, 65, 12, 0.78)';
      ctx.lineWidth = b % 2 === 0 ? 1.3 : 0.9;
      ctx.beginPath();
      ctx.moveTo(curX, curY);
      const steps = 5;
      for (let st = 1; st <= steps; st++) {
        const len = (radPx * (0.95 + rng() * 0.55)) / steps;
        const a = baseAngle + (rng() - 0.5) * 0.85;
        curX += Math.cos(a) * len;
        curY += Math.sin(a) * len;
        ctx.lineTo(curX, curY);
      }
      ctx.stroke();
    }
  };

  WhiteVoidArenaController.prototype._drawThermoScar = function (ctx, scar, pos, radPx, rng) {
    // Spreading ash-grey thermal decay zone
    const ashGrad = ctx.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, radPx * 1.55);
    ashGrad.addColorStop(0, 'rgba(71, 85, 105, ' + (0.48 * scar.intensity).toFixed(2) + ')');
    ashGrad.addColorStop(0.5, 'rgba(100, 116, 139, ' + (0.24 * scar.intensity).toFixed(2) + ')');
    ashGrad.addColorStop(0.8, 'rgba(159, 18, 57, ' + (0.10 * scar.intensity).toFixed(2) + ')');
    ashGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');
    ctx.fillStyle = ashGrad;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radPx * 1.55, 0, Math.PI * 2);
    ctx.fill();

    // Heat-distortion wavy contour rings
    ctx.strokeStyle = 'rgba(159, 18, 57, 0.36)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const wobble = Math.sin(a * 5 + scar.seedAngle) * radPx * 0.11;
      const rx = pos.x + Math.cos(a) * (radPx * 1.05 + wobble);
      const ry = pos.y + Math.sin(a) * (radPx * 1.05 + wobble);
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.stroke();

    // Crystallized hexagonal entropy frost lattice
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.72)';
    ctx.lineWidth = 1.05;
    const arms = 6;
    for (let i = 0; i < arms; i++) {
      const ang = scar.seedAngle + (i / arms) * Math.PI * 2;
      const len = radPx * (0.72 + (i % 2) * 0.18);
      const ex = pos.x + Math.cos(ang) * len;
      const ey = pos.y + Math.sin(ang) * len;
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(ex, ey);
      // Crystalline side barbs
      const midX = pos.x + Math.cos(ang) * (len * 0.58);
      const midY = pos.y + Math.sin(ang) * (len * 0.58);
      ctx.moveTo(midX, midY);
      ctx.lineTo(midX + Math.cos(ang + 0.65) * (len * 0.28), midY + Math.sin(ang + 0.65) * (len * 0.28));
      ctx.moveTo(midX, midY);
      ctx.lineTo(midX + Math.cos(ang - 0.65) * (len * 0.28), midY + Math.sin(ang - 0.65) * (len * 0.28));
      ctx.stroke();
    }
  };

  WhiteVoidArenaController.prototype._drawMathScar = function (ctx, scar, pos, radPx, rng) {
    // Broken non-Euclidean folded grid tile offset at the fracture origin
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(scar.seedAngle);
    const box = radPx * 1.05;
    ctx.fillStyle = 'rgba(4, 120, 87, 0.06)';
    ctx.fillRect(-box * 0.65, -box * 0.65, box * 1.3, box * 1.3);
    ctx.strokeStyle = 'rgba(6, 95, 70, 0.42)';
    ctx.lineWidth = 0.8;
    const gridN = 4;
    for (let g = 0; g <= gridN; g++) {
      const o = -box * 0.65 + (g / gridN) * box * 1.3;
      ctx.beginPath();
      ctx.moveTo(o, -box * 0.65);
      ctx.lineTo(o + (g - 2) * 2.5, box * 0.65);
      ctx.moveTo(-box * 0.65, o);
      ctx.lineTo(box * 0.65, o - (g - 2) * 2.5);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp geometric fracture polygon & shattered symmetry axes
    const sides = scar.isChampionFinisher ? 7 : 5;
    const verts = [];
    for (let i = 0; i < sides; i++) {
      const a = scar.seedAngle + (i / sides) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const r = radPx * (0.68 + rng() * 0.48);
      verts.push({ x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r });
    }

    ctx.strokeStyle = 'rgba(6, 95, 70, 0.88)';
    ctx.lineWidth = scar.isChampionFinisher ? 1.55 : 1.1;
    ctx.beginPath();
    for (let i = 0; i < verts.length; i++) {
      if (i === 0) ctx.moveTo(verts[i].x, verts[i].y);
      else ctx.lineTo(verts[i].x, verts[i].y);
    }
    ctx.closePath();
    ctx.stroke();

    // Internal fracture chords
    ctx.strokeStyle = 'rgba(5, 150, 105, 0.55)';
    ctx.lineWidth = 0.85;
    for (let i = 0; i < verts.length; i++) {
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(verts[i].x, verts[i].y);
      ctx.stroke();
    }
  };

  WhiteVoidArenaController.prototype.render = function () {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Collect gravity scar wells so the spacetime grid visibly warps around singularities.
    const gravityWells = [];
    for (let i = 0; i < this.visibleScars.length; i++) {
      const s = this.visibleScars[i];
      if (s.clan === 'gravity') {
        const pt = this._auToCanvas(s.x, s.y);
        gravityWells.push({
          x: pt.x,
          y: pt.y,
          r: Math.max(12, s.radius * this.auToPx),
          strength: s.isChampionFinisher ? 0.52 : 0.26 * s.intensity
        });
      }
    }

    this._drawSpacetimeGrid(ctx, gravityWells);

    // Draw scars chronologically from Stage 1 up to Grand Final Champion Finisher.
    for (let i = 0; i < this.visibleScars.length; i++) {
      const scar = this.visibleScars[i];
      const pos = this._auToCanvas(scar.x, scar.y);
      const radPx = Math.max(9, scar.radius * this.auToPx);
      const rng = makeLocalRng(hashSeed(scar.id));

      ctx.save();
      if (scar.clan === 'gravity') this._drawGravityScar(ctx, scar, pos, radPx, rng);
      else if (scar.clan === 'quantum') this._drawQuantumScar(ctx, scar, pos, radPx, rng);
      else if (scar.clan === 'em') this._drawEMScar(ctx, scar, pos, radPx, rng);
      else if (scar.clan === 'thermo') this._drawThermoScar(ctx, scar, pos, radPx, rng);
      else this._drawMathScar(ctx, scar, pos, radPx, rng);

      // High-contrast architectural callout plate for Champion Finisher scar
      if (scar.isChampionFinisher) {
        const ringR = radPx * 1.62;
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        const label = 'CHAMPION FINISHER: ' + scar.scientistName.toUpperCase();
        ctx.font = '600 10px "JetBrains Mono", monospace';
        const metrics = ctx.measureText(label);
        const padX = 8;
        const boxW = metrics.width + padX * 2;
        const boxH = 20;
        const boxX = Math.max(10, Math.min(this.width - boxW - 10, pos.x - boxW * 0.5));
        const boxY = Math.max(10, pos.y - ringR - boxH - 10);

        // Leader tick down to dashed finisher ring
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pos.x, boxY + boxH);
        ctx.lineTo(pos.x, pos.y - ringR);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        ctx.fillStyle = '#111318';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, boxX + boxW * 0.5, boxY + boxH * 0.5 + 0.5);
      }
      ctx.restore();
    }

    // Highlight active hovered or pinned scar with precision reticle
    const activeScar = this.pinnedScar || this.hoveredScar;
    if (activeScar) {
      const p = this._auToCanvas(activeScar.x, activeScar.y);
      const r = Math.max(14, activeScar.radius * this.auToPx * 1.15);
      ctx.save();
      ctx.strokeStyle = '#111318';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();

      // Corner crosshair ticks
      const t = 6;
      ctx.beginPath();
      ctx.moveTo(p.x - r - t, p.y);
      ctx.lineTo(p.x - r + 2, p.y);
      ctx.moveTo(p.x + r - 2, p.y);
      ctx.lineTo(p.x + r + t, p.y);
      ctx.moveTo(p.x, p.y - r - t);
      ctx.lineTo(p.x, p.y - r + 2);
      ctx.moveTo(p.x, p.y + r - 2);
      ctx.lineTo(p.x, p.y + r + t);
      ctx.stroke();
      ctx.restore();
    }

    // Stage 0 clean annotation in bottom-left
    if (this.stageIndex === 0) {
      ctx.fillStyle = '#6b7280';
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('PRISTINE SOLAR SYSTEM MANIFOLD (0 ANOMALIES RECORDED)', 16, this.height - 16);
    }
  };

  return {
    WhiteVoidArenaController: WhiteVoidArenaController
  };
});
