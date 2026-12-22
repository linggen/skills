"""The X reader asks the engine it was started by, never the one on the usual port.
Run: python3 -m unittest discover -s pulse/tests
"""
import os
import subprocess
import sys
import unittest

SITES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts", "sites")


def url(**env):
    clean = {k: v for k, v in os.environ.items() if k != "LINGGEN_PORT"}
    return subprocess.run([sys.executable, "-c", "import x_api; print(x_api.BRIDGE_URL)"], cwd=SITES, capture_output=True,
                          text=True, env={**clean, "PYTHONDONTWRITEBYTECODE": "1", **env}, timeout=30).stdout.strip()


class Port(unittest.TestCase):
    def test_the_engine_that_started_it(self):
        self.assertEqual(url(LINGGEN_PORT="4123"), "http://127.0.0.1:4123/api/bridge/call")
        self.assertEqual(url(), "http://127.0.0.1:9527/api/bridge/call")


if __name__ == "__main__":
    unittest.main()
