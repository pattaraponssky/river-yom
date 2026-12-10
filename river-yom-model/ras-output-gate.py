import math
import os
import sys
import tempfile
import traceback
from datetime import datetime, timedelta

from hec.heclib.dss import HecDss
from hec.heclib.util import Heclib
from java.io import File
from java.lang import Exception as JavaException
from java.nio.file import Files, StandardCopyOption


DSS_FILE = r"C:\xampp\htdocs\river-yom-model\RAS_YOM\YOM.dss"
OUTPUT_FILES = (
    r"C:\xampp\htdocs\river-yom\ras-output\gate_output.csv",
    r"C:\xampp\htdocs\ras-output\gate_output.csv",
)
GATE_PATHS = (
    "/YOM Reach 3/77569 INL STRUCT Gate #1/Gate Opening/{}/1Hour/YOM-1/",  # wst
    "/YOM Reach 2/50177 INL STRUCT Gate #1/Gate Opening/{}/1Hour/YOM-1/",  # tng
)
MONTH_NAMES = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def read_gate(dssfile, path_template, months):
    readings = {}
    for month in months:
        date_part = "01{}{:04d}".format(MONTH_NAMES[month.month - 1], month.year)
        path = path_template.format(date_part)
        print("Reading {}".format(path))
        series = dssfile.get(path)
        count = 0
        if series.numberValues > 0:
            times = series.getTimes()
            for index in range(series.numberValues):
                value = series.values[index]
                if value == Heclib.UNDEFINED_DOUBLE or math.isnan(value) or math.isinf(value):
                    continue

                timestamp = times.element(index)
                day = datetime.strptime(timestamp.date(-13), "%Y-%m-%d")
                hour, minute = map(int, timestamp.time().split(":")[:2])
                readings[day + timedelta(hours=hour, minutes=minute)] = value
                count += 1
        print("{}: {} valid values".format(path, count))
    return readings


def write_csv(output_path, contents):
    directory = os.path.dirname(output_path)
    Files.createDirectories(File(directory).toPath())
    fd, temp_path = tempfile.mkstemp(prefix="gate_output-", suffix=".tmp", dir=directory)
    try:
        with os.fdopen(fd, "w") as output:
            output.write(contents)
        Files.move(File(temp_path).toPath(), File(output_path).toPath(),
                   StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING)
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)


def export_gates(today):
    start_month = (today - timedelta(days=7)).replace(day=1)
    end_month = (today + timedelta(days=6)).replace(day=1)
    months = [start_month] if start_month == end_month else [start_month, end_month]

    print("Reading Gate Opening from {}".format(DSS_FILE))
    dssfile = HecDss.open(DSS_FILE, True)
    try:
        wst, tng = [read_gate(dssfile, path, months) for path in GATE_PATHS]
    finally:
        dssfile.done()

    timestamps = sorted(set(wst).intersection(tng))
    if not timestamps:
        raise RuntimeError("No matching Gate Opening values for wst and tng in " + DSS_FILE)
    if len(timestamps) != len(wst) or len(timestamps) != len(tng):
        print("Skipped unmatched timestamps: wst={}, tng={}".format(
            len(wst) - len(timestamps), len(tng) - len(timestamps)))

    lines = ["DateTime,wst,tng\n"]
    for timestamp in timestamps:
        lines.append("{},{},{}\n".format(
            timestamp.strftime("%d/%m/%Y %H:%M"), wst[timestamp], tng[timestamp]))
    contents = "".join(lines)
    for output_path in OUTPUT_FILES:
        write_csv(output_path, contents)
        print("{} rows written to {}".format(len(timestamps), output_path))

    return len(timestamps)


def run_export():
    log_path = os.environ.get("GATE_EXPORT_LOG")
    if not log_path:
        export_gates(datetime.today().date())
        return

    with open(log_path, "w") as log:
        original_stdout = sys.stdout
        sys.stdout = log
        try:
            rows = export_gates(datetime.today().date())
            print("[OK] Gate export completed. {} rows per CSV.".format(rows))
        except (Exception, JavaException):
            traceback.print_exc(file=log)
            raise
        finally:
            sys.stdout = original_stdout


run_export()
