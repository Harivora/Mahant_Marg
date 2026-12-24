"""Turns OpenStreetMap extracts (Overpass JSON) into the compact city file the 3D map loads.
Usage: python -I scripts/build-rajkot.py city.json near.json public/data/rajkot.json
Map data (c) OpenStreetMap contributors, ODbL."""
import json, math, random, sys

city, near, out = sys.argv[1:4]
load = lambda p: json.load(open(p, encoding="utf8"))["elements"]
rnd = random.Random(360001)

# Origin of the survey frame: the middle of Kalawad Road beside the garden at Kotecha Chowk. The Mandir stands 440 m up the road.
LAT0, LON0 = 22.29045, 70.778577
ROAD_X, ROAD_Z, ROAD_ROT = 6.0, 74.0, 0.343  # Kalawad Road in the 3D scene
CIRCLE_LX = -403.0
TURN = math.radians(31.5) - ROAD_ROT  # real heading of the road minus its heading in the scene
C, S = math.cos(ROAD_ROT), math.sin(ROAD_ROT)
CX, CZ = ROAD_X + CIRCLE_LX * C, ROAD_Z - CIRCLE_LX * S

def world(p):
    e, n = (p["lon"] - LON0) * 102990, (p["lat"] - LAT0) * 110750
    return CX + e * math.cos(TURN) + n * math.sin(TURN), CZ - (n * math.cos(TURN) - e * math.sin(TURN))

def road_local(x, z):
    dx, dz = x - ROAD_X, z - ROAD_Z
    return dx * C - dz * S, dx * S + dz * C

WEST = -795.5  # the hand-modelled street ends here, where the Shree Ram Flyover begins to climb

# The real road bends away from the straight one in the scene: its middle, sideways of that line, along the road
BEND = [(-560, 0), (-625, 5), (-702, 13), (-727, 16), (-740, 17), (-935, 30), (-1172, 44.5), (-1268, 49.5), (-1416, 58), (-1516, 61), (-1547, 64), (-1586, 70), (-1758, 107), (-1936, 140.5)]

def bend(lx):
    if lx >= BEND[0][0]: return 0
    for (x0, a0), (x1, a1) in zip(BEND, BEND[1:]):
        if lx >= x1: return a0 + (a1 - a0) * (lx - x0) / (x1 - x0)
    return BEND[-1][1]

def straighten(p):
    """Moves the surveyed streets sideways so they meet the straight stretch; they are back in place 260 m beyond it."""
    lx, a = road_local(*p)
    if not -1100 < lx < -560: return p
    ease = lambda t: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, t)))
    a -= bend(lx) * ease((lx + 1060) / 260) * (1 - ease((abs(a) - 80) / 220))
    return ROAD_X + lx * C + a * S, ROAD_Z - lx * S + a * C

def built(x, z):
    """Already modelled by hand: the campus, its neighbours and Kalawad Road from the flyover to Sanj Samachar Circle."""
    lx, a = road_local(x, z)
    return (-215 < x < 230 and -178 < z < 150 and a < 66) or (WEST < lx < 408 and abs(a) < 66) or math.hypot(lx - 442, a + 4) < 88

def simplify(pts, tol):
    if len(pts) < 3: return pts
    (ax, az), (bx, bz) = pts[0], pts[-1]
    L = math.hypot(bx - ax, bz - az) or 1e-9
    far, k = 0, 0
    for i in range(1, len(pts) - 1):
        px, pz = pts[i]
        d = abs((bx - ax) * (az - pz) - (ax - px) * (bz - az)) / L if L > 1 else math.hypot(px - ax, pz - az)
        if d > far: far, k = d, i
    if far <= tol: return [pts[0], pts[-1]]
    return simplify(pts[:k + 1], tol)[:-1] + simplify(pts[k:], tol)

def densify(pts, step):
    o = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        n = max(1, math.ceil(math.dist(a, b) / step))
        o += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(1, n + 1)]
    return o

WIDTH = {"motorway": 11, "trunk": 11, "primary": 9, "secondary": 9, "tertiary": 7.5, "residential": 5.5, "living_street": 5, "unclassified": 5.5}
roads, gaps, flyover, seen = [], [], [], set()
for e in load(city) + load(near):
    t = e["tags"]; h = t.get("highway", "").replace("_link", "")
    if h not in WIDTH or e["id"] in seen or "geometry" not in e: continue
    seen.add(e["id"])
    pts = [straighten(p) for p in densify([world(p) for p in e["geometry"]], 6)]
    if "flyover" in t.get("name", "").lower():
        flyover.append(pts); continue  # modelled as a bridge in flyover3D.ts
    if "kalawad road" in t.get("name", "").lower():
        # ease the real road into the straight stretch of the scene
        w = []
        for x, z in pts:
            lx, a = road_local(x, z)
            k = min(1, max(0, (lx - 195) / 160))
            lane = math.copysign(min(abs(a), 5.2), a) if abs(a) < 60 and lx > WEST else a
            a = lane * (1 - k) + a * k
            if -1950 < lx < WEST:
                # the side roads run clear of the flyover
                mid = road_local(*straighten((ROAD_X + lx * C + bend(lx) * S, ROAD_Z - lx * S + bend(lx) * C)))[1]
                a = mid + math.copysign(max(abs(a - mid), 12.9), a - mid)
            w.append((ROAD_X + lx * C + a * S, ROAD_Z - lx * S + a * C))
        pts = w
    kal = "kalawad" in t.get("name", "").lower()
    run = []
    for i, p in enumerate(pts + [None]):
        ok = False
        if p:
            lx, a = road_local(*p)
            q = road_local(*pts[i - 1 if i else 1])
            crossing = abs(q[1] - a) > 0.7 * abs(q[0] - lx)  # side streets, not lanes beside the main road
            # every arm of Kotecha Circle runs right up to the ring
            arm = not kal and 21 < math.hypot(lx - CIRCLE_LX, a) < 130 and abs(a) > 9
            if lx < 380:
                ok = arm or not built(*p) or (not kal and crossing and WEST < lx and 8 < abs(a) and (a > 0 or lx < -140 or lx > 290))
            else:
                ok = not kal  # round Sanj Samachar Circle the surveyed streets lie under the modelled ones
            if arm and 12 < abs(a) < 60: gaps.append((lx, a, WIDTH[h]))
            elif not kal and crossing and WEST < lx < -190 and 12 < abs(a) < 34: gaps.append((lx, a, WIDTH[h]))
        if ok:
            run.append(p); continue
        if len(run) > 1: roads.append((WIDTH[h], simplify(run, 1.5)))
        run = []

def poly(e, tol):
    if "geometry" in e: return simplify([world(p) for p in e["geometry"]], tol)
water, parks, rail, river = [], [], [], []
for e in load(city):
    t = e["tags"]
    if e["type"] == "relation":
        for m in e.get("members", []):
            if m.get("role") == "outer" and m.get("geometry") and m["geometry"][0] == m["geometry"][-1]:
                water.append(simplify([world(p) for p in m["geometry"]][:-1], 4))
    elif t.get("natural") == "water": water.append(poly(e, 4)[:-1])
    elif t.get("leisure"): parks.append(poly(e, 3)[:-1])
    elif t.get("railway"): rail.append(poly(e, 3))
    elif t.get("waterway"): river.append(poly(e, 5))
LIMIT = 12500
inside = lambda p: math.hypot(p[0] - CX, p[1] - CZ) < LIMIT
river = [[p for p in r if inside(p)] for r in river]

# ---- buildings line the streets; nothing stands on a road, on water or on another building
CELL = 4
busy = set()
key = lambda x, z: (math.floor(x / CELL), math.floor(z / CELL))
def block(pts, half):
    for x, z in densify(pts, CELL * 0.9):
        r = math.ceil(half / CELL)
        for i in range(-r, r + 1):
            for j in range(-r, r + 1):
                if math.hypot(i, j) * CELL <= half + 2: busy.add(key(x + i * CELL, z + j * CELL))
for w, pts in roads: block(pts, w / 2)
for pts in rail: block(pts, 8)
for pts in flyover: block(pts, 5)
for pts in river:
    if len(pts) > 1: block(pts, 22)
def fill(p):
    if len(p) < 3: return
    z = min(q[1] for q in p)
    while z < max(q[1] for q in p):
        xs = sorted(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0]) for a, b in zip(p, p[1:] + p[:1]) if (a[1] <= z) != (b[1] <= z))
        for a, b in zip(xs[::2], xs[1::2]):
            while a < b: busy.add(key(a, z)); a += CELL * 0.9
        z += CELL * 0.9
for p in water + parks: fill(p)
SHAPES = [(12, 11), (15, 12), (18, 13), (13, 13), (22, 15)]  # w, d; floors live in the 3D code
houses = []
def place(x, z, rot, k):
    if built(x, z) or not inside((x, z)): return
    w, d = SHAPES[k]; c, s = math.cos(rot), math.sin(rot)
    cells = {key(x + u * c + v * s, z - u * s + v * c) for u in (-w / 2, -w / 4, 0, w / 4, w / 2) for v in (-d / 2, -d / 4, 0, d / 4, d / 2)}
    if cells & busy: return
    busy.update(cells)
    houses.append((round(x), round(z), round(rot * 100), k))
def dist(x, z): return math.hypot(x - CX, z - CZ)
order = sorted(roads, key=lambda r: dist(*r[1][0]))
for w, pts in order:
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b)
        if L < 14: continue
        ux, uz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        for side in (-1, 1):
            u = 8.0
            while u < L - 6:
                far = dist(a[0], a[1])
                k = rnd.randrange(5)
                bw, bd = SHAPES[k]
                if rnd.random() < (0.94 if far < 2500 else 0.62 if far < 5000 else 0.2):
                    off = side * (w / 2 + bd / 2 + 6)
                    place(a[0] + ux * (u + bw / 2) - uz * off, a[1] + uz * (u + bw / 2) + ux * off, math.atan2(-uz, ux) + (0 if side > 0 else math.pi), k)
                u += bw + (3 + rnd.random() * 5 if far < 2500 else 9)
# neighbourhoods between the streets thin out towards the edge of the city
mid = world({"lat": 22.297, "lon": 70.796})
for i in range(-190, 191):
    for j in range(-190, 191):
        x, z = mid[0] + i * 34, mid[1] + j * 34
        r = math.dist((x, z), mid)
        if rnd.random() < 0.62 * max(0, 1 - (r / 5600) ** 2):
            place(x + rnd.uniform(-7, 7), z + rnd.uniform(-7, 7), math.floor((x + z) / 420) * 0.5, rnd.randrange(5))
houses.sort(key=lambda h: dist(h[0], h[1]))

flat = lambda pts: [round(v) if dist(*pts[0]) > 1500 else round(v, 1) for p in pts for v in p]
gaps_out = sorted({(round(lx / 3) * 3, 1 if a > 0 else -1, w) for lx, a, w in gaps})
places = {
    "kotecha": (LAT0, LON0), "kkv": (22.28632, 70.77195), "racecourse": (22.30010, 70.78900), "raiya": (22.29414, 70.76988),
    "malaviya": (22.29232, 70.79897), "jubilee": (22.30140, 70.80150), "bhagatsinh": (22.28663, 70.75779), "aji": (22.28700, 70.82300),
}
ax, az = world({"lat": 22.2870, "lon": 70.8230})
aji = min((q for r in river for q in r), key=lambda q: math.hypot(q[0] - ax, q[1] - az))
data = {
    "credit": "© OpenStreetMap contributors", "north": round(TURN, 4), "circle": [round(CX, 1), round(CZ, 1)], "circleLx": CIRCLE_LX,
    "roads": [[w, flat(p)] for w, p in roads if inside(p[0])], "water": [flat(p) for p in water if len(p) > 2 and inside(p[0])],
    "river": [flat(p) for p in river if len(p) > 1], "parks": [flat(p) for p in parks if len(p) > 2 and inside(p[0]) and not any(built(*q) for q in p)],
    "rail": [flat(p) for p in rail if inside(p[0])], "gaps": gaps_out,
    "houses": [v for h in houses for v in h],
    "places": {k: [round(v) for v in world({"lat": a, "lon": b})] for k, (a, b) in places.items()} | {"aji": [round(v) for v in aji]},
}
json.dump(data, open(out, "w", encoding="utf8"), separators=(",", ":"), ensure_ascii=False)
print({k: len(v) if hasattr(v, "__len__") else v for k, v in data.items()}, "houses", len(houses), data["places"], data["circle"])
print("flyover, along and across the road:", [(round(x), round(road_local(*straighten((ROAD_X + x * C + bend(x) * S, ROAD_Z - x * S + bend(x) * C)))[1], 1)) for x in range(-740, -1940, -40)])
