#!/usr/bin/env python3
"""paint-beast-cards-flux.py — the beasts' skill cards (the realm pass: step 9's twenty-six, stage two's seven), painted
by the local FLUX in the house card style (tools/paint-cards.py: ink wash on aged rice paper, one subject, a lot of
empty paper), so a card that comes by chance in a fight shows a picture like the rest of the 卡册.

    PY=~/.linggen/runtime/envs/pictures/bin/python
    FLUX_REVIEW=<a scratch dir> $PY tools/paint-beast-cards-flux.py paint [--only id,…] [--seeds 1,2,3]
    FLUX_REVIEW=<the same dir>  $PY tools/paint-beast-cards-flux.py keep  [--only id,…]

`paint` writes every seed into the review folder (672×480) to be looked at; KEPT names the seed taken for each card,
after it was looked at beside the house cards; `keep` writes art/cards/<id>.webp (448×320, webp q86, as paint-cards.py)
and the card row's `art` · `art_source` (cards.json rows are one line each: only those two keys are written). The
山海经 creatures' own pictures stay their plates (art/<id>.webp); these are the cards they leave — an act, a part, a
moment of the beast (its 九尾, its stoop, its stolen hen), each line written by hand from the book's line the card
quotes. Every seed is looked at for fake glyphs and wrong anatomy before it is kept.
"""
import datetime, json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import flux_comic as fc

HERE = Path(__file__).resolve().parent
WORLD = HERE.parent / 'worlds' / 'jiuding'
OUT = WORLD / 'art' / 'cards'
REV = fc.REVIEW / 'beast-cards'
STYLE = ('Chinese ink wash painting on aged rice paper, xieyi brush strokes, soft ink gradations, muted mineral colours, '
         'generous empty space, one subject, no text, no writing, no calligraphy, no seal, no signature, no border, no frame')

# id: what the card IS, told the way a painter would be told.
SUBJECTS = {
  # ── step 9, batch one: 犰狳 · 合窳 · 蠪侄 · 鬿雀 · 蛫 · 蝮蛇 ──
  'quanmian': 'a small grey hare-like beast with a hooked bird beak and a thin snake tail, curled into a tight ball asleep on a cliff ledge, eyes shut',
  'zhonghuang': 'a dark swarm of locusts rising over a ruined millet field, stalks stripped bare',
  'huang': 'a single green locust clinging to a bent stalk of millet',
  'dashui': 'brown flood water surging over flat fields, a lone willow half drowned, the far bank gone',
  'shishe': 'a stout yellow boar-like beast with a red tail holding a writhing snake in its jaws',
  'jiuwei': 'nine pale fox tails fanned out behind a crouching beast with tiger claws, a faint glow along the tails',
  'yingsheng': 'a dark reed marsh at dusk, ripples spreading on black water from something unseen, mist',
  'baishou': 'a fierce bird like a cockerel with a pure white head, tiger claws and rat feet, wings half raised',
  'shuzu': 'small grey rat feet scurrying over a flat stone, tiny green footprints left behind',
  'guijia': 'a great turtle with a white shell and a red head, head drawn in, plates cracked like dry earth',
  'yuhuo-fu': 'a yellow paper talisman with a turtle drawn on it, flames bending away around it on both sides',
  'shedu': 'a viper raising its head to strike, fangs dripping green venom',
  'fucao': 'a viper coiled hidden in long grass, only its eye and the tip of its head showing',
  # ── step 9, batch two: 苍鹰 · 狰 · 天马 · 豺 · 赤狐 · 当康 · 絜钩 · 人鱼 · 领胡 · 猕猴 · 冰夷 ──
  'fuchong': 'a goshawk diving straight down out of an empty sky, wings folded back, talons thrust forward',
  'yijiao': 'a red leopard with five tails and a single horn on its forehead, charging forward low',
  'jianrenfei': 'a white dog with a black head springing up into the air on sudden wings, startled',
  'qunchai': 'a pack of lean rust-red dholes in tall grass, one in front teasing, the others slinking round behind',
  'chai_token': 'a single lean rust-red dhole crouching low, a bushy black-tipped tail',
  'jiaoyin': 'a single line of fox footprints in fresh snow leading away between pine trunks',
  'chihu_token': 'a red fox standing in snow looking back over its shoulder, ears up',
  'darang': 'a small round golden pig-like beast with two little tusks among heavy bowed rice ears at harvest',
  'duoyi': 'a wild duck with a long rat tail perched high in a bare tree, the grass below yellowing in patches',
  'wuchi': 'a fish with four small legs crawling in the clear shallows of a mountain stream',
  'yikuang': 'an ox with a bright red tail and a great lump swelling at its neck, standing in a field',
  'xueren': 'a red-faced macaque squatting on a rock, copying the pose of a squatting boy across from it',
  'shuanglong': 'two teal water dragons twined together rising out of a river in a burst of spray',
  # ── stage two (2026-12-11): the seven that had none ──
  'anchu': 'two green wolf eyes glowing in a dark pine thicket at night, a grey shape just visible',
  'zixiao': 'a dog with six legs running fast across a hillside, mouth open barking, legs a blur',
  'huwen': 'an ox with tiger stripes standing still in shallow flood water, head low',
  'touji': 'a spotted leopard cat slipping away at night with a hen in its jaws, a dark silent coop behind',
  'yumu': 'an elk with round bulging fish eyes staring straight at the viewer, unblinking',
  'jiaogen': 'a fox with a pair of wings landing on cracked scorched earth, burnt grass roots around it',
  'mawei': 'an ox with a long horse tail lowering its head, both horns pointed at the viewer',
}

# The seed taken for each card, after looking (see worlds/jiuding/art/CREDITS.md § the beasts' skill cards).
KEPT = {
  'quanmian': 1,
  'zhonghuang': 1,
  'huang': 4,
  'dashui': 1,
  'shishe': 1,
  'jiuwei': 1,
  'yingsheng': 1,
  'baishou': 1,
  'shuzu': 1,
  'guijia': 1,
  'yuhuo-fu': 2,
  'shedu': 1,
  'fucao': 1,
  'fuchong': 1,
  'yijiao': 1,
  'jianrenfei': 1,
  'qunchai': 1,
  'chai_token': 1,
  'jiaoyin': 1,
  'chihu_token': 1,
  'darang': 1,
  'duoyi': 1,
  'wuchi': 1,
  'yikuang': 1,
  'xueren': 1,
  'shuanglong': 1,
  'anchu': 2,
  'zixiao': 1,
  'huwen': 1,
  'touji': 1,
  'yumu': 1,
  'jiaogen': 1,
  'mawei': 1,
}


def paint(only, seeds, force):
  for cid in only:
    for seed in seeds:
      out = REV / f'{cid}-{seed}.png'
      if out.exists() and not force:
        continue
      s = fc.render(f'{SUBJECTS[cid]}. {STYLE}', out, 672, 480, seed)
      print(f'{cid} {seed} → {out} ({s:.0f} s)', flush=True)


SOURCE = ('Painted for Lingjing by the local picture model (FLUX.2 klein 4B), {day}, from the description '
          '(tools/paint-beast-cards-flux.py); seed {seed}, looked at beside the house cards. No outside source.')


def set_art(text, cid, art, source):
  """Write `art` and `art_source` into the card's one-line row, and nothing else (cards.json is hand-formatted)."""
  m = re.search(r'^(\s*)\{"id":"%s",.*\}(,?)$' % re.escape(cid), text, re.M)
  if not m:
    raise SystemExit(f'{cid}: no one-line row in cards.json')
  row = json.loads(m.group(0).strip().rstrip(','))
  row['art'], row['art_source'] = art, source
  line = m.group(1) + json.dumps(row, ensure_ascii=False, separators=(',', ':')) + m.group(2)
  return text[:m.start()] + line + text[m.end():]


def keep(only):
  from PIL import Image
  path = WORLD / 'cards.json'
  text = path.read_text()
  day = datetime.date.today().isoformat()
  for cid in only:
    if cid not in KEPT:
      print(f'{cid}: no seed kept yet')
      continue
    src = REV / f'{cid}-{KEPT[cid]}.png'
    OUT.mkdir(parents=True, exist_ok=True)
    Image.open(src).convert('RGB').resize((448, 320), Image.LANCZOS).save(OUT / f'{cid}.webp', 'WEBP', quality=86, method=6)
    text = set_art(text, cid, f'art/cards/{cid}.webp', SOURCE.format(day=day, seed=KEPT[cid]))
    print(f'{cid}: kept seed {KEPT[cid]}')
  path.write_text(text)


if __name__ == '__main__':
  import argparse
  ap = argparse.ArgumentParser()
  ap.add_argument('cmd', choices=['paint', 'keep'])
  ap.add_argument('--only', default='')
  ap.add_argument('--seeds', default='1,2,3')
  ap.add_argument('--force', action='store_true')
  a = ap.parse_args()
  only = [k for k in a.only.split(',') if k] or list(SUBJECTS)
  if a.cmd == 'paint':
    paint(only, [int(s) for s in a.seeds.split(',')], a.force)
  else:
    keep(only)
