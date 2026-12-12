#!/usr/bin/env python3
"""tools/pintu-twins.py — how fine each 拼图 picture may be cut before two of its tiles look the same (2026-12-12).

A swap jigsaw is won only when every piece is on its own square: where two tiles are twins (a bare sky, still water,
blank parchment), the board can look whole and not be won. A picture is cut at side n only if no tile of the n×n cut
of its square — its `win` (games.json pintu `pics`: left, top, side in the picture's heights; games/pintu.js windowOf),
else its middle square — has a twin — its nearest other tile (32×32 thumbnails, RGB) differs by under 8 of 255 on average.
Measured 2026-12-12: true twins sit at 2–4, distinct tiles above 8.

  python3 tools/pintu-twins.py           print each picture's twins at 3–6 and its `most` (the largest twin-free n; 0: none)
  python3 tools/pintu-twins.py --check   exit 1 where games.json's pintu `pics` (`most`, or `none`) or games/pintu.js PICS
                                         (`most`, no `most` meaning 6) disagree with the measure

Needs Pillow and numpy (not part of scripts/check.sh).
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SKILL = Path(__file__).resolve().parent.parent
SIDES = (3, 4, 5, 6)


def square(src, win):
    im = Image.open(SKILL / src).convert('RGB')
    w, h = im.size
    if win:
        x, y, s = win
        return im.crop((round(x * h), round(y * h), round((x + s) * h), round((y + s) * h)))
    s = min(w, h)
    return im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))


def twins(src, n, win=None):
    sq = square(src, win).resize((n * 32, n * 32))
    a = np.asarray(sq).astype(float)
    t = [a[r * 32:(r + 1) * 32, c * 32:(c + 1) * 32] for r in range(n) for c in range(n)]
    return sum(1 for i in range(len(t)) if min(np.abs(t[i] - t[j]).mean() for j in range(len(t)) if j != i) < 8)


def most(src, win=None):
    best = 0
    for n in SIDES:
        if twins(src, n, win):
            break
        best = n
    return best


def main():
    games = json.loads((SKILL / 'worlds/jiuding/games.json').read_text())
    table = next(g for g in games['games'] if g.get('id') == 'pintu' and g.get('pics'))['pics']
    rows = []  # (where, src, its window or None, declared most: 0 for none)
    for pid, row in table['places'].items():
        src = row.get('src') or f'worlds/jiuding/art/places/{pid}.webp'
        rows.append((f'places.{pid}', src, row.get('win'), 0 if 'none' in row else row.get('most', 6)))
    for qid, row in table['errands'].items():
        if 'src' in row:
            rows.append((f'errands.{qid}', row['src'], row.get('win'), row.get('most', 6)))
    js = (SKILL / 'scripts/games/pintu.js').read_text()
    block = js[js.index('export const PICS = ['):]
    block = block[:block.index('];')]
    for m in re.finditer(r"src: '([^']+)'[^}]*?(?:most: (\d))?\s*\}", block):
        rows.append(('PICS', m.group(1), None, int(m.group(2) or 6)))
    bad = 0
    for where, src, win, declared in rows:
        got = [twins(src, n, win) for n in SIDES]
        m = most(src, win)
        flag = '' if m == declared else f'  DECLARED {declared}'
        bad += bool(flag)
        print(f'{where:32} {src:48} twins {got} most {m}{flag}')
    if '--check' in sys.argv and bad:
        print(f'{bad} picture(s) declared off the measure')
        sys.exit(1)


if __name__ == '__main__':
    main()
