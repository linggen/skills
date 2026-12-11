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
  # 卷一's beasts the 阵法 games never sent (stage two, the bestiary pass, 2026-12-11; Hanli: 「告(高)阶的妖没出现过. 类似的你都查一遍.」):
  # each drawn from its creatures.json `look` (the book's line), in the same kit style and camera.
  # 气·小 — 古四 · 古五's road
  'lang': ('yezhu-walk-1', 256, 'a grey WOLF: a grey back shading to a pale belly, lean and long-legged, a long bushy grey '
           'tail, pricked ears, a long muzzle with bared white fangs, eyes glowing GREEN, trotting'),
  'xiong': ('yezhu-walk-1', 256, 'a huge black BEAR: shaggy jet-black fur, a cream V-shaped crescent on its chest, small '
            'round ears, a massive heavy body, one huge clawed paw raised as it lumbers'),
  'chihu': ('yezhu-walk-1', 256, 'a RED FOX: fiery red-orange fur, a big bushy tail with a WHITE tip, a white chin and chest, '
            'black socks, sly amber eyes, a stolen green herb bundle held in its jaws, trotting'),
  'shanli': ('yezhu-walk-1', 256, 'a LEOPARD CAT: a little bigger than a house cat, grey-brown fur covered in dark round '
             'COIN-like spots, two white stripes above its eyes, glowing green eyes, crouched low, about to pounce'),
  'mihou': ('yezhu-walk-1', 256, 'a RHESUS MACAQUE monkey: a bright RED face, golden-brown fur, a short tail, a sprig of '
            'green herb gripped in one hand, scampering forward on all fours, cheeky open mouth'),
  'fushe': ('yezhu-walk-1', 256, 'a short thick VIPER SNAKE seen from the front: NO ears, NO legs, a smooth broad flat '
            'TRIANGULAR snake head with slit-pupil yellow eyes, brown scales with BLACK blotches, a forked red tongue '
            'flicking out, its thick legless body coiled in S-curves behind its raised head'),
  'gui': ('yezhu-walk-1', 256, 'a GUI turtle-beast: a big TURTLE with a pure WHITE shell and white body and legs, and a '
          'bright RED head on a stretched-out neck, plodding'),
  'congcong': ('yezhu-walk-1', 256, 'a CONGCONG: a sandy-tan DOG with SIX LEGS (three pairs of legs, six paws on the ground: '
               'two at the front, two in the middle under its belly, two at the back), running, mouth open barking, floppy ears'),
  'xiegou': ('yezhu-walk-1', 256, 'a XIEGOU: a wild DUCK\'s body with brown and green feathers and a flat yellow bill, a long '
             'bare pink RAT\'s tail, clawed bird feet, waddling'),
  'lingling': ('yezhu-walk-1', 256, 'a LINGLING: a stocky OX with TIGER STRIPES all over, an orange hide with bold black '
               'tiger stripes, short horns, its heavy head lowered, lumbering'),
  # 气·中 — 古六 · 古七's road
  'jingjing': ('yezhu-walk-1', 256, 'a JINGJING: an OX-like beast with dark brown hide and a long flowing black HORSE\'s tail, '
               'its head lowered so two sharp curved horns point straight at us, charging'),
  'bibi': ('qique-walk-1', 256, 'a BIBI: a sandy-orange FOX with a pair of feathered brown WINGS spread wide on its back, '
           'flying, a bushy tail, wisps of smoke curling from its paws'),
  'yuanhu': ('yezhu-walk-1', 256, 'a YUANHU: a grey-brown MILU DEER with broad branching antlers, but its eyes are big round '
             'bulging unblinking FISH eyes, staring, walking'),
  # 鯥 (古七's 沂水, the cattle thief: 「其状如牛，陵居，蛇尾有翼…冬死而夏生」 — creatures.json tupu_only lu6)
  'lu6': ('yezhu-walk-1', 256, 'a LU: an OX-like river beast with a dark green FISH-SCALED hide, a cow\'s head with two short '
          'horns, a long scaly SNAKE tail dragging behind, a pair of leathery fin-WINGS under its ribs, hooves, crawling '
          'up a riverbank, hungry'),
  # 基·小 — 古九's 泗水
  'tianma': ('qique-walk-1', 256, 'a TIANMA: a WHITE DOG with a pure BLACK head and a pair of white feathered WINGS spread '
             'wide, leaping up into the air, flying'),
  'linghu': ('yezhu-walk-1', 256, 'a LINGHU: a grey-brown OX with a long bright RED tail and a big round fleshy HUMP bulging '
             'on its neck, curved horns, plodding'),
  'renyu': ('yezhu-walk-1', 256, 'a RENYU: a big dark-green CATFISH with FOUR short stubby lizard LEGS, crawling; a fish\'s '
            'head with NO ears, long catfish whiskers, round fish eyes, slick wet scales, fins along its back, a pale belly, '
            'its mouth wide open wailing'),
}
FLY = {'cangying', 'bibi', 'tianma'}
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
  **{f'{b}-walk-2': (f'{b}-walk-1', f'the same {w}, the other front leg lifted, mid-stride') for b, w in [
    ('lang', 'wolf'), ('xiong', 'bear'), ('chihu', 'fox'), ('shanli', 'leopard cat'), ('mihou', 'monkey'), ('gui', 'turtle-beast'),
    ('congcong', 'six-legged dog, its legs in the other step'), ('xiegou', 'duck-beast, the other foot forward'), ('lingling', 'striped ox'),
    ('jingjing', 'ox-beast'), ('yuanhu', 'deer'), ('lu6', 'ox-fish'), ('linghu', 'humped ox'), ('renyu', 'four-legged fish')]},
  'fushe-walk-2': ('fushe-walk-1', 'the same viper, its body curved the OTHER way, its head a little lower, slithering'),
  'bibi-walk-2': ('bibi-walk-1', 'the same winged fox mid-wingbeat, both wings raised HIGH above its back'),
  'tianma-walk-2': ('tianma-walk-1', 'the same winged white dog mid-wingbeat, both wings raised HIGH above its back'),
  **{f'{b}-hit': (f'{b}-walk-1', f'the same {w} struck and recoiling, eyes squeezed shut, {fx}') for b, w, fx in [
    ('lang', 'wolf', 'fur ruffled'), ('xiong', 'bear', 'roaring in pain'), ('chihu', 'fox', 'dropping the herbs'),
    ('shanli', 'leopard cat', 'fur standing on end'), ('mihou', 'monkey', 'screeching'), ('fushe', 'viper', 'coiled back'),
    ('gui', 'turtle-beast', 'its red head half pulled in'), ('congcong', 'six-legged dog', 'yelping'),
    ('xiegou', 'duck-beast', 'a few feathers flying, still facing straight toward us, the same front view'), ('lingling', 'striped ox', 'bellowing, still facing straight toward us, the same front view'), ('jingjing', 'ox-beast', 'its head jerked up, still facing straight toward us, the same front view'),
    ('bibi', 'winged fox', 'feathers flying'), ('yuanhu', 'deer', 'its fish eyes still wide open'), ('lu6', 'ox-fish', 'its wings flapping'),
    ('tianma', 'winged white dog', 'feathers flying'), ('linghu', 'humped ox', 'bellowing, still facing straight toward us, the same front view'), ('renyu', 'fish-beast', 'water spraying')]},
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
# The bestiary pass (2026-12-11, 卷一's beasts the boards never sent; seeds 1–3, the snake, the six-legged dog and the 人鱼 4–6
# after their first prompts grew ears and legs): first frames — 狼 1, 熊 1 (the moon on its chest), 赤狐 2 (the herb in its
# jaws), 山狸 1, 猕猴 2, 蛫 2, 絜钩 3, 軨軨 3, 精精 2, 獙獙 1, 妴胡 3 (the fish eyes), 天马 2, 领胡 3 (the hump), 蝮蛇 4 (a
# snake's head, no ears), 从从 6 (still four legs in the picture: FLUX would not draw six), 人鱼 4 (catfish whiskers), 鯥 2. Their
# other frames are seeds 1–2, picked for staying front-on; the hits of 絜钩 · 軨軨 · 精精 · 领胡 turned side-on at 1–2 and were
# repainted 3–5 asking the same front view.
KEPT = {'cangying-walk-1': 1, 'chai-walk-1': 2, 'dangkang-walk-1': 1, 'shuanglong-walk-1': 2,
        'chai-walk-2': 1, 'chai-hit': 2, 'dangkang-walk-2': 1, 'dangkang-hit': 1, 'cangying-walk-2': 3, 'cangying-hit': 2,
        'shuanglong-hit': 2, 'shuanglong2-walk-1': 2, 'shuanglong2-hit': 2,
        # the bestiary pass (2026-12-11), first frames
        'lang-walk-1': 1, 'xiong-walk-1': 1, 'chihu-walk-1': 2, 'shanli-walk-1': 1, 'mihou-walk-1': 2, 'gui-walk-1': 2,
        'xiegou-walk-1': 3, 'lingling-walk-1': 3, 'jingjing-walk-1': 2, 'bibi-walk-1': 1, 'yuanhu-walk-1': 3,
        'tianma-walk-1': 2, 'linghu-walk-1': 3, 'fushe-walk-1': 4, 'congcong-walk-1': 6, 'renyu-walk-1': 4, 'lu6-walk-1': 2,
        # their other frames (seeds 1–2; the hits that turned side-on repainted 3–5 asking the front view)
        'lang-walk-2': 2, 'lang-hit': 1, 'xiong-walk-2': 1, 'xiong-hit': 1, 'chihu-walk-2': 1, 'chihu-hit': 2,
        'shanli-walk-2': 1, 'shanli-hit': 1, 'mihou-walk-2': 2, 'mihou-hit': 2, 'gui-walk-2': 1, 'gui-hit': 2,
        'xiegou-walk-2': 1, 'lingling-walk-2': 2, 'jingjing-walk-2': 1, 'bibi-walk-2': 2, 'bibi-hit': 2,
        'yuanhu-walk-2': 1, 'yuanhu-hit': 2, 'tianma-walk-2': 1, 'tianma-hit': 2, 'linghu-walk-2': 2,
        'fushe-walk-2': 2, 'fushe-hit': 2, 'congcong-walk-2': 1, 'congcong-hit': 2, 'renyu-walk-2': 2, 'renyu-hit': 2,
        'lu6-walk-2': 2, 'lu6-hit': 1, 'xiegou-hit': 3, 'lingling-hit': 4, 'jingjing-hit': 3, 'linghu-hit': 3}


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
