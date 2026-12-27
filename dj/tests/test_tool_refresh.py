"""An old yt-dlp fails every song (403 from YouTube, seen 2026-12-26 on a 172-day-old one): a download that comes back
empty has it renewed and tries once more. Nothing here touches the network or the real tool.
Run: python3 -m unittest discover -s dj/tests
"""
import os
import subprocess
import sys
import tempfile
import threading
import time
import unittest

SCRIPTS = os.path.join(os.path.dirname(__file__), "..", "scripts")
os.environ.setdefault("DJ_DIR", tempfile.mkdtemp(prefix="dj-refresh-"))
sys.path.insert(0, SCRIPTS)
import fetch  # noqa: E402


class Base(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp(prefix="dj-refresh-")
        self.now, self.newest, self.updates, self.runs = "old", "new", 0, []
        self.song = os.path.join(self.dir, "a.mp3")
        open(self.song, "w").close()
        kept = fetch.tool_refresh, fetch.run_cmd, fetch.FAKE
        self.addCleanup(lambda: (setattr(fetch, "tool_refresh", kept[0]), setattr(fetch, "run_cmd", kept[1]), setattr(fetch, "FAKE", kept[2])))
        fetch.FAKE = False
        fetch.run_cmd = self.run_cmd
        self.fresh()

    def fresh(self):
        fetch.tool_refresh = fetch.ToolRefresh(os.path.join(self.dir, "stamp"), self.update, lambda _: self.now)

    def update(self):
        self.updates += 1
        self.now = self.newest

    def run_cmd(self, cmd, timeout, cancelled=None):
        self.runs.append(self.now)
        return (f"id1 {self.song}\n", "ok") if self.now == "new" else ("", "ok")

    def get(self):
        return fetch.download(["yt-dlp"], (".mp3",), 5)[1]


class Refresh(Base):
    def test_an_old_tool_is_renewed_and_the_song_lands(self):
        self.assertEqual(self.get(), self.song)
        self.assertEqual((self.runs, self.updates), (["old", "new"], 1))

    def test_a_song_that_lands_asks_for_nothing(self):
        self.now = "new"
        self.assertEqual(self.get(), self.song)
        self.assertEqual(self.updates, 0)

    def test_already_the_newest_no_second_try_and_not_asked_again_for_hours(self):
        self.newest = "old"
        self.assertIsNone(self.get())
        self.fresh()  # another worker, a moment later
        self.assertIsNone(self.get())
        self.assertEqual((self.runs, self.updates), (["old", "old"], 1))
        long_ago = time.time() - fetch.ToolRefresh.EVERY - 1
        os.utime(fetch.tool_refresh.stamp, (long_ago, long_ago))
        self.newest = "new"
        self.assertEqual(self.get(), self.song)

    def test_a_cancelled_or_timed_out_song_is_left_alone(self):
        for outcome in ("cancelled", "timeout"):
            fetch.run_cmd = lambda *a, **k: ("", outcome)
            self.assertIsNone(self.get())
        self.assertEqual(self.updates, 0)

    def test_two_songs_at_once_one_update_both_land(self):
        together = threading.Barrier(2)
        inner = self.run_cmd

        def run(cmd, timeout, cancelled=None):
            out = inner(cmd, timeout, cancelled)
            if not out[0]:
                together.wait(5)
            return out
        fetch.run_cmd = run
        got = []
        ts = [threading.Thread(target=lambda: got.append(self.get())) for _ in range(2)]
        [t.start() for t in ts]
        [t.join() for t in ts]
        self.assertEqual((got, self.updates), ([self.song] * 2, 1))


class Setup(unittest.TestCase):
    """bin-setup.sh update, over stand-ins that write down how they were called."""

    def asked(self, tool, runtime):
        home = tempfile.mkdtemp(prefix="dj-setup-")
        said = os.path.join(home, "said")
        where = os.path.join(home, ".linggen", *(("runtime", "envs", "tools", "bin") if runtime else ("bin",)))
        os.makedirs(where)
        for name in {"yt-dlp", tool}:
            f = os.path.join(where, name)
            with open(f, "w") as h:
                h.write(f'#!/bin/sh\necho "{name} $*" >> "{said}"\n')
            os.chmod(f, 0o755)
        stub = os.path.join(home, "path")
        os.makedirs(stub)
        with open(os.path.join(stub, "ffmpeg"), "w") as h:
            h.write("#!/bin/sh\n")
        os.chmod(os.path.join(stub, "ffmpeg"), 0o755)
        env = {**os.environ, "HOME": home, "PATH": stub + ":/usr/bin:/bin"}
        for mode in ("ensure", "update"):
            subprocess.run(["bash", os.path.join(SCRIPTS, "bin-setup.sh"), mode], env=env, capture_output=True, timeout=20)
        with open(said) as h:
            return h.read().splitlines()

    def test_update_renews_the_copy_that_is_used(self):
        self.assertEqual(self.asked("python3", True), ["python3 -m pip install -q --upgrade --pre yt-dlp[default,curl-cffi]"])
        self.assertEqual(self.asked("yt-dlp", False), ["yt-dlp --update-to nightly"])


class Runtime(unittest.TestCase):
    def test_every_download_is_handed_the_javascript_runtime(self):
        bins, song = {"yt_dlp": "yt-dlp", "ffmpeg": "ffmpeg", "js": "bun:/b/bun"}, {"artist": "A", "title": "B"}
        cmds = [fetch.naming.audio_cmd(bins, {}, song, "o", ["u"])] + [fetch.naming.karaoke_cmd(bins, {}, song, k, "o") for k in ("audio", "video")]
        for cmd in cmds:
            self.assertEqual(cmd[:3], ["yt-dlp", "--js-runtimes", "bun:/b/bun"])
        self.assertNotIn("--js-runtimes", fetch.naming.audio_cmd({**bins, "js": ""}, {}, song, "o", ["u"]))


if __name__ == "__main__":
    unittest.main()
