#!/usr/bin/env python3
"""
Meltdown puzzle generator.

    python tools/generate.py            # build the dictionary + 400 days of puzzles
    python tools/generate.py --report   # also write docs/puzzle-report.md
    python tools/generate.py --validate # only re-check public/data/*.json against the rules

Pipeline
1. Dictionary: SCOWL word lists (npm package `wordlist-english`, size levels 10–60), plain
   lowercase words of 3–11 letters, a hand-picked set of two-letter words, the one-letter words
   A and I, minus tools/blocklist.txt (and its inflections).
2. Melt graph: word -> every word you get by removing one letter, order kept.
3. For every candidate start word: its CORE (the shortest word it can melt down to, one refreeze
   allowed), how many melt paths reach the core, how likely a random player is to get there, and
   how rare the words on the easiest path are.
4. Three icicles a day — small (5–6 letters), medium (7), large (8–10) — Monday easiest,
   Sunday ("Meltdown Sunday") hardest; no start word is ever reused.
5. Best possible score per puzzle (refreeze included) + full validation.

Why the large icicle is 8–10 letters and not 9–11: in English, words of 10–11 letters almost
never survive more than one or two melts (only ~30 words of 10+ letters can melt three times in
the whole dictionary), so a year of unique, playable 9–11-letter icicles does not exist.

Rules (mirrored exactly in src/game/engine.js):
- melt: remove one letter, the rest must be a word. Points = letter value × icicle length.
- refreeze (once per icicle): take one drop back out of the puddle (its points go with it) and
  freeze that letter anywhere in the icicle; the result must be a word.
- reaching the core length ends the icicle with a FULL MELT bonus of 5 × the starting length.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import random
import sys
from collections import Counter
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORDLIST = ROOT / "node_modules" / "wordlist-english"
OUT = ROOT / "public" / "data"

EPOCH = dt.date(2026, 12, 1)  # puzzle #1
DAYS = 400
SEED = 20261217

LEVELS = [10, 20, 35, 40, 50, 55, 60]  # SCOWL size levels: 10 = most common … 60 = uncommon
DICT_MAX_LEVEL = 60

ONE_LETTER = {"a", "i"}
TWO_LETTER = set(
    "ad ah am an as at aw ax ay be by do go ha he hi if in is it lo me my no of oh ok on or ow ox "
    "pa pi so to up us we ye yo".split()
)

# Meltdown's own rarity table (by English letter frequency).
VALUES: dict[str, int] = {}
for letters, v in [("eaionrtsl", 1), ("udh", 2), ("cmg", 3), ("pbfyw", 4), ("kv", 5), ("j", 8), ("xqz", 10)]:
    for ch in letters:
        VALUES[ch] = v

BONUS_PER_LETTER = 5

# icicle -> lengths, min melts to the core, max SCOWL level of the start word, max level on the easy path
SIZES = {
    "small": {"lengths": (5, 6), "depth": 3, "max_depth": 4, "start_level": 35, "path_level": 50},
    "medium": {"lengths": (7,), "depth": 4, "start_level": 35, "path_level": 55},
    "large": {"lengths": (8, 9, 10), "depth": 3, "start_level": 50, "path_level": 60},
}
WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


# --------------------------------------------------------------------------- dictionary
def load_levels() -> dict[str, int]:
    level: dict[str, int] = {}
    for lv in LEVELS:
        for variant in ("english", "american"):
            for w in json.loads((WORDLIST / f"{variant}-words-{lv}.json").read_text("utf8")):
                if w.isascii() and w.isalpha() and w.islower():
                    level.setdefault(w, lv)
    return level


def load_blocklist() -> set[str]:
    base = [
        line.strip().lower()
        for line in (ROOT / "tools" / "blocklist.txt").read_text("utf8").splitlines()
        if line.strip() and not line.startswith("#")
    ]
    blocked = set()
    for w in base:
        blocked.update({w, w + "s", w + "es", w + "ed", w + "ing", w + "er", w + "ers"})
    return blocked


def build_dictionary() -> tuple[set[str], dict[str, int]]:
    level = load_levels()
    words = {w for w, lv in level.items() if 3 <= len(w) <= 11 and lv <= DICT_MAX_LEVEL}
    words |= TWO_LETTER | ONE_LETTER
    words -= load_blocklist()
    for w in TWO_LETTER | ONE_LETTER:
        level[w] = 10
    return words, level


def encode_words(words: set[str]) -> str:
    """Front coding: each word = digit (letters shared with the previous word, max 9) + the rest.
    'a','ab','abbey' -> '0a1b2bey'. 600 KB of plain text becomes ~90 KB gzipped."""
    out, prev = [], ""
    for w in sorted(words):
        k = 0
        while k < min(len(w), len(prev), 9) and w[k] == prev[k]:
            k += 1
        out.append(f"{k}{w[k:]}")
        prev = w
    return "".join(out)


def decode_words(blob: str) -> set[str]:
    words, prev, i = set(), "", 0
    while i < len(blob):
        k, j = int(blob[i]), i + 1
        while j < len(blob) and not blob[j].isdigit():
            j += 1
        prev = prev[:k] + blob[i + 1 : j]
        words.add(prev)
        i = j
    return words


# --------------------------------------------------------------------------- rules
def melt_points(word_before: str, letter: str) -> int:
    return VALUES[letter] * len(word_before)


class Graph:
    def __init__(self, words: set[str], level: dict[str, int]):
        self.words = words
        self.level = level
        self._children: dict[str, list[tuple[str, str]]] = {}

    def children(self, w: str) -> list[tuple[str, str]]:
        """Distinct valid melts of w -> [(child, melted letter)]."""
        ch = self._children.get(w)
        if ch is None:
            seen: dict[str, str] = {}
            for i in range(len(w)):
                c = w[:i] + w[i + 1 :]
                if c not in seen and c in self.words:
                    seen[c] = w[i]
            ch = self._children[w] = list(seen.items())
        return ch

    def insertions(self, w: str, start: str) -> dict[str, str]:
        """Words made by refreezing one puddle letter (start − w) anywhere -> {word: letter}."""
        pool, have = Counter(start), Counter(w)
        res: dict[str, str] = {}
        for ch in sorted(pool):
            if pool[ch] > have[ch]:
                for i in range(len(w) + 1):
                    n = w[:i] + ch + w[i:]
                    if n in self.words and n not in res:
                        res[n] = ch
        return res

    # ---- removal-only analysis ----
    @lru_cache(maxsize=None)
    def deepest(self, w: str) -> int:
        return min((self.deepest(c) for c, _ in self.children(w)), default=len(w))

    @lru_cache(maxsize=None)
    def paths_to(self, w: str, n: int) -> int:
        if len(w) == n:
            return 1
        return sum(self.paths_to(c, n) for c, _ in self.children(w))

    @lru_cache(maxsize=None)
    def p_to(self, w: str, n: int) -> float:
        """Chance that a player picking uniformly among valid melts reaches length n."""
        if len(w) == n:
            return 1.0
        ch = self.children(w)
        return sum(self.p_to(c, n) for c, _ in ch) / len(ch) if ch else 0.0

    @lru_cache(maxsize=None)
    def ease_to(self, w: str, n: int) -> int:
        """Rarest SCOWL level on the easiest removal path to length n (99 = no path)."""
        if len(w) == n:
            return 0
        best = 99
        for c, _ in self.children(w):
            if self.paths_to(c, n):
                best = min(best, max(self.level.get(c, 99), self.ease_to(c, n)))
        return best

    def tree(self, start: str) -> dict[str, list[str]]:
        out: dict[str, list[str]] = {}
        stack = [start]
        while stack:
            w = stack.pop()
            if w not in out:
                out[w] = [c for c, _ in self.children(w)]
                stack.extend(out[w])
        return out

    # ---- full rules (refreeze included) ----
    @lru_cache(maxsize=None)
    def core(self, start: str) -> int:
        memo: dict[tuple[str, bool], int] = {}

        def low(w: str, used: bool) -> int:
            key = (w, used)
            if key not in memo:
                m = len(w)
                for c, _ in self.children(w):
                    m = min(m, low(c, used))
                if not used:
                    for n in self.insertions(w, start):
                        m = min(m, low(n, True))
                memo[key] = m
            return memo[key]

        return low(start, False)

    def best_score(self, start: str) -> tuple[int, list[tuple[str, str, str]]]:
        """Highest possible score and one route that gets it.

        Score = the drops in the puddle + the full-melt bonus. A refreeze takes one drop back out of
        the puddle, so its points are lost; the route marks that drop's melt as "melt*".
        Phase A walks the removal DAG forward from the start (with or without one excluded melt),
        phase B is the best removal-only finish from any word.
        """
        core = self.core(start)
        bonus = BONUS_PER_LETTER * len(start)
        finish: dict[str, tuple[int, tuple]] = {}

        def B(w: str) -> tuple[int, tuple]:
            if w not in finish:
                if len(w) == core:
                    finish[w] = (bonus, ())
                else:
                    top: tuple[int, tuple] = (0, ())
                    for c, letter in self.children(w):
                        s, r = B(c)
                        s += melt_points(w, letter)
                        if s > top[0]:
                            top = (s, (("melt", c, letter),) + r)
                    finish[w] = top
            return finish[w]

        best = B(start)
        tree = self.tree(start)
        order = sorted(tree, key=len, reverse=True)  # topological: every melt makes a word shorter
        a0: dict[str, tuple[int, tuple]] = {start: (0, ())}
        a1: dict[tuple[str, str], tuple[int, tuple]] = {}  # (word, letter of the excluded drop)

        def keep(table, key, val):
            if key not in table or val[0] > table[key][0]:
                table[key] = val

        for w in order:
            if len(w) == core:
                continue  # the icicle is finished here
            here = [(k, v) for k, v in a1.items() if k[0] == w]
            for c, letter in self.children(w):
                p = melt_points(w, letter)
                if w in a0:
                    s0, r0 = a0[w]
                    keep(a0, c, (s0 + p, r0 + (("melt", c, letter),)))
                    keep(a1, (c, letter), (s0, r0 + (("melt*", c, letter),)))
                for (_, ch), (s1, r1) in here:
                    keep(a1, (c, ch), (s1 + p, r1 + (("melt", c, letter),)))
        for (w, ch), (s1, r1) in a1.items():
            if len(w) == core:
                continue
            seen = set()
            for i in range(len(w) + 1):
                n = w[:i] + ch + w[i:]
                if n in self.words and n not in seen:
                    seen.add(n)
                    s2, r2 = B(n)
                    if s1 + s2 > best[0]:
                        best = (s1 + s2, r1 + (("freeze", n, ch),) + r2)
        return best[0], list(best[1])


# --------------------------------------------------------------------------- selection
def is_plural_like(w: str, words: set[str]) -> bool:
    return (w.endswith("s") and w[:-1] in words) or (w.endswith("es") and w[:-2] in words)


def difficulty(g: Graph, w: str) -> float:
    """Higher = harder: the odds of a random player missing the core + rare-word pressure."""
    core = g.core(w)
    paths = g.paths_to(w, core)
    p = max(g.p_to(w, core), 1e-4) if paths else 1e-4  # core only reachable with a refreeze
    rare = {0: 0, 10: 0, 20: 0, 35: 0.5, 40: 0.8, 50: 1.3, 55: 1.7, 60: 2.1}.get(g.ease_to(w, core), 2.5)
    return -math.log(p) + rare - 0.3 * math.log(paths + 1) + 0.15 * g.level[w] / 10


def quality(g: Graph, w: str) -> float:
    """Higher = better puzzle: deep melts, real choices, common start word, not a bare plural."""
    core = g.core(w)
    depth = len(w) - core
    choices = len(g.children(w))
    return depth * 1.4 + min(choices, 4) * 0.6 - g.level[w] / 25 - (2.5 if is_plural_like(w, g.words) else 0) + len(w) * 0.8


def candidates(g: Graph, spec: dict) -> list[str]:
    out = []
    for w, lv in g.level.items():
        if len(w) not in spec["lengths"] or lv > spec["start_level"] or w not in g.words:
            continue
        if g.deepest(w) == len(w):  # no first melt at all (the puddle is empty, so no refreeze either)
            continue
        core = g.core(w)
        if not spec["depth"] <= len(w) - core <= spec.get("max_depth", 99):
            continue
        reach = g.ease_to(w, core) if g.paths_to(w, core) else 60  # refreeze-only cores count as rare
        if reach > spec["path_level"]:
            continue
        out.append(w)
    return sorted(out)


# Fine as moves (they are real words), but never the headline word of a day: the players are 13–18.
NO_START = set("crap crappy crappier crappiest stoned stoner stoners corpse corpses sniper snipers".split())


def assign_days(g: Graph, rng: random.Random, verbose=True) -> list[list[dict]]:
    used: set[str] = set()
    dates = [EPOCH + dt.timedelta(days=d) for d in range(DAYS)]
    per_weekday = Counter(d.weekday() for d in dates)
    plan: dict[str, list[str]] = {}
    for size, spec in SIZES.items():
        pool = [w for w in candidates(g, spec) if w not in used]
        rng.shuffle(pool)
        # keep the best DAYS words (some randomness so it isn't all one word family)
        pool.sort(key=lambda w: quality(g, w) + rng.uniform(0, 1.2), reverse=True)
        chosen = pool[:DAYS]
        if len(chosen) < DAYS:
            sys.exit(f"only {len(chosen)} {size} puzzles available, {DAYS} needed")
        # easiest words go to Monday … hardest to Sunday
        chosen.sort(key=lambda w: difficulty(g, w))
        bands, i = [], 0
        for wd in range(7):
            bands.append(chosen[i : i + per_weekday[wd]])
            i += per_weekday[wd]
        for b in bands:
            rng.shuffle(b)
        plan[size] = [bands[d.weekday()].pop() for d in dates]
        # swap a NO_START word for the spare candidate of the closest difficulty (keeps every other day as is)
        spare = [w for w in pool[DAYS:] if w not in NO_START]
        for i_day, w in enumerate(plan[size]):
            if w in NO_START:
                target = difficulty(g, w)
                rep = min(spare, key=lambda s: abs(difficulty(g, s) - target))
                spare.remove(rep)
                plan[size][i_day] = rep
                chosen.append(rep)
                if verbose:
                    print(f"  {size:6}: day {i_day + 1} {w} → {rep}")
        used.update(chosen)
        if verbose:
            lens = Counter(len(w) for w in chosen)
            cores = Counter(g.core(w) for w in chosen)
            print(f"  {size:6}: {len(pool)} candidates · lengths {dict(sorted(lens.items()))} · cores {dict(sorted(cores.items()))}")

    days = []
    for d in range(DAYS):
        day = []
        for size in SIZES:
            w = plan[size][d]
            score, _ = g.best_score(w)
            core = g.core(w)
            day.append({"w": w, "core": core, "max": score, "paths": g.paths_to(w, core)})
        days.append(day)
    return days


# --------------------------------------------------------------------------- validation
def validate(g: Graph, data: dict) -> list[str]:
    problems: list[str] = []
    blocked = load_blocklist()
    seen: set[str] = set()
    if data["values"] != VALUES or data["bonusPerLetter"] != BONUS_PER_LETTER:
        problems.append("scoring constants differ")
    for n, day in enumerate(data["days"], 1):
        if len(day) != 3:
            problems.append(f"day {n}: expected 3 icicles")
        for size, p in zip(SIZES, day):
            w, spec = p["w"], SIZES[size]
            if w in seen:
                problems.append(f"day {n}: {w} repeats")
            seen.add(w)
            if len(w) not in spec["lengths"]:
                problems.append(f"day {n}: {w} has the wrong length for {size}")
            if w not in g.words:
                problems.append(f"day {n}: {w} is not in the dictionary")
            core = g.core(w)
            if core != p["core"] or len(w) - core < spec["depth"]:
                problems.append(f"day {n}: {w} core {p['core']} (computed {core})")
            if g.paths_to(w, core) != p["paths"]:
                problems.append(f"day {n}: {w} path count mismatch")
            for t in g.tree(w):
                if t in blocked:
                    problems.append(f"day {n}: blocked word {t} in the tree of {w}")
            if w in NO_START:
                problems.append(f"day {n}: {w} may not be a start word")
            score, route = g.best_score(w)
            if score != p["max"]:
                problems.append(f"day {n}: {w} max score {p['max']} != {score}")
            problems += [f"day {n}: {w}: {e}" for e in replay(g, w, route, score)]
    return problems


def replay(g: Graph, start: str, route: list[tuple[str, str, str]], expected: int) -> list[str]:
    """Plays a route move by move with the plain rules and checks the score."""
    word, used, errors = start, False, []
    puddle: list[tuple[str, int, bool]] = []  # (letter, points, will be taken back)
    core = g.core(start)
    for move, nxt, letter in route:
        if len(word) == core:
            errors.append("moves after the core")
        if move.startswith("melt"):
            ok = len(nxt) == len(word) - 1 and nxt in g.words and any(
                word[:i] + word[i + 1 :] == nxt and word[i] == letter for i in range(len(word))
            )
            puddle.append((letter, melt_points(word, letter), move == "melt*"))
        else:
            taken = [d for d in puddle if d[2] and d[0] == letter]
            ok = not used and len(taken) == 1 and nxt in g.words and any(
                word[:i] + letter + word[i:] == nxt for i in range(len(word) + 1)
            )
            if taken:
                puddle.remove(taken[0])
            used = True
        if not ok:
            errors.append(f"illegal {move} {word} -> {nxt}")
        word = nxt
    score = sum(p for _, p, _ in puddle) + (BONUS_PER_LETTER * len(start) if len(word) == core else 0)
    if score != expected:
        errors.append(f"replayed score {score} != {expected}")
    return errors


# --------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--report", action="store_true")
    ap.add_argument("--validate", action="store_true")
    args = ap.parse_args()

    words, level = build_dictionary()
    g = Graph(words, level)
    print(f"dictionary: {len(words)} words")

    if args.validate:
        data = json.loads((OUT / "puzzles.json").read_text("utf8"))
        file_words = decode_words((OUT / "words.txt").read_text("utf8"))
        problems = validate(g, data)
        if file_words != words:
            problems.append("words.txt differs from the generated dictionary")
        print("\n".join(problems) if problems else f"OK: {len(data['days'])} days validated")
        sys.exit(1 if problems else 0)

    print("choosing puzzles…")
    days = assign_days(g, random.Random(SEED))
    data = {
        "version": 1,
        "epoch": EPOCH.isoformat(),
        "values": VALUES,
        "bonusPerLetter": BONUS_PER_LETTER,
        "sizes": list(SIZES),
        "days": days,
    }
    print("validating…")
    problems = validate(g, data)
    if problems:
        print("\n".join(problems[:40]))
        sys.exit(1)

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "words.txt").write_text(encode_words(words), "utf8", newline="\n")
    (OUT / "puzzles.json").write_text(json.dumps(data, separators=(",", ":")), "utf8")
    print(f"wrote {len(words)} words and {DAYS} days to {OUT}")
    if args.report:
        report(g, days)


def report(g: Graph, days: list[list[dict]]):
    lines = [
        "# Puzzle report",
        "",
        "Generated by `python tools/generate.py --report`. Core = the shortest word the icicle can melt to.",
        "",
        "| # | date | day | small | medium | large |",
        "|---|---|---|---|---|---|",
    ]
    for n, day in enumerate(days[:35], 1):
        date = EPOCH + dt.timedelta(days=n - 1)
        cells = [f"{p['w'].upper()} →{p['core']} ({p['paths']} paths, max {p['max']})" for p in day]
        lines.append(f"| {n} | {date} | {WEEKDAYS[date.weekday()]} | " + " | ".join(cells) + " |")
    lines += ["", "## Chance that a random player reaches the core, by weekday", ""]
    for wd in range(7):
        row = []
        for i, size in enumerate(SIZES):
            ps = [
                g.p_to(day[i]["w"], day[i]["core"])
                for n, day in enumerate(days)
                if (EPOCH + dt.timedelta(days=n)).weekday() == wd
            ]
            row.append(f"{size} {sum(ps) / len(ps):.0%}")
        lines.append(f"- {WEEKDAYS[wd]}: " + " · ".join(row))
    lines += ["", "## Example best routes", ""]
    for day in days[:3]:
        for p in day:
            score, route = g.best_score(p["w"])
            steps = " → ".join(("❄" if m == "freeze" else "") + w.upper() for m, w, _ in route)
            lines.append(f"- {p['w'].upper()} → {steps} = {score} pts")
    path = ROOT / "docs" / "puzzle-report.md"
    path.write_text("\n".join(lines) + "\n", "utf8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
