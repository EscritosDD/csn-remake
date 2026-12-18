#!/usr/bin/env python3
import io
import json
import re
import sys
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ART_ROOT = ROOT / "assets" / "armas-propias"
MANIFEST = ROOT / "src" / "data" / "armas-propias-manifest.js"
TIER_ORDER = ["estandar"] + [
    f"star{stars}-{metal}"
    for stars in range(1, 6)
    for metal in ("bronce", "plata", "oro")
] + ["suprema"]
BASE_RE = re.compile(r"^csn_arma_(csn_[a-z0-9_]+)_estandar\.jpg$", re.I)
SKIN_RE = re.compile(
    r"csn_(csn-[a-z0-9-]+)_(?:star([1-5])_(bronce|plata|oro)|max_100_5star)\.jpg$",
    re.I,
)


def save_art(data, weapon_id, tier):
    target = ART_ROOT / weapon_id / f"{tier}.jpg"
    target.parent.mkdir(parents=True, exist_ok=True)
    image = Image.open(io.BytesIO(data)).convert("RGB")
    if image.width > 960:
        image = image.resize((960, round(image.height * 960 / image.width)), Image.LANCZOS)
    image.save(target, "JPEG", quality=86, optimize=True, progressive=True)
    return target


def import_named(name, data):
    base = BASE_RE.match(Path(name).name)
    if base:
        return [save_art(data, base.group(1).lower(), "estandar")]
    skin = SKIN_RE.search(Path(name).name)
    if skin:
        weapon_id = skin.group(1).lower().replace("-", "_")
        tier = "suprema" if skin.group(2) is None else f"star{skin.group(2)}-{skin.group(3).lower()}"
        return [save_art(data, weapon_id, tier)]
    return []


def import_source(source):
    if source.suffix.lower() == ".zip":
        imported = []
        with zipfile.ZipFile(source) as archive:
            for name in archive.namelist():
                if not name.endswith("/"):
                    imported.extend(import_named(name, archive.read(name)))
        return imported
    return import_named(source.name, source.read_bytes())


def write_manifest():
    manifest = {}
    if ART_ROOT.exists():
        for weapon_dir in sorted(path for path in ART_ROOT.iterdir() if path.is_dir()):
            tiers = [tier for tier in TIER_ORDER if (weapon_dir / f"{tier}.jpg").is_file()]
            if tiers:
                manifest[weapon_dir.name] = tiers
    body = json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True)
    MANIFEST.write_text(
        f"export const ARMAS_PROPIAS_ART={body};\n",
        encoding="utf-8",
    )
    return manifest


def main(argv):
    sources = [Path(value).expanduser() for value in argv[1:]]
    imported = []
    for source in sources:
        if source.is_dir():
            for child in sorted(source.iterdir()):
                if child.is_file():
                    imported.extend(import_source(child))
        elif source.is_file():
            imported.extend(import_source(source))
        else:
            raise SystemExit(f"No existe: {source}")
    manifest = write_manifest()
    skins = sum(len([tier for tier in tiers if tier != "estandar"]) for tiers in manifest.values())
    print(f"Importadas {len(imported)} imágenes; manifiesto: {len(manifest)} armas, {skins} skins.")


if __name__ == "__main__":
    main(sys.argv)
