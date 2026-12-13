"""Bake indexed, color-batched glTF 2.0 meshes and retain moving pivots."""
from collections import defaultdict
from functools import lru_cache
import json
import struct

import numpy as np

from geometry import sub, cross

# Signed position units keep the origin at each hinge. Uniform scaling is
# applied at the mesh node, never to the vehicle or to the pivot translation.
UNITS = 16000

# A few physical finishes, many paint colors. One draw per finish, one per
# moving assembly. Never collapse animated parts into the static body.
FINISH = {
    'Enamel': (.21, .31),
    'Glass': (.36, .14),
    'Satin': (.24, .34),
    'Alloy': (.70, .31),
    'Rubber': (.04, .77),
    'Optics': (.08, .22),
    'Mechanism': (.27, .35),
    'Wheel': (.12, .55),
}
PALETTE = {
    'tire': (0x222731, 'Rubber'), 'black': (0x18202B, 'Rubber'),
    'glass': (0x294D63, 'Glass'), 'steel': (0x8696A7, 'Alloy'),
    'chrome': (0xDAE8F0, 'Alloy'), 'gold': (0xFFBD56, 'Alloy'),
    'lamp': (0xFFF3BA, 'Optics'), 'amber': (0xFF951B, 'Optics'),
    'red': (0xFF293D, 'Optics'), 'blue': (0x2C9AFF, 'Optics'),
    'white': (0xF8F7EC, 'Enamel'),
}


@lru_cache(None)
def paint(color):
    if isinstance(color, str) and not color.startswith('#'):
        value, finish = PALETTE[color]
    else:
        value = int(color[1:], 16) if isinstance(color, str) else color
        finish = 'Enamel'
    srgb = [((value >> i) & 255)/255 for i in (16, 8, 0)]
    rgb = tuple(round(255*(t/12.92 if t <= .04045 else ((t+.055)/1.055)**2.4))
                for t in srgb)
    return finish, rgb


def indexed(faces, origin, smooth):
    vertices, indices = {}, []
    for vs, color, normals in faces:
        rgb = paint(color)[1]
        local = [tuple(round(c*UNITS) for c in sub(p, origin)) for p in vs]
        for i in range(2, len(vs)):
            normal = cross(sub(local[i-1], local[0]), sub(local[i], local[0]))
            if not any(normal):
                continue  # cone tips, pole vertices and zero-cut loft sections
            for k in (0, i-1, i):
                n = tuple(round(c*127) for c in normals[k]) if smooth else ()
                key = (local[k], n, rgb)
                indices.append(vertices.setdefault(key, len(vertices)))
    if not indices:
        raise ValueError('Empty primitive')
    p, n, c = zip(*vertices)
    if any(x < -32768 or x > 32767 for pos in p for x in pos):
        raise ValueError('Position out of range for quantization')
    return (np.array(p, '<i2'), np.array(n, 'i1'), np.array(c, 'u1'),
            np.array(indices, '<u2' if len(p) < 65536 else '<u4'))


class BinaryScene:
    def __init__(self, model):
        self.payload = bytearray()
        self.materials = {}
        self.tris = 0
        self.doc = {
            'asset': {'version': '2.0', 'generator': 'Mini Racing Fleet'},
            'extensionsUsed': ['KHR_mesh_quantization'],
            'extensionsRequired': ['KHR_mesh_quantization'],
            'scene': 0, 'scenes': [{'name': model.key, 'nodes': []}],
            'nodes': [], 'meshes': [], 'materials': [],
            'accessors': [], 'bufferViews': [],
        }
        wheel_meshes = {}
        for name, faces in model.parts.items():
            groups = defaultdict(list)
            wheel = name.startswith('Wheel_')
            for face in faces:
                finish = paint(face[1])[0] if name == 'Body' else ('Wheel' if wheel else 'Mechanism')
                # Hard edges use the glTF flat-normal rule. This keeps coincident
                # vertices welded instead of multiplying them per face. Preserve
                # analytic normals for turned, molded and rounded bodywork.
                if name == 'Body' and face[2] and finish not in ('Glass', 'Optics', 'Rubber'):
                    finish = 'Satin'
                groups[finish].append(face)
            pos = model.pivots[name]
            node = {'name': name, 'translation': pos, 'scale': [1/UNITS]*3, 'mesh': len(self.doc['meshes'])}
            self.doc['scenes'][0]['nodes'].append(len(self.doc['nodes']))
            self.doc['nodes'].append(node)
            if wheel:
                node['extras'] = model.wheel_meta[name]
                # Rotate a shared wheel mesh to put its detailed hub outboard.
                spec = model.spec['wheels'][int(name.split('_')[1])]
                key = (spec['r'], spec['w'], spec['style'], spec.get('rim'), spec['z'] == 0)
                if key in wheel_meshes:
                    node['mesh'], side, triangles = wheel_meshes[key]
                    if spec['z'] * side < 0:
                        node['rotation'] = [0, 1, 0, 0]
                    self.tris += triangles
                    continue
                wheel_meshes[key] = (node['mesh'], spec['z'], sum(len(f[0])-2 for f in faces))
            primitives = [self.primitive(v, pos, k) for k, v in groups.items()]
            self.doc['meshes'].append({'name': name+'Mesh', 'primitives': primitives})

        self.vertices = sum(self.doc['accessors'][pr['attributes']['POSITION']]['count']
                            for mesh in self.doc['meshes'] for pr in mesh['primitives'])
        self.draws = sum(len(self.doc['meshes'][node['mesh']]['primitives'])
                         for node in self.doc['nodes'])
        if self.vertices > 8500 or self.draws > 13:
            raise ValueError(f'{model.key} exceeds budget: {self.vertices} vertices, {self.draws} draws')

    def buffer(self, a, kind):
        indices = kind == 'SCALAR'
        view = {'buffer': 0, 'byteOffset': len(self.payload), 'target': 34963 if indices else 34962}
        if not indices:
            # glTF vertex attributes start on four-byte boundaries.
            a = np.pad(a, ((0, 0), (0, 1)))
            view['byteStride'] = a.itemsize*4
        self.payload.extend(a.tobytes())
        view['byteLength'] = a.nbytes
        self.payload.extend(bytes(-len(self.payload) % 4))
        acc = {'bufferView': len(self.doc['bufferViews']), 'count': len(a),
               'componentType': {'|i1': 5120, '|u1': 5121, '<i2': 5122, '<u2': 5123, '<u4': 5125}[a.dtype.str],
               'type': 'SCALAR' if indices else 'VEC3'}
        if kind == 'POSITION':
            acc.update(min=a.min(axis=0).tolist()[:3], max=a.max(axis=0).tolist()[:3])
        if kind in ('NORMAL', 'COLOR'):
            acc['normalized'] = True
        self.doc['bufferViews'].append(view)
        self.doc['accessors'].append(acc)
        return len(self.doc['accessors'])-1

    def primitive(self, faces, pos, finish):
        if finish not in self.materials:
            metal, rough = FINISH[finish]
            mat = {'name': finish, 'pbrMetallicRoughness': {
                'metallicFactor': metal, 'roughnessFactor': rough}}
            if finish == 'Optics':
                mat['emissiveFactor'] = [.12, .067, .032]
            self.materials[finish] = len(self.materials)
            self.doc['materials'].append(mat)
        smooth = finish == 'Satin'
        p, n, c, i = indexed(faces, pos, smooth)
        self.tris += len(i)//3
        attributes = {'POSITION': self.buffer(p, 'POSITION'), 'COLOR_0': self.buffer(c, 'COLOR')}
        if smooth:
            attributes['NORMAL'] = self.buffer(n, 'NORMAL')
        return {'attributes': attributes, 'indices': self.buffer(i, 'SCALAR'),
                'material': self.materials[finish]}

    def write(self, path):
        self.doc['buffers'] = [{'byteLength': len(self.payload)}]
        raw = json.dumps(self.doc, separators=(',', ':'), allow_nan=False).encode()
        raw += b' '*(-len(raw) % 4)
        size = 28+len(raw)+len(self.payload)
        path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, size, len(raw), b'JSON')+
                         raw+struct.pack('<I4s', len(self.payload), b'BIN\0')+self.payload)
