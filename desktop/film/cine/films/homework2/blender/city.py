# HOMEWORK v2 — the night city in 2026, seen from high up, the paper plane over it (Cycles). Film coordinates (y up) through V().
# What makes a night city read as real (and what made the first one fake): buildings that differ (heights, kinds, floor heights, balconies,
# roof clutter), windows lit unevenly per building and per window in several colour temperatures, most windows of a home dark,
# street lights that light the roads and the trees from below, traffic, haze that swallows the distance, skyglow instead of stars, glare.
import bpy, bmesh, math, os, random, time
from mathutils import Vector, Matrix, Euler
OUT = os.path.expanduser('~/Videos/VideoStudio/Cine/Homework2/plates'); os.makedirs(OUT, exist_ok=True)
def V(x, y, z): return Vector((x, -z, y))
sc = bpy.context.scene; _log = []; _T0 = time.time(); rnd = random.Random(P.get('seed', 11))
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
def pick_gpu(sc):
    cpx = bpy.context.preferences.addons['cycles'].preferences; chosen = None
    for kind in ('OPTIX', 'CUDA'):
        try:
            cpx.compute_device_type = kind
            try: cpx.refresh_devices()
            except Exception: cpx.get_devices()
            ds = [d for d in cpx.devices if d.type == kind]; _log.append(kind + ': ' + ', '.join(d.name for d in ds))
            if ds:
                for d in cpx.devices: d.use = (d.type == kind)
                chosen = kind; break
        except Exception as e: _log.append(kind + ' error ' + str(e))
    sc.cycles.device = 'GPU' if chosen else 'CPU'; _log.append('device ' + sc.cycles.device + ' ' + str(chosen))
def hexc(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (a,)
Y0 = P.get('street', -70.0)        # the street, 78 m below the flat's window
HD = P.get('hazeDist', 1100.0)     # metres at which the haze has taken 63% of a thing
DAWN = P.get('tod') == 'dawn'; KG = 0.22 if DAWN else 1.0     # at dawn most windows are out and the street lamps are off
HAZE = hexc(P.get('hazeCol', '#d6b4a6' if DAWN else '#4e4650')); HAZEK = P.get('hazeGlow', 0.85 if DAWN else 0.26)

# ---------------------------------------------------------------- shared: haze over any surface (distance from the lens)
def with_haze(m):
    nt = m.node_tree; out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); src = out.inputs['Surface'].links[0].from_socket
    cam = nt.nodes.new('ShaderNodeCameraData'); dv = nt.nodes.new('ShaderNodeMath'); dv.operation = 'DIVIDE'; dv.inputs[1].default_value = HD; nt.links.new(cam.outputs['View Distance'], dv.inputs[0])
    ng = nt.nodes.new('ShaderNodeMath'); ng.operation = 'MULTIPLY'; ng.inputs[1].default_value = -1.0; nt.links.new(dv.outputs[0], ng.inputs[0])
    ex = nt.nodes.new('ShaderNodeMath'); ex.operation = 'EXPONENT'; nt.links.new(ng.outputs[0], ex.inputs[0])
    fac = nt.nodes.new('ShaderNodeMath'); fac.operation = 'SUBTRACT'; fac.inputs[0].default_value = 1.0; nt.links.new(ex.outputs[0], fac.inputs[1])
    he = nt.nodes.new('ShaderNodeEmission'); he.inputs['Color'].default_value = HAZE; he.inputs['Strength'].default_value = HAZEK
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(fac.outputs[0], mx.inputs[0]); nt.links.new(src, mx.inputs[1]); nt.links.new(he.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs['Surface'])
    return m
def plain(name, col, rough=0.7, metal=0.0, emit=None, ek=0.0, haze=True):
    m = bpy.data.materials.new(name); m.use_nodes = True; bs = m.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = hexc(col); bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metal
    if emit: bs.inputs['Emission Color'].default_value = hexc(emit); bs.inputs['Emission Strength'].default_value = ek
    return with_haze(m) if haze else m

# ---------------------------------------------------------------- facades: one material per kind of building, varied per building by the 'bid' attribute
def facade(name, wall, wall2, glassc, bw, rh, mortar_w, lit_frac, temps, glow, rough=0.8, glassy=False, ws=1.0, litW=None):
    """bw, rh: window module (m); mortar_w: wall between windows (m). lit_frac: share of windows lit on an average building.
       temps: [(colour, weight)] colour temperatures of lit rooms. Brick texture on (x + y, z) so both wall directions get windows."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']; N = nt.nodes.new; Lk = nt.links.new
    geo = N('ShaderNodeNewGeometry'); sp = N('ShaderNodeSeparateXYZ'); Lk(geo.outputs['Position'], sp.inputs[0])
    at = N('ShaderNodeAttribute'); at.attribute_name = 'bid'
    off = N('ShaderNodeMath'); off.operation = 'MULTIPLY'; off.inputs[1].default_value = 97.0; Lk(at.outputs['Fac'], off.inputs[0])
    hx = N('ShaderNodeMath'); hx.operation = 'ADD'; Lk(sp.outputs['X'], hx.inputs[0]); Lk(sp.outputs['Y'], hx.inputs[1])
    hx2 = N('ShaderNodeMath'); hx2.operation = 'ADD'; Lk(hx.outputs[0], hx2.inputs[0]); Lk(off.outputs[0], hx2.inputs[1])
    zz0 = N('ShaderNodeMath'); zz0.operation = 'SUBTRACT'; Lk(sp.outputs['Z'], zz0.inputs[0]); zz0.inputs[1].default_value = Y0 - 0.6
    zz = N('ShaderNodeMath'); zz.operation = 'MULTIPLY'; Lk(zz0.outputs[0], zz.inputs[0]); zz.inputs[1].default_value = ws
    cb = N('ShaderNodeCombineXYZ'); Lk(hx2.outputs[0], cb.inputs['X']); Lk(zz.outputs[0], cb.inputs['Y'])
    def brick(shift, bw=bw, mort=0.0):
        b = N('ShaderNodeTexBrick'); b.offset = 0.0; b.squash = 1.0; b.inputs['Scale'].default_value = 1.0; b.inputs['Brick Width'].default_value = bw; b.inputs['Row Height'].default_value = rh * ws
        b.inputs['Mortar Size'].default_value = mortar_w / 2; b.inputs['Mortar Smooth'].default_value = 0.0; b.inputs['Bias'].default_value = 0.0
        b.inputs['Color1'].default_value = (1, 1, 1, 1); b.inputs['Color2'].default_value = (0, 0, 0, 1); b.inputs['Mortar'].default_value = (mort, mort, mort, 1)
        if shift:
            mp = N('ShaderNodeMapping'); mp.inputs['Location'].default_value = (shift * bw * 7.0, shift * rh * ws * 3.0, 0); Lk(cb.outputs[0], mp.inputs['Vector']); Lk(mp.outputs[0], b.inputs['Vector'])
        else: Lk(cb.outputs[0], b.inputs['Vector'])
        bw_ = N('ShaderNodeRGBToBW'); Lk(b.outputs['Color'], bw_.inputs[0]); return b, bw_
    b1, r1 = brick(0); b2, r2 = brick(1.37, litW or bw); b3, r3 = brick(2.71, litW or bw)
    if litW: _, r1 = brick(0.53, litW, 1.0)          # offices: a lit stretch runs across several panes of a floor
    inwin = N('ShaderNodeMath'); inwin.operation = 'SUBTRACT'; inwin.inputs[0].default_value = 1.0; Lk(b1.outputs['Fac'], inwin.inputs[1])
    # a window is lit when its random (r1, spread over 0..1) is below the building's own share (lit_frac shifted by bid)
    sh = N('ShaderNodeMapRange'); sh.inputs['To Min'].default_value = lit_frac * 0.35; sh.inputs['To Max'].default_value = min(0.95, lit_frac * 1.8); Lk(at.outputs['Fac'], sh.inputs['Value'])
    rr = N('ShaderNodeMapRange'); rr.inputs['From Min'].default_value = 0.0; rr.inputs['From Max'].default_value = 1.0; Lk(r1.outputs[0], rr.inputs['Value'])
    lit = N('ShaderNodeMath'); lit.operation = 'LESS_THAN'; Lk(rr.outputs[0], lit.inputs[0]); Lk(sh.outputs[0], lit.inputs[1])
    sidew = N('ShaderNodeSeparateXYZ'); Lk(geo.outputs['Normal'], sidew.inputs[0]); ab = N('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; Lk(sidew.outputs['Z'], ab.inputs[0])
    side = N('ShaderNodeMath'); side.operation = 'LESS_THAN'; side.inputs[1].default_value = 0.5; Lk(ab.outputs[0], side.inputs[0])
    w1 = N('ShaderNodeMath'); w1.operation = 'MULTIPLY'; Lk(inwin.outputs[0], w1.inputs[0]); Lk(side.outputs[0], w1.inputs[1])
    l1 = N('ShaderNodeMath'); l1.operation = 'MULTIPLY'; Lk(w1.outputs[0], l1.inputs[0]); Lk(lit.outputs[0], l1.inputs[1])
    # colour temperature per window (r2) through a constant ramp of the given weights
    ramp = N('ShaderNodeValToRGB'); cr = ramp.color_ramp; cr.interpolation = 'CONSTANT'; tot = sum(w for _, w in temps); acc = 0.0
    cr.elements[0].color = hexc(temps[0][0]); cr.elements[1].position = 1.0; cr.elements[1].color = hexc(temps[-1][0])
    for c, w in temps[:-1]:
        acc += w / tot
        if acc < 0.999: e = cr.elements.new(acc); e.color = hexc(temps[temps.index((c, w)) + 1][0])
    Lk(r2.outputs[0], ramp.inputs[0])
    # brightness per window (r3) and a soft fall-off inside the window (a curtain, a lamp in one corner)
    br = N('ShaderNodeMapRange'); br.inputs['To Min'].default_value = 0.25; br.inputs['To Max'].default_value = 1.0; Lk(r3.outputs[0], br.inputs['Value'])
    nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.9; nz.inputs['Detail'].default_value = 2; Lk(cb.outputs[0], nz.inputs['Vector'])
    nzr = N('ShaderNodeMapRange'); nzr.inputs['From Min'].default_value = 0.3; nzr.inputs['From Max'].default_value = 0.7; nzr.inputs['To Min'].default_value = 0.45; nzr.inputs['To Max'].default_value = 1.15; Lk(nz.outputs['Fac'], nzr.inputs['Value'])
    e1 = N('ShaderNodeMath'); e1.operation = 'MULTIPLY'; Lk(l1.outputs[0], e1.inputs[0]); Lk(br.outputs[0], e1.inputs[1])
    e2 = N('ShaderNodeMath'); e2.operation = 'MULTIPLY'; Lk(e1.outputs[0], e2.inputs[0]); Lk(nzr.outputs[0], e2.inputs[1])
    e3 = N('ShaderNodeMath'); e3.operation = 'MULTIPLY'; e3.inputs[1].default_value = glow; Lk(e2.outputs[0], e3.inputs[0])
    Lk(ramp.outputs[0], bs.inputs['Emission Color']); Lk(e3.outputs[0], bs.inputs['Emission Strength'])
    # the wall: a paint per building (bid), weathered with large stains; the glass dark and glossy
    pal = N('ShaderNodeMix'); pal.data_type = 'RGBA'; Lk(at.outputs['Fac'], pal.inputs['Factor']); pal.inputs['A'].default_value = hexc(wall); pal.inputs['B'].default_value = hexc(wall2)
    st = N('ShaderNodeTexNoise'); st.inputs['Scale'].default_value = 0.12; st.inputs['Detail'].default_value = 9; st.inputs['Roughness'].default_value = 0.65; Lk(geo.outputs['Position'], st.inputs['Vector'])
    dm = N('ShaderNodeMix'); dm.data_type = 'RGBA'; dm.blend_type = 'MULTIPLY'; dm.inputs['Factor'].default_value = 0.7; Lk(pal.outputs['Result'], dm.inputs['A']); Lk(st.outputs['Color'], dm.inputs['B'])
    col = N('ShaderNodeMix'); col.data_type = 'RGBA'; Lk(w1.outputs[0], col.inputs['Factor']); Lk(dm.outputs['Result'], col.inputs['A']); col.inputs['B'].default_value = hexc(glassc); Lk(col.outputs['Result'], bs.inputs['Base Color'])
    rg = N('ShaderNodeMapRange'); Lk(w1.outputs[0], rg.inputs['Value']); rg.inputs['To Min'].default_value = rough; rg.inputs['To Max'].default_value = 0.06; Lk(rg.outputs[0], bs.inputs['Roughness'])
    if glassy: bs.inputs['Metallic'].default_value = 0.3
    return with_haze(m)
WARM, NEUT, COOL, TV = '#ffb15e', '#ffd49a', '#e4eeff', '#9cb8ff'
RES = facade('residential', '#a89a86', '#c4b8a0', '#0c1016', 2.3, 3.0, 0.9, P.get('litRes', 0.24), [(WARM, 4), (COOL, 4), (NEUT, 2), (TV, 0.6)], P.get('glowRes', 1.4) * KG, ws=0.6)
OLD = facade('oldblocks', '#8e7e6c', '#9a8a70', '#0c0e12', 2.0, 3.1, 0.8, P.get('litOld', 0.22), [(WARM, 6), (COOL, 3), (NEUT, 1)], P.get('glowOld', 1.2) * KG, rough=0.9, ws=0.6)
OFF = facade('offices', '#2a3038', '#3a4048', '#101a26', 1.5, 3.9, 0.14, P.get('litOff', 0.2), [('#dfe6f0', 6), (NEUT, 2), (WARM, 1)], P.get('glowOff', 0.4) * KG, rough=0.3, glassy=True, litW=90.0)
def concrete(name, col, col2, stain='#2a2826', k_=0.55):
    """weathered concrete: a slow mottle, dark rain stains, a fine rough bump"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']; N = nt.nodes.new; Lk = nt.links.new
    geo = N('ShaderNodeNewGeometry'); n1 = N('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 0.35; n1.inputs['Detail'].default_value = 6; Lk(geo.outputs['Position'], n1.inputs['Vector'])
    r1 = N('ShaderNodeValToRGB'); r1.color_ramp.elements[0].color = hexc(col2); r1.color_ramp.elements[1].color = hexc(col); Lk(n1.outputs['Fac'], r1.inputs[0])
    n2 = N('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 0.09; n2.inputs['Detail'].default_value = 8; n2.inputs['Roughness'].default_value = 0.7; Lk(geo.outputs['Position'], n2.inputs['Vector'])
    st = N('ShaderNodeMapRange'); st.inputs['From Min'].default_value = 0.52; st.inputs['From Max'].default_value = 0.68; Lk(n2.outputs['Fac'], st.inputs['Value'])
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; Lk(st.outputs[0], mx.inputs['Factor']); Lk(r1.outputs[0], mx.inputs['A']); mx.inputs['B'].default_value = hexc(stain)
    fk = N('ShaderNodeMath'); fk.operation = 'MULTIPLY'; fk.inputs[1].default_value = k_; Lk(st.outputs[0], fk.inputs[0]); Lk(fk.outputs[0], mx.inputs['Factor'])
    Lk(mx.outputs['Result'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.92
    n3 = N('ShaderNodeTexNoise'); n3.inputs['Scale'].default_value = 25; Lk(geo.outputs['Position'], n3.inputs['Vector']); bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.25; Lk(n3.outputs['Fac'], bu.inputs['Height']); Lk(bu.outputs['Normal'], bs.inputs['Normal'])
    return with_haze(m)
SLAB = concrete('slab', '#a69e8e', '#8c8474', '#4a4640'); ROOF = concrete('roof', '#64605a', '#4e4b46', '#262422', 0.7); TANK = plain('tank', '#1c2022', 0.45); ROOMS = concrete('roofroom', '#9a9284', '#807868', '#3a3632')
SOLAR = plain('solar', '#14203a', 0.12, 0.4); WHITE = plain('whitetank', '#d8d8d2', 0.5); ACU = plain('acunit', '#c4c4be', 0.45, 0.2); BULB = plain('roofbulb', '#ffd8a0', 0.4, emit='#ffc880', ek=25.0)
def leaves(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']; N = nt.nodes.new; Lk = nt.links.new
    geo = N('ShaderNodeNewGeometry'); vo = N('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 7; Lk(geo.outputs['Position'], vo.inputs['Vector'])
    r1 = N('ShaderNodeValToRGB'); r1.color_ramp.elements[0].color = hexc('#1a2a12'); r1.color_ramp.elements[1].color = hexc('#3a5a26'); Lk(vo.outputs['Distance'], r1.inputs[0]); Lk(r1.outputs[0], bs.inputs['Base Color'])
    bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.9; Lk(vo.outputs['Distance'], bu.inputs['Height']); Lk(bu.outputs['Normal'], bs.inputs['Normal']); bs.inputs['Roughness'].default_value = 0.8
    bs.inputs['Subsurface Weight'].default_value = 0.15; return with_haze(m)
TREE = leaves('tree'); ROAD = plain('road', '#1c1c1e', 0.55); WALK = plain('walk', '#4a4640', 0.85); GROUNDM = plain('blockground', '#2a2824', 0.9)
def downlight(name, col, ek):
    m = plain(name, '#2a2c2e', 0.5, emit=col, ek=0.0); nt = m.node_tree; bs = nt.nodes['Principled BSDF']; geo = nt.nodes.new('ShaderNodeNewGeometry'); s = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Normal'], s.inputs[0])
    lt = nt.nodes.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'; lt.inputs[1].default_value = -0.5; nt.links.new(s.outputs['Z'], lt.inputs[0]); mk = nt.nodes.new('ShaderNodeMath'); mk.operation = 'MULTIPLY'; mk.inputs[1].default_value = ek
    nt.links.new(lt.outputs[0], mk.inputs[0]); nt.links.new(mk.outputs[0], bs.inputs['Emission Strength']); return m
LAMPHEAD = downlight('lamphead', '#ffc078', 0.0 if DAWN else 40.0); LEDHEAD = downlight('ledhead', '#eef2ff', 0.0 if DAWN else 50.0)
HEAD = plain('carhead', '#fff4e0', 0.3, emit='#fff1dc', ek=40.0); TAIL = plain('cartail', '#ff3020', 0.3, emit='#ff2a18', ek=30.0); RED = plain('aviation', '#ff2a1a', 0.3, emit='#ff2a1a', ek=60.0)

# ---------------------------------------------------------------- geometry, collected per material in bmeshes (fast)
BMS = {}
def bmfor(key):
    if key not in BMS: b = bmesh.new(); b.verts.layers.float.new('bid'); BMS[key] = b
    return BMS[key]
# bmesh.ops on a mesh that keeps growing walk the whole mesh each call (0.13 s a tree by the thousandth): copy small templates in by hand instead
TMPL = {}
def _tmpl(kind):
    b = bmesh.new()
    if kind == 'ico': bmesh.ops.create_icosphere(b, subdivisions=2, radius=1.0)
    elif kind == 'cube': bmesh.ops.create_cube(b, size=1.0)
    else: bmesh.ops.create_cone(b, cap_ends=True, segments=int(kind[3:]), radius1=1.0, radius2=1.0, depth=1.0)
    b.verts.index_update(); vs = [v.co.copy() for v in b.verts]; fs = [[v.index for v in f.verts] for f in b.faces]; b.free(); return vs, fs
def addt(key, kind, M, bid=0.0):
    if kind not in TMPL: TMPL[kind] = _tmpl(kind)
    vs, fs = TMPL[kind]; b = bmfor(key); lay = b.verts.layers.float['bid']; nv = [b.verts.new(M @ c) for c in vs]
    for v in nv: v[lay] = bid
    for f in fs: b.faces.new([nv[i] for i in f])
    return nv
def box(key, cx, y0, cz, w, h, d, bid=0.0, rot=0.0):
    addt(key, 'cube', Matrix.Translation(V(cx, y0 + h / 2, cz)) @ Matrix.Rotation(-rot, 4, 'Z') @ Matrix.Diagonal((w, d, h, 1)), bid)
def cyl(key, cx, y0, cz, r, h, seg=12):
    addt(key, 'cyl%d' % seg, Matrix.Translation(V(cx, y0 + h / 2, cz)) @ Matrix.Diagonal((r, r, h, 1)))
def blob(key, cx, cy, cz, r):
    """a tree's crown: three to five lumps of leaves around the top of the trunk"""
    for i in range(3 + int(rnd.random() * 3)):
        rr = r * (0.45 + rnd.random() * 0.3); a_ = rnd.random() * math.tau; d_ = r * 0.55 * rnd.random()
        nv = addt(key, 'ico', Matrix.Translation(V(cx + math.cos(a_) * d_, cy + (rnd.random() - 0.3) * r * 0.5, cz + math.sin(a_) * d_)) @ Matrix.Diagonal((rr, rr, rr * 0.85, 1)))
        for v in nv: v.co += Vector(((rnd.random() - 0.5) * rr * 0.3, (rnd.random() - 0.5) * rr * 0.3, (rnd.random() - 0.5) * rr * 0.25))
CAM = Vector(P.get('cityCam', P.get('cam', [-147.7, 8.75, -9.55]))); PATH_Z = P.get('pathZ', -10.0)
lamps = []; cars = []; roofbulbs = []
def building(cx, cz, w, d, h, kind, near):
    bid = rnd.random(); key = ('off', 'res', 'old')[kind]
    if kind == 0 and h > 60:                                   # an office tower: a podium, then the tower, maybe a setback
        box('res' if rnd.random() < 0.3 else 'off', cx, Y0, cz, w, 12, d, bid); y = Y0 + 12; ww, dd, hh = w * 0.8, d * 0.8, h - 12
        if hh > 80 and rnd.random() < 0.6: box('off', cx, y, cz, ww, hh * 0.65, dd, bid); y += hh * 0.65; ww *= 0.78; dd *= 0.78; hh *= 0.35
        box('off', cx, y, cz, ww, hh, dd, bid); y += hh
        box('roomr', cx, y, cz, ww * 0.4, 4.5, dd * 0.4)
        if h > 110: cars.append(('red', cx, y + 4.8, cz))
        return
    box(key, cx, Y0, cz, w, h, d, bid)
    fl = 3.0 if kind == 1 else 3.1; nfl = int(h / fl)
    if near and kind == 1:                                     # balconies on the face toward the avenue, every floor; slabs at each floor
        for f in range(1, nfl):
            y = Y0 + f * fl - 0.08
            for s in (-1, 1):
                if rnd.random() < 0.7: box('slab', cx + (rnd.random() - 0.5) * w * 0.5, y, cz + s * (d / 2 + 0.6), w * 0.35, 0.14, 1.2); box('slab', cx, y + 0.5, cz + s * (d / 2 + 1.15), w * 0.35, 1.0, 0.08) if rnd.random() < 0.5 else None
    elif near:
        for f in range(1, nfl): box('slab', cx, Y0 + f * fl - 0.06, cz, w + 0.25, 0.12, d + 0.25)
    box('slab', cx, Y0 + h, cz, w, 1.0, d)                     # parapet
    box('roof', cx, Y0 + h, cz, w - 0.3, 0.15, d - 0.3)
    if near or h > 30:
        box('roomr', cx + (rnd.random() - 0.5) * w * 0.3, Y0 + h, cz + (rnd.random() - 0.5) * d * 0.3, 3.2, 2.8, 3.6)          # the stair head
        for _ in range(1 + int(rnd.random() * 3)): cyl('tank', cx + (rnd.random() - 0.5) * w * 0.7, Y0 + h + 0.15, cz + (rnd.random() - 0.5) * d * 0.7, 0.6 + rnd.random() * 0.3, 1.2 + rnd.random() * 0.5)
        if rnd.random() < 0.3: box('tank', cx + (rnd.random() - 0.5) * w * 0.6, Y0 + h + 0.15, cz + (rnd.random() - 0.5) * d * 0.6, 0.9, 0.7, 0.4)
    if near:
        top = Y0 + h + 0.15
        for _ in range(int(rnd.random() * 3)):                 # solar water heaters: a dark panel and a white tank along its top
            sx, sz = cx + (rnd.random() - 0.5) * w * 0.6, cz + (rnd.random() - 0.5) * d * 0.6; box('solar', sx, top + 0.35, sz, 2.0, 0.08, 1.1); box('white', sx, top + 0.75, sz - 0.6, 2.0, 0.38, 0.38)
        for _ in range(int(rnd.random() * 4)):                 # outdoor AC units along the parapet
            e = rnd.choice((-1, 1)); box('acu', cx + (rnd.random() - 0.5) * w * 0.8, top, cz + e * (d / 2 - 0.6), 0.85, 0.6, 0.32)
        if rnd.random() < 0.4: cyl('tank', cx + (rnd.random() - 0.5) * w * 0.5, top, cz + (rnd.random() - 0.5) * d * 0.5, 0.02, 1.6, 6); cyl('dish', cx, top + 1.6, cz, 0.35, 0.05, 16)
        if rnd.random() < 0.35:                                # a bare bulb over the stair-head door
            box('bulb', cx, top + 2.2, cz + 1.85, 0.12, 0.12, 0.12); roofbulbs.append((cx, top + 2.1, cz + 2.1))
        if kind != 0:
            for f in range(1, nfl):
                for s in (-1, 1):
                    if rnd.random() < 0.18: box('acu', cx + (rnd.random() - 0.5) * w * 0.7, Y0 + f * fl - 1.0, cz + s * (d / 2 + 0.2), 0.8, 0.55, 0.3)
# the plan: a grid of blocks 70 m with streets of 14 m; the main avenue (32 m) under the flight path, running out along -x to the horizon
BLK, STR = 70.0, 14.0; AV = 34.0
XMAX, XMIN, ZR = P.get('xmax', -96.0), P.get('xmin', -2600.0), P.get('zr', 1400.0)
def is_avenue(z0, z1): return z0 < PATH_Z + AV / 2 and z1 > PATH_Z - AV / 2
x = XMAX
while x > XMIN:
    dist = abs(x - CAM.x); far = dist > 900
    z = PATH_Z + AV / 2
    for sgn in (1, -1):
        zc = PATH_Z + sgn * AV / 2
        while abs(zc - PATH_Z) < ZR * (1 - 0.3 * (dist / 2600)):
            z0, z1 = (zc, zc + sgn * BLK) if sgn > 0 else (zc + sgn * BLK, zc)
            bz0, bz1 = min(z0, z1), max(z0, z1)
            near = math.hypot(x - BLK / 2 - CAM.x, (bz0 + bz1) / 2 - CAM.z) < 520
            dcen = math.hypot(x + 1500, (bz0 + bz1) / 2 + 380)                              # a business district out ahead and to the left
            cbd = math.exp(-(dcen / 380) ** 2); nearc = math.exp(-(math.hypot(x - BLK / 2 - CAM.x, (bz0 + bz1) / 2 - CAM.z) / 450) ** 2)
            # parcels in the block
            nx = 2 if rnd.random() < 0.6 else 3; nz = 2 if rnd.random() < 0.7 else 1
            for i in range(nx):
                for j in range(nz):
                    pw, pd = BLK / nx, BLK / nz; px = x - (i + 0.5) * pw; pz = bz0 + (j + 0.5) * pd
                    if rnd.random() < 0.08: continue                                        # an empty plot
                    r = rnd.random()
                    if r < 0.06 + 0.7 * cbd: kind, h = 0, 36 + rnd.random() ** 1.5 * (70 + 170 * cbd) * (1 - 0.5 * nearc)
                    elif r < 0.6: kind, h = 1, 3.0 * (4 + int(rnd.random() ** 1.8 * (18 - 8 * nearc)))
                    else: kind, h = 2, 3.1 * (2 + int(rnd.random() * 4))
                    # keep the flight path clear: nothing near the avenue may rise to the plane's height
                    if abs(pz - PATH_Z) < AV / 2 + pd * 0.6 + 25 and dist < 700: h = min(h, (CAM.y - Y0) - 18)
                    bw = pw * (0.72 + rnd.random() * 0.2); bd = pd * (0.72 + rnd.random() * 0.2)
                    building(px, pz, bw, bd, h, kind, near and not far)
            # trees and street lamps along this block's long edges
            if dist < 1500:
                for k in range(int(BLK / 14)):
                    xx = x - 7 - k * 14
                    if dist < P.get('treeDist', 650):
                        for edge in (bz0 - STR / 2 + 2.2, bz1 + STR / 2 - 2.2):
                            if rnd.random() < 0.5: blob('tree', xx + rnd.random() * 4, Y0 + 5 + rnd.random() * 2, edge, 2.8 + rnd.random() * 1.6)
                    if k % 2 == 0: lamps.append((xx, bz0 - STR / 2 + 1.0, False))
            zc += sgn * (BLK + STR)
    # the avenue: its lamps on the median, its traffic both ways
    for k in range(int((BLK + STR) / 30)):
        lamps.append((x - k * 30, PATH_Z, True))
    for _ in range(int(3 + rnd.random() * 5)):
        cars.append(('car', x - rnd.random() * (BLK + STR), PATH_Z + (rnd.random() * 6 + 3) * (1 if rnd.random() < 0.5 else -1), 0))
    x -= BLK + STR
# roads and ground
bpy.ops.mesh.primitive_plane_add(size=1, location=V((XMAX + XMIN) / 2, Y0 - 0.05, PATH_Z)); g = bpy.context.active_object; g.scale = (abs(XMIN - XMAX) + 400, ZR * 2 + 400, 1); g.data.materials.append(ROAD)
for (xx, zz, med) in lamps:
    if med:
        cyl('pole', xx, Y0, zz, 0.12, 11.0, 8); box('ledh', xx, Y0 + 10.8, zz + 1.6, 0.6, 0.2, 3.4); box('ledh', xx, Y0 + 10.8, zz - 1.6, 0.6, 0.2, 3.4)
    else:
        cyl('pole', xx, Y0, zz, 0.09, 8.0, 8); box('lamph', xx, Y0 + 7.85, zz + 0.9, 0.35, 0.18, 1.2)
nl = 0; NEAR_L = P.get('nearLights', 480.0)
for (xx, yy, zz) in ([] if DAWN else roofbulbs[:P.get('roofBulbs', 60)]):
    ld = bpy.data.lights.new('rb', 'POINT'); ld.energy = 40; ld.color = (1.0, 0.72, 0.42); ld.shadow_soft_size = 0.05; lo = bpy.data.objects.new('rb', ld); lo.location = V(xx, yy, zz); sc.collection.objects.link(lo)
for (xx, zz, med) in lamps:
    if not DAWN and math.hypot(xx - CAM.x, zz - CAM.z) < NEAR_L:
        for s in ((1, -1) if med else (1,)):
            ld = bpy.data.lights.new('st', 'POINT'); ld.energy = P.get('lampW', 450) if med else P.get('lampW2', 420); ld.shadow_soft_size = 0.3
            ld.color = (1.0, 0.88, 0.74) if med else (1.0, 0.64, 0.32); lo = bpy.data.objects.new('st', ld); lo.location = V(xx, Y0 + (10.6 if med else 7.7), zz + s * (1.6 if med else 0.9)); sc.collection.objects.link(lo); nl += 1
for c in cars:
    if c[0] == 'red': box('red', c[1], c[2], c[3], 0.8, 0.8, 0.8)
    else:
        _, xx, zz, _ = c; dirn = 1 if zz > PATH_Z else -1
        for s in (-0.7, 0.7): box('head' if dirn > 0 else 'tail', xx, Y0 + 0.65, zz + s, 0.25, 0.18, 0.3)
        box('body', xx + 2.1 * dirn, Y0 + 0.3, zz, 4.3, 1.3, 1.8)
MAT = dict(off=OFF, res=RES, old=OLD, slab=SLAB, roof=ROOF, roomr=ROOMS, tank=TANK, tree=TREE, solar=SOLAR, white=WHITE, acu=ACU, bulb=BULB, dish=plain('dishm', '#b8b8b4', 0.4, 0.5), pole=plain('polem', '#3a3c3e', 0.5, 0.7), lamph=LAMPHEAD, ledh=LEDHEAD, head=HEAD, tail=TAIL, red=RED, body=plain('carbody', '#202224', 0.3, 0.5))
for key, b in BMS.items():
    me = bpy.data.meshes.new(key); b.to_mesh(me); b.free(); o = bpy.data.objects.new(key, me); sc.collection.objects.link(o); me.materials.append(MAT[key])
_log.append('lights %d lamps %d build s %.1f' % (nl, len(lamps), time.time() - _T0))

# ---------------------------------------------------------------- the plane (his folded report), the sky
CITY_ONLY = bool(P.get('cityOnly'))
if not CITY_ONLY:
    pm = bpy.data.materials.new('paper'); pm.use_nodes = True; nt = pm.node_tree; pbs = nt.nodes['Principled BSDF']; pbs.inputs['Base Color'].default_value = hexc('#f2f0ea'); pbs.inputs['Roughness'].default_value = 0.85
    pbs.inputs['Subsurface Weight'].default_value = 0.2; pbs.inputs['Subsurface Radius'].default_value = (0.002, 0.002, 0.002)
    TEX = P.get('tex', os.path.expanduser('~/Videos/VideoStudio/Cine/Homework2/tex'))
    import urllib.request
    TEXBASE = P.get('texbase')                     # where the film's painted pictures live on the web (the repo), fetched once into TEX
    def fetch(name):
        p = os.path.join(TEX, name)
        if not os.path.exists(p) and TEXBASE:
            try: os.makedirs(TEX, exist_ok=True); urllib.request.urlretrieve(TEXBASE.rstrip('/') + '/' + name, p)
            except Exception as e: _log.append('fetch %s: %s' % (name, e))
        return p
    rp = fetch('report.png')
    L, hw, kd, f = 0.23, 0.072, 0.028, 0.009
    pts = dict(N=(0, 0, L / 2), FL=(f, 0, -L / 2), FR=(-f, 0, -L / 2), WL=(hw, 0.012, -L / 2), WR=(-hw, 0.012, -L / 2), KB=(0, -kd, -L / 2))
    bm = bmesh.new(); vv = {k: bm.verts.new(V(*p)) for k, p in pts.items()}
    for a, b_, c in (('N', 'WL', 'FL'), ('N', 'FR', 'WR'), ('N', 'FL', 'KB'), ('N', 'KB', 'FR')): bm.faces.new((vv[a], vv[b_], vv[c]))
    me = bpy.data.meshes.new('plane'); bm.to_mesh(me); bm.free(); plane = bpy.data.objects.new('plane', me); sc.collection.objects.link(plane); plane.data.materials.append(pm)
    plane.modifiers.new('s', 'SOLIDIFY').thickness = 0.0006
    PP = P.get('plane', [-150.0, 8.0, -10.0]); plane.location = V(*PP); plane.rotation_mode = 'XYZ'; plane.rotation_euler = tuple(math.radians(a) for a in P.get('planeRot', [-3, 10, -84]))
    sd = bpy.data.lights.new('moonlight', 'SUN'); sd.energy = P.get('moonK', 0.5); sd.color = (0.7, 0.78, 1.0); sd.angle = 0.01; so_ = bpy.data.objects.new('moonlight', sd); so_.rotation_euler = (math.radians(35), 0, math.radians(-40)); sc.collection.objects.link(so_)
    # the city's light from below on the paper: a broad, weak, warm source under it
    ld = bpy.data.lights.new('citybounce', 'AREA'); ld.shape = 'DISK'; ld.size = 2.0; ld.energy = P.get('bounce', 14); ld.color = (1.0, 0.72, 0.48); lo = bpy.data.objects.new('citybounce', ld); lo.location = V(PP[0], PP[1] - 2.5, PP[2]); lo.rotation_euler = (math.pi, 0, 0); lo.visible_camera = False; lo.visible_glossy = False; sc.collection.objects.link(lo)   # the city's warm light from below, on the paper only (a big source down at the street lit the road white)
w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; wn = w.node_tree; wn.nodes.clear(); wo = wn.nodes.new('ShaderNodeOutputWorld'); bg = wn.nodes.new('ShaderNodeBackground')
tcw = wn.nodes.new('ShaderNodeTexCoord'); sep = wn.nodes.new('ShaderNodeSeparateXYZ'); wn.links.new(tcw.outputs['Generated'], sep.inputs[0]); grad = wn.nodes.new('ShaderNodeValToRGB'); r = grad.color_ramp
if DAWN:
    r.elements[0].position = 0.0; r.elements[0].color = hexc('#f2b48a'); r.elements[1].position = 0.7; r.elements[1].color = hexc('#4a6ea8')
    for pos, c in ((0.04, '#f0c8a8'), (0.12, '#c8c4cc'), (0.3, '#8aa4c8')): e = r.elements.new(pos); e.color = hexc(c)
    sd = bpy.data.lights.new('sun', 'SUN'); sd.energy = P.get('sunK', 2.6); sd.color = (1.0, 0.7, 0.48); sd.angle = 0.02; so_ = bpy.data.objects.new('sun', sd); sc.collection.objects.link(so_); so_.rotation_euler = (V(0, 0, 0) - V(-1, 0.16, -0.45)).to_track_quat('-Z', 'Y').to_euler()
else:
    r.elements[0].position = 0.0; r.elements[0].color = hexc('#4a3a3a'); r.elements[1].position = 0.7; r.elements[1].color = hexc('#020308')
    for pos, c in ((0.03, '#3a3036'), (0.1, '#22202c'), (0.25, '#0e0f1a')): e = r.elements.new(pos); e.color = hexc(c)
wn.links.new(sep.outputs['Z'], grad.inputs[0]); wn.links.new(grad.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = P.get('sky', 1.0); wn.links.new(bg.outputs[0], wo.inputs['Surface'])
mo = bpy.data.materials.new('moon'); mo.use_nodes = True; mb = mo.node_tree.nodes['Principled BSDF']; mb.inputs['Emission Color'].default_value = hexc('#fff2dc'); mb.inputs['Emission Strength'].default_value = 6.0
bpy.ops.mesh.primitive_uv_sphere_add(radius=14, location=V(*P.get('moon', [-1400, 260, -620]))); bpy.context.active_object.data.materials.append(mo)

# ---------------------------------------------------------------- the lens, the glare of a real lens, the render
if not CITY_ONLY:
    tp = Vector(P.get('look', [-153.0, 7.0, -10.6]))
    cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); cam.location = V(*CAM); cam.rotation_euler = (V(*tp) - V(*CAM)).to_track_quat('-Z', 'Y').to_euler()
    cd.sensor_fit = 'VERTICAL'; cd.angle_y = math.radians(P.get('fov', 46)); cd.clip_end = 6000; sc.camera = cam
    cd.dof.use_dof = P.get('dof', True); cd.dof.focus_object = plane; cd.dof.aperture_fstop = P.get('fstop', 16.0)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = P.get('samples', 128); sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4; sc.cycles.use_light_tree = True
    pick_gpu(sc)
    sc.render.resolution_x, sc.render.resolution_y = P.get('size', [1920, 1080]); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = P.get('look_tf', 'AgX - Medium High Contrast'); sc.view_settings.exposure = P.get('exposure', 0.0)
    try:
        ng = bpy.data.node_groups.new('lens', 'CompositorNodeTree'); ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        rl = ng.nodes.new('CompositorNodeRLayers'); gl = ng.nodes.new('CompositorNodeGlare'); go = ng.nodes.new('NodeGroupOutput')
        for k_, v_ in (('Type', 'Bloom'), ('Quality', 'High'), ('Threshold', P.get('glareTh', 1.2)), ('Strength', P.get('glare', 0.35)), ('Size', P.get('glareSize', 0.6))):
            try: gl.inputs[k_].default_value = v_
            except Exception as e: _log.append('glare %s: %s' % (k_, e))
        ng.links.new(rl.outputs['Image'], gl.inputs['Image']); ng.links.new(gl.outputs['Image'], go.inputs[0]); sc.compositing_node_group = ng; sc.render.use_compositing = True
    except Exception as e: _log.append('compositor: ' + str(e))
    if P.get('anim'):
        # f1: the plane out over the city. Its path runs above the avenue towards the towers, a lazy S and a slow sink; the lens follows a little behind
        # and above, lagging the turns (frames f0..f1 of N, 24 a second, into plates/f1/0001.jpg …; one call renders a slice under the forge's time limit)
        FPS, NF = 24, P.get('frames', 180); f0, f1 = P.get('f0', 1), P.get('f1', NF); POUT = P.get('plates', OUT); os.makedirs(os.path.join(POUT, 'f1'), exist_ok=True)
        sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 93; cd.dof.use_dof = False; cd.angle_y = math.radians(P.get('fov', 44))
        def ppos(t):   # film coordinates of the plane at t seconds
            x = -118 - 24.0 * t - 0.6 * t * t; z = PATH_Z + 7.5 * math.sin(t * 0.55) - 2.0 * t * 0.3; y = 9.0 - 0.9 * t - 0.05 * t * t + 0.35 * math.sin(t * 1.9); return Vector((x, y, z))
        _fl = P.get('frameList') or list(range(f0, f1 + 1)); _pre = P.get('prefix', '')   # (6 Dec) explicit frames, skipDone and a prefix: slices that hit the forge's 10-minute limit can be finished, and a frame redrawn under another name to compare
        for f in _fl:
            if P.get('skipDone') and not _pre and os.path.exists(os.path.join(POUT, 'f1', '%04d.jpg' % f)): continue
            t = (f - 1) / FPS; p = ppos(t); p2 = ppos(t + 0.05); vel = (p2 - p).normalized()
            bank = 0.33 * math.cos(t * 0.55); plane.location = V(*p)          # banked into the S: the turn's rate follows cos
            # aim the plane: its nose (film +z in its own frame → Blender -Y) along the velocity, banked into the turn
            nose_b = V(*(p2 - p)).normalized(); up_b = Vector((0, 0, 1)); right_b = nose_b.cross(up_b).normalized(); up2 = right_b.cross(nose_b).normalized()
            R0 = Matrix((right_b, -nose_b, up2)).transposed()                    # columns: local X → right, local Y → -nose (film +z is Blender -Y), local Z → up
            plane.rotation_mode = 'XYZ'; plane.rotation_euler = (R0 @ Matrix.Rotation(bank, 3, 'Y')).to_euler()
            lag = ppos(max(0.0, t - 0.35)); back = (p - lag); back = back.normalized() if back.length > 1e-6 else Vector((-1, 0, 0))
            camp = p - back * P.get('camBack', 1.3) + Vector((0, P.get('camUp', 0.38), 0)) + Vector((0, 0, 0.35 * math.sin(t * 0.4)))
            look = p + vel * P.get('lookAhead', 3.5) + Vector((0, -0.5, 0))
            if 'citybounce' in bpy.data.objects: bpy.data.objects['citybounce'].location = V(p.x, p.y - 2.5, p.z)
            cam.location = V(*camp); cam.rotation_euler = (V(*look) - V(*camp)).to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = os.path.join(POUT, 'f1', _pre + '%04d.jpg' % f); _t0 = time.time(); bpy.ops.render.render(write_still=True); _log.append('f%d %.1f' % (f, time.time() - _t0))
            open(os.path.join(POUT, 'f1', 'log_%s%d.txt' % (_pre, _fl[0])), 'w').write('\n'.join(_log))
    else:
        if P.get('jpg'): sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 94
        sc.render.filepath = os.path.join(P.get('plates', OUT), P.get('out', 'test_city') + ('.jpg' if P.get('jpg') else '.png')); _t0 = time.time(); bpy.ops.render.render(write_still=True); _log.append('render s %.1f' % (time.time() - _t0))
    if P.get('tiles'):
        import numpy as np
        src = bpy.data.images.load(sc.render.filepath); W_, H_ = src.size; px = np.array(src.pixels[:], dtype=np.float32).reshape(H_, W_, 4); nx, ny = P.get('tiles', [3, 3]); tw, th = W_ // nx, H_ // ny
        for r_ in range(ny):
            for c_ in range(nx):
                sub = px[H_ - (r_ + 1) * th:H_ - r_ * th, c_ * tw:(c_ + 1) * tw, :].copy(); im = bpy.data.images.new('tile', tw, th, alpha=False); im.pixels.foreach_set(sub.ravel())
                im.filepath_raw = sc.render.filepath[:-4] + '_t%d%d.png' % (r_, c_); im.file_format = 'PNG'; im.save()

    open(os.path.join(OUT, P.get('out', 'test_city') + '.txt'), 'w').write('\n'.join(_log))
    if P.get('keep') is None:
        for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
        bm = bmesh.new(); F.box(bm, (0, 0, 0.05), (0.1, 0.1, 0.1), 0); F.obj('done', bm, [F.mat('#808080', 0.5, 0, None)])
