#!/usr/bin/env python3
"""snf:logo (700x100 PNG, alpha) for POE2ビルドナビ SmartFormat feed.

Light version: dark-brown text on transparent background (for light headers).
Dark version: cream text on transparent background (for dark-mode headers).
The "P2" mark sits in a rounded square; the wordmark is M PLUS Rounded 1c ExtraBold.
"""
import os
from PIL import Image, ImageDraw, ImageFont

FONT = os.path.expanduser("~/.local/share/fonts/MPLUSRounded1c-800.ttf")
OUT_DIR = os.path.expanduser("~/workspace/poe2-navi-smartnews-20261212/images")

W, H = 700, 100


def make(path, mark_bg, mark_fg, text_color, accent_color):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # "P2" mark: rounded square, 76x76, vertically centered
    mark_size = 76
    x0, y0 = 8, (H - mark_size) // 2
    d.rounded_rectangle([x0, y0, x0 + mark_size, y0 + mark_size],
                        radius=16, fill=mark_bg)
    f_mark = ImageFont.truetype(FONT, 44)
    d.text((x0 + mark_size / 2, y0 + mark_size / 2), "P2",
           font=f_mark, fill=mark_fg, anchor="mm")
    # Wordmark: "POE2" in accent + "ビルドナビ" in text color
    f_word = ImageFont.truetype(FONT, 52)
    tx = x0 + mark_size + 20
    ty = H // 2
    d.text((tx, ty), "POE2", font=f_word, fill=accent_color, anchor="lm")
    w1 = d.textlength("POE2", font=f_word)
    d.text((tx + w1 + 6, ty), "ビルドナビ", font=f_word,
           fill=text_color, anchor="lm")
    img.save(path)
    print("wrote", path, img.size)


# Light header: dark brown (#22160e) text, amber "POE2", dark mark w/ cream letters
make(os.path.join(OUT_DIR, "snf-logo.png"),
     mark_bg=(34, 22, 14, 255), mark_fg=(255, 196, 0, 255),
     text_color=(34, 22, 14, 255), accent_color=(176, 96, 0, 255))
# Dark header: cream text, amber "POE2", amber mark w/ dark letters
make(os.path.join(OUT_DIR, "snf-logo-dark.png"),
     mark_bg=(255, 196, 0, 255), mark_fg=(34, 22, 14, 255),
     text_color=(255, 244, 224, 255), accent_color=(255, 196, 0, 255))
