# HOMEWORK v2 — Blender test: the boy's room in 2011, lit by real light (Cycles). Coordinates are the film's (three.js, y up) through P().
import bpy, bmesh, math, os, random
from mathutils import Vector, Euler
OUT = os.path.expanduser('~/Videos/VideoStudio/Cine/Homework2/plates'); os.makedirs(OUT, exist_ok=True)
FONT_DIR = P.get('fonts', '')
TEX = P.get('tex', os.path.expanduser('~/Videos/VideoStudio/Cine/Homework2/tex'))
import base64, glob

import urllib.request
TEXBASE = P.get('texbase')                     # where the film's painted pictures live on the web (the repo), fetched once into TEX
def fetch(name):
    p = os.path.join(TEX, name)
    if not os.path.exists(p) and TEXBASE:
        try: os.makedirs(TEX, exist_ok=True); urllib.request.urlretrieve(TEXBASE.rstrip('/') + '/' + name, p)
        except Exception as e: print('fetch %s: %s' % (name, e))
    return p
for f in glob.glob(os.path.join(TEX, '*.b64')):
    png = f[:-4]
    if not os.path.exists(png): open(png, 'wb').write(base64.b64decode(open(f).read()))
random.seed(7)
def V(x, y, z): return Vector((x, -z, y))           # film (x, y up, z) -> Blender (x, y, z up)
sc = bpy.context.scene
import time
_log = []; _T0 = time.time()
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
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)

# ---------------------------------------------------------------- materials
def node_mat(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(bsdf.outputs[0], out.inputs[0])
    build(nt, bsdf); return m
def hexc(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (a,)
def plain(name, col, rough=0.6, metal=0.0, coat=0.0, sheen=0.0):
    def b(nt, bs):
        bs.inputs['Base Color'].default_value = hexc(col); bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metal
        bs.inputs['Coat Weight'].default_value = coat; bs.inputs['Sheen Weight'].default_value = sheen
    return node_mat(name, b)
def noisy(name, col, col2, scale=8.0, rough=0.85, bump=0.15, detail=8.0):
    def b(nt, bs):
        tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = detail
        nt.links.new(tc.outputs['Object'], nz.inputs['Vector']); ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = hexc(col2); ramp.color_ramp.elements[1].color = hexc(col)
        ramp.color_ramp.elements[0].position = 0.35; ramp.color_ramp.elements[1].position = 0.65; nt.links.new(nz.outputs['Fac'], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bs.inputs['Base Color'])
        bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = bump; nz2 = nt.nodes.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = scale * 40; nt.links.new(tc.outputs['Object'], nz2.inputs['Vector'])
        nt.links.new(nz2.outputs['Fac'], bu.inputs['Height']); nt.links.new(bu.outputs['Normal'], bs.inputs['Normal']); bs.inputs['Roughness'].default_value = rough
    return node_mat(name, b)
def woodmat(name, col, col2, rough=0.45, coat=0.3, scale=3.0):
    """wood: fibrous streaks along the piece (noise stretched along X), irregular growth rings (distorted bands), slow tone changes; pores in the bump"""
    def b(nt, bs):
        tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.12, 5.0, 5.0); nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        fib = nt.nodes.new('ShaderNodeTexNoise'); fib.inputs['Scale'].default_value = 9.0; fib.inputs['Detail'].default_value = 10; fib.inputs['Roughness'].default_value = 0.62; nt.links.new(mp.outputs[0], fib.inputs['Vector'])
        mp2 = nt.nodes.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value = (0.3, 4.0, 4.0); nt.links.new(tc.outputs['Object'], mp2.inputs['Vector'])
        wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Y'; wv.wave_profile = 'SIN'; wv.inputs['Scale'].default_value = scale * 0.7; wv.inputs['Distortion'].default_value = 9; wv.inputs['Detail'].default_value = 6; wv.inputs['Detail Roughness'].default_value = 0.7
        nt.links.new(mp2.outputs[0], wv.inputs['Vector'])
        m1 = nt.nodes.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; m1.inputs[1].default_value = 0.4; nt.links.new(wv.outputs['Fac'], m1.inputs[0])
        m2 = nt.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY_ADD'; m2.inputs[1].default_value = 0.75; nt.links.new(fib.outputs['Fac'], m2.inputs[0]); nt.links.new(m1.outputs[0], m2.inputs[2])
        ramp = nt.nodes.new('ShaderNodeValToRGB'); r = ramp.color_ramp; r.elements[0].color = hexc(col2); r.elements[1].color = hexc(col); r.elements[0].position = 0.42; r.elements[1].position = 0.78; nt.links.new(m2.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bs.inputs['Base Color'])
        bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.05; nt.links.new(fib.outputs['Fac'], bu.inputs['Height']); nt.links.new(bu.outputs['Normal'], bs.inputs['Normal'])
        bs.inputs['Roughness'].default_value = rough; bs.inputs['Coat Weight'].default_value = coat; bs.inputs['Coat Roughness'].default_value = 0.25
    return node_mat(name, b)
def terrazzo(name):
    """terrazzo: small chips of several stones set in grey cement, polished"""
    def b(nt, bs):
        tc = nt.nodes.new('ShaderNodeTexCoord'); vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 120; vo.inputs['Randomness'].default_value = 1.0; nt.links.new(tc.outputs['Object'], vo.inputs['Vector'])
        ramp = nt.nodes.new('ShaderNodeValToRGB'); r = ramp.color_ramp; r.interpolation = 'CONSTANT'; r.elements[0].color = hexc('#8a8074'); r.elements[1].position = 0.86; r.elements[1].color = hexc('#5c5650')
        for pos, c in ((0.3, '#e8e2d6'), (0.52, '#b8a890'), (0.7, '#a08068')): e = r.elements.new(pos); e.color = hexc(c)
        nt.links.new(vo.outputs['Color'], ramp.inputs[0])
        chip = nt.nodes.new('ShaderNodeMath'); chip.operation = 'LESS_THAN'; chip.inputs[1].default_value = 0.42; nt.links.new(vo.outputs['Distance'], chip.inputs[0])
        cem = nt.nodes.new('ShaderNodeTexNoise'); cem.inputs['Scale'].default_value = 30; nt.links.new(tc.outputs['Object'], cem.inputs['Vector'])
        cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = hexc('#b4ada0'); cr.color_ramp.elements[1].color = hexc('#c8c2b6'); nt.links.new(cem.outputs['Fac'], cr.inputs[0])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; nt.links.new(chip.outputs[0], mix.inputs['Factor']); nt.links.new(cr.outputs[0], mix.inputs['A']); nt.links.new(ramp.outputs[0], mix.inputs['B']); nt.links.new(mix.outputs['Result'], bs.inputs['Base Color'])
        bs.inputs['Roughness'].default_value = 0.2; bs.inputs['Coat Weight'].default_value = 0.35
    return node_mat(name, b)
def checker(name, a, b2, scale=6, sheen=0.6):
    def b(nt, bs):
        tc = nt.nodes.new('ShaderNodeTexCoord'); ck = nt.nodes.new('ShaderNodeTexChecker'); ck.inputs['Scale'].default_value = scale; ck.inputs['Color1'].default_value = hexc(a); ck.inputs['Color2'].default_value = hexc(b2)
        nt.links.new(tc.outputs['Object'], ck.inputs['Vector']); nt.links.new(ck.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.9; bs.inputs['Sheen Weight'].default_value = sheen
    return node_mat(name, b)
def emit(name, col, strength):
    def b(nt, bs):
        bs.inputs['Base Color'].default_value = hexc(col); bs.inputs['Emission Color'].default_value = hexc(col); bs.inputs['Emission Strength'].default_value = strength
    return node_mat(name, b)
def glass(name, col='#ffffff', rough=0.02):
    def b(nt, bs):
        bs.inputs['Base Color'].default_value = hexc(col); bs.inputs['Transmission Weight'].default_value = 1.0; bs.inputs['Roughness'].default_value = rough; bs.inputs['IOR'].default_value = 1.45
    return node_mat(name, b)

def imgmat(name, file, rough=0.8, coat=0.0, emitk=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']
    p = fetch(file)
    if os.path.exists(p):
        im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(p); im.interpolation = 'Cubic'; nt.links.new(im.outputs['Color'], bs.inputs['Base Color'])
        if emitk: nt.links.new(im.outputs['Color'], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = emitk
    bs.inputs['Roughness'].default_value = rough; bs.inputs['Coat Weight'].default_value = coat; return m
def paint(name, col, col2, grime='#6a6458'):
    """distemper on plaster: a soft mottle, fine bump, and dirt that gathers near the floor"""
    def b(nt, bs):
        tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.5; nz.inputs['Detail'].default_value = 6; nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
        ramp = nt.nodes.new('ShaderNodeValToRGB'); r = ramp.color_ramp; r.elements[0].color = hexc(col2); r.elements[1].color = hexc(col); r.elements[0].position = 0.4; r.elements[1].position = 0.62; nt.links.new(nz.outputs['Fac'], ramp.inputs[0])
        geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Position'], sep.inputs[0])
        nz3 = nt.nodes.new('ShaderNodeTexNoise'); nz3.inputs['Scale'].default_value = 9; nt.links.new(tc.outputs['Object'], nz3.inputs['Vector'])
        hgt = nt.nodes.new('ShaderNodeMapRange'); hgt.inputs['From Min'].default_value = 0.0; hgt.inputs['From Max'].default_value = 0.45; hgt.inputs['To Min'].default_value = 0.55; hgt.inputs['To Max'].default_value = 0.0; nt.links.new(sep.outputs['Z'], hgt.inputs['Value'])
        mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; nt.links.new(hgt.outputs[0], mul.inputs[0]); nt.links.new(nz3.outputs['Fac'], mul.inputs[1])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; nt.links.new(mul.outputs[0], mix.inputs['Factor']); nt.links.new(ramp.outputs[0], mix.inputs['A']); mix.inputs['B'].default_value = hexc(grime); nt.links.new(mix.outputs['Result'], bs.inputs['Base Color'])
        bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.06; nz2 = nt.nodes.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = 140; nz2.inputs['Detail'].default_value = 4; nt.links.new(tc.outputs['Object'], nz2.inputs['Vector'])
        nt.links.new(nz2.outputs['Fac'], bu.inputs['Height']); nt.links.new(bu.outputs['Normal'], bs.inputs['Normal']); bs.inputs['Roughness'].default_value = 0.92
    return node_mat(name, b)
def cloth(name, col, col2, print_col='#b2462e', translucent=0.35):
    """thin printed cotton: a small block print, a woven bump, and light passing through it"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled')
    tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = translucent
    tc = nt.nodes.new('ShaderNodeTexCoord'); vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 26; nt.links.new(tc.outputs['UV'], vo.inputs['Vector'])
    st = nt.nodes.new('ShaderNodeMath'); st.operation = 'LESS_THAN'; st.inputs[1].default_value = 0.12; nt.links.new(vo.outputs['Distance'], st.inputs[0])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 6; nt.links.new(tc.outputs['UV'], nz.inputs['Vector'])
    base = nt.nodes.new('ShaderNodeMix'); base.data_type = 'RGBA'; nt.links.new(nz.outputs['Fac'], base.inputs['Factor']); base.inputs['A'].default_value = hexc(col2); base.inputs['B'].default_value = hexc(col)
    pr = nt.nodes.new('ShaderNodeMix'); pr.data_type = 'RGBA'; nt.links.new(st.outputs[0], pr.inputs['Factor']); nt.links.new(base.outputs['Result'], pr.inputs['A']); pr.inputs['B'].default_value = hexc(print_col)
    nt.links.new(pr.outputs['Result'], bs.inputs['Base Color']); nt.links.new(pr.outputs['Result'], tr.inputs['Color']); bs.inputs['Roughness'].default_value = 0.95; bs.inputs['Sheen Weight'].default_value = 0.6
    wv = nt.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 900; nt.links.new(tc.outputs['UV'], wv.inputs['Vector']); bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.15; nt.links.new(wv.outputs['Fac'], bu.inputs['Height']); nt.links.new(bu.outputs['Normal'], bs.inputs['Normal'])
    nt.links.new(bs.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0]); return m

M = {
    'wall': paint('wall', '#e6d2ae', '#d8c29c', grime='#7a6a52'),
    'ceil': paint('ceil', '#eeeae0', '#e2ddd0', grime='#d8d2c4'),
    'floor': terrazzo('floor'),
    'desk': woodmat('desk', '#8a5a34', '#5e3a1e', rough=0.5, coat=0.2),
    'bedwood': woodmat('bedwood', '#7a5230', '#4a2e18'),
    'green': plain('greenpaint', '#3a6e52', 0.4, coat=0.4),
    'iron': plain('iron', '#20262a', 0.45, 0.8),
    'curtain': cloth('curtain', '#efe3c4', '#e2d2ae'),
    'sheet': checker('sheet', '#2f6fd0', '#4c86de', 14),
    'pillow': plain('pillow', '#f4f0e6', 0.85, sheen=0.5),
    'red': plain('redplastic', '#c8281e', 0.35, coat=0.6),
    'steel': plain('steel', '#c8ccd2', 0.18, 1.0),
    'paper': plain('paper', '#f5f1e6', 0.9),
    'cover': noisy('brownpaper', '#a8784a', '#8e6440', scale=20, rough=0.85, bump=0.2),
    'skirt': woodmat('skirt', '#7a4a28', '#5a3418'),
    'glass': glass('glass'),
    'bulb': emit('bulb', '#fff1d8', 40.0),
    'tube': emit('tube', '#f2f6ff', 30.0),
    'blue': plain('bluepaint', '#2d58b8', 0.35, 0.6, coat=0.5),
    'globe': plain('globe', '#2f7fd0', 0.35, coat=0.5),
    'rug': imgmat('rug', 'rugKid.png', 0.95),
}

def obj(name, mesh_fn, mat, at=(0, 0, 0), rot=(0, 0, 0)):
    bm = bmesh.new(); mesh_fn(bm); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    o.data.materials.append(mat); o.location = at; o.rotation_euler = rot
    for p in o.data.polygons: p.use_smooth = True
    return o
def cube(name, cx, cy, cz, w, h, d, mat, bevel=0.004, rot=0.0):
    """a box at film centre (cx, cy, cz), sizes w (x), h (y up), d (z): bevelled edges"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=V(cx, cy, cz)); o = bpy.context.active_object; o.name = name; o.scale = (w, d, h); o.rotation_euler = (0, 0, -rot)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0: md = o.modifiers.new('bv', 'BEVEL'); md.width = bevel; md.segments = 3; md.limit_method = 'ANGLE'
    o.data.materials.append(mat)
    if bevel > 0: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))      # a box smoothed across its corners bends light like a lens (glass panes became blobs)
    else: bpy.ops.object.shade_flat()
    return o
def cylinder(name, cx, cy, cz, r, h, mat, verts=48, rx=0.0, rz=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=V(cx, cy, cz), rotation=(math.pi / 2 + rx, 0, rz)); o = bpy.context.active_object; o.name = name
    o.rotation_euler = (rx, 0, rz); o.data.materials.append(mat); bpy.ops.object.shade_smooth(); return o
def lathe(name, prof, cx, cy, cz, mat, segs=48):
    bm = bmesh.new(); vs = [bm.verts.new((r, 0, h)) for r, h in prof]
    for a, b in zip(vs, vs[1:]): bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=segs, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.location = V(cx, cy, cz); o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
    return o
def text(name, s, cx, cy, cz, size, mat, rot=(math.pi / 2, 0, 0), font=None, align='CENTER'):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = s; cu.size = size; cu.align_x = align; cu.extrude = 0.0002
    if font and os.path.exists(font): cu.font = bpy.data.fonts.load(font)
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o); o.location = V(cx, cy, cz); o.rotation_euler = rot; o.data.materials.append(mat); return o

# ---------------------------------------------------------------- the room (film measures: the boy sits at the origin facing +z; the window on the -x wall)
z = 0.72; T = 0.74 * z; Z0 = 0.2 * z; D = 0.56; Z1 = Z0 + D; W = 1.15; X0, X1, B, FR, H = -1.8, 2.4, -1.5, 2.6, 2.7; WZ = (-0.95, 0.2); WY = (0.72, 1.72)
cube('floor', (X0 + X1) / 2, -0.05, (B + FR) / 2, X1 - X0, 0.1, FR - B, M['floor'], 0)
cube('ceil', (X0 + X1) / 2, H + 0.05, (B + FR) / 2, X1 - X0, 0.1, FR - B, M['ceil'], 0)
cube('wallB', (X0 + X1) / 2, H / 2, B - 0.05, X1 - X0, H, 0.1, M['wall'], 0); cube('wallF', (X0 + X1) / 2, H / 2, FR + 0.05, X1 - X0, H, 0.1, M['wall'], 0); cube('wallR', X1 + 0.05, H / 2, (B + FR) / 2, 0.1, H, FR - B, M['wall'], 0)
wc, ww, wh, wy = (WZ[0] + WZ[1]) / 2, WZ[1] - WZ[0], WY[1] - WY[0], (WY[0] + WY[1]) / 2
cube('wL1', X0 - 0.06, WY[0] / 2, (B + FR) / 2, 0.12, WY[0], FR - B, M['wall'], 0); cube('wL2', X0 - 0.06, (H + WY[1]) / 2, (B + FR) / 2, 0.12, H - WY[1], FR - B, M['wall'], 0)
cube('wL3', X0 - 0.06, wy, (B + WZ[0]) / 2, 0.12, wh, WZ[0] - B, M['wall'], 0); cube('wL4', X0 - 0.06, wy, (WZ[1] + FR) / 2, 0.12, wh, FR - WZ[1], M['wall'], 0)
cube('skB', (X0 + X1) / 2, 0.05, B + 0.008, X1 - X0, 0.1, 0.016, M['skirt'], 0.003); cube('skL', X0 + 0.008, 0.05, (B + FR) / 2, 0.016, 0.1, FR - B, M['skirt'], 0.003)
# window: a painted wooden frame, two open shutters of glass, the iron grille, a stone sill
for dy, dz, hh, dd in ((wh / 2, 0, 0.06, ww + 0.12), (-wh / 2, 0, 0.07, ww + 0.2), (0, -ww / 2, wh, 0.06), (0, ww / 2, wh, 0.06)): cube('frame', X0 - 0.03, wy + dy, wc + dz, 0.14, hh, dd, M['green'], 0.006)
cube('sill', X0 + 0.06, WY[0] - 0.02, wc, 0.24, 0.035, ww + 0.26, plain('sill', '#cfc6ae', 0.5), 0.008)
for i in range(1, 9): cylinder('bar', X0 - 0.11, wy, WZ[0] + i * ww / 9, 0.007, wh, M['iron'], 12)
for s in (-1, 1):
    pv = WZ[1] if s > 0 else WZ[0]; ang = s * 1.9
    for dy in (-1, 1): cube('sh', X0 - 0.08 - math.sin(ang) * ww / 4, wy + dy * (wh / 2 - 0.05), pv - s * math.cos(ang) * ww / 4, 0.04, 0.045, ww / 2, M['green'], 0.004, rot=ang)
    cube('pane', X0 - 0.08 - math.sin(ang) * ww / 4, wy, pv - s * math.cos(ang) * ww / 4, 0.012, wh - 0.06, ww / 2 - 0.02, M['glass'], 0, rot=ang)
# curtains: printed cotton gathered on a rail, the pleats deeper at the top, flaring and settling at the hem
def curtain(cx, cz, wide, top, bot, seed):
    rnd = random.Random(seed); bpy.ops.mesh.primitive_grid_add(x_subdivisions=90, y_subdivisions=60, size=1); c = bpy.context.active_object
    ph = [rnd.random() * 6 for _ in range(3)]
    for v in c.data.vertices:
        u, h = v.co.x + 0.5, v.co.y + 0.5                       # u across, h up (0 hem, 1 rail)
        amp = 0.022 + 0.018 * (1 - h) + 0.006 * math.sin(u * 7 + ph[0])
        f = 11 + 2 * math.sin(h * 2 + ph[1])
        dz = amp * math.sin(u * f * math.pi + 0.4 * math.sin(h * 5 + ph[2])) + 0.012 * (1 - h) ** 2 * math.sin(u * 3 + ph[0])
        v.co = (u * wide * (0.86 + 0.14 * (1 - h)) - wide / 2, (bot + (top - bot) * h), dz)
    c.rotation_euler = (0, 0, 0); c.location = (0, 0, 0)
    for v in c.data.vertices: x, y, d = v.co; v.co = V(X0 + 0.13 + d, y, cz + x)
    c.data.materials.append(M['curtain']); bpy.ops.object.shade_smooth(); so = c.modifiers.new('sol', 'SOLIDIFY'); so.thickness = 0.003
    for i in range(int(wide / 0.07)): cylinder('ring', X0 + 0.13, top + 0.02, cz - wide / 2 + (i + 0.5) * wide / int(wide / 0.07), 0.012, 0.004, M['iron'], 12)
for s in (-1, 1): curtain(X0, wc + s * (ww / 2 + 0.22), 0.5, WY[1] + 0.25, WY[0] - 0.22, 11 + s)
cylinder('rail', X0 + 0.13, WY[1] + 0.28, wc, 0.01, ww + 1.1, M['iron'], 16).rotation_euler = (math.pi / 2, 0, 0)
# the desk (a study table with a drawer and a lower shelf), the chair
cube('desktop', 0, T - 0.016, (Z0 + Z1) / 2, W, 0.032, D, M['desk'], 0.006)
for x in (-W / 2 + 0.04, W / 2 - 0.04):
    for q in (Z0 + 0.04, Z1 - 0.04): cube('leg', x, (T - 0.032) / 2, q, 0.05, T - 0.032, 0.05, M['desk'], 0.004)
cube('apron', 0, T - 0.032 - 0.065 * z, Z1 - 0.03, W - 0.08, 0.13 * z, 0.02, M['desk'], 0.004); cube('drawer', 0.22, T - 0.032 - 0.055 * z, Z0 + 0.01, 0.36, 0.1 * z, 0.016, M['desk'], 0.003)
cube('shelf', 0, 0.12, (Z0 + Z1) / 2, W - 0.08, 0.016, D - 0.08, M['desk'], 0.003)
sh = 0.46 * z; cube('seat', 0, sh - 0.017, 0, 0.4 * z, 0.035, 0.38 * z, M['bedwood'], 0.008)
for x in (-0.17, 0.17):
    for q in (-0.16, 0.16): cube('cleg', x * z, (sh - 0.035) / 2, q * z, 0.035, sh - 0.035, 0.035, M['bedwood'], 0.004)
    cube('cback', x * z, sh + 0.21 * z, -0.17 * z, 0.035, 0.42 * z, 0.035, M['bedwood'], 0.004)
cube('crest', 0, sh + 0.34 * z, -0.175 * z, 0.38 * z, 0.12 * z, 0.025, M['bedwood'], 0.006)
# the bed
cube('bed', 1.35, 0.15, B + 0.5, 1.9, 0.3, 0.95, M['bedwood'], 0.02); cube('mattress', 1.35, 0.36, B + 0.5, 1.86, 0.14, 0.9, M['sheet'], 0.05)
cube('pillow', 0.68, 0.46, B + 0.5, 0.46, 0.1, 0.6, M['pillow'], 0.04); cube('headboard', 0.4, 0.39, B + 0.5, 0.08, 0.78, 0.98, M['bedwood'], 0.012)
# the lamp: a red desk lamp, its bulb a real light
B0 = (0.42, T, Z0 + 0.12); lathe('lampbase', [(0, 0), (0.072, 0), (0.08, 0.006), (0.078, 0.016), (0.05, 0.024), (0.016, 0.03), (0, 0.03)], *B0, M['red'])
cylinder('arm1', 0.40, T + 0.13, Z0 + 0.1, 0.0045, 0.26, M['red'], 12, rx=0.25); cylinder('arm2', 0.43, T + 0.26, Z0 + 0.15, 0.0045, 0.12, M['red'], 12, rx=1.1)
shade = lathe('shade', [(0.0, 0.0), (0.02, 0.0), (0.028, -0.01), (0.034, -0.03), (0.058, -0.085), (0.064, -0.095)], 0.43, T + 0.27, Z0 + 0.16, M['red']); shade.rotation_euler = (0.55, 0.35, 0)
so = shade.modifiers.new('sol', 'SOLIDIFY'); so.thickness = 0.0015
bpy.ops.object.light_add(type='POINT', location=V(0.40, T + 0.22, Z0 + 0.2)); L = bpy.context.active_object; L.data.energy = 18; L.data.color = (1.0, 0.74, 0.45); L.data.shadow_soft_size = 0.02
bpy.ops.object.light_add(type='SPOT', location=V(0.40, T + 0.24, Z0 + 0.2)); Ls = bpy.context.active_object; Ls.data.energy = 60; Ls.data.color = (1.0, 0.76, 0.48); Ls.data.spot_size = 1.6; Ls.data.spot_blend = 0.6; Ls.data.shadow_soft_size = 0.025
Ls.rotation_euler = (V(0.03, T, 0.4) - Ls.location).to_track_quat('-Z', 'Y').to_euler()
shade.rotation_euler = (V(0.12, T, 0.42) - shade.location).to_track_quat('-Z', 'Y').to_euler()
bpy.context.view_layer.update(); ax = shade.matrix_world.to_3x3() @ Vector((0, 0, -1)); bp = shade.matrix_world.translation + ax * 0.05
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.016, location=bp); bpy.context.active_object.data.materials.append(M['bulb']); bpy.context.active_object.visible_diffuse = False; bpy.context.active_object.visible_shadow = False   # the bulb only glows to the eye; the lamp's real lights light the room (as a light source it threw the shade's silhouette on the wall); L.location = bp + ax * 0.012; Ls.location = bp + ax * 0.02
Ls.rotation_euler = (V(0.03, T, 0.4) - Ls.location).to_track_quat('-Z', 'Y').to_euler()
# the tube light on the back wall and its light
cube('batten', -0.4, 2.28, B + 0.03, 1.24, 0.03, 0.05, plain('batten', '#e8e6e0', 0.4), 0.004); t = cylinder('tube', -0.4, 2.255, B + 0.05, 0.013, 1.18, M['tube'], 16); t.rotation_euler = (0, math.pi / 2, 0)
bpy.ops.object.light_add(type='AREA', location=V(-0.4, 2.24, B + 0.08)); A = bpy.context.active_object; A.data.shape = 'RECTANGLE'; A.data.size = 1.2; A.data.size_y = 0.04; A.data.energy = 55; A.data.color = (0.93, 0.96, 1.0); A.rotation_euler = (math.radians(-60), 0, 0)
# the ceiling fan
lathe('fanhub', [(0, 0), (0.09, 0), (0.11, -0.04), (0.08, -0.09), (0, -0.1)], 0.3, 2.4, 0.2, plain('fan', '#e8e2d2', 0.45))
for i in range(3):
    a = i * math.tau / 3; cube('blade', 0.3 + math.cos(a) * 0.38, 2.34, 0.2 + math.sin(a) * 0.38, 0.56, 0.006, 0.11, plain('fanb', '#e8e2d2', 0.45), 0.003, rot=-a)
cylinder('rod', 0.3, 2.55, 0.2, 0.012, 0.3, plain('fanr', '#e8e2d2', 0.45), 12)
# on the desk: covered books, a geometry box, a steel bottle, a glass of milk, the notebook
for i, (ry, f) in enumerate(((0.15, 'cover_science.png'), (0.03, 'cover_english.png'), (-0.09, 'cover_maths.png'))):
    cube('book', -0.45, T + 0.011 + i * 0.023, Z1 - 0.17, 0.19, 0.02, 0.25, M['paper'], 0.002, rot=ry)
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.active_object; o.scale = (0.192, 0.252, 1); bpy.ops.object.transform_apply(scale=True)
    o.location = V(-0.45, T + 0.0215 + i * 0.023, Z1 - 0.17); o.rotation_euler = (0, 0, ry + math.pi); o.data.materials.append(imgmat('cov' + f, f, 0.7, coat=0.3))
cube('geobox', 0.03, T + 0.011, Z1 - 0.06, 0.2, 0.022, 0.07, M['blue'], 0.004, rot=0.04)
lathe('bottle', [(0, 0), (0.032, 0), (0.034, 0.006), (0.034, 0.18), (0.026, 0.205), (0.016, 0.215), (0.016, 0.235), (0, 0.235)], -0.47, T, Z1 - 0.05, M['steel'])
lathe('glass', [(0, 0), (0.026, 0), (0.028, 0.002), (0.03, 0.09), (0.029, 0.09), (0.027, 0.003), (0, 0.003)], 0.5, T, Z1 - 0.1, M['glass']); lathe('milk', [(0, 0), (0.026, 0), (0.0275, 0.07), (0, 0.07)], 0.5, T + 0.003, Z1 - 0.1, M['pillow'])
cube('nbcover', 0.03 * z + 0.109, T + 0.002, 0.405 * z, 0.446, 0.004, 0.282, M['red'], 0.0015); cube('nbpages', 0.03 * z + 0.21, T + 0.006, 0.405 * z, 0.21, 0.0035, 0.27, M['paper'], 0.001); cube('nbright', 0.03 * z, T + 0.006, 0.405 * z, 0.21, 0.003, 0.27, M['paper'], 0.001)
# the shelf of toys, and the wall: posters, his drawings, the timetable, the 2011 calendar, a switchboard and its conduit
cube('toyshelf', -0.75, 0.98, B + 0.13, 1.5, 0.035, 0.24, M['bedwood'], 0.006)
for x in (-1.4, -0.1): cube('bracket', x, 0.93, B + 0.08, 0.025, 0.09, 0.14, M['iron'], 0.002)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.085, location=V(-1.25, 1.17, B + 0.14), segments=48, ring_count=24); bpy.context.active_object.data.materials.append(M['globe']); bpy.ops.object.shade_smooth()
cylinder('globestand', -1.25, 1.03, B + 0.14, 0.05, 0.03, M['iron'], 32)
lathe('rocket', [(0, 0), (0.04, 0), (0.04, 0.2), (0.0, 0.29)], -0.9, 1.0, B + 0.14, plain('rocketw', '#f4f1e8', 0.4))
lathe('trophy', [(0, 0), (0.03, 0), (0.03, 0.02), (0.012, 0.03), (0.012, 0.05), (0.035, 0.07), (0.04, 0.12), (0, 0.12)], -0.55, 1.0, B + 0.14, plain('gold', '#e8b62e', 0.25, 0.9))
for i, (c, hh) in enumerate((('#c8392b', 0.2), ('#2f6fd0', 0.18), ('#e8a92e', 0.22), ('#3a8a52', 0.19), ('#f2f0e8', 0.17))): cube('sbook', -0.32 + i * 0.032, 1.0 + hh / 2, B + 0.13, 0.028, hh, 0.15, plain('sb%d' % i, c, 0.6), 0.002)
def pic(cx, cy, w, h, file, rz=0.0, depth=0.002, gloss=0.75, tape=False):
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.active_object; o.scale = (w, h, 1); bpy.ops.object.transform_apply(scale=True)
    o.location = V(cx, cy, B + depth); o.rotation_euler = (math.pi / 2, rz, 0); o.data.materials.append(imgmat('pic' + file, file, gloss))
    md = o.modifiers.new('sol', 'SOLIDIFY'); md.thickness = 0.001
    if tape:
        for sx in (-1, 1): cube('tape', cx + sx * w * 0.42, cy + h / 2 - 0.01, B + depth + 0.001, 0.05, 0.022, 0.0008, plain('tape', '#efe6c8', 0.5), 0, rot=0)
    return o
pic(-0.82, 1.58, 0.45, 0.63, 'posterJet.png', 0.0, gloss=0.55)
pic(0.22, 1.62, 0.72, 0.51, 'posterSpace.png', 0.0, gloss=0.55)
pic(1.3, 1.3, 0.4, 0.31, 'drawingMe.png', -0.04, tape=True)
pic(-1.42, 1.42, 0.38, 0.285, 'timetable.png', 0.02, tape=True)
pic(0.86, 1.62, 0.3, 0.4, 'calendar2011.png', 0.0)
for x, y, rz, f in ((-0.3, 2.05, 0.08, 'plane1.png'), (0.85, 2.1, -0.06, 'plane2.png'), (1.55, 1.75, 0.05, 'plane3.png')): pic(x, y, 0.28, 0.21, f, rz, tape=True)
cube('nail', 0.86, 1.84, B + 0.01, 0.006, 0.006, 0.02, M['iron'], 0)
# the switchboard, its switches and the conduit up to the tube light; a socket with a plug
sbm = plain('switchboard', '#ece8dc', 0.35, coat=0.2); cube('switchboard', -0.12, 1.2, B + 0.012, 0.34, 0.17, 0.024, sbm, 0.004)
for i in range(5): cube('switch', -0.24 + i * 0.045, 1.22, B + 0.026, 0.026, 0.045, 0.01, plain('sw', '#f6f3ea', 0.3), 0.002); cube('swdot', -0.24 + i * 0.045, 1.235, B + 0.032, 0.008, 0.008, 0.002, plain('swr', '#c8281e', 0.4), 0)
cube('ind', 0.0, 1.17, B + 0.026, 0.012, 0.012, 0.006, emit('ind', '#ff3a20', 3.0), 0)
cube('conduit', -0.12, 1.75, B + 0.009, 0.022, 0.93, 0.016, sbm, 0.003); cube('conduit2', -0.26, 2.22, B + 0.009, 0.3, 0.022, 0.016, sbm, 0.003)
# dirt the hands leave round a switchboard

# his school bag leaning on the desk leg, a pencil box, slippers by the bed
bagm = noisy('bag', '#24406e', '#1c3358', scale=60, rough=0.75, bump=0.25, detail=6)
bag = cube('bag', 0.72, 0.2, 0.42, 0.3, 0.4, 0.15, bagm, 0.05, rot=0.3); bag.rotation_euler = (0, math.radians(-8), -0.3)
cube('pocket', 0.735, 0.13, 0.5, 0.22, 0.16, 0.05, noisy('bag2', '#e8a92e', '#c98e20', scale=60, rough=0.7, bump=0.25), 0.03, rot=0.3)
cube('strap', 0.72, 0.42, 0.42, 0.1, 0.04, 0.03, bagm, 0.012, rot=0.3)
for sx in (-1, 1): cube('slipper', 1.0 + sx * 0.07, 0.012, B + 1.15, 0.09, 0.024, 0.25, plain('slip', '#2f6a4a', 0.7), 0.01, rot=0.2 + sx * 0.08)
# a rug
cube('rug', -0.2, 0.004, 0.75, 2.0, 0.008, 1.5, M['rug'], 0.002)

# ---------------------------------------------------------------- outside: the 2011 town three floors below, a clear sky, a moon
def facade_mat():
    """houses of plastered brick in faded paints; windows lit by tube lights (cool) or bulbs (warm), many dark; light only on the walls"""
    m = bpy.data.materials.new('facade'); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']
    geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Position'], sep.inputs[0])
    hx = nt.nodes.new('ShaderNodeMath'); hx.operation = 'ADD'; nt.links.new(sep.outputs['X'], hx.inputs[0]); nt.links.new(sep.outputs['Y'], hx.inputs[1])
    zs = nt.nodes.new('ShaderNodeMath'); zs.operation = 'MULTIPLY'; zs.inputs[1].default_value = 0.6; nt.links.new(sep.outputs['Z'], zs.inputs[0])
    cmb = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(hx.outputs[0], cmb.inputs['X']); nt.links.new(zs.outputs[0], cmb.inputs['Y'])
    br = nt.nodes.new('ShaderNodeTexBrick'); br.offset = 0.0; br.squash = 1.0; br.inputs['Scale'].default_value = 1.0; br.inputs['Brick Width'].default_value = P.get('winW', 2.2); br.inputs['Row Height'].default_value = 3.1 * 0.6
    br.inputs['Mortar Size'].default_value = P.get('winM', 0.42); br.inputs['Mortar Smooth'].default_value = 0.05; br.inputs['Bias'].default_value = 0.0; br.inputs['Color1'].default_value = (1, 1, 1, 1); br.inputs['Color2'].default_value = (0, 0, 0, 1); br.inputs['Mortar'].default_value = (0, 0, 0, 1)
    nt.links.new(cmb.outputs[0], br.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB'); r = ramp.color_ramp; r.interpolation = 'CONSTANT'; r.elements[0].color = (0, 0, 0, 1); r.elements[1].position = 0.66; r.elements[1].color = hexc('#ffb469')
    e = r.elements.new(0.84); e.color = hexc('#dfeaff'); e2 = r.elements.new(0.95); e2.color = hexc('#ffd8a0')
    rgb2bw = nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(br.outputs['Color'], rgb2bw.inputs[0]); nt.links.new(rgb2bw.outputs[0], ramp.inputs[0])
    nrm = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Normal'], nrm.inputs[0]); wallonly = nt.nodes.new('ShaderNodeMath'); wallonly.operation = 'LESS_THAN'; wallonly.inputs[1].default_value = 0.5
    ab = nt.nodes.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; nt.links.new(nrm.outputs['Z'], ab.inputs[0]); nt.links.new(ab.outputs[0], wallonly.inputs[0])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.3; nt.links.new(geo.outputs['Position'], nz.inputs['Vector'])
    inner = nt.nodes.new('ShaderNodeMapRange'); inner.inputs['To Min'].default_value = 0.35; inner.inputs['To Max'].default_value = 1.2; nt.links.new(nz.outputs['Fac'], inner.inputs['Value'])
    em = nt.nodes.new('ShaderNodeMath'); em.operation = 'MULTIPLY'; nt.links.new(wallonly.outputs[0], em.inputs[0]); nt.links.new(inner.outputs[0], em.inputs[1])
    emk = nt.nodes.new('ShaderNodeMath'); emk.operation = 'MULTIPLY'; emk.inputs[1].default_value = P.get('winGlow', 1.5); nt.links.new(em.outputs[0], emk.inputs[0])
    nt.links.new(ramp.outputs[0], bs.inputs['Emission Color']); nt.links.new(emk.outputs[0], bs.inputs['Emission Strength'])
    oi = nt.nodes.new('ShaderNodeAttribute'); oi.attribute_name = 'pal'; pal = nt.nodes.new('ShaderNodeValToRGB'); pr = pal.color_ramp; pr.interpolation = 'CONSTANT'
    pr.elements[0].color = hexc('#a89c86'); pr.elements[1].position = 0.8; pr.elements[1].color = hexc('#8fa4a0')
    for pos, c in ((0.12, '#b88e86'), (0.26, '#c8bca0'), (0.4, '#9aa48a'), (0.52, '#8e8a84'), (0.64, '#a8b4c0'), (0.9, '#c2a878')): x = pr.elements.new(pos); x.color = hexc(c)
    nt.links.new(oi.outputs['Fac'], pal.inputs[0])
    dirt = nt.nodes.new('ShaderNodeTexNoise'); dirt.inputs['Scale'].default_value = 0.6; dirt.inputs['Detail'].default_value = 8; nt.links.new(geo.outputs['Position'], dirt.inputs['Vector'])
    dm = nt.nodes.new('ShaderNodeMix'); dm.data_type = 'RGBA'; dm.blend_type = 'MULTIPLY'; dm.inputs['Factor'].default_value = 0.85; nt.links.new(pal.outputs[0], dm.inputs['A']); nt.links.new(dirt.outputs['Color'], dm.inputs['B'])
    win = nt.nodes.new('ShaderNodeMix'); win.data_type = 'RGBA'; nt.links.new(dm.outputs['Result'], win.inputs['A']); win.inputs['B'].default_value = hexc('#141618')
    mortarmask = nt.nodes.new('ShaderNodeMath'); mortarmask.operation = 'SUBTRACT'; mortarmask.inputs[0].default_value = 1.0; nt.links.new(br.outputs['Fac'], mortarmask.inputs[1])
    wm = nt.nodes.new('ShaderNodeMath'); wm.operation = 'MULTIPLY'; nt.links.new(mortarmask.outputs[0], wm.inputs[0]); nt.links.new(wallonly.outputs[0], wm.inputs[1]); nt.links.new(wm.outputs[0], win.inputs['Factor'])
    nt.links.new(win.outputs['Result'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.9
    return m
FAC = facade_mat(); tank = plain('tank', '#1c2224', 0.6); treem = noisy('tree', '#1a2a16', '#0e180c', scale=4, rough=0.9, bump=0.5); slab = plain('slab', '#8a8478', 0.85); roofm = plain('rf', '#3a3a38', 0.9); polem = plain('pole', '#3a3a3a', 0.5, 0.6)
GY = -10.2; rnd = random.Random(5)
from mathutils import Matrix
TB = {k_: bmesh.new() for k_ in ('house', 'slab', 'roof', 'tank', 'tree', 'pole')}
for b_ in TB.values(): b_.verts.layers.float.new('pal')
def bbox(key, cx, cy, cz, w, h, d, val=0.0):
    bm_ = TB[key]; r = bmesh.ops.create_cube(bm_, size=1.0, matrix=Matrix.Translation(V(cx, cy, cz)) @ Matrix.Diagonal((w, d, h, 1)))
    lay = bm_.verts.layers.float['pal']
    for v in r['verts']: v[lay] = val
def bcyl(key, cx, cy, cz, r, h, seg=16):
    bmesh.ops.create_cone(TB[key], cap_ends=True, segments=seg, radius1=r, radius2=r, depth=h, matrix=Matrix.Translation(V(cx, cy, cz)))
def bball(key, cx, cy, cz, r):
    res = bmesh.ops.create_icosphere(TB[key], subdivisions=2, radius=r, matrix=Matrix.Translation(V(cx, cy, cz)))
    for v in res['verts']: v.co += v.co.normalized() * 0 + Vector(((rnd.random() - 0.5) * r * 0.35, (rnd.random() - 0.5) * r * 0.35, (rnd.random() - 0.5) * r * 0.35))
def house(x, zz, w, d, fl):
    h = fl * 3.1; bbox('house', x, GY + h / 2, zz, w, h, d, rnd.random())
    for f in range(1, fl): bbox('slab', x, GY + f * 3.1 - 0.05, zz, w + 0.3, 0.1, d + 0.3)
    bbox('slab', x, GY + h + 0.45, zz, w, 0.9, d); bbox('roof', x, GY + h + 0.06, zz, w - 0.3, 0.12, d - 0.3)
    if rnd.random() < 0.85: bcyl('tank', x + (rnd.random() - 0.5) * w * 0.5, GY + h + 0.65, zz + (rnd.random() - 0.5) * d * 0.5, 0.55, 1.1)
nlights = 0
for lane in range(-6, 7):
    lz = lane * 26.0
    x = -12 - rnd.random() * 6
    while x > -280:
        w = 7 + rnd.random() * 5; d = 9 + rnd.random() * 4
        for side in (-1, 1):
            if rnd.random() < 0.93: house(x - w / 2, lz + side * (4.5 + d / 2), w, d, (1 + int(rnd.random() * 2)) if x > -45 else (1 + int(rnd.random() ** 2.2 * 3) + (1 if x < -70 else 0)))
        if rnd.random() < 0.4 and x > -200:
            ld = bpy.data.lights.new('sodium', 'POINT'); ld.energy = P.get('lampW', 260); ld.color = (1.0, 0.6, 0.26); ld.shadow_soft_size = 0.15
            lo = bpy.data.objects.new('sodium', ld); lo.location = V(x, GY + 6.5, lz); sc.collection.objects.link(lo); nlights += 1
            bcyl('pole', x, GY + 3.3, lz + 3.2, 0.07, 6.6, 8)
        if rnd.random() < 0.3: bball('tree', x, GY + 5 + rnd.random() * 3, lz + (rnd.random() - 0.5) * 6, 2.5 + rnd.random() * 2)
        x -= w + 0.4 + rnd.random() * 1.5
for key, mat in (('house', FAC), ('slab', slab), ('roof', roofm), ('tank', tank), ('tree', treem), ('pole', polem)):
    me = bpy.data.meshes.new(key); TB[key].to_mesh(me); TB[key].free(); o = bpy.data.objects.new(key, me); sc.collection.objects.link(o); me.materials.append(mat)
_log.append('town lights %d' % nlights)
wirem = plain('wire', '#101010', 0.5)
for i in range(P.get('wires', 40)):
    x1 = -14 - rnd.random() * 60; lz = round((rnd.random() - 0.5) * 6) * 26.0; zA = lz - 4.5 - rnd.random() * 3; zB = lz + 4.5 + rnd.random() * 3; x2 = x1 - (rnd.random() - 0.5) * 8
    yA = GY + 3.1 * (1 + int(rnd.random() * 2)) + 0.6; yB = GY + 3.1 * (1 + int(rnd.random() * 2)) + 0.6; sag = 0.6 + rnd.random() * 0.8
    cu = bpy.data.curves.new('wire', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.012; sp = cu.splines.new('POLY'); n = 12; sp.points.add(n - 1)
    for j in range(n):
        t = j / (n - 1); p = V(x1 + (x2 - x1) * t, yA + (yB - yA) * t - sag * 4 * t * (1 - t), zA + (zB - zA) * t); sp.points[j].co = (p.x, p.y, p.z, 1)
    o = bpy.data.objects.new('wire', cu); o.data.materials.append(wirem); sc.collection.objects.link(o)
w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; wn = w.node_tree; wn.nodes.clear(); wo = wn.nodes.new('ShaderNodeOutputWorld'); bg = wn.nodes.new('ShaderNodeBackground')
tcw = wn.nodes.new('ShaderNodeTexCoord'); sep = wn.nodes.new('ShaderNodeSeparateXYZ'); wn.links.new(tcw.outputs['Generated'], sep.inputs[0])
grad = wn.nodes.new('ShaderNodeValToRGB'); g = grad.color_ramp; g.elements[0].position = 0.0; g.elements[0].color = hexc('#2e3048'); g.elements[1].position = 0.6; g.elements[1].color = hexc('#03061a')
e = g.elements.new(0.06); e.color = hexc('#1c2446'); e2 = g.elements.new(0.25); e2.color = hexc('#0a1030'); wn.links.new(sep.outputs['Z'], grad.inputs[0])
stars = wn.nodes.new('ShaderNodeTexVoronoi'); stars.inputs['Scale'].default_value = 500; stars.inputs['Randomness'].default_value = 1.0; wn.links.new(tcw.outputs['Generated'], stars.inputs['Vector'])
st = wn.nodes.new('ShaderNodeMath'); st.operation = 'LESS_THAN'; st.inputs[1].default_value = 0.03; wn.links.new(stars.outputs['Distance'], st.inputs[0])
up = wn.nodes.new('ShaderNodeMath'); up.operation = 'GREATER_THAN'; up.inputs[1].default_value = 0.05; wn.links.new(sep.outputs['Z'], up.inputs[0]); sm = wn.nodes.new('ShaderNodeMath'); sm.operation = 'MULTIPLY'; wn.links.new(st.outputs[0], sm.inputs[0]); wn.links.new(up.outputs[0], sm.inputs[1])
add = wn.nodes.new('ShaderNodeMix'); add.data_type = 'RGBA'; add.blend_type = 'ADD'; wn.links.new(sm.outputs[0], add.inputs['Factor']); wn.links.new(grad.outputs[0], add.inputs['A']); add.inputs['B'].default_value = (1.6, 1.6, 1.5, 1)
wn.links.new(add.outputs['Result'], bg.inputs['Color']); bg.inputs['Strength'].default_value = P.get('sky', 0.5); wn.links.new(bg.outputs[0], wo.inputs[0])
bpy.ops.object.light_add(type='SUN', location=(0, 0, 10)); S = bpy.context.active_object; S.data.energy = 0.12; S.data.color = (0.62, 0.72, 1.0); S.data.angle = 0.02
S.rotation_euler = ((V(0.6, 0.4, 0.2) - V(-4.8, 2.8, -0.3)).to_track_quat('-Z', 'Y')).to_euler()
bpy.ops.mesh.primitive_uv_sphere_add(radius=9, location=V(-430, 75, -160)); moon = bpy.context.active_object; moon.data.materials.append(emit('moon', '#fff4d8', 8.0))

# ---------------------------------------------------------------- the lens and the render
# One picture (P['cam'], tests), or every plate of a list (P['cams'] = [{key, p, t, fov, up}], or P['camsUrl'] + P['keys']): the set is built once,
# then each lens is placed and rendered to plates/<key>.jpg. The film (film.js) draws the people over these at the same lens.
from mathutils import Matrix
bpy.ops.object.camera_add(location=(0, 0, 0)); cam = bpy.context.active_object; cam.data.sensor_fit = 'VERTICAL'; sc.camera = cam; cam.data.clip_start = 0.02; cam.data.clip_end = 3000
def setcam(p, t, fov, up=(0, 1, 0)):
    cam.location = V(*p); f = (V(*t) - V(*p)).normalized(); u = V(*up).normalized()
    if abs(f.dot(u)) > 0.999: u = V(0, 0, 1)
    r = f.cross(u).normalized(); u2 = r.cross(f).normalized(); cam.rotation_euler = Matrix((r, u2, -f)).transposed().to_euler(); cam.data.angle_y = math.radians(fov)
sc.render.engine = 'CYCLES'; sc.cycles.samples = P.get('samples', 96); sc.cycles.use_denoising = True
_log.append('build s %.1f' % (time.time() - _T0)); pick_gpu(sc)
sc.render.resolution_x, sc.render.resolution_y = P.get('size', [1920, 1080]); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = P.get('exposure', 0.0)
CAMS = P.get('cams')
if not CAMS and P.get('camsUrl'):
    import json as _json
    _src = P['camsUrl']; _all = _json.loads(urllib.request.urlopen(_src, timeout=90).read().decode('utf-8') if _src.startswith('http') else open(_src).read())
    CAMS = [dict(key=kk, **_all[kk]) for kk in P.get('keys', [])]
if CAMS:
    sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = P.get('quality', 94); POUT = P.get('plates', OUT)
    os.makedirs(POUT, exist_ok=True)
    import shutil
    done = {}
    for cm in CAMS:
        sig = tuple(round(v, 3) for v in list(cm['p']) + list(cm['t']) + list(cm.get('up', (0, 1, 0)))) + (round(cm['fov'], 2),)
        dst = os.path.join(POUT, cm['key'] + '.jpg')
        if sig in done: shutil.copyfile(done[sig], dst); _log.append('%s = %s' % (cm['key'], os.path.basename(done[sig]))); continue
        if P.get('skipDone') and os.path.exists(dst): done[sig] = dst; continue
        setcam(cm['p'], cm['t'], cm['fov'], cm.get('up', (0, 1, 0))); sc.render.filepath = dst; _t0 = time.time(); bpy.ops.render.render(write_still=True); done[sig] = dst; _log.append('%s %.1f s' % (cm['key'], time.time() - _t0))
    open(os.path.join(POUT, 'plates_%s.txt' % P.get('out', 'log')), 'w').write('\n'.join(_log))
else:
    cam_p, cam_t = P.get('cam', [[1.35, 1.12, 1.85], [-0.45, 0.78, 0.0]]); setcam(cam_p, cam_t, P.get('fov', 38))
    sc.render.filepath = os.path.join(OUT, P.get('out', 'test_kw') + '.png'); _t0 = time.time(); bpy.ops.render.render(write_still=True); _log.append('render s %.1f' % (time.time() - _t0))
    if P.get('tiles'):
        import numpy as np
        src = bpy.data.images.load(sc.render.filepath); W_, H_ = src.size; px = np.array(src.pixels[:], dtype=np.float32).reshape(H_, W_, 4); nx, ny = P.get('tiles', [3, 3]); tw, th = W_ // nx, H_ // ny
        for r_ in range(ny):
            for c_ in range(nx):
                sub = px[H_ - (r_ + 1) * th:H_ - r_ * th, c_ * tw:(c_ + 1) * tw, :].copy(); im = bpy.data.images.new('tile', tw, th, alpha=False); im.pixels.foreach_set(sub.ravel())
                im.filepath_raw = sc.render.filepath[:-4] + '_t%d%d.png' % (r_, c_); im.file_format = 'PNG'; im.save()
    open(os.path.join(OUT, P.get('out', 'test_kw') + '.txt'), 'w').write('\n'.join(_log))
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
bm = bmesh.new(); F.box(bm, (0, 0, 0.05), (0.1, 0.1, 0.1), 0); F.obj('done', bm, [F.mat('#808080', 0.5, 0, None)])
