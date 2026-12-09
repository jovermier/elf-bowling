"""Render the original pinsetter and scraper cues into the game's PCM bank using only Python."""
import json
import math
import random
import struct
import wave
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[1] / "src" / "assets"
RATE = 11025
TAU = math.tau


class Track:
    def __init__(self, duration):
        self.samples = [0.0] * round(RATE * duration)
        self.random = random.Random(1999)

    def mix(self, at, sample, gain):
        start = round(at * RATE)
        for i, value in enumerate(sample):
            if start + i >= len(self.samples):
                break
            self.samples[start + i] += value * gain

    def stroke(self, at, length, gain, loaded):
        # Brushed motor, gear mesh and a little friction. Pitch follows shaft speed.
        phase = teeth = rumble = brush = 0.0
        signal = []
        for i in range(round(length * RATE)):
            t = i / RATE
            speed = max(0, math.sin(math.pi * t / length)) ** 0.62
            rpm = (27 if loaded else 34) + (17 if loaded else 23) * speed
            phase += TAU * rpm / RATE
            teeth += TAU * rpm * 8.14 / RATE
            noise = self.random.uniform(-1, 1)
            rumble += 0.13 * (noise - rumble)
            brush += 0.52 * (noise - brush)
            body = 0.47 * math.sin(3 * phase) + 0.21 * math.sin(5 * phase + 0.18 * math.sin(phase))
            mesh = math.sin(teeth + 0.5 * math.sin(phase)) + 0.31 * math.sin(2 * teeth)
            ripple = 0.7 + 0.3 * math.sin(phase)
            signal.append(speed * (body + 0.19 * mesh + ripple * (0.48 * rumble + 0.18 * brush)))
        self.mix(at, signal, gain)

    def knock(self, at, gain, modes, decay):
        # Chassis and steel modes sit under the initial broad-band impact.
        signal = []
        for i in range(round(decay * 7 * RATE)):
            t = i / RATE
            ring = sum(amp * math.sin(TAU * hz * t) for hz, amp in modes)
            click = 0.62 * self.random.uniform(-1, 1) * math.exp(-t / 0.004)
            signal.append(min(1, t / 0.0014) * (ring * math.exp(-t / decay) + click))
        self.mix(at, signal, gain)

    def jaws(self, at):
        for offset, gain, pitch in [(0, 0.45, 1), (0.038, 0.29, 1.13), (0.073, 0.17, 0.92)]:
            self.knock(at + offset, gain, [(760 * pitch, 0.5), (1830 * pitch, 0.43)], 0.016)

    def seat(self, at, gain):
        self.knock(at, gain, [(108, 0.70), (277, 0.41), (638, 0.23)], 0.029)

    def pcm(self):
        # Taper the last chassis resonance at the clip boundary.
        pcm = bytearray()
        for i, value in enumerate(self.samples):
            fade = min(1, (len(self.samples) - 1 - i) / 85)
            sample = round(32767 * max(-1, min(1, value)) * fade)
            pcm.extend(struct.pack("<h", sample))
        return bytes(pcm)


# Reuse the full motor strokes when picking up and replacing survivors.
def setter_motor(length, gain, loaded):
    track = Track(length)
    track.stroke(0, length, gain, loaded)
    return track.samples


def fresh_rack(loaded, empty, latch):
    track = Track(2.04)
    track.seat(0.012, 0.38)
    track.mix(0.025, loaded, 1)
    track.mix(0.937, latch, 1)
    track.mix(1.105, empty, 1)
    track.seat(1.962, 0.45)
    return track.pcm()


def lift_survivors(loaded, empty):
    track = Track(2.04)
    track.mix(0.025, empty, 1)
    track.seat(0.937, 0.68)
    track.jaws(0.967)
    track.mix(1.105, loaded, 1)
    track.seat(1.999, 0.38)
    return track.pcm()


def scraper():
    track = Track(1.8)
    track.stroke(0.072, 0.360, 0.26, loaded=False)
    track.stroke(0.432, 1.242, 0.26, loaded=True)
    # Rubber dragging over ice. Pin collisions are separate, game-triggered sounds.
    drag = []
    grit = previous = 0.0
    for i in range(round(1.242 * RATE)):
        progress = i / (1.242 * RATE)
        grit += 0.29 * (track.random.uniform(-1, 1) - grit)
        friction = grit - 0.65 * previous
        previous += 0.09 * (grit - previous)
        drag.append(math.sin(math.pi * progress) ** 0.6 * friction)
    track.mix(0.432, drag, 0.64)
    return track.pcm()


def blade_contact():
    track = Track(0.145)
    track.knock(0, 0.68, [(231, 0.67), (534, 0.40), (916, 0.22)], 0.021)
    track.knock(0.034, 0.21, [(318, 0.73), (670, 0.38)], 0.016)
    return track.pcm()


def pit_drop():
    track = Track(0.36)
    # Hollow wood knocks followed by the softer rebound inside the return pit.
    for at, gain, tone in [(0, 0.72, 129), (0.052, 0.50, 216), (0.123, 0.41, 167),
                           (0.207, 0.22, 291)]:
        track.knock(at, gain, [(tone, 0.63), (tone * 2.76, 0.49),
                               (tone * 6.12, 0.34)], 0.035)
    return track.pcm()


def main():
    bank = ASSETS / "lane-audio.wav"
    index = bank.with_suffix(".json")
    clips = json.loads(index.read_text())
    with wave.open(str(bank)) as source:
        assert (source.getframerate(), source.getnchannels(), source.getsampwidth()) == (RATE, 1, 2)
        data = bytearray(source.readframes(source.getnframes()))
    loaded = setter_motor(0.906, 0.33, loaded=True)
    empty = setter_motor(0.872, 0.27, loaded=False)
    latch = Track(0.22)
    latch.seat(0, 0.68)
    latch.jaws(0.030)
    for key, pcm in [("set", fresh_rack(loaded, empty, latch.samples)),
                     ("grip", lift_survivors(loaded, empty)), ("clear", scraper()),
                     ("blade-contact", blade_contact()), ("pit", pit_drop())]:
        start = round(clips[key][0] * RATE) if key in clips else len(data) // 2
        old_length = round(clips[key][1] * RATE) if key in clips else 0
        delta = len(pcm) // 2 - old_length
        data[2 * start:2 * (start + old_length)] = pcm
        if delta:
            for name, (pos, length) in clips.items():
                offset = round(pos * RATE)
                if name != key and offset > start:
                    clips[name] = [round((offset + delta) / RATE, 8), length]
        clips[key] = [round(start / RATE, 8), round(len(pcm) / 2 / RATE, 8)]
    with wave.open(str(bank), "wb") as output:
        output.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        output.writeframes(data)
    # Match the bank's one-line duration pairs.
    index.write_text("{\n" + ",\n".join(f'  "{k}": {json.dumps(v)}' for k, v in clips.items()) + "\n}\n")


if __name__ == "__main__":
    main()
