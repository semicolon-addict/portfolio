"""Bakes src/character/head.bin from the portrait: skin colour, hair and beard strands.

Hair strands follow the direction of the hair in the picture and take their colour
from it, so the front view matches the portrait. Needs: pip install numpy scipy opencv-python
"""
import json
import os

import cv2
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import binary_fill_holes, distance_transform_edt, gaussian_filter, gaussian_filter1d, map_coordinates

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
P = json.load(open(os.path.join(ROOT, 'src/character/portrait.json')))
rng = np.random.default_rng(7)
img = cv2.cvtColor(cv2.imread(os.path.join(ROOT, 'public/portrait.jpg')), cv2.COLOR_BGR2RGB).astype(np.float32)
H, W = img.shape[:2]
CX, CY = P['centre']
U = P['unit']
# The same face without glasses shows all of the skin. Moved to line up with the portrait.
bare = cv2.cvtColor(cv2.imread(os.path.join(ROOT, 'reference/no-glasses.webp')), cv2.COLOR_BGR2RGB).astype(np.float32)
bare = cv2.warpAffine(bare, np.float32([[.988, .0031, 2.54], [-.0031, .988, 7.47]]), (W, H), flags=cv2.INTER_AREA)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
SQUARE, DEPTH = 2.35, 0.96


def poly(points):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(points)).astype(np.int32)], 1)
    return m > 0


def both(points):
    """Mirror a half outline and join it into a loop."""
    return points + [[2 * CX - x, y] for x, y in reversed(points)]


# ---------------------------------------------------------------- head shape
hw = np.array(P['halfWidth'], float)
half2 = PchipInterpolator(hw[:, 0], hw[:, 1] ** 2, extrapolate=False)  # squared: straight near the poles
half = np.sqrt(np.maximum(0, np.nan_to_num(half2(np.arange(H)))))  # px, per row
WIDTHS = np.sqrt(np.maximum(0, half2(np.linspace(hw[0, 0], hw[-1, 0], 256)))) / U


def ellipse_z(u, depth):
    return depth * np.power(1 - np.clip(np.abs(u), 0, 1) ** SQUARE, 1 / SQUARE)


w = np.maximum(half[:, None], 1e-3)
head_z = np.where(half[:, None] > 0, ellipse_z((xx - CX) / w, DEPTH * w / U), 0)

# ---------------------------------------------------------------- masks
skin_poly = poly(P['hairline'])
solid = cv2.morphologyEx((cv2.GaussianBlur(img.max(2), (0, 0), 1) > 8).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((13, 13)))
_, lab, stats, _ = cv2.connectedComponentsWithStats(solid)
solid = binary_fill_holes(lab == 1 + np.argmax(stats[1:, 4]))
hair = solid & ~skin_poly & (yy < 672)
hair = cv2.morphologyEx(hair.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9))) > 0
hair &= ~skin_poly

beard = P['beard']
top = beard + [[2 * CX - x, y] for x, y in reversed(beard)]
beard_area = poly(top + [[1100, 560], [1100, 1100], [140, 1100], [140, 560]])
patch = poly(both(P['patch']))
beard_front = beard_area & ~patch & (np.abs(xx - CX) <= half[:, None]) & (yy > 600) & (yy < 1030)

# Hair colour without the glasses hinges or the skin along the hairline.
hinge = (yy > 615) & (((xx > 322) & (xx < 368)) | ((xx > 876) & (xx < 918)))
edge = (distance_transform_edt(~skin_poly) < 14) & (img[..., 0] - img[..., 2] > 40)
bad = cv2.dilate((hinge | edge).astype(np.uint8), np.ones((5, 5))) > 0
ink = img.copy()
ink[bad] = np.clip(img[bad] * .25, [26, 21, 20], [44, 34, 31])

# ---------------------------------------------------------------- hair volume
rows = np.arange(H)
xl, xr = np.full(H, np.nan), np.full(H, np.nan)
for y in range(H):
    c = np.flatnonzero(hair[y])
    if len(c) and y < 655:
        xl[y], xr[y] = c[0], c[-1]
for y in range(700, 900):  # below the ears the hair hugs the skull
    xl[y], xr[y] = CX - half[y] - 8, CX + half[y] + 8
ok = ~np.isnan(xl)
TOP = rows[ok][0]
xl, xr = np.interp(rows, rows[ok], xl[ok]), np.interp(rows, rows[ok], xr[ok])
xl[TOP:], xr[TOP:] = gaussian_filter1d(xl[TOP:], 4), gaussian_filter1d(xr[TOP:], 4)
mid, hh = (xl + xr) / 2, np.maximum((xr - xl) / 2, 1)
ZF = np.interp(rows, [TOP, 180, 200, 250, 300, 350, 400, 450, 500, 600, 700], [.22, .46, .64, .87, .99, 1.06, 1.08, 1.06, 1.02, .98, .95])
ZB = np.interp(rows, [TOP, 180, 200, 250, 300, 400, 500, 600, 700, 800, 850], [.22, .44, .62, .87, 1.0, 1.13, 1.16, 1.12, 1.03, .88, .74])
u = (xx - mid[:, None]) / hh[:, None]
shell_f = ellipse_z(u, ZF[:, None])
shell_b = -ellipse_z(u, ZB[:, None])
# Near the hairline the hair lies on the skin, further away it is full.
to_skin = distance_transform_edt(~skin_poly)
t = np.clip(to_skin / 85, 0, 1)
t = t * t * (3 - 2 * t)
fringe = np.exp(-((xx - 600) / 230) ** 2) * 0.09
front_z = np.where(head_z > 0.02, (head_z + 0.03 + fringe) * (1 - t) + shell_f * t, shell_f)
front_z = np.maximum(front_z, np.where(np.abs(u) < 1, head_z + 0.02, 0))
front_z = gaussian_filter(front_z, 3)
grey = img.mean(2)
relief = np.clip((gaussian_filter(grey, 5) - gaussian_filter(grey, 26)) / 40, -1, 1) * 0.055
front_z = front_z + relief * np.clip(distance_transform_edt(hair) / 20, 0, 1)

# ---------------------------------------------------------------- hair direction
g1 = gaussian_filter(grey, 1.1)
gx, gy = np.gradient(g1, axis=1), np.gradient(g1, axis=0)
keep = (distance_transform_edt(hair) > 5).astype(np.float32)
norm = 1 / (gaussian_filter(np.hypot(gx, gy) * keep, 12) + 0.6)
gx, gy = gx * keep * norm, gy * keep * norm


def tensor(s):
    return [gaussian_filter(v, s) for v in (gx * gx, gy * gy, gx * gy)]


J = [a + 0.35 * b + 0.05 * c for a, b, c in zip(tensor(4), tensor(12), tensor(40))]
angle = 0.5 * np.arctan2(2 * J[2], J[0] - J[1]) + np.pi / 2
fx, fy = np.cos(angle), np.sin(angle)
# Which way each strand grows: from the parting on the right, over to the left.
px, py = np.full((H, W), -1.0), np.full((H, W), 0.15)
left = (xx < 400) & (yy > 430)
px[left], py[left] = -0.35, 1
right = (yy > 395 + np.clip(920 - xx, 0, 200) * 0.45) & (xx > 850)
px[right], py[right] = 0.5, 1
px[(xx > 760) & ~right], py[(xx > 760) & ~right] = -0.6, -1
flip = np.where(fx * px + fy * py < 0, -1, 1)
fx, fy = fx * flip, fy * flip


def at(a, x, y):
    return map_coordinates(a, [y, x], order=1, mode='nearest')


def near(a, x, y):
    return a[np.clip(np.round(y).astype(int), 0, H - 1), np.clip(np.round(x).astype(int), 0, W - 1)]


POINTS = 10


def resample(path, lengths, n=POINTS):
    """path: strands x steps x k, lengths: valid steps per strand."""
    out = np.zeros((len(path), n, path.shape[2]))
    for i, m in enumerate(lengths):
        s = np.linspace(0, m - 1, n)
        j = np.minimum(s.astype(int), m - 2)
        f = (s - j)[:, None]
        out[i] = path[i, j] * (1 - f) + path[i, j + 1] * f
    return out


# ---------------------------------------------------------------- front strands
def trace(x, y, length, sign, steps=30):
    dx0, dy0 = near(fx, x, y) * sign, near(fy, x, y) * sign
    pts, alive, count = [np.stack([x, y], 1)], np.ones(len(x), bool), np.ones(len(x), int)
    for _ in range(steps):
        dx, dy = near(fx, x, y), near(fy, x, y)
        s = np.where(dx * dx0 + dy * dy0 < 0, -1, 1)
        dx0, dy0 = dx0 * 0.45 + dx * s * 0.55, dy0 * 0.45 + dy * s * 0.55
        n = np.hypot(dx0, dy0) + 1e-6
        x2, y2 = x + dx0 / n * length / steps, y + dy0 / n * length / steps
        alive &= near(hair, x2, y2)
        x, y = np.where(alive, x2, x), np.where(alive, y2, y)
        count += alive
        pts.append(np.stack([x, y], 1))
    return np.stack(pts, 1), count


def front(n, lo, hi, jitter):
    ys, xs = np.nonzero(hair)
    # More roots where the surface turns away from the viewer.
    slope = np.hypot(np.gradient(front_z, axis=1), np.gradient(front_z, axis=0)) * U
    p = np.sqrt(1 + np.minimum(slope[ys, xs], 3) ** 2)
    k = rng.choice(len(xs), n, p=p / p.sum())
    x, y = xs[k] + rng.random(n), ys[k] + rng.random(n)
    L = rng.uniform(lo, hi, n)
    a, na = trace(x, y, L * 0.45, -1)
    b, nb = trace(x, y, L * 0.55, 1)
    paths = np.zeros((n, 62, 2))
    size = np.zeros(n, int)
    for i in range(n):
        q = np.concatenate([a[i, : na[i]][::-1], b[i, 1 : nb[i]]])
        paths[i, : len(q)], size[i] = q, len(q)
    good = size > 14
    q = resample(paths[good], size[good])
    X, Y = q[..., 0], q[..., 1]
    s = np.linspace(0, 1, POINTS)[None]
    m = len(q)
    lift = rng.uniform(*jitter, m)[:, None]
    z = at(front_z, X, Y) + lift * np.sin(np.pi * np.clip(s * 1.1, 0, 1)) + (rng.uniform(-.01, .025, m)[:, None]) * s ** 3
    colour = np.stack([near(ink[..., c], X, Y) for c in range(3)], -1)
    return pack(X, Y, z, colour, rng.uniform(.6, 1.3, m))


def pack(X, Y, z, colour, width):
    return np.stack([(X - CX) / U, (CY - Y) / U, z], -1), np.clip(colour, 0, 255), width


# ---------------------------------------------------------------- back strands
def back(n):
    region = (yy >= TOP) & (yy < 850) & (np.abs(u) < 0.995) & ((yy < 665) | (np.abs(xx - CX) < half[:, None] * np.interp(yy, [665, 850], [1.0, .5])))
    ys, xs = np.nonzero(region)
    zx, zy = np.gradient(shell_b, axis=1) * U, np.gradient(shell_b, axis=0) * U
    p = np.sqrt(1 + np.minimum(np.hypot(zx, zy)[ys, xs], 6) ** 2)
    k = rng.choice(len(xs), n, p=p / p.sum())
    x, y = xs[k].astype(float), ys[k].astype(float)
    L = rng.uniform(70, 170, n)
    sway = rng.normal(0, .12, n)
    pts = [np.stack([x, y], 1)]
    for _ in range(30):
        dx = (x - CX) / 330 * np.interp(y, [163, 500, 800], [.9, .15, -.5]) + sway + 0.18 * np.sin(x / 34 + y / 90)
        dy = np.ones(n)
        g = near(zx, x, y) * dx + near(zy, x, y) * dy
        ln = np.sqrt(dx * dx + dy * dy + np.minimum(g * g, 60))
        x, y = x + dx / ln * L / 30, np.minimum(y + dy / ln * L / 30, 868)
        xm = near(np.broadcast_to(mid[:, None], (H, W)), x, y)
        hm = near(np.broadcast_to(hh[:, None], (H, W)), x, y)
        x = np.clip(x, xm - hm * .998, xm + hm * .998)
        pts.append(np.stack([x, y], 1))
    q = resample(np.stack(pts, 1), np.full(n, 31))
    X, Y = q[..., 0], q[..., 1]
    s = np.linspace(0, 1, POINTS)[None]
    z = at(shell_b, X, Y) - rng.uniform(-.05, .03, n)[:, None] - .03 * s ** 2
    wave = .5 + .5 * np.sin(X / 21 + 1.7 * np.sin(Y / 60))
    tone = (.65 + .5 * wave + rng.uniform(-.2, .35, n)[:, None])[..., None]
    warm = np.clip(s * 1.3 - .45, 0, 1)[..., None] * rng.uniform(0, 1, n)[:, None, None]
    colour = np.array([34, 29, 29]) * tone + np.array([58, 38, 28]) * warm
    return pack(X, Y, z, colour, rng.uniform(.8, 1.5, n))


# ---------------------------------------------------------------- side strands
def sides(n):
    """Joins front and back: strands that run down and back round the sides."""
    y = TOP + (640 - TOP) * rng.random(n) ** .85
    a = rng.uniform(1.12, 2.15, n)
    s_ = rng.choice([-1, 1], n)
    L = rng.uniform(70, 170, n)
    s = np.linspace(0, 1, POINTS)[None]
    Y = np.minimum(y[:, None] + L[:, None] * s * .8, 664)
    A = np.clip(a[:, None] + L[:, None] * s / np.interp(y, [TOP, 260, 660], [420, 420, 700])[:, None] + rng.normal(0, .1, n)[:, None] * s, 0, 2.5)
    r = 1 / (np.abs(np.sin(A)) ** SQUARE + np.abs(np.cos(A)) ** SQUARE) ** (1 / SQUARE)
    out = 1 - rng.uniform(0, .035, n)[:, None]
    X = np.interp(Y, rows, mid) + s_[:, None] * np.sin(A) * r * np.interp(Y, rows, hh) * out
    z = np.where(A < np.pi / 2, np.interp(Y, rows, ZF), np.interp(Y, rows, ZB)) * np.cos(A) * r * out
    m = np.interp(y, rows, mid)[:, None]
    edge = np.stack([near(gaussian_filter(ink[..., c], 1.5), m + (X - m) * .95, Y) for c in range(3)], -1)
    edge = np.where(near(hair, m + (X - m) * .95, Y)[..., None], edge, 26)
    k = np.clip((A - 1.2) / .6, 0, 1)[..., None]
    tone = rng.uniform(.75, 1.5, n)[:, None, None]
    return pack(X, Y, z, edge * (1 - k) + np.array([34, 28, 27]) * tone * k, rng.uniform(.8, 1.5, n))


# ---------------------------------------------------------------- beard
def beard_strands(n):
    inside = distance_transform_edt(beard_front)
    ys, xs = np.nonzero(beard_front)
    slope = np.hypot(np.gradient(head_z, axis=1), np.gradient(head_z, axis=0)) * U
    p = np.sqrt(1 + np.minimum(slope[ys, xs], 5) ** 2) * (1 + 1.2 * np.exp(-inside[ys, xs] / 5))
    k = rng.choice(len(xs), n, p=p / p.sum())
    x, y = (xs[k] - CX + rng.random(n)) / U, (CY - ys[k] - rng.random(n)) / U
    z = near(head_z, x * U + CX, CY - y * U)
    # Sideburns carry on round the side of the head, past what the picture shows.
    m = n // 4
    sy = rng.uniform(-1.0, .22, m)
    sa = rng.uniform(1.3, 1.62 + np.clip(-sy - .4, 0, .6) * .7, m) * rng.choice([-1, 1], m)
    w = np.interp(CY - sy * U, rows, half) / U
    r = 1 / (np.abs(np.sin(sa)) ** SQUARE + np.abs(np.cos(sa)) ** SQUARE) ** (1 / SQUARE)
    x, y, z = np.r_[x, np.sin(sa) * r * w], np.r_[y, sy], np.r_[z, np.cos(sa) * r * w * DEPTH]
    n += m
    base = np.stack([x, y, z], 1)
    nrm = np.stack([np.sign(x) * np.abs(x) ** 1.35, np.where(y < -.55, (y + .55) * 1.6, 0), np.sign(z) * np.abs(z / DEPTH) ** 1.35], 1)
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
    tache = (y > -.62) & (np.abs(x) < .6)
    tail = (np.abs(x) > .44) & (np.abs(x) < .6) & (y <= -.62) & (y > -.85)
    d = np.stack([x * .35, -np.ones(n), np.zeros(n)], 1)
    # Along the top edges the hairs stand up over the skin, as in the picture.
    edge = near(inside, x * U + CX, CY - y * U) < 9
    up = edge & ~tache & (y < -.6)
    d[up] = np.stack([x[up] * .5, np.ones(up.sum()), np.zeros(up.sum())], 1)
    d[tache] = np.stack([np.clip(x[tache] / .1, -1, 1), -.25 - np.abs(x[tache]) * .8, 0 * x[tache]], 1)
    d[tail] = np.stack([-np.sign(x[tail]) * .1, -np.ones(tail.sum()), 0 * x[tail]], 1)
    d += rng.normal(0, .11, (n, 3))
    d -= nrm * (d * nrm).sum(1, keepdims=True)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    L = rng.uniform(.05, .095, n)[:, None] * np.where(tache | tail, .75, 1)[:, None]
    L[up] *= .62
    # The moustache is neatly trimmed: no hair leaves its outline.
    tip = base + d * L
    out = (tache | tail) & (near(inside, tip[:, 0] * U + CX, CY - tip[:, 1] * U) < 2)
    L[out] *= .3
    depth = near(inside, x * U + CX, CY - y * U)
    base = base + nrm * (.032 * np.clip(np.where(np.arange(n) < n - m, depth, 14) / 14, 0, 1) ** .5 * np.clip((-.3 - y) / .3, 0, 1))[:, None]
    rise = rng.uniform(.004, .02, n)[:, None]
    s = np.linspace(0, 1, 4)
    pts = np.stack([base + d * L * v + nrm * (rise * np.sin(v * 2.2) + .004) for v in s], 1)
    c = np.stack([near(gaussian_filter(img[..., c], 1.2), x * U + CX, CY - y * U) for c in range(3)], 1)
    c = np.clip(c, 8, [46, 38, 36]) * rng.uniform(.8, 1.2, n)[:, None]
    return pts, np.repeat(c[:, None], 4, 1), rng.uniform(.7, 1.2, n)


# ---------------------------------------------------------------- skin colour
def skin_grid(size=160, x0=-1.4, x1=1.4, y0=-1.4, y1=1.4):
    cover = ((np.abs(xx - CX) - 131) / 46) ** 2 + ((yy - 667) / 54) ** 2 < 1  # eyes
    cover |= poly(both([[500, 822], [506, 848], [545, 878], [590, 895], [621, 896]]))
    cover |= poly(both([[578, 900], [590, 920], [621, 925]]))
    cover |= poly(both([[406, 598], [428, 564], [465, 547], [505, 545], [540, 552], [558, 566], [553, 584], [500, 574], [440, 586]]))
    r, b = bare[..., 0], bare[..., 2]
    ok = (r > 120) & (r - b > 40) & (skin_poly | (yy > 668)) & solid
    ok &= ~(cv2.dilate(cover.astype(np.uint8), np.ones((9, 9))) > 0)
    ok &= ~(beard_area & ~patch) | (np.abs(xx - CX) > half[:, None] + 2)
    ok &= cv2.erode(ok.astype(np.uint8), np.ones((15, 15))) > 0
    # Fill the covered parts from the nearest visible skin, smoothly. A quarter of
    # the size is plenty for skin and keeps the wide blurs quick.
    small = lambda v: cv2.resize(v.astype(np.float64), (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    seen, tint = small(ok), [small(np.where(ok, bare[..., c], 0)) for c in range(3)]
    src, weight = 0, 0
    for s, k in ((.5, 1), (2, 1e-3), (5, 1e-6), (15, 1e-9), (50, 1e-13)):
        src = src + k * np.stack([gaussian_filter(v, s) for v in tint], -1)
        weight = weight + k * gaussian_filter(seen, s)[..., None]
    # Soften what was filled in, so no edge of an eye or brow is left behind.
    fill = src / weight
    known = np.clip(gaussian_filter((seen > .9).astype(float), 1.5) * 2 - 1, 0, 1)[..., None]
    fill = fill * known + np.stack([gaussian_filter(fill[..., c], 7) for c in range(3)], -1) * (1 - known)
    full = cv2.resize(fill, (W, H), interpolation=cv2.INTER_LINEAR)
    gx_, gy_ = np.meshgrid(np.linspace(x0, x1, size), np.linspace(y1, y0, size))
    return np.stack([at(full[..., c], gx_ * U + CX, CY - gy_ * U) for c in range(3)], -1)


# ---------------------------------------------------------------- hair under-layer
def under_layer():
    R, C = 90, 120
    ys = np.r_[TOP + (300 - TOP) * np.linspace(0, 1, 35) ** 2, np.linspace(304, 850, R - 35)]
    a = np.linspace(-np.pi, np.pi, C + 1)
    r = 1 / (np.abs(np.sin(a)) ** SQUARE + np.abs(np.cos(a)) ** SQUARE) ** (1 / SQUARE)
    X = np.interp(ys, rows, mid)[:, None] + np.interp(ys, rows, hh)[:, None] * (np.sin(a) * r)[None] * .985
    X[0] = X[0].mean()
    Y = np.repeat(ys[:, None], C + 1, 1)
    Y[0] += 4
    fr = np.broadcast_to(np.cos(a) >= 0, X.shape)
    z = np.where(fr, at(front_z, X, Y) - .045, at(shell_b, X, Y) + .05)
    blur = np.stack([gaussian_filter(np.where(hair, ink[..., c], 25), 3) for c in range(3)], -1)
    col = np.stack([near(blur[..., c], X, Y) for c in range(3)], -1) * .8
    col[~fr] = [20, 17, 17]
    inner = distance_transform_edt(hair) > 5
    rim = np.abs(X - np.interp(ys, rows, mid)[:, None]) > np.interp(ys, rows, hh)[:, None] * .9
    good = np.where(fr & (Y > 200) & ~rim, near(inner, X, Y), True) & ~((Y > 662) & (np.abs(X - CX) > np.interp(Y, rows, half) * .97))
    good[:6] = True
    idx = []
    for i in range(R - 1):
        for j in range(C):
            q = [i * (C + 1) + j, i * (C + 1) + j + 1, (i + 1) * (C + 1) + j, (i + 1) * (C + 1) + j + 1]
            if good.flat[q].all():
                idx += [q[0], q[2], q[1], q[1], q[2], q[3]]
    pos = np.stack([(X - CX) / U, (CY - Y) / U, z], -1).reshape(-1, 3)
    return pos, np.clip(col.reshape(-1, 3), 0, 255), np.array(idx, np.uint16)


# ---------------------------------------------------------------- write
def join(parts):
    pts, col, wid = (np.concatenate([p[i] for p in parts]) for i in range(3))
    k = rng.permutation(len(pts))  # shuffled, so phones can draw just the first part
    return pts[k], col[k], wid[k]


hair_set = join([front(5200, 90, 210, (-.05, .012)), front(4200, 50, 130, (-.02, .03)), back(5200), sides(4200)])
beard_set = beard_strands(14000)
blocks, header, offset = [], {}, 0


def add(name, a, dtype):
    global offset
    b = np.ascontiguousarray(a).astype(dtype).tobytes()
    b += b'\0' * (-len(b) % 4)
    header[name] = [offset, int(a.size)]
    blocks.append(b)
    offset += len(b)


def pack(a, points):
    """Reorders strand positions so they compress better, losing nothing: each point is kept
    as the change in direction from the two before it, low bytes first, then high bytes.
    headData.js puts them back."""
    d = a.reshape(-1, points, 3).astype(np.int64)
    d[:, 1:] = d[:, 1:] - d[:, :-1]
    d[:, 2:] = d[:, 2:] - d[:, 1:-1]
    return (d.transpose(1, 2, 0).reshape(-1) & 0xffff).astype('<u2').view('u1').reshape(-1, 2).T.reshape(-1)


PACKED = {'hairPos': 10, 'beardPos': 4}  # points in each strand
q = lambda a: np.clip(np.round(a * 8192), -32767, 32767)
for name, (pts, col, wid) in (('hair', hair_set), ('beard', beard_set)):
    add(name + 'Pos', pack(q(pts), PACKED[name + 'Pos']), 'u1')
    header[name + 'Pos'][1] //= 2  # counted in numbers, not bytes
    add(name + 'Col', np.round(col), 'u1')
    add(name + 'Wid', np.round(wid * 128), 'u1')
pos, col, idx = under_layer()
add('capPos', q(pos), '<i2')
add('capCol', np.round(col), 'u1')
add('capIdx', idx, '<u2')
grid = skin_grid()
add('skin', np.round(np.clip(grid, 0, 255)), 'u1')
json.dump({'blocks': header, 'packed': PACKED, 'crown': (CY - hw[0, 0]) / U, 'chin': (CY - hw[-1, 0]) / U,
           'widths': [round(float(v), 5) for v in WIDTHS]}, open(os.path.join(ROOT, 'src/character/head.json'), 'w'))
open(os.path.join(ROOT, 'src/character/head.bin'), 'wb').write(b''.join(blocks))
print('hair', len(hair_set[0]), 'beard', len(beard_set[0]), 'bytes', offset)

debug = os.environ.get('HEAD_DEBUG')
if debug:
    v = np.zeros((H, W, 3), np.uint8)
    for p, c, _ in zip(*hair_set):
        if p[:, 2].min() > -.02:
            for a, b, k in zip(p[:-1], p[1:], c):
                cv2.line(v, (int(a[0] * U + CX), int(CY - a[1] * U)), (int(b[0] * U + CX), int(CY - b[1] * U)), tuple(int(x) for x in k[::-1]), 2, cv2.LINE_AA)
    s = cv2.resize(np.clip(grid, 0, 255).astype(np.uint8)[..., ::-1], (784, 784))
    m = (img[..., ::-1] * .4).astype(np.uint8)
    m[hair] = m[hair] // 2 + np.array([0, 110, 0], np.uint8)
    m[beard_front] = m[beard_front] // 2 + np.array([110, 0, 0], np.uint8)
    cv2.imwrite(debug, np.hstack([cv2.resize(v, (784, 784)), s, cv2.resize(m, (784, 784))]))
