# ---------------------------------------------------------------- HIS FLAT, 2026 (film measures of room2('a'): he sits at the origin facing +z; the window on the -x wall)
# Colour design: his world is cool (grey-blue walls, a laptop's light, the city's sodium and LED glow through glass), with one small warm pool: the desk lamp.
# Props he handles in the film (the phone, Maa's box and note, the report pile, the notebook page) can be left out of a plate with P['omit'] = [...].
OMIT = set(P.get('omit', [])); STATE = P.get('state', 'on'); DAWN = 'dawn' in STATE; LAMP = STATE.startswith('on')
if 'nopile' in STATE: OMIT.add('piletop')
z = 1.0; T = 0.74; Z0 = 0.2; D = 0.66; Z1 = Z0 + D; W = 1.45; X0, X1, B, FR, H = -1.8, 2.4, -1.5, 2.6, 2.7; WZ = (-0.95, 0.2); WY = (0.85, 2.05)
wc, ww, wh, wy = (WZ[0] + WZ[1]) / 2, WZ[1] - WZ[0], WY[1] - WY[0], (WY[0] + WY[1]) / 2
def planks(name, col, col2):
    """engineered oak planks: per-plank tone (brick texture as boards), grain, a satin finish"""
    def b(nt, bs):
        geo = nt.nodes.new('ShaderNodeNewGeometry'); br = nt.nodes.new('ShaderNodeTexBrick'); br.offset = 0.37; br.inputs['Scale'].default_value = 1.0; br.inputs['Brick Width'].default_value = 1.2; br.inputs['Row Height'].default_value = 0.19
        br.inputs['Mortar Size'].default_value = 0.0012; br.inputs['Color1'].default_value = hexc(col); br.inputs['Color2'].default_value = hexc(col2); br.inputs['Mortar'].default_value = hexc('#2a1e16'); br.inputs['Bias'].default_value = 0.0
        nt.links.new(geo.outputs['Position'], br.inputs['Vector'])
        wv = nt.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 2.2; wv.inputs['Distortion'].default_value = 7; wv.inputs['Detail'].default_value = 4; mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.3, 6, 1)
        nt.links.new(geo.outputs['Position'], mp.inputs['Vector']); nt.links.new(mp.outputs[0], wv.inputs['Vector'])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 0.35; nt.links.new(br.outputs['Color'], mx.inputs['A']); nt.links.new(wv.outputs['Color'], mx.inputs['B'])
        nt.links.new(mx.outputs['Result'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.38; bs.inputs['Coat Weight'].default_value = 0.25; bs.inputs['Coat Roughness'].default_value = 0.3
        bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.05; nt.links.new(br.outputs['Fac'], bu.inputs['Height']); nt.links.new(bu.outputs['Normal'], bs.inputs['Normal'])
    return node_mat(name, b)
A = {
    'wall': paint('awall', '#8d969c', '#838c92', grime='#5c6266'), 'ceil': paint('aceil', '#d8dadb', '#cfd2d4', grime='#b8bcbe'), 'floor': planks('afloor', '#6a4e3a', '#5a4230'),
    'desk': woodmat('adesk', '#c8bba6', '#b0a28a', rough=0.35, coat=0.2, scale=2.0), 'leg': plain('aleg', '#24272c', 0.35, 0.6), 'alu': plain('alu', '#9aa0a6', 0.3, 0.9),
    'curtain': cloth('acurtain', '#5d6672', '#545c68', print_col='#5a6470', translucent=0.15), 'glass': glass('aglass', '#e8f0f8', 0.01), 'skirt': plain('askirt', '#e4e6e8', 0.4),
    'fabric': noisy('chairfab', '#30343c', '#262a30', scale=120, rough=0.9, bump=0.3, detail=4), 'black': plain('blackplastic', '#16181b', 0.4, 0.2), 'white': plain('whitemetal', '#e9ecef', 0.3, 0.5),
    'paper': plain('apaper', '#f3f2ee', 0.9), 'card': noisy('cardboard', '#b08a5a', '#9a774a', scale=40, rough=0.9, bump=0.25), 'mugd': plain('mugdark', '#2e3a4c', 0.25, coat=0.6), 'mugw': plain('mugwhite', '#e9e4da', 0.25, coat=0.6),
    'shelf': plain('shelfm', '#3a4048', 0.5, 0.3), 'sofa': noisy('sofa', '#4a4e56', '#3e424a', scale=80, rough=0.9, bump=0.3, detail=4), 'marble': noisy('sill', '#e6e6e2', '#d0d0cc', scale=6, rough=0.25, bump=0.02),
    'screen': imgmat('screen', 'slide.png', 0.2, emitk=P.get('screenK', 3.0)), 'phone': imgmat('phonescr', 'call.png' if DAWN else 'missed.png', 0.15, emitk=1.6),
}
cube('floor', (X0 + X1) / 2, -0.05, (B + FR) / 2, X1 - X0, 0.1, FR - B, A['floor'], 0)
cube('ceil', (X0 + X1) / 2, H + 0.05, (B + FR) / 2, X1 - X0, 0.1, FR - B, A['ceil'], 0)
cube('wallB', (X0 + X1) / 2, H / 2, B - 0.05, X1 - X0, H, 0.1, A['wall'], 0); cube('wallF', (X0 + X1) / 2, H / 2, FR + 0.05, X1 - X0, H, 0.1, A['wall'], 0); cube('wallR', X1 + 0.05, H / 2, (B + FR) / 2, 0.1, H, FR - B, A['wall'], 0)
cube('wL1', X0 - 0.06, WY[0] / 2, (B + FR) / 2, 0.12, WY[0], FR - B, A['wall'], 0); cube('wL2', X0 - 0.06, (H + WY[1]) / 2, (B + FR) / 2, 0.12, H - WY[1], FR - B, A['wall'], 0)
cube('wL3', X0 - 0.06, wy, (B + WZ[0]) / 2, 0.12, wh, WZ[0] - B, A['wall'], 0); cube('wL4', X0 - 0.06, wy, (WZ[1] + FR) / 2, 0.12, wh, FR - WZ[1], A['wall'], 0)
cube('skB', (X0 + X1) / 2, 0.045, B + 0.008, X1 - X0, 0.09, 0.016, A['skirt'], 0.003); cube('skL', X0 + 0.008, 0.045, (B + FR) / 2, 0.016, 0.09, FR - B, A['skirt'], 0.003); cube('skR', X1 - 0.008, 0.045, (B + FR) / 2, 0.016, 0.09, FR - B, A['skirt'], 0.003)
# the window: an aluminium frame, a fixed pane and a sliding pane (left a little open), a marble sill; no grille this high up
for dy, dz, hh, dd in ((wh / 2, 0, 0.05, ww + 0.1), (-wh / 2, 0, 0.06, ww + 0.1), (0, -ww / 2, wh, 0.05), (0, ww / 2, wh, 0.05), (0, 0.02, wh, 0.04)): cube('afr', X0 - 0.04, wy + dy, wc + dz, 0.09, hh, dd, A['alu'], 0.003)
def sash(xx, zc):   # an aluminium sash round a pane: it shows which half of the slider is open
    pw, ph = ww / 2 - 0.04, wh - 0.05
    for dy, dz, hh, dd in ((ph / 2 - 0.018, 0, 0.036, pw), (-ph / 2 + 0.018, 0, 0.036, pw), (0, -pw / 2 + 0.018, ph, 0.036), (0, pw / 2 - 0.018, ph, 0.036)): cube('sash', xx, wy + dy, zc + dz, 0.03, hh, dd, A['alu'], 0.002)
_p2z = (wc - ww / 4 + 0.02) if 'nopile' in STATE else (wc + ww / 4 + 0.12)
sash(X0 - 0.06, wc - ww / 4); sash(X0 - 0.02, _p2z)
cube('pane1', X0 - 0.06, wy, wc - ww / 4, 0.008, wh - 0.05, ww / 2 - 0.04, A['glass'], 0); cube('pane2', X0 - 0.02, wy, (wc - ww / 4 + 0.02) if 'nopile' in STATE else (wc + ww / 4 + 0.12), 0.008, wh - 0.05, ww / 2 - 0.04, A['glass'], 0)   # after the plane has gone, the sliding pane stays open (pushed over the fixed one)
cube('sill', X0 + 0.07, WY[0] - 0.02, wc, 0.26, 0.03, ww + 0.24, A['marble'], 0.006)
def acurtain(cz, wide, top, bot, seed):
    rnd_ = random.Random(seed); bpy.ops.mesh.primitive_grid_add(x_subdivisions=90, y_subdivisions=60, size=1); c = bpy.context.active_object; ph = [rnd_.random() * 6 for _ in range(3)]
    for v in c.data.vertices:
        u, h = v.co.x + 0.5, v.co.y + 0.5; amp = 0.03 + 0.012 * (1 - h) + 0.006 * math.sin(u * 7 + ph[0]); f = 9 + 2 * math.sin(h * 2 + ph[1])
        dz = amp * math.sin(u * f * math.pi + 0.4 * math.sin(h * 5 + ph[2])); v.co = (u * wide - wide / 2, bot + (top - bot) * h, dz)
    for v in c.data.vertices: x, y, d = v.co; v.co = V(X0 + 0.14 + d, y, cz + x)
    c.data.materials.append(A['curtain']); bpy.ops.object.shade_smooth(); c.modifiers.new('sol', 'SOLIDIFY').thickness = 0.003
for s in (-1, 1): acurtain(wc + s * (ww / 2 + 0.26), 0.52, WY[1] + 0.3, 0.02, 21 + s)
cube('track', X0 + 0.14, WY[1] + 0.31, wc, 0.04, 0.025, ww + 1.2, A['alu'], 0.003)
# the AC high on the window wall, its pipe
cube('ac', X0 + 0.13, 2.35, -0.45, 0.24, 0.3, 0.9, plain('acbody', '#e6e8ea', 0.35, coat=0.3), 0.03); cube('acvent', X0 + 0.255, 2.25, -0.45, 0.01, 0.04, 0.8, A['black'], 0.004)
# the desk: a pale wooden top on dark steel legs, a modesty panel; the chair: a fabric office chair
cube('desktop', 0, T - 0.016, (Z0 + Z1) / 2, W, 0.032, D, A['desk'], 0.004)
for x in (-W / 2 + 0.06, W / 2 - 0.06): cube('aleg', x, (T - 0.032) / 2, (Z0 + Z1) / 2, 0.05, T - 0.032, D - 0.06, A['leg'], 0.01)
cube('modesty', 0, T - 0.1, Z1 - 0.04, W - 0.12, 0.12, 0.018, A['leg'], 0.004)
sh = 0.46
if 'chair' not in OMIT:
    cube('seat', 0, sh - 0.035, 0, 0.48, 0.07, 0.46, A['fabric'], 0.03); cylinder('lift', 0, (sh - 0.12) / 2 + 0.06, 0, 0.024, sh - 0.12, A['black'], 24)
    for i in range(5):
        a = i / 5 * math.tau; cube('starleg', math.cos(a) * 0.15, 0.06, math.sin(a) * 0.15, 0.3, 0.025, 0.04, A['black'], 0.008, rot=-a)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.025, location=V(math.cos(a) * 0.29, 0.025, math.sin(a) * 0.29)); bpy.context.active_object.data.materials.append(A['black'])
    cube('back', 0, sh + 0.33, -0.25, 0.46, 0.5, 0.06, A['fabric'], 0.04); cube('spine', 0, sh + 0.08, -0.25, 0.06, 0.32, 0.03, A['black'], 0.01)
    for s in (-1, 1): cube('arm', s * 0.26, sh + 0.2, -0.02, 0.04, 0.03, 0.3, A['black'], 0.01); cube('armpost', s * 0.26, sh + 0.09, -0.1, 0.03, 0.2, 0.03, A['black'], 0.006)
# the desk lamp: white metal, its head over its own foot, aimed at the notebook; a real bulb inside
px, pz = 0.03, 0.43; B0 = (0.5, T, Z0 + 0.12)
lathe('lbase', [(0, 0), (0.075, 0), (0.08, 0.008), (0.06, 0.02), (0.016, 0.026), (0, 0.026)], *B0, A['white'])
cylinder('larm1', 0.5, T + 0.14, Z0 + 0.13, 0.006, 0.26, A['white'], 12, rx=0.08); cylinder('larm2', 0.505, T + 0.28, Z0 + 0.15, 0.006, 0.08, A['white'], 12, rx=0.8)
lshade = lathe('lshade', [(0.0, 0.0), (0.02, 0.0), (0.03, -0.01), (0.036, -0.03), (0.06, -0.09), (0.066, -0.1)], 0.51, T + 0.3, Z0 + 0.16, A['white']); lshade.modifiers.new('sol', 'SOLIDIFY').thickness = 0.0015
lshade.rotation_euler = (V(px - 0.1, T, pz) - lshade.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.view_layer.update(); ax = lshade.matrix_world.to_3x3() @ Vector((0, 0, -1)); bp = lshade.matrix_world.translation + ax * 0.05
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.016, location=bp); bpy.context.active_object.data.materials.append(emit('abulb', '#fff1dc', 30.0 if LAMP else 0.0)); bpy.context.active_object.visible_diffuse = False; bpy.context.active_object.visible_shadow = False
ld = bpy.data.lights.new('desklamp', 'SPOT'); ld.energy = P.get('lampW', 40) if LAMP else 0.0; ld.color = (1.0, 0.82, 0.62); ld.spot_size = 1.05; ld.spot_blend = 0.55; ld.shadow_soft_size = 0.02; lo = bpy.data.objects.new('desklamp', ld); lo.location = bp + ax * 0.02
lo.rotation_euler = ax.to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(lo)
for x, y, c, a in ((0.58, T + 0.2, '#f6e27a', 0.2), (0.6, T + 0.16, '#f5a6c0', -0.1)): cube('sticky', x, y, Z0 + 0.16, 0.002, 0.05, 0.05, plain('st' + c, c, 0.9), 0, rot=-0.7)
# the notebook (the red-covered one from Maa's box), open: the film draws the page he writes on over it
if 'notebook' not in OMIT:
    cube('nbcover', px + 0.105 + 0.004, T + 0.002, pz, 0.446, 0.004, 0.282, plain('nbred', '#7c2a22', 0.55, coat=0.2), 0.0015)
    cube('nbpagesL', px + 0.21 + 0.008, T + 0.0057, pz, 0.21, 0.0035, 0.27, plain('nbblock', '#ece2c8', 0.95), 0.001); cube('nbpageR', px, T + 0.006, pz, 0.21, 0.003, 0.27, plain('nbpage', '#efe6cd', 0.92), 0.001)
# the laptop, open, a slide on its screen; its light on him (an area light at the screen)
LX, LZ = -0.52, Z1 - 0.22
if 'laptop' not in OMIT:
    cube('lapbase', LX, T + 0.009, LZ, 0.32, 0.018, 0.22, A['alu'], 0.004, rot=-0.28)
    scr = cube('lapscreen', LX - math.sin(0.28) * 0.0, T + 0.12, LZ + 0.1, 0.32, 0.21, 0.008, plain('lidback', '#5d6168', 0.55, 0.8), 0.004, rot=-0.28)   # a satin, darker lid: the mirror alu threw the lit desk back as a white panel; scr.rotation_euler = (math.radians(12), 0, 0.28)   # (review) the lid now leans back like the screen on it; at -12 it crossed the screen plane in an X and the slide stuck out of the lid
    bpy.ops.mesh.primitive_plane_add(size=1); s_ = bpy.context.active_object; s_.scale = (0.3, 0.19, 1); bpy.ops.object.transform_apply(scale=True); s_.data.materials.append(A['screen'])
    s_.location = V(LX - 0.006, T + 0.12, LZ + 0.093); s_.rotation_euler = (math.pi / 2 - math.radians(12), 0, 0.28 + math.pi)
    ld = bpy.data.lights.new('screenlight', 'AREA'); ld.shape = 'RECTANGLE'; ld.size = 0.3; ld.size_y = 0.19; ld.energy = P.get('screenW', 5.0); ld.color = (0.72, 0.82, 1.0); lo = bpy.data.objects.new('screenlight', ld)
    lo.location = V(LX - 0.006, T + 0.12, LZ + 0.083); lo.rotation_euler = (V(LX + 0.3, T + 0.2, LZ - 0.6) - V(LX, T + 0.12, LZ + 0.09)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(lo)
# mugs: today's (half full of coffee) and yesterday's (a dried ring), a pen cup, the phone face up (Maa, 3 missed calls)
def mug(x, zz, m, level=None):
    lathe('mug', [(0, 0), (0.038, 0), (0.04, 0.004), (0.041, 0.095), (0.037, 0.095), (0.036, 0.006), (0, 0.006)], x, T, zz, m)
    t = bpy.data.objects[-1] if False else None
    hd = cylinder('mughandle', x + 0.048, T + 0.05, zz, 0.022, 0.012, m, 24); hd.rotation_euler = (math.pi / 2, 0, 0)
    if level: lathe('coffee', [(0, 0), (0.036, 0), (0.036, level), (0, level)], x, T + 0.006, zz, plain('coffee', '#2a160c', 0.15))
mug(-0.22, Z1 - 0.1, A['mugd'], 0.05); mug(-0.33, Z1 - 0.03, A['mugw'])
lathe('pencup', [(0, 0), (0.035, 0), (0.035, 0.1), (0.032, 0.1), (0.032, 0.004), (0, 0.004)], -0.62, T, Z0 + 0.08, A['black'])
for i, (dx, dz, c) in enumerate(((0.01, 0.005, '#1a3a8a'), (-0.012, 0.01, '#c8281e'), (0.004, -0.012, '#1a1a1a'), (-0.008, -0.006, '#e8b62e'))):
    p_ = cylinder('pen', -0.62 + dx, T + 0.1, Z0 + 0.08 + dz, 0.004, 0.15, plain('pen%d' % i, c, 0.4), 12); p_.rotation_euler = ((i - 1.5) * 0.08, (i % 2 - 0.5) * 0.12, 0)
if 'phone' not in OMIT:
    cube('phone', 0.36, T + 0.004, Z0 + 0.1, 0.075, 0.008, 0.155, A['black'], 0.006, rot=-0.35)
    bpy.ops.mesh.primitive_plane_add(size=1); s_ = bpy.context.active_object; s_.scale = (0.068, 0.148, 1); bpy.ops.object.transform_apply(scale=True); s_.data.materials.append(A['phone']); s_.location = V(0.36, T + 0.0085, Z0 + 0.1); s_.rotation_euler = (0, 0, 0.35)   # its top away from him: he reads it from his chair
# the pile of reports on his right, the top one printed (the plane to be)
if 'pile' not in OMIT:
    for i in range(5): cube('sheet', 0.56 + (i % 2) * 0.006, T + 0.001 + i * 0.0013, Z1 - 0.2, 0.21, 0.0012, 0.297, A['paper'], 0, rot=0.12 + (i % 3) * 0.03)
    if 'piletop' not in OMIT:
        bpy.ops.mesh.primitive_plane_add(size=1); s_ = bpy.context.active_object; s_.scale = (0.21, 0.297, 1); bpy.ops.object.transform_apply(scale=True); s_.data.materials.append(imgmat('report', 'report.png', 0.85)); s_.location = V(0.564, T + 0.0082, Z1 - 0.2); s_.rotation_euler = (0, 0, -0.14)
# Maa's box: brown card, flaps open, a hand-written label; her note leaning on it
if 'box' not in OMIT:
    bx, bz, br_ = -0.64, Z0 + 0.15, -0.35; bw_, bh_, bd_ = 0.34, 0.17, 0.25
    for (dx, dz, w_, d_) in ((0, -bd_ / 2, bw_, 0.004), (0, bd_ / 2, bw_, 0.004), (-bw_ / 2, 0, 0.004, bd_), (bw_ / 2, 0, 0.004, bd_)):
        ca, sa = math.cos(br_), math.sin(br_); cube('boxside', bx + dx * ca + dz * sa, T + bh_ / 2, bz - dx * sa + dz * ca, w_, bh_, d_, A['card'], 0.001, rot=br_)
    cube('boxbottom', bx, T + 0.003, bz, bw_, 0.004, bd_, A['card'], 0.001, rot=br_)
    for s in (-1, 1):
        f_ = cube('flap', bx, T + bh_ + 0.06, bz + s * (bd_ / 2 + 0.05), bw_, 0.004, 0.12, A['card'], 0.001, rot=br_); f_.rotation_euler = (s * math.radians(55), 0, -br_)
    tx = text('boxlabel', 'School things  -  Maa', bx + 0.02, T + bh_ * 0.55, bz + bd_ / 2 + 0.004, 0.022, plain('marker', '#1a1a1a', 0.5), font=os.path.join(FONT_DIR, 'Kalam-Bold.ttf') if FONT_DIR else None)
    tx.rotation_euler = (math.pi / 2, 0, -br_)
    for i, c in enumerate(('#2f6fd0', '#c8392b', '#e8a92e')): cube('oldbook', bx - 0.06 + i * 0.05, T + 0.1, bz, 0.03, 0.17, 0.2, plain('ob%d' % i, c, 0.7), 0.002, rot=br_)
if 'note' not in OMIT:
    bpy.ops.mesh.primitive_plane_add(size=1); n_ = bpy.context.active_object; n_.scale = (0.15, 0.105, 1); bpy.ops.object.transform_apply(scale=True); n_.data.materials.append(imgmat('note', 'note.png', 0.9))
    n_.location = V(-0.43, T + 0.06, Z0 + 0.13); n_.rotation_euler = V(0.55, 0.5, 0.45).normalized().to_track_quat('Z', 'Y').to_euler(); n_.modifiers.new('sol', 'SOLIDIFY').thickness = 0.0005   # its face to him (it showed its back: the writing read mirrored)
# headphones, a cable off the back of the desk
for s in (-1, 1): cylinder('earcup', -0.6 + s * 0.08, T + 0.02, Z0 + 0.2 + s * 0.03, 0.04, 0.03, A['black'], 32)
cu = bpy.data.curves.new('band', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.008; sp_ = cu.splines.new('POLY'); sp_.points.add(8)
for j in range(9):
    t_ = j / 8; a_ = math.pi * t_; p_ = V(-0.6 + math.cos(a_) * 0.085, T + 0.02 + 0.005, Z0 + 0.2 - math.sin(a_) * 0.07); sp_.points[j].co = (p_.x, p_.y, p_.z, 1)
o_ = bpy.data.objects.new('band', cu); o_.data.materials.append(A['black']); sc.collection.objects.link(o_)
cu = bpy.data.curves.new('cable', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.003; sp_ = cu.splines.new('NURBS'); pts = [(-0.42, T + 0.004, Z1 - 0.12), (-0.3, T + 0.004, Z1 - 0.02), (-0.2, T - 0.02, Z1 + 0.04), (-0.15, T - 0.3, Z1 + 0.05), (-0.1, 0.01, Z1 + 0.1), (0.1, 0.005, Z1 + 0.3)]
sp_.points.add(len(pts) - 1); [setattr(sp_.points[j], 'co', (*V(*p), 1)) for j, p in enumerate(pts)]; sp_.use_endpoint_u = True; sp_.order_u = 3
o_ = bpy.data.objects.new('cable', cu); o_.data.materials.append(A['black']); sc.collection.objects.link(o_)
# the back wall: shelves with books and files, his framed old plane drawing, a photo, a dried plant; the clock at 2:07; the board of deadlines
for y in (1.0, 1.42, 1.84): cube('ashelf', -0.7, y, B + 0.14, 1.7, 0.03, 0.26, A['shelf'], 0.004)
for x in (-1.53, 0.13): cube('aside', x, 1.33, B + 0.14, 0.03, 1.2, 0.26, A['shelf'], 0.004)
rnd2 = random.Random(3); SP = ['#3a4a6a', '#6b2f2f', '#2f5a4a', '#c8b48a', '#1e2a44', '#8a7a68', '#4a3a5a', '#d8d2c4', '#2a2a2a', '#5a6a7a']
def bookrow(x0, x1, y, tilt_end=True):
    x = x0
    while x < x1:
        t = 0.018 + rnd2.random() * 0.03; h = 0.17 + rnd2.random() * 0.1; d = 0.15 + rnd2.random() * 0.06; c = SP[int(rnd2.random() * len(SP))]
        cube('abook', x + t / 2, y + 0.015 + h / 2, B + 0.13, t, h, d, plain('ab' + c, c, 0.55 + rnd2.random() * 0.3), 0.0015); cube('abookband', x + t / 2, y + 0.015 + h * 0.8, B + 0.13 + d / 2 + 0.0005, t * 0.9, 0.012, 0.001, plain('band', '#d8c890', 0.4, 0.6), 0)
        x += t + 0.002
bookrow(-1.5, -0.95, 1.0); bookrow(-0.5, 0.1, 1.0); bookrow(-1.5, -1.0, 1.42)
for i in range(4): cube('flatbook', -0.62, 1.45 + i * 0.031, B + 0.13, 0.22, 0.03, 0.16, plain('fb%d' % i, SP[i * 2], 0.5), 0.002, rot=0.1 * i - 0.15)
for i in range(6): cube('file', -0.4 + i * 0.085, 1.86 + 0.15, B + 0.13, 0.075, 0.3, 0.22, plain('file%d' % i, ['#59636e', '#6b7480', '#454d57', '#3f6fb0'][i % 4], 0.6), 0.004)
cube('frame', -1.25, 1.98, B + 0.13, 0.3, 0.24, 0.02, plain('framem', '#1a1a1a', 0.3), 0.003, rot=0.12)
bpy.ops.mesh.primitive_plane_add(size=1); s_ = bpy.context.active_object; s_.scale = (0.26, 0.2, 1); bpy.ops.object.transform_apply(scale=True); s_.data.materials.append(imgmat('framedplane', 'plane1.png', 0.6, emitk=0.35)); s_.location = V(-1.25, 1.98, B + 0.1415); s_.rotation_euler = (math.pi / 2, 0, -0.12)   # yawed with its frame (a roll put half of it behind the glass)
for i in range(9):
    a_ = i * 0.7; st_ = cylinder('twig', -0.15 + math.cos(a_) * 0.01, 1.035 + 0.12, B + 0.12 + math.sin(a_) * 0.01, 0.002, 0.24, plain('twig', '#6a5a3a', 0.8), 6); st_.rotation_euler = (math.cos(a_) * 0.35, math.sin(a_) * 0.35, 0)
lathe('pot', [(0, 0), (0.04, 0), (0.05, 0.09), (0, 0.09)], -0.15, 1.015, B + 0.12, plain('pot', '#8a5a40', 0.7))
cylinder('clockbody', 0.62, 1.95, B + 0.02, 0.19, 0.03, A['leg'], 64).rotation_euler = (math.pi / 2, 0, 0)
bpy.ops.mesh.primitive_plane_add(size=1); c_ = bpy.context.active_object; c_.scale = (0.35, 0.35, 1); bpy.ops.object.transform_apply(scale=True); c_.location = V(0.62, 1.95, B + 0.037); c_.rotation_euler = (math.pi / 2, 0, 0)
cm_ = imgmat('clockface', 'clock.png', 0.5); _im = next((n for n in cm_.node_tree.nodes if n.type == 'TEX_IMAGE'), None)
if _im: cm_.node_tree.links.new(_im.outputs['Alpha'], cm_.node_tree.nodes['Principled BSDF'].inputs['Alpha'])
c_.data.materials.append(cm_)
cube('deadlineframe', 1.5, 1.55, B, 0.9, 0.69, 0.02, A['leg'], 0.004)
bpy.ops.mesh.primitive_plane_add(size=1); s_ = bpy.context.active_object; s_.scale = (0.84, 0.63, 1); bpy.ops.object.transform_apply(scale=True); s_.data.materials.append(imgmat('deadline', 'deadline.png', 0.8)); s_.location = V(1.5, 1.55, B + 0.012); s_.rotation_euler = (math.pi / 2, 0, 0)
# the rest of the room for the wide shots: a sofa's edge, a floor lamp (off), a door, a rug under the chair
cube('sofa', 1.75, 0.22, 1.2, 0.9, 0.44, 1.9, A['sofa'], 0.06); cube('sofaback', 2.12, 0.6, 1.2, 0.2, 0.5, 1.9, A['sofa'], 0.06)
for s in (-1, 1): cube('sofaarm', 1.75, 0.5, 1.2 + s * 0.88, 0.9, 0.24, 0.16, A['sofa'], 0.06)
cylinder('flpole', 2.15, 0.85, -1.15, 0.012, 1.7, A['leg'], 16); lathe('flshade', [(0, 0), (0.18, 0), (0.12, 0.25), (0, 0.25)], 2.15, 1.55, -1.15, cloth('flshade', '#e8e2d6', '#e0d8ca', '#e4dccc', 0.5))
cube('door', 2.36, 1.05, 0.2, 0.05, 2.1, 0.9, plain('door', '#d8d6d0', 0.45), 0.006); cube('handle', 2.33, 1.0, 0.55, 0.02, 0.02, 0.12, A['alu'], 0.004)
bpy.ops.mesh.primitive_plane_add(size=1); r_ = bpy.context.active_object; r_.scale = (2.0, 1.5, 1); bpy.ops.object.transform_apply(scale=True); r_.data.materials.append(imgmat('rugman', 'rugMan.png', 0.98)); r_.location = V(-0.2, 0.004, 0.55); r_.rotation_euler = (0, 0, -0.06)
# the night's light through the glass: the city's glow (cool and sodium) as a soft source just outside, low; a cool dim ceiling bounce
ld = bpy.data.lights.new('cityglow', 'AREA'); ld.shape = 'RECTANGLE'; ld.size = ww; ld.size_y = wh; ld.energy = P.get('glowW', 9); ld.color = (0.78, 0.8, 1.0); lo = bpy.data.objects.new('cityglow', ld); lo.location = V(X0 - 0.3, wy - 0.2, wc)
lo.rotation_euler = (V(0.8, 0.3, wc) - V(X0 - 0.3, wy - 0.2, wc)).to_track_quat('-Z', 'Y').to_euler(); lo.visible_camera = False; lo.visible_glossy = False; lo.visible_transmission = False; sc.collection.objects.link(lo)
ld = bpy.data.lights.new('roomfill', 'AREA'); ld.shape = 'RECTANGLE'; ld.size = 3.0; ld.size_y = 3.0; ld.energy = P.get('fillW', 25); ld.color = (0.72, 0.78, 0.95); lo = bpy.data.objects.new('roomfill', ld); lo.location = V(0.3, H - 0.05, 0.5); lo.rotation_euler = (0, 0, 0); lo.visible_camera = False; lo.visible_glossy = False; lo.visible_transmission = False; sc.collection.objects.link(lo)

if DAWN:
    sd = bpy.data.lights.new('dawnsun', 'SUN'); sd.energy = P.get('sunK', 2.2); sd.color = (1.0, 0.72, 0.5); sd.angle = 0.03; so = bpy.data.objects.new('dawnsun', sd); sc.collection.objects.link(so)
    so.rotation_euler = (V(0.6, 0.5, 0.4) - V(X0 - 6, wy + 2.4, wc - 1.5)).to_track_quat('-Z', 'Y').to_euler()
    for o in bpy.data.objects:
        if o.type == 'LIGHT' and o.name.startswith('cityglow'): o.data.energy = 30; o.data.color = (1.0, 0.86, 0.78)
        if o.type == 'LIGHT' and o.name.startswith('roomfill'): o.data.energy = 20; o.data.color = (0.95, 0.9, 0.9)
        if o.type == 'LIGHT' and o.name.startswith('screenlight'): o.data.energy = 1.0
