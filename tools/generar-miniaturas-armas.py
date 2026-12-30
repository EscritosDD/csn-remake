#!/usr/bin/env python3
import argparse
import pathlib
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "armas-propias"
DST = ROOT / "assets" / "armas-propias-mini"
WIDTH = 480
QUALITY = 72


def sources():
    return sorted(SRC.glob("*/*.jpg"))


def target(src):
    return DST / src.parent.name / (src.stem + ".webp")


def main():
    parser = argparse.ArgumentParser(description="Miniaturas WebP de las skins propias para tarjetas y configurador.")
    parser.add_argument("--check", action="store_true", help="Solo comprueba que existe una miniatura por skin.")
    args = parser.parse_args()
    files = sources()
    if not files:
        print("Sin skins en", SRC)
        return 1
    missing = [src for src in files if not target(src).exists()]
    if args.check:
        print(f"{len(files) - len(missing)}/{len(files)} miniaturas presentes")
        return 1 if missing else 0
    total_src = 0
    total_dst = 0
    for src in files:
        dst = target(src)
        dst.parent.mkdir(parents=True, exist_ok=True)
        with Image.open(src) as image:
            image = image.convert("RGB")
            image.thumbnail((WIDTH, WIDTH), Image.LANCZOS)
            image.save(dst, "WEBP", quality=QUALITY, method=6)
        total_src += src.stat().st_size
        total_dst += dst.stat().st_size
    print(f"{len(files)} miniaturas de {WIDTH}px WebP q{QUALITY}: {total_src} -> {total_dst} bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
