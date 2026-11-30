"""Print web-specimen metadata for the communal font source files."""

import json
import sys
from pathlib import Path

from fontTools.ttLib import TTFont

sys.stdout.reconfigure(encoding="utf-8")


FONT_PATHS = [
    Path("public/fonts/communal/communal-variable-v07.ttf"),
    Path("public/fonts/communal/des3440-spring-2024-var-final.ttf"),
    Path("public/fonts/communal/des3440-spring-2023-unicode-spelunking.ttf"),
    Path("public/fonts/communal/demonstrator__v06.woff2"),
    Path("public/fonts/communal/tape-type-regular.ttf"),
    Path("public/fonts/communal/ramon-workshop-v10.ttf"),
    Path("public/fonts/communal/vis1080-fall-2025.ttf"),
    Path("public/fonts/communal/rekt-stakt-v06.ttf"),
]


def name_value(font, name_id):
    value = font["name"].getName(name_id, 3, 1) or font["name"].getName(name_id, 1, 0)
    return value.toUnicode() if value else None


def inspect(path):
    font = TTFont(path, lazy=True)
    codepoints = sorted(font.getBestCmap() or {})
    axes = []
    if "fvar" in font:
        for axis in font["fvar"].axes:
            axes.append({
                "tag": axis.axisTag,
                "name": name_value(font, axis.axisNameID) or axis.axisTag,
                "minimum": axis.minValue,
                "default": axis.defaultValue,
                "maximum": axis.maxValue,
            })
    printable = "".join(chr(value) for value in codepoints if 32 <= value <= 0x2FFF and chr(value).isprintable())
    preferred = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?&@%$#"
    sample = "".join(character for character in preferred if ord(character) in codepoints)
    result = {
        "path": path.as_posix(),
        "family": name_value(font, 1),
        "subfamily": name_value(font, 2),
        "fullName": name_value(font, 4),
        "version": name_value(font, 5),
        "description": name_value(font, 10),
        "license": name_value(font, 13),
        "glyphCount": len(codepoints),
        "sample": sample,
        "printablePreview": printable[:240],
        "axes": axes,
    }
    font.close()
    return result


print(json.dumps([inspect(path) for path in FONT_PATHS], indent=2, ensure_ascii=False))
