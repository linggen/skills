#!/usr/bin/env python3
"""paint-boards-flux.py — the small boards' faces on the local FLUX (Hanli 10-20: 「代码画的都查一下, 用flux画吧」;
doc/art-audit-2026-10-20.md items 8–9): the rope boards' cave, 禹步's bluestone on the clifftop (照着走's since 2026-10-27, the home-made 九格 board cut)
(七巧板's lacquer went with the board, cut 2026-10-27; 押宝's four doors with theirs, 2026-12-14; 象棋's board and pieces with 象棋, 2026-12-16).

    PY=~/.linggen/runtime/envs/pictures/bin/python
    FLUX_REVIEW=<scratch> $PY tools/paint-boards-flux.py paint [--only id,…] [--seeds 1,2]
    FLUX_REVIEW=<scratch> $PY tools/paint-boards-flux.py cut [--only id,…]  # the KEPT seeds → scripts/games/boards/

What is the puzzle stays code or text over the paint: the rope game's vines and items.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import flux_comic as fc  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / 'scripts' / 'games' / 'boards'
STYLE = fc.STYLE
JOBS = {
  'cave': dict(w=768, h=944, prompt=(
    'The inside of a cosy dim mountain CAVE for a cartoon physics puzzle game, seen straight on from the front: a '
    'thin band of rough brown rock roof with a few short stalactites along the very top edge, a flat sandy-brown '
    'earth floor along the very bottom edge, and between them a calm soft dark back wall of brown-grey rock in gentle '
    'shadow, plain and uncluttered so things in front of it read clearly, a soft warm light from above. '
    + STYLE + ' ' + fc.SCENE)),
  # 喂饭桶 · 一根牛骨头 (wm-diyilu, 2026-10-21): the woodshed the book feeds the 饭桶 in, the rope game's ground there.
  'chaifang': dict(w=768, h=944, prompt=(
    'The inside of a small cosy wooden WOODSHED at night for a cartoon physics puzzle game, seen straight on from the '
    'front: one thick dark wooden roof beam running along the very top edge, a packed brown earth floor along the very '
    'bottom edge, and between them a calm plain back wall of weathered vertical wooden planks in soft shadow, a low '
    'stack of split firewood logs only in the far bottom corners, plain and uncluttered in the middle so things in '
    'front of it read clearly, a warm dim lamplight. ' + STYLE + ' ' + fc.SCENE)),
}

KEPT = {'cave': 1, 'chaifang': 2}
SIZE = {'cave': 720, 'chaifang': 720}


def cut(only=()):
  from PIL import Image
  OUT.mkdir(parents=True, exist_ok=True)
  for jid, seed in KEPT.items():
    if only and jid not in only:
      continue
    j, src = JOBS[jid], fc.REVIEW / 'boards' / f'{jid}-{seed}.png'
    im = fc.key_green(src, key=j['key']) if 'key' in j else Image.open(src).convert('RGB')
    fc.save_webp(im, OUT / f'{jid}.webp', max_side=SIZE.get(jid, 256), quality=84)
    print(jid, '→', OUT / f'{jid}.webp')


if __name__ == '__main__':
  a = fc.run(JOBS)
  if a.cmd == 'paint':
    fc.paint_all('boards', JOBS, a)
  else:
    cut([k for k in a.only.split(',') if k])
