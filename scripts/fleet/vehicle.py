"""Shared running gear, commercial vehicle frames, cabs and marker lamps."""
from math import cos, sin, tau, pi
from geometry import Geometry, SIGNS

TRACKED = {'snowcat', 'bulldozer', 'excavator', 'mini_excavator'}


class Vehicle(Geometry):
    def chassis(self, rear, front, width, deck, color=None):
        wheel_front, wheel_rear = self.spec['wheels'][0], self.spec['wheels'][-1]
        z = width/2
        length, mid = front-rear, (front+rear)/2
        paint = color if color is not None else self.trim
        self.box(mid, deck-.0225, 0, length, .045, width, paint, .011)
        self.box(mid, deck-.061, 0, length-.07, .047, width*.72, 'black', .009)
        a, b = wheel_rear['x']+wheel_rear['r']+.035, wheel_front['x']-wheel_front['r']-.035
        for s in SIGNS:
            self.box(mid, deck-.082, s*width*.22, length-.12, .084, .035, 'black', .006)
            self.box(mid, deck-.028, s*z, length-.055, .012, .006, 'steel')
            if b > a+.14:
                tank_x, size = a+.32*(b-a), .6*(b-a)
                self.box(tank_x, deck-.118, (z-.082)*s, size, .135, .125,
                         'steel' if s > 0 else 'black', .022)
                for k in SIGNS:
                    self.box(tank_x+k*size*.31, deck-.119, (z-.081)*s, .019, .14, .133, 'black', .008)
                for i in range(2):
                    self.box(b-.17*(b-a), deck-.094-.066*i, s*(z-.055),
                             .30*(b-a), .016, .10, 'chrome', .005)
                self.box(b-.17*(b-a), deck-.106, s*(z-.111), .28*(b-a), .12, .018, 'black')
            for wh in (wheel_front, wheel_rear):
                if self.key == 'road_roller' and wh['steer']:
                    continue
                center = wh['x']
                axle_y = wh['y']
                rail_z = s*width*.22
                self.box(center, axle_y+.02, rail_z, .22, .029, .047, 'black', .006)
                for end in SIGNS:
                    self.beam((center+end*.105, axle_y+.02, rail_z),
                              (center+end*.143, deck-.084, rail_z), .019, .034, 'steel')
                self.rod((center, axle_y, rail_z), (center-.029, deck-.068, rail_z), .022, 'steel', 8)
                self.box(wh['x']-wh['r']-.025, deck-.112, s*(z-.049), .018, .152, .101, 'tire')
            self.box(rear-.005, deck-.067, s*z*.72, .043, .075, .168, 'black', .009)
            for i, light in enumerate(('lamp', 'red', 'amber')):
                self.box(rear-.029, deck-.067, s*(z*.72+(i-1)*.05), .013, .042, .043, light, .005)
            for t in (.08, .46, .92):
                self.box(rear+length*t, deck-.024, s*(z+.006), .05, .016, .009, 'amber')
        for s in SIGNS:
            self.box(rear+.015, deck-.081, s*.115, .036, .12, .026, 'black')
        self.box(rear-.008, deck-.064, 0, .022, .062, .158, 'black')
        self.box(rear, deck-.142, 0, .06, .05, width*.92, 'steel', .009)
        self.box(rear-.025, deck-.077, 0, .02, .054, .15, 'gold', .006)
        for z0 in (-.06, -.04, -.03, -.01, .02, .03, .044, .06):
            self.box(rear-.036, deck-.077, z0, .003, .024, .006, 'black')

    def cab(self, rear, front, width, base, top, color=None, roof=None):
        """Cab-over engine layout with a slanted windscreen and recessed glazing."""
        p = self.primary if color is None else color
        roof = p if roof is None else roof
        z = width/2
        d, h = front-rear, top-base
        mid, belt = (rear+front)/2, base+.475*h
        self.loft([(rear, base+.018, belt+.012, width-.055, .024),
                   (rear+.03, base, belt+.012, width, .028),
                   (front-.044, base, belt+.012, width, .028),
                   (front, base+.03, belt, width-.076, .032)], p)
        self.loft([(rear+.008, belt, top-.045, width-.06, .022),
                   (rear+.046, belt, top-.026, width-.036, .022),
                   (front-d*.215, belt, top-.026, width-.036, .021),
                   (front-.042, belt, top-.075, width-.068, .022),
                   (front-.012, belt, belt+.033, width-.083, .015)], 'glass')
        self.box(mid-.032, top-.022, 0, d-.038, .047, width-.006, roof, .018)
        self.box(mid-.042, top+.002, 0, d*.61, .013, width*.71, roof, .006)
        self.box(front-.048, top-.04, 0, .09, .025, width-.035, 'black', .008)
        self.box(front-.049, top-.027, 0, .092, .014, width-.038, p, .006)
        self.box(rear+.02, (belt+top)/2, 0, .026, top-belt, width-.073, p, .007)
        self.box(rear+.005, (belt+top)/2, 0, .008, h*.28, width*.6, 'glass', .003)
        for s in SIGNS:
            self.box(rear+.044, (belt+top)/2, s*(z-.024), .056, top-belt, .041, p, .008)
            self.beam((front-.033, belt, s*(z-.029)), (front-.074, top-.03, s*(z-.029)),
                      .033, .042, p, .006)
            self.box(mid-.01, belt+.005, s*(z-.013), d-.094, .024, .027, 'black', .005)
            self.box(front-.108, (belt+top)/2, s*(z-.017), .014, h*.46, .012, 'black')
            # Small door shut lines, latch and inset step.
            for xx in (rear+.062, front-.09):
                self.box(xx, base+h*.24, z*s, .005, h*.391, .004, 'black')
            self.box(mid-.014, base+.053, z*s, d-.152, .006, .004, 'black')
            self.box(rear+.115, belt-.064, z*s, .075, .025, .012, 'black', .005)
            self.box(rear+.115, belt-.059, (z+.008)*s, .064, .009, .008, 'chrome')
            self.box(mid-.02, base+.014, z*s, d-.141, .022, .045, 'steel', .007)
            self.box(mid-.013, belt-.029, z*s, d-.084, .014, .007, self.accent)
            # Rear-view mirror and arms.
            for yy in (belt+.07, top-.079):
                self.rod((front-.095, yy, s*(z-.022)), (front-.047, yy, s*(z+.049)), .008, 'black', 7)
            self.box(front-.05, (belt+top)/2-.009, s*(z+.05), .037, h*.273, .071, 'black', .012)
            self.box(front-.07, (belt+top)/2-.009, s*(z+.05), .006, h*.235, .057, 'chrome', .002)
            self.rod((front-.012, belt+.024, s*z*.38), (front-.017, belt+.071, s*z*.56), .006, 'black', 6)
            self.rod((front-.017, belt+.071, s*z*.88), (front-.013, belt+.044, s*z*.16), .007, 'black', 6)
            if self.key in ('ppeongtwigi', 'roasted_sweet_potato', 'milk_tanker'):
                # Round sealed beams and a two-tone belt for the older market trucks.
                for radius, offset, finish in ((.071, .005, 'black'), (.061, .022, 'chrome'),
                                               (.051, .036, 'lamp')):
                    self.cyl(front+offset, base+h*.222, s*z*.687, radius, .018, finish, 'x')
                self.cyl(front+.012, base+h*.392, s*z*.755, .019, .021, 'amber', 'x', 10)
                self.box(front+.004, belt-.024, s*z*.643, .009, .017, width*.20, roof)
                self.box(mid-.01, belt-.023, z*s, d-.084, .035, .009, roof)
                continue
            self.box(front+.003, base+h*.197, s*z*.686, .031, h*.186, width*.216, 'black', .01)
            self.box(front+.019, base+h*.207, s*z*.642, .016, h*.11, width*.135, 'lamp', .006)
            self.box(front+.018, base+h*.207, s*z*.824, .016, h*.105, width*.038, 'amber', .005)
            self.box(front+.018, base+h*.126, s*z*.681, .011, .012, width*.17, 'chrome')
        self.box(front+.009, base+.027, 0, .066, .076, width*.99, 'black', .018)
        self.box(front+.039, base+.025, 0, .012, .028, width*.83, 'chrome', .005)
        if self.key in ('snow_plow', 'fire_ladder', 'cement_mixer', 'crane_truck'):
            self.box(front+.012, base+h*.255, 0, .04, h*.382, width*.428, 'black', .016)
            for i in range(-5, 6):
                self.box(front+.035, base+h*.255, i*width*.034, .01, h*.306, .009, 'steel')
            self.box(front+.041, base+h*.281, 0, .009, .032, .11, 'chrome', .004)
            self.box(front+.046, base+.021, 0, .014, .039, width*.42, 'black', .005)
        else:
            self._grille(front, belt, width, h)
        for i in range(-2, 3):
            self.box(front-.016, top-.012, width*i*.16, .022, .022, .036, 'amber', .005)

    def _grille(self, front, belt, width, h):
        self.box(front+.013, belt-.138*h, 0, .031, h*.222, width*.428, 'black', .012)
        for i in range(4):
            self.box(front+.032, belt-h*(.064+.048*i), 0, .009, .009, width*.382, 'steel')
        self.box(front+.042, belt-h*.13, 0, .018, .04, .04, 'chrome', .005, (pi/4, 0, 0))

    def beacon(self, x, y, z, color='amber'):
        self.cyl(x, y+.012, z, .056, .024, 'black')
        with self.part('Beacon', (x, y, z)):
            self.cyl(x, y+.052, z, .046, .062, color, r2=.041)
            self.cyl(x, y+.085, z, .04, .008, 'lamp')
            self.box(x+.042, y+.053, z, .012, .048, .029, 'lamp', .005)
            self.box(x-.043, y+.053, z, .01, .055, .026, 'steel')

    def wheels(self):
        self.wheel_meta = {}
        tracked = self.key in TRACKED
        for i, spec in enumerate(self.spec['wheels']):
            if self.key == 'road_roller' and spec['steer']:
                continue  # the machine's live steel drum takes the place of those wheels
            name = 'Wheel_'+str(i)
            x, y, z, r, w = (spec[k] for k in ('x', 'y', 'z', 'r', 'w'))
            sign = 1 if z >= 0 else -1
            if z > 0:
                self.rod((x, y, -z), (x, y, z), .16*r, 'black', 8)
            if z:
                self.rod((x-.08, y+.55*r, z*.47), (x, y, z*.87), .077*r, 'steel', 8)
            if spec['style'] == 'caster_drive':
                for s in SIGNS:
                    self.beam((x, y, z+s*w*.58), (x-.024, y+1.12*r, z+s*w*.58),
                              .023, .012, 'steel', .004)
                self.box(x-.024, y+1.12*r, z, .04, .024, w*1.4, 'black', .005)
            self.wheel_meta[name] = {'steer': bool(spec['steer'] and not tracked),
                                     'camber': sign*spec.get('camber', 0)}
            with self.part(name, (x, y, z)):
                self._wheel(x, y, z, r, w, spec['style'], spec.get('rim'), tracked)

    def _wheel(self, x, y, z, r, w, style, rim, tracked):
        sign = 1 if z >= 0 else -1
        lugged = style == 'agri_vlug' and not tracked
        spoked = style == 'spoked_rearcar'
        formula = self.key == 'formula_racer'
        tire = r*(.93 if lugged else 1)
        if spoked:
            self.ring(x, y, z, r*.86, r*.14, 'black', 'z', 24, 8)
            self.ring(x, y, z, r*.72, .048*r, 'chrome', 'z', 24, 5)
            for i in range(16):
                a = tau*i/16
                self.rod((x, y, z+(-1)**i*w*.27), (x+r*.72*cos(a), y+r*.72*sin(a), z),
                         r*.021, 'steel', 5)
            self.cyl(x, y, z, .185*r, w, 'gold', 'z', 12)
            return
        wall = .71 if formula else .60
        self.cyl(x, y, z, tire, w*wall, 'tire', 'z', 24)
        for s in SIGNS:
            self.cyl(x, y, z+s*w*(.24+wall*.25), tire*(1 if s > 0 else .88),
                     w*(.48-wall*.5), 'tire', 'z', 24, tire*(.88 if s > 0 else 1))
        if lugged:
            for i in range(14):
                a = tau*i/14
                for s in SIGNS:
                    self.box(x+r*.947*cos(a), y+r*.947*sin(a), z+s*w*.21,
                             .092*r, .15*r, w*.47, 0x30333B, rot=(s*.43, 0, a))
        if formula or self.key == 'monster_truck':
            self.ring(x, y, z+sign*w*.486, r*.753, .014*r,
                      self.accent if formula else self.secondary, n=24, k=4)
        if not z:
            # Both sides of a tricycle's fork are visible.
            self._hub(x, y, z, r, w, style, rim, tracked, -1, lugged)
        self._hub(x, y, z, r, w, style, rim, tracked, sign, lugged)

    def _hub(self, x, y, z, r, w, style, rim, tracked, sign, lugged):
        face = z+sign*.48*w
        alloy = style == 'rally_alloy'
        cap = {'rimGold': 0xFEC451, 'rimBronze': 0xC88948, 'ironDark': 0x495367}.get(rim, 'chrome')
        if tracked:
            cap = self.primary
        self.cyl(x, y, face, .615*r, .024*w, cap, 'z', 20)
        self.cyl(x, y, face+sign*.015*w, .535*r, .018*w, 0x323844 if alloy else 'steel', 'z', 20)
        for j in range(6 if alloy else 8):
            a = tau*j/(6 if alloy else 8)
            if alloy:
                self.box(x+r*.322*cos(a), y+r*.322*sin(a), face+sign*.032*w,
                         r*.46, r*.092, w*.029, cap, rot=(0, 0, a+.14))
            else:
                self.cyl(x+r*.413*cos(a), y+r*.413*sin(a), face+sign*.032*w,
                         r*.063, .018*w, 'black', 'z', 7)
            self.cyl(x+r*.203*cos(a), y+r*.203*sin(a), face+sign*.055*w, r*.032, .048*w, 'gold', 'z', 6)
        self.cyl(x, y, face+sign*.044*w, .162*r, .10*w, self.accent if lugged else cap, 'z', 12)
