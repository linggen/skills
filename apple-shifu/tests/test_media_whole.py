"""Backed up is every file of a photo: its Back up records them all, under names a
person knows, and never writes over a file. Everything is made up, in a scratch home.

Run: python3 -m unittest discover -s apple-shifu/tests
"""

import hashlib
import importlib.util
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent
PIPELINE = HERE.parent / "scripts" / "media" / "media_pipeline.py"


def sha(text):
    return hashlib.sha256(text.encode()).hexdigest()


class WholeTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = pathlib.Path(self.tmp.name)
        self.media = self.home / "data" / "media"
        self.backup = self.home / "Pictures" / "iPhone Backup"
        for d in (self.media, self.backup.parent):
            d.mkdir(parents=True)
        self.rows = []

    def tearDown(self):
        self.tmp.cleanup()

    def stage(self, path, name, text):
        staged = f"wireless/{sha(text)[:12]}-{name}" if path.startswith("wireless/") else name
        f = self.media / "staging" / staged
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(text)
        self.rows.append({"path": path, "staged": staged, "sha256": sha(text), "size": len(text), "mtime": 1750000000})

    def pipeline(self, *args):
        return subprocess.run([sys.executable, str(PIPELINE), *args],
                              env={"HOME": str(self.home), "LINGGEN_APP_DATA": str(self.home / "data"), "PATH": "/usr/bin:/bin",
                                   "PYTHONPATH": os.pathsep.join(p for p in sys.path if p),
                                   "LINGGEN_PORT": "9"},  # nobody listens there: no word reaches a real engine
                              capture_output=True, text=True, timeout=60)

    def back_up(self, *paths):
        (self.media / "manifest.jsonl").write_text("".join(json.dumps(r) + "\n" for r in self.rows))
        ids = [hashlib.sha256(p.encode()).hexdigest()[:12] for p in paths]
        (self.media / "selection.json").write_text(json.dumps({"ids": ids}))
        run = self.pipeline("backup", "--selection", str(self.media / "selection.json"))
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        return json.loads((self.media / "verified.json").read_text())

    def ledger(self):
        return [json.loads(line) for line in (self.media / "archive.jsonl").read_text().splitlines()]

    def archived(self):
        return {f.name: f.read_text() for f in self.backup.rglob("*") if f.is_file()}

    def test_a_live_photo_is_one_item_and_every_file_of_it_is_recorded(self):
        self.stage("DCIM/100APPLE/IMG_1.HEIC", "100APPLE/IMG_1.HEIC", "still")
        self.stage("DCIM/100APPLE/IMG_1.MOV", "100APPLE/IMG_1.MOV", "moves")
        self.stage("DCIM/100APPLE/IMG_1.AAE", "100APPLE/IMG_1.AAE", "recipe")
        done = self.back_up("DCIM/100APPLE/IMG_1.HEIC")
        self.assertEqual((len(done["ids"]), done["failed"]), (1, []))
        self.assertEqual(self.archived(), {"IMG_1.HEIC": "still", "IMG_1.MOV": "moves", "IMG_1.AAE": "recipe"})
        self.assertEqual({r["sha256"] for r in self.ledger()}, {sha("still"), sha("moves"), sha("recipe")})

    def test_two_photos_of_one_name_keep_their_own_files_together(self):
        for n in (100, 101):
            self.stage(f"DCIM/{n}APPLE/IMG_1.HEIC", f"{n}APPLE/IMG_1.HEIC", f"still {n}")
            self.stage(f"DCIM/{n}APPLE/IMG_1.MOV", f"{n}APPLE/IMG_1.MOV", f"moves {n}")
        self.back_up("DCIM/100APPLE/IMG_1.HEIC", "DCIM/101APPLE/IMG_1.HEIC")
        self.assertEqual(self.archived(), {"IMG_1.HEIC": "still 100", "IMG_1.MOV": "moves 100",
                                           "IMG_1-1.HEIC": "still 101", "IMG_1-1.MOV": "moves 101"})

    def test_a_late_part_goes_beside_its_picture_and_nothing_is_copied_twice(self):
        old = self.backup / "2026-01-01" / "2025" / "06" / "aaaaaaaaaaaa-IMG_1.HEIC"
        old.parent.mkdir(parents=True)
        old.write_text("still")
        (self.media / "archive.jsonl").write_text(json.dumps({"sha256": sha("still"), "dest": str(old), "size": 5}) + "\n")
        self.stage("wireless/A/L0/001", "IMG_1.HEIC", "still")
        self.stage("wireless/A/L0/001#movie", "IMG_1.MOV", "moves")
        self.back_up("wireless/A/L0/001")
        self.assertEqual(sorted(os.listdir(old.parent)), ["aaaaaaaaaaaa-IMG_1.HEIC", "aaaaaaaaaaaa-IMG_1.MOV"])
        self.assertEqual(len(self.archived()), 2)
        self.assertEqual([(r.get("photo"), r.get("role")) for r in self.ledger()], [(None, None), ("A/L0/001", "movie")])

    def test_a_photo_with_a_part_that_did_not_copy_is_not_verified(self):
        self.stage("wireless/A/L0/001", "IMG_1.HEIC", "still")
        self.stage("wireless/A/L0/001#movie", "IMG_1.MOV", "moves")
        (self.media / "staging" / self.rows[1]["staged"]).write_text("broken")
        done = self.back_up("wireless/A/L0/001")
        self.assertEqual((done["ids"], len(done["failed"])), ([], 1))
        self.assertEqual(self.archived(), {"IMG_1.HEIC": "still"})

    def test_two_parts_of_one_name_never_cost_the_first_its_copy(self):
        self.stage("wireless/A/L0/001", "IMG_1.MOV", "shown")
        self.stage("wireless/A/L0/001#movie", "IMG_1.MOV", "other")
        done = self.back_up("wireless/A/L0/001")
        self.assertEqual((done["ids"], len(done["failed"])), ([], 1))
        self.assertEqual(self.archived(), {"IMG_1.MOV": "shown"})
        self.assertEqual([r["sha256"] for r in self.ledger()], [sha("shown")])

    @unittest.skipUnless(importlib.util.find_spec("PIL") and importlib.util.find_spec("numpy"), "the Media tools are not here")
    def test_a_scan_calls_two_live_photos_copies_only_when_their_movies_are_equal(self):
        for n, moves in ((1, "a"), (2, "a"), (3, "b")):
            self.stage(f"wireless/{n}/L0/001", f"IMG_{n}.HEIC", "same still")
            self.stage(f"wireless/{n}/L0/001#movie", f"IMG_{n}.MOV", moves)
        (self.media / "manifest.jsonl").write_text("".join(json.dumps(r) + "\n" for r in self.rows))
        run = self.pipeline("scan")
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        flags = json.loads((self.media / "flags.json").read_text())
        self.assertEqual([len(g["ids"]) for g in flags["groups"]], [2])
        self.assertEqual({it["phone_path"] for it in flags["items"]}, {"wireless/1/L0/001", "wireless/2/L0/001"})

    def test_a_removed_live_photo_is_put_back_with_its_movie(self):
        trash = self.media / "trash"
        trash.mkdir()
        for name, text in (("IMG_1.HEIC", "still"), ("IMG_1.MOV", "moves")):
            (trash / name).write_text(text)
        row = {"sha256": sha("still"), "name": "IMG_1.HEIC", "size": 5, "at": "2999-01-01T00:00:00",
               "expires": "2999-02-01T00:00:00", "phone_path": "DCIM/100APPLE/IMG_1.HEIC",
               "trash": str(trash / "IMG_1.HEIC"), "trash_parts": [str(trash / "IMG_1.MOV")]}
        (self.media / "removals.jsonl").write_text(json.dumps(row) + "\n")
        run = self.pipeline("restore", "--sha", sha("still"))
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        self.assertEqual(list(trash.iterdir()), [])
        back = {f.name: f.read_text() for f in self.home.rglob("IMG_1*")}
        self.assertEqual(back, {"IMG_1.HEIC": "still", "IMG_1.MOV": "moves"})

    def test_the_manifest_is_read_as_photos_the_same_as_the_page_reads_it(self):
        spec = importlib.util.spec_from_file_location("media_pipeline", PIPELINE)
        pipeline = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(pipeline)
        fixture = json.loads((HERE / "fixtures" / "photo-items.json").read_text())
        got = [[r["path"], r["size"] + sum(p["size"] for p in parts), sorted(p["sha256"] for p in parts)]
               for r, parts in pipeline.photo_items(fixture["rows"]) if pipeline.is_media(r["staged"])]
        self.assertEqual(sorted(got), fixture["photos"])


if __name__ == "__main__":
    unittest.main()
