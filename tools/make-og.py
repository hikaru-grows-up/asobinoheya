# og.png(共有画像)を、games.json の公開ゲーム名から作り直す。使い方: python tools/make-og.py
# 上半分(アイコン・サイト名)は、いまの og.png のまま残し、下半分(キャッチコピーとゲーム名の一覧)だけ描き直す。必要: Pillow、Windows の Noto Sans JP
# ※実行前に、元の og.png が git にあること(やり直しは git checkout src/assets/img/og.png)
from PIL import Image, ImageDraw, ImageFont
import json
import os
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
im = Image.open(p + 'src/assets/img/og.png').convert('RGB')
bg = (255, 247, 237)
d = ImageDraw.Draw(im)
d.rectangle((0, 268, 1200, 630), fill=bg)  # 下半分(キャッチコピーと一覧)を描き直す
font = r'C:/Windows/Fonts/NotoSansJP-VF.ttf'
def F(sz):
    f = ImageFont.truetype(font, sz)
    try: f.set_variation_by_axes([500])
    except Exception: pass
    return f
names = [g['name'] for g in json.load(open(p + 'data/games.json', encoding='utf8')) if g['published']]
import re
names = [re.sub(r'\(.*?\)', '', n) for n in names]
names = ['スパイダー' if n == 'スパイダーソリティア' else n for n in names]
d.text((90, 290), '登録なし・無料で遊べるパズル・トランプ・対戦ゲーム', font=F(42), fill=(67, 20, 7))
cf = F(26)
x, y = 90, 366
rowh = 60
for n in names:
    w = d.textlength(n, font=cf) + 32
    if x + w > 1112:
        x = 90; y += rowh
    d.rounded_rectangle((x, y, x + w, y + 46), radius=23, fill=(255, 237, 213), outline=(253, 186, 116), width=2)
    d.text((x + 16, y + 23), n, font=cf, fill=(154, 52, 18), anchor='lm')
    x += w + 14
print('rows end y =', y + 46, len(names))
im.save(p + 'src/assets/img/og.png', optimize=True)
