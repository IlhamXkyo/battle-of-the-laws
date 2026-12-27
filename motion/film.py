#!/usr/bin/env python3
"""Battle of the Laws - Grand Final Motion Graphic (Seed #202612)
#1 Albert Einstein vs #3 James Clerk Maxwell (38.0s, 1920x1080, 60fps Rec.709)

Built with MotionIlo v5.5 Python Bespoke Studio (Skia + engine.studio.animate + fx + stage).
"""

from __future__ import annotations

import argparse
import json
import math
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
import skia

PLUGIN_ROOT = Path(os.environ.get("MOTIONILO_ROOT", str(Path.home() / ".gemini" / "config" / "plugins" / "motionilo")))
if PLUGIN_ROOT.exists() and str(PLUGIN_ROOT) not in sys.path:
    sys.path.insert(0, str(PLUGIN_ROOT))

try:
    from engine.studio import animate as an, fx, stage as st
except ImportError as exc:
    raise SystemExit(
        "Optional MotionIlo studio modules not found. Set MOTIONILO_ROOT to a valid "
        "motionilo installation to re-render the video (web simulation requires only a browser/Node.js)."
    ) from exc

BASE_DIR = Path(__file__).resolve().parent
EDIT_PATH = BASE_DIR / "edit.json"
ASSETS_DIR = BASE_DIR / "assets"
OUT_DIR = BASE_DIR / "out"

W, H = 1920, 1080
FPS = 60

# Restrained Editorial White-Void Palette (Zero Neon / Zero Cyberpunk Glow)
COL_PAPER_CENTER = skia.Color(255, 255, 255)
COL_PAPER_EDGE = skia.Color(244, 246, 249)
COL_GRID = skia.Color(221, 227, 236)
COL_GRID_AXIS = skia.Color(196, 204, 216)
COL_INK = skia.Color(17, 19, 24)
COL_CARBON = skia.Color(51, 65, 85)
COL_MUTED = skia.Color(100, 116, 139)
COL_HAIRLINE = skia.Color(203, 213, 225)
COL_COPPER = skia.Color(194, 65, 12)
COL_COPPER_BRIGHT = skia.Color(217, 95, 14)
COL_BRASS = skia.Color(146, 64, 14)
COL_PRISM_CYAN = skia.Color(3, 105, 161)
COL_PRISM_CRIMSON = skia.Color(159, 18, 57)
COL_EMERALD = skia.Color(4, 120, 87)
COL_CARD_BG = skia.Color(255, 255, 255, 242)

# Load edit plan once
EDIT = json.loads(EDIT_PATH.read_text(encoding="utf-8"))
TURNS = EDIT["turns"]
DURATION = float(EDIT["duration_sec"])


def _load_typeface(candidates: list[str]) -> skia.Typeface:
    for p in candidates:
        if os.path.exists(p):
            tf = skia.Typeface.MakeFromFile(p)
            if tf is not None:
                return tf
    return skia.Typeface.MakeDefault()


TF_SANS_BOLD = _load_typeface([
    r"C:\Windows\Fonts\segoeuib.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
    str(PLUGIN_ROOT / "assets" / "fonts" / "Inter-VF.ttf"),
    r"C:\Windows\Fonts\arialbd.ttf",
])
TF_SANS_REG = _load_typeface([
    str(PLUGIN_ROOT / "assets" / "fonts" / "Inter-VF.ttf"),
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
    r"C:\Windows\Fonts\segoeui.ttf",
])
TF_MONO_BOLD = _load_typeface([
    r"C:\Windows\Fonts\consolab.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
    "/System/Library/Fonts/Menlo.ttc",
    r"C:\Windows\Fonts\consola.ttf",
])
TF_MONO_REG = _load_typeface([
    r"C:\Windows\Fonts\consola.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    "/System/Library/Fonts/Menlo.ttc",
    r"C:\Windows\Fonts\consolab.ttf",
])
TF_MATH = _load_typeface([
    r"C:\Windows\Fonts\cambria.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
    r"C:\Windows\Fonts\segoeui.ttf",
])


def _load_portrait(name: str) -> skia.Image | None:
    p = ASSETS_DIR / name
    if not p.exists():
        return None
    return skia.Image.open(str(p))


IMG_EINSTEIN = _load_portrait("einstein.jpg")
IMG_MAXWELL = _load_portrait("maxwell.jpg")


def draw_text(
    canvas: skia.Canvas,
    text: str,
    x: float,
    y: float,
    size: float,
    color: int,
    *,
    tf: skia.Typeface = TF_SANS_REG,
    align: str = "left",
    alpha: float = 1.0,
) -> float:
    """Draw crisp antialiased text with automatic math-symbol fallback (e.g. nabla)."""
    if alpha <= 0.005 or not text:
        return 0.0
    font = skia.Font(tf, size)
    font.setSubpixel(True)
    font.setEdging(skia.Font.Edging.kAntiAlias)

    math_font = skia.Font(TF_MATH, size)
    math_font.setSubpixel(True)
    math_font.setEdging(skia.Font.Edging.kAntiAlias)

    # Split into runs using fallback only for glyphs missing in primary typeface
    runs: list[tuple[skia.Font, str, float]] = []
    cur_use_math = False
    cur_chars: list[str] = []
    for ch in text:
        need_math = tf.unicharToGlyph(ord(ch)) == 0
        if cur_chars and need_math != cur_use_math:
            f = math_font if cur_use_math else font
            s = "".join(cur_chars)
            runs.append((f, s, f.measureText(s)))
            cur_chars = []
        cur_use_math = need_math
        cur_chars.append(ch)
    if cur_chars:
        f = math_font if cur_use_math else font
        s = "".join(cur_chars)
        runs.append((f, s, f.measureText(s)))

    total_w = sum(w for _, _, w in runs)
    cx = x
    if align == "center":
        cx = x - total_w * 0.5
    elif align == "right":
        cx = x - total_w

    a_clamped = max(0.0, min(1.0, float(alpha)))
    c_alpha = max(0, min(255, int(round(((color >> 24) & 0xFF) * a_clamped))))
    paint = skia.Paint(
        Color=(c_alpha << 24) | (color & 0x00FFFFFF),
        AntiAlias=True,
    )
    for f, s, w in runs:
        canvas.drawString(s, cx, y, f, paint)
        cx += w
    return total_w


def draw_portrait_plate(
    canvas: skia.Canvas,
    img: skia.Image | None,
    rect: skia.Rect,
    border_col: int,
    tint_mode: str = "carbon",
    alpha: float = 1.0,
) -> None:
    """Render archival cropped portrait inside crisp architectural frame (zero neon glow)."""
    alpha = max(0.0, min(1.0, float(alpha)))
    if alpha <= 0.01:
        return
    canvas.save()
    rr = skia.RRect.MakeRectXY(rect, 6.0, 6.0)
    canvas.clipRRect(rr, doAntiAlias=True)

    bg_paint = skia.Paint(Color=skia.Color(238, 241, 246, max(0, min(255, int(255 * alpha)))), AntiAlias=True)
    canvas.drawRect(rect, bg_paint)

    if img is not None:
        iw, ih = float(img.width()), float(img.height())
        rw, rh = rect.width(), rect.height()
        scale = max(rw / iw, rh / ih)
        sw, sh = rw / scale, rh / scale
        sx = (iw - sw) * 0.5
        sy = max(0.0, (ih - sh) * 0.18)
        src = skia.Rect.MakeXYWH(sx, sy, sw, sh)

        # Archival monochrome editorial treatment (subtle warm sepia-copper for Maxwell, cool slate for Einstein)
        if tint_mode == "copper":
            mat = [
                0.35, 0.58, 0.12, 0, 0.03,
                0.31, 0.54, 0.11, 0, 0.01,
                0.26, 0.45, 0.10, 0, -0.01,
                0.0, 0.0, 0.0, alpha, 0,
            ]
        else:
            mat = [
                0.31, 0.56, 0.11, 0, 0.01,
                0.31, 0.57, 0.12, 0, 0.01,
                0.33, 0.59, 0.14, 0, 0.02,
                0.0, 0.0, 0.0, alpha, 0,
            ]
        p = skia.Paint(AntiAlias=True)
        p.setColorFilter(skia.ColorFilters.Matrix(mat))
        canvas.drawImageRect(img, src, rect, skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear), p)
    canvas.restore()

    b_alpha = max(0, min(255, int(round(((border_col >> 24) & 0xFF) * alpha))))
    border_paint = skia.Paint(
        Color=(b_alpha << 24) | (border_col & 0x00FFFFFF),
        Style=skia.Paint.kStroke_Style,
        StrokeWidth=2.0,
        AntiAlias=True,
    )
    canvas.drawRRect(rr, border_paint)


def warp_xy(x: float, y: float, wells: list[tuple[float, float, float, float]]) -> tuple[float, float]:
    """Smooth gravitational lensing coordinate warp around active wells."""
    wx, wy = x, y
    for gx, gy, rad, strength in wells:
        if strength <= 1e-4:
            continue
        dx = wx - gx
        dy = wy - gy
        d2 = dx * dx + dy * dy
        soft = rad * rad * 1.15 + 1400.0
        pull = min(0.42, (strength * rad * rad) / (d2 + soft))
        wx -= dx * pull
        wy -= dy * pull
    return wx, wy


def draw_white_void_manifold(
    canvas: skia.Canvas,
    t: float,
    wells: list[tuple[float, float, float, float]],
    reveal: float = 1.0,
    center_y: float = 590.0,
) -> None:
    """Sterile pure White-Void background + genuinely warped spacetime coordinate grid."""
    shader = skia.GradientShader.MakeRadial(
        center=(W * 0.5, center_y),
        radius=W * 0.68,
        colors=[COL_PAPER_CENTER, COL_PAPER_EDGE],
    )
    canvas.drawRect(skia.Rect.MakeWH(W, H), skia.Paint(Shader=shader))

    if reveal <= 0.01:
        return
    reveal = max(0.0, min(1.0, float(reveal)))

    grid_alpha = int(round(255 * min(1.0, reveal)))
    grid_paint = skia.Paint(
        Color=skia.Color(221, 227, 236, grid_alpha),
        Style=skia.Paint.kStroke_Style,
        StrokeWidth=1.0,
        AntiAlias=True,
    )
    step = 76
    samples = 14
    # Vertical spacetime lines (vectorized via NumPy for fast 60fps rendering)
    xs_grid = np.arange(W // 2 % step, W + 1, step, dtype=np.float64)
    ys_samples = np.linspace(0.0, float(H), samples + 1, dtype=np.float64)
    if wells:
        gx_v, gy_v = np.meshgrid(xs_grid, ys_samples)
        wx_v = gx_v.copy()
        wy_v = gy_v.copy()
        for gxw, gyw, rad, strength in wells:
            if strength <= 1e-4:
                continue
            dx = wx_v - gxw
            dy = wy_v - gyw
            d2 = dx * dx + dy * dy
            soft = rad * rad * 1.15 + 1400.0
            pull = np.minimum(0.42, (strength * rad * rad) / (d2 + soft))
            wx_v -= dx * pull
            wy_v -= dy * pull
        for col_i in range(len(xs_grid)):
            path = skia.Path()
            path.moveTo(float(wx_v[0, col_i]), float(wy_v[0, col_i]))
            for s in range(1, samples + 1):
                path.lineTo(float(wx_v[s, col_i]), float(wy_v[s, col_i]))
            canvas.drawPath(path, grid_paint)
    else:
        for gx in xs_grid:
            canvas.drawLine(float(gx), 0.0, float(gx), float(H), grid_paint)

    # Horizontal spacetime lines
    ys_grid = np.arange(int(center_y) % step, H + 1, step, dtype=np.float64)
    xs_samples = np.linspace(0.0, float(W), samples + 1, dtype=np.float64)
    if wells:
        gx_h, gy_h = np.meshgrid(xs_samples, ys_grid)
        wx_h = gx_h.copy()
        wy_h = gy_h.copy()
        for gxw, gyw, rad, strength in wells:
            if strength <= 1e-4:
                continue
            dx = wx_h - gxw
            dy = wy_h - gyw
            d2 = dx * dx + dy * dy
            soft = rad * rad * 1.15 + 1400.0
            pull = np.minimum(0.42, (strength * rad * rad) / (d2 + soft))
            wx_h -= dx * pull
            wy_h -= dy * pull
        for row_i in range(len(ys_grid)):
            path = skia.Path()
            path.moveTo(float(wx_h[row_i, 0]), float(wy_h[row_i, 0]))
            for s in range(1, samples + 1):
                path.lineTo(float(wx_h[row_i, s]), float(wy_h[row_i, s]))
            canvas.drawPath(path, grid_paint)
    else:
        for gy in ys_grid:
            canvas.drawLine(0.0, float(gy), float(W), float(gy), grid_paint)

    # Subtle primary axes
    axis_paint = skia.Paint(
        Color=skia.Color(196, 204, 216, int(190 * min(1.0, reveal))),
        Style=skia.Paint.kStroke_Style,
        StrokeWidth=1.2,
        AntiAlias=True,
    )
    canvas.drawLine(80, center_y, W - 80, center_y, axis_paint)
    canvas.drawLine(W * 0.5, 165, W * 0.5, H - 70, axis_paint)

    # Concentric Solar System orbital reference rings around arena center
    ring_paint = skia.Paint(
        Color=skia.Color(208, 215, 226, int(170 * min(1.0, reveal))),
        Style=skia.Paint.kStroke_Style,
        StrokeWidth=1.0,
        AntiAlias=True,
    )
    dash_paint = skia.Paint(
        Color=skia.Color(148, 163, 184, int(185 * min(1.0, reveal))),
        Style=skia.Paint.kStroke_Style,
        StrokeWidth=1.2,
        AntiAlias=True,
        PathEffect=skia.DashPathEffect.Make([7.0, 6.0], 0.0),
    )
    for r_px, dashed in ((170.0, False), (320.0, False), (465.0, True)):
        rr = r_px * min(1.0, reveal)
        canvas.drawCircle(W * 0.5, center_y, rr, dash_paint if dashed else ring_paint)

    # Crisp corner registration hairlines (editorial scientific map frame)
    tick_paint = skia.Paint(
        Color=skia.Color(148, 163, 184, int(200 * reveal)),
        Style=skia.Paint.kStroke_Style,
        StrokeWidth=1.5,
        AntiAlias=True,
    )
    m = 36
    L = 18
    for cx, cy, sx, sy in (
        (m, m, 1, 1),
        (W - m, m, -1, 1),
        (m, H - m, 1, -1),
        (W - m, H - m, -1, -1),
    ):
        canvas.drawLine(cx, cy, cx + sx * L, cy, tick_paint)
        canvas.drawLine(cx, cy, cx, cy + sy * L, tick_paint)


def draw_gravity_scar(canvas: skia.Canvas, x: float, y: float, radius: float, intensity: float, seed_ang: float) -> None:
    intensity = max(0.0, min(1.0, float(intensity)))
    if intensity <= 0.01:
        return
    grad = skia.GradientShader.MakeRadial(
        center=(x, y),
        radius=radius * 1.45,
        colors=[
            skia.Color(12, 14, 18, int(215 * intensity)),
            skia.Color(30, 41, 59, int(115 * intensity)),
            skia.Color(51, 65, 85, 0),
        ],
        positions=[0.0, 0.36, 1.0],
    )
    canvas.drawCircle(x, y, radius * 1.45, skia.Paint(Shader=grad, AntiAlias=True))

    for i in range(1, 4):
        canvas.save()
        canvas.translate(x, y)
        canvas.rotate(math.degrees(seed_ang) + i * 19.0)
        al = int(round((190 / i) * intensity))
        p = skia.Paint(
            Color=skia.Color(17, 19, 24, al),
            Style=skia.Paint.kStroke_Style,
            StrokeWidth=1.7 if i == 1 else 1.0,
            AntiAlias=True,
        )
        rx = radius * (0.42 + i * 0.28)
        ry = radius * (0.34 + i * 0.24)
        canvas.drawOval(skia.Rect.MakeXYWH(-rx, -ry, rx * 2, ry * 2), p)
        canvas.restore()

    canvas.drawCircle(x, y, max(4.0, radius * 0.20), skia.Paint(Color=skia.Color(8, 10, 14, int(240 * intensity)), AntiAlias=True))
    canvas.drawCircle(
        x,
        y,
        max(5.5, radius * 0.24),
        skia.Paint(Color=skia.Color(255, 255, 255, int(210 * intensity)), Style=skia.Paint.kStroke_Style, StrokeWidth=1.0, AntiAlias=True),
    )


def draw_em_scar(
    canvas: skia.Canvas,
    x: float,
    y: float,
    src_x: float,
    src_y: float,
    radius: float,
    intensity: float,
    seed_val: int,
) -> None:
    intensity = max(0.0, min(1.0, float(intensity)))
    if intensity <= 0.01:
        return
    rng = np.random.default_rng(seed_val)

    # Prismatic refraction rings (spectral physics)
    prism = (
        (COL_PRISM_CYAN, 0.78, 0.34),
        (COL_COPPER, 0.96, 0.58),
        (COL_PRISM_CRIMSON, 1.15, 0.34),
    )
    for col, mult, a_fac in prism:
        p = skia.Paint(
            Color=(int(255 * a_fac * intensity) << 24) | (col & 0x00FFFFFF),
            Style=skia.Paint.kStroke_Style,
            StrokeWidth=1.35,
            AntiAlias=True,
        )
        canvas.drawCircle(x, y, radius * mult, p)

    # Sharp copper plasma burn line from emitter toward target
    trail = skia.Path()
    trail.moveTo(src_x, src_y)
    segs = 7
    for s in range(1, segs):
        u = s / segs
        px = src_x + (x - src_x) * u + float(rng.uniform(-14.0, 14.0))
        py = src_y + (y - src_y) * u + float(rng.uniform(-14.0, 14.0))
        trail.lineTo(px, py)
    trail.lineTo(x, y)
    canvas.drawPath(
        trail,
        skia.Paint(
            Color=skia.Color(194, 65, 12, int(115 * intensity)),
            Style=skia.Paint.kStroke_Style,
            StrokeWidth=1.5,
            AntiAlias=True,
        ),
    )

    # Lichtenberg jagged copper/carbon arc-scorch forks
    branches = 6
    for b in range(branches):
        base_ang = (b / branches) * math.tau + float(rng.uniform(-0.3, 0.3))
        path = skia.Path()
        cx, cy = x, y
        path.moveTo(cx, cy)
        for _ in range(5):
            ang = base_ang + float(rng.uniform(-0.65, 0.65))
            step_l = radius * float(rng.uniform(0.18, 0.31))
            cx += math.cos(ang) * step_l
            cy += math.sin(ang) * step_l
            path.lineTo(cx, cy)
        col = skia.Color(28, 25, 23, int(200 * intensity)) if b % 2 == 0 else skia.Color(194, 65, 12, int(210 * intensity))
        canvas.drawPath(path, skia.Paint(Color=col, Style=skia.Paint.kStroke_Style, StrokeWidth=1.5 if b % 2 == 0 else 1.15, AntiAlias=True))


def draw_light_cone_wedge(
    canvas: skia.Canvas,
    origin_x: float,
    origin_y: float,
    target_x: float,
    target_y: float,
    progress: float,
    color: int,
    alpha: float,
) -> None:
    """Clean geometric Minkowski light-cone sweep highlighting Relativistic Light-Cone Preemption."""
    alpha = max(0.0, min(1.0, float(alpha)))
    if progress <= 0.01 or alpha <= 0.01:
        return
    dx = target_x - origin_x
    dy = target_y - origin_y
    dist = math.hypot(dx, dy)
    ux, uy = dx / max(1.0, dist), dy / max(1.0, dist)
    nx, ny = -uy, ux

    reach = dist * progress
    half_spread = 115.0 * progress
    tip_x = origin_x + ux * reach
    tip_y = origin_y + uy * reach

    p_fill = skia.Path()
    p_fill.moveTo(origin_x, origin_y)
    p_fill.lineTo(tip_x + nx * half_spread, tip_y + ny * half_spread)
    p_fill.lineTo(tip_x - nx * half_spread, tip_y - ny * half_spread)
    p_fill.close()

    fill_paint = skia.Paint(
        Color=(int(38 * alpha) << 24) | (color & 0x00FFFFFF),
        Style=skia.Paint.kFill_Style,
        AntiAlias=True,
    )
    canvas.drawPath(p_fill, fill_paint)

    edge_paint = skia.Paint(
        Color=(int(215 * alpha) << 24) | (color & 0x00FFFFFF),
        Style=skia.Paint.kStroke_Style,
        StrokeWidth=2.0,
        AntiAlias=True,
    )
    canvas.drawLine(origin_x, origin_y, tip_x + nx * half_spread, tip_y + ny * half_spread, edge_paint)
    canvas.drawLine(origin_x, origin_y, tip_x - nx * half_spread, tip_y - ny * half_spread, edge_paint)

    # Wavefront chord line at leading edge
    dash = skia.Paint(
        Color=(int(180 * alpha) << 24) | (color & 0x00FFFFFF),
        Style=skia.Paint.kStroke_Style,
        StrokeWidth=1.5,
        AntiAlias=True,
        PathEffect=skia.DashPathEffect.Make([6.0, 5.0], 0.0),
    )
    canvas.drawLine(tip_x + nx * half_spread, tip_y + ny * half_spread, tip_x - nx * half_spread, tip_y - ny * half_spread, dash)


def draw_ep_hud(
    canvas: skia.Canvas,
    einstein_ep: float,
    maxwell_ep: float,
    active_turn: int,
    distance_au: float,
    tlag_s: int,
    hud_alpha: float,
    hud_y_offset: float,
    einstein_shake: float = 0.0,
    maxwell_shake: float = 0.0,
    phase_tag: str = "",
) -> None:
    """Editorial top telemetry HUD with live animated EP bars, portraits, equations, and AU scale."""
    hud_alpha = max(0.0, min(1.0, float(hud_alpha)))
    if hud_alpha <= 0.01:
        return
    canvas.save()
    canvas.translate(0.0, hud_y_offset)

    # Top sleek telemetry bar background
    bar_rect = skia.Rect.MakeXYWH(48, 32, W - 96, 122)
    canvas.drawRRect(
        skia.RRect.MakeRectXY(bar_rect, 8.0, 8.0),
        skia.Paint(Color=skia.Color(255, 255, 255, int(242 * hud_alpha)), AntiAlias=True),
    )
    canvas.drawRRect(
        skia.RRect.MakeRectXY(bar_rect, 8.0, 8.0),
        skia.Paint(
            Color=skia.Color(203, 213, 225, int(255 * hud_alpha)),
            Style=skia.Paint.kStroke_Style,
            StrokeWidth=1.5,
            AntiAlias=True,
        ),
    )

    # LEFT: #1 Albert Einstein
    ex = 68 + einstein_shake
    draw_portrait_plate(canvas, IMG_EINSTEIN, skia.Rect.MakeXYWH(ex, 48, 76, 90), COL_INK, "carbon", hud_alpha)
    draw_text(canvas, "#1 ALBERT EINSTEIN", ex + 92, 68, 22, COL_INK, tf=TF_SANS_BOLD, alpha=hud_alpha)
    draw_text(canvas, "G_μν = (8πG / c⁴) T_μν", ex + 92, 92, 15, COL_MUTED, tf=TF_MONO_REG, alpha=hud_alpha)

    # Einstein EP Bar
    bar_w = 500.0
    bar_x = ex + 92
    bar_y = 108.0
    canvas.drawRRect(
        skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(bar_x, bar_y, bar_w, 16), 3.0, 3.0),
        skia.Paint(Color=skia.Color(226, 232, 240, int(255 * hud_alpha)), AntiAlias=True),
    )
    e_frac = max(0.0, min(1.0, einstein_ep / 10000.0))
    e_col = COL_PRISM_CRIMSON if einstein_ep <= 500 else COL_INK
    if e_frac > 0.001:
        canvas.drawRRect(
            skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(bar_x, bar_y, bar_w * e_frac, 16), 3.0, 3.0),
            skia.Paint(Color=(int(255 * hud_alpha) << 24) | (e_col & 0x00FFFFFF), AntiAlias=True),
        )
    draw_text(
        canvas,
        f"{int(round(einstein_ep)):,} EP",
        bar_x + bar_w,
        68,
        24,
        e_col,
        tf=TF_MONO_BOLD,
        align="right",
        alpha=hud_alpha,
    )
    if einstein_ep <= 0.5:
        draw_text(canvas, "ENERGY DEPLETED", bar_x + bar_w, 92, 13, COL_PRISM_CRIMSON, tf=TF_MONO_BOLD, align="right", alpha=hud_alpha)

    # CENTER: Turn & Solar System Separation Caliper
    cx = W * 0.5
    div_p = skia.Paint(Color=skia.Color(226, 232, 240, int(255 * hud_alpha)), Style=skia.Paint.kStroke_Style, StrokeWidth=1.2)
    canvas.drawLine(cx - 175, 48, cx - 175, 138, div_p)
    canvas.drawLine(cx + 175, 48, cx + 175, 138, div_p)

    turn_label = f"TURN {active_turn} / 13" if active_turn > 0 else "PRE-CLASH"
    draw_text(canvas, turn_label, cx, 67, 17, COL_INK, tf=TF_MONO_BOLD, align="center", alpha=hud_alpha)
    draw_text(canvas, f"r = {distance_au:.2f} AU", cx, 98, 25, COL_COPPER, tf=TF_MONO_BOLD, align="center", alpha=hud_alpha)
    sub_center = f"t_lag = {tlag_s:,} s" if active_turn > 0 else phase_tag
    draw_text(canvas, sub_center, cx, 125, 14, COL_MUTED, tf=TF_MONO_REG, align="center", alpha=hud_alpha)

    # RIGHT: #3 James Clerk Maxwell
    rx = W - 68 + maxwell_shake
    draw_portrait_plate(canvas, IMG_MAXWELL, skia.Rect.MakeXYWH(rx - 76, 48, 76, 90), COL_COPPER, "copper", hud_alpha)
    draw_text(canvas, "#3 JAMES CLERK MAXWELL", rx - 92, 68, 22, COL_INK, tf=TF_SANS_BOLD, align="right", alpha=hud_alpha)
    draw_text(canvas, "∇×B = μ₀J + μ₀ε₀ ∂E/∂t", rx - 92, 92, 15, COL_BRASS, tf=TF_MONO_REG, align="right", alpha=hud_alpha)

    m_bar_x = rx - 92 - bar_w
    canvas.drawRRect(
        skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(m_bar_x, bar_y, bar_w, 16), 3.0, 3.0),
        skia.Paint(Color=skia.Color(226, 232, 240, int(255 * hud_alpha)), AntiAlias=True),
    )
    m_frac = max(0.0, min(1.0, maxwell_ep / 10000.0))
    if m_frac > 0.001:
        fill_w = bar_w * m_frac
        canvas.drawRRect(
            skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(m_bar_x + (bar_w - fill_w), bar_y, fill_w, 16), 3.0, 3.0),
            skia.Paint(Color=(int(255 * hud_alpha) << 24) | (COL_COPPER & 0x00FFFFFF), AntiAlias=True),
        )
    draw_text(
        canvas,
        f"{int(round(maxwell_ep)):,} EP",
        m_bar_x,
        68,
        24,
        COL_COPPER,
        tf=TF_MONO_BOLD,
        align="left",
        alpha=hud_alpha,
    )
    if maxwell_ep > einstein_ep + 100:
        draw_text(
            canvas,
            f"+{int(round(maxwell_ep - einstein_ep)):,} EP LEAD",
            m_bar_x,
            92,
            13,
            COL_EMERALD,
            tf=TF_MONO_BOLD,
            align="left",
            alpha=hud_alpha,
        )

    canvas.restore()


# Pre-build deterministic MotionIlo DynamicsTracks so every entrance & recoil obeys 2nd-order fluid physics
TRACK_TITLE = an.DynamicsTrack([(0.0, 0.0), (0.15, 1.0)], preset="ui_crisp")
TRACK_E_CARD = an.DynamicsTrack([(0.0, 0.0), (1.05, 0.0), (1.15, 1.0)], preset="card_lively")
TRACK_M_CARD = an.DynamicsTrack([(0.0, 0.0), (1.28, 0.0), (1.38, 1.0)], preset="card_lively")
TRACK_SCALE = an.DynamicsTrack([(0.0, 0.0), (2.35, 0.0), (2.45, 1.0)], preset="ui_crisp")
TRACK_TURN6_BANNER = an.DynamicsTrack([(0.0, 0.0), (17.55, 0.0), (17.65, 1.0), (20.95, 1.0), (21.05, 0.0)], preset="ui_crisp")
TRACK_CHAMP_CARD = an.DynamicsTrack([(0.0, 0.0), (33.45, 0.0), (33.55, 1.0)], preset="card_lively")
TRACK_CHAMP_BADGE = an.DynamicsTrack([(0.0, 0.0), (34.20, 0.0), (34.30, 1.0)], preset="ui_crisp")


def _precompute_scars() -> list[dict]:
    """Deterministic physical scar positions corresponding to each completed Grand Final turn."""
    rng = np.random.default_rng(202612)
    scars = []
    for tr in TURNS:
        tn = tr["turn"]
        # Einstein gravity scar lands on right-center zone; Maxwell EM scar lands on left-center zone
        ex = 1140.0 + float(rng.uniform(-160.0, 220.0))
        ey = 590.0 + float(rng.uniform(-175.0, 175.0))
        mx = 760.0 + float(rng.uniform(-220.0, 160.0))
        my = 590.0 + float(rng.uniform(-175.0, 175.0))
        if tn == 13:
            mx, my = 470.0, 595.0
        scars.append({
            "turn": tn,
            "t_impact": tr["start"] + (tr["end"] - tr["start"]) * (0.67 if tn == 13 else 0.56),
            "ex": ex,
            "ey": ey,
            "er": 26.0 + min(34.0, tr["edmg"] * 0.12),
            "mx": mx,
            "my": my,
            "mr": 96.0 if tn == 13 else (32.0 + min(42.0, tr["mdmg"] * 0.13)),
            "ang": float(rng.uniform(0.0, math.tau)),
            "seed": 9000 + tn * 73,
            "edmg": tr["edmg"],
            "mdmg": tr["mdmg"],
        })
    return scars


SCAR_BOOK = _precompute_scars()


def render_intro_plate(t: float) -> np.ndarray:
    """Fase 1 (0.0s - 5.5s): Editorial White-Void Face-Off & 16.25 AU Scale."""
    surface = skia.Surface(W, H)
    canvas = surface.getCanvas()

    reveal = an.anticipation_ease(st.phase(t, 0.0, 1.15), pullback=0.04, overshoot=0.02)
    idle = an.organic_idle(t, seed=2.4)

    # Subtle ambient gravity well at Einstein's future side as his card arrives
    e_prog = TRACK_E_CARD.at(t)
    m_prog = TRACK_M_CARD.at(t)
    wells = [(440.0, 580.0, 150.0, 0.24 * max(0.0, e_prog))]
    draw_white_void_manifold(canvas, t, wells=wells, reveal=max(0.18, reveal), center_y=560.0)

    # Top archival title lockup
    t_prog = TRACK_TITLE.at(t)
    ty = 128.0 + (1.0 - t_prog) * 34.0
    draw_text(canvas, "BATTLE OF THE LAWS", W * 0.5, ty, 58, COL_INK, tf=TF_SANS_BOLD, align="center", alpha=min(1.0, max(0.0, t_prog)))
    draw_text(
        canvas,
        "GRAND FINAL  |  SEED #202612  |  MERCURY MASS-ENERGY SANDBOX (2.97 × 10⁴⁰ J)",
        W * 0.5,
        ty + 42.0,
        18,
        COL_MUTED,
        tf=TF_MONO_BOLD,
        align="center",
        alpha=min(1.0, max(0.0, t_prog)),
    )
    # Thin brass editorial rule under title
    rule_w = 240.0 * max(0.0, min(1.0, t_prog))
    canvas.drawLine(
        W * 0.5 - rule_w * 0.5,
        ty + 62.0,
        W * 0.5 + rule_w * 0.5,
        ty + 62.0,
        skia.Paint(Color=COL_COPPER, StrokeWidth=2.5, Style=skia.Paint.kStroke_Style, AntiAlias=True),
    )

    # Hand-off morph progress near end of Fase 1 (4.85s - 5.5s): cards tighten smoothly
    out_u = an.anticipation_ease(st.phase(t, 4.85, 5.50), pullback=0.06, overshoot=0.0)
    card_alpha = max(0.0, min(1.0, 1.0 - out_u * 0.25))

    # Left Profile Card: #1 Albert Einstein
    if e_prog > 0.01:
        ex_off = (1.0 - e_prog) * -140.0
        ey_off = idle.sway_y * 1.2 - out_u * 46.0
        rect = skia.Rect.MakeXYWH(130 + ex_off, 285 + ey_off, 640, 490)
        canvas.drawRRect(skia.RRect.MakeRectXY(rect, 10, 10), skia.Paint(Color=COL_CARD_BG, AntiAlias=True))
        canvas.drawRRect(
            skia.RRect.MakeRectXY(rect, 10, 10),
            skia.Paint(Color=COL_INK, Style=skia.Paint.kStroke_Style, StrokeWidth=2.0, AntiAlias=True),
        )
        draw_portrait_plate(canvas, IMG_EINSTEIN, skia.Rect.MakeXYWH(rect.left() + 28, rect.top() + 28, 195, 240), COL_INK, "carbon", min(1.0, e_prog) * card_alpha)
        tx = rect.left() + 248
        draw_text(canvas, "SEED #1  |  COSMIC & GRAVITY", tx, rect.top() + 58, 14, COL_CARBON, tf=TF_MONO_BOLD, alpha=card_alpha)
        draw_text(canvas, "Albert Einstein", tx, rect.top() + 108, 38, COL_INK, tf=TF_SANS_BOLD, alpha=card_alpha)
        draw_text(canvas, "1879-1955  |  Spacetime Curvature", tx, rect.top() + 140, 16, COL_MUTED, tf=TF_SANS_REG, alpha=card_alpha)
        # Equation plate
        eq_r = skia.Rect.MakeXYWH(tx, rect.top() + 172, 360, 56)
        canvas.drawRRect(skia.RRect.MakeRectXY(eq_r, 4, 4), skia.Paint(Color=skia.Color(241, 245, 249), AntiAlias=True))
        canvas.drawRRect(skia.RRect.MakeRectXY(eq_r, 4, 4), skia.Paint(Color=COL_HAIRLINE, Style=skia.Paint.kStroke_Style, StrokeWidth=1.2))
        draw_text(canvas, "G_μν = (8πG / c⁴) T_μν", tx + 16, rect.top() + 207, 21, COL_INK, tf=TF_MONO_BOLD, alpha=card_alpha)

        # Energy bar readout at bottom of Face-Off card
        canvas.drawLine(rect.left() + 28, rect.top() + 312, rect.right() - 28, rect.top() + 312, skia.Paint(Color=COL_HAIRLINE, StrokeWidth=1.2))
        draw_text(canvas, "MERCURY ENERGY BUDGET", rect.left() + 28, rect.top() + 350, 14, COL_MUTED, tf=TF_MONO_BOLD, alpha=card_alpha)
        draw_text(canvas, "10,000 EP", rect.right() - 28, rect.top() + 354, 32, COL_INK, tf=TF_MONO_BOLD, align="right", alpha=card_alpha)
        canvas.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(rect.left() + 28, rect.top() + 374, 584, 18), 3, 3), skia.Paint(Color=COL_INK, AntiAlias=True))
        draw_text(canvas, "ATK 84   |   DEF 74   |   EFF 78   |   HAX 74   (SUM 310)", rect.left() + 28, rect.top() + 432, 15, COL_CARBON, tf=TF_MONO_REG, alpha=card_alpha)

    # Right Profile Card: #3 James Clerk Maxwell
    if m_prog > 0.01:
        mx_off = (1.0 - m_prog) * 140.0
        my_off = idle.sway_y * 1.2 - out_u * 46.0
        rect = skia.Rect.MakeXYWH(W - 130 - 640 + mx_off, 285 + my_off, 640, 490)
        canvas.drawRRect(skia.RRect.MakeRectXY(rect, 10, 10), skia.Paint(Color=COL_CARD_BG, AntiAlias=True))
        canvas.drawRRect(
            skia.RRect.MakeRectXY(rect, 10, 10),
            skia.Paint(Color=COL_COPPER, Style=skia.Paint.kStroke_Style, StrokeWidth=2.0, AntiAlias=True),
        )
        draw_portrait_plate(canvas, IMG_MAXWELL, skia.Rect.MakeXYWH(rect.left() + 28, rect.top() + 28, 195, 240), COL_COPPER, "copper", min(1.0, m_prog) * card_alpha)
        tx = rect.left() + 248
        draw_text(canvas, "SEED #3  |  EM & LIGHT", tx, rect.top() + 58, 14, COL_COPPER, tf=TF_MONO_BOLD, alpha=card_alpha)
        draw_text(canvas, "James Clerk Maxwell", tx, rect.top() + 106, 34, COL_INK, tf=TF_SANS_BOLD, alpha=card_alpha)
        draw_text(canvas, "1831-1879  |  Unified Field Theory", tx, rect.top() + 140, 16, COL_MUTED, tf=TF_SANS_REG, alpha=card_alpha)
        eq_r = skia.Rect.MakeXYWH(tx, rect.top() + 172, 360, 56)
        canvas.drawRRect(skia.RRect.MakeRectXY(eq_r, 4, 4), skia.Paint(Color=skia.Color(255, 247, 237), AntiAlias=True))
        canvas.drawRRect(skia.RRect.MakeRectXY(eq_r, 4, 4), skia.Paint(Color=skia.Color(253, 186, 116), Style=skia.Paint.kStroke_Style, StrokeWidth=1.2))
        draw_text(canvas, "∇×B = μ₀J + μ₀ε₀ ∂E/∂t", tx + 14, rect.top() + 207, 19.5, COL_BRASS, tf=TF_MONO_BOLD, alpha=card_alpha)

        canvas.drawLine(rect.left() + 28, rect.top() + 312, rect.right() - 28, rect.top() + 312, skia.Paint(Color=COL_HAIRLINE, StrokeWidth=1.2))
        draw_text(canvas, "MERCURY ENERGY BUDGET", rect.left() + 28, rect.top() + 350, 14, COL_MUTED, tf=TF_MONO_BOLD, alpha=card_alpha)
        draw_text(canvas, "10,000 EP", rect.right() - 28, rect.top() + 354, 32, COL_COPPER, tf=TF_MONO_BOLD, align="right", alpha=card_alpha)
        canvas.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(rect.left() + 28, rect.top() + 374, 584, 18), 3, 3), skia.Paint(Color=COL_COPPER, AntiAlias=True))
        draw_text(canvas, "ATK 80   |   DEF 76   |   EFF 84   |   HAX 70   (SUM 310)", rect.left() + 28, rect.top() + 432, 15, COL_CARBON, tf=TF_MONO_REG, alpha=card_alpha)

    # Center VS & Separation Scale Caliper (16.25 AU)
    s_prog = max(0.0, min(1.0, TRACK_SCALE.at(t)))
    if s_prog > 0.01:
        cx, cy = W * 0.5, 530.0
        draw_text(canvas, "VS", cx, cy - 28, 36, COL_INK, tf=TF_SANS_BOLD, align="center", alpha=s_prog)
        half_w = 140.0 * s_prog
        cal_p = skia.Paint(Color=COL_INK, Style=skia.Paint.kStroke_Style, StrokeWidth=2.0, AntiAlias=True)
        canvas.drawLine(cx - half_w, cy + 28, cx + half_w, cy + 28, cal_p)
        canvas.drawLine(cx - half_w, cy + 18, cx - half_w, cy + 38, cal_p)
        canvas.drawLine(cx + half_w, cy + 18, cx + half_w, cy + 38, cal_p)

        # Bottom wide Solar System separation ruler
        rul_y = 870.0
        span = 1120.0 * s_prog
        canvas.drawLine(cx - span * 0.5, rul_y, cx + span * 0.5, rul_y, skia.Paint(Color=COL_CARBON, StrokeWidth=1.8, Style=skia.Paint.kStroke_Style))
        for side in (-1, 1):
            canvas.drawLine(cx + side * span * 0.5, rul_y - 12, cx + side * span * 0.5, rul_y + 12, skia.Paint(Color=COL_CARBON, StrokeWidth=2.0, Style=skia.Paint.kStroke_Style))
        pill_r = skia.Rect.MakeXYWH(cx - 210, rul_y - 24, 420, 48)
        canvas.drawRRect(skia.RRect.MakeRectXY(pill_r, 4, 4), skia.Paint(Color=COL_PAPER_CENTER, AntiAlias=True))
        canvas.drawRRect(skia.RRect.MakeRectXY(pill_r, 4, 4), skia.Paint(Color=COL_INK, Style=skia.Paint.kStroke_Style, StrokeWidth=1.8))
        draw_text(canvas, "INITIAL SEPARATION: 16.25 AU", cx, rul_y + 7, 19, COL_INK, tf=TF_MONO_BOLD, align="center", alpha=s_prog)
        draw_text(canvas, "LIGHT-TRAVEL DELAY t_lag = 8,108 s  |  CONSERVATION LOCKED", cx, rul_y + 52, 14, COL_MUTED, tf=TF_MONO_REG, align="center", alpha=s_prog)

    arr = surface.makeImageSnapshot().toarray(colorType=skia.kRGB_888x_ColorType)
    return np.ascontiguousarray(arr[:, :, :3])


def render_arena_plate(t: float) -> np.ndarray:
    """Fase 2, 3, and Turn 13 Finisher (5.5s - 33.4s): White-Void Combat Choreography."""
    surface = skia.Surface(W, H)
    canvas = surface.getCanvas()

    # Determine active turn
    cur_turn = TURNS[0]
    for tr in TURNS:
        if t >= tr["start"]:
            cur_turn = tr
    tn = cur_turn["turn"]
    t0, t1 = cur_turn["start"], cur_turn["end"]
    span = max(0.01, t1 - t0)
    u = max(0.0, min(1.0, (t - t0) / span))
    is_finisher = tn == 13
    impact_u = 0.67 if is_finisher else 0.56
    t_impact = t0 + span * impact_u

    # Smooth interpolated EP values that recoil cleanly right at impact_u
    ep_u = an.anticipation_ease(st.phase(u, impact_u - 0.04, min(0.98, impact_u + 0.28)), pullback=0.0, overshoot=0.0)
    einstein_ep = cur_turn["e0"] + (cur_turn["e1"] - cur_turn["e0"]) * ep_u
    maxwell_ep = cur_turn["m0"] + (cur_turn["m1"] - cur_turn["m0"]) * ep_u

    # Interpolated distance AU
    prev_r = TURNS[tn - 2]["r"] if tn > 1 else cur_turn["r"]
    dist_au = prev_r + (cur_turn["r"] - prev_r) * st.arrive(u, 0.0, 0.45)

    # Logarithmic camera push on Turn 6 turning point & Turn 13 slow-mo finisher + micro-shake on impact
    cam_zoom = 1.0
    if tn == 6:
        z_in = st.arrive(t, 17.5, 19.0) * (1.0 - st.arrive(t, 20.6, 21.3))
        cam_zoom = st.zoom(1.0, 1.045, z_in)
    elif is_finisher:
        z_fin = st.arrive(t, 28.5, 31.7)
        cam_zoom = st.zoom(1.0, 1.11, z_fin)

    shake_x, shake_y = 0.0, 0.0
    if is_finisher and t >= t_impact:
        dt = t - t_impact
        decay = math.exp(-dt * 5.2)
        shake_x = math.sin(dt * 72.0) * 16.0 * decay
        shake_y = math.cos(dt * 58.0) * 11.0 * decay
    elif u >= impact_u and u < impact_u + 0.16:
        dt = (u - impact_u) * span
        decay = math.exp(-dt * 18.0)
        shake_x = math.sin(dt * 95.0) * 4.5 * decay

    # Anchor coordinates in the White-Void Arena
    arena_cy = 595.0
    e_pos = (460.0, arena_cy)
    m_pos = (1460.0, arena_cy)

    # Collect gravitational wells for genuine spacetime grid warping (snaps flat when Einstein shatters at 31.8s!)
    e_well_alive = 1.0
    if is_finisher and t >= t_impact:
        e_well_alive = max(0.0, math.exp(-(t - t_impact) * 4.8))

    wells: list[tuple[float, float, float, float]] = [
        (e_pos[0], e_pos[1], 165.0, (0.34 + 0.14 * (einstein_ep / 10000.0)) * e_well_alive)
    ]
    for sc in SCAR_BOOK:
        if t >= sc["t_impact"] and sc["edmg"] > 0:
            well_fade = e_well_alive if is_finisher else 1.0
            wells.append((sc["ex"], sc["ey"], sc["er"] * 1.4, 0.16 * well_fade))

    # Build projectile motion using MotionIlo animate.ObjectRig (curved arc + banking + squash + smear)
    e_proj_pos = None
    m_proj_pos = None
    if not is_finisher:
        launch_u = st.phase(u, 0.12, impact_u)
        if 0.0 < launch_u < 1.0:
            e_rig = an.ObjectRig(
                [(0.0, e_pos[0], e_pos[1]), (1.0, m_pos[0], m_pos[1])],
                preset="hero_snap",
                arc_lift=0.14 + (tn % 3) * 0.04,
                bank_max_deg=14.0,
                idle_amp=0.0,
            )
            e_proj_pos = e_rig.at(launch_u)
            wells.append((e_proj_pos.x, e_proj_pos.y, 90.0, 0.24))

            m_rig = an.ObjectRig(
                [(0.0, m_pos[0], m_pos[1]), (1.0, e_pos[0], e_pos[1])],
                preset="hero_snap",
                arc_lift=-0.14 - ((tn + 1) % 3) * 0.04,
                bank_max_deg=16.0,
                idle_amp=0.0,
            )
            m_proj_pos = m_rig.at(launch_u)
    else:
        # Turn 13 Slow-Motion decisive Maxwell vector spear (fires at 30.85s -> hits at 31.78s)
        fin_u = st.phase(t, 30.85, t_impact)
        if 0.0 < fin_u < 1.0:
            m_rig = an.ObjectRig(
                [(0.0, m_pos[0], m_pos[1]), (1.0, e_pos[0], e_pos[1])],
                preset="punch_heavy",
                arc_lift=-0.05,
                bank_max_deg=8.0,
                idle_amp=0.0,
            )
            m_proj_pos = m_rig.at(fin_u)

    # Apply camera transform for Arena field (HUD stays crisp & locked on top!)
    canvas.save()
    canvas.translate(W * 0.5 + shake_x, arena_cy + shake_y)
    canvas.scale(cam_zoom, cam_zoom)
    canvas.translate(-W * 0.5, -arena_cy)

    draw_white_void_manifold(canvas, t, wells=wells, reveal=1.0, center_y=arena_cy)

    # 1. Persistent Battle Scars accumulated on the White-Void
    for sc in SCAR_BOOK:
        if t >= sc["t_impact"]:
            age = t - sc["t_impact"]
            pop = min(1.0, an.anticipation_ease(min(1.0, age / 0.22), pullback=0.0, overshoot=0.06))
            if sc["edmg"] > 0:
                draw_gravity_scar(canvas, sc["ex"], sc["ey"], sc["er"] * pop, 0.62 if sc["turn"] < tn else 0.85, sc["ang"])
            if sc["mdmg"] > 0:
                em_int = 1.0 if sc["turn"] == 13 else (0.64 if sc["turn"] < tn else 0.90)
                draw_em_scar(canvas, sc["mx"], sc["my"], m_pos[0], m_pos[1], sc["mr"] * pop, em_int, sc["seed"])

    # 2. Relativistic Light-Cone Preemption wedges on turns where loophole fires
    lc_u = st.phase(u, 0.16, min(0.82, impact_u + 0.16))
    lc_fade = math.sin(lc_u * math.pi) if 0.0 < lc_u < 1.0 else 0.0
    if cur_turn.get("eloop") and lc_fade > 0.01:
        draw_light_cone_wedge(canvas, e_pos[0], e_pos[1], m_pos[0], m_pos[1], min(1.0, lc_u * 1.45), COL_CARBON, lc_fade)
    if cur_turn.get("mloop"):
        if is_finisher:
            flc = st.arrive(t, 29.3, 31.6) * (1.0 - st.phase(t, 32.3, 33.2))
            draw_light_cone_wedge(canvas, m_pos[0], m_pos[1], e_pos[0], e_pos[1], min(1.0, st.arrive(t, 29.3, 31.78)), COL_COPPER, flc)
        elif lc_fade > 0.01:
            draw_light_cone_wedge(canvas, m_pos[0], m_pos[1], e_pos[0], e_pos[1], min(1.0, lc_u * 1.45), COL_COPPER, lc_fade)

    # 3. Combatant Field Nodes (Einstein Gravity Well vs Maxwell EM Emitter) with landing_squash recoil
    e_sx, e_sy = an.landing_squash(t, t_hit=t_impact, strength=0.22 if is_finisher else 0.11, decay=8.0)
    m_sx, m_sy = an.landing_squash(t, t_hit=t_impact, strength=0.09, decay=9.5)
    idle = an.organic_idle(t, seed=1.7)

    # Einstein node (shatters into geometric shards at Turn 13 impact!)
    if not (is_finisher and t >= t_impact):
        canvas.save()
        canvas.translate(e_pos[0], e_pos[1] + idle.sway_y * 3.0)
        canvas.scale(e_sx, e_sy)
        draw_gravity_scar(canvas, 0.0, 0.0, 74.0 + 18.0 * (einstein_ep / 10000.0), 0.96, t * 0.45)
        draw_text(canvas, "EINSTEIN  |  METRIC WELL", 0.0, 128.0, 14, COL_INK, tf=TF_MONO_BOLD, align="center")
        canvas.restore()
    else:
        # Shattering dark gravitational shards bursting outward from Einstein's collapsed ring
        dt = t - t_impact
        rng_s = np.random.default_rng(1313)
        for i in range(26):
            ang = (i / 26.0) * math.tau + float(rng_s.uniform(-0.15, 0.15))
            spd = float(rng_s.uniform(160.0, 460.0))
            dist = spd * (1.0 - math.exp(-dt * 2.4))
            sx = e_pos[0] + math.cos(ang) * dist
            sy = e_pos[1] + math.sin(ang) * dist
            sz = float(rng_s.uniform(10.0, 28.0)) * max(0.2, 1.0 - dt * 0.35)
            al = int(235 * max(0.0, 1.0 - dt * 0.58))
            if al <= 4:
                continue
            canvas.save()
            canvas.translate(sx, sy)
            canvas.rotate(math.degrees(ang) + dt * 140.0 * (1 if i % 2 == 0 else -1))
            tri = skia.Path()
            tri.moveTo(-sz, -sz * 0.4)
            tri.lineTo(sz, 0.0)
            tri.lineTo(-sz * 0.5, sz * 0.65)
            tri.close()
            canvas.drawPath(tri, skia.Paint(Color=skia.Color(17, 19, 24, al), AntiAlias=True))
            canvas.drawPath(tri, skia.Paint(Color=skia.Color(194, 65, 12, int(al * 0.8)), Style=skia.Paint.kStroke_Style, StrokeWidth=1.2, AntiAlias=True))
            canvas.restore()

        # Expanding shockwave ring at shatter epicenter
        ring_r = 65.0 + dt * 520.0
        ring_a = int(220 * max(0.0, 1.0 - dt * 0.9))
        if ring_a > 2:
            canvas.drawCircle(e_pos[0], e_pos[1], ring_r, skia.Paint(Color=skia.Color(194, 65, 12, ring_a), Style=skia.Paint.kStroke_Style, StrokeWidth=3.0, AntiAlias=True))
            canvas.drawCircle(e_pos[0], e_pos[1], ring_r * 0.78, skia.Paint(Color=skia.Color(17, 19, 24, ring_a), Style=skia.Paint.kStroke_Style, StrokeWidth=1.8, AntiAlias=True))

    # Maxwell node (Copper-Gold Orthogonal EM Field Rings)
    canvas.save()
    canvas.translate(m_pos[0], m_pos[1] - idle.sway_y * 3.0)
    canvas.scale(m_sx, m_sy)
    charge = 1.0 + (0.28 * st.arrive(t, 29.0, 30.85) if is_finisher and t < t_impact else 0.0)
    for idx, (rad, col, sw) in enumerate(((42.0, COL_COPPER, 2.6), (66.0, COL_BRASS, 1.8), (90.0, COL_PRISM_CYAN, 1.2))):
        canvas.save()
        canvas.rotate(math.degrees(t * (0.9 if idx % 2 == 0 else -0.7)) + idx * 35.0)
        p = skia.Paint(Color=col, Style=skia.Paint.kStroke_Style, StrokeWidth=sw, AntiAlias=True)
        canvas.drawOval(skia.Rect.MakeXYWH(-rad * charge, -rad * 0.72 * charge, rad * 2 * charge, rad * 1.44 * charge), p)
        canvas.restore()
    canvas.drawCircle(0.0, 0.0, 14.0 * charge, skia.Paint(Color=COL_COPPER, AntiAlias=True))
    canvas.drawCircle(0.0, 0.0, 6.0 * charge, skia.Paint(Color=COL_PAPER_CENTER, AntiAlias=True))
    draw_text(canvas, "MAXWELL  |  POYNTING EMITTER", 0.0, 128.0, 14, COL_BRASS, tf=TF_MONO_BOLD, align="center")
    canvas.restore()

    # 4. Flying Projectiles (ObjectRig arc + smear + crisp vector geometry)
    if e_proj_pos is not None:
        canvas.save()
        canvas.translate(e_proj_pos.x, e_proj_pos.y)
        canvas.rotate(e_proj_pos.rot_deg)
        canvas.scale(e_proj_pos.squash_x, e_proj_pos.squash_y)
        canvas.drawCircle(0, 0, 26, skia.Paint(Color=skia.Color(17, 19, 24, 48), AntiAlias=True))
        canvas.drawCircle(0, 0, 16, skia.Paint(Color=COL_INK, Style=skia.Paint.kStroke_Style, StrokeWidth=2.5, AntiAlias=True))
        canvas.drawCircle(0, 0, 7, skia.Paint(Color=COL_INK, AntiAlias=True))
        if e_proj_pos.smear > 0.15:
            canvas.drawLine(-52, 0, -14, 0, skia.Paint(Color=skia.Color(51, 65, 85, 160), StrokeWidth=3.0, Style=skia.Paint.kStroke_Style))
        canvas.restore()

    if m_proj_pos is not None:
        canvas.save()
        canvas.translate(m_proj_pos.x, m_proj_pos.y)
        canvas.rotate(m_proj_pos.rot_deg)
        canvas.scale(m_proj_pos.squash_x, m_proj_pos.squash_y)
        scale_f = 1.65 if is_finisher else 1.0
        # Crisp sinusoidal electromagnetic wave vector spear
        wave_p = skia.Path()
        for k in range(17):
            wx = (-70.0 + k * 7.0) * scale_f
            wy = math.sin(k * 0.95 + t * 24.0) * 14.0 * scale_f
            if k == 0:
                wave_p.moveTo(wx, wy)
            else:
                wave_p.lineTo(wx, wy)
        canvas.drawPath(wave_p, skia.Paint(Color=COL_COPPER, Style=skia.Paint.kStroke_Style, StrokeWidth=3.0 * scale_f, AntiAlias=True))
        # Sharp arrowhead
        head = skia.Path()
        head.moveTo(46 * scale_f, 0)
        head.lineTo(22 * scale_f, -11 * scale_f)
        head.lineTo(22 * scale_f, 11 * scale_f)
        head.close()
        canvas.drawPath(head, skia.Paint(Color=COL_COPPER, AntiAlias=True))
        canvas.drawCircle(20 * scale_f, 0, 22 * scale_f, skia.Paint(Color=skia.Color(3, 105, 161, 130), Style=skia.Paint.kStroke_Style, StrokeWidth=1.5, AntiAlias=True))
        canvas.restore()

    # Floating crisp damage readouts right after mid-turn impact
    if u >= impact_u:
        du = min(1.0, (u - impact_u) / max(0.08, 1.0 - impact_u))
        dmg_a = max(0.0, 1.0 - st.phase(du, 0.55, 1.0))
        lift = an.anticipation_ease(min(1.0, du * 1.4), pullback=0.0, overshoot=0.04) * 44.0
        if cur_turn["mdmg"] > 0:
            dy = e_pos[1] - (132.0 if is_finisher else 104.0) - lift
            tag = f"-{cur_turn['mdmg']} EP"
            if is_finisher:
                bg_r = skia.Rect.MakeXYWH(e_pos[0] - 68, dy - 26, 136, 36)
                canvas.drawRRect(skia.RRect.MakeRectXY(bg_r, 4, 4), skia.Paint(Color=skia.Color(255, 255, 255, int(238 * dmg_a)), AntiAlias=True))
                canvas.drawRRect(skia.RRect.MakeRectXY(bg_r, 4, 4), skia.Paint(Color=skia.Color(194, 65, 12, int(255 * dmg_a)), Style=skia.Paint.kStroke_Style, StrokeWidth=1.6, AntiAlias=True))
            draw_text(canvas, tag, e_pos[0], dy, 26 if is_finisher else 20, COL_COPPER, tf=TF_MONO_BOLD, align="center", alpha=dmg_a)
        if cur_turn["edmg"] > 0:
            draw_text(canvas, f"-{cur_turn['edmg']} EP", m_pos[0], m_pos[1] - 104.0 - lift, 20, COL_INK, tf=TF_MONO_BOLD, align="center", alpha=dmg_a)

    canvas.restore()

    # 5. Locked Top Telemetry HUD
    hud_in = an.anticipation_ease(st.phase(t, 5.5, 5.95), pullback=0.0, overshoot=0.03)
    e_hud_shake = shake_x * 0.7 if (is_finisher and t >= t_impact) else 0.0
    draw_ep_hud(
        canvas,
        einstein_ep=einstein_ep,
        maxwell_ep=maxwell_ep,
        active_turn=tn,
        distance_au=dist_au,
        tlag_s=cur_turn["tlag"],
        hud_alpha=hud_in,
        hud_y_offset=(1.0 - hud_in) * -42.0,
        einstein_shake=e_hud_shake,
    )

    # 6. Context-Specific Editorial Callout Panels (Zero meta-slop, pure physics telemetry)
    # A) Turn 3 & Turn 4 Loophole Highlights
    if tn in (3, 4):
        b_a = st.arrive(u, 0.14, 0.30) * (1.0 - st.phase(u, 0.84, 0.98))
        title = "DUAL LOOPHOLE CLASH: RELATIVISTIC LIGHT-CONE PREEMPTION" if tn == 4 else "EINSTEIN LOOPHOLE: RELATIVISTIC LIGHT-CONE PREEMPTION"
        sub = f"t_lag = r / c = {cur_turn['tlag']:,} s  |  r = {cur_turn['r']:.2f} AU  |  PHASE-LEADING STRIKE"
        _draw_bottom_callout(canvas, title, sub, COL_COPPER if tn == 4 else COL_INK, b_a)

    # B) Turn 6 Turning Point Spotlight (+12% EM Coupling Advantage)
    elif tn == 6:
        b_p = max(0.0, min(1.0, TRACK_TURN6_BANNER.at(t)))
        _draw_bottom_callout(
            canvas,
            "TURNING POINT  |  EM COUPLING ADVANTAGE (+12%) & LIGHT-CONE PREEMPTION",
            "t_lag = 9,443 s  |  Maxwell 3,361 EP vs Einstein 2,781 EP  (+580 EP Lead)",
            COL_COPPER,
            b_p,
        )

    # C) Turn 7-12 Fast Montage Telemetry Ticker
    elif 7 <= tn <= 12:
        loop_note = "DUAL LIGHT-CONE" if (cur_turn["eloop"] and cur_turn["mloop"]) else ("EINSTEIN LIGHT-CONE" if cur_turn["eloop"] else "DIRECT POYNTING EXCHANGE")
        _draw_bottom_callout(
            canvas,
            f"ESCALATION MONTAGE  |  TURN {tn}  |  {loop_note}",
            f"r = {cur_turn['r']:.2f} AU  |  t_lag = {cur_turn['tlag']:,} s  |  Cumulative Scars Active",
            COL_CARBON,
            0.96,
        )

    # D) Turn 13 Slow-Motion Precision HUD Calculation Panel
    elif is_finisher:
        hud_p = st.arrive(t, 28.65, 29.45) * (1.0 - st.phase(t, 32.85, 33.35))
        if hud_p > 0.01:
            box = skia.Rect.MakeXYWH(W * 0.5 - 470, H - 205, 940, 145)
            canvas.drawRRect(skia.RRect.MakeRectXY(box, 6, 6), skia.Paint(Color=skia.Color(255, 255, 255, int(246 * hud_p)), AntiAlias=True))
            canvas.drawRRect(skia.RRect.MakeRectXY(box, 6, 6), skia.Paint(Color=skia.Color(194, 65, 12, int(255 * hud_p)), Style=skia.Paint.kStroke_Style, StrokeWidth=2.2, AntiAlias=True))
            l1 = st.arrive(t, 28.75, 29.25) * hud_p
            l2 = st.arrive(t, 29.35, 29.85) * hud_p
            l3 = st.arrive(t, 30.05, 30.55) * hud_p
            draw_text(canvas, "DECISIVE FINISHER CALCULATION  |  TURN 13  |  r = 19.29 AU", W * 0.5, box.top() + 36, 15, COL_MUTED, tf=TF_MONO_BOLD, align="center", alpha=l1)
            draw_text(canvas, "Relativistic Light-Cone Preemption  |  t_lag = r / c = 9,624 s", W * 0.5, box.top() + 78, 24, COL_INK, tf=TF_MONO_BOLD, align="center", alpha=l2)
            draw_text(canvas, "+32% Effective Flux  |  144 EP Decisive Vector Impact  ->  Einstein 0 EP", W * 0.5, box.top() + 116, 18, COL_COPPER, tf=TF_MONO_BOLD, align="center", alpha=l3)

    arr = surface.makeImageSnapshot().toarray(colorType=skia.kRGB_888x_ColorType)
    return np.ascontiguousarray(arr[:, :, :3])


def _draw_bottom_callout(canvas: skia.Canvas, title: str, subtitle: str, accent_col: int, alpha: float) -> None:
    alpha = max(0.0, min(1.0, float(alpha)))
    if alpha <= 0.01:
        return
    box = skia.Rect.MakeXYWH(W * 0.5 - 450, H - 142, 900, 92)
    y_slide = (1.0 - alpha) * 18.0
    box = box.makeOffset(0, y_slide)
    canvas.drawRRect(skia.RRect.MakeRectXY(box, 6, 6), skia.Paint(Color=skia.Color(255, 255, 255, int(244 * alpha)), AntiAlias=True))
    canvas.drawRRect(
        skia.RRect.MakeRectXY(box, 6, 6),
        skia.Paint(Color=(int(255 * alpha) << 24) | (accent_col & 0x00FFFFFF), Style=skia.Paint.kStroke_Style, StrokeWidth=1.8, AntiAlias=True),
    )
    draw_text(canvas, title, W * 0.5, box.top() + 38, 17, accent_col, tf=TF_MONO_BOLD, align="center", alpha=alpha)
    draw_text(canvas, subtitle, W * 0.5, box.top() + 69, 16, COL_INK, tf=TF_MONO_REG, align="center", alpha=alpha)


def render_champion_plate(t: float) -> np.ndarray:
    """Fase 4 Victory Monograph (33.4s - 38.0s): Ultimate Champion James Clerk Maxwell."""
    surface = skia.Surface(W, H)
    canvas = surface.getCanvas()

    draw_white_void_manifold(canvas, t, wells=[], reveal=1.0, center_y=H * 0.5)

    # Subtle archival copper prism rings behind champion monograph
    idle = an.organic_idle(t, seed=4.2)
    for r_px, col, al in ((280.0, COL_COPPER, 46), (360.0, COL_PRISM_CYAN, 34), (440.0, COL_BRASS, 28)):
        canvas.drawCircle(
            W * 0.5,
            H * 0.5 + idle.sway_y * 2.5,
            r_px,
            skia.Paint(Color=(al << 24) | (col & 0x00FFFFFF), Style=skia.Paint.kStroke_Style, StrokeWidth=1.4, AntiAlias=True),
        )

    c_prog = max(0.0, min(1.0, TRACK_CHAMP_CARD.at(t)))
    b_prog = max(0.0, min(1.0, TRACK_CHAMP_BADGE.at(t)))

    card_y = 178.0 + (1.0 - c_prog) * 44.0 + idle.sway_y * 2.0
    card = skia.Rect.MakeXYWH(220, card_y, W - 440, 680)
    canvas.drawRRect(skia.RRect.MakeRectXY(card, 10, 10), skia.Paint(Color=skia.Color(255, 255, 255, int(248 * c_prog)), AntiAlias=True))
    canvas.drawRRect(
        skia.RRect.MakeRectXY(card, 10, 10),
        skia.Paint(Color=skia.Color(194, 65, 12, int(255 * c_prog)), Style=skia.Paint.kStroke_Style, StrokeWidth=2.4, AntiAlias=True),
    )

    # Left archival portrait of Champion Maxwell
    draw_portrait_plate(
        canvas,
        IMG_MAXWELL,
        skia.Rect.MakeXYWH(card.left() + 56, card.top() + 56, 330, 420),
        COL_COPPER,
        "copper",
        c_prog,
    )
    draw_text(canvas, "SEED #202612  |  13 TURNS", card.left() + 221, card.top() + 518, 15, COL_MUTED, tf=TF_MONO_BOLD, align="center", alpha=c_prog)
    draw_text(canvas, "FINAL MARGIN: +418 EP", card.left() + 221, card.top() + 546, 16, COL_COPPER, tf=TF_MONO_BOLD, align="center", alpha=c_prog)

    # Right Champion Editorial Lockup
    tx = card.left() + 436
    draw_text(canvas, "ULTIMATE CHAMPION  |  ELECTROMAGNETISM & LIGHT", tx, card.top() + 92, 16, COL_COPPER, tf=TF_MONO_BOLD, alpha=c_prog)
    draw_text(canvas, "JAMES CLERK MAXWELL", tx, card.top() + 162, 56, COL_INK, tf=TF_SANS_BOLD, alpha=c_prog)

    eq_box = skia.Rect.MakeXYWH(tx, card.top() + 194, 560, 66)
    canvas.drawRRect(skia.RRect.MakeRectXY(eq_box, 5, 5), skia.Paint(Color=skia.Color(255, 247, 237, int(255 * c_prog)), AntiAlias=True))
    canvas.drawRRect(skia.RRect.MakeRectXY(eq_box, 5, 5), skia.Paint(Color=skia.Color(253, 186, 116, int(255 * c_prog)), Style=skia.Paint.kStroke_Style, StrokeWidth=1.5))
    draw_text(canvas, "∇×B = μ₀J + μ₀ε₀ ∂E/∂t", tx + 22, card.top() + 237, 27, COL_BRASS, tf=TF_MONO_BOLD, alpha=c_prog)

    draw_text(
        canvas,
        "Defeated #1 Albert Einstein at 19.29 AU via Relativistic Light-Cone Preemption",
        tx,
        card.top() + 302,
        19,
        COL_CARBON,
        tf=TF_SANS_REG,
        alpha=c_prog,
    )
    draw_text(
        canvas,
        "(t_lag = 9,624 s  |  +32% Effective Flux  |  144 EP Final Vector Impact)",
        tx,
        card.top() + 334,
        16,
        COL_MUTED,
        tf=TF_MONO_REG,
        alpha=c_prog,
    )

    # 3 Clean Metric Tiles (Tabular Monospace)
    metrics = [
        ("REMAINING ENERGY", "418 EP", "1.24 × 10³⁹ J", COL_COPPER),
        ("MEAN WORK EFFICIENCY", "77.0%", "5 Total Eliminations", COL_INK),
        ("CONSERVATION AUDIT", "0 VIOLATIONS", "1st & 2nd Law Verified", COL_EMERALD),
    ]
    mw = 294.0
    gap = 18.0
    for i, (lbl, val, sub, col) in enumerate(metrics):
        mx = tx + i * (mw + gap)
        my = card.top() + 382.0 + (1.0 - b_prog) * 16.0
        mr = skia.Rect.MakeXYWH(mx, my, mw, 134)
        canvas.drawRRect(skia.RRect.MakeRectXY(mr, 5, 5), skia.Paint(Color=skia.Color(248, 250, 252, int(255 * b_prog)), AntiAlias=True))
        canvas.drawRRect(skia.RRect.MakeRectXY(mr, 5, 5), skia.Paint(Color=skia.Color(203, 213, 225, int(255 * b_prog)), Style=skia.Paint.kStroke_Style, StrokeWidth=1.4))
        draw_text(canvas, lbl, mx + 18, my + 32, 12.5, COL_MUTED, tf=TF_MONO_BOLD, alpha=b_prog)
        draw_text(canvas, val, mx + 18, my + 78, 30, col, tf=TF_MONO_BOLD, alpha=b_prog)
        draw_text(canvas, sub, mx + 18, my + 109, 14, COL_CARBON, tf=TF_MONO_REG, alpha=b_prog)

    # Footer verification line inside monograph
    canvas.drawLine(card.left() + 56, card.bottom() - 78, card.right() - 56, card.bottom() - 78, skia.Paint(Color=COL_HAIRLINE, StrokeWidth=1.2))
    draw_text(
        canvas,
        "BATTLE OF THE LAWS  |  CLOSED 50 AU SOLAR SYSTEM SANDBOX  |  ENERGY CONSERVATION: 0 VIOLATIONS",
        W * 0.5,
        card.bottom() - 36,
        14,
        COL_MUTED,
        tf=TF_MONO_BOLD,
        align="center",
        alpha=b_prog,
    )

    arr = surface.makeImageSnapshot().toarray(colorType=skia.kRGB_888x_ColorType)
    return np.ascontiguousarray(arr[:, :, :3])


def render_frame(t: float, frame_idx: int) -> np.ndarray:
    """Master timeline composer with motivated smooth transition bridges."""
    # Transition 1: Fase 1 Face-Off -> Fase 2 White-Void Combat (5.15s - 5.65s)
    if t < 5.15:
        return render_intro_plate(t)
    if t < 5.65:
        u = (t - 5.15) / 0.50
        return fx.optical_cross(render_intro_plate(t), render_arena_plate(t), u)

    # Active Combat (Turn 1 through Turn 13 Shatter)
    if t < 33.15:
        return render_arena_plate(t)

    # Transition 2: Shattered Arena -> Ultimate Champion Monograph (33.15s - 33.75s)
    if t < 33.75:
        u = (t - 33.15) / 0.60
        return fx.curtain(render_arena_plate(t), render_champion_plate(t), u, angle=14.0, feather=0.07, push=0.06)

    return render_champion_plate(t)


def save_png(arr: np.ndarray, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    rgba = np.dstack([arr, np.full((H, W, 1), 255, dtype=np.uint8)])
    img = skia.Image.fromarray(rgba, colorType=skia.kRGBA_8888_ColorType)
    img.save(str(path), skia.kPNG)


def build_contact_sheet(times: list[tuple[str, float]], out_path: Path, cols: int = 2) -> None:
    import cv2

    tw, th = 640, 360
    rows = math.ceil(len(times) / cols)
    sheet = np.full((rows * th, cols * tw, 3), 245, dtype=np.uint8)
    for idx, (label, ts) in enumerate(times):
        img = render_frame(ts, int(round(ts * FPS)))
        small = cv2.resize(img, (tw, th), interpolation=cv2.INTER_AREA)
        cv2.rectangle(small, (0, 0), (tw, 28), (17, 19, 24), -1)
        cv2.putText(small, f"{label} ({ts:.2f}s)", (10, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (242, 244, 248), 1, cv2.LINE_AA)
        r, c = divmod(idx, cols)
        sheet[r * th : (r + 1) * th, c * tw : (c + 1) * tw] = small
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out_path), cv2.cvtColor(sheet, cv2.COLOR_RGB2BGR))
    print(f"CONTACT SHEET SAVED: {out_path}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Battle of the Laws Grand Final MotionIlo Renderer")
    parser.add_argument("--stills", action="store_true", help="Render key milestone stills and contact sheet")
    parser.add_argument("--joins", action="store_true", help="Render transition join strips for visual inspection")
    parser.add_argument("--render", action="store_true", help="Render full 60fps Rec.709 MP4 with loudnorm audio")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    if args.stills:
        key_moments = [
            ("F1_Intro_Title", 0.90),
            ("F1_FaceOff_16.25AU", 3.60),
            ("F2_Turn1_Launch", 6.25),
            ("F2_Turn4_DualLightCone", 13.75),
            ("F3_Turn6_TurningPoint", 19.10),
            ("F3_Turn12_Scars", 28.10),
            ("F4_Turn13_SlowMoHUD", 30.80),
            ("F4_Turn13_Shatter0EP", 32.15),
            ("F4_Champion_Maxwell", 35.80),
        ]
        build_contact_sheet(key_moments, OUT_DIR / "key_stills_sheet.png", cols=3)
        for name, ts in (
            ("still_f1_faceoff.png", 3.60),
            ("still_f2_lightcone.png", 13.75),
            ("still_f3_turn6.png", 19.10),
            ("still_f4_shatter.png", 32.15),
            ("still_f4_champion.png", 35.80),
        ):
            save_png(render_frame(ts, int(round(ts * FPS))), OUT_DIR / name)
        print("KEY STILLS COMPLETE.")

    if args.joins:
        join_moments = [
            ("Join1_Pre", 5.05),
            ("Join1_Mid", 5.40),
            ("Join1_Post", 5.85),
            ("Join2_Pre", 33.05),
            ("Join2_Mid", 33.45),
            ("Join2_Post", 33.95),
        ]
        build_contact_sheet(join_moments, OUT_DIR / "joins_sheet.png", cols=3)

    if args.render:
        wav_path = OUT_DIR / "soundtrack.wav"
        if not wav_path.exists():
            subprocess.run([sys.executable, str(BASE_DIR / "audio.py")], check=True)

        silent_mp4 = OUT_DIR / "grand_final_silent.mp4"
        final_mp4 = OUT_DIR / "grand_final_seed_202612.mp4"
        if silent_mp4.exists():
            silent_mp4.unlink()
        if final_mp4.exists():
            final_mp4.unlink()

        total_frames = int(round(DURATION * FPS))
        print(f"Rendering {total_frames} frames ({DURATION:.1f}s @ {FPS}fps, {W}x{H} Rec.709)...")
        st.render(
            render_frame,
            silent_mp4,
            DURATION,
            width=W,
            height=H,
            fps=FPS,
            samples=1,
            crf=17,
            threads=4,
        )

        # Mux procedural audio with EBU R128 loudnorm (-14 LUFS, -1.5 dBTP) into web-ready +faststart MP4
        cmd = [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(silent_mp4),
            "-i",
            str(wav_path),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "copy",
            "-af",
            "loudnorm=I=-14:TP=-1.5:LRA=11",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            "48000",
            "-movflags",
            "+faststart",
            "-shortest",
            str(final_mp4),
        ]
        subprocess.run(cmd, check=True)
        if silent_mp4.exists():
            silent_mp4.unlink()
        print(f"FINAL MP4 READY: {final_mp4} ({final_mp4.stat().st_size / (1024 * 1024):.2f} MB)")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
