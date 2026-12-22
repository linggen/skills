#!/usr/bin/env python3
"""paint-zhuigu.py — 第一回's 暴雨坠谷 (00-fall), three ink-wash set pieces by the LOCAL FLUX (2026-10-22; figures repainted 2026-12-21).

    python3 tools/paint-zhuigu.py --only ya,gun,tai --seeds 1,2,3 [--review DIR]   # a review round
    python3 tools/paint-zhuigu.py --cut ya,gun,tai [--review DIR]                  # the KEPT seeds → art/setpiece/

The book (01-第一回.md): a black rainstorm on 黑松岭; at the 27th mark the narrow muddy slope hugging the cliff, 小满
hauls 爹 in against the rock and is flung out over the edge himself; he tumbles down — 「泥浆、石头、断枝、雨水劈头盖脸而来，
天和地在他眼前翻了不知多少个跟头」 — a vine snaps in his hand; he lands in a thick bed of moss at the cliff's foot, the cliff
gone up into the rain mist, silver-leaved trees. Three scenes, painted 10-22 with the house's 黑松岭 cliff and 银谷 plates
as the style references: ya (the edge), gun (the fall down the cliff face, the camera pans top to bottom), tai (the moss bed).

Hanli 2026-12-21 (「跌落峡谷, 小满的人物画不对, 你确认一下. 要和人物志一致」): the 10-22 boy wore a cream jacket and a
ponytail. The repaint keeps each 10-22 painting (out of git, OLD_AT) and paints its figures anew from the 人物志 portraits
(art/people/xiaoman.webp, baba.webp): the old figures rubbed out (ERASE), then FLUX.2 klein edit with the old painting and
the portraits all as references (PAINT_CODE: the engine's picture script takes only one).

The painting and cutting are paint-yaowang.py's (loaded as a module: one FLUX job at a time); only the subjects, names,
kept seeds and the seal scrub are here. FLUX copies the references' red painter's seal: a kept seed that still has one
gets it painted out from the paper round it (SCRUB, cv2 inpaint). Every seed looked at; the kept ones are below.
"""
import importlib.util
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('paint_yaowang', HERE / 'paint-yaowang.py')
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)

WORLD = base.WORLD
INK = base.INK
# The 10-22 paintings as they were before 2026-12-21's repaint — the boy in a cream jacket with a ponytail, 爹 black-haired in
# boots — each the picture the repaint redraws its figures in, so the place, the storm and the composition stay (and the
# camera's moves still fit): `git show 2ad7b18fd:lingjing/worlds/jiuding/art/setpiece/zhuigu-<id>.webp`, fetched by `old()`.
OLD_AT = '2ad7b18fd'
# The 人物志 portraits (art/people/): who the figures must be.
XIAOMAN = WORLD / 'art' / 'people' / 'xiaoman.webp'
BABA = WORLD / 'art' / 'people' / 'baba.webp'
# Hanli 2026-12-21 (「跌落峡谷, 小满的人物画不对 … 要和人物志一致」): the boy is the portrait's boy. No bow on him: the book
# has 爹 carry it (「他爹…背起了那张弓」) and never lets the boy draw it — the portrait's bow is his someday, not this day's.
BOY = ('the same boy as in the second reference picture, exactly him: a skinny twelve-year-old peasant boy, black hair tied up '
       'in a small round topknot bun on the crown of his head (no ponytail, no braid), a patched GREY hemp short jacket with a '
       'crossed collar and square patches, a rope tied round the waist as a belt, loose wide grey trousers frayed at the shins, '
       'cloth bindings wrapped round his lower legs, straw sandals. Nothing on his back, no bow, no bag')
DAD = ('the same man as in the third reference picture, exactly him: a lean, tall, slightly stooped peasant hunter with greying '
       'hair tied in a topknot and a short grey beard, a patched grey hemp robe tied with a cloth sash, a white bandage round '
       'his LEFT knee only, straw sandals, and the old curved wooden hunting bow slung across his back, its string across his chest')
# Where the boy came out unlike the portrait (ya: a tuft at the back, bare feet, a stick behind his hip), said once more.
BOY_CLEAR = (' His hair is one ROUND BUN tied on the very TOP of his head. STRAW SANDALS on both feet. Nothing at his waist but '
             'the rope belt, nothing behind him.')
KEEP = ('The first reference picture is the scene: keep its place, rocks, trees, rain, mist, light, composition and Chinese '
        'ink-wash brushwork exactly. Paint into it, in its own ink-wash hand (fine ink lines, grey washes, not pencil, not a '
        'sketch), ')
END = ' No other figures. No text, no seal, no signature.'
# Where the old figures were, in each 1536×1024 painting: rubbed out (cv2 inpaint) before the repaint, so FLUX paints the
# figure anew from the portrait instead of keeping the old one.
ERASE = {
  'ya': [(1120, 500, 1300, 705), (255, 610, 430, 905)],
  'gun': [(675, 440, 840, 655)],
  'tai': [(600, 660, 1060, 805)],
}

# id: (prompt, (w, h), [references — the old painting first], 'scene')
base.SUBJECTS = {
  # The book: 「拽得他爹整个人撞在山壁上…他自己却被那股劲一带，甩了出去。他爹回身伸手来抓，手指擦过了他的手腕，终究没抓住。」
  'ya': (KEEP + 'two small figures: on the LEFT, his back slammed flat against the rock wall where the path meets it, turning and '
         'reaching one arm out toward the boy, ' + DAD + '; on the RIGHT, in the empty misty air out beyond the crumbling edge, '
         'flung out and falling away, arms and legs flailing, his face frightened with the mouth open in a shout, ' + BOY + '.'
         + BOY_CLEAR + END, (1536, 1024), ['old:ya', XIAOMAN, BABA], 'scene'),
  # 「天和地在他眼前翻了不知多少个跟头…他护住了头」
  'gun': (KEEP + 'one small figure in the MIDDLE of the cliff face, among the falling mud, stones and rain, seen from above, '
          'tumbling head over heels upside down in mid-air, both arms wrapped over his head, eyes squeezed shut, mud splashing '
          'round him: ' + BOY + '.' + END, (1536, 1024), ['old:gun', XIAOMAN], 'scene'),
  # 「他整个人陷进去半尺深，好似一只掉进了大馒头里的蚂蚁」
  'tai': (KEEP + 'one figure in the moss bed in the middle, fallen and lying sprawled on his side, sunk deep into the thick '
          'soft moss so it rises round him, eyes closed, dazed, not getting up: ' + BOY + '.' + BOY_CLEAR + END, (1536, 1024),
          ['old:tai', XIAOMAN], 'scene'),
}
base.NAMES = {'ya': 'zhuigu-ya', 'gun': 'zhuigu-gun', 'tai': 'zhuigu-tai'}

# id: (kept seed, unused) — every seed looked at (2026-12-21, the repaint), each beside xiaoman.webp / baba.webp; the
# first try (the old painting whole as the one reference, 「redraw only the figures」) gave the same cream-jacket boy back,
# so the old figures are rubbed out first (ERASE). Seed 1 of each was the first prompt (calm faces, the boy smiling as he
# falls); 2–3 the next (ya and tai without BOY_CLEAR, tai crouched); ya 4 and tai 4–6 the prompts here. What was wrong:
base.KEPT = {
  'ya': (4, 0),   # 爹 as his portrait (grey topknot, beard, patched robe and rope sash, the bandaged knee, sandals, the bow on
                  # his back) reaching for the boy, the boy reaching back, shouting: the bun on top, straw sandals, the rope belt;
                  # 2: the boy's hair a tuft at the back, bare feet, a stick behind his hip; 3: 爹 holds the bow in his hand and
                  # reaches back at the rock, a loose rope streams off the boy. (5, 6 not painted: 4 was right.)
  'gun': (2, 0),  # upside down, an arm over his head, eyes shut, the topknot, the rope belt, a sandal with leg wraps;
                  # 3: a face up and a bun at the bottom, the body reads as two heads.
  'tai': (5, 0),  # fallen on his side in the moss, eyes shut, the bun, the rope belt tied, sandals and leg wraps; 2: crouched
                  # with his hands in the grass (reads as looking at something, not fallen); 3: two buns; 4, 6: the rope belt
                  # untied and held in his hand; 1: huge, the belt wound round him.
}
# id: [(x0, y0, x1, y1), …] in the 1536×1024 picture — a seal the kept seed stamped anyway, painted out.
SCRUB = {}

SCRUB_CODE = r'''
import sys, json, numpy as np, cv2
from PIL import Image
dst, boxes = sys.argv[1], json.loads(sys.argv[2])
a = np.asarray(Image.open(dst).convert('RGB')).copy()
m = np.zeros(a.shape[:2], np.uint8)
for x0, y0, x1, y1 in boxes:
  m[y0:y1, x0:x1] = 255
Image.fromarray(cv2.inpaint(a, m, 5, cv2.INPAINT_TELEA)).save(dst, 'WEBP', quality=84)
'''

# More than one reference (the old painting, then the portraits): the engine's picture script takes one, so this runs
# FLUX.2 klein edit itself, the same model and settings (4 steps, guidance 1), every reference conditioning the picture.
PAINT_CODE = r'''
import json, sys
from huggingface_hub import snapshot_download
from mflux.models.common.config.model_config import ModelConfig
from mflux.models.flux2.variants.edit.flux2_klein_edit import Flux2KleinEdit
req = json.loads(sys.stdin.read())
model = Flux2KleinEdit(model_config=ModelConfig.flux2_klein_4b(), model_path=snapshot_download(req['model']))
image = model.generate_image(seed=req['seed'], prompt=req['prompt'], num_inference_steps=4, height=req['height'],
                             width=req['width'], guidance=1.0, image_paths=req['refs'])
image.save(path=req['out'])
'''


def old(sid, review):
  """The 10-22 painting `sid` (before the repaint) out of git into the review folder, its figures rubbed out (ERASE)."""
  import json, subprocess
  src, dst = Path(review) / f'old-{sid}.webp', Path(review) / f'old-{sid}-erased.webp'
  if not src.exists():
    src.write_bytes(subprocess.run(['git', 'show', f'{OLD_AT}:lingjing/worlds/jiuding/art/setpiece/zhuigu-{sid}.webp'],
                                   cwd=HERE, capture_output=True, check=True).stdout)
  if not dst.exists():
    dst.write_bytes(src.read_bytes())
    subprocess.run([str(base.PY), '-c', SCRUB_CODE, str(dst), json.dumps(ERASE[sid])], check=True)
  return dst


def paint(out, sid, seed):
  import json, os, subprocess, time
  prompt, (w, h), refs, _ = base.SUBJECTS[sid]
  refs = [str(old(r[4:], Path(out).parent) if isinstance(r, str) and r.startswith('old:') else r) for r in refs]
  while base.busy():
    time.sleep(10)
  req = {'model': base.MODEL, 'prompt': prompt, 'out': str(out), 'width': w, 'height': h, 'seed': seed, 'refs': refs}
  env = dict(os.environ, HF_HOME=str(Path.home() / '.linggen/models/hf-hub'), HF_HUB_OFFLINE='1')
  # The process's own name holds the picture job's marker, so another painter's busy() waits on this one too.
  r = subprocess.run(['nice', '-n', '19', str(base.PY), '-c', '# mflux-zhuigu\n' + PAINT_CODE], input=json.dumps(req), text=True,
                     capture_output=True, env=env)
  return None if r.returncode == 0 and Path(out).exists() else (r.stdout.strip()[-200:] or r.stderr.strip()[-200:])


base.paint = paint

_cut = base.cut


def cut(png, sid, thr):
  dst = _cut(png, sid, thr)
  if SCRUB.get(sid):
    import json, subprocess
    subprocess.run([str(base.PY), '-c', SCRUB_CODE, str(dst), json.dumps(SCRUB[sid])], check=True)
  return dst


base.cut = cut

if __name__ == '__main__':
  import sys
  if '--review' not in sys.argv:
    sys.argv += ['--review', str(Path(base.tempfile.gettempdir()) / 'zhuigu-review')]
  base.main()
