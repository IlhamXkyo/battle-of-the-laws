#!/usr/bin/env python3
"""Procedural scientific telemetry & physics sound design for Battle of the Laws Grand Final.

Generates a stereo 48 kHz WAV soundtrack synced frame-accurately to motion/edit.json:
- Subtle archival telemetry bed (warm harmonic drone + clock pulse)
- Deep gravitational sub-bass sweeps for Einstein's curved metric pulses
- Crisp copper-electric resonant harmonics for Maxwell's EM vector strikes
- Light-Cone preemption harmonic pings on loophole triggers
- Accelerating kinetic percussion during Turn 7-12 montage
- Slow-motion tension inhale + crystalline spacetime shatter on Turn 13 impact (31.8s)
- Clean resolved triad sustain on the Champion Monograph card (33.4-38.0s)
"""

from __future__ import annotations

import json
import math
import wave
from pathlib import Path

import numpy as np

SR = 48000


def add_stereo(buf: np.ndarray, t0: float, signal: np.ndarray, pan: float = 0.0) -> None:
    """Mix mono signal into stereo buffer with equal-power panning (-1 left .. +1 right)."""
    idx = int(round(t0 * SR))
    if idx >= buf.shape[0] or idx + len(signal) <= 0:
        return
    src_start = max(0, -idx)
    dst_start = max(0, idx)
    length = min(len(signal) - src_start, buf.shape[0] - dst_start)
    if length <= 0:
        return
    angle = (np.clip(pan, -1.0, 1.0) + 1.0) * (math.pi * 0.25)
    seg = signal[src_start : src_start + length]
    buf[dst_start : dst_start + length, 0] += seg * math.cos(angle)
    buf[dst_start : dst_start + length, 1] += seg * math.sin(angle)


def env_exp(n: int, attack_s: float, decay_s: float) -> np.ndarray:
    t = np.arange(n, dtype=np.float64) / SR
    a = np.clip(t / max(1e-4, attack_s), 0.0, 1.0)
    d = np.exp(-np.maximum(0.0, t - attack_s) / max(1e-4, decay_s))
    return a * d


def gravity_pulse(dur: float, f_start: float = 115.0, f_end: float = 46.0, amp: float = 0.28) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    freq = f_start * ((f_end / f_start) ** (t / max(dur, 1e-4)))
    phase = 2.0 * math.pi * np.cumsum(freq) / SR
    sig = 0.72 * np.sin(phase) + 0.28 * np.sin(2.0 * phase)
    return sig * env_exp(n, 0.035, dur * 0.34) * amp


def em_pulse(dur: float, base_hz: float = 540.0, amp: float = 0.22) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    sweep = base_hz * (1.0 + 0.65 * np.exp(-t / 0.09))
    phase = 2.0 * math.pi * np.cumsum(sweep) / SR
    # Clean crisp FM bell-arc harmonic without harsh distortion
    fm = np.sin(phase + 0.55 * np.sin(2.5 * phase) * np.exp(-t / 0.08))
    rng = np.random.default_rng(int(base_hz * 17))
    crackle = rng.normal(0.0, 1.0, n) * np.exp(-t / 0.025) * 0.22
    return (0.80 * fm + crackle) * env_exp(n, 0.008, dur * 0.26) * amp


def telemetry_tick(freq: float = 1320.0, amp: float = 0.14) -> np.ndarray:
    n = int(0.065 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.sin(2.0 * math.pi * freq * t) + 0.3 * np.sin(4.0 * math.pi * freq * t)
    return sig * env_exp(n, 0.002, 0.016) * amp


def lightcone_chime(amp: float = 0.22) -> np.ndarray:
    n = int(0.55 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    freqs = (740.0, 1108.73, 1480.0)
    sig = sum(np.sin(2.0 * math.pi * f * t) * (0.55 ** i) for i, f in enumerate(freqs))
    return sig * env_exp(n, 0.012, 0.17) * amp


def shatter_impact(amp: float = 0.42) -> np.ndarray:
    n = int(1.45 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(202612)
    # Sub-drop gravity collapse + high-frequency glass-metric fracture pings
    sub_f = 92.0 * np.exp(-t / 0.55) + 32.0
    sub = np.sin(2.0 * math.pi * np.cumsum(sub_f) / SR) * env_exp(n, 0.006, 0.48)
    noise = rng.normal(0.0, 1.0, n)
    # High-pass emphasize transient crack
    hp = noise - np.convolve(noise, np.ones(12) / 12.0, mode="same")
    crack = hp * env_exp(n, 0.003, 0.09) * 0.52
    shards = np.zeros(n, dtype=np.float64)
    for delay, hz in ((0.015, 2240), (0.045, 2980), (0.085, 1890), (0.13, 3420), (0.19, 2610)):
        s_idx = int(delay * SR)
        m = min(int(0.32 * SR), n - s_idx)
        if m > 0:
            tt = np.arange(m, dtype=np.float64) / SR
            shards[s_idx : s_idx + m] += np.sin(2.0 * math.pi * hz * tt) * np.exp(-tt / 0.07) * 0.14
    return (0.72 * sub + crack + shards) * amp


def build_soundtrack(edit_path: Path, out_wav: Path) -> None:
    edit = json.loads(edit_path.read_text(encoding="utf-8"))
    dur = float(edit["duration_sec"])
    n_total = int(round(dur * SR))
    buf = np.zeros((n_total, 2), dtype=np.float64)
    t_all = np.arange(n_total, dtype=np.float64) / SR

    # 1. Subtle editorial harmonic bed (D2 + A2 + F#3 soft pulse, zero harsh synth)
    bed_env = (
        np.clip(t_all / 1.2, 0.0, 1.0)
        * np.where(t_all > dur - 1.6, np.clip((dur - t_all) / 1.6, 0.0, 1.0), 1.0)
    )
    # Duck bed softly during Turn 13 slow-mo breath before impact
    slow_dip = 1.0 - 0.55 * np.exp(-((t_all - 30.8) / 1.1) ** 2)
    pulse_lfo = 0.82 + 0.18 * np.sin(2.0 * math.pi * 0.65 * t_all)
    bed_l = (
        0.045 * np.sin(2.0 * math.pi * 73.42 * t_all)
        + 0.028 * np.sin(2.0 * math.pi * 110.0 * t_all)
        + 0.016 * np.sin(2.0 * math.pi * 220.0 * t_all)
    ) * bed_env * slow_dip * pulse_lfo
    bed_r = (
        0.045 * np.sin(2.0 * math.pi * 73.42 * t_all + 0.18)
        + 0.028 * np.sin(2.0 * math.pi * 146.83 * t_all)
        + 0.016 * np.sin(2.0 * math.pi * 220.3 * t_all)
    ) * bed_env * slow_dip * pulse_lfo
    buf[:, 0] += bed_l
    buf[:, 1] += bed_r

    # 2. Fase 1 Intro & Face-Off cues
    add_stereo(buf, 0.12, telemetry_tick(980.0, 0.12), pan=0.0)
    add_stereo(buf, 1.35, gravity_pulse(0.85, 108.0, 58.0, 0.20), pan=-0.55)
    add_stereo(buf, 1.65, em_pulse(0.65, 580.0, 0.18), pan=0.55)
    add_stereo(buf, 2.75, telemetry_tick(1480.0, 0.16), pan=0.0)
    add_stereo(buf, 5.20, telemetry_tick(1760.0, 0.18), pan=0.0)

    # 3. Turns 1-12 synchronized combat foley
    for turn in edit["turns"]:
        tn = turn["turn"]
        t0 = float(turn["start"])
        t1 = float(turn["end"])
        span = t1 - t0
        if tn == 13:
            continue

        add_stereo(buf, t0, telemetry_tick(1180.0 + tn * 35.0, 0.13), pan=0.0)

        # Launch pulses
        add_stereo(buf, t0 + span * 0.16, gravity_pulse(min(0.65, span * 0.45), 118.0, 48.0, 0.24), pan=-0.65)
        add_stereo(buf, t0 + span * 0.22, em_pulse(min(0.55, span * 0.40), 520.0 + tn * 18.0, 0.22), pan=0.65)

        # Loophole chime highlights
        if turn.get("eloop") or turn.get("mloop"):
            chime_pan = 0.0 if (turn.get("eloop") and turn.get("mloop")) else (-0.45 if turn.get("eloop") else 0.45)
            add_stereo(buf, t0 + span * 0.34, lightcone_chime(0.20 if tn <= 6 else 0.14), pan=chime_pan)

        # Mid-turn impact accents
        add_stereo(buf, t0 + span * 0.58, gravity_pulse(0.28, 86.0, 42.0, 0.20), pan=0.4)
        add_stereo(buf, t0 + span * 0.62, em_pulse(0.26, 680.0, 0.18), pan=-0.4)

    # 4. Turn 13 Slow-Motion Build-Up (28.5s - 31.8s) & Shatter Impact (31.8s)
    riser_dur = 3.25
    rn = int(riser_dur * SR)
    rt = np.arange(rn, dtype=np.float64) / SR
    rfreq = 180.0 * ((880.0 / 180.0) ** ((rt / riser_dur) ** 1.7))
    riser = np.sin(2.0 * math.pi * np.cumsum(rfreq) / SR) * ((rt / riser_dur) ** 1.8) * 0.20
    add_stereo(buf, 28.55, riser, pan=0.35)
    for k, tc in enumerate((29.1, 29.75, 30.4, 31.05)):
        add_stereo(buf, tc, telemetry_tick(1320.0 + k * 190.0, 0.16), pan=0.2)

    # Decisive 144 EP Maxwell impact shattering Einstein's spacetime grid at t=31.80s
    add_stereo(buf, 31.78, em_pulse(0.55, 860.0, 0.28), pan=0.55)
    add_stereo(buf, 31.84, shatter_impact(0.46), pan=-0.25)

    # 5. Champion Monograph Resolved Chord (33.45s - 37.8s)
    ch_dur = 4.3
    cn = int(ch_dur * SR)
    ct = np.arange(cn, dtype=np.float64) / SR
    chord_env = np.clip(ct / 0.35, 0.0, 1.0) * np.exp(-np.maximum(0.0, ct - 0.35) / 2.2)
    chord = (
        0.45 * np.sin(2.0 * math.pi * 146.83 * ct)
        + 0.34 * np.sin(2.0 * math.pi * 220.00 * ct)
        + 0.28 * np.sin(2.0 * math.pi * 293.66 * ct)
        + 0.22 * np.sin(2.0 * math.pi * 369.99 * ct)
        + 0.16 * np.sin(2.0 * math.pi * 440.00 * ct)
    ) * chord_env * 0.24
    add_stereo(buf, 33.42, chord, pan=0.0)
    add_stereo(buf, 33.45, lightcone_chime(0.22), pan=0.0)

    # Soft limiter so peaks stay clean well below 0 dBFS before ffmpeg loudnorm
    buf = np.tanh(buf * 1.15) * 0.85
    pcm = np.clip(buf * 32767.0, -32767.0, 32767.0).astype(np.int16)

    out_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f"AUDIO SAVED: {out_wav} ({dur:.1f}s stereo 48kHz)")


if __name__ == "__main__":
    base = Path(__file__).resolve().parent
    build_soundtrack(base / "edit.json", base / "out" / "soundtrack.wav")
