"""Reproducible 1,000-row import/summary benchmark; no production DB updates."""
import csv
import io
import math
import platform
import statistics
import sys
import tempfile
import time
from itertools import islice
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import data, analytics


def peak_memory_mib():
    if sys.platform == "win32":
        import ctypes
        from ctypes import wintypes
        class Counters(ctypes.Structure):
            _fields_ = [("cb", wintypes.DWORD), ("PageFaultCount", wintypes.DWORD)] + [
                (name, ctypes.c_size_t) for name in (
                    "PeakWorkingSetSize", "WorkingSetSize", "QuotaPeakPagedPoolUsage",
                    "QuotaPagedPoolUsage", "QuotaPeakNonPagedPoolUsage",
                    "QuotaNonPagedPoolUsage", "PagefileUsage", "PeakPagefileUsage")]
        counters = Counters()
        counters.cb = ctypes.sizeof(counters)
        kernel = ctypes.windll.kernel32
        kernel.GetCurrentProcess.restype = wintypes.HANDLE
        if not ctypes.windll.psapi.GetProcessMemoryInfo(
                kernel.GetCurrentProcess(), ctypes.byref(counters), counters.cb):
            raise OSError("GetProcessMemoryInfo failed")
        return counters.PeakWorkingSetSize / 1048576
    import resource
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    return peak / (1048576 if sys.platform == "darwin" else 1024)


def main():
    with data.SOURCE.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.reader(source)
        buffer = io.StringIO()
        csv.writer(buffer).writerows(islice(reader, 1001))
    payload = buffer.getvalue().encode()
    times = []
    with tempfile.TemporaryDirectory() as folder:
        for trial in range(5):
            begin = time.perf_counter()
            rows = data.read_input(payload, "sample.csv")
            database = Path(folder) / f"trial_{trial}.sqlite3"
            data.replace_dataset(rows, "sample.csv", database)
            with data.connect(database) as connection:
                total = analytics.summary(connection, {})["metrics"]["total"]
            if len(rows) != 1000 or total != 1000:
                raise RuntimeError("Expected 1,000 validated and stored rows")
            times.append(time.perf_counter() - begin)
    median = statistics.median(times)
    p95 = sorted(times)[math.ceil(.95 * len(times)) - 1]
    peak = peak_memory_mib()
    print(f"Environment: {platform.system()} {platform.machine()}, Python {platform.python_version()}")
    print("Scope: CSV validation + SQLite replacement + dataset storage + KPI/group summary.")
    print("Records per trial: 1,000 | Trials: 5 | Successful: 5/5 (100%)")
    print("Times (s): " + ", ".join(f"{value:.4f}" for value in times))
    print(f"Median: {median:.4f} s | P95 (nearest rank, n=5): {p95:.4f} s")
    print(f"Max: {max(times):.4f} s | Peak process RSS: {peak:.2f} MiB")
    passed = max(times) <= 5 and peak <= 512
    print(f"Local targets (<=5 s per 1,000 rows; <=512 MiB): {'PASS' if passed else 'FAIL'}")
    if not passed:
        sys.exit(1)


if __name__ == "__main__":
    main()
