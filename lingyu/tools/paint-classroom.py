"""paint-classroom.py — the classroom of a Lingyu lesson, by the local FLUX, in 灵境's hand (Hanli 2026-12-03: 「能否用lingjing的风格, 画一张教室的图作为背景图片,
黑板的位置, 就是ling写板书的地方」, 「风格可以」). Kept: seed 11 of all four (day and night are one composition), 2.8% cropped off each edge, webp q80,
as scripts/art/classroom-<shape>-<time>.webp; where the board is on them: scripts/classroom.mjs. Review folder: the first argument."""
import json, os, subprocess, sys
from pathlib import Path
PY=Path.home()/'.linggen/runtime/envs/pictures/bin/python'; SC=Path.home()/'.linggen/runtime/mlx_picture.py'; OUT=Path(sys.argv[1])
STYLE=('A Chinese ink-and-light-watercolour painting on warm aged rice paper: fine ink linework, soft washes, muted pale blue-green, visible paper grain, like a plate from a finely illustrated old Chinese novel. Not Japanese, not Western cartoon. No people, no figures, no animals. No text, no letters, no writing, no calligraphy, no seal, no signature, no border, no frame around the picture.')
BOARD=('The wall facing us holds ONE very large, wide, completely BLANK, smooth dark slate-green blackboard in a plain dark wooden frame, seen exactly straight on, filling most of the width of the picture in its upper half; the board is empty and plain, with nothing written or drawn on it, only a faint trace of wiped chalk dust; a narrow wooden ledge under it with a few pieces of white chalk and a cloth.')
ROOMS={
 'academy':'Inside a small quiet old mountain academy in China: dark wooden pillars and beams, plaster walls. '+BOARD+' On the left an open lattice window with soft morning light, a pine branch and misty mountains outside. Below the board, in the lower part of the picture, a low wooden teacher\'s desk with a blue-and-white teacup, a few old thread-bound books, a brush pot, and bare wooden floor in front, calm and plain.',
 'evening':'Inside a small quiet old mountain academy in China in the evening: dark wooden pillars and beams, the room in deep blue-black ink shadow, warm light of two paper lanterns. '+BOARD+' On the left an open lattice window with a pale moon, a pine branch and dark misty mountains outside. Below the board, in the lower part of the picture, a low wooden teacher\'s desk with a blue-and-white teacup, a few old thread-bound books and a small oil lamp, and bare dark wooden floor in front, calm and plain.',
}
def go(name,w,h,seed):
    p=OUT/f'{name}-{w}x{h}-s{seed}.png'
    if p.exists(): return
    req={'model':'ar9av/FLUX.2-klein-4B-mflux-4bit','prompt':ROOMS[name]+' Style: '+STYLE,'out':str(p),'width':w,'height':h,'seed':seed,'reference':None}
    env=dict(os.environ,HF_HOME=str(Path.home()/'.linggen/models/hf-hub'),HF_HUB_OFFLINE='1')
    r=subprocess.run([str(PY),str(SC)],input=json.dumps(req),text=True,capture_output=True,env=env); print(name,seed,r.stdout.strip()[-120:] or r.stderr[-200:],flush=True)
for seed in (11,23,47):
    for n in ROOMS: go(n,896,1600,seed)
for k in ROOMS: ROOMS[k]='A WIDE view. The blackboard is centred and fills about two thirds of the width of the picture and more than half of its height; '+ROOMS[k].replace('On the left an open','On the far left an open')
for seed in (11,23,31):
    for n in ROOMS: go(n,1536,960,seed)
