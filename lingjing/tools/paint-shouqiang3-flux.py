#!/usr/bin/env python3
"""paint-shouqiang3-flux.py — 守墙关 phase 3's art by the local FLUX (the 守墙关 rebuild, review
~/.cache/linggen-tasks/smallgames-review/shouqiang.md § 5; Hanli 2026-12-13 「上面的都按你建议做」). Never Codex.

    PY=~/.linggen/runtime/envs/pictures/bin/python
    FLUX_REVIEW=… $PY tools/paint-shouqiang3-flux.py paint [--only id,…] [--seeds 1,2,3]   # every seed → $FLUX_REVIEW/shouqiang3/, looked at
    FLUX_REVIEW=… $PY tools/paint-shouqiang3-flux.py cut [--only id,…]                      # the KEPT seeds → scripts/games/shouqiang/art/

The places in the book the boards stand at, each painted for the board's camera (high behind the wall, the field above it;
a level's `paths` and `wallY` drawn over every seed when it is looked at):
- four of the main line: 凶崖石台 (第五回, the ledge under the cliff, darkness behind), 沂水河滩 (第七回, the drag mark up
  from the water), 黑松岭窄坡 (第八回, the board turned — `view: "up"`: the slope's top and the crooked pine at the top of the
  picture, the wall below them, the sheer cliff under it and the valley's glowing grass at the foot), 漳水水门 (第九回, the
  river between two embankments, 邺城's water gate behind the wall);
- four side places the ladder stands at on a borrowed picture: 演武场, 讲堂后的树, 柴房后院 (snow), 秘境石室门前.
And the pieces: 火蛇's three frames (each an edit pass from the 蝮蛇's same frame, so it moves the same), the six 五样 / 合成
cards' medallions (edit passes from the 剑阵 medallion), 孙二狗's plank on its stakes, the dead 蛫's shell (from the 蛫), and
half an earth wall (黑松岭's 土墙 is two of it, the second mirrored — 「墙从当中裂成了两半」).

Style: the kit's own (flux_comic STYLE — bold outline, flat cel shading), not the 灵境 ink wash: these lie under the kit's
comic beasts and wall. Every seed is looked at for fake writing before it is kept.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import flux_comic as fc

HERE = Path(__file__).resolve().parent
SRC = HERE.parent / 'worlds' / 'jiuding' / 'art' / 'games' / 'shouqiang'
OUT = HERE.parent / 'scripts' / 'games' / 'shouqiang' / 'art'
GAME = 'shouqiang3'
REV = fc.REVIEW / GAME

STYLE_OF = ('The attached picture shows this game\'s art style: draw a NEW subject in exactly that style (the same bold '
            'dark-brown outline, flat cel shading, saturated colours and glossy highlight), not the attached subject. ')
NO_WRITING = 'No writing, no letters, no glyphs, no characters anywhere. '
PORTRAIT = 'A TALL PORTRAIT game background, a 3/4 view from high above, '
OPEN = ('The middle of the picture, from the top edge down to the bottom fifth, is wide OPEN plain EMPTY ground with '
        'nothing standing or lying on it. ')
NOBODY = 'NO people, NO animals, NO creatures, NO small figures anywhere: an empty place. '


def scene(what):
  return dict(w=768, h=1152, scene=True, prompt=PORTRAIT + what + ' ' + NOBODY + fc.STYLE + ' ' + fc.SCENE)


JOBS = {
  # ── the main line ──
  'xiongya-bg': scene(
    'inside a strange underground secret realm at NIGHT: a long flat ledge of grey STONE at the foot of a towering black '
    'cliff, lit by an eerie dim red-orange glow. ' + OPEN + 'The flat rock floor runs all the way down to the bottom edge, '
    'with cracks and a few scorch marks. Along the left and right edges, sheer dark cliff walls of jagged rock; at the top, '
    'the black mouth of a cave; in the lower left and lower right corners the ledge breaks off into pitch-black emptiness.'),
  'yishui-bg': scene(
    'the east bank of a wide river at NIGHT under a full moon. The top fifth of the picture is the dark rippling river '
    'water with silver moonlight glints; below it a muddy SHORE, then a grassy riverbank field running down to the bottom '
    'edge. ' + OPEN + 'A wide smeared drag-mark furrow runs out of the water down through the mud and grass. Tall reeds '
    'and a few pines along the left and right edges. Cool blue moonlight, deep navy shadows.'),
  'heisong-bg': scene(
    'a pine-forest mountain ridge at NIGHT, seen from high above the edge of a cliff. Across the TOP fifth of the picture: '
    'the top of a narrow dirt slope with dark pine trees, and on the right one old twisted CROOKED-NECKED PINE leaning out '
    'over the drop. Below that, filling the rest of the picture down to the bottom edge, a SHEER craggy CLIFF FACE plunging '
    'straight down, grey-brown rock with cracks, small ledges and hanging pine roots, wide open for creatures to climb. At '
    'the very bottom, far below, the dark misty floor of a valley with the tops of a few pines. Cold blue moonlight, deep '
    'shadows, nothing glowing.'),
  'zhangshui-bg': scene(
    'a broad RIVER at NIGHT flowing straight down the middle of the picture from the top edge to the bottom, dark green-blue '
    'water with white foam and moonlit ripples. On each side of the river a long sloping STONE EMBANKMENT of big grey '
    'blocks with a trodden dirt path along it, from the top edge to the bottom. Willows and reeds along the outer left and '
    'right edges. Across the very bottom edge, the top of an old Chinese city wall of grey brick with a stone WATER GATE '
    'arch where the river passes under it. Cool blue moonlight.'),
  # ── the side places ──
  'yanwu-bg': scene(
    'the big flat TRAINING GROUND of a Taoist mountain sect at DUSK: packed sandy earth swept smooth. ' + OPEN + 'Near the '
    'top, a low square raised stone platform stage with a short stone step, and a tall old locust tree beside it; a low '
    'wooden rail fence along the left and right edges, wooden weapon racks with staffs and spears by the fence. Warm '
    'orange dusk light from the right, long blue shadows.'),
  'jiangtang-bg': scene(
    'the stone-paved back COURTYARD behind an old Taoist lecture hall, on an autumn afternoon. Across the TOP of the picture '
    'a row of four big old leafy trees with thick spreading branches; below them the courtyard of worn grey flagstones '
    'with moss in the cracks and fallen yellow leaves runs down to the bottom edge. ' + OPEN + 'Along the left and right '
    'edges, the dark wooden walls and lattice windows of the hall\'s side rooms. Soft warm light.'),
  'chaifang-bg': scene(
    'the back YARD behind a Taoist temple woodshed on a WINTER NIGHT, everything under an even blanket of snow that reads '
    'a soft dusky grey-blue in dim moonlight. ' + OPEN + 'A single neat line of small animal footprints runs down the '
    'middle of the snow from the top edge to the bottom. Along the left and right edges: stacks of split firewood with '
    'snow caps, a chopping block with an axe in it, dry brown grass poking through the snow, a few bare twigs. Calm and '
    'cold, NOT bright white, NOT saturated blue.'),
  'shishi-bg': scene(
    'inside a strange underground secret realm: the flat floor of worn ancient stone slabs in front of a stone chamber, '
    'lit by a dim cold cyan glow. At the TOP centre of the picture, a massive ancient round STONE DOOR set in a rock wall, '
    'carved only with spiral swirls. ' + OPEN + 'Moss and a few pale mushrooms in the cracks between the slabs, broken '
    'pillars along the left and right edges.'),
  # ── the pieces ──
  'plank': dict(w=1024, h=512, refs=[SRC / 'wall.green.webp'], key='magenta', size=600, prompt=(
    'The attached picture is a long wall prop in this game. Draw a SHORTER prop in the SAME view from behind and above and '
    'the same style: a LOW, LONG barrier across a road — ONE long thick rough PINE PLANK lying on its side, HORIZONTAL, '
    'about FOUR times as wide as it is tall, knee high, bound with two dark IRON bands near its ends, held up from behind '
    'by two short sharpened wooden STAKES driven slanting into the muddy ground at its two ends. The whole prop is much '
    'wider than it is tall. No towers, no roofs, no wall, no people. ' + NO_WRITING + fc.ON_MAGENTA)),
  'gui-shell': dict(w=640, h=640, refs=[SRC / 'gui-walk-1.green.webp'], key='magenta', size=256, prompt=(
    'The attached picture is the MASTER drawing of this creature. Draw ONLY its big white domed SHELL, EMPTY and DEAD: no '
    'head, no legs, no tail, the shell lying on the ground, cracked, one edge scorched black by fire, a wisp of smoke off '
    'it. The same white shell, the same outline, colours and view. ' + NO_WRITING + fc.ON_MAGENTA)),
  'tuqiang-half': dict(w=1024, h=512, refs=[SRC / 'wall.green.webp'], key='magenta', size=560, prompt=(
    'The attached picture is a long wall prop in this game. Draw a SHORTER prop in the SAME view from behind and above and '
    'the same style: the LEFT HALF of a chest-high wall of rammed yellow-brown EARTH, thick and lumpy, a few stones and '
    'grass tufts in it; its LEFT end is clean and rounded, its RIGHT end is BROKEN: jagged and crumbling, cracked through '
    'where the wall split down the middle, lumps of earth fallen at its foot. No towers, no roofs, no bricks, no people. '
    + NO_WRITING + fc.ON_MAGENTA)),
}

# 火蛇: each frame an edit pass from the 蝮蛇's same frame (so it moves as it does) — 邹青松's gourd fire, 「一尺来长，赤红赤红」.
for f in ('walk-1', 'walk-2', 'hit'):
  JOBS[f'huoshe-{f}'] = dict(w=640, h=640, refs=[SRC / f'fushe-{f}.green.webp'], key='magenta', size=256, prompt=(
    'The attached picture is the MASTER drawing of this snake. Draw the SAME snake in exactly the same pose, size, outline '
    'and view, but it is a FIRE SNAKE made of living flame: its body bright red and orange-gold fire with yellow-white '
    'glowing core, little flames flickering off its back, glowing yellow eyes, embers around it. ' + NO_WRITING
    + fc.ON_MAGENTA))

# The 五样 and 合成 cards' own medallions (they showed 结印's spell pictures, a 合成 tinted): the 剑阵 medallion's gold rim.
ICONS = {
  'icon-jin-ren': ('bright steel grey to pale gold', 'ONE curved golden metal sickle-blade skimming low across the ground, a white streak along the ground behind it'),
  'icon-mu-teng': ('deep forest green to light green', 'green VINES with leaves curling up out of the ground and winding tight round in a knot'),
  'icon-tu-qiang': ('brown to golden ochre', 'a short thick wall of rammed yellow-brown earth rising out of the ground, dust puffing off its foot'),
  'icon-he-bind': ('deep green to steel blue', 'green vines binding round a glowing silver flying sword that points straight up'),
  'icon-he-icevine': ('dark teal to icy cyan', 'a green vine knot frozen inside a block of pale blue ice, frost sparkles'),
  'icon-he-smoke': ('ochre brown to smoky grey', 'a short earth wall with a burst of orange fire at its foot and thick billowing grey smoke rolling off it'),
}
for k, (bg, what) in ICONS.items():
  JOBS[k] = dict(w=512, h=512, refs=[SRC / 'icon-jian-more.green.webp'], key='magenta', size=160, prompt=(
    'The attached picture is the MASTER skill icon: draw the SAME round medallion, the same thick shiny gold rim, the same '
    f'rendering and size; only change the background gradient to {bg} and the emblem inside to: {what}. '
    'No text, no numbers. ' + fc.ON_MAGENTA))

# Looked at (seeds 1–3 each, over the level's paths for a background): job → the seed kept.
KEPT = {  # each looked at over its board (backgrounds: the level's paths, wallY and range drawn on; pieces beside their ref)
  'xiongya-bg': 4, 'yishui-bg': 1, 'heisong-bg': 6, 'zhangshui-bg': 1,
  'yanwu-bg': 1, 'jiangtang-bg': 2, 'chaifang-bg': 2, 'shishi-bg': 4,
  'plank': 4, 'gui-shell': 1, 'tuqiang-half': 1,
  'huoshe-walk-1': 1, 'huoshe-walk-2': 1, 'huoshe-hit': 1,
  'icon-jin-ren': 3, 'icon-mu-teng': 1, 'icon-tu-qiang': 1, 'icon-he-bind': 1, 'icon-he-icevine': 1, 'icon-he-smoke': 1,
}

# The wall a 黑松岭 board stands: the half, and the half mirrored, side by side (cut).
EARTH_WALL = 'tuqiang-wall'
# Split, each half shows the painted half from here to its broken end: half the whole's width at the whole's scale
# (play.js wallHalves fits each to half the wall), so the halves stand as thick as the wall did.
HALF_FROM = 0.53


def earth_wall(half, clean=0.55, other=0.42):
  """黑松岭's 土墙 whole, before it splits: the half's clean part (its left `clean` share, before the break) and, mirrored,
  a shorter clean part (`other`), so the join meets two different stretches of earth (no mirror seam); the mirror's inner
  edge is feathered over the join."""
  from PIL import Image, ImageOps
  part = half.crop((0, 0, round(half.width * clean), half.height))
  right = ImageOps.mirror(half.crop((0, 0, round(half.width * other), half.height)))
  lap = round(right.width * 0.1)
  ramp = Image.linear_gradient('L').rotate(90, expand=True).resize((lap, half.height))  # 0 at the join's left, 255 at its right
  a = right.getchannel('A')
  a.paste(Image.composite(a.crop((0, 0, lap, half.height)), Image.new('L', (lap, half.height), 0), ramp), (0, 0))
  right.putalpha(a)
  out = Image.new('RGBA', (part.width + right.width - lap, half.height), (0, 0, 0, 0))
  out.alpha_composite(part, (0, 0))
  out.alpha_composite(right, (part.width - lap, 0))
  return out


def cut(only=()):
  from PIL import Image
  for jid, seed in KEPT.items():
    if only and jid not in only:
      continue
    j = JOBS[jid]
    src = REV / f'{jid}-{seed}.png'
    if j.get('scene'):
      Image.open(src).convert('RGB').resize((720, 1080), Image.LANCZOS).save(OUT / f'{jid}.webp', 'WEBP', quality=84, method=6)
      Image.open(src).convert('RGB').save(SRC / f'{jid}.webp', 'WEBP', quality=90)
    else:
      Image.open(src).convert('RGB').save(SRC / f'{jid}.green.webp', 'WEBP', quality=90)
      im = fc.key_green(src, key=j.get('key', 'magenta'))
      if jid == 'tuqiang-half':  # the whole from its clean part; what the split shows, its broken stretch (as thick as the whole)
        fc.save_webp(earth_wall(im), OUT / f'{EARTH_WALL}.webp', max_side=j['size'])
        im = im.crop((round(im.width * HALF_FROM), 0, im.width, im.height))
      fc.save_webp(im, OUT / f'{jid}.webp', max_side=j.get('size') or 256)
    print(jid, '→', OUT / f'{jid}.webp')


if __name__ == '__main__':
  a = fc.run(JOBS)
  if a.cmd == 'paint':
    fc.paint_all(GAME, JOBS, a)
  else:
    cut([k for k in a.only.split(',') if k])
