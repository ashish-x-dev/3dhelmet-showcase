"""Shrink a GLB for the web without external tools (pure Python + Pillow).

  python3 -I scripts/optimize_glb.py <in.glb> <out.glb> [--max-tris 120000] [--tex 2048]

- Meshes with more than --max-tris triangles are decimated by vertex clustering
  (the grid is refined until the count fits), which keeps the silhouette.
- Positions -> int16 and normals -> int8 (KHR_mesh_quantization); UVs stay float.
- Textures -> WebP (EXT_texture_webp), at most --tex px.
"""
import argparse
import io
import json
import math
import struct

from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("src")
ap.add_argument("out")
ap.add_argument("--max-tris", type=int, default=120000)
ap.add_argument("--tex", type=int, default=2048)
args = ap.parse_args()

raw = open(args.src, "rb").read()
jlen = struct.unpack("<I", raw[12:16])[0]
J = json.loads(raw[20 : 20 + jlen])
o = 20 + jlen
BIN = raw[o + 8 : o + 8 + struct.unpack("<I", raw[o : o + 4])[0]]

FMT = {5126: ("f", 4), 5125: ("I", 4), 5123: ("H", 2), 5121: ("B", 1)}
NCOMP = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def read(ai):
    a = J["accessors"][ai]
    bv = J["bufferViews"][a["bufferView"]]
    ch, size = FMT[a["componentType"]]
    n = NCOMP[a["type"]]
    start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = bv.get("byteStride", size * n)
    if stride == size * n:
        flat = struct.unpack_from(f"<{a['count'] * n}{ch}", BIN, start)
        return [flat[i : i + n] for i in range(0, len(flat), n)] if n > 1 else list(flat)
    return [struct.unpack_from(f"<{n}{ch}", BIN, start + i * stride) for i in range(a["count"])]


def decimate(pos, nor, uv, idx, max_tris):
    lo = [min(p[k] for p in pos) for k in range(3)]
    hi = [max(p[k] for p in pos) for k in range(3)]
    diag = math.dist(lo, hi)
    cells = 900
    while True:
        cs = diag / cells
        key_of = [(int((p[0] - lo[0]) / cs), int((p[1] - lo[1]) / cs), int((p[2] - lo[2]) / cs)) for p in pos]
        ids = {}
        remap = [ids.setdefault(k, len(ids)) for k in key_of]
        tris = set()
        for t in range(0, len(idx), 3):
            a, b, c = remap[idx[t]], remap[idx[t + 1]], remap[idx[t + 2]]
            if a != b and b != c and a != c:
                tris.add((a, b, c))
        if len(tris) <= max_tris or cells < 60:
            break
        cells = int(cells * 0.8)
    n = len(ids)
    P = [[0.0, 0.0, 0.0] for _ in range(n)]
    N = [[0.0, 0.0, 0.0] for _ in range(n)]
    U = [None] * n
    cnt = [0] * n
    for i, r in enumerate(remap):
        p = pos[i]
        P[r][0] += p[0]; P[r][1] += p[1]; P[r][2] += p[2]
        if nor:
            q = nor[i]
            N[r][0] += q[0]; N[r][1] += q[1]; N[r][2] += q[2]
        if uv and U[r] is None:
            U[r] = uv[i]
        cnt[r] += 1
    P = [(x / c, y / c, z / c) for (x, y, z), c in zip(P, cnt)]
    if nor:
        N = [tuple(v / (math.sqrt(x * x + y * y + z * z) or 1) for v in (x, y, z)) for x, y, z in N]
    flat = [i for t in tris for i in t]
    print(f"    decimated {len(idx) // 3} -> {len(tris)} tris ({cells} cells)")
    return P, (N if nor else None), (U if uv else None), flat


# ── rebuild every primitive into a fresh binary buffer ───────────────────
out_bin = bytearray()
views, accs = [], []


def push(data, target=None):
    while len(out_bin) % 4:
        out_bin.append(0)
    views.append({"buffer": 0, "byteOffset": len(out_bin), "byteLength": len(data), **({"target": target} if target else {})})
    out_bin.extend(data)
    return len(views) - 1


def accessor(view, ctype, count, typ, normalized=False, mn=None, mx=None):
    a = {"bufferView": view, "componentType": ctype, "count": count, "type": typ}
    if normalized:
        a["normalized"] = True
    if mn is not None:
        a["min"], a["max"] = mn, mx
    accs.append(a)
    return len(accs) - 1


mesh_quant = {}  # mesh index -> (translation, scale) for its node
for mi, mesh in enumerate(J["meshes"]):
    print(mi, mesh.get("name"))
    for prim in mesh["primitives"]:
        at = prim["attributes"]
        pos = read(at["POSITION"])
        nor = read(at["NORMAL"]) if "NORMAL" in at else None
        uv = read(at["TEXCOORD_0"]) if "TEXCOORD_0" in at else None
        idx = read(prim["indices"])
        if len(idx) // 3 > args.max_tris:
            pos, nor, uv, idx = decimate(pos, nor, uv, idx, args.max_tris)

        # positions: int16 normalised, dequantised by the node's translation/scale
        lo = [min(p[k] for p in pos) for k in range(3)]
        hi = [max(p[k] for p in pos) for k in range(3)]
        center = [(lo[k] + hi[k]) / 2 for k in range(3)]
        half = max((hi[k] - lo[k]) / 2 for k in range(3)) or 1.0
        q = [tuple(max(-32767, min(32767, round((p[k] - center[k]) / half * 32767))) for k in range(3)) for p in pos]
        data = b"".join(struct.pack("<3hxx", *v) for v in q)  # 8-byte stride
        v = push(data, 34962)
        views[v]["byteStride"] = 8
        new_at = {
            "POSITION": accessor(
                v, 5122, len(q), "VEC3", True,
                [min(x[k] for x in q) / 32767 for k in range(3)], [max(x[k] for x in q) / 32767 for k in range(3)],
            )
        }
        mesh_quant[mi] = (center, half)
        if nor:
            data = b"".join(struct.pack("<3bx", *(max(-127, min(127, round(c * 127))) for c in n)) for n in nor)
            v = push(data, 34962)
            views[v]["byteStride"] = 4
            new_at["NORMAL"] = accessor(v, 5120, len(nor), "VEC3", True)
        if uv:
            new_at["TEXCOORD_0"] = accessor(push(struct.pack(f"<{len(uv) * 2}f", *[c for t in uv for c in t]), 34962), 5126, len(uv), "VEC2")
        big = max(idx) > 65535
        new_idx = accessor(push(struct.pack(f"<{len(idx)}{'I' if big else 'H'}", *idx), 34963), 5125 if big else 5123, len(idx), "SCALAR")
        prim["attributes"] = new_at
        prim["indices"] = new_idx

# the mesh moves to a child node that carries the dequantisation transform,
# so the original node keeps its own TRS (and its name, for picking parts)
for node in list(J["nodes"]):
    if "mesh" in node and node["mesh"] in mesh_quant:
        c, h = mesh_quant[node["mesh"]]
        J["nodes"].append({"name": node.get("name", "") + "_q", "mesh": node.pop("mesh"), "translation": c, "scale": [h, h, h]})
        node.setdefault("children", []).append(len(J["nodes"]) - 1)

# textures -> WebP
for img in J["images"]:
    bv = J["bufferViews"][img["bufferView"]]
    s = bv.get("byteOffset", 0)
    im = Image.open(io.BytesIO(BIN[s : s + bv["byteLength"]]))
    im = im.convert("RGBA" if "A" in im.getbands() or im.mode == "P" else "RGB")
    if max(im.size) > args.tex:
        im.thumbnail((args.tex, args.tex), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=90, method=6)
    img["bufferView"] = push(buf.getvalue())
    img["mimeType"] = "image/webp"
    print("  image", img.get("name"), im.size, len(buf.getvalue()) // 1024, "KB")
for t in J["textures"]:
    t["extensions"] = {"EXT_texture_webp": {"source": t.pop("source")}}

J["accessors"], J["bufferViews"] = accs, views
J["buffers"] = [{"byteLength": len(out_bin)}]
for key in ("extensionsUsed", "extensionsRequired"):
    J[key] = sorted(set(J.get(key, [])) | {"KHR_mesh_quantization", "EXT_texture_webp"})

js = json.dumps(J, separators=(",", ":")).encode()
js += b" " * (-len(js) % 4)
while len(out_bin) % 4:
    out_bin.append(0)
total = 12 + 8 + len(js) + 8 + len(out_bin)
with open(args.out, "wb") as fh:
    fh.write(struct.pack("<III", 0x46546C67, 2, total))
    fh.write(struct.pack("<I4s", len(js), b"JSON") + js)
    fh.write(struct.pack("<I4s", len(out_bin), b"BIN\x00") + bytes(out_bin))
print(f"wrote {args.out}: {total / 1e6:.2f} MB")
