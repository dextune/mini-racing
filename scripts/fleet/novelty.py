"""Bespoke promotion, transport and expedition miniatures."""

from math import cos, pi, sin, sqrt


SIDES = (-1, 1)
CREAM = 0xFFF0C8
INK = 0x182535


def _pipe(m, path, radius, color, n=8):
    for a, b in zip(path, path[1:]):
        m.rod(a, b, radius, color, n)


def _light(m, x, y, z, r, lens='lamp', facing=1, rim='chrome'):
    """Raised, stepped lamp with a recessed reflector and convex lens."""
    m.cyl(x, y, z, r, .034, rim, 'x', 14)
    m.cyl(x + .018*facing, y, z, r*.84, .008, 'black', 'x', 14)
    m.cyl(x + .023*facing, y, z, r*.72, .01, lens, 'x', 14)


def _skirt(m, rear, front, width, top, paint, sill=.115, arch=None):
    """Body sides with wheel openings cut on the vehicle's actual axle centers."""
    wheels = sorted((w for w in m.spec['wheels'] if w['z'] > 0), key=lambda w: w['x'])
    contour = [(rear, sill)]
    for w in wheels:
        r, x, y = w['r']+.022, w['x'], w['y']
        path = [(x-r*cos(i*pi/12), y+r*sin(i*pi/12)) for i in range(13)]
        contour.extend([(x-r, sill), *path, (x+r, sill)])
        if arch:
            for s in SIDES:
                _pipe(m, [(u, v, s*width/2) for u, v in path], .008, arch, 6)
    contour.extend([(front, sill), (front, top), (rear, top)])
    m.profile(contour, 0, width, paint)
    m.box((rear+front)/2, .182, 0, front-rear-.02, .164, width-.285, 'black', .032)


def _seat(m, x, y, z, w, fabric, piping):
    """Two-piece vinyl upholstery with piping and vertical pleats."""
    m.box(x, y, z, .207, .063, w, fabric, .021)
    m.box(x-.091, y+.093, z, .055, .226, w, fabric, .022, (0, 0, .13))
    m.rod((x+.098, y+.014, z-w*.45), (x+.098, y+.014, z+w*.45), .006, piping)
    m.rod((x-.105, y+.202, z-w*.42), (x-.105, y+.202, z+w*.42), .006, piping)
    for i in range(-2, 3):
        a = z+i*w*.15
        m.rod((x-.056, y+.042, a), (x-.074, y+.17, a), .005, piping, 6)


def _steering(m, x, y, z):
    m.rod((x+.075, y-.185, z), (x, y, z), .014, 'steel')
    m.ring(x, y, z, .07, .008, 'black', 'y', rot=(0, 0, .4))
    m.cyl(x, y, z, .021, .03, 'chrome', rot=(0, 0, .4))
    for a in (0, 2*pi/3, 4*pi/3):
        m.rod((x, y, z), (x+.065*cos(a), y+.027*cos(a), z+.07*sin(a)), .005, 'steel', 6)


def _front_sign(m, x, y, z, message, cell, color):
    """Tiny destination plates on the front face, read from +X."""
    glyphs = {'2': (7, 1, 7, 4, 7), '4': (5, 5, 7, 1, 1), 'T': (7, 2, 2, 2, 2),
              'A': (2, 5, 7, 5, 5), 'X': (5, 5, 2, 5, 5), 'I': (7, 2, 2, 2, 7)}
    for i, char in enumerate(message):
        for row, bits in enumerate(glyphs[char]):
            for col in range(3):
                if bits & (4 >> col):
                    u = (len(message)*2 - i*4 - 1 - col) * (1 if x > 0 else -1)
                    m.box(x, y+(2-row)*cell, z+u*cell, .004, cell*.94, cell*.94, color)


def _capsule(m, y, z, half_length, radius, cap, color, segments=24):
    """Continuous longitudinal surface with elliptical caps, no intersection seams."""
    rings = []
    for end in SIDES:
        for i in range(6):
            a = pi/10 * (i-5 if end < 0 else i)
            x = half_length*end + cap*sin(a)
            nx, nr = sin(a)/cap, cos(a)/radius
            length = sqrt(nx*nx+nr*nr)
            ring = []
            for j in range(segments):
                b = 2*pi*j/segments
                pos = x, y+radius*cos(a)*cos(b), z+radius*cos(a)*sin(b)
                normal = nx/length, nr*cos(b)/length, nr*sin(b)/length
                ring.append((pos, normal))
            rings.append(ring)
    for start, finish in zip(rings, rings[1:]):
        for i in range(segments):
            face = [start[i-1], start[i], finish[i], finish[i-1]]
            if start is rings[0]:
                face.pop(0)
            if finish is rings[-1]:
                face.pop()
            vertices, normals = zip(*face)
            m.face(vertices, color, normals)


def _hotdog(m):
    crust, frank, mustard = 0xF3A034, 0xCF3E21, 0xFFDD1D
    _skirt(m, -.803, .803, .709, .305, m.trim, arch=mustard)
    m.box(0, .31, 0, 1.66, .102, .69, frank, .039)
    _capsule(m, .543, 0, .73, .209, .221, frank, 32)
    for s in SIDES:
        m.cyl(s*.947, .543, 0, .048, .033, m.primary, 'x', 12)
        m.box(s*.808, .164, 0, .074, .065, .72, 'chrome', .024)
        m.box(s*.846, .164, 0, .01, .026, .184, CREAM, .004)
        # Crust and pale crumb, toast marks and sesame seeds.
        _capsule(m, .426, s*.216, .612, .165, .209, crust, 28)
        _capsule(m, .475, s*.171, .624, .137, .135, 0xFFD286)
        for i in range(16):
            a = .73 + .45*sin(5*i)
            m.ball(-.585+.078*i, .426+.164*cos(a), s*(.216+.164*sin(a)),
                   .021, .008, .009, CREAM, 6, 3, (0, .24*s, .46*cos(3*i)))
        # Thin red diner plaques with bright cream lettering.
        m.box(0, .403, s*.378, .611, .154, .026, mustard, .012)
        m.box(0, .403, s*.392, .589, .133, .012, 0xA51C17, .005)
        m.text('HOT DOG', 0, .403, s*.399, .084, CREAM, s)
        m.box(0, .179, s*.359, .693, .036, .026, 'chrome', .009)
        for t in SIDES:
            _light(m, t*.829, .321, s*.217, .066, 'lamp' if t > 0 else 'red', t)
            _light(m, t*.812, .237, s*.258, .024, 'amber', t)
    # A continuous condiment ribbon follows the curved casing around the canopy.
    for start, end, cycles in [(-.766, -.05, 3), (.504, .781, 1)]:
        path = []
        for i in range(cycles*12 + 1):
            t = i/(cycles*12)
            z = .104*sin(t*cycles*2*pi)
            x = start+(end-start)*t
            y = .543+sqrt(.209**2-z*z-max(0, abs(x)-.73)**2)
            path.append((x, y, z))
        _pipe(m, path, .024, mustard)
        for p in path:
            m.ball(*p, .024, .024, .024, mustard, 6, 3)
    m.cyl(.226, .629, 0, .194, .07, INK, n=22)
    m.ball(.226, .669, 0, .298, .223, .227, 'glass', 24, 14)
    for y, color in ((.667, 'chrome'), (.641, m.trim)):
        _pipe(m, [(.226+.298*cos(i*pi/16), y, .227*sin(i*pi/16)) for i in range(33)],
              .012, color, 6)
    for x in (.113, .339):
        k = sqrt(1-((x-.226)/.298)**2)
        _pipe(m, [(x, .669+.223*k*sin(i*pi/16), .227*k*cos(i*pi/16))
                  for i in range(17)], .009, mustard, 6)
    m.ball(.194, .867, 0, .143, .035, .146, frank, 14)
    for s in SIDES:
        m.rod((.36, .633, s*.163), (.364, .675, s*.299), .012, 'chrome')
        m.ball(.364, .68, s*.306, .033, .039, .053, mustard)


def _ice(m):
    # Separate hopper, open operator's platform and side water reservoir.
    blue, ice = m.primary, 0x9CE7FB
    _skirt(m, -.632, .726, .765, .34, blue, arch=INK)
    m.loft([(-.234, .338, .65, .74, .035), (-.172, .332, .739, .772, .045),
            (.61, .333, .739, .772, .045), (.732, .346, .668, .724, .037)], m.secondary)
    m.box(.218, .744, 0, .79, .028, .68, blue, .012)
    for i in range(6):
        m.box(-.097+i*.125, .762, 0, .034, .015, .58, ice, .006)
    m.box(.737, .344, 0, .074, .095, .79, INK, .025)
    m.box(.744, .509, 0, .035, .129, .343, INK, .016)
    for i in range(4):
        m.box(.763, .467+.026*i, 0, .012, .011, .312, 'steel')
    for s in SIDES:
        _light(m, .736, .522, s*.268, .061)
        _light(m, -.635, .313, s*.306, .032, 'red', -1)
        m.box(.22, .398, s*.388, .814, .045, .012, blue)
        m.profile([(-.143, .424), (.06, .653), (.193, .424)], s*.389, .01, ice)
        m.profile([(-.165, .424), (-.015, .559), (.114, .424)], s*.394, .01, blue)
        m.text('ICE 09', .387, .558, s*.389, .086, INK, s)
        m.box(-.416, .343, s*.35, .443, .022, .067, 'steel', .008)
        m.box(.007, .188, s*.383, .43, .037, .027, ice, .006)
        for x in (-.164, .13, .598):
            m.box(x, .675, s*.388, .046, .045, .018, 'steel', .005)
            m.box(x, .675, s*.402, .03, .014, .016, 'chrome')
    m.box(-.422, .35, 0, .425, .042, .667, INK, .015)
    m.box(-.484, .416, .139, .215, .109, .234, blue, .016)
    _seat(m, -.485, .496, .139, .263, INK, 'steel')
    _steering(m, -.281, .631, .141)
    for i in range(3):
        x = -.35-.038*i
        m.rod((x, .37, .311), (x+.018, .56, .311), .007, 'steel')
        m.ball(x+.018, .56, .311, .017, .017, .017, [m.accent, INK, ice][i])
    m.cyl(-.442, .52, -.188, .146, .314, blue, 'x', 20)
    for x in (-.59, -.282):
        m.ball(x, .52, -.188, .062, .146, .146, blue, 12, 8)
    for x in (-.528, -.356):
        m.cyl(x, .52, -.188, .152, .031, 'steel', 'x', 20)
    m.cyl(-.431, .678, -.187, .053, .04, INK)
    m.cyl(-.431, .705, -.187, .061, .022, m.accent)
    _pipe(m, [(-.622, .483, -.188), (-.703, .469, -.188), (-.734, .144, -.188)], .023, 'black')
    # Outboard edger and the trailing water/squeegee carriage.
    m.beam((-.081, .201, .32), (-.191, .145, .496), .051, .048, 'steel')
    m.cyl(-.191, .134, .496, .061, .078, INK)
    with m.part('SweeperBrush', (-.191, .076, .496)):
        m.cyl(-.191, .082, .496, .11, .04, blue, n=20)
        for i in range(20):
            a = i*pi/10
            m.rod((-.191+.086*cos(a), .069, .496+.086*sin(a)),
                  (-.191+.113*cos(a), .014, .496+.113*sin(a)), .015,
                  INK if i%4 else ice, 6)
    m.box(-.76, .089, 0, .222, .13, .837, blue, .026)
    m.box(-.869, .056, 0, .034, .08, .852, INK, .009)
    m.cyl(-.887, .073, 0, .016, .844, 'chrome', 'z')
    for s in SIDES:
        m.beam((-.535, .283, s*.251), (-.802, .127, s*.251), .041, .031, 'steel', .006)
        m.rod((-.562, .33, s*.201), (-.745, .153, s*.201), .014, 'chrome')
        m.box(-.78, .162, s*.251, .107, .049, .075, INK, .013)
        m.box(-.656, .265, s*.252, .035, .066, .042, 'steel')


def _taxi(m):
    teal, lemon, pink = m.primary, m.secondary, m.accent
    m.box(-.078, .151, 0, .869, .08, .439, INK, .021)
    m.box(-.154, .211, 0, .663, .073, .492, teal, .018)
    m.box(-.353, .317, 0, .482, .122, .655, teal, .032)
    m.box(-.559, .424, 0, .069, .217, .657, lemon, .022)
    m.box(-.559, .509, 0, .079, .034, .659, pink, .01)
    _seat(m, -.406, .407, 0, .541, 0xA91A56, 0xFFA3BB)
    m.box(.079, .284, 0, .155, .178, .23, INK, .02)
    _seat(m, .069, .381, 0, .277, 0x353149, lemon)
    # Single motorcycle fork, curved mudguard and handlebar.
    for s in SIDES:
        m.rod((.42, .111, s*.057), (.333, .508, s*.069), .016, 'chrome')
        m.rod((.42, .111, s*.057), (.387, .244, s*.061), .021, INK)
        m.rod((.316, .528, 0), (.228, .58, s*.159), .013, 'chrome')
        m.rod((.228, .58, s*.159), (.208, .58, s*.231), .016, INK)
    m.profile([(.276, .176), (.312, .229), (.404, .264), (.526, .243),
               (.569, .189), (.513, .22), (.402, .231), (.337, .208)], 0, .139, lemon)
    m.loft([(.274, .25, .531, .486, .051), (.393, .257, .542, .553, .066),
            (.537, .319, .51, .406, .07), (.582, .377, .47, .23, .04)], teal)
    m.box(.443, .645, 0, .041, .319, .502, lemon, .017, (0, 0, .301))
    m.box(.461, .646, 0, .02, .278, .454, 'glass', .009, (0, 0, .301))
    m.box(.425, .639, 0, .02, .278, .454, 'glass', .009, (0, 0, .301))
    m.rod((.51, .54, .172), (.46, .72, -.145), .006, INK)
    m.rod((.371, .581, -.174), (.371, .581, .174), .012, INK)
    _light(m, .586, .411, 0, .075)
    for y in (.329, .356):
        m.box(.541, y, 0, .016, .014, .259, 'chrome', .005)
    # Open passenger area with twin grab loops and chrome handrails.
    for s in SIDES:
        m.box(-.068, .135, s*.257, .407, .036, .114, 'steel', .009)
        for i in range(4):
            m.box(-.068, .154, s*(.22+.022*i), .376, .009, .01, INK)
        m.box(-.353, .312, s*.328, .43, .047, .012, lemon, .004)
        m.box(-.353, .278, s*.328, .413, .014, .012, pink)
        m.box(-.348, .435, s*.312, .427, .135, .032, teal, .013)
        m.text('TAXI', -.329, .439, s*.33, .076, CREAM, s)
        _pipe(m, [(-.548, .505, s*.306), (-.511, .81, s*.302),
                  (.379, .81, s*.269), (.49, .518, s*.246)], .017, 'chrome')
        m.rod((-.08, .204, s*.272), (-.08, .802, s*.301), .015, 'chrome')
        m.rod((-.508, .51, s*.31), (-.083, .51, s*.31), .014, lemon)
        m.rod((-.281, .816, s*.229), (-.281, .746, s*.229), .009, lemon)
        m.ring(-.281, .705, s*.229, .042, .008, pink)
        m.rod((.464, .58, s*.251), (.435, .641, s*.339), .009, 'chrome')
        m.ball(.435, .645, s*.34, .026, .044, .038, 'chrome')
        _light(m, .503, .396, s*.197, .034, 'amber')
        _light(m, -.596, .408, s*.243, .043, 'red', -1)
        _light(m, -.596, .341, s*.243, .024, 'amber', -1)
    m.box(-.573, .247, 0, .077, .063, .67, 'chrome', .018)
    m.box(-.6, .398, 0, .014, .079, .187, INK, .006)
    for i in range(3):
        m.box(-.61, .376+.022*i, 0, .009, .007, .16, 'steel')
    m.loft([(-.624, .73, .792, .636, .02), (-.555, .79, .863, .723, .03),
            (.344, .79, .868, .691, .031), (.481, .784, .823, .583, .015)], lemon)
    for s in SIDES:
        m.rod((-.549, .811, s*.361), (.34, .811, s*.347), .012, pink)
        for i in range(9):
            m.ball(-.506+.099*i, .789, s*(.332-.0015*i), .018, .021, .018,
                   [pink, 'lamp', 0x01EFE2][i%3], 8, 5)
    m.box(.245, .899, 0, .117, .093, .254, teal, .017)
    m.box(.303, .902, 0, .009, .07, .223, INK)
    _front_sign(m, .31, .902, 0, 'TAXI', .011, 'lamp')


def _bus(m):
    red, maroon = m.primary, 0x9E1423
    _skirt(m, -.904, .887, .798, .359, maroon, arch=red)
    # Two decks, a half cab, a projecting bonnet and a recessed boarding platform.
    m.box(-.071, .536, 0, 1.336, .44, .797, red, .031)
    m.box(-.822, .52, .11, .177, .46, .537, red, .033)
    m.box(-.896, .539, -.26, .052, .467, .235, red, .016)
    for i in range(4):
        m.box(-.805, .335+i*.063, -.352+i*.066, .172, .047, .086, INK, .009)
        m.box(-.805, .357+i*.063, -.393+i*.066, .17, .009, .012, m.accent)
    m.rod((-.869, .347, -.385), (-.869, .75, -.385), .012, 'chrome')
    m.rod((-.733, .347, -.385), (-.733, .75, -.385), .009, 'chrome')
    m.box(.696, .535, .194, .396, .452, .415, red, .039)
    m.box(.679, .397, -.156, .431, .183, .469, red, .043)
    m.box(.769, .486, -.156, .216, .018, .343, maroon, .007)
    m.box(.603, .612, -.159, .017, .203, .347, 'glass', .008)
    for i in range(7):
        m.box(.644+.032*i, .418, -.395, .013, .076, .009, INK)
    m.box(-.006, .94, 0, 1.827, .461, .812, red, .05)
    m.loft([(-.915, 1.101, 1.155, .737, .024), (-.848, 1.112, 1.218, .815, .047),
            (.829, 1.112, 1.218, .815, .047), (.906, 1.11, 1.155, .737, .02)], red)
    m.box(-.008, .735, 0, 1.842, .041, .823, CREAM, .014)
    m.box(-.004, 1.139, 0, 1.836, .025, .823, maroon, .009)
    m.box(-.004, .849, 0, 1.835, .015, .822, CREAM, .006)
    for s in SIDES:
        for level, y, half_w in [(0, .582, .399), (1, .999, .406)]:
            for i in range(7):
                if not level and s < 0 and i in (0, 6):
                    continue
                x = (i-3)*.246-.007
                m.box(x, y, s*half_w, .222, .242, .02, maroon, .008)
                m.box(x, y, s*(half_w+.009), .204, .224, .016, 'glass', .007)
                m.box(x, y+.061, s*(half_w+.018), .205, .01, .005, 'steel')
                m.box(x, y-.111, s*(half_w+.017), .219, .011, .018, CREAM)
        m.box(-.035, .795, s*.409, 1.225, .107, .021, 0x173D43, .009)
        m.text('24 CITY EXPRESS', -.035, .795, s*.422, .075, CREAM, s)
        m.box(-.001, .202, s*.401, .71, .015, .012, CREAM)
        m.box(-.001, .388, s*.401, 1.37, .017, .011, maroon)
        m.cyl(.05, .321, s*.404, .058, .015, CREAM, 'z', 18)
        m.cyl(.05, .321, s*.415, .036, .01, maroon, 'z', 18)
        m.box(.05, .321, s*.424, .146, .025, .012, 0x173D43)
        _light(m, .891, .304, s*.286, .057)
        _light(m, .878, .373, s*.307, .023, 'amber')
        _light(m, -.906, .272, s*.309, .041, 'red', -1)
        _light(m, -.906, .195, s*.309, .024, 'amber', -1)
        m.rod((.866, .683, s*.37), (.921, .693, s*.463), .01, INK)
        m.box(.921, .671, s*.463, .028, .086, .054, INK, .009)
        for t in SIDES:
            m.box(t*.914-.006, .992, s*.173, .023, .235, .321, maroon, .009)
            m.box(t*.924-.006, .992, s*.173, .019, .216, .296, 'glass', .008)
            m.box(t*.936-.006, 1.04, s*.173, .008, .009, .296, 'steel')
    m.box(.899, .587, .191, .022, .22, .343, 'glass', .01)
    m.rod((.913, .479, .306), (.913, .636, .098), .007, 'steel', 6)
    m.box(-.914, .569, .035, .018, .211, .539, 'glass', .007)
    m.box(-.926, .569, .035, .01, .217, .018, red)
    for s in SIDES:
        m.box(.917*s-.005, .792, 0, .036, .142, .572, INK, .011)
        m.box(.912*s-.005, .154, 0, .075, .074, .812, 'black', .021)
        m.box(.949*s-.005, .163, 0, .014, .013, .736, 'steel', .005)
        m.box(.951*s-.005, .177, 0, .017, .062, .148, m.accent, .006)
    _front_sign(m, .934, .793, .124, '24', .023, 'lamp')
    _front_sign(m, -.942, .793, 0, '24', .023, 'lamp')
    for j in range(3):
        m.box(.934, .83-.035*j, -.102, .005, .014, .197-.021*j, CREAM)
    m.box(.901, .327, -.074, .046, .259, .326, 'chrome', .019)
    m.box(.927, .331, -.074, .01, .232, .298, INK)
    for i in range(12):
        m.box(.936, .331, -.21+.0246*i, .011, .223, .008, 'steel')
    m.box(.944, .363, -.074, .016, .037, .151, maroon, .005)
    for i in range(3):
        m.box(-.65+.61*i, 1.227, 0, .173, .04, .289, maroon, .018)
        m.box(-.65+.61*i, 1.245, 0, .144, .012, .261, red, .005)


def _hearse(m):
    black, chrome = 0x1D2030, 'chrome'
    _skirt(m, -.943, .918, .73, .326, black, arch=chrome)
    m.loft([(-.952, .301, .395, .691, .025), (-.833, .285, .442, .748, .041),
            (.319, .286, .441, .746, .039), (.834, .285, .397, .742, .031),
            (.928, .292, .369, .666, .023)], black)
    # High-roof coachworks, smoked glass and extended, sloping windscreen.
    m.loft([(-.916, .403, .649, .643, .021), (-.85, .398, .714, .672, .033),
            (.095, .409, .695, .659, .026), (.307, .422, .463, .642, .013)], 'glass')
    m.loft([(-.913, .641, .686, .681, .018), (-.835, .675, .751, .714, .024),
            (.068, .667, .72, .709, .025), (.146, .654, .691, .655, .013)], black)
    for s in SIDES:
        _pipe(m, [(-.925, .416, s*.345), (-.857, .68, s*.339), (.115, .666, s*.339),
                  (.308, .433, s*.331)], .014, chrome)
        for x in (-.852, -.227):
            m.box(x, .548, s*.331, .047, .263, .024, black, .008)
            m.box(x+.023, .548, s*.346, .008, .254, .009, chrome)
        # Pleated violet curtains cinched below a scalloped valance.
        for j in range(15):
            x = -.824+.039*j
            h = .033+.065*abs(cos(j*pi/7))
            m.box(x, .669-h/2, s*.339, .041, h, .015,
                  0x68417F if j%2 else 0x472958, .007)
            m.box(x, .669-h, s*.341, .041, .009, .014, 'gold')
        m.box(-.553, .538, s*.343, .316, .252, .026, black, .012)
        landau = [(-.679, .478), (-.633, .526), (-.54, .535), (-.485, .584), (-.439, .591)]
        _pipe(m, [(x, y, s*.366) for x, y in landau], .012, chrome)
        for x, y in (landau[0], landau[2], landau[-1]):
            m.cyl(x, y, s*.366, .021, .024, chrome, 'z', 12)
            m.cyl(x, y, s*.38, .011, .009, 'gold', 'z', 10)
        m.box(-.267, .442, s*.344, 1.266, .012, .019, chrome)
        m.box(.005, .346, s*.374, 1.681, .013, .014, chrome)
        m.box(.005, .367, s*.375, 1.59, .005, .008, 0xAF965A)
        m.box(0, .149, s*.373, .778, .035, .051, chrome, .009)
        for x in (-.75, -.146):
            m.box(x, .397, s*.376, .096, .013, .02, chrome, .005)
        for x in (-.217, .303):
            m.box(x, .251, s*.367, .006, .197, .006, 'black')
        m.rod((.229, .448, s*.327), (.219, .486, s*.391), .009, chrome)
        m.ball(.212, .494, s*.401, .023, .027, .051, black)
        # Swept rear fins, slim tail lamps and paired round headlights.
        m.profile([(-.963, .319), (-.75, .317), (-.58, .4), (-.947, .476)], s*.328, .073, black)
        m.rod((-.948, .475, s*.328), (-.575, .403, s*.328), .008, chrome, 8)
        m.box(-.953, .324, s*.323, .034, .232, .051, chrome, .013)
        m.box(-.972, .323, s*.323, .013, .203, .034, 'red', .005)
        m.box(.914, .286, s*.247, .06, .139, .208, black, .027)
        for z in (.198, .294):
            _light(m, .943, .293, z*s, .05)
        m.box(.953, .225, s*.246, .014, .014, .128, 'amber')
        m.rod((.328, .443, s*.129), (.895, .392, s*.129), .008, chrome, 6)
        m.box(-.009+.943*s, .173, 0, .084, .067, .77, chrome, .022)
        m.box(-.011+.982*s, .174, 0, .016, .02, .713, 'black')
        m.box(-.01+.988*s, .174, 0, .018, .071, .185, CREAM, .008)
    m.box(-.924, .531, 0, .028, .21, .549, chrome, .011)
    m.box(-.939, .531, 0, .012, .187, .518, 'glass', .005)
    m.box(-.956, .36, 0, .019, .017, .482, chrome, .004)
    m.box(-.968, .328, 0, .026, .027, .107, chrome, .011)
    m.box(.928, .302, 0, .069, .231, .298, chrome, .023)
    m.box(.966, .305, 0, .018, .21, .265, 'black', .008)
    for i in range(14):
        m.box(.976, .305, -.119+i*.0183, .01, .205, .007, chrome)
    m.cyl(.876, .424, 0, .014, .075, chrome)
    m.ring(.876, .474, 0, .028, .005, 'gold', 'x', 14)
    m.rod((.876, .446, 0), (.876, .485, 0), .006, chrome)


def _duck(m):
    blue, yellow, coral = m.secondary, m.primary, 0xEF5031
    # Flared bow, a narrow keel below the axles and a white rubbing strake.
    m.loft([(-.819, .244, .364, .5, .058), (-.714, .128, .349, .506, .081),
            (.573, .128, .337, .502, .065), (.912, .406, .469, .197, .02)], blue)
    hull = [(-.844, .302, .509, .756, .032), (-.709, .301, .509, .835, .037),
            (.568, .308, .51, .843, .032), (.826, .357, .553, .632, .025),
            (1.047, .539, .613, .065, .01)]
    m.loft(hull, yellow)
    for dy, color in [(0, CREAM), (-.033, blue)]:
        m.loft([(x, h-.004+dy, h+.033+dy, w+.013, .009) for x, _, h, w, _ in hull], color)
    m.box(-.139, .527, 0, 1.338, .028, .753, 0xAD613A, .01)
    # Open-air tour deck, individual benches, navigation lights and pilothouse.
    for i in range(3):
        x = -.592+i*.305
        m.box(x, .571, 0, .143, .104, .603, blue, .017)
        m.box(x, .624, 0, .174, .041, .625, CREAM, .012)
        m.box(x-.077, .681, 0, .039, .163, .62, blue, .014, (0, 0, .13))
        m.rod((x-.086, .761, -.294), (x-.086, .761, .294), .013, CREAM)
    m.box(.358, .595, 0, .145, .143, .606, yellow, .021)
    m.box(.374, .687, 0, .117, .071, .549, INK, .019)
    _steering(m, .268, .735, -.16)
    m.box(.409, .811, 0, .032, .24, .675, 'glass', .015, (0, 0, .237))
    m.rod((.449, .695, 0), (.39, .934, 0), .012, CREAM)
    m.box(.594, .544, 0, .242, .049, .362, INK, .018)
    for i in range(6):
        m.box(.493+.038*i, .571, 0, .015, .021, .321, blue)
    for s in SIDES:
        for x in (-.742, -.195, .392):
            m.rod((x+.028, .518, s*.369), (x, .957, s*.338), .012, 'chrome')
        m.rod((-.771, .667, s*.365), (.431, .667, s*.365), .013, 'steel')
        m.box(-.092, .609, s*.371, 1.276, .023, .019, CREAM, .007)
        _light(m, .802, .488, s*.249, .055, rim=INK)
        _light(m, -.851, .413, s*.266, .037, 'red', -1)
        m.text('DUCK TOURS', .051, .414, s*.424, .091, INK, s)
        m.cyl(.367, .984, s*.31, .029, .056, 'red' if s < 0 else 0x3BDD84)
        m.ring(-.556, .56, s*.432, .114, .028, coral, n=24, k=8)
        for i in range(4):
            a = i*pi/2
            m.box(-.556+.113*cos(a), .56+.113*sin(a), s*.432, .058, .055, .061,
                  CREAM, .013, (0, 0, a))
        # Alternating red canvas and cream gores on a shallow gable.
        for i in range(11):
            x = -.754+.117*i
            color = coral if i%2 == 0 else CREAM
            m.box(x, .982, s*.208, .117, .035, .431, color, rot=(s*.185, 0, 0))
            m.box(x, .914, s*.416, .117, .064, .025, color, .008)
    m.rod((-.742, .526, 0), (-.773, 1.197, 0), .011, 'chrome')
    m.profile([(-.769, 1.181), (-.978, 1.143), (-.769, 1.064)], 0, .009, yellow)
    m.cyl(-.825, .256, 0, .054, .143, 'steel', 'x')
    with m.part('Propeller', (-.903, .256, 0)):
        m.cyl(-.903, .256, 0, .051, .091, 'gold', 'x')
        for i in range(3):
            a = i*2*pi/3
            m.ball(-.903, .256+.098*cos(a), .098*sin(a), .022, .087, .046,
                   'gold', 10, 6, (a, 0, 0))


def _dish(m):
    """Thin paraboloid with separate inside, outside, rolled rim and feed tripod."""
    r = .204

    def point(rad, angle, offset=0):
        u, d = rad*cos(angle), .058*(rad/r)**2 + offset
        return .298+.8*d-.6*u, .818+.6*d+.8*u, .189+rad*sin(angle)

    with m.part('RadarDish', (.298, .657, .189)):
        m.cyl(.298, .726, .189, .014, .217, 'chrome')
        m.box(.29, .795, .189, .067, .071, .058, INK, .009)
        m.rod(point(0, 0, -.071), point(0, 0, .023), .042, 'steel')
        for i in range(24):
            a, b = i*pi/12, (i+1)*pi/12
            for j in range(5):
                lo, hi = j*r/5, (j+1)*r/5
                corners = [(lo, a), (hi, a), (hi, b)] + ([(lo, b)] if j else [])
                m.face([point(u, v) for u, v in corners], CREAM if i%4 else 0xFFE2A0)
                m.face([point(u, v, -.007) for u, v in reversed(corners)], 'gold')
            m.rod(point(r, a), point(r, b), .005, 'steel', 6)
            if not i%3:
                m.rod(point(.033, a, -.014), point(r, a, -.008), .005, 'chrome', 6)
            if not i%8:
                m.rod(point(r*.93, a), point(0, a, .16), .004, INK, 6)
        m.rod(point(0, 0, .134), point(0, 0, .181), .022, 'gold', 10, .014)


def _rover(m):
    # Gold thermal blanket, exposed space frame and articulated wishbones.
    m.box(0, .209, 0, 1.192, .128, .459, 'gold', .028)
    m.box(0, .278, 0, 1.229, .026, .484, 'steel', .008)
    for s in SIDES:
        m.box(0, .202, s*.236, .635, .16, .026, m.secondary, .012)
        m.rod((-.521, .136, s*.24), (.539, .136, s*.24), .011, 'chrome')
        m.rod((-.529, .271, s*.253), (.545, .271, s*.253), .01, 'chrome')
        for i in range(8):
            x = -.279+.072*i
            m.rod((x, .144, s*.253), (x+.064, .27, s*.253), .006, CREAM, 6)
        for x in (-.42, .44):
            m.box(x, .321, s*.347, .269, .022, .127, 0xDB7223, .008)
            for d in SIDES:
                m.rod((x+d*.141, .192, s*.192), (x, .136, s*.321), .011, 'steel')
                m.rod((x+d*.106, .312, s*.339), (x+d*.071, .226, s*.211), .008, 'chrome')
                m.beam((x+d*.134, .321, s*.347), (x+d*.188, .252, s*.347),
                       .021, .127, 0xDB7223, .006)
            m.rod((x+.088, .301, s*.228), (x, .149, s*.308), .014, 'gold')
        m.box(-.127, .311, s*.148, .23, .04, .159, INK, .01)
        _seat(m, -.118, .355, s*.148, .213, m.primary, 'steel')
        # Lap bars, head restraints and hand controls.
        m.box(-.224, .583, s*.148, .053, .097, .15, m.primary, .017)
        _pipe(m, [(-.222, .444, s*.261), (-.072, .444, s*.265),
                  (.012, .395, s*.265), (.012, .312, s*.235)], .008, INK)
        m.box(.321, .369, s*.123, .268, .159, .207, 'gold', .023)
        for k in (-1, 1):
            m.box(.321+k*.091, .372, s*.125, .021, .162, .216, 'steel', .008)
        m.box(.526, .339, s*.121, .144, .107, .20, m.primary, .019)
        _light(m, .601, .344, s*.121, .043, rim=INK)
        m.box(-.492, .388, s*.118, .204, .194, .179, m.primary, .012)
        m.box(-.493, .486, s*.119, .222, .024, .199, 'steel', .01)
        m.box(-.601, .392, s*.118, .026, .071, .121, 'gold', .009)
        for i in range(5):
            m.box(-.57+i*.038, .392, s*.21, .018, .096, .007, m.trim)
    m.box(.124, .385, 0, .121, .194, .168, m.trim, .019)
    m.box(.106, .486, 0, .132, .049, .185, m.primary, .012, (0, 0, .28))
    m.box(.093, .511, 0, .083, .01, .11, 'glass', rot=(0, 0, .28))
    m.rod((.054, .384, 0), (-.024, .478, 0), .011, 'steel')
    m.cyl(-.024, .478, 0, .015, .107, INK, 'z')
    # Rear solar array with individual cells and a telemetry aerial.
    m.box(-.494, .509, 0, .249, .026, .527, m.primary, .006)
    for i in range(4):
        for j in range(8):
            m.box(-.576+.055*i, .526, -.214+.061*j, .05, .01, .055,
                  0x24509C if (i+j)%3 else 0x1C3062)
    m.cyl(-.323, .548, -.193, .008, .506, 'chrome', n=8)
    m.ball(-.323, .803, -.193, .021, .021, .021, m.accent, 8, 5)
    # A stereo camera bar and a scanning gold-backed dish.
    m.cyl(.436, .644, -.144, .018, .457, 'steel')
    m.cyl(.436, .599, -.144, .026, .223, 'gold')
    m.box(.436, .883, -.144, .096, .094, .249, m.primary, .016)
    m.box(.436, .938, -.144, .141, .018, .269, CREAM, .006)
    for s in SIDES:
        z = -.144+s*.074
        m.cyl(.498, .882, z, .036, .061, INK, 'x')
        m.cyl(.532, .882, z, .024, .01, 'glass', 'x')
        m.cyl(.54, .882, z, .009, .009, m.accent, 'x')
    m.cyl(.298, .548, .189, .032, .224, m.primary)
    m.cyl(.298, .658, .189, .04, .032, INK)
    _dish(m)


def _jeep(m):
    tan, dark = m.primary, m.secondary
    _skirt(m, -.708, .711, .701, .346, tan, arch=dark)
    m.box(-.23, .397, 0, .965, .183, .699, tan, .024)
    m.box(.461, .383, 0, .505, .158, .629, tan, .036)
    m.box(.454, .474, 0, .538, .053, .661, tan, .018)
    # Tapered stripes on both side panels and top of the bonnet.
    for s in SIDES:
        for i in range(9):
            x = -.661+.102*i
            h = .333 if i < 5 else .219
            m.profile([(x, .461), (x+.046, .46), (x+.114, h),
                       (x+.032, .377)], s*.352, .007, dark)
        for i in range(5):
            x = .233+.089*i
            m.box(x, .503, s*.201, .039, .009, .225, dark, rot=(0, s*.22, 0))
        m.box(-.08, .389, s*.357, .316, .103, .016, CREAM, .006)
        m.text('SAFARI', -.08, .389, s*.367, .055, dark, s)
        m.box(-.25, .401, s*.357, .046, .016, .02, INK, .005)
        m.box(0, .162, s*.374, .529, .033, .121, dark, .014)
        for x in (-.44, .46):
            _pipe(m, [(x-.208, .212, s*.387), (x-.151, .325, s*.387),
                      (x+.147, .325, s*.387), (x+.214, .212, s*.387)], .03, dark)
            m.box(x, .322, s*.364, .306, .048, .138, dark, .014)
        _seat(m, -.104, .492, s*.152, .242, 0x664835, tan)
        _light(m, .711, .399, s*.239, .072, rim=dark)
        _light(m, -.717, .352, s*.272, .048, 'red', -1)
        _light(m, .22, .881, s*.216, .056, rim=dark)
        _light(m, .22, .881, s*.077, .056, rim=dark)
        # Roll cage, cargo basket and high-mounted driving lamps.
        _pipe(m, [(-.648, .462, s*.309), (-.563, .81, s*.31),
                  (.19, .81, s*.31), (.262, .488, s*.321)], .019, dark)
        m.rod((-.271, .458, s*.31), (-.271, .81, s*.31), .019, dark)
        m.rod((-.589, .905, s*.301), (.139, .905, s*.301), .013, dark)
        for x in (-.569, -.246, .127):
            m.rod((x, .819, s*.301), (x, .905, s*.301), .011, dark)
        m.rod((.228, .567, s*.301), (.238, .631, s*.396), .009, INK)
        m.box(.239, .635, s*.393, .034, .09, .065, dark, .014)
        m.rod((.424, .411, s*.32), (.596, .411, s*.32), .009, INK)
    m.box(.224, .632, 0, .044, .316, .615, 'glass', .017, (0, 0, .21))
    m.box(-.207, .81, 0, .823, .048, .699, dark, .017)
    m.box(-.404, .911, .147, .324, .151, .244, 0xD63D25, .028)
    m.box(-.402, .995, .149, .124, .031, .067, dark, .009)
    for i in range(2):
        m.cyl(-.415+i*.203, .914, -.127, .082, .271,
              0x688057 if i else 0x948259, 'z', 14)
    for z in (-.221, -.056):
        _pipe(m, [(-.533, .833, z), (-.495, .962, z), (-.438, 1.001, z),
                  (-.185, 1.001, z), (-.131, .956, z), (-.105, .833, z)], .01, dark)
    m.box(-.404, .979, .149, .112, .041, .041, dark, .009)
    for x in (-.5, -.311):
        m.box(x, .909, .147, .022, .167, .255, dark, .008)
    m.box(-.471, .56, 0, .244, .151, .513, 0x7B6244, .033)
    _steering(m, .115, .609, -.157)
    m.box(.715, .391, 0, .02, .153, .294, INK, .009)
    for i in range(7):
        m.box(.728, .391, -.132+.044*i, .012, .151, .015, tan, .005)
    for s in SIDES:
        m.box(s*.722, .208, 0, .089, .082, .732, dark, .019)
        m.ring(.781, .172, s*.216, .032, .009, 0xDF462C, 'x', 14)
    _pipe(m, [(.772, .222, -.192), (.772, .47, -.145), (.772, .47, .145),
              (.772, .222, .192)], .022, INK)
    m.cyl(.769, .28, 0, .041, .246, 'steel', 'z')
    # Rear-mounted spare with knobby tread, steel hub and wheel nuts.
    m.cyl(-.776, .451, 0, .143, .117, 'tire', 'x', 22)
    m.cyl(-.835, .451, 0, .093, .026, 'steel', 'x', 18)
    m.cyl(-.854, .451, 0, .063, .031, dark, 'x')
    for i in range(18):
        a = pi*i/9
        m.box(-.776, .451+.146*cos(a), .146*sin(a), .113, .025, .034,
              INK, rot=(a, 0, 0))
        if i%3 == 0:
            m.cyl(-.873, .451+.044*cos(a), .044*sin(a), .009, .014, 'chrome', 'x', 8)


def _bath(m):
    blue, foam, duck = m.primary, m.secondary, m.accent
    m.chassis(-.78, .739, .738, .334, 0x175E96)
    m.cab(.187, .774, .703, .334, .89, blue, foam)
    # Tiled hot tub behind the cab, full of ripples and bubbles.
    m.box(-.266, .524, 0, .906, .391, .731, foam, .061)
    m.box(-.266, .696, 0, .943, .081, .772, foam, .039)
    m.box(-.266, .729, 0, .819, .049, .637, 0x46CEE6, .023)
    for s in SIDES:
        for i in range(9):
            for j in range(3):
                m.box(-.629+.091*i, .427+.09*j, s*.366, .083, .082, .016,
                      [0x369BD3, 0x73DBEE, blue, 0xCCE8F4][(i*3+j)%4], .004)
        m.box(-.276, .512, s*.382, .429, .139, .031, 0x175E96, .015)
        m.text('SPA', -.276, .512, s*.399, .091, CREAM, s)
        for x in (-.542, .002):
            _pipe(m, [(x-.059, .704, s*.34), (x-.059, .793, s*.34),
                      (x+.06, .793, s*.34), (x+.06, .704, s*.34)], .012, 'chrome')
    for i in range(17):
        a = 2*pi*i/17
        r = .023+.029*abs(sin(i*2.72))
        m.ball(-.263+.341*cos(a), .752, .262*sin(a), r, r*.87, r, foam, 9, 5)
    # Floating rubber duck with a turned head, two wings, raised tail and bill.
    m.ball(-.255, .835, 0, .26, .143, .181, 0xFFBC17, 18, 11)
    m.ball(-.466, .889, 0, .121, .074, .105, duck, 12, 8, (0, 0, -.45))
    m.ball(-.106, 1.001, 0, .152, .154, .154, duck, 20, 12)
    m.ball(.024, .982, .051, .102, .033, .099, 0xFF6820, 14, 7, (0, -.31, 0))
    for s in SIDES:
        m.ball(-.289, .86, .143*s, .138, .082, .066, duck, 14, 8, (0, 0, -.21))
        m.ball(-.106+.105-.035*s, 1.037, .032+.099*s, .026, .03, .024, INK, 10, 7)
        m.ball(-.106+.119-.035*s, 1.049, .034+.11*s, .009, .009, .009, foam, 8, 4)
    # Rear shower, mixing valves, handrail and service steps.
    _pipe(m, [(-.748, .363, -.126), (-.748, 1.056, -.126),
              (-.614, 1.153, -.126), (-.482, 1.153, -.126)], .018, 'chrome')
    m.cyl(-.482, 1.124, -.126, .095, .063, 'steel', n=16, r2=.035)
    m.cyl(-.482, 1.092, -.126, .088, .015, 'chrome')
    m.box(-.736, .541, -.126, .045, .071, .249, 'chrome', .015)
    for s in SIDES:
        m.cyl(-.774, .543, -.126+s*.083, .026, .047, 'red' if s > 0 else 'blue', 'x')
        m.rod((-.767, .266, .176+s*.084), (-.767, .736, .176+s*.084), .012, 'steel')
        m.rod((-.767, .723, .176+s*.084), (-.676, .723, .176+s*.084), .012, 'steel')
    for i in range(4):
        m.cyl(-.77, .32+.098*i, .176, .014, .197, 'chrome', 'z')


def _track_pod(m, x, z, side):
    """Short independent tracks around the catalog drive wheel and end idlers."""
    for d in SIDES:
        u = x+d*.219
        m.cyl(u, .11, z, .093, .127, 'tire', 'z', 16)
        m.cyl(u, .11, z+side*.065, .062, .012, 'steel', 'z', 14)
        m.cyl(u, .11, z+side*.079, .022, .022, m.primary, 'z', 10)
        m.beam((x, .164, z), (u, .111, z), .078, .077, INK, .009)
        m.rod((u, .11, z), (x+d*.172, .313, z*.73), .023, 'steel', 8)
    # A short flat lower run, two semicircular ends and an inclined upper run.
    path = [(x-.219, .016)]
    path += [(x-.219-.094*sin(i*pi/6), .11-.094*cos(i*pi/6)) for i in range(1, 6)]
    path += [(x-.056, .305), (x+.056, .305)]
    path += [(x+.219+.094*sin(i*pi/6), .11-.094*cos(i*pi/6)) for i in range(5, -1, -1)]
    path += [path[0]]
    for (u, v), (w, h) in zip(path, path[1:]):
        m.beam((u, v, z), (w, h, z), .024, .177, 'tire')
        count = max(1, round(sqrt((w-u)**2+(h-v)**2)/.052))
        for i in range(count):
            t = (i+.5)/count
            a, b = u+(w-u)*t, v+(h-v)*t
            m.beam((a, b, z-.097), (a, b, z+.097), .031, .03, 0x434E5C)


def _polar(m):
    red, snow, dark = m.primary, m.secondary, m.trim
    for w in m.spec['wheels']:
        _track_pod(m, w['x'], w['z'], 1 if w['z'] > 0 else -1)
    m.box(0, .272, 0, 1.383, .142, .556, dark, .042)
    m.box(-.026, .361, 0, 1.562, .075, .868, red, .027)
    m.box(-.068, .437, 0, 1.419, .148, .739, red, .044)
    m.box(-.446, .669, 0, .632, .466, .734, red, .034)
    m.loft([(-.166, .457, .872, .709, .034), (.376, .469, .872, .709, .034),
            (.49, .48, .836, .686, .027), (.693, .505, .566, .651, .019)], 'glass')
    m.box(-.137, .884, 0, 1.298, .084, .789, snow, .034)
    m.box(-.127, .916, 0, 1.187, .045, .698, red, .019)
    m.box(.64, .483, 0, .163, .163, .705, red, .036)
    for s in SIDES:
        m.rod((.709, .568, .282*s), (.599, .713, .052*s), .009, INK, 6)
        m.rod((.67, .624, .226*s), (.554, .779, .074*s), .008, INK, 6)
    m.box(.726, .454, 0, .056, .138, .395, dark, .017)
    for i in range(4):
        m.box(.757, .405+.031*i, 0, .011, .011, .344, 'steel')
    m.rod((.684, .562, 0), (.463, .881, 0), .017, dark)
    for s in SIDES:
        m.box(-.43, .689, s*.37, .496, .216, .026, dark, .012)
        for x in (-.55, -.308):
            m.box(x, .69, s*.384, .203, .175, .015, 'glass', .007)
        m.box(-.034, .529, s*.368, 1.348, .049, .018, snow, .006)
        m.box(-.407, .447, s*.369, .517, .093, .01, red)
        m.text('POLAR 07', -.415, .446, s*.376, .061, snow, s)
        m.box(.105, .677, s*.348, .041, .354, .043, red, .008)
        m.beam((.666, .53, s*.314), (.445, .856, s*.327), .036, .051, red, .006)
        m.box(.046, .604, s*.359, .077, .023, .016, 'steel', .005)
        m.box(-.017, .351, s*.44, 1.51, .017, .017, m.accent)
        m.rod((.473, .74, s*.336), (.532, .738, s*.429), .012, dark)
        m.box(.532, .699, s*.43, .039, .117, .067, INK, .011)
        _light(m, .714, .468, s*.272, .058, rim=dark)
        _light(m, .459, .937, s*.234, .059, rim=dark)
        _light(m, -.795, .364, s*.323, .038, 'red', -1)
        m.rod((-.791, .931, s*.072), (-.829, .27, s*.072), .01, 'chrome')
        m.box(-.764, .681, .217*s, .023, .233, .219, dark, .008)
        m.box(-.778, .681, .217*s, .009, .196, .187, 'glass', .004)
        m.box(-.763, .491, .205*s, .024, .062, .191, snow, .009)
        m.box(-.779, .491, .205*s, .013, .017, .097, 'steel', .006)
    for i in range(6):
        m.cyl(-.819+.006*i, .326+.099*i, 0, .009, .148, 'chrome', 'z', 8)
    m.box(-.493, 1.002, 0, .42, .164, .51, 0xEE7326, .035)
    for x in (-.598, -.389):
        m.box(x, 1.014, 0, .026, .174, .523, INK, .011)
    m.cyl(.105, .969, 0, .107, .068, dark)
    with m.part('RadarDish', (.105, .995, 0)):
        m.ball(.105, 1.049, 0, .146, .131, .146, snow, 18, 10)
        m.cyl(.105, 1.04, 0, .15, .036, red, n=20)
        m.box(.243, 1.064, 0, .034, .063, .086, dark, .012)
        m.box(.262, 1.064, 0, .011, .028, .057, 'blue', .005)


def build(m):
    builders = {
        'hotdog_mobile': _hotdog,
        'zamboni': _ice,
        'tuktuk_taxi': _taxi,
        'double_decker': _bus,
        'hearse_limo': _hearse,
        'amphibious_duck': _duck,
        'lunar_rover': _rover,
        'safari_jeep': _jeep,
        'mobile_bath_truck': _bath,
        'snowcat': _polar,
    }
    builders[m.key](m)
