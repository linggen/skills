#!/usr/bin/env python3
"""Media pipeline for Apple Shifu's Media tab.

Subcommands (all write machine-readable JSON; long ops stream progress to
data/media/progress.json and are launched in the background by media.sh):

  info     device + Mac disk snapshot (fast, safe to poll)
  index    build/refresh the Mac photo index (SHA-256 + dHash, incremental)
  pull     incremental camera-roll pull over USB (manifest-driven)
  scan     analyze staged files -> flags.json (hash/pHash/blur/luma/ffprobe)
  backup   copy the --selection files to an archive root (--dest, default
           ~/Pictures/iPhone Backup) with per-copy re-hash verify; copy-only
  remove   delete from the iPhone over AFC (requires --confirm). Default reads
           the backup-verified set; --trash reads the raw selection and moves
           each staged copy into the 30-day restore area instead
  purge    drop expired restore-area files (--all empties it now), then sweep
           preview/thumb cache files whose hash nothing references any more
  restore  move one restore-area file back out to ~/Pictures/iPhone Restored
  trash    move selected Mac files to the macOS Trash (recoverable) + prune index

Detection is pure scripts — no LLM anywhere in this pipeline.
"""

import argparse
import asyncio
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

HOME = Path.home()
DATA_DIR = Path(os.environ.get('LINGGEN_APP_DATA') or HOME / '.linggen' / 'skills' / 'apple-shifu' / 'data') / 'media'  # data-root.js: LINGGEN_APP_DATA
STAGING_DIR = DATA_DIR / 'staging'
THUMBS_DIR = DATA_DIR / 'thumbs'
PREVIEWS_DIR = DATA_DIR / 'previews'    # lightbox render cache (media.js), rebuilt on demand
MANIFEST = DATA_DIR / 'manifest.jsonl'
MAC_INDEX = DATA_DIR / 'mac-index.jsonl'
FLAGS = DATA_DIR / 'flags.json'
PROGRESS = DATA_DIR / 'progress.json'
STATE = DATA_DIR / 'state.json'
BACKUP_ROOT = HOME / 'Pictures' / 'iPhone Backup'
TRASH_DIR = DATA_DIR / 'trash'          # restore area: staged copies of removed items
RESTORE_ROOT = HOME / 'Pictures' / 'iPhone Restored'
TRASH_TTL_DAYS = 30

IMAGE_EXTS = {'.heic', '.heif', '.jpg', '.jpeg', '.png', '.gif', '.tiff', '.webp', '.dng'}
VIDEO_EXTS = {'.mov', '.mp4', '.m4v', '.avi', '.3gp'}
LARGE_VIDEO_BYTES = 100 * 1024 * 1024
DARK_LUMA = 16          # mean 0-255 below this = black/dark shot
BLUR_DEFAULT = 25       # variance-of-Laplacian below this = blurry (UI slider re-flags)
NEAR_DUPE_DISTANCE = 4  # dHash hamming distance for near-dupes / "probably on Mac"
ANALYZE_EDGE = 256      # downscale long edge before blur/luma analysis
THUMB_EDGE = 256


# ── progress / state ──────────────────────────────────────────────────────

def write_json(path, obj):
    tmp = Path(str(path) + '.tmp')
    tmp.write_text(json.dumps(obj, indent=1) + '\n')
    os.replace(tmp, path)


def progress(op, phase, done=None, total=None, note='', status='running', error='', extra=None):
    obj = {'op': op, 'phase': phase, 'done': done, 'total': total, 'note': note,
           'status': status, 'error': error, 'ts': int(time.time())}
    if extra:
        obj.update(extra)
    write_json(PROGRESS, obj)


def update_state(**kv):
    state = {}
    if STATE.exists():
        try:
            state = json.loads(STATE.read_text())
        except Exception:
            state = {}
    state.update(kv)
    state['updated'] = datetime.now().isoformat(timespec='seconds')
    write_json(STATE, state)


def fail(op, phase, err):
    progress(op, phase, status='error', error=str(err))
    print(json.dumps({'error': str(err)}))
    sys.exit(1)


# ── hashing / imaging primitives ──────────────────────────────────────────

def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def load_imaging():
    """Import Pillow/numpy lazily so `info` works before setup completes."""
    from PIL import Image
    import numpy as np
    try:
        from pillow_heif import register_heif_opener
        register_heif_opener()
    except ImportError:
        pass
    return Image, np


def analyze_image(path, Image, np):
    """Return (dhash_int, blur_score, luma, megapixels) or None if undecodable."""
    try:
        with Image.open(path) as im:
            mp = round(im.width * im.height / 1e6, 1)
            im = im.convert('L')
            im.thumbnail((ANALYZE_EDGE, ANALYZE_EDGE))
            a = np.asarray(im, dtype=np.float32)
            small = im.resize((9, 8), Image.LANCZOS)
    except Exception:
        return None
    # variance of Laplacian (4-neighbour kernel) = sharpness
    if a.shape[0] > 2 and a.shape[1] > 2:
        lap = (a[:-2, 1:-1] + a[2:, 1:-1] + a[1:-1, :-2] + a[1:-1, 2:]
               - 4 * a[1:-1, 1:-1])
        blur = float(lap.var())
    else:
        blur = 0.0
    luma = float(a.mean())
    s = np.asarray(small, dtype=np.int16)
    bits = (s[:, 1:] > s[:, :-1]).flatten()
    dhash = 0
    for b in bits:
        dhash = (dhash << 1) | int(b)
    return dhash, round(blur, 1), round(luma, 1), mp


def make_thumb(src, dest, Image):
    try:
        with Image.open(src) as im:
            im = im.convert('RGB')
            im.thumbnail((THUMB_EDGE, THUMB_EDGE))
            im.save(dest, 'JPEG', quality=70)
        return True
    except Exception:
        return False


def make_video_poster(src, dest):
    """Grab a representative frame (~1s in) as the video's thumbnail/preview.
    ~/Pictures isn't HTTP-served and clips are large with unknown codecs, so a
    poster still is the preview; playback stays 'Reveal in Finder' / 'Open'."""
    exe = shutil.which('ffmpeg')
    if not exe:
        return False
    try:
        subprocess.run(
            [exe, '-y', '-ss', '1', '-i', str(src), '-frames:v', '1',
             '-vf', f'scale={THUMB_EDGE}:{THUMB_EDGE}:force_original_aspect_ratio=decrease',
             str(dest)],
            capture_output=True, timeout=30)
        return dest.exists()
    except Exception:
        return False


def make_media_thumb(src, dest, Image):
    """Thumbnail for an image or a video (poster frame), by extension."""
    if src.suffix.lower() in VIDEO_EXTS:
        return make_video_poster(src, dest)
    return make_thumb(src, dest, Image)


def hamming(a, b):
    return bin(a ^ b).count('1')


def ffprobe(path):
    """Return (duration_sec, ok) using ffprobe if available."""
    exe = shutil.which('ffprobe')
    if not exe:
        return None, False
    try:
        out = subprocess.run(
            [exe, '-v', 'quiet', '-show_entries', 'format=duration',
             '-of', 'csv=p=0', str(path)],
            capture_output=True, text=True, timeout=20)
        return round(float(out.stdout.strip())), True
    except Exception:
        return None, True


def mac_free_gb():
    st = os.statvfs(HOME)
    return round(st.f_bavail * st.f_frsize / 1e9, 1)


# ── device access (pymobiledevice3 9.x — lockdown entry points are async) ─

async def connect_lockdown():
    from pymobiledevice3.lockdown import create_using_usbmux
    return await create_using_usbmux()


def afc_service(ld):
    from pymobiledevice3.services.afc import AfcService
    return AfcService(ld)


def stat_mtime_epoch(st):
    m = st.get('st_mtime')
    if isinstance(m, datetime):
        return int(m.replace(tzinfo=m.tzinfo or timezone.utc).timestamp())
    return int(m or 0)


async def afc_walk_files(afc, root='/DCIM'):
    """Return ((path, size, mtime_epoch) list, error count) for every regular
    file under root. errors > 0 means the walk may be PARTIAL (USB hiccup) —
    callers must not treat a partial walk as the full truth of the phone."""
    files = []
    errors = 0
    stack = [root]
    while stack:
        d = stack.pop()
        try:
            names = await afc.listdir(d)
        except Exception:
            errors += 1
            continue
        for name in names:
            p = f'{d}/{name}'
            try:
                st = await afc.stat(p)
            except Exception:
                errors += 1
                continue
            if 'S_IFDIR' in str(st.get('st_ifmt')):
                stack.append(p)
            else:
                files.append((p, int(st.get('st_size') or 0), stat_mtime_epoch(st)))
    return files, errors


# ── info ──────────────────────────────────────────────────────────────────

def cmd_info(_args):
    asyncio.run(_info_async())


async def _info_async():
    out = {'mac_free_gb': mac_free_gb(), 'connected': False}
    try:
        ld = await connect_lockdown()
    except Exception as e:
        out['reason'] = type(e).__name__
        print(json.dumps(out))
        return
    try:
        info = await ld.get_value() or {}
        disk = await ld.get_value(domain='com.apple.disk_usage') or {}
        # Battery is a separate domain and not every iOS version answers it.
        # Absent keys stay absent — the panel greys the row rather than
        # inventing a reading.
        try:
            batt = await ld.get_value(domain='com.apple.mobile.battery') or {}
        except Exception:
            batt = {}
        gb = lambda v: round(v / 1e9, 1) if isinstance(v, (int, float)) else None
        # AmountDataAvailable = truly free (Finder's number); TotalDataAvailable
        # inflates it with purgeable space iOS could reclaim
        avail = disk.get('AmountDataAvailable')
        if avail is None:
            avail = disk.get('TotalDataAvailable')
        photos = gb(disk.get('PhotoUsage') or disk.get('CameraUsage'))
        # Where the figure came from, because "0 GB" from the device and
        # "0 GB" because nothing could measure it mean different things and a
        # bare number cannot tell them apart.
        photos_source = 'lockdown' if photos else None
        # iOS 26 dropped PhotoUsage and leaves a residual CameraUsage that
        # rounds to 0.0 GB — treat anything falsy as unknown and fall back to
        # the last DCIM walk; if that is missing too, report nothing.
        if not photos:
            try:
                photos = json.loads(STATE.read_text()).get('pull', {}).get('dcim_gb')
                photos_source = 'dcim_walk' if photos is not None else None
            except Exception:
                photos = None
        out.update({
            'connected': True,
            'name': info.get('DeviceName', 'iPhone'),
            'model': info.get('ProductType', ''),
            'ios': info.get('ProductVersion', ''),
            'total_gb': gb(disk.get('TotalDiskCapacity')),
            'free_gb': gb(avail),
            'photos_gb': photos,
            'photos_source': photos_source,
        })
        if isinstance(batt.get('BatteryCurrentCapacity'), (int, float)):
            out['battery_percent'] = int(batt['BatteryCurrentCapacity'])
        if 'BatteryIsCharging' in batt:
            out['battery_charging'] = bool(batt['BatteryIsCharging'])
        if 'ExternalConnected' in batt:
            out['battery_plugged'] = bool(batt['ExternalConnected'])
        update_state(device={'name': out['name'], 'ios': out['ios'],
                             'free_gb': out['free_gb'], 'total_gb': out['total_gb']})
    except Exception as e:
        out['reason'] = f'{type(e).__name__}: {e}'
    print(json.dumps(out))


# ── index (Mac photo index) ───────────────────────────────────────────────

def index_roots():
    roots = [HOME / 'Pictures']
    return [r for r in roots if r.exists()]


def load_jsonl(path):
    rows = []
    if path.exists():
        for line in path.read_text().splitlines():
            if line.strip():
                try:
                    rows.append(json.loads(line))
                except Exception:
                    pass
    return rows


def cmd_index(_args):
    op = 'index'
    Image, np = load_imaging()
    old = {r['path']: r for r in load_jsonl(MAC_INDEX)}
    files = []
    skip_parts = {'.photoslibrary'}  # Photos library needs Full Disk Access — v1 skips it
    # pipeline-managed mirrors must NOT feed the index: indexing our own backup
    # output would flag every phone photo on_mac (pre-checked for removal) on
    # the next scan — the whole-roll backup is deliberately copy-only
    skip_dirs = {BACKUP_ROOT, RESTORE_ROOT}
    try:
        custom_dest = (DATA_DIR / 'backup-dest').read_text().strip()
        if custom_dest:
            skip_dirs.add(Path(custom_dest))
    except OSError:
        pass
    for root in index_roots():
        for dirpath, dirnames, filenames in os.walk(root):
            dirnames[:] = [d for d in dirnames
                           if not any(d.endswith(s) for s in skip_parts)
                           and Path(dirpath) / d not in skip_dirs]
            for name in filenames:
                p = Path(dirpath) / name
                if p.suffix.lower() in IMAGE_EXTS | VIDEO_EXTS:
                    files.append(p)
    total = len(files)
    progress(op, 'hashing', 0, total)
    THUMBS_DIR.mkdir(parents=True, exist_ok=True)
    rows, reused = [], 0
    for i, p in enumerate(files):
        try:
            st = p.stat()
        except OSError:
            continue
        key = str(p)
        prev = old.get(key)
        if prev and prev.get('size') == st.st_size and prev.get('mtime') == int(st.st_mtime):
            row = prev
            reused += 1
        else:
            row = {'path': key, 'size': st.st_size, 'mtime': int(st.st_mtime),
                   'sha256': sha256_file(p)}
            if p.suffix.lower() in IMAGE_EXTS:
                res = analyze_image(p, Image, np)
                if res:
                    row['dhash'] = res[0]
        rows.append(row)
        if p.suffix.lower() in IMAGE_EXTS | VIDEO_EXTS:  # thumbs share the content-hash cache with phone items
            tp = THUMBS_DIR / f"{row['sha256'][:12]}.jpg"
            if not tp.exists():
                make_media_thumb(p, tp, Image)
        if i % 50 == 0:
            progress(op, 'hashing', i, total, note=f'{reused} unchanged reused')
    MAC_INDEX.write_text(''.join(json.dumps(r) + '\n' for r in rows))
    progress(op, 'done', total, total, status='done',
             extra={'indexed': len(rows), 'reused': reused})
    _note_mac_index(rows)


# ── pull (incremental camera roll) ────────────────────────────────────────

def cmd_pull(_args):
    asyncio.run(_pull_async())


async def _pull_async():
    op = 'pull'
    try:
        ld = await connect_lockdown()
        afc = afc_service(ld)
    except Exception as e:
        fail(op, 'connect', f'No device: {e}')
    manifest = {r['path']: r for r in load_jsonl(MANIFEST)}
    progress(op, 'listing')
    phone_files, walk_errors = await afc_walk_files(afc)
    new = [(p, size, mt) for p, size, mt in phone_files
           if p not in manifest or manifest[p].get('size') != size]
    total_bytes = sum(size for _, size, _ in new)
    if total_bytes / 1e9 > mac_free_gb() - 5:
        fail(op, 'preflight',
             f'Need {total_bytes / 1e9:.1f} GB staged but only {mac_free_gb()} GB free on Mac')
    # reconcile: manifest rows for files no longer on the phone (deleted via
    # Photos, outside this pipeline) would ghost into every rescan with a dead
    # phone path. Only a clean walk is the full truth — never prune from a
    # partial one.
    ghosts = []
    if not walk_errors:
        phone_paths = {p for p, _, _ in phone_files}
        # wireless/… rows come from the daemon's /api/media ingest (Linggen
        # Mobile), not this USB walk — only AFC paths (/DCIM/…) can ghost
        ghosts = [p for p in manifest if p not in phone_paths and p.startswith('/')]
        for p in ghosts:
            r = manifest.pop(p)
            if r.get('staged'):
                (STAGING_DIR / r['staged']).unlink(missing_ok=True)
        # flag ids are path-derived (see cmd_scan) so ghosts map straight to them
        _prune_flags({hashlib.sha256(p.encode()).hexdigest()[:12] for p in ghosts})
    STAGING_DIR.mkdir(parents=True, exist_ok=True)
    progress(op, 'pulling', 0, len(new),
             extra={'unchanged': len(phone_files) - len(new), 'bytes': total_bytes})
    pulled = 0
    with open(MANIFEST, 'a') as mf:
        for i, (p, size, mt) in enumerate(new):
            rel = p.lstrip('/')
            dest = STAGING_DIR / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            try:
                await afc.pull(p, str(dest), progress_bar=False)
                os.utime(dest, (mt, mt))
            except Exception as e:
                progress(op, 'pulling', i, len(new), note=f'skip {p}: {e}')
                continue
            row = {'path': p, 'size': size, 'mtime': mt,
                   'sha256': sha256_file(dest), 'staged': rel}
            manifest[p] = row
            mf.write(json.dumps(row) + '\n')
            pulled += 1
            if i % 10 == 0:
                progress(op, 'pulling', i, len(new))
    # compact the manifest (drop superseded lines from re-pulls)
    MANIFEST.write_text(''.join(json.dumps(r) + '\n' for r in manifest.values()))
    progress(op, 'done', len(new), len(new), status='done',
             extra={'pulled': pulled, 'unchanged': len(phone_files) - len(new),
                    'ghosts': len(ghosts)})
    update_state(pull={'pulled': pulled, 'phone_files': len(phone_files),
                       'ghosts': len(ghosts),
                       'dcim_gb': round(sum(s for _, s, _ in phone_files) / 1e9, 1),
                       'at': datetime.now().isoformat(timespec='seconds')})


# ── scan (analyze staged files) ───────────────────────────────────────────

def is_screenshot(path, has_dhash):
    return path.suffix.lower() == '.png' and has_dhash


def is_media(name):
    return Path(name).suffix.lower() in IMAGE_EXTS | VIDEO_EXTS


def photo_items(rows):
    """The manifest as photos: [(main row, [the rows of its other parts])]. One photo
    is one item, whatever it is made of. Over Wi-Fi the phone names each part
    (`wireless/<id>#movie`); over the cable a Live Photo's MOV and an edit's .AAE
    share the picture's folder and stem. The page's twin: scripts/photo-items.js;
    tests/fixtures/photo-items.json holds the two to one answer."""
    rows = list({r['path']: r for r in rows if r.get('staged')}.values())  # a later row replaces an earlier
    rank = lambda r: ('#' in r['path'], r_ext(r) not in IMAGE_EXTS, r_ext(r) not in VIDEO_EXTS)
    groups = {}
    for r in rows:
        if r['path'].startswith('wireless/'):
            key = r['path'].split('#')[0]
        elif r_ext(r) in VIDEO_EXTS | {'.aae'} | IMAGE_EXTS:
            key = str(Path(r['path']).with_suffix('')).lower()
        else:
            key = r['path']
        groups.setdefault(key, []).append(r)
    out = []
    for group in groups.values():
        main = min(group, key=rank)
        rest = [r for r in group if r is not main]
        if not main['path'].startswith('wireless/'):
            # only a MOV or a recipe is part of a cable picture; two pictures of one stem are two items
            alone = [r for r in rest if r_ext(r) not in {'.mov', '.aae'}]
            out += [(r, []) for r in alone]
            rest = [r for r in rest if r not in alone]
        out.append((main, rest))
    return out


def r_ext(row):
    return Path(row['staged']).suffix.lower()


def part_of(row):
    return {k: row[k] for k in ('path', 'staged', 'sha256', 'size')}


def photo_of(f):
    """Which photo a file from the phone belongs to and as what, for its archive
    row; a cable file says neither. As the engine writes it: media.rs `ensure_archived`."""
    wire = f.get('phone_path') or f['path']
    if not wire.startswith('wireless/'):
        return {}
    photo, _, role = wire[len('wireless/'):].partition('#')
    return {'photo': photo, 'role': role or 'current'}


def files_of(item):
    """Every file of an item, the picture first."""
    return [item, *item.get('parts', [])]


def cmd_scan(_args):
    op = 'scan'
    Image, np = load_imaging()
    rows = [r for r in load_jsonl(MANIFEST) if (STAGING_DIR / r.get('staged', '')).exists()]
    if not rows:
        fail(op, 'load', 'Nothing staged — run pull first')
    mac_by_sha = {}
    mac_dhashes = []
    for r in load_jsonl(MAC_INDEX):
        mac_by_sha[r['sha256']] = r['path']
        if 'dhash' in r:
            mac_dhashes.append((r['dhash'], r['path']))
    THUMBS_DIR.mkdir(parents=True, exist_ok=True)
    photos = [(r, parts) for r, parts in photo_items(rows) if is_media(r['staged'])]

    items, by_sha, dhash_list = [], {}, []
    total = len(photos)
    progress(op, 'analyzing', 0, total)
    for i, (r, parts) in enumerate(photos):
        staged = STAGING_DIR / r['staged']
        ext = staged.suffix.lower()
        # id is per-FILE (path-derived): byte-identical copies must stay
        # distinct so dupe groups can keep one and remove the others
        iid = hashlib.sha256(r['path'].encode()).hexdigest()[:12]
        thumb_key = r['sha256'][:12]  # thumbs dedupe by content
        item = {'id': iid, 'phone_path': r['path'], 'staged': r['staged'],
                'size': r['size'] + sum(p['size'] for p in parts), 'mtime': r['mtime'], 'sha256': r['sha256'],
                'kind': 'video' if ext in VIDEO_EXTS else 'image', 'flags': []}
        if parts:
            item['parts'] = [part_of(p) for p in parts]
        shas = [r['sha256'], *(p['sha256'] for p in parts if is_media(p['staged']))]
        if ext in IMAGE_EXTS:
            res = analyze_image(staged, Image, np)
            if res:
                item['dhash'], item['blur'], item['luma'], item['mp'] = res
                dhash_list.append((res[0], iid))
                if item['luma'] < DARK_LUMA:
                    item['flags'].append('dark')
                if is_screenshot(staged, True):
                    item['flags'].append('screenshot')
            thumb_path = THUMBS_DIR / f'{thumb_key}.jpg'
            if thumb_path.exists() or make_thumb(staged, thumb_path, Image):
                item['thumb'] = f'{thumb_key}.jpg'
        elif ext in VIDEO_EXTS:
            dur, _ = ffprobe(staged)
            if dur is not None:
                item['duration'] = dur
            if r['size'] >= LARGE_VIDEO_BYTES:
                item['flags'].append('large_video')
            thumb_path = THUMBS_DIR / f'{thumb_key}.jpg'
            if thumb_path.exists() or make_video_poster(staged, thumb_path):
                item['thumb'] = f'{thumb_key}.jpg'
        by_sha.setdefault(tuple(sorted(shas)), []).append(iid)  # a copy is equal in every part
        if all(sha in mac_by_sha for sha in shas):
            item['flags'].append('on_mac')
            item['mac_path'] = mac_by_sha[r['sha256']]
        items.append(item)
        if i % 25 == 0:
            progress(op, 'analyzing', i, total)

    progress(op, 'grouping', total, total)
    id_map = {it['id']: it for it in items}
    # exact-dupe groups
    groups = []
    for sha, ids in by_sha.items():
        if len(ids) > 1:
            groups.append({'kind': 'exact', 'ids': ids})
    # near-dupe groups (dHash union-find), skipping exact-dupe members
    exact_members = {i for g in groups for i in g['ids']}
    parent = {}

    def find(x):
        while parent.get(x, x) != x:
            parent[x] = parent.get(parent[x], parent[x])
            x = parent[x]
        return x

    def union(a, b):
        parent[find(a)] = find(b)

    candidates = [(h, i) for h, i in dhash_list if i not in exact_members]
    for a in range(len(candidates)):
        for b in range(a + 1, len(candidates)):
            if hamming(candidates[a][0], candidates[b][0]) <= NEAR_DUPE_DISTANCE:
                union(candidates[a][1], candidates[b][1])
    near = {}
    for _, iid in candidates:
        near.setdefault(find(iid), []).append(iid)
    groups += [{'kind': 'near', 'ids': ids} for ids in near.values() if len(ids) > 1]
    # pick keep-best per group: the one made of most, then resolution, then sharpness
    for g in groups:
        best = max(g['ids'], key=lambda i: (len(id_map[i].get('parts', [])), id_map[i].get('mp', 0), id_map[i].get('blur', 0)))
        g['keep'] = best
        for iid in g['ids']:
            if iid != best and 'dupe' not in id_map[iid]['flags']:
                id_map[iid]['flags'].append('dupe')
    # "probably on Mac" — visual match only, never pre-checked
    for h, iid in dhash_list:
        it = id_map[iid]
        if 'on_mac' in it['flags']:
            continue
        for mh, mpath in mac_dhashes:
            if hamming(h, mh) <= NEAR_DUPE_DISTANCE:
                it['flags'].append('probably_on_mac')
                it['mac_path'] = mpath
                break
    # blur flag last; dark shots are excluded (zero-variance black frames are
    # "dark", not "blurry") and screenshots are judged by their own category
    for it in id_map.values():
        if (it.get('blur') is not None and it['blur'] < BLUR_DEFAULT
                and 'screenshot' not in it['flags'] and 'dark' not in it['flags']):
            it['flags'].append('blurry')

    # group keepers are usually unflagged but the review UI must render them
    group_members = {i for g in groups for i in g['ids']}
    flagged = [it for it in id_map.values() if it['flags'] or it['id'] in group_members]
    out = {'generated': datetime.now().isoformat(timespec='seconds'),
           'scanned': len(rows), 'flagged': len(flagged),
           'blur_default': BLUR_DEFAULT, 'items': flagged, 'groups': groups}
    write_json(FLAGS, out)
    progress(op, 'done', total, total, status='done',
             extra={'flagged': len(flagged), 'groups': len(groups)})
    update_state(scan={'scanned': len(rows), 'flagged': len(flagged),
                       'at': datetime.now().isoformat(timespec='seconds')})
    witness_archive()


# ── backup (copy + verify) ────────────────────────────────────────────────

def build_id_map(manifest_rows=None):
    """id -> item for EVERY staged photo: the scan's flag records plus
    synthesized rows for whatever the flags don't carry. The UI sends ids for
    unflagged files too (the All view, the backup work-list), so both the
    backup and remove legs resolve against this. What an item is made of comes
    from the manifest (photo_items), never from an earlier scan."""
    flags = json.loads(FLAGS.read_text()) if FLAGS.exists() else {'items': []}
    id_map = {it['id']: it for it in flags['items']}
    rows = load_jsonl(MANIFEST) if manifest_rows is None else manifest_rows
    for r, parts in photo_items(rows):
        if not is_media(r['staged']):
            continue
        iid = hashlib.sha256(r['path'].encode()).hexdigest()[:12]
        known = id_map.get(iid) or {'mtime': r.get('mtime') or 0, 'thumb': f"{r['sha256'][:12]}.jpg"}
        id_map[iid] = {**known, 'id': iid, 'phone_path': r['path'], 'staged': r['staged'], 'sha256': r['sha256'],
                       'size': r['size'] + sum(p['size'] for p in parts), 'parts': [part_of(p) for p in parts]}
    return id_map


def load_selection(path):
    ids = list(dict.fromkeys(json.loads(Path(path).read_text())['ids']))  # once each, in the order chosen
    id_map = build_id_map()
    missing = set(ids) - set(id_map)
    if missing:
        raise ValueError(f'{len(missing)} selected ids are not staged on this Mac')
    return [id_map[i] for i in ids]


def archive_name(staged):
    """The name a staged file is archived under. One that came over Wi-Fi is staged as
    `<sha12>-<name>`, the name the engine gave it (server/api/media.rs `finalize_ingest`)."""
    name = Path(staged).name
    return re.sub(r'^[0-9a-f]{12}-', '', name) if staged.startswith('wireless/') else name


def backup_places(files, have, folder, root):
    """Where each file of one photo goes: beside a part of it already under `root`,
    under that file's stem; else in `folder` under its own name. All take one free
    number together (`IMG_1-1.HEIC`, `IMG_1-1.MOV`); no file is ever written over.
    The engine's twin: server/api/media.rs `destinations`."""
    names = [archive_name(f['staged']) for f in files]
    stem = Path(names[0]).stem
    tails = [n[len(stem):] if n.startswith(stem) else f'-{n}' for n in names]
    for f, tail in zip(files, tails):
        there = have.get(f['sha256'])
        if there and Path(there).parent.is_dir() and root in Path(there).parents:
            folder, name = Path(there).parent, Path(there).name
            stem = name[:-len(tail)] if name.endswith(tail) else Path(there).stem
            break
    todo = [(f, tail) for f, tail in zip(files, tails) if f['sha256'] not in have]
    n = 0
    while True:
        numbered = f'{stem}-{n}' if n else stem
        places = [(f, folder / f'{numbered}{tail}') for f, tail in todo]
        if all(not p.exists() or sha256_file(p) == f['sha256'] for f, p in places):
            return places
        n += 1


def copy_verified(f, dest):
    try:
        dest.parent.mkdir(parents=True, exist_ok=True)
        copied = not dest.exists()
        if copied:
            shutil.copy2(STAGING_DIR / f['staged'], dest)
        if sha256_file(dest) == f['sha256']:
            return True
        if copied:
            dest.unlink()  # a broken copy must not stand in the archive; a file that was there is never touched
    except Exception:
        pass
    return False


def cmd_backup(args):
    """Copy every selected item to the chosen archive root (Mac folder or
    external volume) and hash-verify each copy. Copy-only — it never deletes
    from the phone. The UI decides the work-list; whole-roll is just a
    selection of everything not archived yet."""
    op = 'backup'
    try:
        items = load_selection(args.selection)
    except Exception as e:
        fail(op, 'load', e)
    if not items:
        fail(op, 'load', 'nothing selected — check items or run a scan first')
    root = Path(args.dest) if getattr(args, 'dest', None) else BACKUP_ROOT
    need_gb = sum(it['size'] for it in items) / 1e9
    try:
        free_gb = shutil.disk_usage(root.parent if not root.exists() else root).free / 1e9
    except Exception as e:
        fail(op, 'preflight', f'Cannot reach {root}: {e}')
    if need_gb > free_gb - 5:
        fail(op, 'preflight', f'Backup needs {need_gb:.1f} GB but only {free_gb:.1f} GB free at {root}')
    dest_root = root / datetime.now().strftime('%Y-%m-%d')
    progress(op, 'copying', 0, len(items))
    verified, failed = [], []
    now = datetime.now().isoformat(timespec='seconds')
    have = _backed_up()
    with open(DATA_DIR / 'archive.jsonl', 'a') as ledger:
        for i, it in enumerate(items):
            d = datetime.fromtimestamp(it['mtime'] or 0)
            ok = True
            for f, dest in backup_places(files_of(it), have, dest_root / f'{d.year:04d}' / f'{d.month:02d}', root):
                if f['sha256'] in have:  # the same bytes twice in one photo
                    continue
                if not copy_verified(f, dest):
                    ok = False
                    continue
                # archive ledger: one row per file, every row a hash-verified copy.
                # Backed up is all of a photo's files, never one row.
                size = (STAGING_DIR / f['staged']).stat().st_size
                ledger.write(json.dumps({'sha256': f['sha256'], 'dest': str(dest), 'size': size, 'at': now,
                                         **photo_of(f)}) + '\n')
                have[f['sha256']] = str(dest)
            (verified if ok else failed).append(it['id'])
            if i % 10 == 0:
                progress(op, 'copying', i, len(items))
    write_json(DATA_DIR / 'verified.json',
               {'ids': verified, 'failed': failed, 'dest': str(dest_root),
                'at': datetime.now().isoformat(timespec='seconds')})
    log_backup('phone_mac', dest_root, len(verified),
               sum(it['size'] for it in items if it['id'] in set(verified)),
               'done' if not failed else 'failed',
               '' if not failed else f'{len(failed)} items failed to verify')
    progress(op, 'done', len(items), len(items), status='done',
             extra={'verified': len(verified), 'failed': len(failed), 'dest': str(dest_root)})
    update_state(backup={'verified': len(verified), 'failed': len(failed),
                         'dest': str(dest_root), 'at': datetime.now().isoformat(timespec='seconds')})


# ── remove (verified set only) ────────────────────────────────────────────

def cmd_remove(args):
    asyncio.run(_remove_async(args))


async def _remove_async(args):
    op = 'remove'
    if not args.confirm:
        fail(op, 'confirm', 'remove requires --confirm')
    trash_mode = getattr(args, 'trash', False)
    if trash_mode:
        # cleanup mode: ids come straight from the selection; the staged copy
        # moves into the restore area (recoverable for TRASH_TTL_DAYS)
        ids = json.loads((DATA_DIR / 'selection.json').read_text())['ids']
    else:
        # offload mode: only backup-verified ids; the archive copy is the record
        ids = json.loads((DATA_DIR / 'verified.json').read_text())['ids']
    manifest = {r['path']: r for r in load_jsonl(MANIFEST)}
    id_map = build_id_map(list(manifest.values()))
    items = [id_map[i] for i in ids if i in id_map]
    try:
        ld = await connect_lockdown()
        afc = afc_service(ld)
    except Exception as e:
        fail(op, 'connect', f'No device: {e}')
    progress(op, 'removing', 0, len(items))
    removed, errors, sidecars = [], [], 0
    for i, it in enumerate(items):
        paths = [f.get('phone_path') or f['path'] for f in files_of(it)]
        recipes = [p for p in paths if p.lower().endswith('.aae')]
        try:
            for p in paths:
                if p not in recipes:
                    await afc.rm(p)
            removed.append(it['id'])
        except Exception as e:
            errors.append({'id': it['id'], 'error': str(e)})
            continue
        # iOS leaves an edit's recipe orphaned when the photo is deleted; best-effort:
        # an orphan recipe must never fail the item
        for p in recipes:
            try:
                await afc.rm(p)
            except Exception:
                pass
            sidecars += 1
        if i % 10 == 0:
            progress(op, 'removing', i, len(items))
    # permanent removal history — powers the "Removed" tab. Recovery target:
    # trash rows expire after TRASH_TTL_DAYS; archive (backup) rows never do.
    # items archived whole skip the trash: keeping a second
    # 30-day copy of already-backed-up content would double the disk cost —
    # their Removed row links straight to the archive copy instead
    archived = _backed_up()
    with open(DATA_DIR / 'removals.jsonl', 'a') as rf:
        now = datetime.now()
        expires = (now + timedelta(days=TRASH_TTL_DAYS)).isoformat(timespec='seconds')
        for iid in removed:
            it = id_map[iid]
            row = {'at': now.isoformat(timespec='seconds'), 'name': Path(it['staged']).name,
                   'phone_path': it['phone_path'], 'size': it['size'],
                   'sha256': it['sha256'], 'thumb': it.get('thumb', '')}
            if all(f['sha256'] in archived for f in files_of(it)):
                row['backup'] = archived[it['sha256']]
            else:
                row['trash'], *row['trash_parts'] = _move_to_trash(it)
                row['expires'] = expires
            rf.write(json.dumps(row) + '\n')
    freed_gb = round(sum(id_map[i]['size'] for i in removed) / 1e9, 1)
    icloud_suspected = len(errors) > 0 and len(removed) == 0
    result = {'removed': len(removed), 'errors': len(errors), 'freed_gb': freed_gb,
              'icloud_suspected': icloud_suspected,
              'sidecars': sidecars,
              'error_samples': [e['error'] for e in errors[:3]]}
    # drop removed files from staging + manifest so re-runs stay truthful
    for iid in removed:
        it = id_map[iid]
        for f in files_of(it):
            manifest.pop(f.get('phone_path') or f['path'], None)
            (STAGING_DIR / f['staged']).unlink(missing_ok=True)
    MANIFEST.write_text(''.join(json.dumps(r) + '\n' for r in manifest.values()))
    _prune_flags(set(removed))
    write_json(DATA_DIR / 'remove-result.json', result)
    progress(op, 'done', len(items), len(items), status='done', extra=result)
    update_state(remove={**result, 'at': datetime.now().isoformat(timespec='seconds')})


def _prune_flags(removed_ids):
    """Drop removed ids from flags.json so the review grid stays truthful even
    before the next rescan. Mirrors the scan's inclusion rule: an item stays
    only if it still has flags OR belongs to a surviving group (>=2 members);
    groups that fall below 2 members dissolve and their keeps drop out."""
    if not removed_ids or not FLAGS.exists():
        return
    flags = json.loads(FLAGS.read_text())
    groups = []
    for g in flags.get('groups', []):
        g['ids'] = [i for i in g['ids'] if i not in removed_ids]
        if len(g['ids']) > 1:
            if g.get('keep') in removed_ids:
                g['keep'] = g['ids'][0]
            groups.append(g)
    group_members = {i for g in groups for i in g['ids']}
    items = [it for it in flags['items']
             if it['id'] not in removed_ids and (it['flags'] or it['id'] in group_members)]
    flags['items'] = items
    flags['groups'] = groups
    flags['flagged'] = len(items)
    write_json(FLAGS, flags)


def _is_gone(dest):
    """Looked for and not there. A disk that is not plugged in still holds its
    copies. The engine's twin: server/api/media.rs `is_gone`."""
    parts = Path(dest).parts
    if parts[:2] == ('/', 'Volumes') and not Path(*parts[:3]).exists():
        return False
    return not Path(dest).exists()


def _backed_up():
    """sha → its archive copy, for the copies still there: a person may empty the
    backup folder in Finder, and a photo is never dropped on a row's word."""
    return {r['sha256']: r['dest'] for r in load_jsonl(DATA_DIR / 'archive.jsonl')
            if not _is_gone(r['dest'])}


def _move_to_trash(it):
    """Move an item's staged files into the restore area, mirroring the staging
    layout. Returns their places there, the picture's first."""
    places = []
    for f in files_of(it):
        src, dest = STAGING_DIR / f['staged'], TRASH_DIR / f['staged']
        dest.parent.mkdir(parents=True, exist_ok=True)
        if src.exists():
            shutil.move(str(src), str(dest))
        places.append(str(dest))
    return places


# ── purge / restore (the restore-area lifecycle) ──────────────────────────

def _rewrite_removals(rows):
    tmp = DATA_DIR / 'removals.jsonl.tmp'
    tmp.write_text(''.join(json.dumps(r) + '\n' for r in rows))
    os.replace(tmp, DATA_DIR / 'removals.jsonl')


def _trash_parts(row):
    """The other files of a removed photo. Rows from before `trash_parts` had only
    a Live Photo's MOV, named after the picture."""
    p = Path(row['trash'])
    mov = p.with_suffix('.MOV')
    return [Path(x) for x in row['trash_parts']] if 'trash_parts' in row else [mov] if mov != p else []


def cmd_purge(args):
    """Delete restore-area files past their expiry (or all with --all).
    Rows stay in removals.jsonl as history with trash cleared."""
    rows = load_jsonl(DATA_DIR / 'removals.jsonl')
    now = datetime.now().isoformat(timespec='seconds')
    purged, freed = 0, 0
    for r in rows:
        if not r.get('trash'):
            continue
        if not args.all and r.get('expires', '') > now:
            continue
        p = Path(r['trash'])
        for f in (p, *_trash_parts(r)):
            if f.exists():
                freed += f.stat().st_size
                f.unlink()
        r['trash'] = ''
        purged += 1
    _rewrite_removals(rows)
    dropped, cache_freed = _sweep_render_cache(rows)
    print(json.dumps({'purged': purged, 'freed_gb': round(freed / 1e9, 2),
                      'cache_dropped': dropped,
                      'cache_freed_gb': round(cache_freed / 1e9, 2)}))


def _sweep_render_cache(removal_rows):
    """Drop previews and thumbs whose hash nothing references any more.

    Both caches are keyed `<sha12>.jpg` and rebuilt on demand (the page's
    ensurePreview guards with `[ -f ]`, scan re-thumbs), so a wrong drop costs
    one re-conversion — never data. Referenced means: a staged phone row, the
    Mac browse index, the backup ledger, or a removal still restorable from
    the trash area (its preview is wanted back on restore). Runs after the
    trash sweep so rows that just lost their restore copy release theirs too.
    `vid_*` play-links are the page's own lifecycle (wiped on every open)."""
    live = set()
    for path in (MANIFEST, MAC_INDEX, DATA_DIR / 'archive.jsonl'):
        for r in load_jsonl(path):
            sha = r.get('sha256')
            if sha:
                live.add(sha[:12])
    for r in removal_rows:
        if r.get('trash') and r.get('sha256'):
            live.add(r['sha256'][:12])
    dropped, freed = 0, 0
    for d in (PREVIEWS_DIR, THUMBS_DIR):
        if not d.is_dir():
            continue
        for f in d.iterdir():
            if f.name.startswith(('vid_', '.')) or not f.is_file():
                continue
            if f.stem[:12] in live:
                continue
            freed += f.stat().st_size
            f.unlink(missing_ok=True)
            dropped += 1
    return dropped, freed


def cmd_restore(args):
    """Move one file out of the restore area to ~/Pictures/iPhone Restored."""
    rows = load_jsonl(DATA_DIR / 'removals.jsonl')
    row = next((r for r in rows if r.get('sha256') == args.sha and r.get('trash')), None)
    if not row:
        print(json.dumps({'error': 'not in the restore area (expired or already restored)'}))
        return
    src = Path(row['trash'])
    if not src.exists():
        row['trash'] = ''
        _rewrite_removals(rows)
        print(json.dumps({'error': 'restore copy is missing — it may have been purged'}))
        return
    RESTORE_ROOT.mkdir(parents=True, exist_ok=True)
    dest = RESTORE_ROOT / src.name
    n = 1
    while dest.exists():
        dest = RESTORE_ROOT / f'{src.stem} {n}{src.suffix}'
        n += 1
    shutil.move(str(src), str(dest))
    for part in _trash_parts(row):  # the rest of the photo travels along
        if part.exists():
            tail = part.name[len(src.stem):] if part.name.startswith(src.stem) else f'-{part.name}'
            to = dest.parent / f'{dest.stem}{tail}'
            shutil.move(str(part), str(to if not to.exists() else dest.parent / f'{dest.stem}-{part.name}'))
    row['trash'] = ''
    row['restored'] = str(dest)
    _rewrite_removals(rows)
    print(json.dumps({'restored': str(dest)}))


# ── trash (Mac-side cleanup — recoverable, files go to the macOS Trash) ───

def _take_rows(path, field, going):
    """Take the rows naming `going` out of a ledger and return them. The file is
    replaced whole, so a kill leaves the old list or the new one."""
    rows = load_jsonl(path)
    taken = [r for r in rows if r.get(field) in going]
    if taken:
        tmp = Path(f'{path}.tmp')
        tmp.write_text(''.join(json.dumps(r) + '\n' for r in rows if r.get(field) not in going))
        os.replace(tmp, path)
    return taken


def _move_batch_to_trash(batch):
    """Finder takes the batch; what it leaves is moved by hand. Returns errors."""
    listing = ', '.join('POSIX file ' + json.dumps(p) for p in batch)
    try:
        subprocess.run(['osascript', '-e', f'tell application "Finder" to delete {{{listing}}}'],
                       check=True, capture_output=True, timeout=120)
        return []
    except Exception:
        pass
    errors = []
    for p in batch:  # Finder may have taken some of them before it failed
        if not Path(p).exists():
            continue
        try:
            dest = HOME / '.Trash' / Path(p).name
            n = 1
            while dest.exists():
                dest = HOME / '.Trash' / f'{Path(p).stem} {n}{Path(p).suffix}'
                n += 1
            shutil.move(p, dest)
        except Exception as e:
            errors.append({'path': p, 'error': str(e)})
    return errors


def _trash_paths(paths):
    """Move files to the macOS Trash, 50 at a time; recoverable, never a hard
    delete. Shared by cmd_trash and clean-local. Returns (trashed, errors).

    Each batch's rows leave the archive ledger and the Mac index BEFORE its
    files go, and the rows of files that stayed are put back. An archive row
    says "backed up": the phone's delete gate trusts it, and an index row checks
    a photo for removal as "on Mac". So a run killed at any point may forget a
    copy that is still there, never claim one that is gone."""
    trashed, errors = [], []
    ledgers = ((DATA_DIR / 'archive.jsonl', 'dest'), (MAC_INDEX, 'path'))
    for start in range(0, len(paths), 50):
        batch = paths[start:start + 50]
        taken = [(path, field, _take_rows(path, field, set(batch))) for path, field in ledgers]
        errors += _move_batch_to_trash(batch)
        stayed = {p for p in batch if Path(p).exists()}
        for path, field, rows in taken:
            back = [r for r in rows if r[field] in stayed]
            if back:
                with open(path, 'a') as f:
                    f.write(''.join(json.dumps(r) + '\n' for r in back))
        trashed += [p for p in batch if p not in stayed]
    _note_mac_index(load_jsonl(MAC_INDEX))
    return trashed, errors


def _note_mac_index(rows):
    update_state(mac_index={'files': len(rows),
                            'gb': round(sum(r['size'] for r in rows) / 1e9, 1),
                            'at': datetime.now().isoformat(timespec='seconds')})


def cmd_trash(args):
    sel = json.loads(Path(args.selection).read_text())
    trashed, errors = _trash_paths([p for p in sel.get('paths', []) if Path(p).exists()])
    print(json.dumps({'trashed': len(trashed), 'failed': len(errors), 'errors': errors[:5],
                      'freed_gb': round(sum(sel.get('sizes', {}).get(p, 0) for p in trashed) / 1e9, 2)}))


# ── external-disk backup (free space on the Mac) ─────────────────────────
#
# Two explicit steps, never one "move": backup-external COPIES the chosen
# sources to the disk (incremental, resumable, date-organized), clean-local
# then TRASHES the local copies whose disk copy is verified. The work-list
# is recomputed from ledgers every run — a failed 40-GB copy resumes where
# it stopped because "done" is what the disk proves, not what a plan said.

EXTERNAL_LEDGER = DATA_DIR / 'external.jsonl'   # Mac-native files on a disk
BACKUP_LOG = DATA_DIR / 'backup-log.jsonl'      # unified history, page-rendered
BACKUP_SCOPE = DATA_DIR / 'backup-scope.json'   # the user's source checklist


def log_backup(kind, dest, items, size, status, error=''):
    """One history row per finished run. Kinds: phone_mac, mac_disk, clean."""
    row = {'ts': datetime.now().isoformat(timespec='seconds'), 'kind': kind,
           'dest': str(dest), 'items': items, 'bytes': size, 'status': status}
    if error:
        row['error'] = str(error)[:300]
    with open(BACKUP_LOG, 'a') as f:
        f.write(json.dumps(row) + '\n')
    tell_perception(kind, items, size, status)
    if kind in ('phone_mac', 'mac_disk'):
        stamp_quest(status, items)


QUEST_SH = Path(__file__).resolve().parent.parent / 'quest.sh'


def witness_archive():
    """The phone's own Back up (POST /api/media/backup) is archived by the
    engine, with no Shifu script running; its record is archive.jsonl's `at`
    (local time, no zone). The scan the engine runs after a phone's uploads
    reads it and hands the newest to quest.sh, which never moves a done time
    back — so an old backup read again changes nothing."""
    newest, now = None, datetime.now(timezone.utc)
    for r in load_jsonl(DATA_DIR / 'archive.jsonl'):
        try:
            t = datetime.fromisoformat(str(r.get('at')).replace('Z', '+00:00')).astimezone(timezone.utc)
        except Exception:
            continue
        if t <= now and (newest is None or t > newest):  # a row from the future is no witness
            newest = t
    if newest is None:
        return
    try:
        subprocess.run(['bash', str(QUEST_SH), 'shifu-backup', newest.strftime('%Y-%m-%dT%H:%M:%SZ')],
                       timeout=10, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception:
        pass


def stamp_quest(status, items):
    """A finished backup that copied something is the quest fact other apps
    may count (scripts/quest.sh) — when, never what. Never raises: a quest
    note that can break a backup is worse than none."""
    if status != 'done' or not items:
        return
    try:
        subprocess.run(['bash', str(QUEST_SH), 'shifu-backup'], timeout=10,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception:
        pass


# The skill's own name: the engine takes an activity record only from the app it
# names, and only for a verb that skill declares in SKILL.md `activity-verbs`.
APP = 'apple-shifu'


def perception_record(kind, items, size):
    """The one-line fact a finished, non-empty run leaves in the Mac's activity
    log, as the body of POST /api/activity. Pure."""
    verb = 'clean' if kind == 'clean' else 'backup'
    gb = size / 1_000_000_000
    where = {'phone_mac': 'from the phone', 'mac_disk': 'to the external disk',
             'clean': 'from this Mac'}.get(kind, '')
    obj = f'{items} file{"" if items == 1 else "s"} ({gb:.1f} GB) {where}'.strip()
    return {'by': 'user', 'app': APP, 'verb': verb, 'object': obj}


def tell_perception(kind, items, size, status):
    """Tell the Mac's activity log what this run did, so its agents can perceive
    it (linggen/doc/perception-spec.md §3). This pane's History stays the
    detailed view; perception wants the one-line fact.

    Only finished, non-empty runs — a failed copy is not a change to the world,
    and a run that moved nothing is not news. Never raises: a log that can break
    a backup is worse than no log. A record the engine refuses (or no engine to
    take it) leaves one plain line on stderr, which media.sh keeps in op.log."""
    if status != 'done' or not items:
        return
    record = perception_record(kind, items, size)
    port = os.environ.get('LINGGEN_PORT', '9527')
    try:
        req = urllib.request.Request(
            f'http://127.0.0.1:{port}/api/activity', data=json.dumps(record).encode(),
            headers={'Content-Type': 'application/json'})
        urllib.request.urlopen(req, timeout=3).read()
    except urllib.error.HTTPError as e:
        try:
            why = json.loads(e.read().decode()).get('error') or f'HTTP {e.code}'
        except Exception:
            why = f'HTTP {e.code}'
        print(f"activity log refused the {record['verb']} record: {why}", file=sys.stderr)
    except Exception as e:
        print(f"activity log not told of the {record['verb']}: {e}", file=sys.stderr)


def _archive_local_rows():
    """archive.jsonl rows whose copy lives on THIS Mac, deduped by dest,
    file still present. Rows pointing at a disk are the external copies."""
    seen, out = set(), []
    for r in load_jsonl(DATA_DIR / 'archive.jsonl'):
        dest = r.get('dest', '')
        if not dest.startswith(str(HOME)) or dest in seen:
            continue
        seen.add(dest)
        if Path(dest).exists():
            out.append(r)
    return out


def _archive_untracked():
    """Files inside the archive with no ledger row of their own — the
    Live-Photo MOV siblings cmd_backup copies alongside a still without
    ledgering them. Hashed lazily at copy time (sha256 None here); once
    copied they get BOTH rows (local + disk) and stop being untracked."""
    known = {r.get('dest') for r in load_jsonl(DATA_DIR / 'archive.jsonl')}
    out = []
    if not BACKUP_ROOT.is_dir():
        return out
    for dirpath, _dirnames, filenames in os.walk(BACKUP_ROOT):
        for name in filenames:
            p = Path(dirpath) / name
            if str(p) in known or p.suffix.lower() not in IMAGE_EXTS | VIDEO_EXTS:
                continue
            try:
                st = p.stat()
            except OSError:
                continue
            out.append({'src': str(p), 'size': st.st_size, 'sha256': None,
                        'mtime': int(st.st_mtime), 'origin': 'archive'})
    return out


def _staged_rows():
    return [r for r in load_jsonl(MANIFEST)
            if r.get('staged') and (STAGING_DIR / r['staged']).exists()]


def _mac_folder(path):
    """Group key for a mac-index row: the first folder below an index root
    (or the root itself) — the granularity of the source checklist."""
    p = Path(path)
    for root in index_roots():
        try:
            rel = p.relative_to(root)
        except ValueError:
            continue
        return str(root / rel.parts[0]) if len(rel.parts) > 1 else str(root)
    return str(p.parent)


def cmd_backup_sources(_args):
    """What the To-disk dialog offers — every group sized, the user picks."""
    groups = []
    arch = _archive_local_rows()
    stray = _archive_untracked()
    groups.append({'key': 'archive', 'label': '~/Pictures/iPhone Backup (archive)',
                   'items': len(arch) + len(stray),
                   'bytes': sum(r.get('size', 0) for r in arch)
                   + sum(r['size'] for r in stray)})
    staged = _staged_rows()
    groups.append({'key': 'staging', 'label': 'iPhone staged copies',
                   'items': len(staged), 'bytes': sum(r.get('size', 0) for r in staged)})
    folders = {}
    for r in load_jsonl(MAC_INDEX):
        folders.setdefault(_mac_folder(r['path']), []).append(r)
    for folder in sorted(folders, key=lambda f: -sum(r['size'] for r in folders[f])):
        rows = folders[folder]
        groups.append({'key': f'mac:{folder}', 'label': folder.replace(str(HOME), '~'),
                       'items': len(rows), 'bytes': sum(r['size'] for r in rows)})
    print(json.dumps({'groups': groups}))


def _scope_items(keys, dedupe=True):
    """Uniform work rows for the chosen groups. `dedupe` keeps one row per
    content hash — right for COPYING (the same photo in staging and archive
    travels once), wrong for CLEANING (every local path whose content is on
    the disk should go, duplicates most of all)."""
    items = []
    for key in keys:
        if key == 'archive':
            for r in _archive_local_rows():
                p = Path(r['dest'])
                items.append({'src': str(p), 'size': r.get('size') or p.stat().st_size,
                              'sha256': r['sha256'], 'mtime': int(p.stat().st_mtime),
                              'origin': 'archive'})
            items.extend(_archive_untracked())
        elif key == 'staging':
            for r in _staged_rows():
                p = STAGING_DIR / r['staged']
                items.append({'src': str(p), 'size': r.get('size') or p.stat().st_size,
                              'sha256': r['sha256'],
                              'mtime': r.get('mtime') or int(p.stat().st_mtime),
                              'origin': 'staging'})
        elif key.startswith('mac:'):
            folder = key[4:]
            for r in load_jsonl(MAC_INDEX):
                if _mac_folder(r['path']) == folder:
                    items.append({'src': r['path'], 'size': r['size'],
                                  'sha256': r['sha256'], 'mtime': r.get('mtime') or 0,
                                  'origin': 'mac'})
    if not dedupe:
        return items
    seen, out = set(), []
    for it in items:
        if it['sha256'] and it['sha256'] in seen:
            continue
        if it['sha256']:
            seen.add(it['sha256'])
        out.append(it)  # unhashed rows can't dedupe here; the copy loop does
    return out


def _disk_done(dest_root):
    """Content hashes proven ON the disk: a ledger row whose file is present
    at the recorded size. Recomputed every run — this is the resume."""
    done = set()
    for r in load_jsonl(dest_root / '.linggen' / 'ledger.jsonl'):
        p = Path(r.get('dest', ''))
        try:
            if p.exists() and p.stat().st_size == r.get('size'):
                done.add(r['sha256'])
        except OSError:
            pass
    return done


def _scope_keys():
    return json.loads(BACKUP_SCOPE.read_text())['keys']


def cmd_backup_external(args):
    op = 'backup-external'
    dest_root = Path(args.dest)
    try:
        keys = _scope_keys()
    except Exception as e:
        fail(op, 'scope', f'no backup scope saved: {e}')
    items = _scope_items(keys)
    if not items:
        fail(op, 'plan', 'nothing in the chosen sources')
    try:
        dest_root.mkdir(parents=True, exist_ok=True)
        done = _disk_done(dest_root)
    except OSError as e:
        fail(op, 'preflight', f'Cannot reach {dest_root}: {e}')
    need = [it for it in items if it['sha256'] is None or it['sha256'] not in done]
    if not need:
        log_backup('mac_disk', dest_root, 0, 0, 'done')
        progress(op, 'done', 0, 0, status='done',
                 extra={'copied': 0, 'skipped': 0, 'failed': 0, 'dest': str(dest_root),
                        'note': 'everything already on the disk'})
        return
    need_bytes = sum(it['size'] for it in need)
    free = shutil.disk_usage(dest_root).free
    if need_bytes > free - 2e9:
        fail(op, 'preflight',
             f'needs {need_bytes / 1e9:.1f} GB but only {free / 1e9:.1f} GB free on the disk')
    progress(op, 'copying', 0, len(need),
             note=f'{len(items) - len(need)} already on the disk')
    copied, skipped, copied_bytes = 0, 0, 0
    now = datetime.now().isoformat(timespec='seconds')
    ledger_dir = dest_root / '.linggen'
    ledger_dir.mkdir(parents=True, exist_ok=True)
    try:
        with open(ledger_dir / 'ledger.jsonl', 'a') as disk_ledger, \
             open(DATA_DIR / 'archive.jsonl', 'a') as phone_ledger, \
             open(EXTERNAL_LEDGER, 'a') as mac_ledger:
            for i, it in enumerate(need):
                src = Path(it['src'])
                # Untracked archive files (Live-MOV siblings, snapshot-day
                # duplicates) arrive unhashed — hash now. Content already on
                # the disk is a SKIP, not a failure; a previously-untracked
                # file still earns its local ledger row so it stops being
                # rehashed on every run.
                sha = it['sha256'] or sha256_file(src)
                if sha in done:
                    if it['sha256'] is None and it['origin'] in ('archive', 'staging'):
                        phone_ledger.write(json.dumps({'sha256': sha, 'dest': it['src'],
                                                       'size': it['size'], 'at': now}) + '\n')
                    skipped += 1
                    if i % 25 == 0:
                        progress(op, 'copying', i, len(need),
                                 note=f'{skipped} duplicates skipped')
                    continue
                done.add(sha)
                d = datetime.fromtimestamp(it['mtime'] or 0)
                folder = dest_root / f'{d.year:04d}' / f'{d.year:04d}-{d.month:02d}'
                folder.mkdir(parents=True, exist_ok=True)
                dest = folder / src.name
                if dest.exists():  # same name, different content — uniquify by hash
                    dest = folder / f'{src.stem}-{sha[:8]}{src.suffix}'
                part = Path(str(dest) + '.part')
                try:
                    # copy → verify → rename: a crash leaves only a .part
                    # orphan the next run overwrites; verified files are done.
                    shutil.copy2(src, part)
                    ok = sha256_file(part) == sha
                    if ok:
                        os.replace(part, dest)
                except Exception:
                    ok = False
                finally:
                    part.unlink(missing_ok=True)
                if not ok:
                    continue
                row = {'sha256': sha, 'src': it['src'], 'dest': str(dest),
                       'size': it['size'], 'at': now}
                disk_ledger.write(json.dumps(row) + '\n')
                # Mac-side ledgers: phone-derived rows keep feeding the
                # "backed up" gate (the phone's delete safety); Mac-native
                # rows gate Clean on Mac.
                if it['origin'] in ('archive', 'staging'):
                    phone_ledger.write(json.dumps({'sha256': sha, 'dest': str(dest),
                                                   'size': it['size'], 'at': now}) + '\n')
                    if it['sha256'] is None:
                        # ...and a LOCAL row for the file itself, so it stops
                        # being untracked: next runs skip it by ledger, and
                        # Clean on Mac can free it like everything else.
                        phone_ledger.write(json.dumps({'sha256': sha, 'dest': it['src'],
                                                       'size': it['size'], 'at': now}) + '\n')
                else:
                    mac_ledger.write(json.dumps(row) + '\n')
                copied += 1
                copied_bytes += it['size']
                if i % 5 == 0:
                    progress(op, 'copying', i, len(need),
                             note=f'{copied_bytes / 1e9:.1f} of {need_bytes / 1e9:.1f} GB')
    except Exception as e:
        log_backup('mac_disk', dest_root, copied, copied_bytes, 'failed', e)
        fail(op, 'copying', e)
    failed = len(need) - copied - skipped
    log_backup('mac_disk', dest_root, copied, copied_bytes,
               'done' if not failed else 'failed',
               '' if not failed else f'{failed} of {len(need)} items failed to verify')
    progress(op, 'done', len(need), len(need), status='done',
             extra={'copied': copied, 'skipped': skipped, 'failed': failed,
                    'dest': str(dest_root)})
    update_state(external_backup={'copied': copied, 'skipped': skipped, 'failed': failed,
                                  'dest': str(dest_root), 'at': now})


def cmd_clean_local(args):
    """Trash the local copies of everything in the chosen sources that is
    verified on the disk. Staged iPhone copies are never cleaned — they
    mirror the phone, and the next sync would pull them straight back."""
    op = 'clean-local'
    dest_root = Path(args.dest)
    try:
        keys = [k for k in _scope_keys() if k != 'staging']
    except Exception as e:
        fail(op, 'scope', f'no backup scope saved: {e}')
    done = _disk_done(dest_root)
    if not done:
        fail(op, 'preflight',
             'no verified copies reachable — is the external disk connected?')
    # Every LOCAL PATH whose content is proven on the disk goes — including
    # the snapshot-day duplicate copies of a content the disk holds once.
    items, seen_src = [], set()
    for it in _scope_items(keys, dedupe=False):
        if it['sha256'] and it['sha256'] in done and it['src'] not in seen_src:
            seen_src.add(it['src'])
            items.append(it)
    if args.plan:
        print(json.dumps({'items': len(items),
                          'bytes': sum(i['size'] for i in items)}))
        return
    if not args.confirm:
        fail(op, 'confirm', 'clean-local needs --confirm')
    if not items:
        fail(op, 'plan', 'nothing cleanable — back up to the disk first')
    progress(op, 'cleaning', 0, len(items))
    trashed, errors = _trash_paths([it['src'] for it in items])
    gone = set(trashed)
    freed = sum(it['size'] for it in items if it['src'] in gone)
    cleaned_shas = {it['sha256'] for it in items if it['src'] in gone}

    # _trash_paths dropped the local rows (the disk rows survive — still
    # backed up); thumbs go for hashes nothing references any more.
    rows = load_jsonl(MAC_INDEX)
    still_referenced = {r['sha256'] for r in rows} | {r.get('sha256') for r in load_jsonl(MANIFEST)}
    for sha in cleaned_shas - still_referenced:
        (THUMBS_DIR / f'{sha[:12]}.jpg').unlink(missing_ok=True)

    log_backup('clean', dest_root, len(trashed), freed, 'done',
               '' if not errors else f'{len(errors)} files could not be trashed')
    progress(op, 'done', len(items), len(items), status='done',
             extra={'trashed': len(trashed), 'freed_gb': round(freed / 1e9, 2)})


# ── main ──────────────────────────────────────────────────────────────────

def main():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest='cmd', required=True)
    sub.add_parser('info')
    sub.add_parser('index')
    sub.add_parser('pull')
    sub.add_parser('scan')
    b = sub.add_parser('backup')
    b.add_argument('--selection', required=True)
    b.add_argument('--dest')
    r = sub.add_parser('remove')
    r.add_argument('--confirm', action='store_true')
    r.add_argument('--trash', action='store_true')
    p = sub.add_parser('purge')
    p.add_argument('--all', action='store_true')
    s = sub.add_parser('restore')
    s.add_argument('--sha', required=True)
    t = sub.add_parser('trash')
    t.add_argument('--selection', required=True)
    sub.add_parser('backup-sources')
    be = sub.add_parser('backup-external')
    be.add_argument('--dest', required=True)
    cl = sub.add_parser('clean-local')
    cl.add_argument('--dest', required=True)
    cl.add_argument('--plan', action='store_true')
    cl.add_argument('--confirm', action='store_true')
    args = ap.parse_args()
    try:
        {'info': cmd_info, 'index': cmd_index, 'pull': cmd_pull,
         'scan': cmd_scan, 'backup': cmd_backup, 'remove': cmd_remove,
         'purge': cmd_purge, 'restore': cmd_restore,
         'trash': cmd_trash, 'backup-sources': cmd_backup_sources,
         'backup-external': cmd_backup_external,
         'clean-local': cmd_clean_local}[args.cmd](args)
    except SystemExit:
        raise
    except Exception as e:  # crash must land in progress.json or the UI spins forever
        progress(args.cmd, 'crashed', status='error', error=f'{type(e).__name__}: {e}')
        raise


if __name__ == '__main__':
    main()
