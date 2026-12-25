#!/usr/bin/env python3
"""
Deterministic 9:16 (1080x1920) Dark HUD Reel recorder.
Serves deploy/portal locally, drives window.__HUD_RENDER_AT(tSec) at 30fps via Playwright Chrome,
pipes raw PNG frames into ffmpeg (zero temp frame bloat), and mixes a 25s synthesized sci-fi beat.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import math
import os
import shutil
import socketserver
import struct
import subprocess
import tempfile
import threading
import wave
from pathlib import Path
from playwright.sync_api import sync_playwright


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        return


class ReusableThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def synthesize_tech_beat_wav(out_wav: Path, duration_sec: float = 25.0, sample_rate: int = 44100) -> None:
    """Synthesize a clean, royalty-free 110 BPM dark tech bass + arp + soft hi-hat stereo track."""
    total_samples = int(duration_sec * sample_rate)
    bpm = 110.0
    beat_sec = 60.0 / bpm
    step_sec = beat_sec / 2.0  # 8th-note pulse

    # D minor pentatonic / dark cyber progression
    bass_roots = [73.42, 73.42, 87.31, 65.41]  # D2, D2, F2, C2
    arp_freqs = [293.66, 349.23, 440.00, 523.25, 440.00, 349.23, 587.33, 440.00]

    buf = bytearray(total_samples * 4)  # 16-bit stereo
    noise_seed = 1337

    for i in range(total_samples):
        t = i / sample_rate
        bar_idx = int(t / (beat_sec * 4)) % len(bass_roots)
        step_idx = int(t / step_sec)
        step_local = t - step_idx * step_sec
        beat_local = t % beat_sec

        # 1. Deep sub-bass pulse (ducked slightly at beat start for groove)
        f_bass = bass_roots[bar_idx]
        bass_env = math.exp(-step_local * 5.2) * 0.72 + 0.28
        sub = math.sin(2.0 * math.pi * f_bass * t) * 0.34
        sub += math.sin(2.0 * math.pi * (f_bass * 2.0) * t) * 0.14
        bass = sub * bass_env

        # 2. Kick thump on every beat (beats 0, 1, 2, 3)
        kick_env = math.exp(-beat_local * 26.0)
        kick_freq = 48.0 + 75.0 * math.exp(-beat_local * 38.0)
        kick = math.sin(2.0 * math.pi * kick_freq * beat_local) * kick_env * 0.32

        # 3. Subtle tech arpeggio pluck on 8th notes
        f_arp = arp_freqs[step_idx % len(arp_freqs)]
        arp_env = math.exp(-step_local * 11.5)
        arp = (
            math.sin(2.0 * math.pi * f_arp * t) * 0.10
            + math.sin(2.0 * math.pi * (f_arp * 1.5) * t) * 0.04
        ) * arp_env

        # 4. Soft crisp hi-hat on off-beats
        noise_seed = (1103515245 * noise_seed + 12345) & 0x7FFFFFFF
        white = (noise_seed / 0x3FFFFFFF) - 1.0
        is_offbeat = (step_idx % 2) == 1
        hat_env = math.exp(-step_local * (48.0 if is_offbeat else 80.0))
        hat = white * hat_env * (0.045 if is_offbeat else 0.018)

        # 5. Soft phase chime accent at key HUD transitions (6.5s, 13.5s, 19.5s)
        chime = 0.0
        for tc, freq in ((6.5, 659.25), (13.5, 587.33), (19.5, 880.0)):
            dt = t - tc
            if 0.0 <= dt < 0.7:
                chime += math.sin(2.0 * math.pi * freq * dt) * math.exp(-dt * 6.5) * 0.09

        # Master envelope (fade in 0.4s, fade out 1.2s)
        fade_in = min(1.0, t / 0.4)
        fade_out = min(1.0, max(0.0, (duration_sec - t) / 1.2))
        master = fade_in * fade_out

        left = (bass + kick + arp * 0.85 + hat + chime) * master
        right = (bass + kick + arp * 1.15 - hat * 0.8 + chime) * master

        l_i16 = max(-32767, min(32767, int(left * 32767)))
        r_i16 = max(-32767, min(32767, int(right * 32767)))
        struct.pack_into("<hh", buf, i * 4, l_i16, r_i16)

    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(bytes(buf))


def record_reel(
    portal_root: Path,
    out_paths: list[Path],
    spec_param: str = "spec-finlab.json",
    duration_sec: float = 25.0,
    fps: int = 30,
) -> None:
    total_frames = int(round(duration_sec * fps))
    handler = functools.partial(QuietHandler, directory=str(portal_root))
    server = ReusableThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    tmp_dir = Path(tempfile.mkdtemp(prefix="hud_reel_"))
    wav_path = tmp_dir / "bg_beat.wav"
    tmp_mp4 = tmp_dir / "output_1080x1920.mp4"

    try:
        print(f"[1/4] Synthesizing {duration_sec:.1f}s sci-fi beat -> {wav_path}", flush=True)
        synthesize_tech_beat_wav(wav_path, duration_sec=duration_sec)

        url = f"http://127.0.0.1:{port}/share/hud-reel/?record=1&spec={spec_param}"
        print(f"[2/4] Launching headless Chrome at {url}", flush=True)

        ffmpeg_cmd = [
            "ffmpeg",
            "-y",
            "-f", "image2pipe",
            "-vcodec", "png",
            "-framerate", str(fps),
            "-i", "-",
            "-i", str(wav_path),
            "-c:v", "libx264",
            "-preset", "medium",
            "-crf", "18",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-b:a", "192k",
            "-shortest",
            "-movflags", "+faststart",
            str(tmp_mp4),
        ]
        ffmpeg_log_path = tmp_dir / "ffmpeg.log"
        ffmpeg_log_file = open(ffmpeg_log_path, "wb")
        ff_proc = subprocess.Popen(
            ffmpeg_cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.DEVNULL,
            stderr=ffmpeg_log_file,
        )

        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)
            context = browser.new_context(
                viewport={"width": 540, "height": 960},
                device_scale_factor=2,
            )
            page = context.new_page()
            page.goto(url, wait_until="networkidle")
            page.wait_for_function("() => window.__HUD_GET_SPEC && window.__HUD_GET_SPEC() !== null")
            page.evaluate("() => document.fonts.ready")

            print(f"[3/4] Rendering {total_frames} deterministic frames (1080x1920 @ {fps}fps)...", flush=True)
            assert ff_proc.stdin is not None
            for idx in range(total_frames):
                t = idx / float(fps)
                page.evaluate("(tSec) => window.__HUD_RENDER_AT(tSec)", t)
                png_bytes = page.screenshot(type="png")
                ff_proc.stdin.write(png_bytes)
                if (idx + 1) % 150 == 0 or idx == total_frames - 1:
                    print(f"      frame {idx + 1}/{total_frames} (t={t:.2f}s)", flush=True)

            ff_proc.stdin.close()
            browser.close()

        ff_proc.wait()
        ffmpeg_log_file.close()
        if ff_proc.returncode != 0:
            err_txt = ffmpeg_log_path.read_text(encoding="utf-8", errors="replace")
            raise RuntimeError(f"ffmpeg failed ({ff_proc.returncode}):\n{err_txt}")

        print("[4/4] Copying final MP4 outputs...")
        for dst in out_paths:
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(tmp_mp4, dst)
            print(f"      saved: {dst} ({dst.stat().st_size:,} bytes)")

    finally:
        server.shutdown()
        server.server_close()
        shutil.rmtree(tmp_dir, ignore_errors=True)


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent
    portal_root = repo_root / "deploy" / "portal"

    parser = argparse.ArgumentParser(description="Record 9:16 Dark HUD Reel MP4")
    parser.add_argument("--spec", default="spec-finlab.json", help="Relative spec JSON inside hud-reel/")
    parser.add_argument("--duration", type=float, default=25.0, help="Duration in seconds")
    parser.add_argument("--fps", type=int, default=30, help="Frames per second")
    parser.add_argument(
        "--out",
        action="append",
        help="Output MP4 path (repeatable). Defaults to Downloads & scratch/hud-reels.",
    )
    args = parser.parse_args()

    out_paths = (
        [Path(p) for p in args.out]
        if args.out
        else [
            Path(r"C:\Users\frank\Downloads\finlab_ai_hud_reel_25s.mp4"),
            Path(r"C:\Users\frank\.gemini\antigravity\scratch\hud-reels\finlab_ai_hud_reel_25s.mp4"),
        ]
    )
    record_reel(portal_root=portal_root, out_paths=out_paths, spec_param=args.spec, duration_sec=args.duration, fps=args.fps)


if __name__ == "__main__":
    main()
