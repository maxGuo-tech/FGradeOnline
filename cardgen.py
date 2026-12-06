# -*- coding: utf-8 -*-
"""球员卡面生成器：以 吕亦寒卡片详情.png 为底板，替换姓名/位置/总评/全部数值。
用法：python cardgen.py 王梓豪     （数据在 PLAYERS 里）
"""
import sys
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np

SRC = r"D:\F年级职篮巅峰\卡牌\吕亦寒卡片详情.png"
OUTDIR = r"D:\F年级职篮巅峰\卡牌"
FB = r"C:\Windows\Fonts\msyhbd.ttc"
FD = r"C:\Windows\Fonts\Dengb.ttf"

A = np.asarray(Image.open(SRC).convert("RGB")).astype(float)
H, W, _ = A.shape
B = np.array([251.0, 253.0, 253.0])
INK = {"G": (90.0, 150.0, 90.0), "P": (114.0, 50.0, 133.0), "Y": (129.0, 133.0, 135.0)}
RX = {1: 101, 2: 219, 3: 337, 4: 456}
ADV = 8

RUNS = [
    ("109", 214, 1, "G"), ("113", 228, 1, "P"), ("80", 242, 1, "G"), ("99", 256, 1, "G"),
    ("90", 316, 1, "G"), ("84", 330, 1, "G"), ("77", 344, 1, "Y"), ("84", 358, 1, "G"),
    ("110", 214, 2, "P"), ("126", 228, 2, "P"), ("0", 242, 2, "Y"), ("0", 256, 2, "Y"),
    ("102", 270, 2, "G"), ("114", 316, 2, "P"), ("114", 330, 2, "P"), ("104", 344, 2, "G"),
    ("89", 214, 3, "G"), ("74", 228, 3, "G"), ("91", 242, 3, "G"), ("91", 256, 3, "G"),
    ("100", 270, 3, "G"), ("106", 316, 3, "G"), ("113", 330, 3, "P"), ("106", 344, 3, "G"),
    ("69", 214, 4, "Y"), ("96", 228, 4, "G"), ("100", 316, 4, "G"), ("97", 330, 4, "G"),
]
OLD = {(214, 1): "109", (214, 2): "110", (214, 3): "89", (214, 4): "69",
       (228, 1): "113", (228, 2): "126", (228, 3): "74", (228, 4): "96",
       (242, 1): "80", (242, 2): "0", (242, 3): "91",
       (256, 1): "99", (256, 2): "0", (256, 3): "91",
       (270, 2): "102", (270, 3): "100",
       (316, 1): "90", (316, 2): "114", (316, 3): "106", (316, 4): "100",
       (330, 1): "84", (330, 2): "114", (330, 3): "113", (330, 4): "97",
       (344, 1): "77", (344, 2): "104", (344, 3): "106", (358, 1): "84"}
PILL_OLD = {(76, 192): "114", (194, 192): "115", (313, 192): "96", (432, 192): "90",
            (76, 294): "84", (194, 294): "105", (313, 294): "108", (432, 294): "99"}

CELL = {(214, 1): "中投", (214, 2): "近投", (214, 3): "拦截", (214, 4): "盖帽",
        (228, 1): "三分", (228, 2): "上篮", (228, 3): "抢断", (228, 4): "内线防守",
        (242, 1): "抛投", (242, 2): "原地灌篮", (242, 3): "外线防守",
        (256, 1): "罚球", (256, 2): "突破灌篮", (256, 3): "争抢",
        (270, 2): "造犯规", (270, 3): "横移速度",
        (316, 1): "背身后仰", (316, 2): "控球", (316, 3): "无球速度", (316, 4): "进攻篮板",
        (330, 1): "背身控制", (330, 2): "接球", (330, 3): "持球速度", (330, 4): "防守篮板",
        (344, 1): "背身勾射", (344, 2): "传球", (344, 3): "弹跳", (358, 1): "力量"}
PCELL = {(76, 192): "投射", (194, 192): "终结", (313, 192): "外防", (432, 192): "内防",
         (76, 294): "背身", (194, 294): "组织", (313, 294): "运动", (432, 294): "篮板"}


def alpha_of(patch, bg, ink):
    patch = np.asarray(patch, float)
    bg = np.broadcast_to(np.asarray(bg, float), patch.shape)
    d = bg - np.asarray(ink, float)
    dd = (d * d).sum(axis=2, keepdims=True)
    dd[dd < 1e-6] = 1.0
    return np.clip(((bg - patch) * d).sum(axis=2, keepdims=True) / dd, 0, 1)[..., 0]


def inpaint(region, mask, iters=500):
    out = region.copy()
    if not mask.any():
        return out
    out[mask] = region[~mask].reshape(-1, 3).mean(axis=0)
    for _ in range(iters):
        avg = (np.roll(out, 1, 0) + np.roll(out, -1, 0) + np.roll(out, 1, 1) + np.roll(out, -1, 1)) / 4.0
        out[mask] = avg[mask]
    return out


def dilate(m, n=1):
    for _ in range(n):
        g = m.copy()
        g[1:] |= m[:-1]; g[:-1] |= m[1:]; g[:, 1:] |= m[:, :-1]; g[:, :-1] |= m[:, 1:]
        m = g
    return m


def font_alpha(ch, h, path=FD, size=160):
    f = ImageFont.truetype(path, size)
    img = Image.new("L", (size * 3, size * 3), 0)
    ImageDraw.Draw(img).text((size, size // 3), ch, font=f, fill=255)
    a = np.asarray(img).astype(float) / 255
    ys, xs = np.where(a > 0.02)
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    w = max(1, int(round(h * a.shape[1] / a.shape[0])))
    return np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)).astype(float) / 255


def thicken(a, amt=0.4):
    m = np.maximum.reduce([np.roll(a, 1, 0), np.roll(a, -1, 0), np.roll(a, 1, 1), np.roll(a, -1, 1), a])
    return np.clip(a + amt * (m - a), 0, 1)


def cls_of(v):
    n = int(v)
    return "Y" if n < 80 else ("G" if n < 110 else "P")


# 正文数字字形（原卡复用 + 矢量补字）
atlas = {}
for v, y, c, k in RUNS:
    n = len(v)
    x0 = RX[c] - ADV * n
    for i, ch in enumerate(v):
        atlas.setdefault((k, ch), alpha_of(A[y:y + 10, x0 + ADV * i:x0 + ADV * (i + 1)], B, INK[k]))

_g5 = font_alpha("5", 10)
five = np.zeros((10, 8))
off = max(0, (8 - _g5.shape[1]) // 2)
five[:, off:off + _g5.shape[1]] = _g5
for k in "GPY":
    atlas[(k, "5")] = five


def body_glyph(k, ch):
    if (k, ch) in atlas:
        return atlas[(k, ch)]
    for kk in "GPY":
        if (kk, ch) in atlas:
            return atlas[(kk, ch)]
    g = font_alpha(ch, 10)
    cell = np.zeros((10, 8))
    cell[:, :min(8, g.shape[1])] = g[:, :8]
    return cell


def pill_tpl(x, y):
    base = A[y:y + 12, x:x + 24].copy()
    for r in range(12):
        left = base[r, 2].copy()
        right = base[r, 21].copy()
        for c in range(3, 21):
            t = (c - 2) / 19.0
            base[r, c] = left * (1 - t) + right * t
    return base


TPL = {"P": pill_tpl(76, 192), "G": pill_tpl(313, 294)}
TPL["Y"] = np.repeat(TPL["G"].mean(axis=2)[..., None], 3, axis=2)

PILL_DIGIT = {}
for ch in "0123456789":
    g = font_alpha(ch, 8)
    cell = np.zeros((8, 6))
    o = max(0, (6 - g.shape[1]) // 2)
    cell[:, o:o + g.shape[1]] = g
    PILL_DIGIT[ch] = thicken(cell, 0.4)

# 人物区
NAME_REG = (46, 100, 100, 121)
POS_REG = (54, 120, 98, 134)
reg_name = A[NAME_REG[1]:NAME_REG[3], NAME_REG[0]:NAME_REG[2]]
m_name = dilate((reg_name.mean(axis=2) < 160) & (reg_name[:, :, 0] - reg_name[:, :, 1] > 12), 1)
ysn, xsn = np.where(m_name)
NAME_BOX = (NAME_REG[0] + xsn.min(), NAME_REG[1] + ysn.min(), NAME_REG[0] + xsn.max(), NAME_REG[1] + ysn.max())
reg_pos = A[POS_REG[1]:POS_REG[3], POS_REG[0]:POS_REG[2]]
m_pos = dilate(reg_pos.mean(axis=2) < 165, 1)
ysp, xsp = np.where(m_pos)
POS_BOX = (POS_REG[0] + xsp.min(), POS_REG[1] + ysp.min(), POS_REG[0] + xsp.max(), POS_REG[1] + ysp.max())

# 身高 / 体重
INFO_CELLS = {"height": ([(224, 231), (232, 239), (240, 248)], 69, 78, "170"),
              "weight": ([(227, 235), (236, 244)], 96, 105, "56")}
INF_ATLAS = {}
for key, (cells, y0, y1, chars) in INFO_CELLS.items():
    for (cx0, cx1), ch in zip(cells, chars):
        reg = A[y0 - 1:y1 + 1, cx0 - 1:cx1 + 1]
        m = dilate(reg.mean(axis=2) > 140, 1)
        bgc = inpaint(reg, m, 400)
        al = alpha_of(reg, bgc, np.array([250.0, 250.0, 250.0]))
        rows = np.where(al.max(axis=1) > 0.1)[0]
        INF_ATLAS[ch] = al[rows.min():rows.max() + 1, :]
INF_BASE = {"height": 78, "weight": 105}

# 总评
INK_BADGE = np.array([114.0, 6.0, 128.0])
BADGE_CELLS = [(103, 110), (112, 119), (120, 128)]
BADGE_REG = (102, 63, 129, 76)
reg_b = A[BADGE_REG[1]:BADGE_REG[3], BADGE_REG[0]:BADGE_REG[2]]
m_b = dilate((reg_b.mean(axis=2) < 175) & (np.abs(reg_b - INK_BADGE).max(axis=2) < 70), 1)
BG_BADGE = inpaint(reg_b, m_b, 500)
AL_BADGE = alpha_of(reg_b, BG_BADGE, INK_BADGE)
BADGE_G = {}
for (cx0, cx1), ch in zip(BADGE_CELLS, "124"):
    g = AL_BADGE[:, cx0 - BADGE_REG[0]:cx1 - BADGE_REG[0]]
    rows = np.where(g.max(axis=1) > 0.12)[0]
    gg = g[rows.min():rows.max() + 1, :]
    cols = np.where(gg.max(axis=0) > 0.12)[0]
    BADGE_G[ch] = gg[:, cols.min():cols.max() + 1]
for ch in "0356789":
    g = font_alpha(ch, 11)
    cell = np.zeros((11, 7))
    o = max(0, (7 - g.shape[1]) // 2)
    cell[:, o:o + g.shape[1]] = g
    BADGE_G[ch] = thicken(cell, 0.45)
BADGE_X = [c[0] for c in BADGE_CELLS]
BADGE_BASE = 74


CARD_BOX = (4, 147, 2, 151)          # x0, x1, y0, y1（左上角卡面）
TEXT_BOXES = [(46, 99, 96, 117),     # 姓名
              (52, 118, 100, 136),   # 位置
              (102, 62, 129, 78)]    # 总评数字
CHIP_BOX = (16, 86, 46, 106)          # Lv.1 白字


def _gold_bg(h, w):
    """参考卡背：浅香槟底 + 斜向细金线 + 左上柔光。"""
    rng = np.random.default_rng(3)
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    u = xx / max(1.0, w - 1.0)
    v = yy / max(1.0, h - 1.0)

    t = np.clip(0.62 * v + 0.38 * u, 0, 1)
    c0 = np.array([253.0, 248.0, 234.0])
    c1 = np.array([250.0, 234.0, 192.0])
    c2 = np.array([236.0, 202.0, 136.0])
    m1 = np.clip(t / 0.60, 0, 1)
    m2 = np.clip((t - 0.60) / 0.40, 0, 1)
    img = c0 * (1 - m1)[..., None] + c1 * m1[..., None]
    img = img * (1 - m2)[..., None] + c2 * m2[..., None]

    ang = np.deg2rad(33.0)
    s = xx * np.cos(ang) + yy * np.sin(ang)
    for (period, width, amp, col) in [(7.6, 0.62, 0.22, (206.0, 172.0, 104.0)),
                                      (7.6, 2.60, 0.06, (214.0, 182.0, 118.0)),
                                      (23.0, 0.70, 0.10, (198.0, 162.0, 96.0))]:
        ph = np.mod(s, period) / period
        d = (ph - 0.5) * period
        line = np.exp(-(d / width) ** 2) * amp
        img = img * (1 - line[..., None]) + np.array(col) * line[..., None]

    r = np.sqrt((u * 1.05) ** 2 + (v * 0.95) ** 2)
    img += (np.exp(-(r / 0.55) ** 2) * 8.0)[..., None] * np.array([1.0, 0.98, 0.92])

    vig = 1.0 - 0.10 * np.clip((np.sqrt((u - 0.5) ** 2 + (v - 0.45) ** 2) - 0.45) / 0.4, 0, 1)
    img *= vig[..., None]
    img += rng.normal(0, 1.2, (h, w, 1))
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.45))
    return np.asarray(im).astype(float)


def _soft(mask, blur=0.9, dil=1):
    a = mask.astype(float)
    for _ in range(dil):
        g = a.copy()
        g[1:] = np.maximum(g[1:], a[:-1]); g[:-1] = np.maximum(g[:-1], a[1:])
        g[:, 1:] = np.maximum(g[:, 1:], a[:, :-1]); g[:, :-1] = np.maximum(g[:, :-1], a[:, 1:])
        a = g
    im = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(im).astype(float) / 255.0


def goldify(arr):
    """金卡卡背：金黄渐变 + 左上斜射光；姓名牌、总评、文字、Lv.1、暗部保持原样。"""
    out = arr.copy()
    x0, x1, y0, y1 = CARD_BOX
    sub = out[y0:y1, x0:x1]
    h, w, _ = sub.shape
    hsv = np.asarray(Image.fromarray(np.clip(sub, 0, 255).astype(np.uint8)).convert("HSV")).astype(float)
    hh = hsv[:, :, 0] * 360.0 / 255.0
    ss = hsv[:, :, 1] / 255.0
    vv = hsv[:, :, 2] / 255.0
    ys, xs = np.mgrid[0:h, 0:w].astype(float)

    # ---- 姓名牌斜边 ----
    light = (ss < 0.32) & (vv > 0.58)
    edges = {}
    for xx_ in range(20, 132):
        col = light[85:, xx_]
        for i in range(len(col) - 3):
            if col[i] and col[i + 1] and col[i + 2]:
                edges[xx_] = 85 + i
                break
    if len(edges) > 10:
        ex = np.array(list(edges.keys()), float)
        ey = np.array(list(edges.values()), float)
        pa, pb = np.polyfit(ex, ey, 1)
    else:
        pa, pb = -0.09, 106.0
    edge = pa * xs + pb
    plate = np.clip((ys - edge) / 2.0 + 0.5, 0, 1) * np.clip((136.5 - ys) / 1.5 + 0.5, 0, 1)

    # ---- 总评六边形 ----
    br = np.zeros((h, w), bool)
    br[40:98, 84:144] = True
    badge = br & (ss < 0.45) & (vv > 0.55)

    # ---- Lv.1 徽标 ----
    cb = CHIP_BOX
    chip = np.zeros((h, w), bool)
    chip[cb[1] - y0:cb[3] - y0, cb[0] - x0:cb[2] - x0] = True
    chip = chip & (ss < 0.32) & (vv > 0.70)

    # ---- 文字墨迹 ----
    ink = (vv < 0.70) & (ss > 0.28) & (hh > 240) & (hh < 340)
    txt = np.zeros((h, w), bool)
    for (bx0, by0, bx1, by1) in TEXT_BOXES:
        txt[by0 - y0:by1 - y0, bx0 - x0:bx1 - x0] = True
    ink = ink & txt

    # ---- 卡片边缘暗部 ----
    shadow = ((xs < 15) | (ys > 145)) & (vv < 0.55)

    protect = np.maximum.reduce([_soft(plate, 0.6, 0),
                                 _soft(badge, 0.6, 0),
                                 _soft(chip, 0.8, 1),
                                 _soft(ink, 0.7, 1),
                                 _soft(shadow, 1.2, 1)])
    a = np.clip(1.0 - protect, 0, 1)
    a[int(137 - y0):, :] = 1.0
    a = a[..., None]

    grad = _gold_bg(h, w)
    sub2 = sub * (1 - a) + grad * a
    # 姓名牌下方：深棕底 + 金点装饰带
    yb = int(133 - y0)
    band_h = h - yb
    bgrad = np.linspace(0, 1, band_h)[:, None, None]
    brown0 = np.array([64.0, 45.0, 18.0])
    brown1 = np.array([34.0, 23.0, 9.0])
    band = brown0 * (1 - bgrad) + brown1 * bgrad
    band = np.repeat(band, w, axis=1)
    dot = np.zeros((band_h, w, 1))
    sp = 9.0
    ph = (np.mod(xs[yb:, :], sp) - sp / 2) ** 2 + (np.mod(ys[yb:, :], sp) - sp / 2) ** 2
    dot = (np.exp(-ph / 2.6) * 0.85)[..., None]
    band = band * (1 - dot) + np.array([212.0, 174.0, 96.0]) * dot
    sub2[yb:, :] = band
    out[y0:y1, x0:x1] = sub2
    return out


def build(p):
    out = A.copy()
    for (row, col), v in p["stats"].items():
        k = cls_of(v)
        n = max(len(OLD[(row, col)]), len(v))
        out[row:row + 10, RX[col] - ADV * n:RX[col]] = B
        ink = np.array(INK[k])
        xs2 = RX[col] - ADV * len(v)
        for i, ch in enumerate(v):
            al = body_glyph(k, ch)
            cell = out[row:row + 10, xs2 + ADV * i:xs2 + ADV * (i + 1)]
            cell[:] = al[..., None] * ink + (1 - al[..., None]) * B

    for pos, v in p["pills"].items():
        k = cls_of(v)
        x, y = pos
        out[y:y + 12, x:x + 24] = TPL[k]
        st = 4 if len(v) == 3 else 6
        for i, ch in enumerate(v):
            al = PILL_DIGIT[ch]
            reg2 = out[y + 2:y + 10, x + st + 6 * i:x + st + 6 * (i + 1)]
            reg2[:] = al[..., None] * 250.0 + (1 - al[..., None]) * reg2

    y0, y1 = NAME_REG[1], POS_REG[3]
    region = A[y0:y1, 40:104]
    m = np.zeros(region.shape[:2], bool)
    m[NAME_BOX[1] - y0:NAME_BOX[3] - y0 + 1, NAME_BOX[0] - 40:NAME_BOX[2] - 40 + 1] = True
    m[POS_BOX[1] - y0:POS_BOX[3] - y0 + 1, POS_BOX[0] - 40:POS_BOX[2] - 40 + 1] = True
    out[y0:y1, 40:104][m] = inpaint(region, m, 600)[m]

    layer = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(layer)
    size = 14 if len(p["name"]) <= 3 else 11
    d.text((49, NAME_BOX[3] + 1), p["name"], font=ImageFont.truetype(FB, size), fill=255, anchor="ls")
    pf = ImageFont.truetype(FB, 10)
    chars = list(p["pos"])
    widths = [d.textlength(ch, font=pf) for ch in chars]
    track = 1.0
    xx = 76 - (sum(widths) + track * (len(chars) - 1)) / 2.0
    for ch, wd in zip(chars, widths):
        d.text((xx, POS_BOX[3] - 1), ch, font=pf, fill=255, anchor="ls")
        xx += wd + track
    layer = layer.filter(ImageFilter.GaussianBlur(0.4))
    al = np.asarray(layer).astype(float)[..., None] / 255
    out = out * (1 - al) + np.array([104.0, 10.0, 104.0]) * al

    hm = dilate(A[22:50, 148:214].mean(axis=2) > 170, 1)
    out[22:50, 148:214][hm] = inpaint(A[22:50, 148:214], hm, 400)[hm]
    layer = Image.new("L", (W, H), 0)
    ImageDraw.Draw(layer).text((153, 45), p["name"], font=ImageFont.truetype(FB, 18), fill=255, anchor="ls")
    al = np.asarray(layer).astype(float)[..., None] / 255
    out = out * (1 - al) + np.array([252.0, 252.0, 252.0]) * al

    out[BADGE_REG[1]:BADGE_REG[3], BADGE_REG[0]:BADGE_REG[2]] = BG_BADGE
    for i, ch in enumerate(p["rating"]):
        g = BADGE_G[ch]
        ytop = BADGE_BASE - g.shape[0] + 1
        seg = out[ytop:ytop + g.shape[0], BADGE_X[i]:BADGE_X[i] + g.shape[1]]
        a = np.clip(g[..., None], 0, 1)
        seg[:] = a * INK_BADGE + (1 - a) * seg

    for key, v in (("height", p["height"]), ("weight", p["weight"])):
        cells, y0_, y1_, chars = INFO_CELLS[key]
        for (cx0, cx1) in cells:
            r = A[y0_ - 1:y1_ + 1, cx0 - 1:cx1 + 1]
            mm = dilate(r.mean(axis=2) > 140, 1)
            out[y0_ - 1:y1_ + 1, cx0 - 1:cx1 + 1][mm] = inpaint(r, mm, 400)[mm]
        base_y = INF_BASE[key]
        n = len(v)
        xstart = 236 - 4 * n
        for i, ch in enumerate(v):
            g = INF_ATLAS[ch] if ch in INF_ATLAS else body_glyph("G", ch)
            hh = g.shape[0]
            yy2 = base_y - hh + 1
            seg = out[yy2:base_y + 1, xstart + 8 * i:xstart + 8 * i + g.shape[1]]
            a = np.clip(g[..., None], 0, 1)
            seg[:] = a * np.array([250.0, 250.0, 250.0]) + (1 - a) * seg

    if p.get("gold"):
        out = goldify(out)

    out_path = os.path.join(OUTDIR, f"{p['name']}卡片详情.png")
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(out_path)
    print("saved", out_path)
    return out_path


PLAYERS = {
    "王梓豪": dict(name="王梓豪", pos="SF | SG", height="173", weight="58", rating="117", gold=False, vals={
        "投射": 100, "中投": 110, "三分": 96, "抛投": 90, "罚球": 88,
        "终结": 92, "近投": 105, "上篮": 76, "原地灌篮": 0, "突破灌篮": 0, "造犯规": 100,
        "组织": 98, "控球": 100, "接球": 103, "传球": 92,
        "外防": 82, "拦截": 84, "抢断": 83, "外线防守": 85, "争抢": 81, "横移速度": 79,
        "内防": 77, "盖帽": 70, "内线防守": 84,
        "背身": 76, "背身后仰": 75, "背身控制": 78, "背身勾射": 70, "力量": 80,
        "运动": 90, "无球速度": 83, "持球速度": 93, "弹跳": 93,
        "篮板": 95, "进攻篮板": 90, "防守篮板": 100}),
    "吴大庆": dict(name="吴大庆", pos="C", height="180", weight="96", rating="125", gold=False, vals={
        "投射": 113, "中投": 112, "三分": 117, "抛投": 109, "罚球": 110,
        "终结": 107, "近投": 112, "上篮": 106, "原地灌篮": 0, "突破灌篮": 0, "造犯规": 102,
        "组织": 110, "控球": 111, "接球": 113, "传球": 104,
        "外防": 101, "拦截": 118, "抢断": 100, "外线防守": 108, "争抢": 98, "横移速度": 75,
        "内防": 110, "盖帽": 113, "内线防守": 106,
        "背身": 108, "背身后仰": 115, "背身控制": 105, "背身勾射": 100, "力量": 114,
        "运动": 56, "无球速度": 55, "持球速度": 58, "弹跳": 50,
        "篮板": 116, "进攻篮板": 120, "防守篮板": 113}),
    "张翊锋": dict(name="张翊锋", pos="SG | SF", height="175", weight="66", rating="122", gold=False, vals={
        "投射": 102, "中投": 98, "三分": 102, "抛投": 107, "罚球": 99,
        "终结": 115, "近投": 111, "上篮": 120, "原地灌篮": 0, "突破灌篮": 0, "造犯规": 100,
        "组织": 98, "控球": 103, "接球": 93, "传球": 100,
        "外防": 107, "拦截": 110, "抢断": 109, "外线防守": 109, "争抢": 107, "横移速度": 99,
        "内防": 89, "盖帽": 88, "内线防守": 90,
        "背身": 96, "背身后仰": 100, "背身控制": 91, "背身勾射": 85, "力量": 99,
        "运动": 106, "无球速度": 102, "持球速度": 110, "弹跳": 105,
        "篮板": 100, "进攻篮板": 105, "防守篮板": 95}),
    "许宇哲": dict(name="许宇哲", pos="C", height="182", weight="60", rating="121", vals={
        "投射": 94, "中投": 104, "三分": 89, "抛投": 90, "罚球": 92,
        "终结": 105, "近投": 116, "上篮": 95, "原地灌篮": 0, "突破灌篮": 0, "造犯规": 84,
        "组织": 93, "控球": 87, "接球": 100, "传球": 98,
        "外防": 105, "拦截": 108, "抢断": 84, "外线防守": 115, "争抢": 110, "横移速度": 77,
        "内防": 107, "盖帽": 115, "内线防守": 100,
        "背身": 100, "背身后仰": 88, "背身控制": 97, "背身勾射": 70, "力量": 114,
        "运动": 79, "无球速度": 80, "持球速度": 72, "弹跳": 90,
        "篮板": 118, "进攻篮板": 122, "防守篮板": 115}),
    "杨喆凯": dict(name="杨喆凯", pos="SF", height="162", weight="65", rating="118", vals={
        "投射": 79, "中投": 86, "三分": 75, "抛投": 77, "罚球": 80,
        "终结": 104, "近投": 117, "上篮": 97, "原地灌篮": 0, "突破灌篮": 0, "造犯规": 90,
        "组织": 102, "控球": 102, "接球": 110, "传球": 95,
        "外防": 77, "拦截": 78, "抢断": 76, "外线防守": 80, "争抢": 75, "横移速度": 73,
        "内防": 73, "盖帽": 63, "内线防守": 82,
        "背身": 90, "背身后仰": 89, "背身控制": 85, "背身勾射": 85, "力量": 103,
        "运动": 81, "无球速度": 77, "持球速度": 87, "弹跳": 79,
        "篮板": 82, "进攻篮板": 82, "防守篮板": 82}),
    "姚嘉霖": dict(name="姚嘉霖", pos="SG | SF", height="177", weight="59", rating="121", vals={
        "投射": 101, "中投": 108, "三分": 103, "抛投": 93, "罚球": 90,
        "终结": 111, "近投": 114, "上篮": 118, "原地灌篮": 0, "突破灌篮": 0, "造犯规": 100,
        "组织": 98, "控球": 106, "接球": 90, "传球": 98,
        "外防": 102, "拦截": 105, "抢断": 97, "外线防守": 99, "争抢": 103, "横移速度": 107,
        "内防": 86, "盖帽": 80, "内线防守": 90,
        "背身": 91, "背身后仰": 97, "背身控制": 96, "背身勾射": 80, "力量": 88,
        "运动": 108, "无球速度": 96, "持球速度": 117, "弹跳": 107,
        "篮板": 103, "进攻篮板": 109, "防守篮板": 99}),
}

if __name__ == "__main__":
    names = sys.argv[1:] or list(PLAYERS)
    for n in names:
        p = PLAYERS[n]
        stats = {cell: str(p["vals"][name]) for cell, name in CELL.items()}
        pills = {pos: str(p["vals"][name]) for pos, name in PCELL.items()}
        build(dict(name=p["name"], pos=p["pos"], height=p["height"], weight=p["weight"],
                   rating=p["rating"], stats=stats, pills=pills, gold=p.get("gold", False)))






















