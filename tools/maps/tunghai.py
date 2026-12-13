#!/usr/bin/env python3
"""為 2027 東海大學故事盃馬拉松（21K / 8.4K / 4.2K）產生 GPX、route.json 與高解析校園賽道地圖 map.png。

純 Pillow + Noto Sans CJK 2x 超採樣渲染（無 matplotlib 依賴），直接依實測 57 點座標與校園地景繪製：
- 台灣大道四段、約農路、力行路、篤信路、東海路、牧場東路、工業區一路
- 東海湖、普濟坑溪／南側溪流、東海牧場大草坪、東海湖東側大會草坪、體育館運動場
- 路思義教堂三角形地標與各校園建物標註
- 7 階坡度配色賽道、8 字型雙翼半透明底色、力行路雙向錯位箭頭、水站、地標與比例尺／指北針

用法：
  python3 tools/maps/tunghai.py           # 產生 3 組 route.gpx、route.json 與 map.png
  python3 tools/maps/tunghai.py --gpx     # 只更新 route.gpx 與 route.json
  python3 tools/maps/tunghai.py --map     # 只重繪 map.png
"""
import datetime
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOOLS_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if TOOLS_DIR not in sys.path:
    sys.path.insert(0, TOOLS_DIR)
import build_route

FONT_BOLD = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
FONT_REG = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'

# 112 點 1 圈實測道路中心線座標 [lat, lon, elev_m]
# 來源：OpenStreetMap 東海大學實測路網（對照 2027 Focusline 官方 4.2K 路線圖與實跑 GPS 軌跡，原長 4187.03 m）
# 海拔：Copernicus 30 m DEM 去除建物雜訊並以實跑氣壓計（125–187 m）校準（124.0–187.5 m）
RAW_1LAP = [
    (24.179889, 120.609685, 134.0), (24.179968, 120.609175, 136.1), (24.180029, 120.608778, 138.3), (24.180089, 120.608380, 140.8),
    (24.180150, 120.607983, 143.3), (24.180184, 120.607535, 145.3), (24.179999, 120.607073, 145.9), (24.179862, 120.606897, 145.9),
    (24.179751, 120.606902, 145.9), (24.179631, 120.606939, 145.8), (24.179156, 120.607012, 145.5), (24.178682, 120.607086, 145.1),
    (24.178207, 120.607160, 144.8), (24.177920, 120.607304, 144.3), (24.177570, 120.607428, 143.4), (24.177221, 120.607553, 142.6),
    (24.177146, 120.607550, 142.5), (24.176799, 120.607416, 142.3), (24.176453, 120.607282, 142.0), (24.176106, 120.607148, 141.1),
    (24.175861, 120.607077, 140.4), (24.175743, 120.607068, 140.0), (24.175704, 120.607036, 139.9), (24.175247, 120.606871, 138.9),
    (24.175147, 120.606874, 138.8), (24.174750, 120.606704, 139.6), (24.174845, 120.606398, 141.1), (24.175013, 120.606030, 143.7),
    (24.175165, 120.605578, 146.3), (24.175317, 120.605127, 147.9), (24.175376, 120.605034, 148.3), (24.175638, 120.604824, 149.9),
    (24.176056, 120.604323, 154.9), (24.176266, 120.604032, 156.7), (24.176476, 120.603741, 158.5), (24.176629, 120.603415, 161.3),
    (24.176734, 120.602922, 165.1), (24.176741, 120.602712, 166.1), (24.176711, 120.602679, 166.3), (24.176718, 120.602608, 166.5),
    (24.176876, 120.601958, 168.8), (24.177127, 120.601619, 170.1), (24.177203, 120.601356, 170.9), (24.177264, 120.600943, 173.2),
    (24.177326, 120.600531, 177.2), (24.177383, 120.600369, 179.3), (24.177470, 120.599962, 183.8), (24.177510, 120.599660, 185.9),
    (24.177560, 120.599580, 186.4), (24.177666, 120.599548, 186.8), (24.177711, 120.599614, 187.1), (24.177995, 120.599768, 187.5),
    (24.178279, 120.599921, 187.4), (24.178694, 120.600061, 186.6), (24.179109, 120.600201, 185.5), (24.179525, 120.600340, 184.2),
    (24.179498, 120.600387, 184.0), (24.179212, 120.600913, 181.1), (24.179171, 120.601053, 180.3), (24.179012, 120.601290, 178.5),
    (24.178800, 120.601750, 174.9), (24.178557, 120.602200, 172.3), (24.178436, 120.602618, 171.0), (24.178316, 120.603036, 169.6),
    (24.178195, 120.603454, 167.7), (24.178096, 120.603884, 165.5), (24.177997, 120.604314, 162.9), (24.177898, 120.604744, 159.9),
    (24.177799, 120.605174, 157.0), (24.178123, 120.605241, 155.5), (24.178446, 120.605308, 154.6), (24.178783, 120.605435, 154.1),
    (24.179120, 120.605562, 153.7), (24.179458, 120.605689, 152.9), (24.179395, 120.606154, 151.0), (24.179573, 120.606528, 148.9),
    (24.179751, 120.606902, 147.3), (24.179862, 120.606897, 147.0), (24.179999, 120.607073, 146.5), (24.180184, 120.607535, 145.4),
    (24.180150, 120.607983, 143.5), (24.180085, 120.608408, 140.8), (24.180019, 120.608834, 137.8), (24.179954, 120.609259, 134.8),
    (24.179889, 120.609685, 131.7), (24.179852, 120.610048, 129.2), (24.179816, 120.610411, 127.6), (24.179780, 120.610774, 126.9),
    (24.179772, 120.611065, 126.4), (24.179780, 120.611298, 126.2), (24.179905, 120.611840, 125.5), (24.180163, 120.612296, 125.0),
    (24.180349, 120.612506, 124.9), (24.180507, 120.612673, 124.8), (24.180927, 120.612957, 124.8), (24.180520, 120.612894, 124.6),
    (24.180113, 120.612832, 124.3), (24.179706, 120.612769, 124.0), (24.179299, 120.612706, 124.3), (24.178892, 120.612643, 125.3),
    (24.178662, 120.612461, 126.0), (24.178522, 120.612258, 126.3), (24.178464, 120.612124, 126.4), (24.178430, 120.611897, 126.4),
    (24.178485, 120.611417, 125.9), (24.178541, 120.610937, 125.7), (24.178596, 120.610457, 126.7), (24.178652, 120.609977, 127.8),
    (24.178707, 120.609497, 129.2), (24.179101, 120.609559, 130.7), (24.179495, 120.609622, 132.4), (24.179889, 120.609685, 134.0),
]

PACKS = [
    ('tunghai-21k-2027', 5),
    ('tunghai-8k-2027', 2),
    ('tunghai-4k-2027', 1),
]

COL = {
    'up3': '#c62828',
    'up2': '#e8604c',
    'up1': '#f2a3a2',
    'flat': '#6b7378',
    'dn1': '#9ec5f4',
    'dn2': '#3987e5',
    'dn3': '#184f95',
}


def gk(g):
    return (
        'up3' if g >= 7 else
        'up2' if g >= 4 else
        'up1' if g >= 2 else
        'dn3' if g <= -7 else
        'dn2' if g <= -4 else
        'dn1' if g <= -2 else
        'flat'
    )


def write_gpx(rid, laps):
    pack = os.path.join(ROOT, 'app', 'src', 'main', 'assets', 'races', rid)
    pts = list(RAW_1LAP)
    for _ in range(laps - 1):
        pts.extend(RAW_1LAP[1:])
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<gpx version="1.1" creator="Run-Navigator tools/maps/tunghai.py" xmlns="http://www.topografix.com/GPX/1/1">',
        f'  <trk><name>{rid} ({laps} laps)</name><trkseg>',
    ]
    for la, lo, el in pts:
        lines.append(f'    <trkpt lat="{la:.6f}" lon="{lo:.6f}"><ele>{el:.1f}</ele></trkpt>')
    lines.extend(['  </trkseg></trk>', '</gpx>', ''])
    gpx_path = os.path.join(pack, 'route.gpx')
    with open(gpx_path, 'w', encoding='utf8') as f:
        f.write('\n'.join(lines))
    print(f'{rid}: wrote {gpx_path} ({len(pts)} trkpts, {laps} lap(s))')
    build_route.build(pack, step_m=30)


def load_font(path, size):
    if os.path.exists(path):
        return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def hex_rgba(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def draw_thick_poly(draw, pts, color, width):
    if len(pts) < 2:
        return
    draw.line(pts, fill=color, width=width, joint='curve')
    r = width / 2.0
    for px, py in pts:
        draw.ellipse((px - r, py - r, px + r, py + r), fill=color)


def draw_arrow(draw, x, y, ang, size, color, outline=None):
    ca, sa = math.cos(ang), math.sin(ang)
    tip = (x + ca * size * 1.15, y + sa * size * 1.15)
    left = (x - ca * size * 0.75 - sa * size * 0.72, y - sa * size * 0.75 + ca * size * 0.72)
    notch = (x - ca * size * 0.35, y - sa * size * 0.35)
    right = (x - ca * size * 0.75 + sa * size * 0.72, y - sa * size * 0.75 - ca * size * 0.72)
    poly = [tip, left, notch, right]
    if outline:
        draw.polygon(poly, fill=color, outline=outline)
    else:
        draw.polygon(poly, fill=color)


def draw_dashed_line(draw, p0, p1, color, width, dash=14, gap=10):
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    L = math.hypot(dx, dy)
    if L < 1:
        return
    ux, uy = dx / L, dy / L
    pos = 0.0
    while pos < L:
        e = min(L, pos + dash)
        draw.line(
            [(p0[0] + ux * pos, p0[1] + uy * pos), (p0[0] + ux * e, p0[1] + uy * e)],
            fill=color,
            width=width,
        )
        pos += dash + gap


def text_bbox_size(draw, text, font):
    b = draw.textbbox((0, 0), text, font=font)
    return b[2] - b[0], b[3] - b[1], b[0], b[1]


def draw_pill_label(draw, x, y, text, font, fg, bg, border=None, anchor='mm', pad_x=10, pad_y=5, radius=8):
    tw, th, bx0, by0 = text_bbox_size(draw, text, font)
    bw, bh = tw + pad_x * 2, th + pad_y * 2
    if anchor == 'mm':
        x0, y0 = x - bw / 2, y - bh / 2
    elif anchor == 'lm':
        x0, y0 = x, y - bh / 2
    elif anchor == 'rm':
        x0, y0 = x - bw, y - bh / 2
    elif anchor == 'mt':
        x0, y0 = x - bw / 2, y
    elif anchor == 'mb':
        x0, y0 = x - bw / 2, y - bh
    else:
        x0, y0 = x, y
    draw.rounded_rectangle((x0, y0, x0 + bw, y0 + bh), radius=radius, fill=bg, outline=border, width=2 if border else 0)
    tx = x0 + pad_x - bx0
    ty = y0 + pad_y - by0
    draw.text((tx, ty), text, font=font, fill=fg)
    return (x0, y0, x0 + bw, y0 + bh)


def draw_map(rid, laps):
    pack = os.path.join(ROOT, 'app', 'src', 'main', 'assets', 'races', rid)
    race = json.load(open(os.path.join(pack, 'race.json'), encoding='utf8'))
    route = json.load(open(os.path.join(pack, 'route.json'), encoding='utf8'))

    S = 2  # 2x supersampling -> 3200x2240 -> 1600x1120
    W, H = 1600 * S, 1120 * S
    img = Image.new('RGBA', (W, H), hex_rgba('#f6f4ee'))
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img, 'RGBA')
    dov = ImageDraw.Draw(ov, 'RGBA')

    # Viewport bounds covering campus + Taiwan Blvd + TVGH + south creek
    lat_min, lat_max = 24.1727, 24.1853
    lon_min, lon_max = 120.5974, 120.6158
    lat0 = (lat_min + lat_max) / 2
    lon0 = (lon_min + lon_max) / 2
    cx = math.cos(math.radians(lat0))

    def to_m(la, lo):
        return (lo - lon0) * cx * 111320.0, (la - lat0) * 110574.0

    x0_m, y0_m = to_m(lat_min, lon_min)
    x1_m, y1_m = to_m(lat_max, lon_max)
    map_l, map_t, map_r, map_b = 26 * S, 124 * S, W - 26 * S, H - 22 * S
    px_per_m = min((map_r - map_l) / (x1_m - x0_m), (map_b - map_t) / (y1_m - y0_m))
    mid_xm, mid_ym = (x0_m + x1_m) / 2, (y0_m + y1_m) / 2
    mid_xp, mid_yp = (map_l + map_r) / 2, (map_t + map_b) / 2

    def proj(la, lo):
        xm, ym = to_m(la, lo)
        return (mid_xp + (xm - mid_xm) * px_per_m, mid_yp - (ym - mid_ym) * px_per_m)

    # Fonts (2x)
    f_title = load_font(FONT_BOLD, 28 * S)
    f_sub = load_font(FONT_REG, 15 * S)
    f_road = load_font(FONT_BOLD, 13 * S)
    f_poi = load_font(FONT_BOLD, 14 * S)
    f_poi_sm = load_font(FONT_REG, 12 * S)
    f_badge = load_font(FONT_BOLD, 12 * S)
    f_lm = load_font(FONT_BOLD, 14 * S)
    f_leg = load_font(FONT_BOLD, 13 * S)
    f_leg_h = load_font(FONT_BOLD, 14 * S)

    # 1. Subtle campus map blocks & green meadows
    campus_poly = [
        proj(24.1818, 120.5985), proj(24.1812, 120.6148),
        proj(24.1740, 120.6148), proj(24.1738, 120.5985),
    ]
    d.polygon(campus_poly, fill=hex_rgba('#f0eee5'))

    meadows = [
        # 東海牧場大草坪（中西部草地：篤信路南側與東海路北側之間）
        [(24.1778, 120.6022), (24.1774, 120.6052), (24.1756, 120.6064), (24.1758, 120.6038), (24.1766, 120.6022)],
        # 東海湖東側大會草坪
        [(24.1808, 120.6095), (24.1809, 120.6108), (24.1795, 120.6108), (24.1795, 120.6096)],
        # 路思義教堂文理大道綠帶
        [(24.1793, 120.6003), (24.1787, 120.6025), (24.1778, 120.6022), (24.1784, 120.6000)],
        # 東海大學體育館運動場（力行路以北、東海路中路以西）
        [(24.1815, 120.6020), (24.1815, 120.6042), (24.1802, 120.6042), (24.1802, 120.6020)],
        # 第二教學區綠地
        [(24.1803, 120.6114), (24.1805, 120.6133), (24.1784, 120.6131), (24.1784, 120.6114)],
    ]
    for poly in meadows:
        d.polygon([proj(la, lo) for la, lo in poly], fill=hex_rgba('#dcebd2'), outline=hex_rgba('#c5dbb7'))

    # 2. 普濟坑溪（北側：東海湖／東大附中與台灣大道四段之間）、南側溪畔與東海湖水體
    puji_pts = [
        proj(24.1823, 120.6072), proj(24.1825, 120.6096), proj(24.1824, 120.6122), proj(24.1820, 120.6152),
    ]
    d.line(puji_pts, fill=hex_rgba('#a8d6f0'), width=7 * S, joint='curve')
    d.line(puji_pts, fill=hex_rgba('#7cbbe3'), width=2 * S, joint='curve')

    creek_pts = [
        proj(24.1766, 120.5984), proj(24.1753, 120.6012), proj(24.1743, 120.6038),
        proj(24.1736, 120.6069), proj(24.1745, 120.6102), proj(24.1753, 120.6148),
    ]
    d.line(creek_pts, fill=hex_rgba('#a8d6f0'), width=6 * S, joint='curve')
    d.line(creek_pts, fill=hex_rgba('#7cbbe3'), width=2 * S, joint='curve')

    lake_pts = [
        proj(24.1812, 120.6084), proj(24.1814, 120.6091), proj(24.1811, 120.6096),
        proj(24.1804, 120.6095), proj(24.1802, 120.6087), proj(24.1806, 120.6082),
    ]
    d.polygon(lake_pts, fill=hex_rgba('#9ed2f2'), outline=hex_rgba('#569fd4'))

    # 3. 道路網底圖（台灣大道、工業區一路東界、工業區十路南側、校園道路）
    minor_roads = [
        [(24.1833, 120.6026), (24.1790, 120.6012), (24.1782, 120.6022)],  # 約農路
        [(24.1831, 120.6064), (24.1798, 120.6077)],  # 東大附中側路
        [(24.1795, 120.6099), (24.1795, 120.6148)],  # 力行路東延接工業區一路
        [(24.1795, 120.6071), (24.1792, 120.6035)],  # 力行路西延
        [(24.1774, 120.6052), (24.1771, 120.6076)],  # 東海路中段橫接
        [(24.1781, 120.6122), (24.1765, 120.6122)],  # 二教南接路
        [(24.1846, 120.6046), (24.1833, 120.6048)],  # 榮總聯絡道
    ]
    for rpts_m in minor_roads:
        p = [proj(la, lo) for la, lo in rpts_m]
        draw_thick_poly(d, p, hex_rgba('#d7d2c6'), 9 * S)
        draw_thick_poly(d, p, hex_rgba('#ffffff'), 6 * S)

    # 工業區一路（第二教學區東側南北向邊界）
    ind1_road = [proj(24.1825, 120.6148), proj(24.1795, 120.6148), proj(24.1765, 120.6148), proj(24.1734, 120.6148)]
    draw_thick_poly(d, ind1_road, hex_rgba('#d0cabd'), 13 * S)
    draw_thick_poly(d, ind1_road, hex_rgba('#fbf9f3'), 9 * S)

    # 工業區十路（西南側背景道路）
    ind_road = [proj(24.1749, 120.5974), proj(24.1739, 120.6018), proj(24.1731, 120.6066), proj(24.1734, 120.6148)]
    draw_thick_poly(d, ind_road, hex_rgba('#d0cabd'), 12 * S)
    draw_thick_poly(d, ind_road, hex_rgba('#fbf9f3'), 8 * S)

    # 台灣大道四段（北側主幹道，貼合榮總南側與東大附中北側）
    tw_blvd = [proj(24.1840, 120.5972), proj(24.1835, 120.6046), proj(24.1830, 120.6095), proj(24.1825, 120.6160)]
    draw_thick_poly(d, tw_blvd, hex_rgba('#d8a84e'), 20 * S)
    draw_thick_poly(d, tw_blvd, hex_rgba('#f9d988'), 15 * S)
    for k in range(len(tw_blvd) - 1):
        draw_dashed_line(d, tw_blvd[k], tw_blvd[k + 1], hex_rgba('#d89b2b'), 2 * S, dash=18 * S, gap=12 * S)

    # 4. 8 字型賽道雙翼半透明玫瑰底色
    west_wing = [proj(la, lo) for la, lo, _ in RAW_1LAP[:85]]
    east_wing = [proj(la, lo) for la, lo, _ in RAW_1LAP[84:]]
    dov.polygon(west_wing, fill=hex_rgba('#e85a6b', 28))
    dov.polygon(east_wing, fill=hex_rgba('#e85a6b', 34))
    img = Image.alpha_composite(img, ov)
    d = ImageDraw.Draw(img, 'RGBA')

    # 5. 繪製 7 階坡度配色路線（外白框 + 坡度色）
    n = len(route['lat'])
    step_m = route['total_m'] / (n - 1)
    elev = route['elev']
    n1 = min(n, max(20, round(4200.0 / step_m) + 1))
    rpts = [proj(route['lat'][i], route['lon'][i]) for i in range(n1)]

    def es(i):
        return sum(elev[max(0, min(n - 1, i + k))] for k in range(-2, 3)) / 5.0

    def grade(i):
        a, b = max(0, i - 3), min(n - 1, i + 3)
        return (es(b) - es(a)) / ((b - a) * step_m) * 100.0

    # 白色襯底外框
    draw_thick_poly(d, rpts, hex_rgba('#ffffff'), 13 * S)
    for i in range(n1 - 1):
        c = hex_rgba(COL[gk(grade(i))])
        p0, p1 = rpts[i], rpts[i + 1]
        d.line([p0, p1], fill=c, width=7 * S)
        rr = 3.5 * S
        d.ellipse((p0[0] - rr, p0[1] - rr, p0[0] + rr, p0[1] + rr), fill=c)

    # 6. 力行路共用路段雙向錯位箭頭（西行黑箭頭偏南、東行紅箭頭偏北）+ 校園各段方向箭頭
    w0 = proj(24.179968, 120.609175)
    w1 = proj(24.180184, 120.607535)
    w_mid = ((w0[0] + w1[0]) / 2, (w0[1] + w1[1]) / 2 + 12 * S)
    w_ang = math.atan2(w1[1] - w0[1], w1[0] - w0[0])
    d.line([(w0[0], w0[1] + 12 * S), (w1[0], w1[1] + 12 * S)], fill=hex_rgba('#1c2023'), width=3 * S)
    draw_arrow(d, w_mid[0], w_mid[1], w_ang, 8 * S, hex_rgba('#1c2023'), outline=hex_rgba('#ffffff'))

    e0 = proj(24.180184, 120.607535)
    e1 = proj(24.179968, 120.609175)
    e_mid = ((e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2 - 12 * S)
    e_ang = math.atan2(e1[1] - e0[1], e1[0] - e0[0])
    d.line([(e0[0], e0[1] - 12 * S), (e1[0], e1[1] - 12 * S)], fill=hex_rgba('#c93a30'), width=3 * S)
    draw_arrow(d, e_mid[0], e_mid[1], e_ang, 8 * S, hex_rgba('#c93a30'), outline=hex_rgba('#ffffff'))

    arrow_segs = [
        (13, 15),   # 牧場東路（教職員宿舍路）南下
        (32, 34),   # 求真路（東大溝溪畔）西北行
        (51, 53),   # 約農路北上經路思義教堂
        (61, 63),   # 篤信路東南下坡
        (69, 71),   # 東海南路北上
        (88, 90),   # 第二教學區東行
        (95, 97),   # 第二教學區東側南下
        (104, 106), # 第二教學區南側西行
        (109, 110), # 轉北回大會
    ]
    for ia, ib in arrow_segs:
        pa, pb = proj(RAW_1LAP[ia][0], RAW_1LAP[ia][1]), proj(RAW_1LAP[ib][0], RAW_1LAP[ib][1])
        mx, my = (pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2
        ang = math.atan2(pb[1] - pa[1], pb[0] - pa[0])
        col = '#c93a30' if ia in (61, 69, 88, 95) else '#1a1e21'
        draw_arrow(d, mx, my, ang, 7.5 * S, hex_rgba(col), outline=hex_rgba('#ffffff'))

    # 7. 路思義教堂三角形圖標 + 校園 POI 標註
    chapel = proj(24.179430, 120.600110)
    ch_pts = [
        (chapel[0], chapel[1] - 15 * S),
        (chapel[0] - 12 * S, chapel[1] + 9 * S),
        (chapel[0] + 12 * S, chapel[1] + 9 * S),
    ]
    d.polygon(ch_pts, fill=hex_rgba('#ffc24a'), outline=hex_rgba('#8f4c08'))
    d.line([(chapel[0], chapel[1] - 15 * S), (chapel[0], chapel[1] + 9 * S)], fill=hex_rgba('#8f4c08'), width=2 * S)

    # 臺中榮總 (H)
    tvgh = proj(24.1848, 120.6046)
    draw_pill_label(d, tvgh[0], tvgh[1], 'H', f_badge, hex_rgba('#ffffff'), hex_rgba('#c93a30'), border=hex_rgba('#ffffff'), pad_x=7 * S, pad_y=3 * S, radius=5 * S)
    draw_pill_label(d, tvgh[0] + 18 * S, tvgh[1], '臺中榮民總醫院', f_poi_sm, hex_rgba('#8f241d'), hex_rgba('#ffffff', 225), anchor='lm', pad_x=6 * S, pad_y=3 * S)

    # 路名與校園地景文字
    road_labels = [
        (24.1833, 120.6062, '台灣大道四段', '#7d560f'),
        (24.1794, 120.6085, '力行路（雙向共用）', '#33383c'),
        (24.1783, 120.6030, '篤信路', '#4c5358'),
        (24.1760, 120.6038, '求真路（東大溝溪畔）', '#4c5358'),
        (24.1773, 120.6075, '牧場東路', '#4c5358'),
        (24.1786, 120.6052, '東海南路', '#4c5358'),
        (24.1768, 120.6148, '工業區一路', '#5a5f63'),
        (24.1733, 120.6026, '工業區十路', '#5a5f63'),
    ]
    for la, lo, txt, col in road_labels:
        px, py = proj(la, lo)
        draw_pill_label(d, px, py, txt, f_road, hex_rgba(col), hex_rgba('#ffffff', 220), pad_x=6 * S, pad_y=2 * S, radius=5 * S)

    pois = [
        (24.1812, 120.6086, '東海湖', '#115b8c', '#e6f4fc', 'mm'),
        (24.1770, 120.6036, '東海牧場大草坪', '#2c662d', '#eef7e8', 'mm'),
        (24.1813, 120.6027, '東海大學體育館', '#2f4550', '#ffffff', 'mm'),
        (24.1806, 120.6076, '東海大學音樂系', '#2f4550', '#ffffff', 'rm'),
        (24.1792, 120.6114, '第二教學區（管院）', '#2f4550', '#ffffff', 'mm'),
        (24.1823, 120.6056, '東大附中', '#2f4550', '#ffffff', 'mm'),
        (24.1821, 120.6104, '普濟坑溪', '#1b6d9e', '#eaf6fd', 'mm'),
        (24.1745, 120.6030, '東大溝溪畔', '#1b6d9e', '#eaf6fd', 'mm'),
    ]
    for la, lo, txt, fg, bg, anc in pois:
        px, py = proj(la, lo)
        draw_pill_label(d, px, py, txt, f_poi_sm, hex_rgba(fg), hex_rgba(bg, 225), anchor=anc, pad_x=6 * S, pad_y=2 * S, radius=5 * S)

    chapel_box = draw_pill_label(d, chapel[0] - 18 * S, chapel[1] - 2 * S, '路思義教堂 (185m)', f_poi, hex_rgba('#783f04'), hex_rgba('#fff8e6', 240), border=hex_rgba('#e09e24'), anchor='rm', pad_x=7 * S, pad_y=3 * S)

    # 8. 整理地標群組（先計算位置，讓水站若與地標重疊能微幅錯開顯示）
    def at_km(km):
        idx = min(n - 1, max(0, round(km * 1000 / step_m)))
        return proj(route['lat'][idx], route['lon'][idx])

    start_xy = proj(RAW_1LAP[0][0], RAW_1LAP[0][1])
    lm_groups = []
    for l in race['landmarks']:
        lx, ly = at_km(l['km'])
        grp = next((g for g in lm_groups if math.hypot(lx - g['x'], ly - g['y']) < 24 * S), None)
        if grp is None:
            lm_groups.append({'x': lx, 'y': ly, 'items': [l]})
        else:
            grp['items'].append(l)

    # 藍點水站（若靠近地標圓心則微偏至外側，確保藍點清晰可見）
    stations = race['aid']['stations']
    aid_pos = []
    for a in stations:
        ax, ay = at_km(a['km'])
        if any(math.hypot(ax - bx, ay - by) < 22 * S for bx, by in aid_pos):
            continue
        draw_x, draw_y = ax, ay
        if any(math.hypot(ax - g['x'], ay - g['y']) < 22 * S for g in lm_groups):
            draw_x += 20 * S
            draw_y += 14 * S
        aid_pos.append((ax, ay))
        rr = 8.5 * S
        d.ellipse((draw_x - rr - 2.5 * S, draw_y - rr - 2.5 * S, draw_x + rr + 2.5 * S, draw_y + rr + 2.5 * S), fill=hex_rgba('#ffffff'))
        d.ellipse((draw_x - rr, draw_y - rr, draw_x + rr, draw_y + rr), fill=hex_rgba('#1c6fbf'))

    # 9. 起終點「大會」金色徽章（位於東海湖東側草坪北緣，不壓線）& 碰撞避讓地標標籤
    hq_txt = '大會 起終點（3.11K 過站續往東）' if laps == 1 else '大會 起終點（每圈 4.2K 交會）'
    d.line([(start_xy[0], start_xy[1]), (start_xy[0] + 18 * S, start_xy[1] - 58 * S)], fill=hex_rgba('#1b1400'), width=2 * S)
    hq_box = draw_pill_label(d, start_xy[0] + 18 * S, start_xy[1] - 62 * S, hq_txt, f_lm, hex_rgba('#1b1400'), hex_rgba('#ffc24a', 248), border=hex_rgba('#1b1400'), anchor='lm', pad_x=9 * S, pad_y=4 * S, radius=8 * S)

    placed_boxes = [
        hq_box,
        chapel_box,
        (lx0_res := W - 26 * S - 228 * S, 134 * S, W - 26 * S, 134 * S + 206 * S),
    ]
    for g in lm_groups:
        items = g['items']
        is_start_spot = math.hypot(g['x'] - start_xy[0], g['y'] - start_xy[1]) < 26 * S
        is_cut = any(it.get('cut') for it in items)
        if is_start_spot:
            badge = '起終' if any(it['n'] == '終' for it in items) else '起'
        elif len(items) == 1:
            badge = items[0]['n']
        elif len(items) == 2:
            badge = items[0]['n'] + '·' + items[1]['n']
        else:
            badge = items[0]['n'] + '–' + items[-1]['n']

        gx, gy = g['x'], g['y']
        cr = 13 * S if len(badge) <= 2 else 15 * S
        fill_c = '#c93a30' if is_cut else '#14191c'
        d.ellipse((gx - cr - 2.5 * S, gy - cr - 2.5 * S, gx + cr + 2.5 * S, gy + cr + 2.5 * S), fill=hex_rgba('#ffffff'))
        d.ellipse((gx - cr, gy - cr, gx + cr, gy + cr), fill=hex_rgba(fill_c))
        tw, th, bx0, by0 = text_bbox_size(d, badge, f_badge)
        d.text((gx - tw / 2 - bx0, gy - th / 2 - by0), badge, font=f_badge, fill=hex_rgba('#ffffff'))
        placed_boxes.append((gx - cr, gy - cr, gx + cr, gy + cr))

        if is_start_spot:
            continue
        if len(items) == 1:
            lbl = f"{items[0]['n']} {items[0]['name']} ({items[0]['km']}K)"
        else:
            ns = '/'.join(it['n'] for it in items)
            kms = '/'.join(f"{it['km']}K" for it in items[:2]) + ('…' if len(items) > 2 else '')
            base_name = items[0]['name'].split(' ')[-1]
            lbl = f"{ns} {base_name} ({kms})"

        tw, th, _, _ = text_bbox_size(d, lbl, f_lm)
        bw, bh = tw + 16 * S, th + 8 * S
        cands = [
            (gx + 18 * S, gy - bh / 2),
            (gx - 18 * S - bw, gy - bh / 2),
            (gx - bw / 2, gy - 22 * S - bh),
            (gx - bw / 2, gy + 22 * S),
            (gx + 18 * S, gy + 16 * S),
            (gx - 18 * S - bw, gy + 16 * S),
            (gx + 18 * S, gy - 18 * S - bh),
            (gx - 18 * S - bw, gy - 18 * S - bh),
        ]
        best = None
        for cx0, cy0 in cands:
            box = (cx0, cy0, cx0 + bw, cy0 + bh)
            ov_score = 0
            for q in placed_boxes:
                if not (box[2] < q[0] or box[0] > q[2] or box[3] < q[1] or box[1] > q[3]):
                    ix = min(box[2], q[2]) - max(box[0], q[0])
                    iy = min(box[3], q[3]) - max(box[1], q[1])
                    ov_score += ix * iy
            route_hit = sum(1 for rx, ry in rpts if box[0] - 4 * S < rx < box[2] + 4 * S and box[1] - 4 * S < ry < box[3] + 4 * S)
            oob = 0 if (map_l <= box[0] and box[2] <= map_r and map_t <= box[1] and box[3] <= map_b) else 100000
            sc_val = ov_score * 10 + route_hit * 400 + oob + math.hypot(cx0 + bw / 2 - gx, cy0 + bh / 2 - gy)
            if best is None or sc_val < best[0]:
                best = (sc_val, box)
        bx = best[1]
        placed_boxes.append(bx)
        draw_pill_label(d, bx[0], bx[1], lbl, f_lm, hex_rgba('#c93a30' if is_cut else '#14191c'), hex_rgba('#ffffff', 238), border=hex_rgba('#c93a30' if is_cut else '#cfd4d8'), anchor='lt', pad_x=8 * S, pad_y=4 * S, radius=6 * S)

    # 10. 頂部資訊橫幅 Header
    d.rectangle((0, 0, W, 114 * S), fill=hex_rgba('#141c20'))
    d.rectangle((0, 114 * S, W, 118 * S), fill=hex_rgba('#ffc24a'))
    gun = datetime.datetime.fromisoformat(race['time']['gun'])
    gun_str = f"{gun.month}/{gun.day} {gun.hour:02d}:{gun.minute:02d}"
    d.text((28 * S, 18 * S), f"{race['name']} 校園賽道圖", font=f_title, fill=hex_rgba('#ffffff'))
    d.text(
        (28 * S, 64 * S),
        f"{gun_str} 開跑・單圈 4.2K × {laps} 圈（{race['distance_m']/1000:.1f}K）・OSM 實測路網＋DEM 校準 124–188m（單圈 +66m）・賽後海鮮吃到飽",
        font=f_sub,
        fill=hex_rgba('#d3dde2'),
    )

    # 11. 右上圖例盒 & 右下 200 m 比例尺 + 指北針 N
    leg_w, leg_h = 228 * S, 206 * S
    lx0, ly0 = W - 26 * S - leg_w, 134 * S
    d.rounded_rectangle((lx0, ly0, lx0 + leg_w, ly0 + leg_h), radius=10 * S, fill=hex_rgba('#ffffff', 242), outline=hex_rgba('#cdd3d7'), width=2 * S)
    d.text((lx0 + 14 * S, ly0 + 10 * S), '賽道坡度・補給圖例', font=f_leg_h, fill=hex_rgba('#141c20'))
    leg_items = [
        ('#e8604c', '上坡 4–7%'),
        ('#f2a3a2', '緩上 2–4%'),
        ('#6b7378', '平路 −2–2%'),
        ('#9ec5f4', '緩下 2–4%'),
        ('#3987e5', '下坡 4–7%'),
        ('#1c6fbf', f'水站（{len(stations)} 站次）'),
    ]
    for idx, (col_h, label) in enumerate(leg_items):
        yy = ly0 + (48 + idx * 25) * S
        if '水站' in label:
            rr = 6.5 * S
            d.ellipse((lx0 + 28 * S - rr, yy - rr, lx0 + 28 * S + rr, yy + rr), fill=hex_rgba(col_h), outline=hex_rgba('#ffffff'), width=2 * S)
        else:
            d.line([(lx0 + 14 * S, yy), (lx0 + 44 * S, yy)], fill=hex_rgba(col_h), width=6 * S)
        d.text((lx0 + 54 * S, yy - 9 * S), label, font=f_leg, fill=hex_rgba('#252d31'))

    # 比例尺 200 m + 指北針
    bar_px = 200.0 * px_per_m
    sb_w = max(bar_px + 96 * S, 240 * S)
    sb_h = 68 * S
    sx0, sy0 = W - 26 * S - sb_w, H - 24 * S - sb_h
    d.rounded_rectangle((sx0, sy0, sx0 + sb_w, sy0 + sb_h), radius=10 * S, fill=hex_rgba('#ffffff', 242), outline=hex_rgba('#cdd3d7'), width=2 * S)
    bx_start = sx0 + 18 * S
    by_line = sy0 + 44 * S
    d.line([(bx_start, by_line), (bx_start + bar_px, by_line)], fill=hex_rgba('#14191c'), width=4 * S)
    d.line([(bx_start, by_line - 6 * S), (bx_start, by_line + 4 * S)], fill=hex_rgba('#14191c'), width=3 * S)
    d.line([(bx_start + bar_px, by_line - 6 * S), (bx_start + bar_px, by_line + 4 * S)], fill=hex_rgba('#14191c'), width=3 * S)
    sb_tw, _, sb_bx0, _ = text_bbox_size(d, '200 m', f_leg_h)
    d.text((bx_start + (bar_px - sb_tw) / 2 - sb_bx0, sy0 + 15 * S), '200 m', font=f_leg_h, fill=hex_rgba('#14191c'))

    # 指北針 N
    nx, ny = sx0 + sb_w - 32 * S, sy0 + 34 * S
    d.polygon([(nx, ny - 22 * S), (nx - 9 * S, ny + 6 * S), (nx, ny), (nx + 9 * S, ny + 6 * S)], fill=hex_rgba('#c93a30'))
    n_tw, _, n_bx0, _ = text_bbox_size(d, 'N', f_leg_h)
    d.text((nx - n_tw / 2 - n_bx0, ny + 8 * S), 'N', font=f_leg_h, fill=hex_rgba('#14191c'))

    # 2x LANCZOS 降採樣為 1600x1120 RGB PNG
    out_img = img.convert('RGB').resize((1600, 1120), Image.Resampling.LANCZOS)
    out_path = os.path.join(pack, 'map.png')
    out_img.save(out_path, optimize=True)
    print(f'{rid}: wrote {out_path} ({os.path.getsize(out_path) // 1024} KB)')


def main():
    args = sys.argv[1:]
    do_gpx = '--map' not in args
    do_map = '--gpx' not in args
    ids = [a for a in args if not a.startswith('--')]
    targets = [p for p in PACKS if not ids or p[0] in ids]
    for rid, laps in targets:
        if do_gpx:
            write_gpx(rid, laps)
        if do_map:
            draw_map(rid, laps)


if __name__ == '__main__':
    main()
