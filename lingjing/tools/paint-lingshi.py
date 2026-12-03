#!/usr/bin/env python3
"""Repaint the chosen three crystal grades with local FLUX; seed 4 for each.

Writes keyed paintings to FLUX_REVIEW; cut the ground and place the transparent
cut on a 192px square as in paint-items-comic-flux.py.
"""
from pathlib import Path
import flux_comic as fc

ICON = ('A single game currency icon: ONE precious spirit crystal, big and simple, its silhouette readable when tiny: '
        'an upright six-sided crystal shard with a pointed faceted top and a broad base, leaning a little, with two '
        'small shards growing at its foot. A polished collectible gem that a player wants to gather more of: crisp '
        'facets, one bright glossy highlight, a soft glow from inside.')
GRADES = {
    'xia': (fc.ON_MAGENTA, 'Low grade: pale milky ice-blue and white crystal, slightly cloudy inside, a gentle faint cyan glow.'),
    'zhong': (fc.ON_MAGENTA, 'Middle grade: clear luminous jade-teal crystal, a bright core of light inside, a few tiny four-point sparkles round it.'),
    'ji': (fc.ON_GREEN, 'Supreme grade: deep royal violet crystal with veins of molten gold, a radiant golden flame of light inside, a halo of tiny golden motes round it.'),
}
if __name__ == '__main__':
    out = Path(fc.REVIEW) / 'lingshi'
    out.mkdir(parents=True, exist_ok=True)
    for grade, (ground, words) in GRADES.items():
        fc.render(f'{fc.STYLE} {ICON} {words} {ground}', out / f'{grade}-4.png', 512, 512, 4)
