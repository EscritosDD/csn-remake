#!/usr/bin/env python3
"""Pipeline propio del patrón Tripo de Nación (frente 2, 30/12/2026).

Regenera assets/patron/* desde los GLB fuente de Dani sin heredar lógica
del juego original:

- Textura: se conserva el atlas UV original de Tripo. La decimación usa
  meshoptimizer simplifyWithAttributes con peso UV, así que no hay
  rebake a un atlas nuevo (el rebake anterior muestreaba la textura con
  la V invertida y por vértice más cercano: de ahí el moteado parcheado).
  Color/ORM/NormalGL se reducen de resolución con filtrado correcto
  (color en espacio lineal) y se entregan como PBR completo.
- Ejes: rotación propia sin espejo. Fuente Tripo (x frente, y arriba,
  z lateral con la izquierda en -z) -> espacio del patrón (x lateral
  con la izquierda en +x, y profundidad con el frente en -y, z arriba)
  con V = (-z, -x, y), determinante +1. El transform anterior era un
  espejo (det -1) que cruzaba izquierda y derecha respecto a los
  landmarks del rig: la pierna izquierda pesaba sobre el hueso derecho.
- Rig: 24 huesos con nombres Bip001 (interfaz que exige gun-pose.js,
  bloqueado) pero proporciones medidas sobre este modelo, pose de
  reposo = pose A de la fuente (sin repose a la pose del original),
  orientación identidad en bind y skinning con puerta lateral: ningún
  vértice de una pierna o brazo recibe peso del lado contrario. Los
  cuatro huesos extra (dedos e índice de cada mano, 30/12/2026) solo
  pesan sobre la mano distal para cerrarla sobre la empuñadura y el
  guardamanos; la mano fuente viene abierta y sin ellos no agarra.
- Arma: calibración medida sobre la geometría (empuñadura, apoyo del
  guardamanos, culata y ocular de la mira), no estimada: la anterior
  ponía el agarre 0,045 de longitud por delante de la empuñadura real
  y el apoyo dentro del guardamanos.

Dependencias (fuera del repo): venv 3D con numpy/Pillow/meshoptimizer
(python, solo codificación) y paquete JS meshoptimizer para simplificar
(CSN_MESHOPT_JS). Uso:
  ~/workspace/csn-3d-venv/bin/python tools/patron-tripo.py [dir_salida]
"""
import io
import json
import os
import struct
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image
import meshoptimizer as mo

SRC_DIR = os.path.expanduser(
    '~/workspace/goals/remake-de-rad-soldiers/files/tripo-francotirador')
BODY_GLB = os.path.join(
    SRC_DIR, 'tripo_pbr_model_91d45aec-2e78-4a06-bc5b-b36de555cf4f_meshopt.glb')
WEAPON_GLB = os.path.join(
    SRC_DIR, 'tripo_pbr_model_c9d4e1da-d4e0-4c10-8286-d3872cb3fcb4_meshopt.glb')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'patron')
SIMPLIFY_JS = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                           'patron-tripo-simplify.mjs')
HEIGHT = 1.138  # altura del patrón en el espacio del juego, como hasta ahora

# ---------------------------------------------------------------- GLB


def load_glb(path):
    data = open(path, 'rb').read()
    clen, _ = struct.unpack('<II', data[12:20])
    gltf = json.loads(data[20:20 + clen])
    off = 20 + clen
    blen, _ = struct.unpack('<II', data[off:off + 8])
    binchunk = data[off + 8:off + 8 + blen]
    views = []
    for bv in gltf['bufferViews']:
        ext = bv.get('extensions', {}).get('EXT_meshopt_compression')
        if ext:
            src = binchunk[ext['byteOffset']:ext['byteOffset'] + ext['byteLength']]
            count, stride = ext['count'], ext['byteStride']
            if ext['mode'] == 'ATTRIBUTES':
                out = mo.decode_vertex_buffer(count, stride, src)
            elif ext['mode'] == 'TRIANGLES':
                out = mo.decode_index_buffer(count, stride, src)
            else:
                out = mo.decode_index_sequence(count, stride, src)
            raw = np.frombuffer(bytes(out), dtype=np.uint8).copy()
            filt = ext.get('filter')
            if filt == 'EXPONENTIAL':
                raw = bytes(mo.decode_filter_exp(raw, count, stride))
            elif filt == 'OCTAHEDRAL':
                raw = bytes(mo.decode_filter_oct(raw, count, stride))
            elif filt == 'QUATERNION':
                raw = bytes(mo.decode_filter_quat(raw, count, stride))
            views.append(bytes(raw))
        else:
            start = bv.get('byteOffset', 0)
            views.append(binchunk[start:start + bv['byteLength']])
    return gltf, views


CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16,
      5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def accessor(gltf, views, i):
    a = gltf['accessors'][i]
    bv = gltf['bufferViews'][a['bufferView']]
    dt, n = CT[a['componentType']], NC[a['type']]
    stride = bv.get('byteStride')
    raw = views[a['bufferView']][a.get('byteOffset', 0):]
    if stride and stride != np.dtype(dt).itemsize * n:
        arr = np.frombuffer(raw, dtype=np.uint8)[:a['count'] * stride]
        arr = arr.reshape(a['count'], stride)[:, :np.dtype(dt).itemsize * n]
        out = np.ascontiguousarray(arr).view(dt).reshape(a['count'], n)
    else:
        out = np.frombuffer(raw, dtype=dt, count=a['count'] * n).reshape(a['count'], n)
    out = np.array(out)
    if a.get('normalized'):
        out = np.maximum(out.astype(np.float64) / np.iinfo(dt).max, -1.0)
    return out


def mesh_arrays(path):
    gltf, views = load_glb(path)
    prim = gltf['meshes'][0]['primitives'][0]
    pos = accessor(gltf, views, prim['attributes']['POSITION']).astype(np.float64)
    nrm = accessor(gltf, views, prim['attributes']['NORMAL']).astype(np.float64)
    uv = accessor(gltf, views, prim['attributes']['TEXCOORD_0']).astype(np.float64)
    idx = accessor(gltf, views, prim['indices']).reshape(-1, 3).astype(np.int64)
    images = {}
    for img in gltf['images']:
        kind = img['name'].split('_')[0].lower()  # color / orm / normalgl
        images[kind] = Image.open(io.BytesIO(views[img['bufferView']])).convert('RGB')
    return pos, nrm, uv, idx, images

# ------------------------------------------------------------ decimación


def simplify(pos, uv, idx, target_tris, uv_weight=2.0):
    with tempfile.TemporaryDirectory() as tmp:
        pf, uf, inf, outf = (os.path.join(tmp, n) for n in
                             ('pos.f32', 'uv.f32', 'idx.u32', 'out.u32'))
        pos.astype(np.float32).tofile(pf)
        uv.astype(np.float32).tofile(uf)
        idx.reshape(-1).astype(np.uint32).tofile(inf)
        res = subprocess.run(
            ['node', SIMPLIFY_JS, pf, uf, inf, outf, str(target_tris),
             str(uv_weight)], capture_output=True, text=True, check=True)
        print('  simplify:', res.stdout.strip())
        new_idx = np.fromfile(outf, dtype=np.uint32).reshape(-1, 3).astype(np.int64)
    used, inverse = np.unique(new_idx, return_inverse=True)
    return used, inverse.reshape(-1, 3)


def smooth_normals(V, F):
    N = np.zeros_like(V)
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    fn = np.cross(b - a, c - a)
    for k in range(3):
        np.add.at(N, F[:, k], fn)
    length = np.linalg.norm(N, axis=1, keepdims=True)
    length[length == 0] = 1
    return N / length

# ------------------------------------------------------------------ rig
# Landmarks medidos sobre el HD (fracciones de altura y centros de
# sección, ver diario del frente 2), en espacio del patrón ya escalado.
# x lateral (izquierda +), y profundidad (frente -), z arriba.
BONES = [
    # nombre, padre, posición mundial en bind
    ('Bip001', -1, (0.0, 0.0, 0.0)),
    ('Bip001 Pelvis', 0, (0.0, 0.0, 0.545)),
    ('Bip001 Spine', 1, (0.0, 0.0, 0.660)),
    ('Bip001 Spine1', 2, (0.0, 0.0, 0.790)),
    ('Bip001 Neck', 3, (0.0, 0.0, 0.905)),
    ('Bip001 Head', 4, (0.0, -0.010, 0.965)),
    ('Bip001 L Clavicle', 3, (0.070, 0.0, 0.875)),
    ('Bip001 L UpperArm', 6, (0.160, 0.010, 0.845)),
    ('Bip001 L Forearm', 7, (0.315, 0.015, 0.735)),
    ('Bip001 L Hand', 8, (0.440, 0.010, 0.665)),
    ('Bip001 R Clavicle', 3, (-0.070, 0.0, 0.875)),
    ('Bip001 R UpperArm', 10, (-0.160, 0.010, 0.845)),
    ('Bip001 R Forearm', 11, (-0.315, 0.015, 0.735)),
    ('Bip001 R Hand', 12, (-0.440, 0.010, 0.665)),
    ('Bip001 L Thigh', 1, (0.085, 0.0, 0.530)),
    ('Bip001 L Calf', 14, (0.090, 0.0, 0.300)),
    ('Bip001 L Foot', 15, (0.085, -0.010, 0.075)),
    ('Bip001 R Thigh', 1, (-0.085, 0.0, 0.530)),
    ('Bip001 R Calf', 17, (-0.090, 0.0, 0.300)),
    ('Bip001 R Foot', 18, (-0.085, -0.010, 0.075)),
    # Dedos e índice (30/12/2026): nudillo medido sobre la mano distal.
    # La dirección de dedos en bind es lateral-frente-abajo y el índice
    # es la franja frontal de la mano, la del pulgar.
    ('Bip001 L Fingers', 9, (0.463, -0.001, 0.658)),
    ('Bip001 R Fingers', 13, (-0.463, -0.001, 0.658)),
    ('Bip001 L Index', 9, (0.460, -0.020, 0.660)),
    ('Bip001 R Index', 13, (-0.460, -0.020, 0.660)),
]
LEFT_LIMB = {6, 7, 8, 9, 14, 15, 16, 20, 22}
RIGHT_LIMB = {10, 11, 12, 13, 17, 18, 19, 21, 23}
LEG = {14, 15, 16, 17, 18, 19}
ARM = {6, 7, 8, 9, 10, 11, 12, 13, 20, 21, 22, 23}


def seg_dist(P, A, B):
    AB = B - A
    t = np.clip(((P - A) @ AB) / max(AB @ AB, 1e-12), 0, 1)
    return np.linalg.norm(P - (A + t[:, None] * AB), axis=1)


def skin_weights(V, F):
    P = [np.array(b[2], dtype=float) for b in BONES]
    n = len(V)
    D = np.empty((n, len(BONES)))
    for i, (_, parent, _) in enumerate(BONES):
        A, B = (P[0], P[1]) if parent < 0 else (P[parent], P[i])
        D[:, i] = seg_dist(V, A, B)
    D[:, 5] = np.minimum(D[:, 5], np.linalg.norm(
        V - (P[5] + np.array([0, 0, 0.11])), axis=1))  # cabeza extendida
    W = 1.0 / np.power(D + 0.014, 3.0)
    # Puertas: lado contrario prohibido en extremidades; piernas solo
    # bajo la pelvis; brazos solo sobre la cintura; cabeza solo arriba.
    for i in LEFT_LIMB:
        W[V[:, 0] < -0.012, i] = 0
    for i in RIGHT_LIMB:
        W[V[:, 0] > 0.012, i] = 0
    for i in LEG:
        W[V[:, 2] > 0.60, i] = 0
    for i in ARM:
        W[V[:, 2] < 0.52, i] = 0
    W[V[:, 2] < 0.80, 5] = 0
    W[V[:, 2] > 0.30, 16] = 0
    W[V[:, 2] > 0.30, 19] = 0
    # Dedos e índice no pesan por distancia: su peso se asigna tras el
    # suavizado, solo en la mano distal (ver abajo).
    W[:, 20:24] = 0

    def top4(Wm):
        idx = np.argpartition(-Wm, 4, axis=1)[:, :4]
        out = np.zeros_like(Wm)
        rows = np.arange(len(Wm))[:, None]
        out[rows, idx] = Wm[rows, idx]
        out /= np.maximum(out.sum(axis=1, keepdims=True), 1e-12)
        return out

    gate = (W > 0).astype(float)
    W4 = top4(W)
    edges = set()
    for a, b, c in F:
        for x, y in ((a, b), (b, c), (c, a)):
            edges.add((min(x, y), max(x, y)))
    E = np.array(sorted(edges))
    for _ in range(3):
        acc = np.zeros_like(W4)
        cnt = np.zeros(n)
        np.add.at(acc, E[:, 0], W4[E[:, 1]])
        np.add.at(acc, E[:, 1], W4[E[:, 0]])
        np.add.at(cnt, E[:, 0], 1)
        np.add.at(cnt, E[:, 1], 1)
        W4 = top4((0.5 * W4 + 0.5 * acc / np.maximum(cnt, 1)[:, None]) * gate)
    # Peso de dedos e índice: roba a la mano según avance distal.
    # Dirección de dedos en bind y nudillo medidos sobre la malla;
    # el índice es la franja frontal (y negativa, lado del pulgar).
    def smoothstep(a, b, x):
        t = np.clip((x - a) / (b - a), 0, 1)
        return t * t * (3 - 2 * t)
    for side, hand, fingers, index in ((1, 9, 20, 22), (-1, 13, 21, 23)):
        wrist = np.array(BONES[hand][2], dtype=float)
        fdir = np.array([side * 0.88, -0.41, -0.28])
        fdir /= np.linalg.norm(fdir)
        knuckle = wrist + fdir * 0.026
        rel = V - knuckle
        proj = rel @ fdir
        lat = np.linalg.norm(rel - np.outer(proj, fdir), axis=1)
        region = ((side * V[:, 0] > 0.415) & (V[:, 2] < 0.72)
                  & (np.abs(V[:, 1]) < 0.075) & (proj > -0.014)
                  & (lat < 0.05))
        # El pulgar (medial, frontal y bajo) no se cierra con los dedos.
        thumb = (side * V[:, 0] < 0.458) & (V[:, 1] < -0.024) & (V[:, 2] < 0.67)
        k = (smoothstep(-0.008, 0.024, proj)
             * (1 - smoothstep(0.032, 0.05, lat)))
        k = np.where(region & ~thumb, k, 0.0)
        # Índice: franja frontal distal, con transición por y.
        ki = k * smoothstep(-0.006, -0.026, V[:, 1]) * smoothstep(0.445, 0.465, side * V[:, 0])
        kf = k * (1 - smoothstep(-0.006, -0.026, V[:, 1]) * 0.85)
        for bone, amount in ((fingers, kf * 0.92), (index, ki * 0.92)):
            take = np.clip(amount, 0, 0.92)
            W4 *= (1 - take)[:, None]
            W4[:, bone] += take
    stats = {
        'crossSideWeight': float(max(
            W4[V[:, 0] > 0.012][:, list(RIGHT_LIMB)].max(initial=0),
            W4[V[:, 0] < -0.012][:, list(LEFT_LIMB)].max(initial=0))),
        'legCrossWeight': float(max(
            W4[(V[:, 0] > 0.012) & (V[:, 2] < 0.55)][:, [17, 18, 19]].max(initial=0),
            W4[(V[:, 0] < -0.012) & (V[:, 2] < 0.55)][:, [14, 15, 16]].max(initial=0))),
        'weightSumMin': float(W4.sum(axis=1).min()),
        'weightSumMax': float(W4.sum(axis=1).max()),
    }
    order = np.argsort(-W4, axis=1)[:, :4]
    si = order.astype(np.uint8)
    sw = np.take_along_axis(W4, order, axis=1)
    return si, sw, stats


def rig_header(stats):
    bones = []
    for name, parent, pos in BONES:
        local = np.array(pos) - (np.array(BONES[parent][2]) if parent >= 0
                                 else np.zeros(3))
        bones.append({'name': name,
                      'pos': [round(float(x), 6) for x in local],
                      'quat': [0, 0, 0, 1], 'parent': parent})
    inverses = []
    for _, _, pos in BONES:  # bind = traslación pura: inversa = -pos
        m = np.eye(4)
        m[:3, 3] = -np.array(pos)
        inverses.append([round(float(x), 6) for x in m.reshape(-1)])
    return {'bones': bones, 'skinBones': list(range(len(BONES))),
            'boneInverses': inverses, 'skinStats': {
                k: round(v, 6) for k, v in stats.items()}}

# --------------------------------------------------------------- texturas


def resize_linear(img, size):
    """Reduce color sRGB promediando en lineal para no oscurecer."""
    if img.size[0] > size * 2:  # pre-reducción para no disparar la memoria
        img = img.resize((size * 2, size * 2), Image.LANCZOS)
    arr = np.asarray(img).astype(np.float32) / 255.0
    lin = np.where(arr <= 0.04045, arr / 12.92, ((arr + 0.055) / 1.055) ** 2.4)
    small = Image.fromarray((lin * 255).astype(np.uint8)).resize(
        (size, size), Image.LANCZOS)
    arr = np.asarray(small).astype(np.float32) / 255.0
    srgb = np.where(arr <= 0.0031308, arr * 12.92,
                    1.055 * arr ** (1 / 2.4) - 0.055)
    return Image.fromarray(np.clip(srgb * 255, 0, 255).astype(np.uint8))


def resize_data(img, size, normal=False):
    small = img.resize((size, size), Image.LANCZOS)
    if normal:
        arr = np.asarray(small).astype(np.float64) / 127.5 - 1.0
        length = np.linalg.norm(arr, axis=2, keepdims=True)
        arr = arr / np.maximum(length, 1e-9)
        small = Image.fromarray(
            np.clip((arr * 0.5 + 0.5) * 255, 0, 255).astype(np.uint8))
    return small


def save_textures(name, images, color_size, orm_size, normal_size):
    paths = {}
    jobs = [('tex', resize_linear(images['color'], color_size), 90),
            ('orm', resize_data(images['orm'], orm_size), 90),
            ('normal', resize_data(images['normalgl'], normal_size, normal=True), 92)]
    for suffix, img, quality in jobs:
        path = os.path.join(OUT, f'{name}_{suffix}.jpg')
        img.save(path, quality=quality)
        paths[suffix] = os.path.getsize(path)
    return paths

# ----------------------------------------------------------------- pack


def pack_csnm(path, header, V, F, UV, N, skin_index=None, skin_weight=None):
    mn, mx = V.min(0), V.max(0)
    scale = np.maximum(mx - mn, 1e-6) / 65534.0
    qpos = np.round((V - mn) / scale).astype(np.int64) - 32767
    pos_stream = np.zeros((len(V), 8), dtype=np.uint8)
    pos_stream[:, :6] = qpos.astype('<i2').view(np.uint8).reshape(len(V), 6)
    nrm_stream = np.zeros((len(V), 4), dtype=np.uint8)
    nrm_stream[:, :3] = np.clip(np.round(N * 127), -127, 127).astype(
        np.int8).view(np.uint8).reshape(len(V), 3)
    uv_stream = np.round(np.clip(UV, 0, 1) * 65535).astype('<u2').view(
        np.uint8).reshape(len(V), 4)
    streams = {'position': (pos_stream, 8), 'normal': (nrm_stream, 4),
               'uv': (uv_stream, 4)}
    if skin_index is not None:
        streams['skinIndex'] = (skin_index.astype(np.uint8), 4)
        streams['skinWeight'] = (
            np.round(np.clip(skin_weight, 0, 1) * 255).astype(np.uint8), 4)
    encoded = {name: mo.encode_vertex_buffer(np.ascontiguousarray(arr))
               for name, (arr, _) in streams.items()}
    encoded['index'] = mo.encode_index_buffer(F.reshape(-1).astype(np.uint32))
    header = dict(header)
    header.update(verts=int(len(V)), tris=int(len(F)),
                  bounds={'min': [round(float(x), 5) for x in mn],
                          'max': [round(float(x), 5) for x in mx]},
                  posOffset=[float(x) for x in mn],
                  posScale=[float(x) for x in scale])
    offset, meta = 0, {}
    for name, data in encoded.items():
        if name == 'index':
            meta[name] = {'offset': offset, 'length': len(data),
                          'count': int(F.size), 'stride': 4, 'mode': 'TRIANGLES'}
        else:
            meta[name] = {'offset': offset, 'length': len(data),
                          'count': int(len(V)), 'stride': streams[name][1],
                          'mode': 'ATTRIBUTES'}
        offset += len(data)
    header['streams'] = meta
    hj = json.dumps(header, separators=(',', ':')).encode()
    with open(path, 'wb') as f:
        f.write(b'CSNM1\n')
        f.write(struct.pack('<I', len(hj)))
        f.write(hj)
        for name in encoded:
            f.write(encoded[name])
    return os.path.getsize(path)

# ------------------------------------------------------------------ LODs


def body_lod(name, tris, color_size, orm_size, normal_size, src):
    pos, nrm, uv, idx, images = src
    # Rotación propia sin espejo: (-z, -x, y), altura HEIGHT, pies en 0.
    V = np.stack([-pos[:, 2], -pos[:, 0], pos[:, 1]], axis=1)
    V[:, 2] -= V[:, 2].min()
    V *= HEIGHT / V[:, 2].max()
    N = np.stack([-nrm[:, 2], -nrm[:, 0], nrm[:, 1]], axis=1)
    used, F = simplify(V, uv, idx, tris)
    Vn, UVn = V[used], uv[used]
    Nn = smooth_normals(Vn, F)
    # Mezcla con la normal fuente para no perder el detalle del ghillie.
    Ns = N[used]
    Ns = Ns / np.maximum(np.linalg.norm(Ns, axis=1, keepdims=True), 1e-9)
    Nn = Nn * 0.35 + Ns * 0.65
    Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
    si, sw, stats = skin_weights(Vn, F)
    header = {'kind': 'body', 'rig': rig_header(stats), 'height': HEIGHT,
              'material': {'roughness': 1.0, 'metalness': 0.7,
                           'normalScale': 1.0, 'aoIntensity': 1.0},
              'uvOrigin': 'gltf-top-left'}
    size = pack_csnm(os.path.join(OUT, name + '.csnm'), header, Vn, F, UVn,
                     Nn, si, sw)
    tex = save_textures(name, images, color_size, orm_size, normal_size)
    print(name, 'verts', len(Vn), 'tris', len(F), 'csnm', size, 'tex', tex,
          'bounds', Vn.min(0).round(3), Vn.max(0).round(3), 'skin', stats)


def weapon_lod(name, tris, color_size, orm_size, normal_size, src):
    pos, nrm, uv, idx, images = src
    # Longitud en +x (boca +x), arriba +z, eje del cañón en
    # y_fuente=0.042. Longitud total normalizada a 1. Anatomía medida
    # sobre la malla normalizada (30/12/2026, secciones por x):
    # culata x=-0.276 (z de -0.101 a 0.023), empuñadura centrada en
    # x=-0.045 bajando a z=-0.148, gatillo x~0, cargador x 0.04-0.16,
    # guardamanos x 0.16-0.32 con fondo z=-0.113, apoyo de palma en
    # x=0.215 sobre el tubo, bípode x 0.32-0.40, ocular de mira x=-0.075 con eje
    # z=0.082. La calibración anterior ponía el agarre en x=0.
    length = pos[:, 2].max() - pos[:, 2].min()
    s = 1.0 / length
    V = np.stack([-pos[:, 2] * s + 0.22 * s, -pos[:, 0] * s,
                  (pos[:, 1] - 0.042) * s], axis=1)
    N = np.stack([-nrm[:, 2], -nrm[:, 0], nrm[:, 1]], axis=1)
    used, F = simplify(V, uv, idx, tris)
    Vn, UVn = V[used], uv[used]
    Nn = smooth_normals(Vn, F)
    Ns = N[used]
    Ns = Ns / np.maximum(np.linalg.norm(Ns, axis=1, keepdims=True), 1e-9)
    Nn = Nn * 0.35 + Ns * 0.65
    Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
    scale = 0.72
    header = {'kind': 'weapon',
              'calibration': {
                  'scale': scale, 'targetLength': scale,
                  'grip': {'x': round(-0.045 * scale, 4),
                           'y': round(-0.095 * scale, 4)},
                  'support': {'x': round(0.215 * scale, 4),
                              'y': round(-0.122 * scale, 4), 'z': 0.0},
                  'butt': {'x': round(-0.276 * scale, 4),
                           'y': round(-0.039 * scale, 4)},
                  'scope': {'x': round(-0.075 * scale, 4),
                            'y': round(0.082 * scale, 4)},
                  'muzzlePos': [round(float(Vn[:, 0].max()), 5), 0, 0],
                  'sourceBounds': {
                      'min': [round(float(x), 5) for x in Vn.min(0)],
                      'max': [round(float(x), 5) for x in Vn.max(0)]}},
              'material': {'roughness': 1.0, 'metalness': 0.75,
                           'normalScale': 1.0, 'aoIntensity': 1.0},
              'uvOrigin': 'gltf-top-left'}
    size = pack_csnm(os.path.join(OUT, name + '.csnm'), header, Vn, F, UVn, Nn)
    tex = save_textures(name, images, color_size, orm_size, normal_size)
    print(name, 'verts', len(Vn), 'tris', len(F), 'csnm', size, 'tex', tex,
          'bounds', Vn.min(0).round(3), Vn.max(0).round(3))


def main():
    os.makedirs(OUT, exist_ok=True)
    body = mesh_arrays(BODY_GLB)
    print('body fuente verts', len(body[0]), 'tris', len(body[3]),
          'texturas', {k: v.size for k, v in body[4].items()})
    body_lod('francotirador-alto', 60000, 2048, 1024, 2048, body)
    body_lod('francotirador-partida', 20000, 1024, 512, 1024, body)
    weapon = mesh_arrays(WEAPON_GLB)
    print('weapon fuente verts', len(weapon[0]), 'tris', len(weapon[3]),
          'texturas', {k: v.size for k, v in weapon[4].items()})
    weapon_lod('arma-alto', 30000, 2048, 1024, 2048, weapon)
    weapon_lod('arma-partida', 10000, 1024, 512, 1024, weapon)


if __name__ == '__main__':
    main()
