"""cjk_fold.py — one song, whatever script or slip it is named in.

A library row keeps the name it landed under: 郭富城 - 風中密碼 in traditional.
A request can arrive in simplified (风中密码) or with one character slipped
(风里密码), and a plain substring test answered "not in the library" to both —
so GetTracks fetched the song twice more (2026-09-24). Everything that asks
"do I have this song" folds through here: case, width, script (traditional →
simplified from t2s.json, a table made from macOS ICU so it works anywhere),
spacing and punctuation.

    exact(a, b)  same artist and same title once folded
    near(a, b)   same artist, titles one slip apart — worth asking about
    pick(tracks, want)  the one song a person named, or the few it could be

A tool that takes a song by the name a person said asks pick: PlayInApp
(mac-play.mjs, over `cjk_fold.py pick`) and GetKaraoke (fetch.py). The page's
`play` (set-panel.js) does not: it answers the model nothing, so it cannot ask
which song, and takes ListLibrary's own names. The phone's own copy of the rule
is linggen-mobile lib/services/dj/dj_match.dart; tests/song-name-cases.json is
run by both. Tools that take a ListLibrary `file` go by it exactly (store.js).

Pure: no network. tests/test_cjk_fold.py pins it.
"""
import json
import os
import re
import sys
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
_TABLE = None
_PUNCT = re.compile(r"[\s\-_/|·・,，.。:：;；!！?？'\"“”‘’`~()（）\[\]【】{}<>《》「」『』]+")
_BRACKETED = re.compile(r"[(（\[【].*?[)）\]】]")


def _table():
    global _TABLE
    if _TABLE is None:
        try:
            with open(os.path.join(HERE, "t2s.json"), encoding="utf-8") as f:
                d = json.load(f)
            _TABLE = str.maketrans(d["t"], d["s"])
        except Exception:
            _TABLE = {}
    return _TABLE


def is_cjk(s):
    return any("一" <= c <= "鿿" or "㐀" <= c <= "䶿" for c in str(s or ""))


def fold(s):
    """Case, width and script folded; spacing kept (for substring search)."""
    s = unicodedata.normalize("NFKC", str(s or "")).casefold()
    return re.sub(r"\s+", " ", s.translate(_table())).strip()


def key(s):
    """The comparable core of a name: folded, bracketed tags and punctuation
    gone. 「風中密碼 (Live)」 and 「风中密码」 have one key."""
    s = _BRACKETED.sub("", unicodedata.normalize("NFKC", str(s or "")))
    return _PUNCT.sub("", fold(s))


def distance(a, b, cap=3):
    """Edit distance, stopping early past `cap`."""
    if abs(len(a) - len(b)) > cap:
        return cap + 1
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        if min(cur) > cap:
            return cap + 1
        prev = cur
    return prev[-1]


def slips(title):
    """How many slips a title may carry and still be the same song: one
    character for a CJK title of three or more, a little more for a long
    Latin one. A title of one or two characters allows none — 愛你 and 愛我
    are two songs."""
    k = key(title)
    if len(k) < 2:
        return 0
    if is_cjk(k):
        return 1 if len(k) >= 3 else 0
    return 1 if len(k) <= 12 else 2


def same_artist(a, b):
    ka, kb = key(a), key(b)
    return bool(ka) and bool(kb) and (ka == kb or ka in kb or kb in ka)


def exact(a, b):
    """Same song: same artist (or one unnamed) and the same title, folded."""
    if not key(a.get("title")) or key(a.get("title")) != key(b.get("title")):
        return False
    return not key(a.get("artist")) or not key(b.get("artist")) or same_artist(a.get("artist"), b.get("artist"))


def near(a, b):
    """Not the same name, but one slip from it, by the same artist."""
    if exact(a, b) or not same_artist(a.get("artist"), b.get("artist")):
        return False
    ta, tb = key(a.get("title")), key(b.get("title"))
    allow = min(slips(a.get("title")), slips(b.get("title")))
    return bool(allow) and distance(ta, tb, allow) <= allow


def find(tracks, want):
    """(exact rows, near rows) in `tracks` for the song `want`."""
    rows = [t for t in tracks or [] if t.get("file")]
    return [t for t in rows if exact(want, t)], [t for t in rows if near(want, t)]


PICK_LIMIT = 5


def plain(s):
    """The whole name folded, punctuation gone and bracketed words kept:
    「海闊天空 (Live)」 is 海阔天空live."""
    return _PUNCT.sub("", fold(s))


def _said(said, artist, title):
    """Whether `said` is this title, alone or with its artist, as people say it."""
    if not said or not title:
        return False
    return said == title or bool(artist) and said in (
        artist + title, title + artist, f"{artist}的{title}", f"{title}by{artist}")


def _part(a, b):
    """One name inside the other, the inner one long enough to mean something."""
    inner, outer = sorted((a, b), key=len)
    return len(inner) >= (2 if is_cjk(inner) else 4) and inner in outer


def pick(tracks, want):
    """What `want` ({artist?, title}, as a person said it) names among `tracks`:
    (row, []) one song clearly meant; (None, rows) not clear, the few it could
    be, to ask about; (None, []) no such song.

    Clear is the same title once folded, with the artist said not contradicted.
    A studio take and a "(Live)" one by the same artist are told apart by the
    bracket, said or not. A part of a title, a slip, or the title by another
    artist is only ever asked about: never play something else."""
    rows = [t for t in tracks or [] if t.get("file")]
    artist, title = key(want.get("artist")), want.get("title")
    said, whole = key(title) or plain(title), plain(title)

    def titles(t):
        return [n for n in (t.get("title"), t.get("requested_title")) if n]

    def named(t):
        return any(_said(said, key(t.get("artist")), key(n) or plain(n)) for n in titles(t))

    def as_whole(t):
        return any(_said(whole, plain(t.get("artist")), plain(n)) for n in titles(t))

    def by_them(t):
        return not artist or not key(t.get("artist")) or same_artist(want.get("artist"), t.get("artist"))

    same = [t for t in rows if named(t) or as_whole(t)]
    hits = [t for t in same if by_them(t)]
    if len({key(t.get("artist")) for t in hits}) == 1:
        hits = [t for t in hits if as_whole(t)] or hits
        if len({plain(t.get("title")) for t in hits}) == 1:
            return hits[0], []
    if hits or same:
        return None, (hits or same)[:PICK_LIMIT]
    if not said:  # an artist and no song
        return None, [t for t in rows if artist and by_them(t) and key(t.get("artist"))][:PICK_LIMIT]

    def close(t):
        allow = slips(said)
        return key(t.get("artist")) == said or by_them(t) and any(
            _part(said, key(n)) or allow and distance(said, key(n), allow) <= allow for n in titles(t))

    return None, [t for t in rows if close(t)][:PICK_LIMIT]


def pick_cli():
    """`cjk_fold.py pick`: {tracks, wants} on stdin; per want the index of the
    row it names, or the indexes it could be: [{"hit": 3}, {"maybe": [0, 2]}]."""
    asked = json.load(sys.stdin)
    tracks = asked.get("tracks") or []
    at = {id(t): i for i, t in enumerate(tracks)}
    out = []
    for want in asked.get("wants") or []:
        hit, maybe = pick(tracks, want)
        out.append({"hit": at[id(hit)]} if hit else {"maybe": [at[id(t)] for t in maybe]})
    print(json.dumps(out))


def regen():
    """Rebuild t2s.json from macOS ICU (the one-time source of the table)."""
    sys.path.insert(0, HERE)
    import lyrics_match as lm
    chars = ([chr(c) for c in range(0x3400, 0x4DC0)] + [chr(c) for c in range(0x4E00, 0xA000)]
             + [chr(c) for c in range(0xF900, 0xFB00)])
    out = lm.simplified(["".join(chars)])[0]
    if len(out) != len(chars):
        raise SystemExit("ICU changed the text length; table not written")
    pairs = [(a, b) for a, b in zip(chars, out) if a != b and len(b) == 1] + [("妳", "你")]
    with open(os.path.join(HERE, "t2s.json"), "w", encoding="utf-8") as f:
        json.dump({"about": "Traditional→simplified, one character each, from macOS ICU's "
                            "Traditional-Simplified transform (U+3400–4DBF, U+4E00–9FFF, "
                            "U+F900–FAFF) plus 妳→你. Regenerate with scripts/cjk_fold.py --regen on a Mac.",
                   "t": "".join(a for a, _ in pairs), "s": "".join(b for _, b in pairs)},
                  f, ensure_ascii=False)
    print(len(pairs))


if __name__ == "__main__":
    if "--regen" in sys.argv:
        regen()
    elif sys.argv[1:] == ["pick"]:
        pick_cli()
