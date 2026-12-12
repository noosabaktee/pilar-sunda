"""Synthesise the original Olympus arena loop (public/assets/audio/bgm/olympus.wav).

Standard library only. Deterministic: the same script always writes the same file.
Voices: plucked lyre (Karplus-Strong), low drone, reed lead with vibrato, frame
drum, shaker and a thunder swell. Tails wrap around the loop point so the track
repeats seamlessly. Run `python tools/build_manifest.py` afterwards.
"""
from __future__ import annotations

import math
import random
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/assets/audio/bgm/olympus.wav'
SR = 22050
BPM = 112
BEAT = 60 / BPM
BARS = 16
LENGTH = int(BARS * 4 * BEAT * SR)
rng = random.Random(1907)


def freq(midi: float) -> float:
    return 440 * 2 ** ((midi - 69) / 12)


NOTE = {'C': 0, 'C#': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}


def midi(name: str) -> int:
    pitch, octave = name[:-1], int(name[-1])
    return 12 * (octave + 1) + NOTE[pitch]


mix = [0.0] * LENGTH


def add(start: float, samples: list[float], gain: float) -> None:
    """Mixes samples at a time in seconds, wrapping past the end back to the start."""
    offset = int(start * SR)
    for i, value in enumerate(samples):
        mix[(offset + i) % LENGTH] += value * gain


def lyre(note: str, seconds: float = 1.4) -> list[float]:
    period = max(2, int(SR / freq(midi(note))))
    ring = [rng.uniform(-1, 1) for _ in range(period)]
    out = []
    for i in range(int(seconds * SR)):
        j = i % period
        value = ring[j]
        ring[j] = 0.996 * 0.5 * (value + ring[(j + 1) % period])
        out.append(value)
    return out


def reed(note: str, seconds: float) -> list[float]:
    f = freq(midi(note))
    n = int(seconds * SR)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        vibrato = 1 + 0.006 * math.sin(2 * math.pi * 5.2 * t) * min(1, t / 0.25)
        phase += 2 * math.pi * f * vibrato / SR
        tone = math.sin(phase) + 0.35 * math.sin(2 * phase) + 0.18 * math.sin(3 * phase)
        envelope = min(1, t / 0.04) * min(1, (seconds - t) / 0.08)
        out.append(tone * envelope)
    return out


def drum(low: bool) -> list[float]:
    n = int(0.35 * SR)
    f0 = 92 if low else 150
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        phase += 2 * math.pi * f0 * (1 + 1.6 * math.exp(-t * 30)) / SR
        out.append((math.sin(phase) + 0.25 * rng.uniform(-1, 1) * math.exp(-t * 60)) * math.exp(-t * 11))
    return out


def shaker() -> list[float]:
    n = int(0.07 * SR)
    previous = 0.0
    out = []
    for i in range(n):
        noise = rng.uniform(-1, 1)
        out.append((noise - previous) * math.exp(-i / SR * 70))
        previous = noise
    return out


def thunder(seconds: float = 3.2) -> list[float]:
    n = int(seconds * SR)
    out, low = [], 0.0
    for i in range(n):
        t = i / SR
        low += 0.02 * (rng.uniform(-1, 1) - low)
        out.append(low * 6 * min(1, t / 0.6) * math.exp(-max(0, t - 0.6) * 1.6))
    return out


def drone(seconds: float) -> list[float]:
    d, a = freq(midi('D2')), freq(midi('A2'))
    return [0.6 * math.sin(2 * math.pi * d * i / SR) + 0.4 * math.sin(2 * math.pi * a * i / SR)
            for i in range(int(seconds * SR))]


ARPEGGIOS = [  # Dm, C, Bb, A: a descending cadence under the whole loop
    ['D3', 'A3', 'D4', 'F4', 'A4', 'F4', 'D4', 'A3'],
    ['C3', 'G3', 'C4', 'E4', 'G4', 'E4', 'C4', 'G3'],
    ['Bb2', 'F3', 'Bb3', 'D4', 'F4', 'D4', 'Bb3', 'F3'],
    ['A2', 'E3', 'A3', 'C#4', 'E4', 'C#4', 'A3', 'E3'],
]
MELODY = [  # (note, beats) per bar, entering at bar 5
    [('D5', 2), ('E5', 1), ('F5', 1)], [('E5', 2), ('C5', 2)], [('D5', 1), ('Bb4', 1), ('D5', 1), ('F5', 1)],
    [('E5', 3), ('A4', 1)], [('A5', 2), ('G5', 1), ('F5', 1)], [('G5', 2), ('E5', 2)],
    [('F5', 1), ('D5', 1), ('F5', 1), ('Bb5', 1)], [('A5', 4)], [('D5', 1), ('F5', 1), ('A5', 1), ('D6', 1)],
    [('C6', 2), ('G5', 2)], [('Bb5', 1), ('A5', 1), ('G5', 1), ('F5', 1)], [('E5', 2), ('C#5', 1), ('A4', 1)],
]


def main() -> None:
    bar = 4 * BEAT
    add(0, drone(BARS * bar), 0.10)
    for b in range(BARS):
        start = b * bar
        for step, note in enumerate(ARPEGGIOS[b % 4]):
            add(start + step * BEAT / 2, lyre(note), 0.22)
        if b >= 2:
            for beat in range(4):
                add(start + beat * BEAT, drum(beat % 2 == 0), 0.38 if beat % 2 == 0 else 0.22)
                add(start + (beat + 0.5) * BEAT, shaker(), 0.08)
        if b >= 4:
            at = start
            for note, beats in MELODY[b - 4]:
                add(at, reed(note, beats * BEAT * 0.95), 0.14)
                at += beats * BEAT
        if b % 8 == 7:
            add(start + 2 * BEAT, thunder(), 0.30)
    peak = max(abs(v) for v in mix) or 1
    frames = b''.join(struct.pack('<h', int(v / peak * 0.7 * 32767)) for v in mix)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT), 'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes(frames)
    print(f'Wrote {OUT.relative_to(ROOT).as_posix()} ({LENGTH / SR:.2f} s)')


if __name__ == '__main__':
    main()
