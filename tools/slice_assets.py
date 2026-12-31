#!/usr/bin/env python3
"""
Idle Souls asset pipeline.

Slices every sprite sheet found in assets/ into individual web-ready sprites:
  - background removal (alpha-based for RGBA sheets, border-color distance otherwise)
  - connected-component detection (union-find) or fixed grid cutting
  - per-sprite alpha feathering, trimming, downscaling
  - WebP export + manifest.json + audit contact sheet
"""
import os
import re
import json
import sys
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

SRC = 'assets'
OUT = 'web/assets'
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- mask utils

def fg_mask(im):
    """Boolean numpy mask: True = content pixel."""
    arr = np.asarray(im)
    if im.mode == 'RGBA':
        a = arr[..., 3]
        if (a < 250).any():
            return a > 24
    rgb = arr[..., :3].astype(np.float32)
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(border, axis=0)
    bd = np.sqrt(((border - bg) ** 2).sum(1))
    thr = max(14.0, float(np.percentile(bd, 99)) * 3.0)
    dist = np.sqrt(((rgb - bg) ** 2).sum(2))
    return dist > thr

def shrink(m, max_dim=560):
    h, w = m.shape
    s = max(h, w) / max_dim
    if s <= 1:
        return m.astype(np.uint8), 1.0
    nw, nh = max(1, int(w / s)), max(1, int(h / s))
    im = Image.fromarray((m * 255).astype(np.uint8)).resize((nw, nh), Image.BILINEAR)
    return (np.asarray(im) > 96).astype(np.uint8), w / nw

def dilate(m, it=2):
    m = m.astype(bool)
    for _ in range(it):
        p = np.pad(m, 1)
        m = (p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:] |
             p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:])
    return m.astype(np.uint8)

def components(m):
    """Union-find connected components. Returns boxes [x0,y0,x1,y1,area]."""
    h, w = m.shape
    lab = np.zeros((h, w), np.int32)
    parent = [0]

    def find(a):
        root = a
        while parent[root] != root:
            root = parent[root]
        while parent[a] != root:
            parent[a], a = root, parent[a]
        return root

    for y in range(h):
        for x in np.nonzero(m[y])[0]:
            up = lab[y - 1, x] if y > 0 else 0
            left = lab[y, x - 1] if x > 0 else 0
            if up and left:
                ru, rl = find(int(up)), find(int(left))
                lab[y, x] = ru
                if ru != rl:
                    parent[rl] = ru
            elif up:
                lab[y, x] = find(int(up))
            elif left:
                lab[y, x] = find(int(left))
            else:
                lab[y, x] = len(parent)
                parent.append(len(parent))
    ys, xs = np.nonzero(lab > 0)
    boxes = {}
    cache = {}
    for y, x in zip(ys.tolist(), xs.tolist()):
        l = int(lab[y, x])
        r = cache.get(l)
        if r is None:
            r = find(l)
            cache[l] = r
        b = boxes.get(r)
        if b is None:
            boxes[r] = [x, y, x, y, 1]
        else:
            if x < b[0]: b[0] = x
            if y < b[1]: b[1] = y
            if x > b[2]: b[2] = x
            if y > b[3]: b[3] = y
            b[4] += 1
    return list(boxes.values())

def reading_order(boxes):
    if not boxes:
        return boxes
    hs = sorted(b[3] - b[1] for b in boxes)
    med = hs[len(hs) // 2] or 1
    rows = []
    for b in sorted(boxes, key=lambda b: b[1] + b[3]):
        cy = (b[1] + b[3]) / 2
        placed = False
        for row in rows:
            if abs(row[0] - cy) < max(med * 0.7, 8):
                row[1].append(b)
                row[0] = float(np.mean([(bb[1] + bb[3]) / 2 for bb in row[1]]))
                placed = True
                break
        if not placed:
            rows.append([cy, [b]])
    rows.sort(key=lambda r: r[0])
    out = []
    for _, bs in rows:
        out.extend(sorted(bs, key=lambda b: b[0]))
    return out

def top_merge(boxes, n):
    """Keep the n largest boxes; merge every smaller box into the nearest kept one."""
    boxes = [list(b) for b in boxes]
    boxes.sort(key=lambda b: b[4], reverse=True)
    keep, rest = boxes[:n], boxes[n:]
    for b in rest:
        cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        best, bd = None, 1e18
        for k in keep:
            dx = (k[0] + k[2]) / 2 - cx
            dy = (k[1] + k[3]) / 2 - cy
            d = dx * dx + dy * dy
            if d < bd:
                bd, best = d, k
        best[0] = min(best[0], b[0])
        best[1] = min(best[1], b[1])
        best[2] = max(best[2], b[2])
        best[3] = max(best[3], b[3])
        best[4] += b[4]
    return keep

def detect_boxes(mask, expected, dilate_it=1):
    H, W = mask.shape
    sm, _ = shrink(mask, 560)
    if dilate_it:
        sm = dilate(sm, dilate_it)
    comps = components(sm)
    sx, sy = W / sm.shape[1], H / sm.shape[0]
    boxes = [[int(b[0] * sx), int(b[1] * sy), int((b[2] + 1) * sx) - 1,
              int((b[3] + 1) * sy) - 1, b[4] * sx * sy] for b in comps]
    boxes = [b for b in boxes if b[4] >= 0.0015 * W * H]
    if expected and len(boxes) > expected:
        boxes = top_merge(boxes, expected)
    return boxes

def grid_boxes(w, h, cols, rows, y_range=(0.0, 1.0)):
    boxes = []
    y_top, y_h = h * y_range[0], h * (y_range[1] - y_range[0])
    for r in range(rows):
        for c in range(cols):
            x0, x1 = w * c // cols, w * (c + 1) // cols
            y0 = int(y_top + y_h * r // rows)
            y1 = int(y_top + y_h * (r + 1) // rows)
            boxes.append([x0, y0, x1 - 1, y1 - 1, (x1 - x0) * (y1 - y0)])
    return boxes

def cell_bbox(mask, cell):
    """Trim a grid cell to the bounding box of its foreground mask (fast, vectorized)."""
    x0, y0, x1, y1 = cell[:4]
    sub = mask[y0:y1 + 1, x0:x1 + 1]
    ys, xs = np.nonzero(sub)
    if len(ys) == 0:
        return None
    return [x0 + int(xs.min()), y0 + int(ys.min()), x0 + int(xs.max()), y0 + int(ys.max())]

def refine_cell(mask, cell):
    """Keep components >= 6% of the largest inside a grid cell (drops text labels)."""
    x0, y0, x1, y1 = cell[:4]
    sub = mask[y0:y1 + 1, x0:x1 + 1]
    sm, _ = shrink(sub, 360)
    sm = dilate(sm, 2)
    comps = components(sm)
    if not comps:
        return None
    comps.sort(key=lambda b: b[4], reverse=True)
    big = comps[0][4]
    keep = [b for b in comps if b[4] >= big * 0.06]
    sx, sy = sub.shape[1] / sm.shape[1], sub.shape[0] / sm.shape[0]
    X0 = min(int(b[0] * sx) for b in keep) + x0
    Y0 = min(int(b[1] * sy) for b in keep) + y0
    X1 = max(int((b[2] + 1) * sx) for b in keep) + x0
    Y1 = max(int((b[3] + 1) * sy) for b in keep) + y0
    return [X0, Y0, X1 - 1, Y1 - 1]

# ---------------------------------------------------------------- extraction

def extract(im, mask, box, pad, target):
    W, H = im.size
    x0, y0, x1, y1 = box[0], box[1], box[2] + 1, box[3] + 1
    x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
    x1, y1 = min(W, x1 + pad), min(H, y1 + pad)
    rgba = np.asarray(im.convert('RGBA').crop((x0, y0, x1, y1))).copy()
    m = mask[y0:y1, x0:x1]
    a = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0))
    rgba[..., 3] = np.asarray(a)
    ai = Image.fromarray(rgba)
    bbox = ai.getbbox()
    if bbox:
        ai = ai.crop(bbox)
    w, h = ai.size
    s = max(w, h) / target
    if s > 1:
        ai = ai.resize((max(1, int(w / s)), max(1, int(h / s))), Image.LANCZOS)
    return ai

def save_webp(ai, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    ai.save(path, 'WEBP', quality=88, method=4)

def process_sheet(path, expected, target, mode='detect', grid=None,
                  y_range=(0.0, 1.0), pad=6, cell_mode='bbox'):
    name = os.path.basename(path)
    print(f'  > {name}', flush=True)
    im = Image.open(path)
    im.load()
    mask = fg_mask(im)
    if mode == 'grid':
        cells = grid_boxes(im.width, im.height, grid[0], grid[1], y_range)
        boxes = []
        for c in cells:
            rb = refine_cell(mask, c) if cell_mode == 'largest' else cell_bbox(mask, c)
            boxes.append(rb if rb else c[:4])
    elif expected == 1:
        b = cell_bbox(mask, [0, 0, im.width - 1, im.height - 1])
        boxes = [b if b else [0, 0, im.width - 1, im.height - 1]]
    else:
        dit = 2 if 'weapons' in path else 1
        boxes = detect_boxes(mask, expected, dilate_it=dit)
        if expected and len(boxes) != expected:
            boxes2 = detect_boxes(mask, expected, dilate_it=0)
            if len(boxes2) == expected:
                boxes = boxes2
        if expected and len(boxes) != expected:
            print(f'  !! {name}: detected {len(boxes)}, expected {expected}', flush=True)
        boxes = reading_order(boxes)
    sprites = []
    for b in boxes:
        sprites.append(extract(im, mask, b, pad, target))
    return sprites

# ---------------------------------------------------------------- job runner

manifest = {}
audit_rows = []   # (label, [PIL images])

def run_grid_job(key, files, grid, target, namer, y_range=(0.0, 1.0), sample=6):
    out = []
    for f in files:
        p = os.path.join(SRC, f)
        sprites = process_sheet(p, None, target, mode='grid', grid=grid, y_range=y_range)
        for sp in sprites:
            rel = namer(len(out))
            save_webp(sp, os.path.join(OUT, rel))
            out.append(rel)
    manifest[key] = out
    audit_rows.append((key, [Image.open(os.path.join(OUT, r)) for r in out[:sample]]))
    print(f'{key}: {len(out)} sprites')
    return out

def run_detect_job(key, files, expected, target, namer, sample=6):
    out = []
    for f in files:
        p = os.path.join(SRC, f)
        sprites = process_sheet(p, expected, target, mode='detect')
        for sp in sprites:
            rel = namer(len(out))
            save_webp(sp, os.path.join(OUT, rel))
            out.append(rel)
    manifest[key] = out
    audit_rows.append((key, [Image.open(os.path.join(OUT, r)) for r in out[:sample]]))
    print(f'{key}: {len(out)} sprites')
    return out

# ---------------------------------------------------------------- locations

LOC_KEYS = ['cursed_graveyard', 'whispering_forest', 'desert', 'swamp', 'catacombs',
            'frozen_wastes', 'sunken_temple', 'fallen_castle', 'volcanic_hellscape', 'void']

def leading_num(name):
    m = re.search(r'(\d+)', name)
    return int(m.group(1)) if m else 999

# ---- locations (backgrounds)
loc_files = sorted(os.listdir(os.path.join(SRC, 'locations')), key=leading_num)
locs = []
for f in loc_files:
    n = leading_num(f)
    im = Image.open(os.path.join(SRC, 'locations', f)).convert('RGB')
    if im.width > 1600:
        im = im.resize((1600, int(im.height * 1600 / im.width)), Image.LANCZOS)
    rel = f'locations/loc{n:02d}.jpg'
    os.makedirs(os.path.join(OUT, 'locations'), exist_ok=True)
    im.save(os.path.join(OUT, rel), 'JPEG', quality=84)
    locs.append(rel)
manifest['locations'] = locs
print('locations:', len(locs))

# ---- main menu background
im = Image.open(os.path.join(SRC, 'Main Menu Screen', 'main menu.png')).convert('RGB')
im.save(os.path.join(OUT, 'menu.jpg'), 'JPEG', quality=86)
manifest['menu'] = 'menu.jpg'
print('menu: ok')

# ---- monsters: 10 sheets, grid 5x2
mon_files = sorted(os.listdir(os.path.join(SRC, 'monsters')), key=leading_num)
manifest['monsters'] = {}
for f in mon_files:
    n = leading_num(f)
    sprites = process_sheet(os.path.join(SRC, 'monsters', f), 10, 512, mode='grid', grid=(5, 2))
    rels = []
    for i, sp in enumerate(sprites):
        rel = f'monsters/loc{n:02d}/m{i}.webp'
        save_webp(sp, os.path.join(OUT, rel))
        rels.append(rel)
    manifest['monsters'][str(n)] = rels
    print(f'monsters loc{n}: {len(rels)}')
audit_rows.append(('monsters loc1', [Image.open(os.path.join(OUT, r)) for r in manifest['monsters']['1']]))
audit_rows.append(('monsters loc10', [Image.open(os.path.join(OUT, r)) for r in manifest['monsters']['10']]))

# ---- normal bosses: 10 sheets, detect 4
BOSS_FILE_MAP = {
    'cursed-graveyard-bosses.png': 1, 'whispering-forest-bosses.png': 2,
    'desert-bosses.png': 3, 'swamp-bosses.png': 4, 'catacombs-bosses.png': 5,
    'frozen-wastes-bosses.png': 6, 'sunken-temple-bosses.png': 7,
    'fallen-castle-bosses.png': 8, 'volcanic-hellscape_bosses.png': 9,
    'void-bosses.png': 10,
}
manifest['bosses'] = {}
for f, n in sorted(BOSS_FILE_MAP.items(), key=lambda kv: kv[1]):
    sprites = process_sheet(os.path.join(SRC, 'Bosses', f), 4, 640, mode='detect')
    if len(sprites) != 4:  # fallback: guess grid by aspect
        im = Image.open(os.path.join(SRC, 'Bosses', f))
        grid = (4, 1) if im.width / im.height > 1.9 else (2, 2)
        sprites = process_sheet(os.path.join(SRC, 'Bosses', f), 4, 640,
                                mode='grid', grid=grid, cell_mode='largest')
    rels = []
    for i, sp in enumerate(sprites):
        rel = f'bosses/loc{n:02d}/b{i}.webp'
        save_webp(sp, os.path.join(OUT, rel))
        rels.append(rel)
    manifest['bosses'][str(n)] = rels
    print(f'bosses loc{n}: {len(rels)}')
for n in range(1, 11):
    audit_rows.append((f'bosses loc{n}', [Image.open(os.path.join(OUT, r)) for r in manifest['bosses'][str(n)]]))

# ---- unique bosses: 10 single images
ub_files = sorted(os.listdir(os.path.join(SRC, 'Unique bosses')), key=leading_num)
ub = []
for f in ub_files:
    n = leading_num(f)
    sprites = process_sheet(os.path.join(SRC, 'Unique bosses', f), 1, 768, mode='detect')
    rel = f'uboss/u{n:02d}.webp'
    save_webp(sprites[0], os.path.join(OUT, rel))
    ub.append(rel)
manifest['uniqueBosses'] = ub
print('unique bosses:', len(ub))
audit_rows.append(('unique bosses', [Image.open(os.path.join(OUT, r)) for r in ub[:6]]))

# ---- weapons: 4 archetypes x 2 sheets x 10
manifest['weapons'] = {}
for arch in ['strength', 'magic', 'poison', 'bleed']:
    files = [f'idle-souls-{arch}-01.png', f'idle-souls-{arch}-02.png']
    rels = []
    for f in files:
        sprites = process_sheet(os.path.join(SRC, 'weapons', f), 10, 320, mode='detect')
        if len(sprites) != 10:
            sprites = process_sheet(os.path.join(SRC, 'weapons', f), 10, 320,
                                    mode='grid', grid=(5, 2))
        for i, sp in enumerate(sprites):
            rel = f'weapons/{arch}/w{len(rels):02d}.webp'
            save_webp(sp, os.path.join(OUT, rel))
            rels.append(rel)
    manifest['weapons'][arch] = rels
    print(f'weapons {arch}: {len(rels)}')
for arch in ['strength', 'magic', 'poison', 'bleed']:
    for half in (0, 10):
        audit_rows.append((f'weapons {arch} {half}-{half+9}',
                           [Image.open(os.path.join(OUT, r)) for r in manifest['weapons'][arch][half:half+10]]))

# ---- unique boss weapons: 10 singles
uw_files = sorted(os.listdir(os.path.join(SRC, 'unique boss weapons')), key=leading_num)
uwl = []
for f in uw_files:
    n = leading_num(f)
    sprites = process_sheet(os.path.join(SRC, 'unique boss weapons', f), 1, 384, mode='detect')
    rel = f'uweapon/uw{n:02d}.webp'
    save_webp(sprites[0], os.path.join(OUT, rel))
    uwl.append(rel)
manifest['uniqueWeapons'] = uwl
print('unique weapons:', len(uwl))

# ---- armor: 2 families x 4 slots x 10 variants  => 20 per slot
SLOT_MAP = {'helmets': 'helmet', 'chestplates': 'chestplate',
            'gauntlets': 'gauntlets', 'greaves': 'greaves'}
FAMILIES = ['abyss', 'ashen']
manifest['armor'] = {slot: [] for slot in SLOT_MAP.values()}
for fam_i, fam in enumerate(FAMILIES):
    for file_slot, slot in SLOT_MAP.items():
        f = f'{fam}-{file_slot}.png'
        sprites = process_sheet(os.path.join(SRC, 'armor', f), 10, 320, mode='grid', grid=(5, 2))
        for i, sp in enumerate(sprites):
            idx = fam_i * 10 + i
            rel = f'armor/{slot}/a{idx:02d}.webp'
            save_webp(sp, os.path.join(OUT, rel))
            manifest['armor'][slot].append(rel)
        print(f'armor {fam}-{file_slot}: {len(sprites)}')
audit_rows.append(('helmets 0-9', [Image.open(os.path.join(OUT, r)) for r in manifest['armor']['helmet'][:10]]))
audit_rows.append(('chestplates 0-9', [Image.open(os.path.join(OUT, r)) for r in manifest['armor']['chestplate'][:10]]))

# ---- rings: 5 sheets x 6 (grid 3x2)
ring_files = sorted(os.listdir(os.path.join(SRC, 'rings')), key=leading_num)
rels = []
for f in ring_files:
    sprites = process_sheet(os.path.join(SRC, 'rings', f), 6, 256, mode='grid', grid=(3, 2))
    for sp in sprites:
        rel = f'rings/r{len(rels):02d}.webp'
        save_webp(sp, os.path.join(OUT, rel))
        rels.append(rel)
manifest['rings'] = rels
print('rings:', len(rels))
audit_rows.append(('rings', [Image.open(os.path.join(OUT, r)) for r in rels[:6]]))

# ---- cursed boss rings: 10 singles
cr_files = sorted(os.listdir(os.path.join(SRC, 'unique boss cursed rings')), key=leading_num)
crl = []
for f in cr_files:
    n = leading_num(f)
    sprites = process_sheet(os.path.join(SRC, 'unique boss cursed rings', f), 1, 256, mode='detect')
    rel = f'cring/cr{n:02d}.webp'
    save_webp(sprites[0], os.path.join(OUT, rel))
    crl.append(rel)
manifest['cursedRings'] = crl
print('cursed rings:', len(crl))

# ---- spells: 6 sheets x 5 (grid 5x1)
SPELL_SCHOOLS = ['ember', 'rime', 'storm', 'blood', 'necromancy', 'void']
spell_files = sorted(os.listdir(os.path.join(SRC, 'spells')), key=leading_num)
manifest['spells'] = {}
for key, f in zip(SPELL_SCHOOLS, spell_files):
    sprites = process_sheet(os.path.join(SRC, 'spells', f), 5, 256, mode='grid', grid=(5, 1))
    rels = []
    for i, sp in enumerate(sprites):
        rel = f'spells/{key}/s{i}.webp'
        save_webp(sp, os.path.join(OUT, rel))
        rels.append(rel)
    manifest['spells'][key] = rels
    print(f'spells {key}: {len(rels)}')
audit_rows.append(('spells ember', [Image.open(os.path.join(OUT, r)) for r in manifest['spells']['ember']]))
audit_rows.append(('spells void', [Image.open(os.path.join(OUT, r)) for r in manifest['spells']['void']]))

# ---- chests: 1 sheet, 7 in a row (crop away rarity labels)
sprites = process_sheet(os.path.join(SRC, 'chests', 'chests.png'), 7, 384,
                        mode='grid', grid=(7, 1), y_range=(0.0, 0.72),
                        cell_mode='largest')
rels = []
RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'secret']
for i, sp in enumerate(sprites):
    rel = f'chests/{RARITIES[i]}.webp'
    save_webp(sp, os.path.join(OUT, rel))
    rels.append(rel)
manifest['chests'] = rels
print('chests:', len(rels))
audit_rows.append(('chests', [Image.open(os.path.join(OUT, r)) for r in rels]))

# ---- souls: 10 singles
soul_files = sorted(os.listdir(os.path.join(SRC, 'unique boss souls')), key=leading_num)
sl = []
for f in soul_files:
    n = leading_num(f)
    sprites = process_sheet(os.path.join(SRC, 'unique boss souls', f), 1, 256, mode='detect')
    rel = f'souls/s{n:02d}.webp'
    save_webp(sprites[0], os.path.join(OUT, rel))
    sl.append(rel)
manifest['souls'] = sl
print('souls:', len(sl))
audit_rows.append(('souls', [Image.open(os.path.join(OUT, r)) for r in sl[:6]]))

# ---------------------------------------------------------------- manifest + audit

with open(os.path.join(OUT, 'manifest.json'), 'w') as fh:
    json.dump(manifest, fh, indent=1)
print('manifest written')

# audit contact sheet
CELL = 150
PAD = 26
rows_h = []
w_max = 0
for label, imgs in audit_rows:
    row_w = PAD + len(imgs) * CELL
    w_max = max(w_max, row_w)
    rows_h.append(CELL + 18)
W = min(w_max + PAD, 2200)
H = sum(rows_h) + PAD
sheet = Image.new('RGB', (W, H), (24, 24, 28))
d = ImageDraw.Draw(sheet)
y = PAD // 2
for (label, imgs), rh in zip(audit_rows, rows_h):
    d.text((4, y), label, fill=(220, 220, 220))
    x = PAD
    for im in imgs:
        im2 = im.copy()
        im2.thumbnail((CELL - 8, CELL - 8))
        if im2.mode == 'RGBA':
            bg = Image.new('RGBA', im2.size, (40, 40, 46, 255))
            bg.alpha_composite(im2)
            im2 = bg.convert('RGB')
        sheet.paste(im2, (x, y + 16))
        x += CELL
    y += rh
sheet.save('asset-audit.png')
print('audit sheet saved')
