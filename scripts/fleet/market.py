"""The night market. All dimensions include clearance for the running gear."""

from math import atan2, cos, hypot, pi, sin

SIDES = (-1, 1)
MILK = 0xFFF1CF
WOOD = 0xC57736
ESPRESSO = 0x4C241B
MAPLE = 0xF1BC71
INDIGO = 0x1E3350
RUBY = 0xCD2830


def _marquee(m, text, x, y, z, h, board, ink=MILK):
    """Two-sided applied enamel signs. z is the distance to each backing."""
    width = (len(text) * .85 + 1.05) * h
    for s in SIDES:
        m.box(x, y, s*z, width, h*1.65, .024, board, .008)
        m.text(text, x, y, s*(z+.0125), h, ink, s)


def _lantern(m, x, y, z, paint):
    m.ball(x, y, z, .044, .067, .044, paint, 10, 7)
    for s in SIDES:
        m.cyl(x, y+s*.062, z, .026, .013, 'black', n=8)
        m.cyl(x, y+s*.034, z, .039, .006, 'gold', n=10)


def _ported_headlamp(m, x, y, z, radius):
    m.cyl(x, y, z, radius*1.27, .041, 'black', 'x', 16)
    m.cyl(x+.022, y, z, radius*1.16, .021, 'chrome', 'x', 16)
    m.cyl(x+.034, y, z, radius, .012, 'lamp', 'x', 16, radius*.9)


def _rice(m):
    """Cab-over puffed rice truck, with a trunnion-mounted tumbling kettle."""
    yellow = m.secondary
    m.chassis(-.752, .738, .704, .304, m.primary)
    m.cab(.155, .75, .69, .304, .781, m.primary, yellow)
    # Weatherproof PA system, the bell mouths facing forward.
    m.box(.435, .794, 0, .135, .042, .435, m.trim, .011)
    for s in SIDES:
        z = s*.134
        m.cyl(.38, .875, z, .048, .105, yellow, 'x', 12)
        m.cyl(.479, .875, z, .044, .145, MILK, 'x', 16, .101)
        m.cyl(.552, .875, z, .091, .005, INDIGO, 'x')
        m.ring(.552, .875, z, .098, .009, yellow, 'x', 16, 4)
        m.cyl(.558, .875, z, .029, .017, MILK, 'x', 10, .017)
        m.rod((.396, .793, z), (.398, .867, z), .018, 'steel', 8)
    # Birch cargo floor. Low, folded side rails leave the machine visible.
    for i in range(7):
        m.box(-.303, .312, (i-3)*.093, .885, .014, .09, MAPLE if i % 2 else WOOD)
    for s in SIDES:
        m.box(-.299, .356, s*.337, .886, .115, .026, m.primary, .009)
        m.box(-.299, .407, s*.34, .897, .015, .029, yellow)
        for x in (-.717, -.482, .12):
            m.box(x, .355, s*.354, .038, .107, .012, 'steel')
            m.cyl(x, .38, s*.362, .009, .009, 'chrome', 'z', 6)
    _marquee(m, 'RICE POP', -.172, .35, .355, .055, yellow, INDIGO)
    # Burner grille and warm core below the pivot.
    m.box(-.205, .364, 0, .32, .09, .286, m.trim, .016)
    for s in SIDES:
        m.box(-.205, .412, s*.112, .302, .031, .018, m.trim)
    m.cyl(-.205, .422, 0, .13, .026, 'amber')
    for i in range(9):
        m.box(-.345+i*.035, .429, 0, .011, .013, .256, 'black')
    for x in (-.453, .039):
        for s in SIDES:
            m.beam((x, .322, s*.159), (x, .592, 0), .035, .038, yellow, .005)
            m.box(x, .334, s*.159, .083, .03, .062, 'steel')
        m.cyl(x, .592, 0, .052, .046, 'steel', 'x', 12)
    # The kinematic child is aligned to the bearing centers.
    with m.part('MixerDrum', (-.207, .592, 0)):
        m.cyl(-.207, .592, 0, .027, .546, 'chrome', 'x', 12)
        m.cyl(-.207, .592, 0, .141, .258, 0x293344, 'x', 24)
        for s in SIDES:
            m.rod((-.207+s*.127, .592, 0), (-.207+s*.192, .592, 0),
                  .141, m.trim, 24, .088)
            m.cyl(-.207+s*.196, .592, 0, .093, .018, 'steel', 'x', 20)
            m.cyl(-.207+s*.103, .592, 0, .148, .026, 'gold', 'x', 24)
            for i in range(8):
                a = i*pi/4
                m.cyl(-.207+s*.208, .592+.068*cos(a), .068*sin(a), .009, .012,
                      'chrome', 'x', 6)
        m.cyl(-.207, .592, 0, .144, .018, 'steel', 'x', 24)
        m.box(-.388, .595, 0, .034, .053, .267, m.accent, .01)
        for s in SIDES:
            m.cyl(-.39, .596, s*.12, .034, .041, 'chrome', 'x', 8)
    # Analog gauges and the small pressure release at the back.
    m.cyl(-.458, .633, 0, .014, .118, 'gold', n=8)
    m.cyl(-.458, .691, 0, .049, .046, 'steel', 'z')
    for s in SIDES:
        m.cyl(-.458, .691, s*.024, .042, .005, 'lamp', 'z')
        m.rod((-.458, .691, s*.028), (-.438, .715, s*.028), .004, RUBY, 5)
    m.rod((-.454, .593, .018), (-.454, .595, .119), .014, 'gold')
    m.cyl(-.454, .615, .119, .016, .053, 'gold')
    m.cyl(-.454, .642, .119, .027, .013, RUBY)
    # Gathering ties, rolled lips and banded canvas rice sacks.
    for x, y, z, r in [(-.61, .459, .159, .129), (-.61, .459, -.16, .133),
                       (-.621, .605, -.013, .104)]:
        m.ball(x, y, z, r, r*1.21, r, MILK, 12, 8)
        m.cyl(x, y, z, r*1.035, .047, yellow, n=16)
        m.cyl(x, y+r*1.21, z, .027, .063, MILK, n=9, r2=.057)
        m.cyl(x, y+r*1.11, z, .043, .016, m.accent, n=9)
    for i in range(2):
        m.box(-.741, .365+i*.06, 0, .029, .046, .688, WOOD, .005)


def _cart(m, rear, front, width, height, paint, edge):
    """Small cart with recessed valance, flush drawers and a push handle."""
    center = (rear+front)*.5
    span = front-rear
    m.box(center, .23, 0, span, .061, width-.131, 'black', .015)
    m.box(center, (.24+height)*.5, 0, span-.029, height-.24, width-.088, paint, .021)
    m.box(center, height-.021, 0, span+.028, .042, width+.035, edge, .012)
    for s in SIDES:
        m.box(center, height-.09, s*(width*.5-.03), span-.063, .104, .039, paint, .009)
        m.box(center, height-.14, s*(width*.5-.009), span-.064, .012, .015, edge)
        # Handle bracket, grip and tail reflectors.
        m.rod((rear+.06, height-.12, s*.19), (rear-.129, height-.036, s*.19),
              .014, 'chrome', 8)
        m.box(rear+.004, .31, s*.175, .032, .043, .075, 'red', .006)
        m.box(front-.072, .237, s*(width*.5-.064), .153, .065, .081, edge, .01)
    m.cyl(rear-.129, height-.036, 0, .021, .421, 'black', 'z', 10)
    m.box(rear-.001, height-.079, 0, .028, .09, .284, edge, .009)
    m.box(rear-.018, height-.079, 0, .018, .018, .126, 'steel', .004)


def _fish(m, x, y, z, scale, face):
    """Relief sculpture used on the roof badge and the hinged pastry molds."""
    def stamp(points, offset, depth, color):
        m.profile([(x+u*scale, y+v*scale) for u, v in points],
                  z+offset*scale, depth*scale, color)
    stamp([(-.14, .005), (-.321, .119), (-.285, 0), (-.321, -.11),
           (-.129, -.036)], 0, .05, WOOD)
    stamp([(-.163, .028), (-.133, .146), (-.091, .126), (-.059, .156),
           (.062, .076), (.006, -.006)], 0, .054, WOOD)
    m.ball(x+.023*scale, y, z, .244*scale, .121*scale, .058*scale,
           face, 16, 10)
    for s in SIDES:
        for dx, radius, depth, paint in ((.172, .032, .035, MILK), (.178, .018, .042, ESPRESSO)):
            m.cyl(x+dx*scale, y+.023*scale, z+depth*s*scale,
                  radius*scale, .013*scale, paint, 'z', 12)
        stamp([(-.087, -.045), (.044, -.012), (-.048, .021)],
              .06*s, .009, WOOD)
        if scale > .5:
            for dx, dy in ((-.104, .04), (-.061, .069), (-.132, -.002), (-.029, .041)):
                m.cyl(x+dx*scale, y+dy*scale, z+.046*s*scale,
                      .012*scale, .01*scale, MAPLE, 'z', 8)
            m.rod((x+.203*scale, y-.032*scale, z+.035*s*scale),
                  (x+.254*scale, y-.021*scale, z+.021*s*scale), .006, ESPRESSO, 6)


def _gable(m, x, y, span, depth, color, shade, stripes=11):
    """Striped fabric with a ridgeline and rounded scallops on both eaves."""
    rise = depth*.076
    angle = atan2(rise, depth/2)
    w = span/stripes
    for i in range(stripes):
        paint = color if i % 2 == 0 else shade
        u = x + w*(i-(stripes-1)*.5)
        edge = [(u+cos(j*pi/8)*w*.5, y-.034-sin(j*pi/8)*w*.38)
                for j in range(9)]
        for s in SIDES:
            m.box(u, y+rise*.5, s*depth*.25, w, .024, hypot(rise, depth/2),
                  paint, rot=(s*angle, 0, 0))
            m.profile([(u-w*.5, y), (u+w*.5, y)]+edge, s*(depth*.5-.006), .013, paint)
    m.cyl(x, y+rise, 0, .015, span+.032, 'gold', 'x', 8)
    for s in SIDES:
        m.cyl(x, y-.008, s*(depth*.5-.032), .014, span, 'chrome', 'x', 8)


def _pastry(m):
    _cart(m, -.517, .565, .628, .519, m.primary, 'steel')
    for s in SIDES:
        _ported_headlamp(m, .559, .341, s*.155, .043)
        m.rod((.485, .514, s*.272), (.485, .987, s*.272), .013, 'chrome', 8)
        m.rod((-.466, .514, s*.272), (-.466, .987, s*.272), .013, 'chrome', 8)
        m.cyl(.011, .947, s*.272, .014, 1.009, 'gold', 'x', 8)
        _lantern(m, .435, .868, s*.28, RUBY)
        m.cyl(.435, .949, s*.28, .007, .036, 'black', n=6)
    _marquee(m, 'FISH BUNS', .038, .423, .305, .061, m.trim)
    m.box(.56, .438, 0, .03, .068, .375, m.accent, .005)
    for i in range(7):
        m.box(.572, .439, (i-3)*.047, .014, .04, .012, 'black')
    # Hinged gold irons with fish stamp, burner and wooden handles.
    m.box(.007, .539, 0, .616, .042, .457, 'black', .011)
    for x in (-.14, .155):
        m.box(x, .572, 0, .271, .03, .368, 'gold', .009)
        m.box(x, .67, -.163, .267, .177, .031, 'steel', .012)
        m.cyl(x, .584, -.155, .019, .28, 'chrome', 'x', 8)
        _fish(m, x, .666, -.132, .377, 'gold')
        for s in SIDES:
            m.rod((x, .572, s*.16), (x, .565, s*.302), .009, 'steel', 8)
            m.cyl(x, .565, s*.285, .016, .115, WOOD, 'z', 9)
        m.ball(x, .594, .026, .096, .024, .061, 0xFFB546, 10, 6)
        m.cyl(x-.094, .598, .026, .041, .019, WOOD, n=3)
    for x, paint in ((-.372, MILK), (.359, m.accent)):
        m.cyl(x, .588, .108, .05, .141, paint, n=12, r2=.041)
        m.cyl(x, .675, .108, .035, .036, m.trim, n=12, r2=.009)
    m.cyl(-.377, .609, -.078, .068, .19, 'steel')
    m.cyl(-.377, .704, -.078, .055, .014, 0x6E2433)
    m.rod((-.397, .687, -.071), (-.342, .806, -.079), .009, WOOD)
    _gable(m, .008, .972, 1.16, .769, m.accent, m.secondary)
    m.box(.008, 1.041, 0, .424, .049, .121, m.trim, .012)
    _fish(m, .032, 1.162, 0, 1.082, 0xFFB11F)


def _roaster(m):
    """Charcoal roaster with pull-out drawers, banded flue and a slatted yam crate."""
    m.chassis(-.746, .729, .698, .298, m.primary)
    m.cab(.148, .727, .684, .298, .749, m.primary, MILK)
    copper = 0xB76735
    m.box(-.299, .311, 0, .886, .03, .683, WOOD, .007)
    # The firebox beneath the vault is braced to the wooden bed.
    m.box(-.158, .404, 0, .521, .159, .443, m.trim, .018)
    m.cyl(-.158, .57, 0, .216, .541, 0x7F95A4, 'x', 28)
    for x in (-.41, -.31, -.01, .094):
        m.cyl(x, .57, 0, .223, .023, 'steel', 'x', 28)
    for s in SIDES:
        for x in (-.368, .047):
            m.beam((x, .332, s*.257), (x, .544, s*.208), .027, .03, 'steel')
            m.box(x, .336, s*.255, .078, .024, .068, 'steel', .005)
        # Ember mouth and grille.
        m.box(-.166, .402, s*.229, .324, .119, .026, 'black', .012)
        m.box(-.166, .402, s*.245, .288, .085, .009, 'red', .004)
        for j in range(7):
            m.box(-.286+j*.04, .402, s*.251, .029, .054, .012, 'amber')
            m.box(-.27+j*.04, .402, s*.256, .012, .091, .013, 'black')
        for i, h in enumerate((.52, .605, .69)):
            z = (.215, .218, .186)[i]
            m.box(-.16, h, s*z, .39, .078, .052, copper, .01)
            m.box(-.16, h, s*(z+.027), .35, .053, .014, m.trim, .005)
            m.cyl(-.16, h, s*(z+.055), .012, .137, 'gold', 'x', 9)
            for end in SIDES:
                m.cyl(-.16+end*.061, h, s*(z+.039), .008, .033, 'chrome', 'z', 7)
        # Spare firewood with visible cut faces and a brass retaining strap.
        for j in range(4):
            x = -.278+j*.079
            m.cyl(x, .363, s*.305, .036, .075, ESPRESSO, 'z', 9)
            m.cyl(x, .363, s*.344, .03, .006, MAPLE, 'z', 9)
        m.box(-.161, .402, s*.3, .34, .013, .05, 'gold')
        for end in SIDES:
            m.box(-.161+end*.165, .363, s*.3, .012, .076, .05, 'gold')
    # Stainless flue with an open cap, screen and heat discolouration bands.
    m.cyl(-.28, .826, 0, .073, .198, m.trim, n=20, r2=.06)
    for y in (.787, .81, .878, .916):
        m.cyl(-.28, y, 0, .074, .012, copper, n=20)
    m.cyl(-.28, .939, 0, .047, .059, 'black')
    for i in range(6):
        a = pi*i/3
        m.cyl(-.28+.052*cos(a), .948, .052*sin(a), .006, .064, 'chrome', n=6)
    m.cyl(-.28, .983, 0, .097, .037, 'steel', n=20, r2=.025)
    m.cyl(-.28, .963, 0, .099, .01, copper, n=20)
    # Rear produce box and irregular aubergine skins.
    for y in (.36, .424, .488):
        m.box(-.733, y, 0, .023, .048, .65, WOOD, .004)
        for s in SIDES:
            m.box(-.592, y, s*.32, .293, .048, .021, MAPLE, .003)
    for s in SIDES:
        for x in (-.695, -.48):
            m.box(x, .424, s*.292, .036, .211, .044, ESPRESSO)
    m.box(-.587, .458, 0, .253, .03, .601, ESPRESSO)
    for j in range(9):
        x = -.59+sin(j*2.7)*.042
        y = .506+(j//5)*.069
        z = (j % 5-2)*.109+(j//5)*.055
        m.ball(x, y, z, .099, .055, .049, (0x932E59, 0xBE4B55, 0x773B58)[j % 3],
               10, 6, (0, sin(j)*.325, cos(j)*.26))
    # A golden split yam mounted on the cab behind the roof lettering.
    m.box(.395, .755, 0, .365, .046, .427, m.trim, .015)
    m.ball(.397, .832, 0, .216, .101, .125, 0x9A2449, 16, 9, (0, 0, -.16))
    m.ball(.417, .867, 0, .184, .086, .113, m.secondary, 16, 9, (0, 0, -.16))
    _marquee(m, 'HOT YAMS', .395, .814, .21, .06, m.primary)


def _chili(m, x, y):
    """A curved red pepper, with a bent green stalk and a highlight."""
    green = 0x3D9344
    stem = [(-.259, .079, .013), (-.23, .037, .02), (-.173, .016, .033)]
    skin = [(-.192, .003, .053), (-.154, 0, .091), (-.047, -.027, .086),
            (.079, -.029, .064), (.191, .014, .037), (.261, .081, .008)]
    for path, color in ((skin, 0xE52023), (stem, green)):
        for (u, v, r), (p, q, r2) in zip(path, path[1:]):
            m.rod((x+u, y+v, 0), (x+p, y+q, 0), r, color, 12, r2)
            m.ball(x+u, y+v, 0, r, r, r, color, 10, 6)
    for s in SIDES:
        m.rod((x-.144, y+.041, s*.083), (x-.044, y+.014, s*.075), .008, 0xFFBC88, 6)


def _spicy(m):
    """Twin-hatch chili diner with enamel pans, skewers and a roof mascot."""
    m.chassis(-.756, .743, .709, .29, m.primary)
    m.cab(.166, .74, .688, .29, .767, m.primary, m.accent)
    m.box(-.297, .419, 0, .894, .264, .689, m.primary, .023)
    m.box(-.294, .553, 0, .931, .039, .769, 'steel', .011)
    # Rear shutter and utility box.
    m.box(-.726, .755, 0, .031, .406, .654, m.secondary, .009)
    m.box(-.744, .753, 0, .018, .299, .514, m.primary, .006)
    for i in range(7):
        m.box(-.756, .649+i*.033, 0, .012, .013, .444, m.accent)
    m.box(-.739, .424, 0, .034, .188, .443, m.secondary, .01)
    m.box(-.754, .47, 0, .024, .029, .124, m.trim, .005)
    for s in SIDES:
        # Prep counter and latches.
        m.box(-.296, .328, s*.345, .856, .025, .014, m.accent)
        for x in (-.695, .118):
            m.box(x, .747, s*.31, .032, .408, .032, m.accent, .004)
            m.box(x, .401, s*.349, .026, .061, .015, 'chrome')
        # Open wing awnings supported by polished struts.
        m.box(-.289, .921, s*.457, .943, .03, .277, m.primary, .008, (s*.115, 0, 0))
        m.box(-.289, .899, s*.592, .937, .037, .016, m.accent, .005)
        for x in (-.681, .097):
            m.rod((x, .675, s*.32), (x, .905, s*.553), .009, 'chrome', 7)
        _lantern(m, -.601, .781, s*.365, 'amber')
        m.cyl(-.601, .887, s*.365, .006, .096, 'black', n=6)
        # Rectangular simmer pan, lacquered rice cakes, scallions.
        m.box(-.091, .605, s*.174, .359, .072, .292, 'steel', .01)
        m.box(-.091, .644, s*.174, .333, .012, .27, 0xB21614, .003)
        for j in range(12):
            x = -.202+(j % 4)*.072+.013*sin(j)
            z = .086+(j//4)*.085
            m.cyl(x, .654, z*s, .014, .066, (0xFFE2AB, 0xFF9554, 0xEC5C17)[j % 3],
                  'x', 7, rot=(0, sin(j)*1.3, 0))
            if j % 3 == 0:
                m.box(x, .671, z*s, .017, .008, .019, 0x6AAB36)
        # Fish-cake broth and fans of wooden skewers.
        m.cyl(-.427, .621, s*.178, .123, .097, 'steel', n=18)
        m.cyl(-.427, .672, s*.178, .113, .011, 0xB75416, n=18)
        for i in range(4):
            d = (i-1.5)*.041
            z = s*(.18+.026*cos(i*3))
            m.rod((-.427+d, .657, z), (-.427+d*1.8, .827+.013*sin(i), z), .005, MAPLE, 6)
            for j in range(3):
                m.box(-.427+d*(1.12+j*.116), .688+j*.023, z,
                      .045, .018, .046, 0xFFBD63, .003, (0, 0, (j % 2-.5)*.44))
    _marquee(m, 'RICE CAKES', -.291, .433, .35, .076, m.secondary, 0xA51620)
    m.box(-.294, .957, 0, .99, .081, .786, m.accent, .021)
    m.box(-.294, .996, 0, .928, .017, .695, m.primary, .006)
    _marquee(m, 'SPICY', -.293, .974, .404, .072, 0xB2132D, 'lamp')
    _chili(m, -.282, 1.104)


def _vending_bay(m, rear, front, half, shelf, top, paint):
    """A stand-through serving bay with two sills, partition and rear access doors."""
    m.box(rear+.06, (top+shelf)/2, 0, .12, top-shelf, half*2, paint, .023)
    m.box(front, (top+shelf)/2, 0, .04, top-shelf, half*2, paint, .008)
    for s in SIDES:
        m.box((rear+front)/2, shelf, half*s, front-rear-.039, .03, .141, WOOD, .005)
        m.box(rear-.001, (top+.32)*.5, s*(half*.409), .022,
              top-.396, half*.762, paint, .01)
        m.box(rear-.018, (top+shelf)*.5, s*(half*.409),
              .021, top-shelf-.078, half*.61, 'glass', .009)
        m.box(rear-.021, shelf-.071, s*.049, .028, .017, .069, 'chrome', .004)
        m.box(rear-.012, .401, s*(half-.045), .036, .121, .043, 'red', .01)
        m.box(rear-.013, .484, s*(half-.045), .035, .036, .042, 'amber', .005)


def _octopus(m):
    coral = 0xE82323
    # Curls spreading out to the sides, with tapered tips and pale suckers.
    cx = -.165
    for i in range(8):
        a = (i+.5)*pi/4
        def p(r, h, lateral=0):
            return cx+r*cos(a)-lateral*sin(a), h, r*sin(a)+lateral*cos(a)
        arm = [(p(.086, 1.035), .058), (p(.172, .974), .05),
               (p(.253, .956, .024), .043), (p(.292, .997, .044), .031),
               (p(.292, 1.049, .052), .021)]
        for (v, r), (w, r2) in zip(arm, arm[1:]):
            m.rod(v, w, r, coral, 8, r2)
            m.ball(*w, r2, r2, r2, coral, 8, 5)
        m.ball(*p(.318, .992, .047), .013, .013, .013, MILK, 8, 5)
    m.ball(cx, 1.118, 0, .208, .219, .208, coral, 24, 16)
    # Nautical headband and a knot. The puckered mouth faces the headlights.
    m.cyl(cx, 1.229, 0, .197, .039, MILK, n=24, r2=.16)
    for j in range(12):
        a = pi*j/6
        m.ball(cx+.178*cos(a), 1.231, .178*sin(a), .012, .013, .012, INDIGO, 7, 4)
    for s in SIDES:
        m.ball(cx-.187, 1.246, s*.059, .095, .042, .043, MILK, 10, 6, (0, s*.55, -.23))
        m.ball(cx+.146, 1.157, s*.119, .052, .061, .052, 'white', 12, 9)
        m.ball(cx+.173, 1.154, s*.142, .028, .036, .028, 'black', 10, 7)
        m.ball(cx+.193, 1.17, s*.154, .008, .009, .008, 'lamp', 7, 4)
        m.ball(cx+.113, 1.097, s*.171, .026, .012, .018, 0xFFABB2, 9, 6)
    m.cyl(.043, 1.081, 0, .036, .044, 0xFC7343, 'x', 14, .052)
    m.cyl(.067, 1.081, 0, .036, .009, 0x63191D, 'x')
    m.ring(.07, 1.081, 0, .044, .012, 0xFF7F60, 'x', 16, 6)


def _takoyaki(m):
    red = m.accent
    m.chassis(-.71, .702, .674, .281, MILK)
    # Curved microvan nose and a split windscreen with a V-shaped chrome flash.
    m.loft([(-.724, .279, .558, .613, .032), (-.673, .262, .577, .707, .038),
            (.597, .262, .577, .707, .041), (.696, .27, .57, .664, .037),
            (.728, .286, .546, .588, .025)], m.primary)
    m.box(.446, .704, 0, .48, .302, .663, 'glass', .047)
    m.box(.416, .832, 0, .524, .047, .684, red, .019)
    m.box(.686, .702, 0, .022, .273, .025, MILK, .006)
    m.box(.708, .302, 0, .081, .066, .669, 'chrome', .02)
    m.cyl(.739, .427, 0, .059, .025, 'chrome', 'x', 16)
    m.cyl(.756, .427, 0, .042, .011, red, 'x', 16)
    for s in SIDES:
        _ported_headlamp(m, .723, .402, s*.215, .056)
        m.rod((.732, .423, 0), (.717, .539, .281*s), .011, MILK)
        m.rod((.685, .585, .243*s), (.693, .655, .128*s), .006, m.trim, 6)
        m.box(.401, .537, .336*s, .44, .057, .029, MILK, .007)
        m.box(.41, .452, .349*s, .356, .131, .024, m.primary, .008)
        m.box(.293, .484, .363*s, .071, .015, .015, 'chrome', .005)
        m.box(.612, .707, .33*s, .024, .274, .024, MILK)
        m.rod((.585, .587, .325*s), (.549, .651, .409*s), .009, 'chrome', 8)
        m.ball(.547, .664, .411*s, .017, .041, .032, red, 10, 7)
        m.box(.086, .715, .326*s, .126, .325, .039, MILK, .009)
    _vending_bay(m, -.716, .205, .347, .568, .849, MILK)
    m.box(-.027, .863, 0, 1.396, .099, .745, red, .042)
    m.box(-.041, .905, 0, 1.211, .029, .628, m.primary, .013)
    _marquee(m, 'TAKOYAKI', -.231, .419, .355, .086, INDIGO, MILK)
    for s in SIDES:
        # Split shop curtain, paper lantern and hot takoyaki grill.
        m.cyl(-.253, .819, .372*s, .01, .8, 'gold', 'x', 8)
        for i in range(5):
            x = -.415+i*.118
            m.box(x, .775, .374*s, .109, .108, .014, INDIGO)
            m.cyl(x, .772, .384*s, .027, .009, MILK, 'z', 10)
            m.cyl(x, .772, .389*s, .016, .007, red, 'z', 9)
        m.cyl(-.557, .789, s*.383, .006, .078, 'black', n=6)
        _lantern(m, -.557, .696, s*.383, 'amber')
        m.box(-.191, .597, s*.282, .464, .039, .171, 'black', .008)
        for j in range(10):
            x, z = -.366+(j % 5)*.084, s*(.252+(j//5)*.069)
            m.ball(x, .623, z, .036, .036, .035, 0xF4A73D, 7, 4)
            m.box(x, .656, z, .044, .009, .019, ESPRESSO, rot=(0, sin(j), 0))
    _octopus(m)


def _cone(m):
    """Waffle crosshatch and two-tone continuous soft-serve spiral."""
    cx = -.196
    m.cyl(cx, 1.044, 0, .042, .208, WOOD, n=20, r2=.135)
    m.cyl(cx, 1.144, 0, .144, .033, MAPLE, n=20)
    for i in range(9):
        for s in SIDES:
            a = 2*pi*i/9
            def point(t):
                r = .044+.091*t
                return (cx+r*cos(a+s*t), .94+.208*t, r*sin(a+s*t))
            for j in range(3):
                m.rod(point(j/3), point((j+1)/3), .004, MAPLE, 5)
    m.ball(cx, 1.18, 0, .13, .115, .13, MILK, 16, 9)
    # A tapered tube follows a tightening helix. Join cross sections directly
    # so the ridges and their fine strawberry stripe are uninterrupted.
    for i in range(55):
        t = i/54
        a = t*5.5*pi
        radius = .114*(1-t**1.55)
        tube = .06*(1-t**3)*.97+.008
        ring = []
        for j in range(10):
            b = j*pi/5
            r = radius+tube*cos(b)
            ring.append((cx+r*cos(a)+.028*t**9, 1.187+.232*t+tube*sin(b), r*sin(a)))
        if i:
            for j in range(10):
                m.face([last[j-1], last[j], ring[j], ring[j-1]],
                       0xF04983 if j in (1, 2, 3) else 0xFFF8E4)
        last = ring
    m.ball(cx+.031, 1.417, 0, .046, .047, .046, 0xE92546, 12, 8)
    m.rod((cx+.031, 1.452, 0), (cx+.069, 1.505, .006), .006, 0x50853C, 7)


def _ice(m):
    """Pastel step van with a split-cream roof and soda-fountain service hatch."""
    milk, pink = m.secondary, m.primary
    aqua, jam = 0x73DACE, 0xBF2059
    m.chassis(-.784, .742, .731, .302, aqua)
    m.box(-.038, .44, 0, 1.489, .288, .731, pink, .041)
    m.box(.69, .409, 0, .214, .195, .668, milk, .049)
    m.box(.415, .708, 0, .473, .351, .696, aqua, .03)
    m.box(.71, .462, 0, .213, .073, .688, pink, .03)
    m.box(.787, .372, 0, .054, .103, .303, 'steel', .014)
    for i in range(3):
        m.box(.815, .343+i*.028, 0, .013, .009, .255, 'chrome')
    m.box(.761, .283, 0, .134, .061, .747, 'chrome', .012)
    m.box(.645, .713, 0, .077, .291, .64, 'glass', .019, (0, 0, .114))
    m.box(.684, .712, 0, .024, .284, .017, milk, .004, (0, 0, .114))
    _vending_bay(m, -.781, .169, .357, .582, .872, milk)
    m.box(-.057, .904, 0, 1.482, .127, .767, milk, .046)
    m.box(-.055, .863, 0, 1.529, .046, .799, aqua, .02)
    m.box(.411, .953, 0, .279, .08, .427, aqua, .026)
    for j in range(5):
        m.box(.304+j*.05, .984, 0, .02, .024, .338, 'steel', .006)
    _marquee(m, 'ICE CREAM', -.24, .43, .369, .082, milk, jam)
    for s in SIDES:
        _ported_headlamp(m, .787, .385, .226*s, .053)
        m.rod((.702, .596, .257*s), (.693, .655, .074*s), .006, 'black', 7)
        m.rod((.706, .567, .155*s), (.696, .627, .14*s), .005, 'steel', 6)
        m.box(.397, .7, .342*s, .365, .249, .025, 'glass', .012)
        m.box(.46, .7, .36*s, .016, .239, .011, milk)
        m.box(.428, .539, .368*s, .449, .024, .014, 'chrome')
        m.box(.271, .484, .367*s, .069, .016, .014, 'chrome', .004)
        m.rod((.552, .575, .34*s), (.563, .647, .429*s), .011, 'chrome', 8)
        m.box(.563, .661, .437*s, .048, .092, .055, pink, .011)
        m.box(.538, .661, .437*s, .009, .077, .042, 'chrome')
        # Storefront striped awning with a scalloped fascia.
        for j in range(9):
            x = -.26+(j-4)*.097
            tint = 0xEE588B if j % 2 == 0 else milk
            m.box(x, .829, s*.452, .097, .025, .218, tint, rot=(s*.128, 0, 0))
            m.cyl(x, .8, s*.553, .047, .018, tint, 'z', 14)
        # Five flavors displayed above the countertop.
        for j, flavor in enumerate((jam, WOOD, aqua, MAPLE, pink)):
            x = -.55+j*.147
            m.cyl(x, .624, .339*s, .042, .057, milk, n=12, r2=.055)
            m.ball(x, .654, .339*s, .048, .046, .048, flavor, 10, 6)
            m.cyl(x, .703, .339*s, .005, .058, 'chrome', n=5, rot=(0, 0, -.32))
        # Sprinkle clusters on the door.
        for j in range(7):
            m.box(.412+(j % 4)*.055, .39+(j//4)*.051, .366*s,
                  .038, .013, .008, [aqua, jam, milk][j % 3], rot=(0, 0, cos(j*5)*1.3))
    _cone(m)


def _parasol(m):
    """Fluted fairground canopy with bent ribs, gold piping and rounded valances."""
    x = -.206
    m.cyl(x, .843, 0, .017, .794, 'chrome', n=10)
    m.cyl(x, 1.05, 0, .03, .055, 'gold', n=10)
    m.ball(x, 1.276, 0, .038, .046, .038, 'gold', 10, 7)

    def edge(t, r, h):
        angle = t*pi/6
        return x+r*cos(angle), h, r*sin(angle)

    for i in range(12):
        # Closed sides and underside so the canopy also reads from below.
        color = (m.primary, MILK, m.accent, MILK)[i % 4]
        top = (x, 1.248, 0)
        knee = [edge(t, .247, 1.204) for t in (i, i+1)]
        rim = [edge(t, .439, 1.098) for t in (i, i+1)]
        for poly in ([top, knee[1], knee[0]], [knee[0], knee[1], rim[1], rim[0]]):
            m.face(poly, color)
            m.face(poly[::-1], color)
        m.rod(top, knee[0], .005, 'gold', 5)
        m.rod(knee[0], rim[0], .005, 'gold', 5)
        if i % 2 == 0:
            m.rod((x, 1.046, 0), knee[0], .006, 'chrome', 5)
        for j in range(7):
            t = j/6
            u = tuple(a*(1-t)+b*t for a, b in zip(*rim))
            v = (u[0], u[1]-.022-sin(t*pi)*.055, u[2])
            if j:
                m.face([last_u, u, v, last_v], color)
                m.face([last_v, v, u, last_u], color)
            last_u, last_v = u, v


def _sugar(m):
    """Pastel fairground cycle with a working spinner and two wrapped puffs."""
    _cart(m, -.462, .3, .574, .469, m.primary, m.secondary)
    # Low blue steering fairing and flared scooter grips.
    m.loft([(.182, .229, .382, .437, .037), (.335, .224, .36, .442, .051),
            (.518, .217, .307, .476, .036), (.587, .234, .282, .378, .017)], m.accent)
    m.rod((.464, .267, 0), (.394, .627, 0), .029, 'chrome', 10)
    m.cyl(.396, .62, 0, .014, .469, 'chrome', 'z', 10)
    for s in SIDES:
        m.box(.395, .22, s*.207, .058, .046, .083, 'steel', .007)
        m.cyl(.396, .621, .201*s, .026, .114, m.primary, 'z', 10)
        m.cyl(.396, .621, .263*s, .029, .015, 'gold', 'z', 10)
        _ported_headlamp(m, .576, .262, s*.108, .031)
        for j in range(5):
            m.box(-.373+j*.146, .405, s*.276, .053, .053, .012, MILK, .003,
                  (0, 0, pi/4))
    m.cyl(.396, .641, 0, .041, .041, 'gold', n=12, r2=.025)
    # Spinner bowl with a hollow inner lip and cotton threads.
    m.cyl(.014, .509, 0, .122, .088, m.accent, n=24, r2=.172)
    m.cyl(.014, .559, 0, .173, .024, 'steel', n=24, r2=.182)
    m.ring(.014, .571, 0, .179, .011, 'chrome', 'y', 24, 6)
    m.cyl(.014, .576, 0, .158, .014, 0x626682, n=24)
    with m.part('SweeperBrush', (.014, .577, 0)):
        m.cyl(.014, .596, 0, .055, .041, 'steel')
        for i in range(5):
            a = i*2*pi/5
            m.ball(.014+.084*cos(a), .606, .084*sin(a), .065, .046, .059,
                   (MILK, 0xFF9CD5, 0x9FDFFF)[i % 3], 10, 6)
        m.cyl(.014, .613, 0, .025, .036, 'gold')
    # Floss bags with twist ties and painted eyes.
    for s, shade, highlight in ((1, 0xFF84C8, 0xFFD9EF), (-1, 0x6DC5F5, 0xB7ECFF)):
        x, z = -.334, .186*s
        m.cyl(x, .601, z, .012, .271, MAPLE, n=8)
        m.cyl(x, .546, z, .04, .149, m.accent, n=10, r2=.049)
        m.ring(x, .622, z, .046, .009, 'gold', 'y', 12, 5)
        m.cyl(x, .679, z, .047, .019, m.primary, n=9)
        m.ball(x, .805, z, .107, .14, .107, shade, 12, 9)
        for j in range(5):
            a = j*2*pi/5
            m.ball(x+.065*cos(a), .857, z+.065*sin(a), .059, .074, .06, shade, 9, 6)
        m.ball(x, .903, z, .085, .067, .082, highlight, 10, 7)
        for end in SIDES:
            m.ball(x+.04*end, .796, z+.099*s, .01, .016, .007, INDIGO, 7, 5)
    _marquee(m, 'CANDY', -.084, .504, .281, .06, 0xA43D94, MILK)
    _parasol(m)


def _espresso(m):
    """Copper two-sided espresso bar and a hand-lettered chalkboard menu."""
    copper = 0xC56839
    m.box(-.229, .586, 0, .274, .041, .507, 'steel', .009)
    m.box(-.229, .673, 0, .249, .156, .193, copper, .023)
    m.box(-.229, .762, 0, .283, .056, .366, 'gold', .012)
    for s in SIDES:
        m.cyl(-.257, .721, s*.153, .043, .054, 'steel', n=12)
        m.rod((-.257, .707, s*.148), (-.149, .713, s*.211), .012, 'black', 8)
        m.cyl(-.257, .633, s*.157, .033, .064, MILK, n=12, r2=.043)
        m.cyl(-.257, .666, s*.157, .037, .006, ESPRESSO, n=12)
        m.ring(-.298, .642, s*.157, .019, .006, MILK, 'z', 10, 5)
        m.cyl(-.16, .692, s*.095, .035, .024, 'chrome', 'z', 12)
        m.cyl(-.16, .692, s*.109, .026, .005, 'lamp', 'z', 12)
        m.rod((-.16, .692, s*.113), (-.148, .708, s*.113), .003, RUBY, 5)
        # Filter cups and menu.
        for j in range(4):
            m.cyl(-.035, .608+j*.025, s*.17, .031, .074, MILK, n=10, r2=.044)
            m.cyl(-.035, .641+j*.025, s*.17, .045, .011, m.accent, n=10)
        m.box(-.48, .68, s*.295, .184, .238, .028, WOOD, .007)
        m.box(-.48, .68, s*.312, .166, .217, .008, 0x16302A)
        m.text('CAFE', -.48, .732, s*.317, .038, MILK, s)
        for i in range(3):
            m.box(-.502, .682-.029*i, s*.317, .082-.013*i, .007, .005, MILK)
            m.box(-.422, .682-.029*i, s*.317, .024, .007, .005, MAPLE)
    # Grinder hopper with a brass lid.
    m.cyl(-.46, .633, 0, .06, .128, 'steel', n=12, r2=.042)
    m.cyl(-.46, .754, 0, .038, .123, ESPRESSO, n=12, r2=.077)
    m.cyl(-.46, .821, 0, .082, .017, 'gold', n=12)


def _coffee(m):
    """Open-cab three-wheeler with a wood-slat bar and a brass roof crest."""
    jade = 0x137A5D
    m.box(-.02, .225, 0, .962, .096, .243, m.trim, .023)
    m.box(-.235, .404, 0, .709, .27, .604, m.primary, .021)
    m.box(-.235, .55, 0, .764, .045, .681, MILK, .009)
    m.box(-.593, .399, 0, .032, .202, .492, jade, .005)
    for s in SIDES:
        for j in range(11):
            m.box(-.537+j*.06, .405, s*.306, .053, .227, .016,
                  (WOOD, 0xB66633, 0xD69050)[j % 3], .003)
        m.box(-.236, .315, s*.318, .686, .03, .018, 'gold')
        m.rod((-.32, .124, .163*s), (-.282, .273, .103*s), .021, 'steel', 9)
        m.box(-.615, .384, s*.19, .025, .065, .046, 'red', .01)
        m.cyl(-.565, .754, s*.267, .014, .42, 'gold', n=8)
        m.cyl(.097, .753, s*.276, .013, .418, 'gold', n=8)
    _marquee(m, 'COFFEE', -.235, .432, .326, .074, jade)
    # Scooter, classic single lamp, fork and footwell.
    m.box(.274, .259, 0, .416, .043, .439, jade, .011)
    m.box(.191, .352, 0, .161, .178, .355, m.trim, .02)
    m.box(.206, .438, 0, .213, .072, .401, ESPRESSO, .029)
    m.box(.206, .443, 0, .219, .012, .402, MAPLE, .004)
    m.box(.132, .509, 0, .055, .183, .38, ESPRESSO, .019)
    m.loft([(.41, .265, .431, .426, .036), (.49, .233, .557, .445, .044),
            (.571, .24, .538, .4, .026), (.642, .314, .47, .185, .05)], jade)
    for s in SIDES:
        m.rod((.439, .114, s*.047), (.49, .327, s*.047), .014, 'steel', 8)
        m.cyl(.558, .46, s*.19, .023, .051, 'amber', 'z', 10)
        m.rod((.589, .485, .194*s), (.455, .956, .25*s), .014, 'gold', 8)
        m.rod((.541, .58, .207*s), (.493, .661, .315*s), .009, 'steel', 7)
        m.ball(.488, .661, .315*s, .015, .043, .033, 'gold', 9, 7)
    _ported_headlamp(m, .63, .391, 0, .068)
    m.box(.541, .693, 0, .029, .348, .398, 'glass', .012, (0, 0, .28))
    m.rod((.597, .543, 0), (.556, .689, -.119), .007, 'black', 7)
    m.rod((.492, .439, 0), (.404, .52, 0), .018, 'steel', 9)
    m.cyl(.404, .52, 0, .015, .369, 'chrome', 'z', 8)
    for s in SIDES:
        m.cyl(.404, .52, .149*s, .019, .078, ESPRESSO, 'z', 8)
        m.cyl(.404, .52, .19*s, .02, .01, 'gold', 'z', 8)
    _espresso(m)
    _gable(m, -.041, .942, 1.201, .733, jade, MILK, 13)
    # Oversized roast bean split by a curved cream inlay.
    m.box(-.191, 1.007, 0, .31, .047, .143, 'gold', .012)
    m.ball(-.191, 1.082, 0, .176, .097, .059, ESPRESSO, 16, 10, (0, 0, .22))
    for s in SIDES:
        points = [(-.331, 1.044, .036*s), (-.244, 1.091, .058*s),
                  (-.141, 1.070, .058*s), (-.055, 1.116, .039*s)]
        for a, b in zip(points, points[1:]):
            m.rod(a, b, .009, MAPLE, 7)


_RECIPES = {
    'ppeongtwigi': _rice,
    'bungeoppang': _pastry,
    'roasted_sweet_potato': _roaster,
    'tteokbokki_truck': _spicy,
    'takoyaki_van': _takoyaki,
    'ice_cream_truck': _ice,
    'cotton_candy_cart': _sugar,
    'coffee_tuktuk': _coffee,
}


def build(m):
    _RECIPES[m.key](m)
