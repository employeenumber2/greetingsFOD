"""Generate vocabulary.js from a local copy of Shavian-info/readlex's kingsleyreadlexicon.tsv."""
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
words = {}
frequency = {}
for line in Path(sys.argv[1]).read_text(encoding="utf-8-sig").splitlines():
    latin, shaw, pos, ipa, count = line.split("\t")
    if re.fullmatch(r"[a-z]+(?:'[a-z]+)*", latin) and int(count) > frequency.get(latin, -1):
        frequency[latin] = int(count)
        words[latin] = shaw

# Include common terminal input and the words used in this edition.
common = sorted(frequency, key=frequency.get, reverse=True)[:3500]
source = (root / "index.html").read_text() + (root / "app.js").read_text()
required = set(re.findall(r"[a-z]+(?:'[a-z]+)*", source.lower()))
required.update("hello world hi welcome test testing goodbye earth space moon mountain".split())
subset = {w: words[w] for w in required.union(common) if w in words}
subset.update({
    "neffs": "·𐑯𐑧𐑓𐑕",
    "deseret": "·𐑛𐑧𐑟𐑼𐑧𐑑",
    "cactos": "·𐑒𐑨𐑒𐑑𐑴𐑕",
    "read": "𐑮𐑰𐑛",
})
(root / "vocabulary.js").write_text(
    "// Derived from the Read Lexicon. See assets/readlex-license.txt.\n"
    + "const vocabulary = " + json.dumps(subset, ensure_ascii=False, indent=2, sort_keys=True) + ";\n"
)
