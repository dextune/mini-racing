"""Rally trucks and the single-seater. All structures use catalog wheel centers."""
from math import sin, cos, pi, tau

SIDES = (-1, 1)
CARBON = 0x202538
ICE = 0xEFF3F5


def spot(m, x, y, z, radius):
    m.cyl(x, y, z, radius, .046, 'black', 'x', 12)
    m.cyl(x+.025, y, z, radius*.87, .011, 'chrome', 'x', 12)
    m.cyl(x+.034, y, z, radius*.69, .01, 'lamp', 'x', 12)


def monster(m):
    """Lifted short-bed pickup on a triangulated tube chassis with twin shocks."""
    p, green, gold = m.primary, m.secondary, m.accent
    m.loft([(-.76, .46, .595, .57, .021), (-.697, .443, .62, .656, .035),
            (-.28, .436, .62, .654, .032), (.37, .434, .62, .658, .03),
            (.665, .45, .605, .664, .035), (.753, .49, .58, .602, .025)], p)
    m.loft([(-.261, .61, .654, .576, .014), (-.185, .61, .868, .569, .026),
            (.152, .61, .856, .564, .027), (.345, .61, .632, .573, .01)], 'glass')
    m.box(-.017, .866, 0, .4, .046, .592, p, .021)
    m.box(.504, .605, 0, .323, .056, .215, 0x402B5B, .026)
    m.box(.561, .624, 0, .206, .077, .147, 'black', .021)
    for z in (-.042, 0, .042):
        m.box(.666, .632, z, .01, .032, .022, 'steel', .004)
    # Recessed pickup liner, tailgate and rear tubular cargo cage.
    m.box(-.501, .62, 0, .444, .028, .55, CARBON, .01)
    for i in range(-4, 5):
        m.box(-.501, .638, i*.054, .37, .014, .013, 0x384153)
    m.box(-.736, .604, 0, .041, .101, .616, p, .01)
    m.box(-.758, .555, 0, .009, .097, .37, 'black')
    m.box(-.764, .558, 0, .013, .029, .142, green)
    m.box(.75, .534, 0, .026, .104, .361, 'black', .011)
    for i in range(-6, 7):
        m.box(.767, .536, i*.024, .009, .073, .012, 'chrome')
    m.rod((.775, .456, -.314), (.775, .456, .314), .024, 'steel')
    m.rod((-.774, .447, -.307), (-.774, .447, .307), .024, 'steel')
    m.rod((-.205, .903, -.279), (-.205, .903, .279), .017, 'black')
    for i in range(-2, 3):
        spot(m, -.161, .928, i*.098, .044)
        m.rod((-.206, .903, i*.098), (-.164, .926, i*.098), .012, 'black')
    for s in SIDES:
        m.rod((-.598, .63, s*.245), (-.205, .903, s*.245), .017, 'black')
        m.rod((-.26, .621, s*.245), (-.205, .903, s*.245), .017, 'black')
        m.box(-.493, .632, s*.298, .453, .054, .069, p, .013)
        m.beam((-.243, .61, .277*s), (-.18, .865, .277*s), .06, .062, p, .009)
        m.beam((.317, .61, .274*s), (.15, .852, .274*s), .039, .057, p, .007)
        m.box(-.105, .735, s*.283, .021, .24, .022, 'black')
        m.rod((.227, .657, s*.282), (.236, .681, s*.353), .011, CARBON)
        m.box(.222, .68, s*.372, .05, .07, .069, 'black', .012)
        m.box(.195, .68, s*.372, .009, .055, .05, 'chrome')
        # Angular two-layer lightning livery, contrasting number plate.
        m.profile([(-.68, .589), (-.277, .472), (-.368, .547), (.012, .456),
                   (-.382, .605), (-.337, .543)], .332*s, .008, green)
        for j in range(3):
            x = .191+j*.044
            m.profile([(x, .48), (x+.024, .48), (x+.067, .584), (x+.043, .584)],
                      s*.331, .008, gold if j == 0 else green)
        m.box(.048, .532, s*.333, .207, .139, .014, 'black', .006)
        m.text('84', .048, .532, s*.342, .099, ICE, s)
        m.box(-.114, .585, s*.332, .073, .016, .013, 'chrome')
        m.box(-.758, .554, s*.244, .018, .095, .072, 'red', .008)
        spot(m, .742, .531, s*.242, .046)
        # Live axles, tie rods, coil springs and braced lower rails.
        m.rod((-.65, .432, s*.218), (.7, .432, s*.218), .025, CARBON)
        m.rod((-.178, .303, s*.218), (.18, .303, s*.218), .017, 'black')
        m.cyl(-.652, .371, s*.216, .033, .274, 'chrome', 'x')
        m.cyl(-.792, .371, s*.216, .024, .008, 'black', 'x')
        for end in SIDES:
            x = end*.49
            m.rod((end*.057, .301, s*.214), (x, .225, s*.287), .016, green, 8)
            m.rod((end*.181, .302, s*.214), (x, .432, s*.215), .016, CARBON, 8)
            m.rod((end*.181, .302, s*.214), (0, .429, s*.215), .016, CARBON, 8)
            m.cyl(x, .226, s*.038, .06, .076, 'black', 'z', 12)
            for off in (-.049, .049):
                m.rod((x+off, .221, .289*s), (x+off, .448, .289*s), .016, 'chrome', 8)
                m.cyl(x+off, .38, s*.289, .024, .13, green, n=10)
                for j in range(5):
                    m.cyl(x+off, .305+j*.025, s*.289, .027, .009, 'black', n=10)
            m.box(x, .486, .364*s, .375, .053, .125, CARBON, .021)
            m.box(x, .515, .36*s, .303, .014, .121, green, .006)


def dakar(m):
    """Rally-raid support truck, sloped Kamm tail and roof-mounted spare."""
    p, white, red = m.primary, m.secondary, m.accent
    m.chassis(-.868, .865, .744, .398, CARBON)
    # Straight windscreen band, angled fascia and two-piece underguard.
    m.loft([(.212, .386, .895, .735, .029), (.708, .386, .895, .735, .038),
            (.83, .382, .619, .731, .035), (.865, .394, .56, .698, .034)], p)
    m.box(.476, .908, 0, .571, .058, .755, white, .021)
    m.box(.71, .758, 0, .148, .29, .669, 'glass', .011, (0, 0, .406))
    m.box(.743, .895, 0, .131, .036, .714, red, .008)
    m.box(.478, .958, 0, .287, .08, .351, p, .02)
    m.box(.624, .968, 0, .016, .052, .296, 'black', .007)
    m.box(.861, .501, 0, .043, .174, .436, 'black', .014)
    for j in range(5):
        m.box(.886, .437+j*.03, 0, .009, .008, .411, 'steel')
    m.box(.88, .358, 0, .103, .076, .755, CARBON, .022)
    m.box(.839, .293, 0, .185, .035, .474, 'steel', rot=(0, 0, .46))
    m.rod((.935, .407, -.323), (.935, .407, .323), .017, 'chrome')
    for z in (-.245, -.145, .145, .245):
        spot(m, .78, .936, z, .042)
    # Sloped tail and spares.
    m.loft([(-.861, .39, .58, .718, .027), (-.598, .39, .87, .718, .034),
            (-.48, .39, .892, .718, .034), (.116, .39, .892, .718, .034)], p)
    m.box(-.174, .892, 0, .568, .024, .633, CARBON, .011)
    m.cyl(-.207, .951, 0, .169, .105, 'black', 'y', 24)
    m.cyl(-.207, 1.005, 0, .102, .012, 'steel', 'y', 20)
    m.ring(-.207, 1.003, 0, .138, .008, 0x394451, axis='y')
    for i in range(8):
        a = tau*i/8
        m.cyl(-.207+.066*sin(a), 1.013, .066*cos(a), .02, .009, 'black', n=8)
    for s in SIDES:
        m.box(-.207, 1.027, 0, .416, .012, .027, red, rot=(0, s*.64, 0))
        for e in SIDES:
            m.beam((-.207+e*.164, 1.024, -s*e*.123), (-.207+e*.21, .899, -s*e*.155),
                   .011, .032, red)
        m.cyl(.18, .741, .32*s, .029, .678, 'steel')
        m.cyl(.18, .671, .32*s, .041, .392, 'black')
        for y in (.501, .804, 1.04):
            m.cyl(.18, y, .32*s, .044, .027, 'chrome')
        m.cyl(.18, 1.081, .32*s, .023, .005, CARBON)
        m.profile([(.27, .619), (.795, .619), (.692, .861), (.27, .861)], s*.37, .014, 'glass')
        m.box(.374, .743, s*.38, .021, .244, .012, CARBON)
        m.rod((.851, .624, .14*s), (.82, .710, .17*s), .007, 'black', 7)
        m.rod((.82, .710, .04*s), (.812, .73, .30*s), .008, 'black', 7)
        m.rod((.691, .716, s*.36), (.744, .717, s*.414), .009, 'black')
        m.box(.745, .738, s*.431, .045, .146, .068, 'black', .009)
        m.box(.72, .738, s*.431, .009, .122, .057, 'steel')
        m.box(.492, .503, s*.371, .434, .173, .014, white, .006)
        m.text('507', .493, .507, s*.381, .126, CARBON, s)
        for i, paint in enumerate((white, red, CARBON)):
            x = -.68+.11*i
            m.profile([(x, .413), (x+.11, .413), (x+.42, .842), (x+.31, .842)],
                      s*.362, .012, paint)
        m.text('RAID', -.145, .543, .374*s, .093, white, s)
        m.box(-.135, .457, .368*s, .367, .022, .009, red)
        for i in range(6):
            m.box(-.602+i*.033, .719, s*.374, .016, .142, .009, 'black', rot=(0, 0, -.37))
        for j in range(3):
            m.box(-.867, .447+.042*j, s*.283, .015, .028, .108, 'red' if j else 'amber')
        m.box(.867, .498, s*.282, .041, .158, .108, 'black', .014)
        for y in (.462, .527):
            spot(m, .882, y, s*.286, .031)
        m.ring(.919, .329, .261*s, .035, .009, red, 'x', 12, 5)
        for x in (-.52, .54):
            m.box(x-.203, .225, .354*s, .018, .232, .163, CARBON, rot=(0, 0, -.12))
            m.box(x-.21, .145, .355*s, .024, .031, .165, red, rot=(0, 0, -.12))
            m.box(x, .391, .385*s, .415, .032, .119, 'black', .011)
    # Ladder mounted against the sloped back.
    for z in (-.113, .113):
        m.rod((-.895, .38, z), (-.895, .609, z), .011, 'steel')
        m.rod((-.895, .609, z), (-.599, .918, z), .011, 'steel')
    for i in range(6):
        x = -.896+max(0, i-2)*.084
        m.rod((x, .426+i*.089, -.122), (x, .426+i*.089, .122), .009, 'chrome')


def formula(m):
    """Open-wheel ground-effect chassis with sidepods, a halo and a multi-plane wing."""
    p, black, yellow = m.primary, m.secondary, m.accent
    m.loft([(-.638, .053, .085, .401, .01), (-.328, .046, .076, .681, .009),
            (.267, .046, .076, .674, .009), (.408, .052, .084, .22, .008)], black)
    m.loft([(-.675, .093, .148, .107, .023), (-.454, .071, .196, .187, .035),
            (-.195, .078, .26, .276, .049), (.093, .064, .264, .249, .039),
            (.296, .082, .241, .199, .025), (.605, .118, .18, .156, .023),
            (.815, .086, .119, .099, .014)], p)
    # Cockpit well and driver's helmet with dark visor, stripe and air scoop.
    m.ball(-.037, .25, 0, .17, .037, .119, CARBON, n=20)
    m.ball(-.084, .303, 0, .071, .076, .07, yellow, n=20, rings=12)
    m.ball(-.061, .315, 0, .066, .033, .073, 'glass', n=20)
    m.box(-.087, .378, 0, .058, .009, .019, black, .004)
    m.loft([(-.612, .128, .2, .083, .02), (-.327, .163, .355, .147, .021),
            (-.22, .167, .415, .195, .029), (-.17, .231, .408, .161, .025)], p)
    m.box(-.159, .382, 0, .025, .054, .103, 'black', .012)
    m.box(-.199, .421, 0, .072, .013, .124, 'lamp', .005)
    m.profile([(-.585, .207), (-.217, .414), (-.335, .258)], 0, .013, ICE)
    m.cyl(-.641, .195, 0, .033, .121, 'steel', 'x')
    m.cyl(-.706, .195, 0, .028, .013, 'black', 'x')
    m.box(-.708, .135, 0, .025, .052, .067, 'red', .006)
    # A round bent halo, tied back into the monocoque.
    last = None
    for i in range(17):
        a = pi*(i/16-.5)
        pt = (-.044+.15*cos(a), .361-.008*cos(a), .109*sin(a))
        if last:
            m.rod(last, pt, .013, CARBON, n=9)
        last = pt
    m.beam((.092, .256, 0), (.104, .353, 0), .016, .018, CARBON)
    # Curved wings with stepped flaps and side fences.
    for j in range(3):
        m.box(.827-j*.047, .055+j*.027, 0, .079, .013, .832, ICE if j == 1 else p,
              .004, (0, 0, -.193-j*.098))
    for j in range(2):
        m.box(-.69-.048*j, .319+j*.052, 0, .145, .023, .615, p if j else black,
              .009, (0, 0, -.24))
    m.box(-.682, .204, 0, .088, .018, .428, CARBON, .006, (0, 0, -.24))
    for s in SIDES:
        # Curved sidepod shoulders taper into the gearbox.
        for xx, size in ((-.24, .214), (.047, .257)):
            m.box(xx, .136, s*.191, size, .119, .19, p, .047)
        m.profile([(-.331, .085), (.232, .085), (.212, .213), (.113, .239),
                   (-.258, .168)], s*.195, .189, p)
        m.profile([(-.316, .081), (.227, .081), (.222, .135), (-.288, .114)],
                  s*.295, .018, ICE)
        m.text('07', .119, .174, .294*s, .075, ICE, s)
        m.box(.232, .156, s*.201, .018, .091, .135, 'black', .008, (0, 0, .143))
        m.box(.242, .215, s*.202, .069, .016, .177, p, .007)
        m.box(-.024, .055, s*.343, .606, .028, .024, black, .009)
        for j in range(4):
            m.box(-.18+.041*j, .148+j*.005, s*.294, .017, .044, .011, CARBON, rot=(0, 0, -.35))
        m.rod((-.044, .361, s*.109), (-.18, .26, s*.119), .015, black)
        m.rod((.165, .217, s*.09), (.161, .263, s*.227), .007, black)
        m.box(.162, .271, s*.229, .046, .031, .078, yellow, .012)
        m.box(.139, .27, s*.229, .004, .017, .062, 'chrome')
        m.profile([(.663, .033), (.873, .033), (.866, .09), (.717, .148), (.669, .141)],
                  s*.422, .014, black)
        m.profile([(-.814, .209), (-.594, .251), (-.577, .396), (-.796, .41)],
                  s*.309, .019, p)
        m.text('07', -.697, .318, s*.322, .083, yellow, s)
        m.beam((-.524, .122, s*.065), (-.683, .325, s*.065), .031, .019, black, .005)
        for x, span, y in ((.5, .36, .118), (-.48, .38, .128)):
            for j in (-1, 1):
                for h in (.09, .165):
                    m.rod((x+j*.128, h, s*.067), (x, y+.36*(h-y), s*span*.91), .009, 'black', 7)
            m.rod((x-.06, .204, 0), (x, y, s*span*.90), .01, 'chrome', 8)
        for i in range(3):
            m.box(-.594, .084, s*(.084+i*.048), .188, .061, .01, 'black', rot=(0, 0, -.2))
        # Vented brake rotors, inboard calipers and carbon brake ducts.
        for x, radius, offset, z in ((.5, .074, .118, .297), (-.48, .078, .128, .309)):
            m.cyl(x, offset, s*z, radius, .015, 'steel', 'z', 20)
            m.ring(x, offset, s*(z-.008), .046, .005, 'black', 'z', 14, 5)
            for j in range(8):
                a = j*tau/8
                m.cyl(x+.058*cos(a), offset+.058*sin(a), s*(z-.008), .006, .002,
                      'black', 'z', 5)
            m.box(x-.05, offset, s*(z-.014), .034, .074, .023, yellow, .009)
            m.box(x+.04, offset, s*(z-.019), .063, .062, .046, CARBON, .014)
            m.box(x+.072, offset, s*(z-.019), .003, .04, .027, 'black')
        m.rod((.665, .162, s*.049), (.325, .237, s*.065), .009, yellow, 8)
    m.box(.496, .207, 0, .173, .005, .038, ICE, rot=(0, 0, -.196))


def build(m):
    {'formula_racer': formula, 'dakar_truck': dakar, 'monster_truck': monster}[m.key](m)
