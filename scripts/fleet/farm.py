"""Farm equipment and rural transport bodies in the local vehicle frame."""

from math import cos, pi, sin, tau

SIDES = (-1, 1)
RUBBER = 0x202932
IRON = 0x374552
ALLOY = 0xAAB8BF
GRAIN = 0xE9AC38


def pipe(m, path, radius, color, n=8):
    """A bent tube with continuous round elbows."""
    for a, b in zip(path, path[1:]):
        m.rod(a, b, radius, color, n)
    for point in path[1:-1]:
        m.ball(*point, radius, radius, radius, color, n, 4)


def stack(m, bottom):
    # Travel and boost puffs leave the actual flared end of the pipe.
    x, top, z = m.spec['dieselStackTip']
    h = top - bottom
    m.cyl(x, top - h/2, z, .026, h, IRON, n=12)
    m.cyl(x, bottom + h*.45, z, .042, h*.5, 'steel', n=12)
    for fraction in (.21, .69, .93):
        m.cyl(x, bottom + h*fraction, z, .044 if fraction < .9 else .031, .018, 'chrome', n=12)
    for i in range(5):
        m.cyl(x, bottom + h*(.30 + i*.07), z, .0425, .008, 0x566372, n=12)
    m.cyl(x, top - .015, z, .027, .03, 'chrome', n=12, r2=.035)
    m.cyl(x, top + .0005, z, .028, .002, 'black', n=12)


def console(m, x, y, width):
    """Cushioned seat, controls and a raked steering column. Origin at seat base."""
    m.box(x, y+.045, 0, .13, .09, width*.65, IRON, .013)
    m.box(x, y+.096, 0, .185, .058, width, RUBBER, .022)
    m.box(x-.092, y+.192, 0, .054, .198, width, RUBBER, .020, rot=(0,0,.15))
    m.box(x-.063, y+.199, 0, .016, .115, width*.74, 0x3A4856, .007, rot=(0,0,.15))
    m.rod((x+.23,y,0), (x+.142,y+.256,0), .018, IRON)
    m.ring(x+.142, y+.256, 0, .085, .011, 'black', 'y', 16, 5, rot=(0,0,.33))
    m.cyl(x+.142, y+.256, 0, .027, .028, 'steel', n=10, rot=(0,0,.33))
    m.rod((x+.142,y+.256,-.084), (x+.142,y+.256,.084), .009, RUBBER, 6)
    m.rod((x+.142,y+.256,0), (x+.061,y+.228,0), .009, RUBBER, 6)
    m.rod((x,y+.024,width*.61), (x+.04,y+.18,width*.61), .009, 'steel')
    m.ball(x+.04, y+.18, width*.61, .019, .021, .019, 0xE96126, 8, 5)


def ladder(m, x, z, bottom, top, width, rungs, color='steel'):
    """Access ladder on the rear face."""
    for s in SIDES:
        m.rod((x,bottom,z+s*width/2), (x,top,z+s*width/2), .011, color)
        for y in (bottom+.02, top-.06):
            m.rod((x,y,z+s*width/2), (x+.066,y,z+s*width/2), .01, color)
    for i in range(rungs):
        y = bottom + (top-bottom)*(i+.45)/rungs
        m.box(x, y, z, .029, .013, width, 'chrome', .003)


def canopy(m, x, y, length, width, paint, liner):
    """Thin rounded roof, lining and drainage rails."""
    m.box(x, y-.026, 0, length-.025, .037, width-.020, liner, .014)
    m.box(x, y, 0, length, .054, width, paint, .024)
    for s in SIDES:
        m.box(x, y+.028, s*(width/2-.053), length-.085, .012, .018, paint, .005)


def tractor(m):
    red, offwhite, dark = m.primary, m.accent, m.secondary
    # Cast transmission housing between the tall rear tires, front bolster and rails.
    m.loft([(-.628,.192,.396,.368,.048), (-.42,.124,.482,.490,.064),
            (-.08,.165,.444,.428,.036), (.18,.189,.404,.372,.035),
            (.622,.175,.368,.332,.025)], dark)
    m.box(-.435, .323, 0, .205, .142, .53, IRON, .022)
    m.cyl(-.455, .259, 0, .105, .636, IRON, 'z', 12)
    m.box(.476, .251, 0, .224, .158, .443, IRON, .027)

    # A curved tapering hood, inset grille, side vents, raised spine and lights.
    m.loft([(.016,.332,.671,.426,.042), (.156,.303,.688,.474,.058),
            (.440,.299,.666,.438,.052), (.571,.309,.636,.403,.037),
            (.647,.347,.586,.370,.03)], red)
    m.loft([(.12,.651,.688,.166,.012), (.448,.641,.675,.123,.01),
            (.58,.618,.638,.093,.008)], 0xF34836)
    m.box(.647, .459, 0, .026, .193, .313, dark, .012)
    for i in range(6):
        m.box(.661, .39+i*.021, 0, .008, .008, .272, IRON)
    m.box(.658, .537, 0, .023, .04, .294, 'steel', .009)
    m.box(.674, .531, 0, .013, .039, .039, red, .005, rot=(pi/4,0,0))
    for s in SIDES:
        m.box(.652, .544, s*.128, .049, .061, .087, RUBBER, .010)
        m.box(.679, .544, s*.128, .011, .043, .069, 'lamp', .005)
        m.box(.669, .542, s*.175, .028, .042, .017, 'amber', .006)
        m.profile([(.388,.362), (.56,.369), (.576,.485), (.433,.504)], s*.213, .027, dark)
        for i in range(5):
            x = .438 + i*.028
            m.beam((x-.021,.374,s*.228), (x,.478,s*.228), .011, .008, 0x55606D)
        m.box(.265, .563, s*.228, .44, .055, .02, offwhite, .006, rot=(0,s*.059,-.062))
        m.box(.195, .556, s*.241, .18, .062, .021, dark, .006)
        m.text('4X4', .195, .556, s*.252, .042, offwhite, s)
        # Short curved mudguard above each steering tire.
        arch = [(.278,.237),(.36,.309),(.555,.309),(.637,.232)]
        for a,b in zip(arch,arch[1:]):
            m.beam((*a,s*.335),(*b,s*.335),.023,.139,dark,.004)
        m.rod((.456,.26,s*.189),(.456,.301,s*.326),.013,IRON)
        m.box(.17, .401, s*.221, .18, .165, .091, dark, .021)
        for i in range(4):
            m.box(.17, .36+i*.026, s*.268, .15, .010, .01, IRON)
        m.rod((.148,.309,s*.182), (.176,.287,s*.297), .018, IRON)
        # Individual running boards and a two-rung ladder.
        m.box(-.012, .331, s*.309, .188, .037, .161, dark, .012)
        for x in (-.079,.049):
            m.rod((x,.175,s*.359), (x,.33,s*.341), .013, IRON)
        for i in range(2):
            m.box(-.015, .167+i*.077, s*(.372-i*.014), .168, .022, .073, 'steel', .006)
    # Nose ballast with separate plates and a towing pin.
    m.box(.658, .264, 0, .142, .097, .391, dark, .014)
    for i in range(-4,5):
        m.box(.727, .281, i*.046, .11, .174, .044, IRON, .009, rot=(0,0,-.08))
    m.box(.781, .276, 0, .066, .056, .073, 'steel', .010)
    m.cyl(.808,.280,0,.012,.086,'gold',n=8)
    stack(m,.455)
    m.cyl(.218,.708,-.193,.022,.231,IRON,n=10)
    m.cyl(.218,.817,-.193,.05,.057,dark,n=12,r2=.043)

    # Wrap-around glazed operator cab and crown with separate front/rear work lamps.
    m.box(-.265,.468,0,.55,.147,.546,red,.047)
    m.loft([(-.549,.514,.854,.475,.026), (-.526,.492,.972,.514,.027),
            (-.019,.492,.972,.514,.027), (.042,.493,.769,.476,.02)], 'glass')
    canopy(m,-.25,.99,.674,.662,red,offwhite)
    m.box(-.261,1.028,0,.32,.045,.29,0xBA1D27,.022)
    m.beacon(-.454,1.017,-.212)
    for s in SIDES:
        z = s*.257
        m.beam((.042,.495,z), (-.018,.969,z), .03,.039,dark,.005)
        m.beam((-.242,.492,z), (-.25,.961,z), .021,.026,dark)
        m.beam((-.545,.496,z), (-.527,.974,z), .036,.038,red,.007)
        m.box(-.272,.523,z,.527,.033,.044,dark,.006)
        m.box(-.271,.94,z,.528,.032,.045,dark,.007)
        m.box(-.186,.653,s*.274,.079,.018,.016,'chrome',.005)
        m.rod((-.025,.914,z), (.037,.879,s*.389), .011,dark)
        m.box(.035,.858,s*.391,.044,.108,.074,dark,.011)
        m.box(.011,.858,s*.391,.007,.089,.063,'chrome',.002)
        for x, sign in ((.069,1),(-.57,-1)):
            m.box(x,.952,s*.209,.052,.067,.135,dark,.013)
            for i in (-1,1):
                m.cyl(x+sign*.029,.953,s*.209+i*.031,.023,.013,'lamp','x',10)
        # Faceted outer rear wheel guards with indicator clusters and a return lip.
        points = [(-.69,.369),(-.587,.469),(-.322,.469),(-.215,.354)]
        for a,b in zip(points,points[1:]):
            m.beam((*a,s*.351), (*b,s*.351), .049,.238,red,.007)
            m.beam((*a,s*.467), (*b,s*.467), .062,.026,dark,.005)
        m.box(-.672,.415,s*.365,.042,.071,.148,dark,.012)
        m.box(-.696,.413,s*.337,.016,.048,.074,'red',.006)
        m.box(-.696,.413,s*.405,.016,.048,.044,'amber',.006)
        m.box(-.689,.312,s*.366,.026,.126,.157,RUBBER,.009)
        # Three-point hitch and telescoping lower lift arms.
        m.beam((-.548,.198,s*.165), (-.816,.219,s*.233), .036,.037,'steel',.006)
        m.rod((-.59,.404,s*.14), (-.698,.319,s*.185), .021,dark)
        m.rod((-.698,.319,s*.185), (-.778,.222,s*.226), .013,'chrome')
        m.cyl(-.803,.218,s*.232,.028,.051,'gold','z',10)
    m.rod((-.576,.384,0),(-.776,.308,0),.019,'steel')
    m.cyl(-.663,.269,0,.054,.131,'gold','x',12)
    m.box(-.594,.469,0,.045,.105,.181,offwhite,.008)
    for i in range(-4,5):
        m.box(-.618,.471,.016*i,.006,.048,.005 if i%3 else .011,dark)
    m.box(-.553,.543,0,.051,.04,.422,dark,.005)
    m.rod((-.556,.552,-.109),(-.554,.721,.035),.008,'black')
    m.rod((-.548,.628,.049),(-.544,.839,.027),.009,'black')
    m.rod((.032,.701,-.11), (.009,.864,.108), .009,'black')
    m.rod((.025,.747,.111), (-.012,.93,.111), .009,'black')


def cutter(m):
    """Floating grain header, pointed dividers, rasp bar and six-bat pickup reel."""
    m.beam((.506,.34,0), (.849,.183,0), .141,.435,IRON,.016)
    m.box(.905,.151,0,.39,.06,1.148,m.secondary,.018)
    m.box(.736,.254,0,.062,.219,1.126,m.primary,.018)
    m.cyl(.812,.243,0,.068,1.101,'steel','z',14)
    for i in range(-7,8):
        m.cyl(.812,.243,.068*i,.083,.014,IRON,'z',12,rot=(.26 if i<0 else -.26,0,0))
    for i in range(-11,12):
        m.box(1.119,.16,i*.048,.103,.026,.031,'steel',.005)
    # The reel's longest tine clears the auger flight through a full turn.
    x,y = 1.035,.486
    for s in SIDES:
        m.profile([(.707,.119), (1.244,.122), (1.258,.135), (.869,.33), (.712,.34)],s*.573,.053,m.secondary)
        m.profile([(1.067,.133), (1.28,.126), (1.281,.139), (1.081,.211)],s*.575,.062,m.accent)
        m.beam((.712,.321,s*.571), (x,y,s*.571), .047,.056,m.primary,.009)
        m.cyl(x,y,s*.580,.056,.074,IRON,'z',14)
        m.cyl(x,y,s*.621,.024,.018,'gold','z',10)
        m.rod((.558,.418,s*.298), (.763,.248,s*.431), .019,IRON)
    with m.part('HeaderReel',(x,y,0)):
        m.cyl(x,y,0,.04,1.16,RUBBER,'z',12)
        for i in range(6):
            a = i*tau/6
            bx,by = x+.177*cos(a), y+.177*sin(a)
            m.box(bx,by,0,.028,.02,1.058,IRON,.004,rot=(0,0,a))
            for z in (-.509,0,.509):
                m.beam((x,y,z),(bx,by,z),.029,.019,m.secondary)
                m.beam((bx,by,z), (x+.177*cos(a+tau/6),y+.177*sin(a+tau/6),z),.012,.018,RUBBER)
            for j in range(-5,6):
                z = .089*j+.022
                m.rod((bx,by,z),(bx+.049*cos(a+.36),by+.049*sin(a+.36),z),.005,'steel',5)


def grain_pile(m, x, y, rx, ry, rz):
    """Golden mound with sunflower phyllotaxis for evenly scattered kernels."""
    m.ball(x,y,0,rx,ry,rz,GRAIN,14,7)
    for i in range(25):
        a = i*2.4
        u = .86*((i+1)/25)**.5
        h = y-.004+ry*(1-u*u)**.5
        m.ball(x+rx*u*cos(a),h,rz*u*sin(a),.022,.014,.013,
               (0xFFD462,0xBE7C1C,0xF9C248)[i%3],5,3,rot=(0,a,0))


def combine(m):
    green, yellow = m.primary, m.secondary
    m.box(-.035,.318,0,1.264,.151,.535,IRON,.043)
    m.loft([(-.81,.437,.718,.61,.052),(-.698,.307,.828,.752,.065),
            (-.126,.343,.876,.777,.052),(.137,.39,.806,.747,.035),
            (.279,.41,.662,.66,.034)], green)
    # Rear straw outlet, louver bank, chaff shield and far corner lights.
    m.profile([(-.899,.265),(-.861,.39),(-.697,.548),(-.596,.382),(-.743,.262)],0,.522,RUBBER)
    for i in range(-3,4):
        m.beam((-.889,.263,.067*i),(-.807,.395,.067*i),.024,.012,'steel')
    m.box(-.814,.585,0,.039,.212,.467,IRON,.015)
    for i in range(6):
        m.box(-.838,.508+.029*i,0,.016,.011,.431,0x66767C)
    m.box(-.823,.744,0,.044,.054,.502,yellow,.012)
    for s in SIDES:
        m.box(-.794,.688,.284*s,.051,.105,.076,RUBBER,.014)
        m.box(-.822,.682,.284*s,.012,.057,.051,'red',.004)
        m.box(-.822,.724,.284*s,.012,.022,.051,'amber',.004)
        m.profile([(-.722,.478),(-.169,.433),(.063,.714),(-.586,.754)],s*.385,.018,0x106532)
        m.box(-.327,.705,s*.396,.824,.068,.019,yellow,.007,rot=(0,0,.033))
        m.text('HARVEST',-.256,.708,s*.408,.046,0x165533,s)
        m.box(-.492,.567,s*.403,.32,.148,.024,RUBBER,.012)
        for i in range(8):
            m.box(-.62+i*.037,.566,s*.423,.014,.126,.021,IRON,rot=(0,0,-.23))
        m.rod((-.104,.438,s*.388),(.049,.623,s*.392),.011,'gold')
        m.box(.381,.417,s*.397,.564,.049,.175,green,.012)
        m.box(.502,.44,s*.471,.193,.021,.036,yellow,.005)
    # Raised hopper, flexible dark extensions and the visible grain pile.
    m.loft([(-.653,.778,.963,.554,.035),(-.551,.755,1.064,.702,.061),
            (-.054,.787,1.064,.702,.061),(.056,.798,.97,.53,.031)],yellow)
    m.box(-.297,1.038,0,.669,.097,.684,IRON,.035)
    m.box(-.297,1.083,0,.702,.039,.713,RUBBER,.019)
    grain_pile(m,-.304,1.092,.313,.092,.307)
    for s in SIDES:
        for x in (-.524,-.318,-.104):
            m.box(x,.922,s*.346,.031,.203,.039,0xE3AD12,.008)
    # Forward-leaning glazed cabin and raised white roof.
    m.box(.36,.545,0,.477,.219,.575,green,.047)
    m.loft([(.106,.599,1.019,.519,.027),(.148,.575,1.064,.578,.03),
            (.559,.575,1.064,.603,.033),(.627,.644,1.039,.573,.024)],'glass')
    canopy(m,.369,1.094,.62,.688,'white',green)
    m.box(.606,.624,0,.052,.076,.561,yellow,.015)
    m.box(.643,1.04,0,.047,.066,.585,IRON,.017)
    for s in SIDES:
        m.beam((.597,.602,s*.284),(.627,1.051,s*.284),.031,.04,RUBBER)
        m.box(.143,.826,s*.279,.041,.45,.036,green,.009)
        m.box(.325,.823,s*.296,.022,.461,.019,RUBBER)
        m.box(.264,.76,s*.315,.081,.014,.024,'steel',.005)
        m.rod((.542,.983,s*.287),(.619,.963,s*.405),.012,IRON)
        m.box(.61,.913,s*.402,.049,.125,.081,IRON,.013)
        m.box(.583,.916,s*.403,.009,.098,.064,'chrome',.004)
        for i in range(3):
            m.cyl(.668,1.044,s*(.104+.066*i),.023,.012,'lamp','x',10)
    m.rod((.635,.672,-.221),(.633,.881,.026),.008,RUBBER)
    m.rod((.634,.753,.023),(.633,.994,.023),.009,RUBBER)
    m.beacon(.158,1.121,.235)
    # Boarding ladder and handrails on the right, folded unloading tube at left.
    for x in (.04,.236):
        pipe(m,[(x,.172,.466),(x,.529,.418),(x,.758,.417),(x,.761,.308)],.013,yellow)
    for i in range(4):
        m.box(.138,.169+i*.086,.464-.012*i,.222,.021,.069,'steel',.005)
    m.box(.134,.507,.4,.299,.04,.152,yellow,.009)
    stack(m,.797)
    pipe(m,[(.005,.592,-.388),(-.115,.895,-.444),(-.798,.97,-.452)],.065,green,14)
    m.rod((-.799,.97,-.452),(-.891,.871,-.452),.068,IRON,14,.081)
    m.rod((-.891,.871,-.452),(-.893,.811,-.452),.081,'black',14)
    for x in (-.711,-.259):
        m.cyl(x,.895+(-.115-x)*.11,-.449,.069,.044,yellow,'x',14,rot=(0,0,-.106))
    cutter(m)


def rice(m):
    green, white, orange = m.primary, m.secondary, m.accent
    # Narrow high-clearance frame, gearbox and white sloping nose.
    m.box(.016,.282,0,1.077,.128,.403,IRON,.028)
    m.box(.018,.36,0,1.016,.051,.639,green,.016)
    m.loft([(.206,.363,.513,.32,.024),(.286,.351,.629,.398,.059),
            (.474,.34,.579,.415,.045),(.592,.349,.526,.366,.031),
            (.646,.391,.483,.272,.016)],white)
    m.box(.641,.424,0,.026,.073,.272,RUBBER,.009)
    m.box(.657,.445,0,.011,.019,.222,'lamp',.004)
    m.box(.622,.355,0,.097,.052,.472,green,.012)
    m.box(.294,.605,0,.106,.05,.172,green,.016,rot=(0,0,-.24))
    console(m,-.044,.38,.254)
    for s in SIDES:
        m.box(.393,.487,s*.202,.298,.087,.025,green,.011,rot=(0,0,-.189))
        m.box(.422,.424,s*.214,.23,.018,.012,orange,.004,rot=(0,0,-.189))
        m.text('R4',.356,.495,s*.216,.049,'white',s)
        m.box(.58,.508,s*.143,.067,.052,.082,IRON,.013)
        m.box(.603,.515,s*.142,.042,.037,.062,'lamp',.011)
        m.box(.014,.38,s*.281,.419,.017,.173,RUBBER,.005)
        for i in range(7):
            m.box(-.145+.054*i,.392,s*.281,.016,.009,.143,IRON)
        pipe(m, [(-.14,.386,s*.298),(-.135,.607,s*.308),(.083,.608,s*.308),
                 (.252,.427,s*.297),(.252,.376,s*.297)],.012,white)
        m.rod((.199,.338,s*.242),(.156,.199,s*.36),.013,IRON)
        m.box(.094,.197,s*.371,.213,.029,.093,'steel',.006)
        # Outboard racks with the next two trays of nursery mats.
        for x in (.247,.567):
            m.beam((x,.355,s*.209),(x,.483,s*.455),.029,.031,IRON,.005)
            m.box(x,.562,s*.467,.035,.179,.028,green,.005)
            for y in (.49,.626):
                m.cyl(x,y,s*.483,.011,.009,'chrome','z',8)
        for y in (.49,.626):
            m.box(.408,y,s*.388,.396,.027,.159,white,.007)
            m.box(.408,y+.03,s*.388,.373,.037,.131,0x4B672B,.006)
            for i in range(6):
                m.box(.254+.062*i,y+.056,s*.388,.056,.044,.126,
                      (0xA7D846,0x8FC53C)[i%2],.012,rot=(0,0,.13))
        m.rod((-.334,.321,s*.193),(-.707,.26,s*.38),.022,IRON)
        m.rod((-.334,.321,s*.193),(-.404,.786,s*.372),.024,green)
        m.beam((-.687,.253,s*.368),(-.678,.515,s*.368),.046,.051,IRON,.007)
        m.beam((-.678,.515,s*.368),(-.404,.786,s*.372),.077,.066,green,.009)
        m.beam((-.813,.377,s*.397),(-.747,.266,s*.383),.036,.048,green)
        m.rod((-.311,.37,s*.193),(-.248,.668,s*.25),.011,'steel')
        m.rod((-.248,.668,s*.25),(-.389,.781,s*.363),.011,'steel')
    # Four seedling mats on a sloping mechanical feed rack.
    angle = .76
    c,sn = cos(angle),sin(angle)
    def tray_pos(u, v, z):
        return (-.576+u*c-v*sn, .614+u*sn+v*c, z)
    m.box(*tray_pos(0,0,0),.744,.043,.866,white,.016,rot=(0,0,angle))
    m.cyl(*tray_pos(-.377,-.012,0),.037,.85,green,'z',12)
    for i in range(5):
        m.box(*tray_pos(0,.034,-.418+i*.209),.759,.091,.021,ALLOY,.008,rot=(0,0,angle))
    for i in range(4):
        z = -.3135 + i*.209
        m.box(*tray_pos(0,.036,z),.694,.044,.183,0x534023,.008,rot=(0,0,angle))
        m.box(*tray_pos(0,.071,z),.69,.039,.179,0x64A02D,.01,rot=(0,0,angle))
        for j in range(9):
            u = -.302+j*.075
            # Offset tufts have alternating directions so every row catches light.
            for k in range(4):
                h = .078+.013*((j*5+i*3+k)%4)
                p = tray_pos(u+.009*(k%2),.081,z+(k-1.5)*.042)
                q = (p[0]-.019+.013*((i+j+k)%3),p[1]+h,p[2]+(-1)**k*.016)
                m.rod(p,q,.02,(0xA1D82C,0x81C02E,0xC2DE51)[(j+k+i)%3],4,.003)
    # Powered rotary fingers and concave floats sit just above the soil line.
    m.cyl(-.746,.245,0,.052,.833,green,'z',12)
    for i in range(4):
        z = -.3135+i*.209
        m.beam((-.658,.239,z),(-.784,.132,z),.041,.052,'steel')
        m.profile([(-.939,.077),(-.856,.051),(-.618,.051),(-.566,.096),
                   (-.608,.105),(-.831,.081),(-.923,.097)],z,.14,white)
        m.cyl(-.794,.225,z,.087,.041,orange,'z',12)
        m.cyl(-.794,.225,z,.036,.071,'steel','z',10)
        m.beam((-.75,.286,z),(-.896,.137,z),.034,.047,IRON)
        for side in SIDES:
            m.rod((-.884,.156,z+side*.024),(-.935,.101,z+side*.037),.009,'chrome',6)
    for s in SIDES:
        m.box(-.787,.367,.398*s,.069,.059,.093,orange,.011)
        m.box(-.821,.37,.398*s,.012,.03,.07,'red',.005)
        m.rod((-.343,.806,.406*s),(-.381,1.035,.454*s),.01,IRON)
        m.ball(-.381,1.035,.454*s,.022,.025,.022,'amber',8,5)


def sprayer(m):
    cyan, white, yellow = m.primary, m.secondary, m.accent
    # Compact orchard sprayer with a slanted wraparound greenhouse.
    m.chassis(-.711,.756,.675,.335,cyan)
    m.loft([(.128,.292,.516,.561,.042),(.316,.293,.579,.656,.034),
            (.578,.292,.568,.655,.049),(.763,.296,.476,.538,.034)],cyan)
    m.loft([(.158,.52,.823,.538,.026),(.23,.506,.894,.585,.041),
            (.47,.496,.87,.592,.037),(.658,.5,.587,.553,.03)],'glass')
    m.loft([(.103,.83,.87,.569,.017),(.195,.857,.932,.668,.03),
            (.462,.842,.92,.664,.028),(.575,.824,.882,.619,.02)],white)
    m.box(.754,.374,0,.042,.137,.405,IRON,.019)
    m.box(.766,.295,0,.078,.061,.638,RUBBER,.014)
    for i in range(4):
        m.box(.777,.348+.023*i,0,.012,.011,.337,'steel')
    m.box(.765,.446,0,.041,.032,.437,yellow,.007)
    m.rod((.671,.587,.125),(.568,.74,-.046),.009,'black')
    m.rod((.638,.638,-.04),(.519,.81,-.04),.009,'black')
    for s in SIDES:
        m.beam((.656,.552,s*.276),(.475,.868,s*.29),.033,.033,cyan,.006)
        m.beam((.166,.482,s*.274),(.16,.861,s*.268),.047,.05,cyan,.008)
        m.box(.291,.698,s*.296,.019,.39,.021,RUBBER,.004)
        m.box(.358,.55,s*.304,.414,.045,.037,white,.008)
        m.box(.404,.388,s*.322,.37,.037,.023,yellow,.006)
        m.box(.248,.486,s*.324,.082,.014,.02,RUBBER,.005)
        m.box(.719,.418,s*.24,.099,.087,.105,RUBBER,.023)
        m.cyl(.772,.422,s*.245,.032,.015,'lamp','x',12)
        m.box(.727,.419,s*.295,.041,.035,.017,'amber',.006)
        m.rod((.495,.802,s*.284),(.532,.748,s*.393),.01,IRON)
        m.box(.532,.738,s*.391,.043,.099,.067,RUBBER,.009)
        m.box(.508,.738,s*.391,.008,.077,.055,'chrome',.002)
    m.beacon(.276,.928,0)
    # Blow-molded reservoir, reinforcing saddles, cap and contents gauge.
    m.box(-.194,.352,0,.62,.109,.554,IRON,.034)
    m.loft([(-.557,.436,.723,.44,.11),(-.457,.347,.836,.593,.116),
            (.019,.347,.836,.593,.116),(.112,.397,.76,.49,.088)],white)
    for x in (-.421,-.014):
        m.loft([(x-.019,.33,.845,.608,.114),(x+.019,.33,.845,.608,.114)],cyan)
    m.cyl(-.217,.851,0,.108,.043,IRON,n=14)
    m.cyl(-.217,.878,0,.115,.03,yellow,n=14)
    m.box(-.217,.9,0,.134,.025,.034,cyan,.007)
    for s in SIDES:
        m.box(-.221,.641,s*.299,.16,.109,.012,cyan,.006)
        m.text('MIST',-.221,.641,s*.306,.041,'white',s)
        m.box(-.35,.593,s*.301,.03,.228,.012,0x599EA9,.005)
        for i in range(5):
            m.box(-.341,.501+i*.044,s*.31,.021,.007,.006,'white')
        # Hinged boom rail with a pressure manifold and brass nozzle drops.
        z = s*.39
        m.beam((-.62,.447,z),(.142,.44,z),.042,.037,yellow,.007)
        m.rod((-.61,.51,z),(.137,.476,z),.012,'steel')
        for i in range(5):
            x = -.553+i*.149
            m.rod((x-.042,.446,z),(x,.512-i*.006,z),.009,yellow,6)
            m.rod((x,.509-i*.006,z),(x+.051,.444,z),.009,yellow,6)
            m.cyl(x,.409,z,.017,.055,IRON,n=8)
            m.cyl(x,.379,z,.024,.031,'gold',n=8,r2=.014)
        pipe(m,[(.128,.473,z),(.162,.36,z),(.079,.32,s*.257)],.012,RUBBER)
        pipe(m,[(-.337,.343,s*.227),(-.461,.405,s*.342),(-.534,.574,s*.348),
                (-.594,.746,s*.217)],.015,IRON)
    # Guard ring, rear fan and directional outlets under the steam anchors.
    x, y = -.626,.593
    m.cyl(-.556,y,0,.273,.085,IRON,'x',24,r2=.233)
    m.ring(x,y,0,.287,.048,cyan,'x',28,7)
    m.ring(x-.033,y,0,.264,.014,yellow,'x',28,6)
    with m.part('Fan',(x,y,0)):
        for i in range(8):
            a = tau*i/8
            m.box(x, y+.141*cos(a), .141*sin(a), .027,.191,.068,white,.01,
                  rot=(a, .28*cos(a), .28*sin(a)))
        m.cyl(x,y,0,.069,.076,'steel','x',12)
        m.cyl(x-.042,y,0,.045,.035,cyan,'x',12)
    for r in (.113,.183,.237):
        m.ring(-.682,y,0,r,.006,'steel','x',24,4)
    for i in range(4):
        a = tau*i/8
        m.rod((-.681,y-.271*cos(a),-.271*sin(a)),(-.681,y+.271*cos(a),.271*sin(a)),.006,ALLOY,6)
    for s in SIDES:
        m.rod((-.651,.581,.285*s),(-.703,.58,.224*s),.019,'gold',8,.029)
        m.box(-.692,.301,.249*s,.043,.043,.109,'red',.008)


def timber(m, y, z, i):
    """An individual bark-covered log with exposed heartwood and checks."""
    rear = -.97 - (i*5%7)*.013
    radius = .094+.002*(i%3)
    bark = (0x81401D,0x71351D,0x995830,0x864421)[i%4]
    front = .129-.014*(i%3)
    m.rod((rear,y,z),(front,y,z),radius,bark,13,.092)
    for j in range(7):
        a = j*tau/7 + i
        dy,dz = cos(a),sin(a)
        m.rod((rear+.018,y+dy*(radius-.003),z+dz*(radius-.003)),
              (front-.025,y+dy*.09,z+dz*.09),.006,(0xAD7044,0x5A2B18)[j%2],4,.004)
    for x,s in ((rear,-1),(front,1)):
        m.cyl(x+.002*s,y,z,.085,.008,0xF8C988,'x',13)
        if s == 1:
            continue
        m.cyl(x-.007,y+.009,z+.006,.061,.005,0xD8995A,'x',12)
        m.cyl(x-.010,y+.009,z+.006,.054,.004,0xF4BB77,'x',12)
        m.cyl(x-.013,y+.009,z+.005,.029,.004,0xDB9555,'x',10)
        a = .652 + i*2.86
        m.rod((x-.016,y+.045*cos(a),z+.045*sin(a)),
              (x-.016,y+.083*cos(a+.12),z+.083*sin(a+.12)),.004,0x824625,5,.002)


def logger(m):
    red, orange = m.primary, m.accent
    cream = 0xF5D293
    m.chassis(-.917,.923,.709,.374,RUBBER)
    # Conventional long nose, cream pinstripe, raised cowl and full-width bullbar.
    m.box(.417,.479,0,.453,.304,.619,red,.036)
    m.loft([(.223,.576,.911,.574,.022),(.545,.578,.922,.599,.032),
            (.635,.573,.642,.567,.021)],'glass')
    canopy(m,.405,.947,.472,.703,red,RUBBER)
    m.box(.631,.909,0,.134,.045,.701,red,.012,rot=(0,0,-.12))
    m.box(.229,.749,0,.042,.331,.507,red,.014)
    for i in range(-2,3):
        m.box(.586,.984,i*.128,.092,.034,.048,IRON,.009)
        m.box(.634,.985,i*.128,.018,.026,.037,'amber',.005)
    m.loft([(.546,.327,.626,.494,.068),(.671,.334,.611,.479,.06),
            (.9,.328,.567,.449,.047)],red)
    m.box(.901,.436,0,.048,.275,.385,'chrome',.015)
    m.box(.929,.434,0,.013,.239,.339,RUBBER,.006)
    for i in range(-5,6):
        m.box(.94,.438,i*.029,.012,.207,.012,'chrome')
    m.box(.95,.505,0,.013,.047,.107,red,.006)
    m.box(.926,.254,0,.101,.104,.776,'steel',.013)
    m.box(.985,.242,0,.038,.064,.192,cream,.006)
    for y in (.351,.571):
        m.rod((.97,y,-.354),(.97,y,.354),.013,'steel',10)
    for s in SIDES:
        m.beam((.626,.592,.286*s),(.55,.932,.297*s),.037,.038,red,.007)
        m.box(.225,.757,.288*s,.035,.366,.042,red,.006)
        m.box(.369,.751,.301*s,.022,.329,.018,RUBBER)
        m.box(.412,.589,.316*s,.449,.041,.019,cream,.006)
        m.box(.375,.551,.321*s,.101,.017,.023,'chrome',.005)
        m.box(.429,.449,.311*s,.232,.11,.021,cream,.008)
        m.text('PINE',.429,.449,.323*s,.051,red,s)
        for y in (.657,.832):
            m.rod((.551,y,.284*s),(.542,y,.397*s),.01,'steel')
        m.box(.536,.743,.409*s,.056,.196,.078,'steel',.014)
        m.box(.505,.741,.409*s,.008,.164,.063,'glass',.003)
        m.box(.714,.373,.303*s,.398,.068,.184,red,.016)
        m.box(.729,.511,.241*s,.255,.078,.031,RUBBER,.007)
        for i in range(6):
            m.box(.628+.038*i,.512,.259*s,.018,.066,.012,IRON,rot=(0,0,.14))
        m.box(.893,.409,.29*s,.102,.114,.151,red,.016)
        for z in (.258,.321):
            m.cyl(.948,.409,z*s,.03,.023,'lamp','x',10)
        m.box(.891,.408,.367*s,.041,.062,.021,'amber',.005)
        m.beam((.973,.289,s*.213),(.973,.619,s*.206),.037,.038,IRON,.006)
        m.rod((.979,.574,.344*s),(.973,.364,.344*s),.012,'steel')
        m.rod((.61,.639,.263*s),(.581,.764,.112*s),.009,'black')
        m.rod((.622,.632,.128*s),(.57,.829,.128*s),.009,'black')
    stack(m,.526)
    # Protective headboard and two-bunk bed.
    m.box(.166,.613,0,.045,.52,.692,IRON,.016)
    for z in (-.316,.316):
        m.box(.165,.663,z,.057,.622,.047,orange,.01)
    for i in range(3):
        m.box(.167,.868+.044*i,0,.038,.022,.665,'steel')
    for x in (-.759,-.02):
        m.box(x,.368,0,.083,.056,.782,IRON,.011)
        for s in SIDES:
            m.beam((x,.351,s*.317),(x,.872,s*.352),.05,.055,orange,.008)
            m.box(x,.881,s*.353,.072,.044,.077,IRON,.006)
            m.box(x,.421,s*.346,.09,.117,.067,'steel',.009)
            for y in (.391,.443):
                m.cyl(x,y,s*.381,.013,.009,'chrome','z',8)
    for i,(y,z) in enumerate(((.493,-.193),(.493,0),(.493,.193),(.659,-.097),(.659,.097),(.825,0))):
        timber(m,y,z,i)
    # Twin load restraints with steel links, orange guards and ratchet housings.
    for x in (-.623,-.168):
        m.rod((x,.919,-.044),(x,.919,.044),.014,orange)
        for s in SIDES:
            a = (x,.923,s*.041)
            b = (x,.552,s*.292)
            m.rod(a,b,.011,IRON)
            for i in range(9):
                u = (i+.5)/9
                m.box(x,.923-.371*u,s*(.041+.251*u),.034,.029,.029,
                      ALLOY if i%2 else IRON,rot=(-.595*s,0,0))
            m.beam(b,(x,.356,s*.344),.029,.027,orange)
            m.box(x,.421,.335*s,.056,.087,.047,IRON,.007)
            m.cyl(x,.431,.359*s,.021,.015,'gold','z',8)
    m.box(-.935,.299,0,.05,.075,.742,red,.009)
    for z in (-.272,.272):
        m.box(-.963,.3,z,.013,.049,.128,'red',.004)


def dairy(m):
    white, blue, navy = m.primary, m.secondary, m.accent
    m.chassis(-.87,.861,.687,.358,navy)
    m.cab(.244,.855,.679,.356,.905,white,blue)
    # Narrow roof fairing above the cab.
    m.loft([(.243,.87,1.007,.566,.061),(.337,.888,.997,.57,.048),
            (.602,.892,.932,.546,.017)],white)
    m.box(.32,.997,0,.116,.035,.403,blue,.015)
    # Spun stainless barrel with dished end caps and blue saddle bands.
    x, y = -.323,.664
    m.cyl(x,y,0,.311,.891,'chrome','x',32)
    for end in (-.766,.12):
        m.ball(end,y,0,.093,.309,.309,'chrome',24,12)
        m.cyl(end,y,0,.318,.046,blue,'x',32)
    for bx in (-.666,.016):
        m.box(bx,.386,0,.083,.111,.522,blue,.015)
        m.cyl(bx,y,0,.319,.039,'steel','x',32)
        m.cyl(bx,y,0,.321,.022,white,'x',32)
        for s in SIDES:
            m.beam((bx,.368,s*.311),(bx,.543,s*.269),.031,.06,navy,.005)
    # Removable side sign and small cow medallion.
    for s in SIDES:
        m.box(x,y,s*.315,.569,.191,.039,blue,.018)
        m.box(x,y+.086,s*.336,.528,.009,.006,0x90EAFC)
        m.text('MILK',x+.083*s,y,s*.336,.096,'white',s)
        m.box(.565,.46,s*.34,.252,.067,.008,blue,.003)
        m.text('DAIRY',.565,.46,s*.345,.042,'white',s)
        cx = x-.181*s
        m.cyl(cx,y,s*.337,.079,.014,white,'z',18)
        m.cyl(cx,y+.03,s*.346,.043,.013,navy,'z',12)
        for d in SIDES:
            m.ball(cx+.045*d,y+.049,s*.351,.024,.014,.01,navy,8,4,rot=(0,0,.4*d))
            m.cyl(cx+.02*d,y+.024,s*.355,.006,.008,'white','z',6)
        m.box(cx,y-.012,s*.355,.091,.055,.018,0xFFA9AB,.009)
        for d in SIDES:
            m.cyl(cx+.021*d,y-.011,s*.365,.006,.008,navy,'z',6)
        pipe(m,[(-.783,.477,s*.224),(-.715,.395,s*.298),(.101,.395,s*.298),
                (.142,.462,s*.224)],.022,'steel')
        for dx in (-.558,-.141):
            m.cyl(dx,.395,s*.298,.028,.041,blue,'x',10)
    # Manway hatches, access catwalk, guard rails and folded rear ladder.
    for dx in (-.531,-.124):
        m.cyl(dx,.979,0,.103,.047,'steel',n=18)
        m.cyl(dx,1.007,0,.113,.02,blue,n=18)
        m.box(dx,1.024,0,.138,.021,.023,'chrome',.007)
        for i in range(4):
            m.cyl(dx+.091*cos(i*pi/2),1.018,.091*sin(i*pi/2),.009,.023,'gold',n=6)
    m.box(x,.94,.187,1.036,.024,.136,'steel',.008)
    for i in range(16):
        m.box(-.794+i*.062,.956,.187,.021,.009,.117,ALLOY)
    for dx in (-.805,-.54,-.253,.026,.164):
        m.cyl(dx,.996,.24,.008,.201,'steel',n=8)
    for h in (1.027,1.092):
        m.cyl(x,h,.24,.009,.999,'chrome','x',8)
    ladder(m,-.865,.171,.34,.973,.145,7,navy)
    # Outlet manifold and rear service panel.
    m.box(-.849,.454,-.123,.095,.187,.227,navy,.019)
    m.box(-.901,.455,-.124,.017,.151,.19,'steel',.006)
    for z in (-.17,-.082):
        m.cyl(-.935,.438,z,.033,.066,'chrome','x',12)
        m.cyl(-.972,.438,z,.027,.008,RUBBER,'x',12)
        m.cyl(-.931,.488,z,.01,.054,'gold',n=8)
        m.box(-.931,.516,z,.074,.014,.021,blue,.004)
    m.ring(-.878,.666,-.118,.102,.014,navy,'x',20,6)
    m.ring(-.896,.666,-.118,.076,.013,blue,'x',20,6)
    m.box(-.864,.767,-.12,.104,.03,.062,'steel',.007)
    m.box(-.856,.596,-.113,.081,.034,.054,'steel',.007)


def grain(m):
    ochre, cream, green = m.primary, m.secondary, m.accent
    m.chassis(-.874,.868,.692,.36,green)
    m.cab(.321,.862,.678,.358,.966,ochre,cream)
    stack(m,.36)
    # Sealed end walls and stepped sill below a pair of tapered gravity bins.
    m.box(-.326,.386,0,1.039,.076,.388,IRON,.017)
    for x in (-.585,-.075):
        m.loft([(x-.243,.602,.87,.663,.022), (x-.113,.426,.87,.663,.037),
                (x+.113,.426,.87,.663,.037),(x+.243,.602,.87,.663,.022)],cream)
        m.box(x,.436,0,.209,.067,.621,green,.019)
        for s in SIDES:
            m.box(x,.481,s*.339,.22,.032,.026,ochre,.005)
            m.box(x,.692,s*.339,.318,.177,.023,green,.011)
            m.text('GRAIN',x,.691,s*.352,.063,cream,s)
            for k in SIDES:
                m.beam((x+.108*k,.432,s*.33),(x+.235*k,.603,s*.33),.035,.04,ochre,.005)
            m.cyl(x,.413,s*.331,.028,.058,'steel','z',10)
            m.box(x,.414,s*.367,.132,.024,.025,'gold',.006,rot=(0,0,-.23))
        # Two visible piles rise above the open rim, with a few scattered kernels.
        grain_pile(m,x,.919,.24,.115,.295)
    m.box(-.324,.883,0,1.033,.078,.695,ochre,.016)
    for s in SIDES:
        m.box(.594,.493,s*.342,.213,.078,.009,cream,.003)
        m.text('A12',.594,.495,s*.348,.047,green,s)
        m.box(-.324,.925,s*.338,1.068,.064,.038,cream,.008)
        m.box(-.324,.84,s*.341,1.046,.034,.036,green,.006)
        m.box(-.324,.791,s*.337,1.047,.021,.031,ochre,.004)
        for x in (-.813,-.325,.163):
            m.box(x,.723,s*.352,.052,.442,.034,cream,.006)
            for y in (.553,.898):
                m.cyl(x,y,s*.375,.011,.014,'steel','z',7)
    for x in (-.821,-.327,.17):
        m.box(x,.927,0,.041,.072,.694,cream,.009)
        pipe(m, [(x,.936,-.333),(x,1.008,-.202),(x,1.013,.201),(x,.936,.333)],.012,'steel')
    # Rolled tarp and tie-downs.
    m.cyl(-.326,.977,-.351,.049,1.063,green,'x',14)
    for x in (-.746,-.536,-.32,-.113,.091):
        m.cyl(x,.977,-.351,.052,.029,IRON,'x',12)
    m.cyl(-.859,.977,-.351,.031,.056,'chrome','x',10)
    # Grain transfer auger folded along the right side. Elbow, pin and boot at the tip.
    m.cyl(-.842,.48,.185,.073,.347,'steel','z',14)
    m.cyl(-.842,.48,.36,.084,.056,green,'z',14)
    m.rod((-.842,.48,.35),(-.707,1.063,.331),.057,cream,14)
    m.ball(-.707,1.063,.331,.074,.074,.074,green,12,7)
    m.rod((-.707,1.063,.331),(.353,1.117,.271),.054,cream,16)
    for x in (-.581,-.114,.298):
        m.cyl(x,1.063+.051*(x+.707),.331-.056*(x+.707),.059,.043,green,'x',14)
    m.box(.352,1.107,.269,.132,.125,.135,green,.023)
    m.cyl(.357,1.017,.27,.063,.079,RUBBER,n=12,r2=.055)
    m.rod((.18,.931,.331),(.207,1.102,.283),.016,IRON)
    ladder(m,-.871,-.129,.364,.944,.161,6,green)
    m.box(-.848,.751,.095,.053,.169,.191,ochre,.011)
    m.box(-.877,.755,.095,.019,.128,.133,IRON,.006)
    for z in (.057,.095,.133):
        m.cyl(-.895,.744,z,.013,.032,'chrome','x',8)
        m.cyl(-.915,.744,z,.016,.017,'red','x',8)


def crate(m, x, y, z, full, variant):
    """Slatted wooden boxes, open handle gaps, apples, stems and small leaves."""
    pine, honey = 0xFFD080, 0xC77E34
    m.box(x,y+.014,z,.272,.028,.266,honey)
    for s in SIDES:
        for t in SIDES:
            m.box(x+s*.116,y+.092,z+t*.114,.032,.178,.032,honey)
        for j in range(3):
            wood = (0xE9A452,pine,0xF2B24E)[(j+variant)%3]
            m.box(x,y+.04+j*.058,z+s*.132,.271,.05,.015,wood)
            if j==2:
                for t in SIDES:
                    m.box(x+s*.135,y+.158,z+.091*t,.016,.054,.091,pine)
            else:
                m.box(x+s*.135,y+.04+j*.058,z,.016,.05,.261,wood)
        m.box(x,y+.099,z+s*.142,.135,.047,.007,0xFAEBC5)
        m.text('APPLE',x,y+.099,z+s*.146,.027,m.trim,s)
    if not full:
        return
    m.box(x,y+.109,z,.217,.042,.223,0x8C3A1C)
    for i in range(3):
        for j in range(3):
            seed = variant*9+i*3+j
            ax,ay,az = x+.075*(i-1), y+.17+.008*(seed%3), z+.074*(j-1)
            skin = (0xDC3033,0xB92231,0xED4032,0xFF6642,0xC02B2C)[seed%5]
            m.ball(ax,ay,az,.042,.044,.041,skin,7,5)
            m.rod((ax,ay+.031,az),(ax-.007,ay+.056,az),.004,0x622F19,5)
            if seed%2 == 1:
                m.ball(ax+.013,ay+.047,az,.019,.006,.01,0x5F9018,5,3,rot=(0,seed,.31))


def orchard(m):
    green, red, yellow = m.primary, m.secondary, m.accent
    # Short electric orchard runabout with a low footwell and raised bed.
    m.loft([(-.64,.22,.306,.48,.024),(-.566,.161,.303,.495,.03),
            (-.043,.154,.291,.442,.029),(.236,.143,.273,.437,.025),
            (.502,.177,.288,.468,.033)],m.trim)
    m.box(-.329,.294,0,.681,.053,.628,green,.013)
    m.box(.199,.265,0,.404,.032,.55,IRON,.009)
    for s in SIDES:
        m.box(.15,.24,s*.303,.227,.035,.098,ALLOY,.009)
        for i in range(4):
            m.box(.074+.048*i,.26,s*.316,.018,.009,.059,RUBBER)
        m.box(-.34,.326,s*.305,.665,.049,.038,green,.009)
        m.box(-.355,.325,s*.326,.598,.017,.01,yellow,.004)
        m.box(-.615,.239,s*.223,.107,.065,.109,RUBBER,.009)
        m.box(-.672,.24,s*.225,.017,.046,.086,'red',.006)
    m.box(-.645,.182,0,.074,.049,.558,RUBBER,.012)
    # Driver's station, short rounded hood, lamp pods and bumper.
    m.box(.113,.32,0,.213,.092,.416,green,.019)
    console(m,.124,.361,.263)
    m.loft([(.313,.254,.463,.432,.058),(.417,.249,.504,.594,.073),
            (.542,.246,.451,.571,.055),(.604,.284,.41,.478,.036)],green)
    m.box(.597,.337,0,.057,.077,.239,RUBBER,.015)
    m.box(.606,.246,0,.078,.055,.593,IRON,.011)
    for i in range(-3,4):
        m.box(.627,.34,.029*i,.011,.057,.012,m.trim,.004)
    m.box(.601,.396,0,.032,.034,.063,yellow,.009)
    for s in SIDES:
        m.cyl(.565,.384,s*.195,.066,.098,RUBBER,'x',12)
        m.cyl(.621,.384,s*.195,.054,.019,'chrome','x',12)
        m.cyl(.635,.384,s*.195,.044,.014,'lamp','x',12)
        m.box(.549,.361,s*.272,.063,.038,.022,'amber',.008)
        m.beam((.029,.315,.266*s),(.039,.868,.266*s),.031,.032,IRON,.007)
        m.beam((.491,.409,.265*s),(.402,.865,.255*s),.024,.026,IRON,.006)
        pipe(m, [(.042,.446,.269*s),(.204,.443,.277*s),(.238,.315,.268*s)],.011,IRON)
        m.rod((.447,.657,.262*s),(.436,.671,.34*s),.009,RUBBER)
        m.box(.431,.673,.345*s,.032,.081,.055,RUBBER,.008)
        m.box(.411,.673,.345*s,.009,.059,.042,'chrome',.004)
    m.box(.033,.631,0,.031,.027,.526,IRON,.007)
    canopy(m,.223,.861,.582,.649,yellow,green)
    m.box(.224,.893,0,.356,.026,.406,green,.012)
    m.box(.499,.837,0,.024,.041,.284,green,.009)
    # Two by two stack with the forward row carrying two more boxes.
    for i in range(2):
        for j in range(2):
            x,z = -.487+.292*i, -.142+.284*j
            crate(m,x,.321,z,i==0,i*2+j)
            if i:
                crate(m,x,.506,z,True,4+j)
    for s in SIDES:
        m.rod((-.59,.348,s*.299),(-.29,.69,s*.287),.008,red)
        m.rod((-.29,.69,s*.287),(-.068,.334,s*.301),.008,red)


def build(m):
    recipes = {
        'agri_tractor': tractor,
        'combine_harvester': combine,
        'rice_transplanter': rice,
        'sprayer_truck': sprayer,
        'logging_truck': logger,
        'milk_tanker': dairy,
        'grain_hauler': grain,
        'orchard_cart': orchard,
    }
    recipes[m.key](m)
