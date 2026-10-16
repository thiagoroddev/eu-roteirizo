#!/usr/bin/env python3
"""Disposable process-memory probe for TASK-SPIKE-008."""

from __future__ import annotations

import argparse
import json
import os
import platform
import resource
import sys
import time
from pathlib import Path
from typing import Any

PAGE_SIZE = os.sysconf("SC_PAGE_SIZE")
MINIMUM_DELTA_KIB = 48 * 1024
MAX_CROSS_CHECK_DELTA_KIB = 16 * 1024


def parse_proc_status(text: str) -> dict[str, int | None]:
    values: dict[str, int | None] = {"pid": None, "vmHwmKiB": None, "vmRssKiB": None}
    for line in text.splitlines():
        key, separator, remainder = line.partition(":")
        if not separator:
            continue
        parts = remainder.split()
        if not parts:
            continue
        try:
            value = int(parts[0])
        except ValueError:
            continue
        if key == "Pid":
            values["pid"] = value
        elif key == "VmHWM" and len(parts) > 1 and parts[1].lower() == "kb":
            values["vmHwmKiB"] = value
        elif key == "VmRSS" and len(parts) > 1 and parts[1].lower() == "kb":
            values["vmRssKiB"] = value
    return values


def read_proc_status(pid: int) -> dict[str, int | None]:
    if not sys.platform.startswith("linux"):
        return {"pid": pid, "vmHwmKiB": None, "vmRssKiB": None}
    try:
        return parse_proc_status((Path("/proc") / str(pid) / "status").read_text(encoding="utf-8"))
    except OSError:
        return {"pid": pid, "vmHwmKiB": None, "vmRssKiB": None}


def capture() -> tuple[int, dict[str, int | None], int]:
    started = time.perf_counter_ns()
    peak = int(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
    proc = read_proc_status(os.getpid())
    elapsed_us = (time.perf_counter_ns() - started) // 1000
    return peak, proc, elapsed_us


def self_test(buffer_mib: int) -> int:
    baseline_peak, baseline_proc, before_overhead_us = capture()
    size_bytes = buffer_mib * 1024 * 1024
    allocation = bytearray(size_bytes)
    for offset in range(0, size_bytes, PAGE_SIZE):
        allocation[offset] = 1
    peak, proc, after_overhead_us = capture()

    is_linux = sys.platform.startswith("linux")
    peak_delta = peak - baseline_peak
    vm_hwm = proc["vmHwmKiB"]
    vm_hwm_baseline = baseline_proc["vmHwmKiB"]
    vm_hwm_delta = vm_hwm - vm_hwm_baseline if vm_hwm is not None and vm_hwm_baseline is not None else None
    cross_check_delta = abs(peak - vm_hwm) if vm_hwm is not None else None
    control_passed = (
        is_linux
        and peak_delta >= MINIMUM_DELTA_KIB
        and vm_hwm_delta is not None
        and vm_hwm_delta >= MINIMUM_DELTA_KIB
        and cross_check_delta is not None
        and cross_check_delta <= MAX_CROSS_CHECK_DELTA_KIB
        and proc["pid"] == os.getpid()
    )

    result: dict[str, Any] = {
        "process": "python",
        "pid": os.getpid(),
        "pythonVersion": platform.python_version(),
        "platform": sys.platform,
        "measurementSource": "resource.getrusage(RUSAGE_SELF).ru_maxrss",
        "unit": "KiB" if is_linux else "platform-dependent",
        "bufferMiB": buffer_mib,
        "baselinePeakKiB": baseline_peak if is_linux else None,
        "peakKiB": peak if is_linux else None,
        "peakDeltaKiB": peak_delta if is_linux else None,
        "baselineVmHwmKiB": vm_hwm_baseline,
        "vmHwmKiB": vm_hwm,
        "vmRssKiB": proc["vmRssKiB"],
        "vmHwmDeltaKiB": vm_hwm_delta,
        "crossCheckDeltaKiB": cross_check_delta,
        "observerOverheadUs": before_overhead_us + after_overhead_us,
        "controlPassed": control_passed,
    }
    print(json.dumps(result, sort_keys=True))
    del allocation
    return 0 if control_passed else 2


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--buffer-mib", type=int, default=64)
    args = parser.parse_args()
    if not args.self_test:
        parser.error("Use --self-test; this probe has no production mode.")
    if args.buffer_mib < 48 or args.buffer_mib > 1024:
        parser.error("--buffer-mib must be between 48 and 1024.")
    return self_test(args.buffer_mib)


if __name__ == "__main__":
    raise SystemExit(main())
