"""Specialized municipal fleet. Dimensions and pivots use the catalog's Y-up frame."""
from math import cos, pi, sin, tau


SIDES = (-1, 1)
ALUMINUM = 0xB9C6D5
GRAPHITE = 0x283341


def _lightbar(m, x, base, width, colors=('red', 'blue')):
    """Split lenses on a fixed bridge with a pivoting center reflector."""
    for s, lens in zip(SIDES, colors):
        m.box(x, base + .013, s * width * .27, .08, .034, .052, 'black', .006)
        for i in range(3):
            segment = (width - .098) / 6
            z = s * (.049 + segment * (i + .5))
            m.box(x, base + .053, z, .098, .051, segment - .003,
                  lens if i != 1 else 'lamp', .01)
    m.box(x, base + .029, 0, .112, .015, width + .012, 'steel', .006)
    m.cyl(x, base + .081, 0, .044, .01, 'steel', n=12)
    with m.part('Beacon', (x, base + .056, 0)):
        m.cyl(x, base + .056, 0, .036, .044, 'chrome', n=12)
        for s, lens in zip(SIDES, colors):
            m.box(x + .035 * s, base + .056, 0, .016, .036, .052, lens, .005)


def _mirror(m, x, y, half, color):
    for s in SIDES:
        m.rod((x, y, s * (half - .018)), (x - .021, y + .024, s * (half + .064)),
              .011, 'black', 8)
        m.box(x - .018, y + .056, s * (half + .067), .042, .104, .063, color, .012)
        m.box(x - .041, y + .056, s * (half + .067), .009, .085, .051, 'chrome', .004)


def _chassis(m, rear, front, deck, color):
    """Narrow center frame and rocker panels leaving the four arch openings."""
    f, r = m.spec['wheels'][::2]
    w = min(abs(a['z']) - a['w'] * .5 for a in (f, r)) - .04
    mid = (front + rear) / 2
    m.box(mid, deck - .067, 0, front - rear, .135, 2 * w, color, .035)
    m.box(mid, deck - .132, 0, front - rear - .056, .035, 2 * w - .055, 'black', .01)
    lo, hi = r['x'] + r['r'] + .045, f['x'] - f['r'] - .045
    for s in SIDES:
        outer = min(abs(a['z']) for a in (f, r))
        m.box((hi + lo) / 2, deck - .07, s * (outer - .077), hi - lo, .146,
              .169, color, .021)
        m.box((hi + lo) / 2, deck - .127, s * outer, hi - lo - .018, .028, .065,
              'black', .008)
        m.box((hi + lo) / 2, deck - .119, s * (outer + .03), hi - lo - .05,
              .012, .009, ALUMINUM)
        m.box(rear + .019, deck - .06, s * .23, .105, .114, .15, color, .015)
    m.box(rear - .014, deck - .092, 0, .062, .056, .666, 'black', .012)
    m.box(rear - .049, deck - .092, 0, .012, .035, .156, 'white', .004)
    if m.key != 'police_cruiser':
        m.cyl(rear - .012, deck - .132, .185, .028, .115, 'chrome', axis='x', n=10)
        m.cyl(rear - .072, deck - .132, .185, .021, .008, 'black', axis='x', n=10)


def _arches(m, half, color, thickness=.026):
    for axle in m.spec['wheels'][::2]:
        x, r = axle['x'], axle['r']
        for s in SIDES:
            z = s * half
            # Lower ends extend past the spring line to form the wheel lip.
            points = [(x + (r + .023) * cos(a), r + (r + .023) * sin(a), z)
                      for a in (-.075, .41, .84, 1.27, pi - 1.27,
                                pi - .84, pi - .41, pi + .075)]
            for p, q in zip(points, points[1:]):
                m.beam(p, q, thickness, .05, color)
            for end in points[::len(points) - 1]:
                m.box(end[0], end[1] + .026, end[2], thickness, .055, .048, color)


def _front(m, x, y, half, color):
    """Compact integrated bumper, air dam, separate lamp reflectors and plate."""
    m.box(x - .036, y - .076, 0, .14, .117, half * 2, color, .03)
    m.box(x - .016, y - .126, 0, .129, .05, half * 2 - .056, 'black', .016)
    m.box(x + .036, y - .071, 0, .032, .07, .38, 'black', .009)
    for i in (0, 1, 2):
        m.box(x + .054, y - .049 - i * .022, 0, .008, .005, .345, 'steel')
    if m.key != 'armored_van':
        m.box(x + .066, y - .092, 0, .022, .052, .153, 'white', .005)
    for s in SIDES:
        z = s * (half - .071)
        m.box(x + .031, y - .064, z, .036, .062, .093, 'black', .012)
        m.box(x + .053, y - .061, z, .018, .025, .061, 'lamp', .006)
        m.box(x + .011, y + .043, s * (half - .094), .049, .083, .158, 'black', .014)
        m.box(x + .037, y + .054, s * (half - .104), .026, .046, .134, 'lamp', .01)
        m.box(x + .035, y + .019, s * (half - .052), .023, .015, .059, 'amber', .005)


def _rollup(m, x, y, half, width, height):
    for s in SIDES:
        m.box(x, y, s * half, width, height, .024, 'black', .008)
        m.box(x, y, s * (half + .013), width - .021, height - .021, .013, ALUMINUM, .004)
        for i in range(1, 7):
            m.box(x, y + (i / 7 - .5) * (height - .026), s * (half + .021),
                  width - .028, .005, .005, 0x687B8B)
        m.box(x, y - height * .29, s * (half + .028), width * .38, .021, .017, 'black', .006)
        m.box(x, y - height * .28, s * (half + .037), width * .28, .007, .006, 'chrome')


def _stack(m):
    x, tip, z = m.spec['dieselStackTip']
    m.cyl(x, (tip + .32) * .5, z, .033, tip - .32, 'steel', n=12)
    m.cyl(x, tip - .25, z, .049, .293, 'chrome', n=12)
    for i in range(8):
        m.cyl(x, tip - .371 + i * .035, z, .051, .008, GRAPHITE, n=10)
    m.cyl(x, tip - .013, z, .037, .026, 'chrome', n=12)
    m.cyl(x, tip + .001, z, .028, .004, 'black', n=12)


def _fire_ladder(m):
    red, white, gold = m.primary, m.secondary, m.accent
    m.chassis(-.884, .872, .766, .339, red)
    m.cab(.264, .873, .736, .337, .928, red, white)
    m.box(-.314, .551, 0, 1.126, .438, .756, red, .032)
    m.box(-.314, .776, 0, 1.122, .031, .759, 'steel', .009)
    for x in (-.702, -.401):
        _rollup(m, x, .55, .379, .281, .29)
    m.box(.899, .328, 0, .152, .044, .799, 'chrome', .01)
    for s in SIDES:
        m.box(.875, .57, .241 * s, .026, .048, .134, 'red', .009)
        m.box(.56, .421, .371 * s, .427, .023, .012, white)
        m.text('FD 12', .56, .492, .377 * s, .072, white, s)
        m.cyl(.511, .96, .285 * s, .014, .238, 'chrome', 'x', 12, .038)
        m.box(.449, .944, .285 * s, .036, .041, .034, 'steel')
        m.cyl(.634, .96, .285 * s, .029, .012, GRAPHITE, 'x', 12)
    # Recessed pump controls, hose couplings, and reflective rub rails.
    for s in SIDES:
        m.box(-.31, .717, s * .38, 1.076, .038, .012, white)
        m.box(-.31, .387, s * .383, 1.072, .019, .012, gold)
        m.box(-.017, .548, s * .379, .434, .282, .029, GRAPHITE, .009)
        for i in range(3):
            x = -.162 + i * .144
            m.cyl(x, .497, s * .404, .056, .041, 'chrome', 'z', 12)
            m.cyl(x, .497, s * .428, .041, .014, 0x71352B, 'z', 10)
            m.cyl(x, .497, s * .439, .026, .013, 'gold', 'z', 8)
            m.cyl(x, .615, s * .398, .037, .018, 'steel', 'z', 12)
            m.cyl(x, .615, s * .412, .029, .012, white, 'z', 12)
            m.box(x, .616, s * .421, .032, .006, .006, 'black', rot=(0, 0, .48 - i))
        m.box(.116, .916, s * .237, .051, .271, .055, 'steel', .01)
        m.beam((.077, .808, s * .298), (.113, .978, s * .237), .033, .036, red, .004)
        m.box(-.608, .813, s * .335, .467, .042, .06, red, .012)
        m.box(-.82, .857, s * .335, .083, .051, .067, 'red', .012)
        m.box(-.888, .526, s * .319, .038, .26, .066, 'black', .008)
        for j, color in enumerate(('amber', 'red', 'lamp')):
            m.box(-.912, .456 + .071 * j, s * .319, .018, .063, .054, color, .006)
        m.rod((-.909, .42, s * .21), (-.909, .78, s * .21), .015, 'chrome')
    for i in range(5):
        m.rod((-.909, .428 + .085 * i, -.21), (-.909, .428 + .085 * i, .21),
              .012, 'steel', 8)
    m.box(.116, 1.042, 0, .064, .028, .526, 'steel', .008)
    _lightbar(m, .716, .927, .605, ('red', 'red'))
    # Anchor at the turntable and support the raised truss with paired jacks.
    for y, radius, h, mat in ((.814, .276, .065, 'black'), (.852, .252, .04, ALUMINUM),
                               (.884, .215, .043, red)):
        m.cyl(-.55, y, 0, radius, h, mat, n=24)
    for s in SIDES:
        m.profile([(-.703, .891), (-.399, .891), (-.481, 1.035),
                   (-.595, 1.058), (-.674, 1.019)], s * .19, .067, red)
        m.cyl(-.552, .986, s * .231, .05, .033, 'chrome', 'z', 12)
        m.cyl(-.552, .986, s * .251, .029, .018, 'black', 'z', 8)
        m.rod((-.396, .885, s * .115), (-.245, .947, s * .115), .031, red)
        m.rod((-.245, .947, s * .115), (-.026, 1.037, s * .115), .018, 'chrome')
        for height in (0, .127):
            m.beam((-.718, .957 + height, s * .143),
                   (.914, 1.22 + height, s * .143), .031, .033, ALUMINUM, .006)
        for i in range(14):
            a, b = -.714 + i * .116, -.714 + (i + 1) * .116
            m.rod((a, .96 + .161 * (a + .714) + .123 * (i % 2), s * .143),
                  (b, .96 + .161 * (b + .714) + .123 * (1 - i % 2), s * .143),
                  .009, 'white', 6)
        m.beam((-.586, 1.017, s * .105), (.963, 1.266, s * .105), .027, .025, 'steel')
        m.box(.928, 1.292, s * .144, .064, .15, .04, red, .012)
        m.box(.949, 1.305, s * .144, .04, .059, .049, gold, .007)
    for i in range(17):
        m.box(-.625 + i * .094, .979 + i * .01515, 0, .025, .017, .289, 'chrome',
              rot=(0, 0, .161))


def _ambulance(m):
    white, red, blue = m.primary, m.secondary, m.accent
    _chassis(m, -.769, .717, .286, white)
    _arches(m, .349, white)
    m.box(-.273, .619, 0, 1.005, .683, .746, white, .05)
    m.box(-.269, .94, 0, .986, .054, .725, white, .025)
    # Low cab with a short bonnet and raked windshield ahead of the box.
    m.loft([(.132, .277, .548, .686, .028), (.481, .277, .554, .701, .034),
            (.721, .271, .483, .694, .031), (.762, .273, .461, .622, .02)], white)
    m.profile([(.176, .532), (.622, .525), (.449, .826), (.176, .832)], 0, .662, 'glass')
    m.box(.306, .837, 0, .331, .046, .691, white, .018)
    m.beam((.626, .527, 0), (.458, .831, 0), .024, .017, 'black')
    _front(m, .757, .293, .344, white)
    m.box(.771, .408, 0, .042, .111, .335, m.trim, .014)
    for i in range(4):
        m.box(.793, .372 + i * .023, 0, .009, .007, .308, 'chrome')
    for s in SIDES:
        m.rod((.61, .558, .027 * s), (.588, .596, .29 * s), .008, 'black', 6)
        m.rod((.62, .536, .104 * s), (.598, .577, .19 * s), .006, 'black', 6)
        m.beam((.617, .521, .328 * s), (.451, .829, .328 * s), .039, .036, white, .005)
        m.box(.246, .676, s * .329, .047, .295, .028, white, .006)
        m.box(.345, .494, s * .352, .076, .024, .018, m.trim, .008)
        m.box(.399, .375, s * .351, .33, .072, .015, red)
        m.box(-.271, .385, s * .373, .976, .102, .015, red)
        m.box(-.271, .461, s * .374, .977, .016, .013, blue)
        # Inlaid medical star and pulse line.
        for angle in (0, pi / 3, -pi / 3):
            m.box(-.485, .671, s * .375, .067, .275, .008 + .002 * angle, blue,
                  rot=(0, 0, angle))
        m.box(-.485, .671, s * .383, .016, .139, .007, white)
        for z, h, col in ((.377, .27, m.trim), (.382, .245, 'glass')):
            m.box(-.026, .646, s * z, .387 - (z - .377) * 5, h, .008, col, .003)
        m.text('EMS', -.028, .647, s * .389, .097, white, s)
        for i in range(6):
            m.box(-.688 + i * .156, .386, s * .383, .067, .047, .007, white)
        for x, col in ((-.673, 'red'), (-.268, 'lamp'), (.124, 'blue')):
            m.box(x, .864, s * .374, .147, .078, .022, m.trim, .008)
            m.box(x, .864, s * .388, .127, .054, .016, col, .006)
        # Integrated side access lockers, pull-down steps and rear handrails.
        m.box(-.006, .309, s * .378, .427, .047, .022, ALUMINUM, .007)
        m.box(-.006, .272, s * .395, .389, .038, .063, 'steel', .008)
        m.box(-.006, .272, s * .429, .341, .028, .006, m.trim)
        m.rod((-.823, .367, s * .282), (-.823, .745, s * .282), .011, 'steel', 8)
        for y in (.375, .741):
            m.rod((-.771, y, s * .282), (-.824, y, s * .282), .014, 'chrome', 8)
        # Rear double doors, tinted windows and striped lower chevrons.
        m.box(-.78, .592, s * .145, .018, .579, .284, m.trim, .007)
        m.box(-.791, .59, s * .145, .013, .553, .269, white, .006)
        m.box(-.803, .717, s * .146, .02, .213, .212, 'glass', .009)
        m.box(-.811, .566, s * .063, .018, .023, .068, m.trim, .006)
        for j in range(3):
            m.box(-.801, .366 + j * .061, s * .146, .008, .042, .269, red,
                  rot=(s * .27, 0, 0))
        for j, lens in enumerate(('red', 'lamp', 'amber', 'red')):
            m.box(-.778, .354 + j * .071, s * .321, .039, .061, .049, lens, .009)
        m.box(-.777, .9, s * .176, .044, .055, .215, 'red', .009)
        m.box(-.19, .98, s * .272, .789, .032, .028, ALUMINUM, .009)
    m.box(-.835, .162, 0, .175, .049, .525, ALUMINUM, .013)
    for j in range(-5, 6):
        m.box(-.86, .189, j * .042, .094, .008, .016, m.trim)
    _mirror(m, .557, .528, .35, m.trim)
    _lightbar(m, .374, .859, .532)
    m.box(-.327, .985, 0, .428, .061, .413, ALUMINUM, .022)
    m.box(-.327, 1.013, 0, .399, .038, .39, white, .016)
    for j in range(8):
        m.box(-.47 + j * .041, 1.033, 0, .014, .006, .252, 'steel')


def _police(m):
    white, blue, yellow = m.primary, m.secondary, m.accent
    _chassis(m, -.733, .705, .263, blue)
    _arches(m, .342, blue, .024)
    # Separate rocker, shoulder and glasshouse sections shape the sedan's beltline.
    m.loft([(-.752, .231, .381, .625, .023), (-.68, .255, .412, .692, .036),
            (-.489, .257, .42, .711, .041), (.302, .256, .409, .711, .041),
            (.642, .246, .371, .703, .034), (.754, .221, .341, .621, .025)], white)
    m.loft([(-.542, .397, .425, .612, .011), (-.286, .395, .586, .603, .045),
            (-.195, .397, .61, .588, .055), (.111, .393, .609, .576, .048),
            (.385, .392, .416, .603, .01)], 'glass')
    m.loft([(-.309, .574, .591, .512, .007), (-.221, .597, .625, .529, .012),
            (.108, .592, .622, .525, .012), (.144, .579, .603, .515, .01)], white)
    # Fat, flared shoulders enclose the tires without covering their sidewalls.
    for s in SIDES:
        for x in (-.45, .45):
            m.profile([(x - .179, .265), (x - .129, .31), (x + .118, .31),
                       (x + .18, .265), (x + .136, .215), (x + .1, .249),
                       (x, .268), (x - .1, .249), (x - .136, .215)],
                      .319 * s, .056, blue)
        m.box(.635, .188, s * .271, .084, .086, .137, blue, .024)
        m.box(-.648, .204, s * .291, .117, .131, .109, blue, .029)
        m.beam((.343, .41, .206 * s), (.666, .372, .228 * s), .013, .018, ALUMINUM, .005)
        m.box(-.489, .393, s * .345, .121, .035, .016, white, .007)
        m.box(-.427, .365, s * .357, .008, .039, .007, blue)
        m.box(-.005, .186, s * .366, .402, .012, .009, blue)
        m.box(.004, .327, s * .358, .003, .108, .012, GRAPHITE)
        m.box(.004, .172, s * .363, .005, .08, .008, ALUMINUM)
    _front(m, .744, .236, .331, blue)
    m.box(.761, .302, 0, .046, .077, .323, 'black', .012)
    for j in range(3):
        m.box(.787, .279 + j * .022, 0, .011, .006, .294, 'steel')
    m.box(.772, .338, 0, .02, .022, .065, yellow, .006)
    # Twin front strobes, sculpted hood insignia and round running lamps.
    for s, lens in zip(SIDES, ('blue', 'red')):
        m.box(.793, .299, .101 * s, .019, .037, .084, 'black', .006)
        m.box(.806, .299, .101 * s, .016, .023, .065, lens, .005)
        m.cyl(.808, .173, .26 * s, .036, .029, GRAPHITE, 'x', 12)
        m.cyl(.825, .173, .26 * s, .029, .012, 'chrome', 'x', 12)
        m.cyl(.834, .173, .26 * s, .021, .008, 'lamp', 'x', 12)
        m.beam((.529, .391, .055 * s), (.481, .397, .167 * s), .012, .03, blue)
        m.beam((.566, .387, .044 * s), (.523, .391, .127 * s), .012, .022, yellow)
        m.box(-.777, .272, s * .207, .052, .016, .128, 'red', .006)
        m.box(-.625, .412, s * .215, .141, .016, .026, blue, .005)
        m.cyl(-.758, .343, s * .271, .033, .047, 'red', 'x', 14)
        m.cyl(-.785, .343, s * .271, .022, .015, 'lamp', 'x', 12)
        m.box(-.69, .292, s * .338, .093, .022, .016, 'amber', .006)
        m.box(-.721, .155, s * .209, .164, .05, .126, 'black', .012)
    m.cyl(.537, .393, 0, .065, .01, blue, n=8, rot=(0, 0, -.109))
    m.cyl(.537, .4, 0, .042, .009, yellow, n=6, rot=(0, 0, -.109))
    m.box(-.76, .308, 0, .025, .121, .568, white, .009)
    m.box(-.777, .322, 0, .012, .062, .19, m.trim, .004)
    m.box(-.785, .322, 0, .013, .045, .151, white)
    m.box(-.704, .418, 0, .065, .027, .574, white, .011)
    m.box(-.717, .433, 0, .025, .011, .555, blue)
    for s in SIDES:
        # Window surround with raked A/C pillars and rear quarter light.
        m.beam((.388, .406, s * .297), (.106, .607, s * .254), .034, .029, white, .005)
        m.beam((-.506, .418, s * .289), (-.269, .59, s * .264), .046, .05, white, .006)
        m.profile([(-.496, .414), (-.42, .413), (-.255, .582), (-.284, .586)],
                  s * .294, .031, white)
        m.beam((-.031, .401, s * .302), (-.065, .598, s * .274), .025, .025, m.trim)
        m.beam((-.29, .413, s * .304), (-.24, .574, s * .281), .014, .018, m.trim)
        m.box(-.061, .411, s * .309, .695, .013, .016, 'chrome')
        m.box(-.018, .218, s * .35, .487, .168, .026, white, .011)
        m.profile([(-.572, .295), (-.225, .268), (-.178, .215), (.209, .215),
                   (.265, .265), (.301, .309), (-.555, .369)], .364 * s, .013, blue)
        m.profile([(-.511, .358), (.31, .299), (.325, .322), (-.49, .373)],
                  s * .372, .008, yellow)
        m.text('POLICE', -.02, .27, s * .375, .065, white, s)
        for x in (-.247, .013):
            m.box(x, .378, s * .348, .063, .015, .018, m.trim, .005)
        m.box(.239, .434, s * .342, .082, .044, .085, white, .018)
        m.box(.202, .434, s * .352, .019, .03, .053, 'glass', .004)
        m.box(-.754, .338, s * .221, .058, .058, .182, 'red', .018)
        m.box(-.785, .339, s * .187, .009, .013, .102, 'lamp')
        m.cyl(-.757, .132, s * .211, .024, .123, 'chrome', 'x', 14)
        m.cyl(-.822, .132, s * .211, .016, .008, 'black', 'x', 12)
        # V-shaped beacon follows the camber of the roof.
        m.box(-.062, .634, s * .156, .079, .032, .074, 'black', .006)
        m.box(-.057, .653, s * .124, .095, .021, .238, 'steel', .007,
              rot=(-.016 * s, -.426 * s, 0))
        for i in range(3):
            m.box(-.025 - .031 * i, .678, s * (.059 + .069 * i),
                  .088, .041, .07, ('red' if s > 0 else 'blue') if i != 1 else 'lamp',
                  .01, rot=(0, -.426 * s, 0))
        m.rod((.343, .451, .035 * s), (.3, .481, .244 * s), .007, 'black', 6)
        m.rod((.362, .434, .136 * s), (.316, .471, .18 * s), .006, 'black', 6)
    with m.part('Beacon', (.001, .671, 0)):
        m.cyl(.001, .667, 0, .046, .052, 'steel', n=12)
        for s in SIDES:
            m.box(.001, .674, s * .037, .04, .033, .016, 'red' if s > 0 else 'blue', .006)
    # A compact inspection lamp located at the driver-side A-pillar.
    m.rod((.195, .457, -.336), (.204, .514, -.356), .011, 'black', 8)
    m.ball(.211, .531, -.356, .032, .041, .04, GRAPHITE, 12, 6)
    m.cyl(.236, .531, -.356, .038, .026, 'chrome', 'x', 12)
    m.cyl(.251, .531, -.356, .031, .01, 'lamp', 'x', 12)
    m.cyl(-.224, .623, .106, .024, .021, m.trim, n=12)
    m.rod((-.226, .62, .106), (-.298, .773, .106), .008, 'black', 7, .003)


def _water_truck(m):
    blue, white, cyan = m.primary, m.secondary, m.accent
    m.chassis(-.854, .814, .737, .331, blue)
    m.cab(.253, .817, .726, .331, .903, blue, white)
    _lightbar(m, .584, .902, .529, ('amber', 'amber'))
    for s in SIDES:
        m.profile([(.423, .392), (.532, .498), (.723, .498), (.723, .392)],
                  .365 * s, .011, white)
        m.profile([(.475, .392), (.55, .468), (.723, .468), (.723, .392)],
                  .371 * s, .008, cyan)
        m.box(.687, .923, s * .264, .068, .041, .066, white, .01)
    # Stainless water tank on twin saddles. Separate end caps and retaining bands.
    m.cyl(-.301, .667, 0, .324, .88, white, 'x', 32)
    for x in (-.741, .139):
        m.ball(x, .667, 0, .092, .323, .323, white, n=20, rings=12)
        m.cyl(x, .667, 0, .328, .021, blue, 'x', 32)
    for x in (-.638, .033):
        m.box(x, .392, 0, .088, .129, .643, GRAPHITE, .017)
        m.cyl(x, .667, 0, .335, .057, 'steel', 'x', 32)
        m.cyl(x, .667, 0, .337, .025, 'chrome', 'x', 32)
    m.box(-.304, .988, 0, .904, .026, .271, ALUMINUM, .009)
    for x in (-.514, -.114):
        m.cyl(x, 1.01, 0, .114, .032, GRAPHITE)
        m.cyl(x, 1.039, 0, .127, .03, blue)
        m.box(x, 1.063, 0, .1, .024, .029, 'steel', .006)
    for s in SIDES:
        z = .324 * s
        m.box(-.298, .661, z, .594, .145, .027, blue, .011)
        m.text('WATER', -.292, .662, .341 * s, .098, 'white', s)
        m.rod((-.743, .436, z), (.118, .436, z), .034, cyan, 12)
        for x in (-.638, -.351, .033):
            m.cyl(x, .436, z, .043, .028, 'chrome', 'x', 12)
            m.rod((x, .963, .125 * s), (x, 1.12, .125 * s), .009, 'steel', 8)
        m.rod((-.65, 1.119, s * .125), (.044, 1.119, s * .125), .011, 'steel', 8)
        # Rear hose reel and access ladder, plus low street-washing spray bar.
        m.rod((-.862, .353, .233 * s), (-.838, .871, .233 * s), .013, 'chrome')
        for h in (.391, .751):
            m.rod((-.704, h, .233 * s), (-.857, h, .233 * s), .012, 'steel')
        m.rod((-.717, .282, .268 * s), (-.905, .203, .268 * s), .021, 'steel')
        m.rod((.781, .293, .211 * s), (.927, .131, .237 * s), .02, GRAPHITE)
    m.cyl(-.853, .649, 0, .181, .074, blue, 'x', 24)
    for i in range(4):
        m.ring(-.897, .649, 0, .057 + i * .031, .015, 0xF2B542, 'x', 22, 6)
    m.cyl(-.908, .649, 0, .046, .057, 'chrome', 'x', 12)
    m.rod((-.86, .408, -.231), (-.86, .408, .231), .015, 'chrome')
    for x, y, span in ((.929, .131, .742), (-.907, .203, .787)):
        m.cyl(x, y, 0, .025, span, blue, 'z', 12)
        for i in range(-3, 4):
            m.cyl(x, y - .029, i * span / 7, .027, .042, 'gold', n=8, r2=.012)
        for s in SIDES:
            m.cyl(x, y, s * .5 * span, .037, .034, 'steel', 'z', 10)


def _sweeper(m):
    green, white, orange = m.primary, m.secondary, m.accent
    m.chassis(-.749, .655, .664, .301, green)
    # Deep glazed operator cab. The windshield flares out toward the curb.
    m.box(.396, .365, 0, .539, .131, .657, green, .026)
    m.loft([(.148, .427, .856, .564, .041), (.248, .412, .881, .638, .045),
            (.59, .41, .879, .653, .037), (.674, .415, .823, .627, .032),
            (.723, .438, .551, .592, .023)], 'glass')
    m.box(.399, .882, 0, .551, .075, .695, white, .031)
    m.box(.398, .915, 0, .473, .037, .63, green, .014)
    m.beacon(.331, .933, 0)
    _mirror(m, .595, .574, .322, green)
    m.box(.672, .368, 0, .085, .127, .642, m.trim, .021)
    m.box(.721, .379, 0, .016, .043, .16, 'white', .008)
    for s in SIDES:
        m.box(.195, .638, .304 * s, .052, .446, .047, green, .008)
        m.beam((.646, .866, s * .298), (.715, .422, s * .298), .036, .04, white, .006)
        m.beam((.648, .515, s * .326), (.388, .508, s * .323), .028, .017, green)
        m.box(.299, .607, s * .32, .025, .088, .023, 'steel', .006)
        m.box(.702, .381, s * .229, .051, .062, .132, 'lamp', .01)
        m.box(.694, .321, s * .269, .057, .03, .055, 'amber', .008)
        m.rod((.729, .479, .225 * s), (.7, .731, .093 * s), .007, 'black', 6)
        m.rod((.725, .57, .079 * s), (.697, .762, .104 * s), .009, 'black', 6)
    # Hopper with a faceted lid, filter slats and a ribbed suction hose.
    m.loft([(-.757, .387, .705, .575, .056), (-.643, .322, .818, .702, .059),
            (-.102, .321, .833, .702, .064), (.077, .324, .675, .574, .035)], white)
    m.box(-.361, .83, 0, .579, .046, .596, green, .02)
    for i in range(7):
        m.box(-.589 + i * .074, .857, 0, .035, .012, .473, ALUMINUM, .004)
    m.box(.484, .099, 0, .13, .063, .467, GRAPHITE, .017)
    m.box(.537, .07, 0, .041, .032, .426, 'tire', .007)
    m.beam((.153, .266, 0), (.458, .112, 0), .073, .25, 'steel', .012)
    m.box(-.733, .702, 0, .081, .049, .203, GRAPHITE, .009)
    m.box(-.778, .7, 0, .025, .026, .182, 'amber', .005)
    m.box(-.753, .522, 0, .037, .259, .444, m.trim, .012)
    for i in range(6):
        m.box(-.778, .417 + i * .041, 0, .021, .018, .4, 'steel')
    for s in SIDES:
        m.box(-.369, .56, s * .351, .54, .156, .022, green, .01)
        m.text('CLEAN', -.372, .558, s * .364, .081, white, s)
        for j in range(4):
            m.box(-.498 + j * .081, .701, s * .352, .043, .093, .01, 'steel',
                  rot=(0, 0, -.42))
        m.rod((-.091, .411, s * .299), (.091, .411, s * .298), .038, GRAPHITE)
        m.rod((.091, .409, s * .298), (.17, .236, s * .222), .036, 'black')
        for i in range(5):
            m.cyl(-.049 + i * .029, .411, s * .299, .041, .01, 'steel', 'x', 10)
        m.rod((.09, .202, .219 * s), (.803, .114, .232 * s), .032, green)
        m.rod((.555, .272, .214 * s), (.8, .118, .231 * s), .014, 'chrome')
        m.cyl(.805, .14, .239 * s, .038, .062, 'steel', n=10)
        # Each broom rotates independently around its own bearing.
        with m.part('BrushLeft' if s < 0 else 'BrushRight', (.805, .078, .239 * s)):
            m.cyl(.805, .093, .239 * s, .151, .046, orange, n=24, r2=.116)
            m.cyl(.805, .049, .239 * s, .169, .064, m.trim, n=18, r2=.135)
            for j in range(24):
                c, d = cos(j * tau / 24), sin(j * tau / 24)
                m.rod((.805 + .167 * c, .013, .239 * s + .167 * d),
                      (.805 + .129 * c, .084, .239 * s + .129 * d), .022,
                      0x404D56 if j % 4 else orange, 5, .014)
            for j in range(3):
                a = tau * j / 3
                m.box(.805 + .086 * cos(a), .117, .239 * s + .086 * sin(a),
                      .061, .012, .027, white, rot=(0, -a, 0))


def _refuse(m):
    green, white, yellow = m.primary, m.secondary, m.accent
    m.chassis(-.865, .829, .748, .339, green)
    m.cab(.286, .832, .723, .339, .936, white, green)
    m.beacon(.417, .936, 0)
    _stack(m)
    for s in SIDES:
        m.box(.561, .455, .363 * s, .373, .06, .011, green)
        m.box(.644, .51, .362 * s, .2, .044, .009, green, rot=(0, 0, .26))
        m.box(.624, .98, s * .249, .092, .08, .138, GRAPHITE, .014)
        m.box(.669, .98, s * .249, .023, .054, .116, 'lamp', .008)
    m.loft([(-.668, .35, .923, .736, .048), (-.505, .339, .987, .765, .063),
            (.113, .339, .987, .765, .063), (.168, .361, .894, .72, .045)], green)
    for x in (-.544, -.323, -.107, .111):
        m.box(x, .978, 0, .039, .045, .662, 0x36A05F, .009)
    for s in SIDES:
        m.box(-.23, .417, s * .383, .756, .042, .014, yellow)
        m.box(-.23, .892, s * .383, .756, .032, .012, white)
        m.box(-.23, .528, s * .383, .631, .109, .017, 0x145C32, .006)
        m.text('RECYCLE', -.229, .527, s * .396, .074, white, s)
        for x in (-.584, .111):
            m.box(x, .665, s * .382, .045, .44, .039, 0x2C9E56, .008)
        # Three bent arrows around a triangular recycling loop.
        for i in range(3):
            angle = tau * i / 3
            xy = [(-.079, -.086), (.019, -.086), (.019, -.108), (.086, -.066),
                  (.019, -.022), (.019, -.046), (-.066, -.046)]
            pts = [(-.234 + x * cos(angle) - y * sin(angle),
                    .737 + x * sin(angle) + y * cos(angle)) for x, y in xy]
            m.profile(pts, s * .388, .009, white)
        # Hollow loading mouth with hinged side panels and hydraulic lift.
        m.profile([(-.634, .946), (-.824, .896), (-.967, .513), (-1.008, .326),
                   (-.845, .29), (-.649, .403)], s * .351, .072, white)
        m.beam((-.851, .831, s * .391), (-.944, .513, s * .391), .038, .016, yellow)
        m.rod((-.588, .892, s * .406), (-.796, .663, s * .406), .034, green)
        m.rod((-.796, .663, s * .406), (-.935, .512, s * .406), .018, 'chrome')
        for x, y in ((-.588, .892), (-.932, .514)):
            m.cyl(x, y, s * .41, .048, .054, GRAPHITE, 'z', 12)
            m.cyl(x, y, s * .443, .021, .019, ALUMINUM, 'z', 8)
        m.rod((-.843, .789, s * .351), (-1.012, .388, s * .351), .016, 'chrome')
        m.box(-.953, .253, s * .358, .193, .051, .143, 'steel', .012)
        m.box(-.882, .804, s * .266, .078, .078, .115, 'amber', .017)
    m.profile([(-.632, .42), (-.68, .86), (-.821, .854), (-.743, .474)],
              0, .646, GRAPHITE)
    m.profile([(-.603, .93), (-.81, .903), (-.878, .746), (-.662, .713)],
              0, .67, white)
    m.profile([(-.642, .353), (-.983, .302), (-1, .387), (-.667, .47)],
              0, .659, 'steel')
    m.box(-1.002, .365, 0, .042, .081, .683, yellow, .011)
    for i in range(-3, 4):
        m.box(-1.024, .365, i * .084, .009, .065, .042, GRAPHITE, rot=(.48, 0, 0))
    m.box(-.828, .849, 0, .063, .076, .395, green, .014)


def _plow(m):
    orange, yellow, charcoal = m.primary, m.secondary, m.accent
    m.chassis(-.818, .752, .747, .351, orange)
    m.cab(.266, .76, .739, .349, .926, orange, charcoal)
    _stack(m)
    _lightbar(m, .53, .926, .553, ('amber', 'amber'))
    # Tapered salt bin with flared walls, spill guard, ribs and spreader disc.
    m.box(-.301, .429, 0, .932, .166, .393, 'steel', .024)
    m.box(-.302, .688, 0, .924, .27, .483, charcoal, .034)
    for x in (-.793, .132):
        m.box(x, .694, 0, .037, .314, .728, orange, .018)
    for s in SIDES:
        m.box(-.329, .661, s * .299, .958, .426, .041, yellow, .012,
              rot=(s * .439, 0, 0))
        m.box(-.33, .858, s * .397, 1.001, .048, .055, orange, .009)
        for x in (-.752, -.464, -.15, .104):
            m.box(x, .662, s * .328, .036, .396, .022, 'steel', .006,
                  rot=(s * .439, 0, 0))
        m.box(-.317, .407, s * .362, .843, .072, .051, charcoal, .011)
        for i in range(6):
            m.box(-.674 + .141 * i, .405, .391 * s, .066, .048, .009, yellow,
                  rot=(0, 0, -.33))
        m.rod((-.674, .382, s * .354), (-.704, .662, s * .326), .021, 'steel')
    m.box(-.334, .829, 0, .868, .043, .67, 0xD3DCE5, .017)
    for i in range(6):
        x = -.697 + i * .143
        m.ball(x, .843, .045 * sin(i * 5), .136, .05 + .017 * cos(4 * i), .269,
               (0xEFF5F9, 0xE4EAEF)[i % 2], 10, 6)
    m.box(-.855, .463, 0, .124, .354, .189, 'steel', .015)
    m.cyl(-.915, .313, 0, .055, .135, 'black', n=10)
    m.cyl(-.915, .238, 0, .157, .036, orange, n=20)
    for i in range(5):
        a = tau * i / 5
        m.box(-.915 + .09 * cos(a), .268, .09 * sin(a), .118, .022, .014, charcoal,
              rot=(0, -a, 0))
    for i in range(-3, 4):
        m.box(-.815, .736, .092 * i, .012, .122, .048, yellow, rot=(.4, 0, 0))
    # Both wings sweep back from the center. A curved moldboard, bolt-on
    # cutting edge, snow guards, guide poles, stays and pivot each use the same sweep.
    for s in SIDES:
        def wing(x, y):
            return [(x + .02, y, 0), (x - .02, y, 0),
                    (x - .214, y, s * .525), (x - .174, y, s * .525)]

        for i in range(8):
            a0, a1 = -.84 + .21 * i, -.84 + .21 * (i + 1)
            x0, y0 = 1.351 - .302 * cos(a0), .282 + .302 * sin(a0)
            x1, y1 = 1.351 - .302 * cos(a1), .282 + .302 * sin(a1)
            mat = 'steel' if i == 0 else yellow if i != 7 else orange
            # Bridge each cross-section in one sweep to keep a continuous metal lip.
            a, b = wing(x0, y0), wing(x1, y1)
            for u, v in ((0, 3), (3, 2), (2, 1)):
                m.face([a[u], b[u], b[v], a[v]][::s], mat)
            if i == 0:
                m.face(a[::-s], 'steel')
                for j in range(5):
                    z = .053 + j * .105
                    m.cyl(.5 * (x0 + x1) - z * .369 + .021, .5 * (y0 + y1), s * z,
                          .012, .016, 'black', 'x', 8)
            elif i == 7:
                m.face(b[::s], orange)
        m.rod((.731, .221, s * .134), (.96, .249, s * .177), .037, charcoal)
        m.rod((.761, .312, s * .079), (.879, .324, s * .366), .027, 'chrome')
        m.rod((.697, .332, s * .305), (.768, .621, s * .429), .018, charcoal)
        m.box(.773, .64, s * .429, .083, .104, .138, 'black', .018)
        m.box(.819, .644, s * .429, .016, .072, .108, 'lamp', .007)
        m.rod((.945, .426, s * .494), (.955, .75, s * .497), .011, orange, 8)
        m.ball(.955, .754, s * .497, .021, .026, .021, 'amber', 8, 5)
    m.cyl(1.047, .273, 0, .036, .433, charcoal, n=12)


def _tow(m):
    yellow, black, red = m.primary, m.secondary, m.accent
    m.chassis(-.815, .761, .728, .313, black)
    m.cab(.21, .753, .697, .313, .796, yellow, black)
    _lightbar(m, .452, .795, .493, ('amber', 'amber'))
    m.box(-.307, .359, 0, 1.004, .096, .725, yellow, .015)
    m.box(-.307, .414, 0, .966, .036, .675, 'steel', .014)
    for s in SIDES:
        m.box(-.309, .456, s * .303, .974, .177, .154, yellow, .02)
        m.box(-.525, .454, s * .382, .45, .132, .016, black, .006)
        m.text('TOW', -.528, .453, s * .395, .096, 'white', s)
        for i in range(5):
            m.box(-.221 + .081 * i, .457, s * .383, .048, .122, .013, black,
                  rot=(0, 0, -.39))
        m.box(-.305, .332, s * .361, .972, .033, .021, red)
        m.box(-.672, .558, s * .302, .214, .032, .141, 'steel', .007)
        m.box(-.675, .59, s * .302, .166, .04, .106, 'amber', .008)
        # Paired telescoping boom, lift cylinders and high visibility snatch block.
        m.beam((.054, .477, .205 * s), (-.617, .789, .087 * s), .127, .096, black, .011)
        m.beam((.025, .517, .222 * s), (-.592, .806, .109 * s), .081, .082, yellow, .012)
        m.beam((-.569, .774, s * .087), (-.872, .908, s * .054), .077, .065, ALUMINUM, .009)
        m.rod((-.474, .456, .204 * s), (-.395, .597, .182 * s), .038, red)
        m.rod((-.395, .597, .182 * s), (-.349, .676, .161 * s), .021, 'chrome')
        m.cyl(.051, .474, s * .244, .067, .082, 'steel', 'z', 12)
        m.rod((.104, .481, s * .28), (.079, .739, s * .28), .018, black)
        m.rod((-.834, .163, s * .208), (-1.018, .163, s * .208), .024, 'steel')
        m.box(-1.016, .175, s * .242, .079, .056, .195, yellow, .012)
        m.box(-1.023, .229, s * .321, .048, .107, .04, yellow, .008)
        m.box(.484, .412, .352 * s, .294, .033, .013, black)
        m.rod((.795, .294, s * .253), (.819, .415, s * .18), .017, 'steel', 8)
        m.cyl(.82, .423, s * .181, .05, .04, GRAPHITE, 'x', 12)
        m.cyl(.842, .423, s * .181, .037, .018, 'lamp', 'x', 12)
    m.box(.079, .739, 0, .045, .038, .599, black, .008)
    for i in range(-3, 4):
        m.rod((.077, .536, i * .068), (.077, .728, i * .068), .007, 'steel', 6)
    m.cyl(-.152, .512, 0, .086, .264, 'steel', 'z', 16)
    for i in range(-4, 5):
        m.cyl(-.152, .512, .025 * i, .092, .018, GRAPHITE, 'z', 12)
    m.rod((-.167, .603, 0), (-.867, .974, 0), .01, 'black')
    m.cyl(-.867, .915, 0, .067, .16, yellow, 'z', 16)
    m.cyl(-.867, .915, 0, .038, .179, 'steel', 'z', 12)
    m.rod((-.932, .917, 0), (-.932, .671, 0), .012, 'black')
    m.box(-.932, .656, 0, .083, .104, .055, red, .015)
    pts = [(-.882 + .052 * cos(a), .564 + .056 * sin(a), 0)
           for a in (2.65, 3.18, 3.75, 4.44, 5.06, 5.72, 6.31)]
    for a, b in zip(pts, pts[1:]):
        m.rod(a, b, .016, 'chrome', 8)
    m.rod((-.925, .59, 0), (-.932, .627, 0), .016, 'chrome')
    m.box(-.831, .165, 0, .106, .077, .474, black, .017)


def _armored_van(m):
    slate, gray, orange = m.primary, m.secondary, m.accent
    _chassis(m, -.798, .771, .321, slate)
    _arches(m, .371, m.trim, .043)
    m.loft([(-.819, .295, .872, .718, .031), (-.751, .298, .925, .771, .056),
            (.168, .305, .925, .771, .056), (.412, .302, .887, .743, .045),
            (.549, .302, .64, .735, .033), (.799, .303, .524, .724, .038)], slate)
    m.box(-.294, .927, 0, .945, .051, .669, m.trim, .024)
    m.box(-.282, .954, 0, .322, .034, .321, gray, .014)
    m.box(-.282, .967, 0, .28, .022, .279, GRAPHITE, .01)
    m.rod((-.448, .941, -.159), (-.525, 1.083, -.159), .012, m.trim, 7, .005)
    m.beacon(.01, .952, 0)
    _front(m, .802, .344, .368, m.trim)
    m.box(.814, .445, 0, .054, .161, .36, 'black', .014)
    for i in range(9):
        m.box(.843, .431, i * .036 - .144, .018, .117, .016, 'steel', .005)
    m.box(.826, .276, 0, .124, .089, .759, GRAPHITE, .019)
    m.box(.89, .277, 0, .017, .049, .165, 'white', .006)
    _mirror(m, .438, .574, .373, m.trim)
    for s in SIDES:
        # Two inset panes and a projecting sun visor.
        m.beam((.548, .656, s * .15), (.433, .864, s * .15), .054, .285, m.trim, .009)
        m.beam((.559, .674, s * .15), (.462, .851, s * .15), .045, .244, 'glass', .008)
        m.box(.449, .882, .146 * s, .101, .033, .297, GRAPHITE, .012)
        m.box(.82, .261, .278 * s, .092, .039, .115, 'amber', .006)
        m.box(-.327, .637, s * .384, .839, .45, .043, m.trim, .011)
        m.box(-.327, .641, s * .406, .797, .405, .012, slate, .005)
        m.box(-.327, .547, s * .416, .788, .047, .011, orange)
        m.text('TRANSIT', -.325, .694, s * .42, .1, gray, s)
        for i in range(7):
            for y in (.473, .81):
                m.cyl(-.687 + .12 * i, y, s * .415, .013, .017, ALUMINUM, 'z', 6)
        m.profile([(.143, .411), (.445, .411), (.508, .651), (.406, .836), (.143, .836)],
                  .375 * s, .029, m.trim)
        m.profile([(.163, .433), (.429, .433), (.483, .654), (.394, .81), (.163, .81)],
                  .389 * s, .012, 0x435670)
        m.profile([(.186, .654), (.454, .654), (.382, .786), (.186, .786)],
                  .398 * s, .017, m.trim)
        m.profile([(.201, .675), (.419, .675), (.368, .766), (.201, .766)],
                  .409 * s, .013, 'glass')
        m.box(.225, .58, s * .397, .099, .028, .029, 'steel', .008)
        m.box(-.822, .603, s * .153, .036, .508, .293, m.trim, .012)
        m.box(-.844, .602, s * .154, .017, .459, .25, 0x415571, .007)
        for y in (.419, .752):
            m.box(-.861, y, s * .252, .041, .052, .115, gray, .009)
            m.cyl(-.864, y, s * .289, .024, .089, 'steel', n=8)
        m.box(-.828, .385, s * .33, .05, .123, .034, 'red', .008)
        m.rod((-.866, .396, s * .085), (-.866, .814, s * .085), .017, 'steel')
        m.box(-.885, .588, s * .115, .038, .032, .107, gray, .007)
    # Ribbed A/C housing with ventilation vanes and exposed hinge hardware.
    m.box(-.608, .957, 0, .181, .042, .414, slate, .011)
    for j in range(5):
        m.box(-.673 + .032 * j, .982, 0, .015, .012, .355, 'black', .004)
    for s in SIDES:
        m.box(.625, .602, s * .243, .152, .026, .101, GRAPHITE, .008, rot=(0, 0, -.435))
        for j in range(4):
            m.box(.571 + .034 * j, .643 - j * .0156, s * .243, .012, .013, .078,
                  'steel', rot=(0, 0, -.435))
        m.box(.691, .436, s * .361, .104, .041, .02, m.trim, .008)
        m.box(.691, .436, s * .371, .079, .026, .016, 'amber', .005)
        m.rod((.397, .866, s * .099), (.508, .666, s * .199), .008, 'black', 8)
        m.box(-.393, .305, s * .374, .238, .038, .042, m.trim, .009)
        m.box(-.396, .303, s * .399, .126, .017, .009, 'amber')
        m.box(-.851, .313, s * .184, .092, .046, .244, 'steel', .009)
    m.box(-.817, .865, 0, .083, .049, .419, GRAPHITE, .01)
    m.box(-.858, .866, 0, .031, .032, .373, 'red', .009)
    m.box(-.835, .265, 0, .105, .057, .746, GRAPHITE, .014)


def _airport_tender(m):
    lime, graphite, red = m.primary, m.secondary, m.accent
    m.chassis(-.917, .9, .8, .369, graphite)
    # The wraparound flight-line cab slopes into a wide wedge nose.
    m.loft([(-.928, .363, .803, .72, .04), (-.852, .363, .944, .804, .048),
            (-.574, .365, .929, .81, .054), (.25, .365, .916, .81, .035),
            (.292, .369, .601, .807, .034), (.852, .369, .586, .805, .047),
            (.936, .397, .519, .723, .028)], lime)
    m.loft([(.229, .569, .943, .753, .044), (.318, .541, .963, .803, .057),
            (.633, .531, .933, .789, .052), (.876, .529, .651, .771, .043),
            (.888, .536, .57, .725, .012)], 'glass')
    m.loft([(.167, .919, .989, .732, .027), (.374, .924, .997, .789, .028),
            (.672, .912, .965, .765, .018)], lime)
    m.box(.928, .37, 0, .113, .123, .812, graphite, .029)
    m.box(.981, .365, 0, .031, .071, .21, lime, .009)
    m.box(.946, .465, 0, .044, .115, .385, graphite, .012)
    for i in range(3):
        m.box(.969, .434 + .029 * i, 0, .012, .01, .343, 'steel')
    m.beam((.647, .937, 0), (.885, .648, 0), .018, .021, graphite)
    for s in SIDES:
        m.box(.546, .528, s * .401, .667, .041, .018, red)
        m.box(-.311, .412, s * .402, 1.085, .049, .017, red)
        m.beam((.23, .416, s * .405), (.327, .54, s * .405), .034, .018, red)
        for z, col in ((.258, 'lamp'), (.334, 'lamp'), (.379, 'amber')):
            m.box(.921, .452, z * s, .071, .077, .074, graphite, .012)
            m.box(.956, .457, z * s, .02, .049, .05, col, .007)
        m.beam((.629, .932, .368 * s), (.862, .61, .375 * s), .045, .044, graphite, .009)
        m.beam((.299, .931, .374 * s), (.299, .553, .389 * s), .041, .049, lime, .008)
        m.beam((.568, .93, s * .372), (.656, .549, s * .384), .02, .048, graphite)
        m.rod((.88, .67, s * .241), (.766, .798, s * .105), .007, 'black', 6)
        m.rod((.877, .687, s * .232), (.86, .69, s * .062), .008, 'black', 6)
        m.box(-.62, .674, s * .406, .411, .393, .022, graphite, .009)
        for j in range(6):
            m.box(-.779 + j * .061, .667, s * .424, .026, .299, .02, m.trim,
                  rot=(0, 0, -.137))
        m.box(-.067, .829, s * .409, .611, .127, .024, graphite, .008)
        m.text('FIRE 04', -.074, .827, s * .424, .083, 'white', s)
        m.box(.683, .913, s * .304, .074, .059, .093, 'red', .013)
        m.box(-.919, .541, s * .312, .062, .224, .091, graphite, .011)
        for j, lens in enumerate(('lamp', 'red', 'amber')):
            m.box(-.957, .477 + .067 * j, s * .309, .019, .051, .068, lens, .006)
        m.rod((-.779, .919, s * .281), (.081, .919, s * .281), .019, 'steel')
        m.cyl(-.632, .948, s * .163, .109, .041, graphite)
        m.cyl(-.632, .973, s * .163, .085, .019, 'steel')
        for j in range(5):
            m.box(-.632, .989, s * .163, .129, .019, .012, graphite,
                  rot=(0, j * pi / 5, 0))
    _rollup(m, -.234, .596, .406, .312, .273)
    _rollup(m, .075, .596, .406, .264, .273)
    _mirror(m, .711, .668, .398, graphite)
    _lightbar(m, .552, .986, .61, ('red', 'red'))
    m.box(-.924, .686, 0, .051, .305, .453, graphite, .012)
    for i in range(7):
        m.box(-.957, .569 + i * .038, 0, .015, .015, .412, 'steel')
    # Roof-mounted foam delivery line folds forward over the crew cab.
    m.box(-.149, .946, 0, .326, .097, .448, 'steel', .019)
    m.cyl(-.129, 1.014, 0, .16, .06, graphite, n=20)
    m.cyl(-.129, 1.05, 0, .144, .047, lime, n=20)
    for s in SIDES:
        m.rod((-.249, .965, s * .262), (-.285, 1.151, s * .253), .034, red, 12)
        m.rod((-.289, 1.151, s * .253), (-.157, 1.186, s * .072), .034, red, 12)
        m.box(-.121, 1.118, s * .089, .144, .159, .065, graphite, .018)
        m.cyl(-.129, 1.158, s * .121, .063, .04, lime, 'z', 16)
    m.rod((-.188, 1.161, 0), (.296, 1.227, 0), .056, red, 16)
    m.rod((.281, 1.226, 0), (.406, 1.244, 0), .073, 'steel', 16, .048)
    m.rod((.402, 1.244, 0), (.469, 1.252, 0), .068, graphite, 16)
    m.rod((.466, 1.251, 0), (.483, 1.253, 0), .056, 'chrome', 16)


def build(m):
    {
        'fire_ladder': _fire_ladder,
        'ambulance': _ambulance,
        'police_cruiser': _police,
        'water_cannon': _water_truck,
        'street_sweeper': _sweeper,
        'garbage_truck': _refuse,
        'snow_plow': _plow,
        'tow_truck': _tow,
        'armored_van': _armored_van,
        'airport_crash_tender': _airport_tender,
    }[m.key](m)
