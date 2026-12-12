"""Construction fleet. The boom joints, slew bearings and driven drums are modeled at rest."""

from math import cos, pi, sin
from random import Random

SIDES = (-1, 1)
GRAPHITE = 0x292F36
SLATE = 0x475363
ZINC = 0xB6C3CF
SAFETY = 0xFFD32B
ICE = 0xE1ECF3


def _hydraulic(m, start, end, radius, housing):
    """Painted cylinder barrel, ferrules, gland and polished piston rod."""
    def pt(t):
        return tuple(a + (b - a) * t for a, b in zip(start, end))
    m.rod(start, pt(.58), radius, housing, 10)
    m.rod(pt(.08), pt(.13), radius * 1.09, GRAPHITE, 10)
    m.rod(pt(.56), pt(.62), radius * 1.12, 'steel', 10)
    m.rod(pt(.62), end, radius * .56, 'chrome', 10)
    m.rod(pt(.93), end, radius * .85, 'black', 10)


def _pipe(m, points, r=.01, color=GRAPHITE):
    for a, b in zip(points, points[1:]):
        m.rod(a, b, r, color, 8)


def _hinge(m, x, y, z, r, width, color):
    m.cyl(x, y, z, r, width, color, 'z', 12)
    m.cyl(x, y, z, r * .66, width + .012, 'steel', 'z', 12)
    m.cyl(x, y, z, r * .36, width + .022, ZINC, 'z', 6)


def _exhaust(m, base):
    # Match the physical stack to the plume socket in the vehicle catalog.
    x, y, z = m.spec['dieselStackTip']
    h = y - base
    m.cyl(x, base + h / 2, z, .028, h, GRAPHITE, n=12)
    m.cyl(x, base + h * .32, z, .043, h * .64, 'steel', n=12)
    for f in (.1, .54, .92):
        m.cyl(x, base + h * f, z, .046 if f < .6 else .033, .013, ZINC, n=12)
    m.cyl(x, y + .001, z, .021, .003, 'black', n=12)


def _hazard(m, x, y, z, length, height, count, paint=SAFETY):
    """Alternating painted chevrons on a side panel."""
    m.box(x, y, z, length, height, .006, paint)
    d = length / (count + 1)
    for i in range(count):
        a = x - length / 2 + d * (i + .16)
        m.profile([(a, y - height / 2), (a + d * .5, y - height / 2),
                   (a + d, y + height / 2), (a + d * .5, y + height / 2)], z, .008, 'black')


def _ladder(m, x, low, high, mid, width, count, color='steel'):
    for side in SIDES:
        m.box(x, (high + low) / 2, mid + side * width / 2, .018, high - low, .018, color)
    for i in range(count):
        m.box(x, low + .012 + i * (high - low - .024) / (count - 1), mid, .028, .015, width, ZINC)


def _tracks(m):
    """Shoe pitch follows catalog sprocket spacing, including the return arcs."""
    front, _, rear, _ = m.spec['wheels']
    a, b, r = rear['x'], front['x'], front['r']
    width, gauge = front['w'] + .062, front['z']
    mid = (a + b) * .5
    m.box(mid, r + .041, 0, b - a, .165, gauge * 2, GRAPHITE, .032)
    m.box(mid, 2 * r - .012, 0, b - a - .11, .10, gauge * 1.7, 'black', .018)
    n = round((b - a) / .078)
    arc_steps = 7
    for side in SIDES:
        z = gauge * side
        def shoe(x, y, angle, pitch):
            # Keep the trailing corner of a tilted shoe above the road.
            y = max(y, .496*pitch*abs(sin(angle)) + .016*abs(cos(angle)))
            m.box(x, y, z, .99 * pitch, .024, width, GRAPHITE, rot=(0, 0, angle))
            m.box(x, y, z, .34 * pitch, .03, width + .007, SLATE, rot=(0, 0, angle))

        for i in range(n):
            x = a + (i + .5) * (b - a) / n
            for y in (.016, 2 * r + .003):
                shoe(x, y, 0, (b - a) / n)
        for j in range(arc_steps):
            angle = (j + .5) * pi / arc_steps
            for sign, center in ((-1, a), (1, b)):
                shoe(center + sign * sin(angle) * (r + .005), r + cos(angle) * (r - .01),
                     -sign * angle, (r + .006) * pi / arc_steps)

        m.box(mid, r + .011, z, b - a - 2 * r, r * .92, width * .82, SLATE, .025)
        for j in range(4):
            x = mid + (j - 1.5) * (b - a - 2 * r) * .235
            m.cyl(x, .095, z, .067, width * .89, 'tire', 'z', 12)
            m.cyl(x, .095, z, .043, width * .92, 'steel', 'z', 10)
            m.cyl(x, .095, z, .019, width * .975, GRAPHITE, 'z', 8)
        m.box(mid, r + .048, z, b - a - .24, .052, width * .96, m.trim, .009)
        for j in (-1, 0, 1):
            m.cyl(mid + j * .16, r + .048, z, .012, width * 1.02, ZINC, 'z', 6)


def _operator_cab(m, rear, front, bottom, roof, z, width, color):
    """Sloping glass house with a narrow vent pane, split windshield and rain visor."""
    length = front - rear
    center = .5 * (front + rear)
    sill, high = bottom + .105, roof - .05
    inset = .14 * length
    outline = [(rear, bottom), (front, bottom), (front, sill),
               (front - inset, high), (front - inset - .028, roof),
               (rear + .045, roof), (rear, high)]
    m.profile(outline, z, width, 'glass')
    m.box(center, bottom + .05, z, length + .008, .11, width + .016, color, .018)
    m.box(center - .015, roof, z, length + .026, .048, width + .072, color, .015)
    m.box(center - .035, roof + .03, z, length * .47, .023, width * .65, GRAPHITE, .009)
    for sign in SIDES:
        outside = z + sign * width / 2
        m.box(rear + .015, (bottom + high) / 2, outside, .042,
              high - bottom + .055, .036, GRAPHITE, .007)
        m.beam((front - .012, sill, outside), (front - inset, roof, outside),
               .037, .035, GRAPHITE, .005)
        m.box(rear + length * .32, (sill + high) / 2, outside, .016, high - sill, .017, 'black')
        m.box(center - .016, high + .009, outside, length - .035, .05, .022, GRAPHITE)
        m.box(center, sill + .037, outside, length, .017, .022, GRAPHITE)
        m.box(rear + .055, sill + .076, outside, .055, .012, .03, ZINC)
        m.box(front - .02, roof - .017, z + sign * width * .35,
              .048, .054, .078, GRAPHITE, .009)
        m.box(front + .006, roof - .017, z + sign * width * .35,
              .012, .032, .057, 'lamp', .004)
    m.box(rear, high, z, .041, .05, width + .025, GRAPHITE)
    m.beam((front, sill, z), (front - inset, high, z), .02, .018, 'black')
    m.rod((front + .006, sill, z), (front - inset * .48 + .01, (sill + high) / 2, z - width * .32),
          .006, 'black', 6)


def _controls(m, x, y, z, steering=True):
    """Open operator station. Datum at the center of the seat pedestal."""
    m.box(x, y + .034, z, .19, .068, .19, SLATE, .014)
    m.box(x, y + .09, z, .223, .064, .243, 'tire', .024)
    m.box(x - .097, y + .20, z, .055, .206, .236, GRAPHITE, .019, (0, 0, .13))
    m.box(x - .121, y + .326, z, .052, .06, .148, 'black', .012)
    for s in SIDES:
        mz = z + s * .14
        m.box(x - .025, y + .162, mz, .171, .033, .042, GRAPHITE, .009)
        m.box(x - .065, y + .108, mz, .026, .107, .028, 'steel')
        m.rod((x + .095, y, mz), (x + .13, y + .194, mz), .009, 'steel', 8)
        m.ball(x + .13, y + .194, mz, .02, .027, .02, 'black', n=8, rings=4)
    if steering:
        m.box(x + .3, y - .082, z, .111, .186, .177, GRAPHITE, .018)
        m.box(x + .279, y + .029, z, .152, .075, .206, SLATE, .019)
        for i in range(3):
            m.cyl(x + .21, y + .031, z + (i - 1)*.053, .017, .02,
                  ('red', 'amber', 'lamp')[i], 'x', 8)
        m.rod((x + .30, y - .06, z), (x + .22, y + .24, z), .02, GRAPHITE)
        m.ring(x + .22, y + .24, z, .073, .012, 'black', 'y', 16, 6, (0, 0, .28))
        m.rod((x + .22, y + .24, z - .073), (x + .22, y + .24, z + .073), .01, SLATE)


def _dipper(m, pivot, scale, elbow, tip):
    """Tapered boom and stick. Bucket has side plates around a hollow scoop."""
    x, y, z = pivot
    ex, ey = elbow
    bx, by = tip
    s = scale
    bend = x + .23 * s
    rise = ey - .09 * s
    with m.part('ArmPivot', pivot):
        m.profile([(x - .072*s, y), (bend - .09*s, rise + .056*s),
                   (bend, ey + .028*s), (ex, ey + .055*s), (ex, ey - .057*s),
                   (bend + .066*s, rise - .019*s), (x + .06*s, y - .038*s)],
                  z, .14*s, m.primary)
        m.profile([(ex - .08*s, ey + .135*s), (ex + .044*s, ey + .12*s),
                   (ex + .085*s, ey - .036*s), (bx + .033*s, by - .006*s),
                   (bx - .046*s, by), (ex - .049*s, ey - .061*s)], z, .118*s, m.primary)
        for sign in SIDES:
            offset = z + sign * .094*s
            _hydraulic(m, (x + .066*s, y - .035*s, offset),
                       (bend + .102*s, rise + .016*s, offset), .029*s, GRAPHITE)
            badge = (ex + bend)*.5 - (.024 if s < 1 else 0)
            m.box(badge, ey - .006*s, z + sign * .071*s, .203*s, .057*s, .005, GRAPHITE)
            m.text('EX-7' if s == 1 else 'EX-3', badge, ey - .006*s,
                   z + sign * .075*s, .04*s, ICE, sign)
        _hydraulic(m, (bend - .035*s, ey + .015*s, z), (ex - .036*s, ey + .126*s, z),
                   .031*s, m.primary)
        _hydraulic(m, (ex + .07*s, ey, z), (bx + .09*s, by + .1*s, z), .024*s, GRAPHITE)
        _hinge(m, x, y, z, .076*s, .244*s, m.primary)
        _hinge(m, ex, ey, z, .064*s, .18*s, m.primary)
        _hinge(m, bx, by, z, .049*s, .166*s, GRAPHITE)
        _pipe(m, [(x - .06*s, y + .014*s, z), (bend - .158*s, rise, z),
                  (bend - .091*s, ey + .069*s, z), (bend, ey + .096*s, z),
                  (ex - .064*s, ey + .162*s, z), (ex + .075*s, ey + .098*s, z),
                  (ex + .085*s, ey, z)], .012*s, 'black')
        # Curved cheek plates, rolled back, cutting edge and replaceable teeth.
        edge = [(-.015, .029), (.119, -.036), (.145, -.148), (.076, -.228),
                (-.142, -.25), (-.109, -.194)]
        wall = [(bx + u*s, by + v*s) for u, v in edge]
        for sign in SIDES:
            m.profile(wall, z + sign * .163*s, .022*s, SLATE)
            m.beam((bx + .005*s, by - .034*s, z + sign * .08*s),
                   (bx + .09*s, by + .1*s, z + sign * .08*s), .038*s, .019*s, m.trim)
        _hinge(m, bx + .09*s, by + .1*s, z, .027*s, .174*s, 'steel')
        for a, b in zip(wall[:4], wall[1:5]):
            m.beam((*a, z), (*b, z), .025*s, .327*s, 'steel')
        for j in range(-2, 3):
            m.profile([(bx - .105*s, by - .22*s), (bx - .193*s, by - .263*s),
                       (bx - .109*s, by - .267*s)], z + j * .066*s, .035*s, ZINC)


def _excavator(m):
    _tracks(m)
    m.cyl(-.054, .368, 0, .282, .103, 'steel', n=24)
    m.cyl(-.054, .397, 0, .30, .024, GRAPHITE, n=24)
    m.loft([(-.72, .45, .623, .513, .045), (-.64, .42, .703, .766, .033),
            (-.264, .42, .703, .766, .033), (-.209, .42, .56, .766, .022),
            (.328, .42, .545, .766, .017)], m.primary)
    m.box(-.473, .723, -.007, .391, .063, .66, GRAPHITE, .029)
    m.box(-.084, .636, -.264, .315, .189, .226, m.primary, .024)
    for n in range(6):
        m.box(-.534 + .036 * n, .758, .13, .02, .013, .198, SLATE)
        m.box(-.555 + .04 * n, .633, .384, .018, .087, .011, GRAPHITE, rot=(0, 0, -.22))
        m.box(-.184 + .04 * n, .641, -.38, .018, .096, .012, GRAPHITE)
    for side in SIDES:
        _hazard(m, -.478, .499, side * .386, .32, .061, 5)
        m.box(-.712, .528, side * .219, .029, .048, .077, 'red', .008)
    m.box(-.722, .553, 0, .012, .069, .221, GRAPHITE)
    for sign in SIDES:
        m.box(.05, .465, sign*.384, .198, .057, .007, GRAPHITE)
        m.text('230', .05, .465, sign*.389, .041, ICE, sign)
    _exhaust(m, .726)
    _operator_cab(m, -.18, .319, .532, 1.058, .206, .323, m.primary)
    m.beacon(-.079, 1.081, .104)
    _pipe(m, [(-.636, .74, .269), (-.636, .867, .269),
              (-.279, .867, .269), (-.279, .74, .269)], .012, m.primary)
    _dipper(m, (.204, .583, -.129), 1, (.818, 1.149), (1.047, .55))


def _mini_excavator(m):
    _tracks(m)
    m.cyl(-.064, .317, 0, .229, .073, GRAPHITE, n=20)
    m.box(-.056, .403, 0, .758, .136, .594, m.primary, .042)
    m.box(-.313, .497, 0, .308, .25, .604, m.primary, .069)
    m.box(-.411, .543, 0, .133, .128, .48, GRAPHITE, .025)
    m.box(-.175, .477, .097, .342, .05, .373, SLATE, .011)
    _controls(m, -.116, .488, .096, False)
    _exhaust(m, .594)
    for side in SIDES:
        z = side * .183 + .078
        m.beam((-.25, .496, z), (-.217, .958, z), .044, .042, GRAPHITE, .006)
        m.beam((.196, .46, z), (.137, .953, z), .029, .032, SLATE, .005)
        m.box(-.059, .952, z, .472, .042, .04, GRAPHITE, .006)
        m.box(.171, .934, z, .046, .043, .065, 'lamp', .008)
        m.box(-.408, .45, side * .262, .067, .035, .088, 'red', .008)
        _hazard(m, .091, .404, .299 * side, .25, .05, 5)
        for i in range(3):
            m.box(-.312, .457 + i * .033, side * .303, .125, .016, .013, GRAPHITE)
        m.beam((.218, .21, side * .18), (.581, .127, side * .18), .052, .048, GRAPHITE)
    m.box(-.052, .988, .079, .516, .065, .464, m.primary, .023)
    m.box(-.06, 1.015, .079, .348, .024, .317, GRAPHITE, .008)
    m.beacon(-.201, 1.026, .218)
    m.box(.582, .159, 0, .053, .218, .799, m.primary, .017, (0, 0, .147))
    m.box(.602, .07, 0, .062, .044, .819, 'steel', .007)
    _hydraulic(m, (.20, .246, 0), (.57, .184, 0), .026, GRAPHITE)
    _dipper(m, (.229, .498, -.135), .756, (.583, 1.019), (.805, .618))


def _bulldozer(m):
    _tracks(m)
    m.box(-.203, .438, 0, .77, .203, .646, m.primary, .044)
    m.loft([(-.019, .338, .721, .527, .029), (.439, .338, .692, .527, .034),
            (.552, .348, .617, .482, .047)], m.primary)
    m.box(.55, .489, 0, .036, .251, .398, GRAPHITE, .009)
    for k in range(7):
        m.box(.571, .39 + .033 * k, 0, .007, .011, .354, 'steel')
    _operator_cab(m, -.528, -.009, .519, 1.022, 0, .519, m.primary)
    _exhaust(m, .663)
    m.cyl(.194, .768, -.145, .045, .166, GRAPHITE, n=12)
    m.cyl(.194, .848, -.145, .067, .036, 'steel', n=12)
    m.beacon(-.402, 1.047, -.164)
    for sign in SIDES:
        m.box(-.085, .368, sign * .37, 1.009, .046, .226, GRAPHITE, .008)
        m.box(.214, .524, sign * .265, .308, .164, .018, SLATE, .007)
        for j in range(6):
            m.box(.101 + j * .047, .527, sign * .277, .021, .124, .009,
                  'black', rot=(0, 0, -.27))
        _hazard(m, -.365, .452, sign * .325, .29, .052, 5)
        m.box(.494, .621, sign * .226, .097, .067, .092, GRAPHITE, .012)
        m.box(.547, .621, sign * .226, .012, .046, .066, 'lamp')
        m.box(-.583, .462, sign * .239, .041, .048, .094, 'red')
        # Outside push beams connect the trunnions and blade end plates.
        m.beam((-.035, .174, sign * .518), (.752, .21, sign * .518), .074, .068, m.primary, .01)
        _hinge(m, -.035, .174, sign * .5, .054, .125, GRAPHITE)
        _hydraulic(m, (.336, .627, sign * .313), (.729, .275, sign * .375),
                   .038, m.primary)
        m.rod((.334, .625, sign * .232), (.334, .625, sign * .36), .048, GRAPHITE)
        m.profile([(.697, .138), (.812, .074), (.842, .095), (.826, .501),
                   (.769, .542), (.71, .492)], sign * .548, .026, m.primary)
        m.beam((-.507, .354, sign * .205), (-.754, .293, sign * .205),
               .076, .062, GRAPHITE, .01)
        _hydraulic(m, (-.516, .499, sign * .193), (-.766, .351, sign * .193),
                   .027, m.primary)
    m.profile([(.739, .55), (.706, .387), (.722, .19), (.797, .068),
               (.864, .068), (.781, .221), (.764, .395), (.805, .55)], 0, 1.083, m.primary)
    m.box(.856, .092, 0, .038, .062, 1.126, 'steel', .006, (0, 0, .36))
    for j in range(-5, 6):
        m.cyl(.875, .094, j * .096, .01, .012, ZINC, 'x', 6)
    m.box(-.758, .304, 0, .126, .097, .626, SLATE, .019)
    for k in (-.24, 0, .24):
        m.profile([(-.753, .389), (-.827, .367), (-.859, .112), (-.784, .068),
                   (-.789, .151)], k, .055, 'steel')
        m.box(-.785, .366, k, .101, .055, .079, m.primary, .009)


def _dump_truck(m):
    """Quarry hauler with a rock guard projecting out above the offset cockpit."""
    m.chassis(-.812, .821, .808, .373, m.secondary)
    m.box(.534, .463, 0, .549, .201, .796, m.accent, .036)
    m.box(.633, .611, -.175, .375, .184, .407, m.accent, .029)
    m.box(.814, .527, -.078, .043, .271, .465, GRAPHITE, .013)
    for j in range(8):
        m.box(.84, .417 + j * .032, -.078, .009, .01, .433, 'steel')
    _operator_cab(m, .299, .736, .543, .883, .201, .325, m.accent)
    _ladder(m, .848, .202, .582, .225, .142, 5, m.accent)
    m.box(.81, .25, 0, .084, .117, .819, SLATE, .017)
    for s in SIDES:
        m.box(.824, .443, s * .354, .041, .098, .099, 'black', .01)
        for j in range(2):
            m.cyl(.852, .42 + j * .045, s * .354, .018, .021, 'lamp', 'x', 10)
        m.box(.581, .37, s * .423, .476, .056, .123, m.secondary, .008)
        m.box(.579, .476, s * .401, .263, .093, .009, GRAPHITE, .004)
        m.text('25T', .579, .476, s * .407, .065, m.accent, s)
        _hydraulic(m, (-.273, .32, s * .288), (.096, .545, s * .287), .041, 'steel')
    _pipe(m, [(.374, .54, -.396), (.374, .765, -.396), (.776, .765, -.396),
              (.819, .765, -.302), (.819, .62, -.302)], .012, m.accent)
    _exhaust(m, .367)

    m.profile([(-.803, .476), (-.733, .387), (.072, .403), (.165, .546),
               (.155, .964), (.094, .946), (.072, .516), (-.705, .46)],
              0, .785, m.primary)
    m.beam((.106, .963, 0), (.806, 1.022, 0), .053, .799, m.primary, .011)
    m.beam((.796, 1.018, 0), (.799, 1.067, 0), .042, .822, m.accent, .009)
    for s in SIDES:
        m.profile([(-.921, .858), (-.78, .444), (-.68, .392), (.142, .459),
                   (.14, .979), (-.018, .866)], .395 * s, .046, m.primary)
        m.box(-.383, .858, .405 * s, 1.104, .049, .074, m.accent, .009)
        m.beam((-.757, .444, .411 * s), (.135, .49, .411 * s),
               .046, .054, 0xB2420D, .008)
        for j in range(5):
            x = -.73 + j * .2
            m.beam((x, .456 + j * .01, .428 * s), (x - .086, .843, .428 * s),
                   .043, .035, 0xF67B25, .008)
        m.beam((.064, .852, s * .386), (.54, .994, s * .386), .037, .031, m.primary)
        _hazard(m, .535, 1.002, s * .402, .284, .036, 5)
    m.beam((-.791, .466, 0), (-.912, .853, 0), .04, .804, m.primary, .009)
    for z in (-.33, -.11, .11, .33):
        m.beam((-.824, .463, z), (-.942, .853, z), .033, .04, m.accent)
    _hinge(m, -.738, .393, 0, .049, .867, GRAPHITE)
    # Sculpt a low mound from warm, irregular facets. Seed keeps rebuilds byte-stable.
    m.box(-.336, .688, 0, .882, .292, .742, 0x625044, .019)
    rng = Random(25)
    for i in range(7):
        for j in range(5):
            x = -.737 + i * .131 + rng.uniform(-.014, .014)
            z = (j - 2) * .137 + rng.uniform(-.016, .016)
            y = .975 - .027 * abs(i - 3) - .028 * abs(j - 2) + rng.uniform(-.03, .03)
            stone = rng.choice((0x755F50, 0x917968, 0x65584B, 0xA88A6B, 0x594D40, 0x726B64))
            # Broken rock is angular; vary both the footprint and the fracture planes.
            foot, rim = [], []
            start = rng.random()
            for k in range(6):
                a = start + k*pi/3
                radius = rng.uniform(.075, .10)
                foot.append((x + radius*cos(a), .797, z - radius*sin(a)))
                rim.append((x + radius*cos(a)*.87, y + rng.uniform(-.028, .028),
                            z - radius*sin(a)*.87))
            apex = (x + rng.uniform(-.016, .016), y + rng.uniform(.037, .084),
                    z + rng.uniform(-.016, .016))
            radius = rng.uniform(.014, .051)
            crown = [(apex[0] + radius*cos(start+k*pi/3), apex[1],
                      apex[2] - radius*sin(start+k*pi/3)) for k in range(6)]
            m.face(foot[::-1], stone)
            m.face(crown, stone)
            for k in range(6):
                m.face([foot[k-1], foot[k], rim[k], rim[k-1]], stone)
                m.face([rim[k-1], rim[k], crown[k], crown[k-1]], stone)


def _cement_mixer(m):
    m.chassis(-.808, .851, .763, .348, m.primary)
    m.cab(.295, .847, .736, .348, .922, m.secondary, m.primary)
    _exhaust(m, .349)
    m.box(.231, .539, 0, .103, .39, .492, m.primary, .026)
    m.cyl(.201, .733, 0, .102, .146, SLATE, 'x', 16)
    m.box(-.704, .385, 0, .16, .073, .745, m.primary, .013)
    for s in SIDES:
        m.beam((-.71, .397, s * .298), (-.683, .723, s * .138), .066, .072, m.primary)
        m.cyl(-.611, .596, s * .18, .053, .115, GRAPHITE, 'x', 12)
        m.cyl(-.611, .596, s * .18, .031, .128, 'steel', 'x', 10)
        m.box(-.255, .411, s * .34, .667, .09, .065, m.secondary, .013)
        m.box(-.259, .41, s * .374, .617, .033, .011, m.accent)
    # Variable section vessel and reinforcing bands on one coaxial spindle.
    with m.part('MixerDrum', (-.272, .733, 0)):
        sections = [
            (-.739, .123, GRAPHITE), (-.693, .148, m.primary), (-.613, .202, m.secondary),
            (-.523, .266, m.accent), (-.491, .288, m.secondary), (-.41, .337, m.primary),
            (-.069, .337, m.secondary), (.019, .301, m.accent), (.047, .278, m.secondary),
            (.157, .142, GRAPHITE), (.192, .083, GRAPHITE)]
        for (a, ra, color), (b, rb, _) in zip(sections, sections[1:]):
            m.cyl((a+b)/2, .733, 0, ra, b-a, color, 'x', 28, rb)
        for x, r in ((-.703, .156), (-.62, .214), (-.411, .343), (-.068, .343), (.138, .177)):
            m.cyl(x, .733, 0, r, .022, 'steel', 'x', 28)
        # Follow the cylinder with three continuous swept vanes. Rotate the
        # narrow end toward the charge door so the spin reads even at a distance.
        for j in range(3):
            previous = None
            for i in range(17):
                t = i / 16
                a = j * 2*pi/3 + 1.42*t
                x = -.371 + .228*t
                r = .34
                offsets = (-.031-.028*t, .031+.028*t)
                pair = [(x + offset, .733 + r*cos(a), r*sin(a)) for offset in offsets]
                normal = (0, cos(a), sin(a))
                if previous:
                    m.face([previous[0], pair[0], pair[1], previous[1]], m.secondary,
                           [prev_normal, normal, normal, prev_normal])
                previous, prev_normal = pair, normal
        m.cyl(-.746, .733, 0, .099, .022, 'black', 'x', 20)
    m.cyl(-.808, .89, 0, .066, .213, m.primary, n=8, r2=.17)
    m.cyl(-.808, 1.003, 0, .181, .03, SLATE, n=8)
    m.cyl(-.808, 1.021, 0, .143, .01, 'black', n=8)
    m.box(-.801, .71, 0, .128, .16, .208, SLATE, .018)
    m.cyl(-.831, .628, 0, .112, .066, 'steel', n=10)
    m.beam((-.83, .617, 0), (-1.107, .349, 0), .038, .223, 'steel', .005)
    for sign in SIDES:
        m.beam((-.818, .66, .111*sign), (-1.099, .391, .111*sign), .091, .017, m.primary)
    _ladder(m, -.805, .189, .967, .282, .13, 8, m.accent)
    _pipe(m, [(-.705, .416, -.284), (-.822, .416, -.284), (-.822, .887, -.284),
              (-.822, .978, -.15)], .018, m.primary)


def _road_roller(m):
    """Single vibratory drum in a live yoke. The catalog rear axle remains pneumatic."""
    m.loft([(-.775, .342, .541, .543, .053), (-.652, .332, .6, .679, .025),
            (-.26, .325, .605, .679, .025), (.093, .196, .43, .614, .031)], m.primary)
    m.box(-.393, .229, 0, .724, .167, .559, GRAPHITE, .035)
    m.box(-.753, .353, 0, .09, .1, .712, GRAPHITE, .015)
    m.box(-.767, .477, 0, .035, .157, .384, 'black', .008)
    for j in range(4):
        m.box(-.788, .421 + .035*j, 0, .015, .012, .354, 'steel')
    m.box(.001, .396, 0, .392, .061, .523, GRAPHITE, .012)
    _operator_cab(m, -.197, .184, .425, .954, 0, .49, m.primary)
    _exhaust(m, .541)
    m.beacon(-.117, .978, -.141)
    m.cyl(.128, .28, 0, .101, .197, 'steel', n=14)
    m.cyl(.128, .294, 0, .113, .055, m.accent, n=14)
    m.box(.209, .254, 0, .104, .133, .882, m.primary, .016)
    for s in SIDES:
        m.box(-.734, .43, s * .299, .101, .068, .084, 'red', .011)
        m.box(-.49, .487, s * .341, .292, .154, .012, GRAPHITE, .005)
        for j in range(6):
            m.box(-.597 + .044*j, .487, s*.35, .017, .112, .012, SLATE, rot=(0, 0, -.23))
        m.box(-.479, .366, s*.396, .562, .048, .159, SLATE, .008)
        for i in range(4):
            m.box(-.649 + i * .11, .392, s*.399, .06, .012, .108, GRAPHITE)
        m.text('R9', .12, .476, s*.256, .046, GRAPHITE, s)
        _pipe(m, [(-.213, .387, s*.365), (-.158, .636, s*.365),
                  (.044, .636, s*.365), (.094, .333, s*.365)], .012, m.primary)
        m.box(-.071, .204, s*.351, .162, .038, .11, 'steel', .008)
        m.box(-.071, .31, s*.351, .162, .038, .11, 'steel', .008)
        m.profile([(.167, .173), (.61, .139), (.774, .214), (.774, .294),
                   (.617, .342), (.179, .312)], s*.432, .061, m.primary)
        _hinge(m, .52, .225, s*.448, .079, .088, GRAPHITE)
        # Flange, grease fittings and hydraulic line on the drum carrier.
        m.ring(.52, .225, s*.492, .062, .008, 'steel', n=16, k=5)
        for j in range(8):
            a = j*pi/4
            m.cyl(.52+.064*cos(a), .225+.064*sin(a), s*.5, .009, .015, ZINC, 'z', 6)
        _pipe(m, [(.139, .333, s*.35), (.31, .36, s*.424),
                  (.498, .361, s*.432), (.54, .286, s*.448)], .012)
        _hazard(m, .31, .252, s*.465, .18, .056, 4)
        m.box(.732, .333, s*.418, .074, .076, .088, GRAPHITE, .014)
        m.box(.768, .333, s*.418, .014, .055, .062, 'lamp')
        _hydraulic(m, (.078, .223, s*.213), (.297, .237, s*.416), .029, 'steel')
    m.box(.777, .245, 0, .045, .088, .906, m.primary, .008)
    m.box(.76, .191, 0, .019, .052, .785, SLATE)
    m.rod((.71, .361, -.431), (.71, .361, .431), .014, GRAPHITE)
    for j in range(-3, 4):
        m.cyl(.71, .351, j * .104, .021, .025, 'gold', n=6)
    with m.part('Roller', (.52, .225, 0)):
        m.cyl(.52, .225, 0, .225, .769, 'steel', 'z', 36)
        m.cyl(.52, .225, 0, .22, .799, ZINC, 'z', 36)
        m.cyl(.52, .225, 0, .192, .81, SLATE, 'z', 28)
        m.cyl(.52, .225, 0, .14, .82, m.primary, 'z', 24)
        m.cyl(.52, .225, 0, .09, .849, 'steel', 'z', 16)
        for j in range(10):
            a = j * pi/5
            m.cyl(.52 + .165*cos(a), .225 + .165*sin(a), 0, .014, .821, ZINC, 'z', 6)


def _forklift(m):
    m.box(-.012, .187, 0, .91, .154, .441, GRAPHITE, .032)
    m.box(-.272, .363, 0, .595, .272, .584, m.primary, .071)
    m.box(-.521, .357, 0, .156, .273, .59, GRAPHITE, .055)
    m.box(-.533, .477, 0, .115, .06, .49, m.accent, .019)
    m.box(-.602, .367, 0, .017, .099, .313, 'black', .005)
    for k in range(3):
        m.box(-.615, .334 + .033*k, 0, .014, .011, .293, SLATE)
    m.box(.195, .286, 0, .439, .052, .491, 'steel', .01)
    m.box(-.08, .422, 0, .347, .143, .488, 'black', .022)
    _controls(m, -.095, .462, 0)
    # Transverse gas bottle with valve, neck and retaining bands.
    m.cyl(-.434, .58, 0, .077, .355, ICE, 'z', 16)
    m.cyl(-.434, .58, 0, .048, .406, ZINC, 'z', 12)
    m.cyl(-.434, .58, .212, .027, .033, 'gold', 'z', 8)
    for s in SIDES:
        m.cyl(-.434, .58, s*.103, .082, .025, SLATE, 'z', 16)
        m.box(-.572, .426, s*.21, .061, .042, .087, 'red')
        m.box(-.264, .339, s*.293, .231, .099, .012, GRAPHITE, .006)
        m.text('LIFT', -.264, .339, s*.301, .054, ICE, s)
        m.box(.129, .197, s*.265, .182, .036, .094, 'steel')
        m.box(.339, .306, s*.313, .24, .051, .144, m.primary, .015)
        m.beam((-.294, .461, s*.229), (-.251, 1.005, s*.229), .045, .041, GRAPHITE, .005)
        m.beam((.284, .318, s*.229), (.199, 1.005, s*.229), .039, .041, GRAPHITE, .005)
        m.box(-.041, 1.006, s*.229, .563, .051, .057, GRAPHITE, .008)
        m.box(.22, .955, s*.229, .083, .06, .074, 'black', .011)
        m.box(.262, .955, s*.229, .012, .042, .053, 'lamp')
    for i in range(7):
        m.box(-.296 + i*.085, 1.006, 0, .051, .041, .45, SLATE)
    m.beacon(-.211, 1.031, .177)
    # Two-stage channels, lift chain pulleys and moving fork carriage.
    m.box(.422, .201, 0, .103, .144, .466, SLATE, .011)
    m.box(.438, 1.138, 0, .092, .06, .477, GRAPHITE, .008)
    for s in SIDES:
        z = s * .209
        m.box(.431, .675, z, .075, .986, .065, GRAPHITE, .009)
        m.box(.474, .698, z, .025, .911, .048, 'steel')
        m.box(.505, .636, s*.155, .049, .901, .048, SLATE)
        m.cyl(.409, .638, s*.118, .017, .826, 'chrome', n=10)
        m.cyl(.409, .466, s*.118, .031, .47, m.primary, n=10)
        _hinge(m, .455, 1.041, s*.109, .055, .04, 'black')
        for dx in (-.051, .051):
            m.box(.455 + dx, .756, s*.109, .011, .566, .018, 'steel')
        m.profile([(.53, .18), (1.008, .18), (.961, .215), (.57, .215),
                   (.57, .544), (.53, .544)], s*.158, .071, 'steel')
        # Return rollers and links on the two exposed mast chains.
        for yy in (.4, .797):
            _hinge(m, .448, yy, s*.231, .032, .037, GRAPHITE)
        for j in range(13):
            m.box(.506, .511+j*.04, s*.109, .018, .021, .03, GRAPHITE, .004)
    m.box(.527, .485, 0, .055, .092, .56, GRAPHITE, .011)
    _hazard(m, .532, .481, .284, .048, .072, 2)
    # Fork openings remain visible between individually cut pallet boards.
    for z in (-.244, 0, .244):
        m.box(.788, .231, z, .425, .093, .064, 0xBC8247, .008)
    for i in range(5):
        m.box(.614 + i*.087, .287, 0, .077, .024, .578, 0xE4B575, .003)
    for j in range(2):
        m.box(.774, .391, (j - .5)*.256, .367, .178, .244, 0xBE8D53, .006)
        m.box(.96, .386, (j - .5)*.256, .009, .072, .133, ICE)
        for i in range(5):
            m.box(.966, .386, (j-.5)*.256 + (i-2)*.016, .005, .047, .006 + .004*(i%2), GRAPHITE)
    m.box(.768, .567, 0, .345, .171, .483, 0xEAC58B, .009)
    for j in (-1, 1):
        m.box(.773 + j*.108, .473, 0, .023, .366, .508, 0x17676C)
        m.box(.773, .566, j*.244, .138, .097, .009, ICE)
        m.text('UP', .773, .566, j*.25, .051, GRAPHITE, j)


def _jacks(m, rear, front, half_width, color):
    """Transport position with four circular feet pulled up clear of the ground."""
    for x in (rear, front):
        m.box(x, .29, 0, .135, .086, 2 * half_width, GRAPHITE, .009)
        for s in SIDES:
            z = half_width * s
            m.box(x, .321, z, .138, .173, .09, color, .013)
            m.cyl(x, .316, z, .052, .218, color, n=10)
            m.cyl(x, .208, z, .034, .101, 'chrome', n=10)
            m.cyl(x, .156, z, .079, .031, GRAPHITE, n=12)
            _hazard(m, x, .343, z + s*.056, .124, .049, 3)


def _crane_truck(m):
    m.chassis(-.901, .903, .775, .36, m.primary)
    m.cab(.389, .89, .717, .357, .805, m.primary, m.secondary)
    m.beacon(.559, .808, .199)
    _exhaust(m, .362)
    _jacks(m, -.81, .239, .439, m.primary)
    m.box(-.343, .392, 0, .973, .07, .756, SLATE, .015)
    m.cyl(-.314, .456, 0, .271, .074, GRAPHITE, n=20)
    m.cyl(-.314, .476, 0, .287, .023, 'steel', n=20)
    m.box(-.338, .546, 0, .901, .114, .707, m.primary, .02)
    m.box(-.736, .673, 0, .28, .221, .736, m.secondary, .034)
    m.box(-.712, .771, 0, .265, .047, .74, m.primary, .011)
    for s in SIDES:
        m.box(-.487, .54, .355*s, .241, .071, .007, GRAPHITE)
        m.text('60T', -.487, .54, .36*s, .048, m.primary, s)
    m.box(-.248, .639, -.232, .669, .211, .251, m.primary, .026)
    for i in range(7):
        m.box(-.506 + .061*i, .67, -.359, .033, .098, .013, GRAPHITE, rot=(0, 0, -.16))
    _operator_cab(m, -.355, .082, .58, .976, .247, .258, m.primary)
    for s in SIDES:
        _hazard(m, -.731, .666, s * .37, .234, .085, 5)
        m.profile([(-.631, .597), (-.555, .83), (-.447, .822), (-.269, .591)],
                  .099*s, .041, m.primary)
    _hinge(m, -.5, .757, 0, .072, .254, GRAPHITE)
    with m.part('ArmPivot', (-.5, .757, 0)):
        # The winch moves with the arm so the cable never separates.
        m.cyl(-.726, .911, 0, .068, .314, GRAPHITE, 'z', 16)
        for j in SIDES:
            m.cyl(-.726, .911, .149*j, .088, .022, 'steel', 'z', 16)
            m.beam((-.731, .908, .163*j), (-.5, .757, .114*j),
                   .061, .028, m.primary, .005)
        _hinge(m, -.726, .911, 0, .03, .374, GRAPHITE)
        stations = [(-.531, .742, 0), (.234, 1.123, 0), (.607, 1.309, 0),
                    (1.037, 1.523, 0)]
        for j in range(3):
            width = .171 - j * .033
            m.beam(stations[j], stations[j+1], width, width,
                   (m.primary, SLATE, ZINC)[j], .011)
            x, y, z = stations[j+1]
            m.beam((x-.044, y-.022, 0), (x+.014, y+.007, 0),
                   width + .023, width + .023, (m.secondary, m.primary, m.accent)[j], .007)
        _hydraulic(m, (-.405, .689, 0), (.186, 1.027, 0), .046, 'steel')
        _hinge(m, .147, .997, 0, .044, .199, m.primary)
        m.beam((-.498, .854, 0), (-.563, .918, 0), .051, .064, GRAPHITE)
        _hinge(m, -.559, .922, 0, .045, .164, m.primary)
        for s in SIDES:
            _pipe(m, [(-.735, .974, .056*s), (-.56, .96, .056*s),
                      (1.045, 1.609, .056*s), (1.115, 1.56, .056*s),
                      (1.115, 1.163, .056*s)], .008, GRAPHITE)
            m.box(1.112, 1.139, .06*s, .126, .144, .026, m.accent, .013)
            _hazard(m, 1.112, 1.132, .075*s, .122, .087, 3)
        _hinge(m, 1.04, 1.53, 0, .077, .17, m.primary)
        _hinge(m, 1.112, 1.173, 0, .038, .165, SLATE)
        m.cyl(1.112, 1.055, 0, .039, .086, m.accent, n=10)
        m.profile([(1.089, 1.045), (1.089, 1.006), (1.049, .96), (1.056, .9),
                   (1.121, .873), (1.172, .918), (1.163, .968), (1.13, .921),
                   (1.097, .929), (1.092, .95), (1.133, .999), (1.133, 1.045)], 0, .048, GRAPHITE)


def _bucket_truck(m):
    m.chassis(-.817, .811, .707, .325, m.secondary)
    m.cab(.256, .803, .68, .325, .854, m.primary, m.secondary)
    m.beacon(.427, .857, -.195)
    _jacks(m, -.737, .217, .389, m.secondary)
    m.box(-.298, .46, 0, .999, .275, .741, m.secondary, .02)
    m.box(-.297, .61, 0, 1.027, .046, .758, m.primary, .009)
    for s in SIDES:
        for i in range(3):
            x = -.621 + .325*i
            m.box(x, .46, .371*s, .303, .234, .012, SLATE, .005)
            m.box(x, .46, .378*s, .284, .215, .012, ICE, .005)
            m.box(x, .519, .385*s, .079, .031, .01, 'steel')
            m.box(x, .423, .385*s, .287, .035, .01, m.accent)
            for shift in (-.069, .069):
                m.box(x + .14, .46 + shift, .386*s, .014, .049, .014, GRAPHITE)
    _ladder(m, -.839, .163, .682, -.211, .127, 5, m.primary)
    m.cyl(-.533, .674, 0, .185, .083, SLATE, n=20)
    m.cyl(-.533, .714, 0, .165, .059, m.accent, n=20)
    m.box(-.527, .767, 0, .212, .17, .273, m.primary, .03)
    # Insulated supply spool beside the folded arm.
    m.cyl(-.111, .764, -.221, .119, .164, GRAPHITE, 'z', 16)
    for i in range(5):
        m.cyl(-.111, .764, -.278 + i * .028, .127, .021, m.accent, 'z', 16)
    _hinge(m, -.111, .764, -.221, .046, .189, ZINC)
    for side in SIDES:
        m.beam((-.132, .623, -.221 + .083*side), (-.111, .79, -.221 + .083*side),
               .041, .027, m.primary)
    with m.part('ArmPivot', (-.518, .792, .072)):
        m.beam((-.518, .792, .072), (-.094, 1.36, .072), .119, .136, m.primary, .012)
        m.beam((-.094, 1.36, .072), (.567, 1.369, .072), .099, .11, m.secondary, .011)
        m.beam((.22, 1.365, .072), (.288, 1.366, .072), .116, .133, m.accent, .009)
        _hydraulic(m, (-.426, .799, .144), (-.093, 1.258, .144), .029, m.accent)
        _hydraulic(m, (-.11, 1.286, .072), (.337, 1.304, .072), .022, SLATE)
        _pipe(m, [(-.56, .798, .072), (-.587, .883, .072), (-.192, 1.426, .072),
                  (-.112, 1.456, .072), (.37, 1.455, .072), (.54, 1.404, .072)],
              .014, GRAPHITE)
        for x, y in ((-.518, .792), (-.094, 1.36), (.537, 1.369)):
            _hinge(m, x, y, .072, .066, .178, m.primary)
        # Open personnel basket with insulated floor, controls and tubular upper rail.
        m.box(.711, 1.217, .072, .371, .047, .444, m.accent, .012)
        m.box(.711, 1.246, .072, .338, .022, .397, SLATE)
        for s in SIDES:
            z = .072 + s*.203
            x = .711 + s*.161
            m.box(.711, 1.318, z, .348, .168, .029, m.secondary, .009)
            m.box(x, 1.318, .072, .027, .168, .399, m.secondary, .008)
            _hazard(m, .711, 1.287, z + s*.016, .295, .048, 5, m.accent)
            m.rod((x, 1.535, -.135), (x, 1.535, .279), .013, m.accent)
            m.rod((.545, 1.535, z), (.877, 1.535, z), .013, m.accent)
            for p in SIDES:
                m.rod((x, 1.382, .072 + p*.203), (x, 1.538, .072 + p*.203), .012, 'steel')
        m.box(.606, 1.41, .062, .102, .059, .202, GRAPHITE, .009)
        for j in (-1, 0, 1):
            m.cyl(.615, 1.45, .062 + .046*j, .014, .021,
                  ('red', 'amber', 'steel')[j + 1], n=8)


def _pump_truck(m):
    m.chassis(-.872, .888, .784, .346, m.trim)
    m.cab(.322, .877, .748, .346, .872, m.secondary, m.primary)
    _exhaust(m, .346)
    m.beacon(.5, .878, .206)
    _jacks(m, -.797, .204, .444, m.primary)
    m.box(-.241, .414, 0, .893, .146, .74, m.primary, .016)
    m.box(-.229, .498, 0, .886, .052, .769, m.secondary, .009)
    for s in SIDES:
        m.box(-.25, .422, s*.372, .576, .118, .009, m.trim)
        m.text('PUMP-42', -.25, .423, s*.379, .071, m.secondary, s)
        m.cyl(-.295, .586, .24*s, .082, .568, 'steel', 'x', 12)
        m.cyl(-.295, .586, .24*s, .066, .651, m.primary, 'x', 12)
        for n in (-.495, -.121):
            m.cyl(n, .586, .24*s, .091, .024, m.trim, 'x', 12)
    # Hopper, hinged grate and return manifold at the rear.
    m.loft([(-1.023, .502, .674, .571, .032), (-.937, .354, .674, .622, .032),
            (-.76, .346, .674, .622, .032), (-.679, .454, .674, .619, .032)], m.primary)
    m.box(-.851, .672, 0, .369, .037, .679, 'steel', .011)
    m.box(-.851, .693, 0, .323, .015, .587, GRAPHITE)
    for k in range(-5, 6):
        m.box(-.851, .707, k * .052, .348, .018, .016, ZINC)
    m.rod((-.763, .703, -.311), (-.763, .703, .311), .019, m.accent)
    _pipe(m, [(-.915, .405, 0), (-1.06, .405, 0), (-1.06, .405, -.245),
              (-.992, .492, -.351), (-.75, .492, -.351)], .043, SLATE)
    m.cyl(.094, .552, 0, .187, .07, GRAPHITE, n=20)
    m.cyl(.094, .593, 0, .17, .037, m.accent, n=20)
    m.box(.095, .67, 0, .239, .149, .283, m.primary, .027)
    with m.part('ArmPivot', (.112, .706, 0)):
        # The first fold travels rearward. Each successive fold crosses over its predecessor.
        joints = [(.112, .706), (-.827, 1.036), (-.81, 1.232),
                  (.796, 1.172), (.781, 1.369), (-.761, 1.452)]
        for j in range(5):
            x1, y1 = joints[j]
            x2, y2 = joints[j+1]
            m.beam((x1, y1, 0), (x2, y2, 0), (.122, .115, .106, .098, .09)[j],
                   .173 - j * .015, (m.primary, SLATE, m.secondary, SLATE, m.primary)[j], .01)
            # Independent delivery line down one flank with flanged pipe couplings.
            m.rod((x1, y1, .137), (x2, y2, .137), .033, ICE, 10)
            if j % 2 == 0:
                for t in (.16, .5, .84):
                    x = x1 + (x2-x1)*t
                    y = y1 + (y2-y1)*t
                    m.box(x, y, .103, .036, .092, .15, SLATE, .006)
                    m.cyl(x, y, .137, .043, .047, m.accent, 'x', 10)
        for x, y in joints:
            _hinge(m, x, y, 0, .069, .191, SLATE)
            m.ball(x, y, .137, .048, .048, .048, m.accent, 10, 5)
        _hydraulic(m, (.095, .795, -.112), (-.693, 1.057, -.112), .028, m.accent)
        _hydraulic(m, (-.69, 1.273, -.109), (.083, 1.241, -.109), .026, SLATE)
        _pipe(m, [(-.761, 1.452, .137), (-.914, 1.45, .137), (-1.026, 1.356, .137),
                  (-1.049, 1.196, .137), (-1.013, .994, .137)], .041, 'tire')
        m.cyl(-1.013, .991, .137, .048, .043, 'steel', n=12)
        m.cyl(-1.013, .963, .137, .034, .019, 'black', n=12)


def build(m):
    builders = {
        'excavator': _excavator,
        'mini_excavator': _mini_excavator,
        'bulldozer': _bulldozer,
        'dump_truck': _dump_truck,
        'cement_mixer': _cement_mixer,
        'road_roller': _road_roller,
        'forklift': _forklift,
        'crane_truck': _crane_truck,
        'bucket_truck': _bucket_truck,
        'pump_truck': _pump_truck,
    }
    builders[m.key](m)
