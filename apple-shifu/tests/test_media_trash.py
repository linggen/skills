"""The backup ledger (archive.jsonl) is what lets a phone photo be deleted, so a
row must never outlive its file: not when a trash run is killed part way, not
when Finder does half a batch and fails.

Every file here is made up, in a scratch home, and `osascript` is a stand-in:
nothing reaches this Mac's own Trash.

Run: python3 -m unittest discover -s apple-shifu/tests
"""

import json
import os
import pathlib
import signal
import subprocess
import sys
import tempfile
import time
import unittest

PIPELINE = pathlib.Path(__file__).resolve().parent.parent / "scripts" / "media" / "media_pipeline.py"

# Finder's stand-in. It takes the files of the script it is given out of the way,
# one by one. $FINDER says how: `ok`; `half` = the first half, then an error;
# `hang` = the second call takes half and then never answers.
FINDER = """#!{python}
import os, re, sys, time
home = os.environ["HOME"]
n = len(os.listdir(home + "/calls")); open(home + f"/calls/{{n}}", "w").close()
files = re.findall(r'POSIX file "(.*?)"', sys.argv[2])
mode = os.environ["FINDER"]
half = mode == "half" or (mode == "hang" and n == 1)
for f in files[: len(files) // 2] if half else files:
    os.rename(f, home + "/finder-trash/" + os.path.basename(f))
if mode == "hang" and n == 1:
    open(home + "/hung", "w").close()
    time.sleep(60)
sys.exit(1 if half else 0)
"""


class TrashTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = pathlib.Path(self.tmp.name)
        self.media = self.home / "data" / "media"
        self.backup = self.home / "Pictures" / "iPhone Backup"
        for d in (self.media, self.backup, self.home / "bin", self.home / "calls",
                  self.home / "finder-trash", self.home / ".Trash"):
            d.mkdir(parents=True)
        finder = self.home / "bin" / "osascript"
        finder.write_text(FINDER.format(python=sys.executable))
        finder.chmod(0o755)
        self.files = []
        for i in range(120):
            f = self.backup / f"IMG_{i:04d}.HEIC"
            f.write_text(f"photo {i}")
            self.files.append(str(f))
        self.write("archive.jsonl", [{"sha256": f"a{i}", "dest": f, "size": 7} for i, f in enumerate(self.files)]
                   + [{"sha256": "other", "dest": "/Volumes/Disk/other.HEIC", "size": 7}])
        self.write("mac-index.jsonl", [{"sha256": f"a{i}", "path": f, "size": 7} for i, f in enumerate(self.files)])
        (self.media / "trash-selection.json").write_text(json.dumps({"paths": self.files, "sizes": {f: 7 for f in self.files}}))

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, name, rows):
        (self.media / name).write_text("".join(json.dumps(r) + "\n" for r in rows))

    def rows(self, name):
        return [json.loads(line) for line in (self.media / name).read_text().splitlines()]

    def start(self, finder, *args):
        env = {"HOME": str(self.home), "LINGGEN_APP_DATA": str(self.home / "data"), "FINDER": finder,
               "PATH": f"{self.home}/bin:/usr/bin:/bin"}
        return subprocess.Popen([sys.executable, str(PIPELINE), *(args or ("trash", "--selection", str(self.media / "trash-selection.json")))],
                                env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, start_new_session=True)

    def assert_every_row_has_its_file(self):
        for name, field in (("archive.jsonl", "dest"), ("mac-index.jsonl", "path")):
            lies = [r[field] for r in self.rows(name) if r[field].startswith(str(self.home)) and not os.path.exists(r[field])]
            self.assertEqual(lies, [], f"{name} still names files that are in the Trash")

    def test_a_run_killed_part_way_leaves_no_row_without_its_file(self):
        run = self.start("hang")
        until = time.time() + 30
        while not (self.home / "hung").exists() and time.time() < until:
            time.sleep(0.05)
        os.killpg(run.pid, signal.SIGKILL)
        run.communicate()
        gone = [f for f in self.files if not os.path.exists(f)]
        self.assertEqual(len(gone), 75, "one whole batch and half of the next went")
        self.assert_every_row_has_its_file()
        left = {r["dest"] for r in self.rows("archive.jsonl")}
        self.assertTrue(set(self.files[100:]) <= left, "a batch never started keeps its rows")
        self.assertIn("/Volumes/Disk/other.HEIC", left)

    def test_a_batch_finder_half_does_is_finished_by_hand_and_counted_right(self):
        run = self.start("half")
        out = json.loads(run.communicate(timeout=60)[0])
        self.assertEqual((out["trashed"], out["errors"]), (120, []))
        self.assert_every_row_has_its_file()
        self.assertEqual([r["sha256"] for r in self.rows("archive.jsonl")], ["other"])

    def test_a_file_that_could_not_go_keeps_its_rows(self):
        (self.home / ".Trash").rmdir()                 # the by-hand way fails too
        run = self.start("half")
        out = json.loads(run.communicate(timeout=60)[0])
        there = [f for f in self.files if os.path.exists(f)]
        self.assertEqual((out["trashed"], len(there)), (60, 60))
        self.assertEqual({r["dest"] for r in self.rows("archive.jsonl")}, {*there, "/Volumes/Disk/other.HEIC"})
        self.assertEqual({r["path"] for r in self.rows("mac-index.jsonl")}, set(there))

    def test_clean_on_mac_keeps_the_same_rule(self):
        disk = self.home / "disk"
        (disk / ".linggen").mkdir(parents=True)
        rows = []
        for i, f in enumerate(self.files):
            copy = disk / os.path.basename(f)
            copy.write_text(pathlib.Path(f).read_text())
            rows.append({"sha256": f"a{i}", "dest": str(copy), "size": copy.stat().st_size})
        (disk / ".linggen" / "ledger.jsonl").write_text("".join(json.dumps(r) + "\n" for r in rows))
        (self.media / "backup-scope.json").write_text(json.dumps({"keys": ["archive"]}))
        run = self.start("hang", "clean-local", "--dest", str(disk), "--confirm")
        until = time.time() + 30
        while not (self.home / "hung").exists() and time.time() < until:
            time.sleep(0.05)
        os.killpg(run.pid, signal.SIGKILL)
        run.communicate()
        self.assertTrue((self.home / "hung").exists())
        self.assert_every_row_has_its_file()

    def test_a_copy_emptied_from_the_backup_folder_is_no_backup(self):
        here = self.backup / "here.heic"
        here.write_text("x")
        rows = [{"sha256": "a", "dest": str(here)},
                {"sha256": "b", "dest": str(self.backup / "gone.heic")},
                {"sha256": "c", "dest": "/Volumes/No Such Disk 7f3a/unplugged.heic"}]
        ledger = self.home / "ledger" / "archive.jsonl"
        ledger.parent.mkdir()
        ledger.write_text("".join(json.dumps(r) + "\n" for r in rows))
        ask = ("import pathlib, sys; sys.path.insert(0, sys.argv[1]); import media_pipeline as m; "
               "m.DATA_DIR = pathlib.Path(sys.argv[2]); print(*sorted(m._backed_up()))")
        out = subprocess.run([sys.executable, "-c", ask, str(PIPELINE.parent), str(ledger.parent)],
                             env={**os.environ, "HOME": str(self.home)}, capture_output=True, text=True, check=True)
        self.assertEqual(out.stdout.split(), ["a", "c"])


if __name__ == "__main__":
    unittest.main()
