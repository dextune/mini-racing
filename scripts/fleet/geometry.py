"""Small, deterministic Y-up hard-surface modeling toolkit for Mini Racing.

All dimensions are in the catalog frame. Keep parts in assembly space until
export, so matching a hinge to fixed structure doesn't require a second transform.
"""
from contextlib import contextmanager
from itertools import product
from math import sin, cos, pi, tau, sqrt

# The pixel signs are actual faces. They stay readable in tools without fonts
# or textures, including when inspecting an individual GLB outside the demo.
FONT = dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-+/', '''
0e11111f111111 1e11111e11111e 0f10101010100f 1e11111111111e
1f10101e10101f 1f10101e101010 0f10101711110f 1111111f111111
0e04040404040e 0702020212120c 11121418141211 1010101010101f
111b1515111111 11191915131311 0e11111111110e 1e11111e101010
0e11111115120d 1e11111e141211 0f10100e01011e 1f040404040404
1111111111110e 11111111110a04 1111111515150a 11110a040a1111
11110a04040404 1f01020408101f 0e11131519110e 040c040404040e
0e11010204081f 1e01010e01011e 02060a121f0202 1f10101e01011e
0e10101e11110e 1f010204080808 0e11110e11110e 0e11110f01010e
00000000000606 0000001f000000 0004041f040400 01010204081010
'''.split()))


def add(a, b):
    return tuple(i+j for i, j in zip(a, b))


def sub(a, b):
    return tuple(i-j for i, j in zip(a, b))


def mul(a, s):
    return tuple(i*s for i in a)


def cross(a, b):
    x, y, z = a
    i, j, k = b
    return y*k-z*j, z*i-x*k, x*j-y*i


def unit(v):
    length = sqrt(sum(x*x for x in v))
    if length < 1e-12:
        raise ValueError(f'Zero length direction {v}')
    return mul(v, 1/length)


def rotation(rot):
    a, b, c = rot
    if a == b == c == 0:
        return lambda p: p
    ca, sa, cb, sb, cc, sc = cos(a), sin(a), cos(b), sin(b), cos(c), sin(c)

    def turn(p):
        x, y, z = p
        y, z = ca*y-sa*z, sa*y+ca*z
        x, z = cb*x+sb*z, cb*z-sb*x
        return cc*x-sc*y, sc*x+cc*y, z
    return turn


AXIS = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}
SIGNS = (-1, 1)


def basis(axis):
    z = unit(axis)
    x = unit(cross((0, 0, 1) if abs(z[2]) < .999 else (0, 1, 0), z))
    return x, cross(z, x), z


def triangulate(points):
    """Clip ears from a simple CCW outline. Reject self-crossing panels."""
    def area(a, b, c):
        return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])

    ps = list(points)
    while len(ps) > 3:
        for i, b in enumerate(ps):
            a, c = ps[i-1], ps[(i+1) % len(ps)]
            if area(a, b, c) < 1e-12:
                continue
            if any(min(area(a, b, p), area(b, c, p), area(c, a, p)) >= -1e-12
                   for p in ps if p not in (a, b, c)):
                continue
            yield a, b, c
            ps.pop(i)
            break
        else:
            raise ValueError(f'Non-simple panel: {points}')
    yield ps


class Geometry:
    def __init__(self, spec):
        self.spec = spec
        self.key = spec['key']
        self.primary, self.secondary, self.accent, self.trim = (
            spec['palette'][k] for k in ('primary', 'secondary', 'accent', 'trim'))
        self.pivots = {'Body': (0, 0, 0)}
        self.parts = {'Body': []}
        self.faces = self.parts['Body']

    @contextmanager
    def part(self, name, pivot):
        if name in self.parts or self.faces is not self.parts['Body']:
            raise ValueError(f'Duplicate or nested part {name}')
        self.pivots[name] = pivot
        self.faces = self.parts[name] = []
        try:
            yield
        finally:
            self.faces = self.parts['Body']

    def face(self, vs, color, normals=None):
        """Emit a convex face in outward CCW order."""
        self.faces.append((vs, color, normals))

    def _block(self, center, dims, color, bevel, turn):
        h = [d*.5 for d in dims]
        if min(h) <= 0:
            raise ValueError(f'Invalid box {center}, {dims}')
        b = max(0, min(bevel, .91*min(h)))
        # At each cube corner there are three new vertices, one per major face.
        def v(signs, axis):
            return add(center, turn(tuple(s*(h[i] if axis == i else h[i]-b)
                                          for i, s in enumerate(signs))))
        for i in range(3):
            j, k = (i+1) % 3, (i+2) % 3
            for s in SIGNS:
                vs = []
                for u, w in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
                    p = [0]*3
                    p[i], p[j], p[k] = s, u, w*s
                    vs.append(v(p, i))
                self.face(vs, color)
            if not b:
                continue
            for s, t in product(SIGNS, repeat=2):
                p = [0]*3
                p[i], p[j], p[k] = s, t, -s*t
                vs = [v(p, i), v(p, j)]
                p[k] = s*t
                self.face(vs + [v(p, j), v(p, i)], color)
        if b:
            for p in product(SIGNS, repeat=3):
                vs = [v(p, i) for i in range(3)]
                self.face(vs[::p[0]*p[1]*p[2]], color)

    def box(self, x, y, z, dx, dy, dz, color, b=0, rot=(0, 0, 0)):
        self._block((x, y, z), (dx, dy, dz), color, b, rotation(rot))

    def beam(self, a, b, width, depth, color, bevel=0):
        delta = sub(b, a)
        u, v, w = basis(delta)
        length = sqrt(sum(c*c for c in delta))
        self._block(mul(add(a, b), .5), (width, depth, length), color, bevel,
                    lambda p: add(add(mul(u, p[0]), mul(v, p[1])), mul(w, p[2])))

    def cyl(self, x, y, z, radius, length, color, axis='y', n=16, r2=None, rot=(0, 0, 0)):
        h = mul(rotation(rot)(AXIS[axis]), length*.5)
        self.rod(sub((x, y, z), h), add((x, y, z), h), radius, color, n, r2)

    def rod(self, a, b, r, color, n=10, r2=None):
        u, v, w = basis(sub(b, a))
        if r2 is None:
            r2 = r
        circle = [add(mul(u, cos(tau*i/n)), mul(v, sin(tau*i/n))) for i in range(n)]
        lower = [add(a, mul(p, r)) for p in circle]
        upper = [add(b, mul(p, r2)) for p in circle]
        if r:
            self.face(lower[::-1], color)
        if r2:
            self.face(upper, color)
        tilt = mul(w, (r-r2)/sqrt(sum(x*x for x in sub(b, a))))
        ns = [unit(add(p, tilt)) for p in circle]
        for i in range(n):
            j = (i+1) % n
            vs = [lower[i], lower[j], upper[j], upper[i]]
            norms = [ns[i], ns[j], ns[j], ns[i]] if n >= 10 and r and r2 else None
            self.face(vs, color, norms)

    def ball(self, x, y, z, rx, ry, rz, color, n=12, rings=8, rot=(0, 0, 0)):
        turn = rotation(rot)
        for j in range(rings+1):
            lat = pi*(j/rings-.5)
            vs, ns = [], []
            for i in range(n):
                a, b, c = cos(lat)*cos(tau*i/n), cos(lat)*sin(tau*i/n), sin(lat)
                vs.append(add((x, y, z), turn((rx*a, ry*b, rz*c))))
                ns.append(turn(unit((a/rx, b/ry, c/rz))))
            if j:
                self._join(prev, vs, color, normals, ns)
            prev, normals = vs, ns

    def _join(self, a, b, color, na=None, nb=None):
        for j in range(len(a)):
            i = j-1
            self.face([a[i], a[j], b[j], b[i]], color,
                      [na[i], na[j], nb[j], nb[i]] if na else None)

    def ring(self, x, y, z, radius, tube, color, axis='z', n=20, k=6, rot=(0, 0, 0)):
        turn = rotation(rot)
        u, v, w = basis(turn(AXIS[axis]))
        circle = [add(mul(u, cos(tau*i/n)), mul(v, sin(tau*i/n))) for i in range(n)]
        for j in range(k+1):
            ns = [add(mul(d, cos(tau*j/k)), mul(w, sin(tau*j/k))) for d in circle]
            vs = [add((x, y, z), add(mul(d, radius), mul(nn, tube))) for d, nn in zip(circle, ns)]
            if j:
                self._join(prev, vs, color, normals, ns)
            prev, normals = vs, ns

    def profile(self, points, z, depth, color):
        ps = [tuple(p) for p in points]
        ps = [p for i, p in enumerate(ps) if p != ps[i-1]]
        if sum(ps[i-1][0]*p[1]-ps[i-1][1]*p[0] for i, p in enumerate(ps)) < 0:
            ps.reverse()
        def plate(vertices, sign):
            return [(x, y, z+sign*depth/2) for x, y in vertices]
        self._join(plate(ps, -1), plate(ps, 1), color)
        for tri in triangulate(ps):
            self.face(plate(tri, 1), color)
            self.face(plate(tri[::-1], -1), color)

    def loft(self, sections, color):
        # A clockwise nose silhouette viewed from the rear.
        for i, (x, bottom, top, width, cut) in enumerate(sections):
            w = width*.5
            c = min(cut, .96*w, .48*(top-bottom))
            vs = [(x, y, z) for y, z in (
                (bottom, -w+c), (bottom+c, -w), (top-c, -w), (top, -w+c),
                (top, w-c), (top-c, w), (bottom+c, w), (bottom, w-c))]
            if i:
                self._join(prev, vs, color)
            else:
                self.face(vs[::-1], color)
            prev = vs
        self.face(vs, color)

    def text(self, text, x, y, z, height, color, side=1):
        unit_size = height/7
        for j, ch in enumerate(text.upper()):
            for i, row in enumerate(bytes.fromhex(FONT.get(ch, ''))):
                # Merge adjacent lit pixels into horizontal runs.
                for start in range(5):
                    if not (row & (16 >> start)) or row & (32 >> start):
                        continue
                    end = start+1
                    while row & (16 >> end):
                        end += 1
                    left = 6*(j-len(text)/2)+.5
                    vs = [(x+side*(left+dx)*unit_size, y+(3.5-i-dy)*unit_size, z)
                          for dx, dy in ((start, 1), (end, 1), (end, 0), (start, 0))]
                    self.face(vs, color)
