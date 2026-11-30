"""Audio format verification and linear PCM resampling helpers.

Never silently relabel audio metadata without converting the underlying signal.
"""

from __future__ import annotations

import struct


def resample_pcm16_mono(pcm_bytes: bytes, src_rate: int, dst_rate: int) -> bytes:
    """Resample mono signed 16-bit little-endian PCM using linear interpolation."""
    if src_rate <= 0 or dst_rate <= 0:
        raise ValueError("Sample rates must be positive integers.")
    if len(pcm_bytes) % 2 != 0:
        raise ValueError("PCM16 byte buffer length must be a multiple of 2.")
    if src_rate == dst_rate or not pcm_bytes:
        return pcm_bytes

    num_src = len(pcm_bytes) // 2
    samples = struct.unpack(f"<{num_src}h", pcm_bytes)
    num_dst = max(1, int(round(num_src * dst_rate / src_rate)))

    out_samples: list[int] = []
    ratio = (num_src - 1) / max(1, num_dst - 1) if num_dst > 1 else 0.0
    for i in range(num_dst):
        pos = i * ratio
        idx = int(pos)
        frac = pos - idx
        if idx + 1 < num_src:
            val = samples[idx] * (1.0 - frac) + samples[idx + 1] * frac
        else:
            val = float(samples[idx])
        clamped = max(-32768, min(32767, int(round(val))))
        out_samples.append(clamped)

    return struct.pack(f"<{len(out_samples)}h", *out_samples)
