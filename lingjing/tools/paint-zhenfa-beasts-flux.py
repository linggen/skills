#!/usr/bin/env python3
"""paint-zhenfa-beasts-flux.py — the four new 阵法 beasts' frames for 守墙关 (the realm pass, step 8; Hanli 2026-12-10:
「可以, 加, 先在守墙关做」): 豺, 当康, 苍鹰 (气·中) and 冰夷双龙 (基·小), painted by the local FLUX.

    PY=~/.linggen/runtime/envs/pictures/bin/python
    FLUX_REVIEW=<a scratch dir> $PY tools/paint-zhenfa-beasts-flux.py paint [--only id,…] [--seeds 1,2,3]
    FLUX_REVIEW=<the same dir>  $PY tools/paint-zhenfa-beasts-flux.py cut [--only id,…]

The recipe is 守白菜's hen (tools/paint-gu1-td-flux.py): each first frame is an EDIT pass from 守墙关's own beast art (the
野猪's walk frame; the 鬿雀's for the hawk, the 合窳's for the dragon), so the set keeps the kit's comic style and its camera —
high behind the wall, the beast coming down the road toward us. The other frames (the second step, the hit) are edit passes
from the kept first, so they are the same beast. Keyed off magenta, cut to the size of the kit's frames (scripts/games/
shouqiang/art/<id>-<frame>.webp: ~256 px a beast, ~400 the dragon), the raw painting kept beside the others
(worlds/jiuding/art/games/shouqiang/<id>-<frame>.green.webp). Every seed is looked at before it is kept.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import flux_comic as fc

HERE = Path(__file__).resolve().parent
SRC = HERE.parent / 'worlds' / 'jiuding' / 'art' / 'games' / 'shouqiang'
OUT = HERE.parent / 'scripts' / 'games' / 'shouqiang' / 'art'
REV = fc.REVIEW / 'zhenfa'

STYLE_OF = ('The attached picture shows this game\'s art style: draw a NEW creature in exactly that style (the same bold '
            'dark-brown outline, flat cel shading, saturated colours and glossy highlight, the same size in the picture), '
            'not the attached creature. ')
TOWARD = ('Seen from the front and a little from above, the creature coming straight TOWARD the viewer and down, its face '
          'toward us, the whole body in view. ')
NO_WRITING = 'No writing, no letters, no glyphs anywhere. '

# id: (style reference, the frame size it is cut to, the creature)
BEASTS = {
  'chai': ('yezhu-walk-1', 256, 'a lean DHOLE wild dog: rust-red fur, a pale cream throat and belly, a bushy BLACK-tipped '
           'tail, rounded ears, a narrow muzzle with bared little fangs, sly narrow yellow eyes, slim long legs, trotting'),
  'dangkang': ('yezhu-walk-1', 256, 'a DANGKANG: a small round PIGLET-like beast, pale golden-yellow bristly hide, two '
               'short white TUSKS curling up from its lips, a cheerful open mouth as if squealing its own name, a few green '
               'rice-ear sprigs caught in its bristles, short stubby legs'),
  'cangying': ('qique-walk-1', 256, 'a GOSHAWK in flight: slate blue-grey back and broad wings spread wide, a pale breast '
               'with dark horizontal barring, a white eyebrow stripe, fierce bright YELLOW eyes, a hooked dark beak, yellow '
               'feet with black talons held forward'),
  'shuanglong': ('heyu-walk-1', 400, 'a WATER DRAGON of the river god: a long sinuous body coiling toward us, teal-blue '
                 'scales, a pale jade belly, a horned dragon head with long white whiskers, a flowing white mane, small '
                 'clawed legs, splashing river water and spray round its coils'),
}
FLY = {'cangying'}
JOBS = {}
for b, (ref, _size, look) in BEASTS.items():
  JOBS[f'{b}-walk-1'] = dict(w=512, h=512, refs=[SRC / f'{ref}.green.webp'], key='magenta', size=_size, prompt=(
    STYLE_OF + 'ONE ' + look + '. ' + TOWARD + NO_WRITING + fc.STYLE + ' ' + fc.ON_MAGENTA))

# 双龙 is two dragons (「冰夷人面，乘两龙」; the 斗法 foe's look: 「两条青龙…一条扑，一条扫」): the engine sets the second head beside the
# first (beast-skills.js shuanglong `twin`), and the kit's row `twinArt` draws it as this one — the first (above, 扑) lunging
# head-on, this one sweeping its tail round, another hue, so the pair on the wall reads as two dragons, not one twice (stage two,
# 2026-12-10). An edit pass from the first's kept painting (its raw source beside the kit's), so the two are one pair.
JOBS['shuanglong2-walk-1'] = dict(w=512, h=512, refs=[SRC / 'shuanglong-walk-1.green.webp'], key='magenta', size=400, prompt=(
  'The attached picture is a river dragon in this game\'s art style. Draw its TWIN, a SECOND dragon in exactly that style (the '
  'same bold dark-brown outline, flat cel shading, glossy highlight, the same size in the picture): DEEP INDIGO-blue scales '
  'with a pale silver belly, a long FLOWING blue-black mane, two swept-back silver horns, long white whiskers, its body '
  'twisting so its long TAIL SWEEPS round in front of it in a wide arc, splashing a wave of river water; its head low and '
  'turned a little to one side, mouth open roaring. ' + TOWARD + NO_WRITING + fc.STYLE + ' ' + fc.ON_MAGENTA))

# The other frames: edit passes from a kept first, so they are the same beast.
SECOND = {
  'chai-walk-2': ('chai-walk-1', 'the same dhole, the other front paw lifted, mid-stride'),
  'chai-hit': ('chai-walk-1', 'the same dhole struck and recoiling, eyes squeezed shut, fur ruffled, a few tufts flying'),
  'dangkang-walk-2': ('dangkang-walk-1', 'the same piglet, the other front trotter lifted, mid-stride'),
  'dangkang-hit': ('dangkang-walk-1', 'the same piglet struck and squealing, eyes squeezed shut, bristles standing up'),
  'cangying-walk-2': ('cangying-walk-1', 'the same goshawk mid-wingbeat, both wings raised HIGH above its back, the wing tips '
                      'nearly touching over its head'),
  'cangying-hit': ('cangying-walk-1', 'the same goshawk struck, tumbling, feathers flying off, eyes squeezed shut'),
  'shuanglong-hit': ('shuanglong-walk-1', 'the same dragon struck and rearing back, eyes squeezed shut, water spraying'),
  'shuanglong2-hit': ('shuanglong2-walk-1', 'the same indigo dragon struck and rearing back, eyes squeezed shut, its tail '
                      'curled up, water spraying'),
}

# Looked at 2026-12-10 (seeds 1–3 each, no fake writing kept): 苍鹰 1 (barred breast, talons forward; 2 lost the bars, 3 a
# flat face), 豺 2 (rust-red, cream throat, bared fangs; 1 a dark mask, 3 a wolf), 当康 1 (tusks up, mouth open — calling
# its name; 2 and 3 shut-mouthed), 双龙 2 (whiskers, pale belly, the coil behind; 1 hid its whiskers, 3 a lizard's crouch).
# The other frames, edit passes from those (seeds 1–2; the hawk's wingbeat 3–4, its first prompt kept the wings as they were): 豺
# step 1, hit 2 (1 turned side-on); 当康 step 1, hit 1 (2 lost its tusks); 苍鹰 wingbeat 3 (wings a little higher — the play bobs a
# flyer too), hit 2 (feathers off); 双龙 hit 2 (1 grew wings and stood up).
# 双龙's second dragon (stage two, 2026-12-10; seeds 1–4 looked at, no fake writing): 2 (indigo, its tail raised to sweep, the pale
# belly; 1 and 3 a coiled ring, no tail, 4 an off-magenta ground that keys badly); its hit 2 (eyes shut, the same view; 1 and 3
# turned side-on and lost the whiskers).
KEPT = {'cangying-walk-1': 1, 'chai-walk-1': 2, 'dangkang-walk-1': 1, 'shuanglong-walk-1': 2,
        'chai-walk-2': 1, 'chai-hit': 2, 'dangkang-walk-2': 1, 'dangkang-hit': 1, 'cangying-walk-2': 3, 'cangying-hit': 2,
        'shuanglong-hit': 2, 'shuanglong2-walk-1': 2, 'shuanglong2-hit': 2}


def second_jobs():
  out = {}
  for jid, (src, what) in SECOND.items():
    seed = KEPT.get(src)
    if not seed:
      continue
    j = JOBS[src]
    out[jid] = dict(w=j['w'], h=j['h'], refs=[REV / f'{src}-{seed}.png'], key='magenta', size=j['size'], prompt=(
      'The attached picture is the MASTER drawing of this creature: draw ' + what + '. The same creature, the same colours, '
      'outline, size and view. ' + NO_WRITING + fc.ON_MAGENTA))
  return out


def cut(only=()):
  """The kept seeds keyed, each beast's frames cropped to ONE box (the union of their subjects on the shared 512 canvas — the
  edit passes keep the view), so a frame swap never jumps or resizes; then sized to the kit's (`size`, the long side)."""
  from PIL import Image
  jobs = {**JOBS, **second_jobs()}
  kept = [j for j in KEPT if not only or j in only or j.rsplit('-', 2)[0] in only]
  for beast in sorted({j.split('-')[0] for j in kept}):
    frames = {j: fc.key_green(REV / f'{j}-{KEPT[j]}.png', trim=False, key=jobs[j].get('key', 'magenta')) for j in KEPT if j.split('-')[0] == beast}
    boxes = [im.getbbox() for im in frames.values()]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    for jid, im in frames.items():
      Image.open(REV / f'{jid}-{KEPT[jid]}.png').convert('RGB').save(SRC / f'{jid}.green.webp', 'WEBP', quality=90)
      fc.save_webp(im.crop(box), OUT / f'{jid}.webp', max_side=jobs[jid]['size'])
      print(jid, '→', OUT / f'{jid}.webp')


if __name__ == '__main__':
  a = fc.run(JOBS)
  if a.cmd == 'paint':
    fc.paint_all('zhenfa', {**JOBS, **second_jobs()}, a)
  else:
    cut([k for k in a.only.split(',') if k])
