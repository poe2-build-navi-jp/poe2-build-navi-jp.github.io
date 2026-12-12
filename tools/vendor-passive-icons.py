"""Extract the pinned 1.0 passive art into one local, reusable sprite sheet.

Requires Pillow. Normal site builds use the checked-in output.
Game artwork is copyright Grinding Gear Games; source correspondence is retained.

1.0 notes (replaces the 0.5 DDS workflow):
- TreeData/1_0 ships no tree.json and no DDS arrays. The tree is tree.lua,
  whose nodes carry icon / activeEffectImage / nodeOverlay fields and whose
  spriteCoords table maps each art path to an {x, y, w, h} crop inside a
  WebP atlas (skills.webp for node icons, mastery-effect-active.webp for
  mastery patterns, frame.webp for the Delirium anoint socket frame).
- The runtime tree (pobr v0.1.0, data 1.0.0.1) carries no icon fields, so
  icon identity is resolved against tree.lua, keyed by pobr node skill id.
- Manifest icon entries therefore carry sourceCrop [x, y, w, h] in the
  source WebP and no sourceLayer (there are no DDS layers any more).
  scripts/test-passive-icons.mjs still expects the old 0.5 fields and must
  be updated separately.
"""
import concurrent.futures
import gzip
import hashlib
import io
import json
import math
import re
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
COMMIT = "e88fd1f7c5c1d908446a13c413fe3f6d43a326f0"
BASE = f"https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/{COMMIT}/src/TreeData/1_0/"
CACHE = ROOT / "tools/.passive-icon-cache"
DEST = ROOT / "images/poe2/passives"
TILE, COLUMNS = 64, 24


def sha(data):
    return hashlib.sha256(data).hexdigest()


def download(name):
    target = CACHE / name
    if not target.exists():
        request = urllib.request.Request(BASE + name, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(request, timeout=50) as response:
            target.write_bytes(response.read())
    return target.read_bytes()


# --- Minimal Lua-table parser for tree.lua ---
# Only the subset PoB emits: tables, "..." strings, numbers, true/false/nil,
# [key]=value and bare key=value entries. No long-bracket strings occur.
_TOKEN_RE = re.compile(r"""
    (?P<ws>\s+)
  | (?P<comment>--[^\n]*)
  | (?P<lbrace>\{)
  | (?P<rbrace>\})
  | (?P<lbrack>\[)
  | (?P<rbrack>\])
  | (?P<eq>=)
  | (?P<comma>,)
  | (?P<string>"(?:\\.|[^"\\])*")
  | (?P<number>-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)
  | (?P<ident>[A-Za-z_][A-Za-z0-9_]*)
  | (?P<other>.)
""", re.VERBOSE)
_ESCAPES = {"n": "\n", "t": "\t", "r": "\r", "\\": "\\", '"': '"', "'": "'"}
_ESC_RE = re.compile(r"\\(.)")


def _unescape(raw):
    return _ESC_RE.sub(lambda m: _ESCAPES.get(m.group(1), m.group(1)), raw[1:-1])


class _LuaParser:
    def __init__(self, tokens):
        self.toks = tokens
        self.i = 0

    def _peek(self):
        return self.toks[self.i] if self.i < len(self.toks) else (None, None)

    def _next(self):
        tok = self._peek()
        self.i += 1
        return tok

    def _expect(self, kind):
        kind_got, value = self._next()
        if kind_got != kind:
            raise ValueError(f"expected {kind}, got {kind_got} {value!r} at token {self.i}")
        return value

    def parse_value(self):
        kind, value = self._peek()
        if kind == "lbrace":
            return self.parse_table()
        if kind == "string":
            self._next()
            return _unescape(value)
        if kind == "number":
            self._next()
            return float(value) if ("." in value or "e" in value or "E" in value) else int(value)
        if kind == "ident":
            self._next()
            if value == "true":
                return True
            if value == "false":
                return False
            if value == "nil":
                return None
            raise ValueError(f"unexpected ident value {value!r}")
        raise ValueError(f"unexpected token {kind} {value!r} at token {self.i}")

    def parse_table(self):
        self._expect("lbrace")
        result, array, is_array = {}, [], True
        while True:
            kind, _ = self._peek()
            if kind == "rbrace":
                self._next()
                break
            if kind == "comma":
                self._next()
                continue
            if kind == "lbrack":
                self._next()
                key = self.parse_value()
                self._expect("rbrack")
                self._expect("eq")
                result[key] = self.parse_value()
                is_array = False
            elif kind == "ident":
                key = self._next()[1]
                self._expect("eq")
                result[key] = self.parse_value()
                is_array = False
            else:
                array.append(self.parse_value())
        if is_array and not result:
            return array
        if array:
            result["_array"] = array
        return result


def parse_lua(text):
    text = re.sub(r"^\s*return\s+", "", text, count=1)
    tokens = [(m.lastgroup, m.group()) for m in _TOKEN_RE.finditer(text)
              if m.lastgroup not in ("ws", "comment")]
    return _LuaParser(tokens).parse_value()


def main():
    CACHE.mkdir(exist_ok=True)
    DEST.mkdir(parents=True, exist_ok=True)
    source_bytes = download("tree.lua")
    source = parse_lua(source_bytes.decode("utf-8"))
    if source.get("ddsCoords"):
        raise ValueError("Unexpected non-empty ddsCoords in 1.0 tree.lua")
    runtime_dir = ROOT / "assets/simulator-engine/v0.1.0"
    runtime = json.loads((runtime_dir / "runtime.json").read_text())
    packed = b"".join((runtime_dir / part["file"]).read_bytes() for part in runtime["data"]["parts"])
    if sha(packed) != runtime["data"]["sha256"]:
        raise ValueError("Runtime checksum mismatch")
    files = json.loads(gzip.decompress(packed))["files"]
    nodes = json.loads(files["base/passive_tree.json"])
    coordinates = {key: (filename, value) for filename, entries in source["spriteCoords"].items() for key, value in entries.items()}
    records, icon_keys = {}, set()
    for node in nodes:
        original = source["nodes"][node["skill"]]
        plain_name = re.sub(r"\[([^\]|]+)\|([^\]]+)\]", r"\2", node["name"]).replace("[", "").replace("]", "")
        if original["stringId"] != node["id"] or (original["name"] != plain_name and node["kind"] != "ascendancy_start"):
            raise ValueError(f"Node identity mismatch: {node['skill']}")
        key = original.get("icon")
        if node["kind"] == "mastery":
            key = original["activeEffectImage"]
        elif not key and node["kind"] == "jewel_socket":
            key = original["nodeOverlay"]["unalloc"]
        if key not in coordinates:
            raise ValueError(f"No identified icon: {node['skill']}")
        icon_keys.add(key)
        records[str(node["skill"])] = {"name": node["name"], "kind": node["kind"], "sourceId": node["id"], "sourceName": original["name"], "key": key}

    ordered = sorted(icon_keys)
    filenames = sorted({coordinates[key][0] for key in ordered})
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        buffers = dict(zip(filenames, pool.map(download, filenames)))
    atlases = {name: Image.open(io.BytesIO(data)).convert("RGBA") for name, data in buffers.items()}
    sheet = Image.new("RGBA", (COLUMNS * TILE, math.ceil(len(ordered) / COLUMNS) * TILE), (0, 0, 0, 0))
    icons = []
    for index, key in enumerate(ordered):
        filename, crop = coordinates[key]
        x, y, width, height = crop["x"], crop["y"], crop["w"], crop["h"]
        atlas = atlases[filename]
        if x < 0 or y < 0 or x + width > atlas.width or y + height > atlas.height:
            raise ValueError(f"Icon crop outside {filename}: {key}")
        image = atlas.crop((x, y, x + width, y + height))
        if image.getbbox() is None:
            raise ValueError(f"Fully transparent icon: {key}")
        image.thumbnail((TILE, TILE), Image.Resampling.LANCZOS)
        px, py = index % COLUMNS * TILE, index // COLUMNS * TILE
        sheet.alpha_composite(image, (px + (TILE - image.width) // 2, py + (TILE - image.height) // 2))
        icons.append({"key": key, "x": px, "y": py, "sourceFile": filename, "sourceCrop": [x, y, width, height]})
    output = io.BytesIO()
    sheet.save(output, format="WEBP", quality=88, method=6)
    image_bytes = output.getvalue()
    image_name = f"passive-icons-{sha(image_bytes)[:12]}.webp"
    (DEST / image_name).write_bytes(image_bytes)
    indexes = {key: index for index, key in enumerate(ordered)}
    for record in records.values():
        record["icon"] = indexes[record.pop("key")]
    manifest = {
        "treeVersion": "1_0", "dataVersion": runtime["dataVersion"],
        "source": {"repository": "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2", "commit": COMMIT, "baseUrl": BASE, "treeSha256": sha(source_bytes), "files": {filename: sha(buffers[filename]) for filename in filenames}},
        "copyright": "Game artwork © Grinding Gear Games.",
        "sheet": {"url": "/images/poe2/passives/" + image_name, "sha256": sha(image_bytes), "bytes": len(image_bytes), "width": sheet.width, "height": sheet.height, "tile": TILE},
        "icons": icons, "nodes": records,
    }
    (ROOT / "data/passive-icons.json").write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"Identified {len(records)} nodes; {len(icons)} icons; {len(image_bytes):,} bytes in one local sheet.")


if __name__ == "__main__":
    main()
