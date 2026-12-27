// All geometry in millimetres. Origin = centre of the hub, +y toward the shutter,
// +z out of the label side. Dimensions marked (L.., D..) are from ECMA-125, Dec 1987.
import * as THREE from 'three';
import * as T from './textures.js';

const HALF_W = 45;                 // L2 / 2
const TOP = 48.5, BOTTOM = -45.5;  // L1 = 94, hub 31 + 17.5 below the shutter edge (L4, L29)
const FACE = 1.65;                 // E1 / 2
const FLOOR = 1.40;                // floor of the shutter and label recesses
const CAVITY = 43.6;
export const TAB_TRAVEL = 3.9;     // write-protect tab: clear of its hole to covering it
export const TRAVEL = 10.7;        // closed to open; open edge sits at L32
const WINDOW = [[-4.5, 19.5, .5], [4.5, 19.5, .5], [4.5, 41.6, .5], [2.6, 42.5, 1.5], [-2.6, 42.5, 1.5], [-4.5, 41.6, .5]]; // L15-L18

// Polygon with a radius per corner: [x, y, r]
function poly(points, Kind = THREE.Shape) {
  const s = new Kind(), n = points.length;
  points.forEach(([x, y, r = 0], i) => {
    const [px, py] = points[(i + n - 1) % n], [nx, ny] = points[(i + 1) % n];
    const a = Math.hypot(px - x, py - y), b = Math.hypot(nx - x, ny - y);
    const q = Math.min(r, a / 2, b / 2);
    const ax = x + (px - x) / a * q, ay = y + (py - y) / a * q;
    i ? s.lineTo(ax, ay) : s.moveTo(ax, ay);
    if (q) s.quadraticCurveTo(x, y, x + (nx - x) / b * q, y + (ny - y) / b * q);
  });
  s.closePath();
  return s;
}
const hole = p => poly(p, THREE.Path);
const rect = (x, y, w, h, r = 0) => [[x - w / 2, y - h / 2, r], [x + w / 2, y - h / 2, r], [x + w / 2, y + h / 2, r], [x - w / 2, y + h / 2, r]];
const circle = (x, y, r, Kind = THREE.Path) => { const p = new Kind(); p.absarc(x, y, r, 0, Math.PI * 2); return p; };
const annulus = (r0, r1) => { const s = circle(0, 0, r1, THREE.Shape); s.holes.push(circle(0, 0, r0)); return s; };

// Extrude from z0 to z1, optionally with rounded edges that stay inside the outline.
function slab(shape, z0, z1, bevel = 0, curveSegments = 24) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: z1 - z0 - 2 * bevel, curveSegments,
    bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3,
  });
  g.translate(0, 0, z0 + bevel);
  return g;
}

function mesh(geo, mat, shadows = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = shadows;
  return m;
}

/* ---------- shell ---------- */

const notch = side => side > 0 // thumb notches, back half only (L41-L43)
  ? [[45, 36.4, .3], [42, 36.6, 2], [42, 40.4, 2], [45, 40.6, .3]]
  : [[-45, 40.6, .3], [-42, 40.4, 2], [-42, 36.6, 2], [-45, 36.4, .3]];

const rightEdge = back => [[HALF_W, BOTTOM, 2], ...(back ? notch(1) : []), [HALF_W, 43.5, .4], [40, TOP, .4],
  [36, TOP, .1], [36, 48], [28, 48, .2], [26.5, 46.5, .2]];
const leftEdge = back => [[-36.5, TOP, .15], [-HALF_W, TOP, 2], ...(back ? notch(-1) : []), [-HALF_W, BOTTOM, 2]];

// The hub opening (D1) overlaps the bottom of the shutter track, so on the back the
// skin's edge follows the track, dips round the opening, and carries on.
const hubDip = () => {
  const r = 13.25, a = Math.asin(12 / r), n = 120;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = a - (Math.PI + 2 * a) * i / n;
    return [r * Math.cos(t), r * Math.sin(t)];
  });
};

// Outer skin: leaves out the shutter track and the label recess, so both read as sunken.
const skinShape = (back, labelTop) => poly([
  [-36.5, BOTTOM, .1], [-36.5, labelTop, 1.2], [36.5, labelTop, 1.2], [36.5, BOTTOM, .1],
  ...rightEdge(back),
  [24.5, 46.5], [24.5, 12, 1.8], ...(back ? hubDip() : []), [-36.5, 12, 1.8],
  ...leftEdge(back),
]);
// Body under the skin, with the drive's shutter-lever notch (L26, L27, L45).
const bodyShape = back => poly([
  ...rightEdge(back), [17, 46.5, .1], [17, 43.5, .2], [15.5, 43.5, .2], [11, 48.05, .2], [-36.5, 48.05],
  ...leftEdge(back),
]);

const HD = rect(40, -36.75, 4, 3.8, .3);                 // L5, L19
const PROTECT = rect(-40, -36.75, 4, 3.8, .3);
const PROTECT_SLOT = rect(-40, -34, 4, 9.4, .3);
const SPRING_POCKET = [[-43.4, 41.2, .6], [-43.4, 47, .6], [-12, 47, .4], [-12, 45.6, .4]];
const locating = () => [circle(-40, 31, 1.8), hole(rect(40, 31, 4.4, 3.6, 1.2))]; // D2, L5-L7

function shellHalf(back, plastic, moulded) {
  const g = new THREE.Group();
  const holes = back
    ? () => [hole(HD), hole(PROTECT_SLOT), ...locating()]
    : () => [hole(HD), hole(PROTECT)];
  // Built as if facing +z, then mirrored through z for the back half.
  const place = (z0, z1) => back ? [-z1, -z0] : [z0, z1];

  const skin = skinShape(back, back ? -30 : 9.6);
  skin.holes.push(...holes());
  const body = bodyShape(back);
  body.holes.push(...holes(), hole(WINDOW));
  if (back) body.holes.push(circle(0, 0, 13.25));        // D1
  const rim = bodyShape(back);
  rim.holes.push(...holes(), circle(0, 0, CAVITY), hole(SPRING_POCKET));

  g.add(mesh(slab(skin, ...place(1.0, FACE), .18), plastic));
  const bodyMesh = mesh(slab(body, ...place(.9, FLOOR), 0, 64), plastic);
  const rimMesh = mesh(slab(rim, ...place(.03, .9), 0, 96), plastic); // .03 leaves a hairline seam
  // A hair narrower than the skin so their side walls never fight.
  for (const m of [bodyMesh, rimMesh]) m.scale.set(.9997, .9997, 1);
  g.add(bodyMesh, rimMesh);

  if (!back) {
    // ring that keeps the hub centred, and the bearing pad (visible when exploded)
    g.add(mesh(slab(annulus(10.85, 11.5), .5, .9), plastic));
    g.add(mesh(slab(circle(0, 0, 3.5, THREE.Shape), .6, .9), plastic));
    // moulded insertion arrow
    const arrow = poly([[-43, 40.6, .1], [-38.6, 40.6, .1], [-40.8, 45.4, .1]]);
    arrow.holes.push(hole([[-42.1, 41.2], [-39.5, 41.2], [-40.8, 44]]));
    g.add(mesh(slab(arrow, FACE - .02, FACE + .12), moulded));
    // moulded "HD"
    const h = poly([[37.6, -31.2], [38.3, -31.2], [38.3, -29.6], [39.3, -29.6], [39.3, -31.2], [40, -31.2], [40, -27.2], [39.3, -27.2], [39.3, -28.9], [38.3, -28.9], [38.3, -27.2], [37.6, -27.2]]);
    const d = poly([[40.7, -31.2], [43.3, -31.2, 1.3], [43.3, -27.2, 1.3], [40.7, -27.2]]);
    d.holes.push(hole([[41.4, -30.5], [42.6, -30.5, .7], [42.6, -27.9, .7], [41.4, -27.9]]));
    g.add(mesh(slab(h, FACE - .02, FACE + .12), moulded), mesh(slab(d, FACE - .02, FACE + .12), moulded));
  } else {
    // finger-grip ribs above the label
    for (let i = 0; i < 6; i++)
      g.add(mesh(slab(poly(rect(0, -20 - i * 1.4, 26 - i * 2.2, .5, .25)), -FACE - .12, -FACE + .02), moulded));
  }
  return g;
}

/* ---------- shutter (modelled open; slides +x to close) ---------- */

function shutter(metal, edgeMetal) {
  const g = new THREE.Group();
  const L = -33.9, R = 13.6, B = 13.2, bend = 47.6, th = .2, out = 1.62;
  const window = [[-5.6, 17.6, 1], [6.4, 17.6, 1], [6.4, 43.4, 1], [-5.6, 43.4, 1]];   // L33 = 12
  for (const back of [false, true]) {
    const s = poly([[L, B, 1.4], [R, B, 1.4], [R, bend], [L, bend]]);
    s.holes.push(hole(window), hole(rect(L + 4.2, B + 2.6, 3.6, 1.1, .3)));
    const z = back ? [-out, -out + th] : [out - th, out];
    g.add(mesh(slab(s, ...z, .04), metal));
    // pressed lip around the opening
    const lip = poly([[-6.5, 16.7, 1.6], [7.3, 16.7, 1.6], [7.3, 44.3, 1.6], [-6.5, 44.3, 1.6]]);
    lip.holes.push(hole([[-6.1, 17.1, 1.3], [6.9, 17.1, 1.3], [6.9, 43.9, 1.3], [-6.1, 43.9, 1.3]]));
    g.add(mesh(slab(lip, ...(back ? [-out - .05, -out + .03] : [out - .03, out + .05]), .03), metal));
    // pressed stiffening rib
    const rib = poly(rect(-20, 20, 18, .7, .35));
    g.add(mesh(slab(rib, ...(back ? [-out - .05, -out + .03] : [out - .03, out + .05]), .03), metal));
  }
  // folded top: a U profile run along x
  const y = 48.4, r = .45;
  const u = new THREE.Shape();
  u.moveTo(-out, bend); u.lineTo(-out, y - r); u.quadraticCurveTo(-out, y, -out + r, y);
  u.lineTo(out - r, y); u.quadraticCurveTo(out, y, out, y - r); u.lineTo(out, bend);
  u.lineTo(out - th, bend); u.lineTo(out - th, y - r); u.quadraticCurveTo(out - th, y - th, out - r, y - th);
  u.lineTo(-out + r, y - th); u.quadraticCurveTo(-out + th, y - th, -out + th, y - r); u.lineTo(-out + th, bend);
  const fold = new THREE.ExtrudeGeometry(u, { depth: R - L, bevelEnabled: false, curveSegments: 8 });
  // profile (x=z, y=y), extruded along +z, turned to run along x
  fold.rotateY(Math.PI / 2); fold.translate(L, 0, 0);
  g.add(mesh(fold, edgeMetal));
  return g;
}

/* ---------- disk and hub ---------- */

function diskAndHub(filmMat, steel) {
  const g = new THREE.Group();
  g.add(mesh(slab(annulus(12.4, 42.9), 0, .08, 0, 160), filmMat));            // D4, E2

  const face = circle(0, 0, 12.5, THREE.Shape);                                // D5
  face.holes.push(hole(rect(0, 0, 4, 4, 1)));                                  // L35
  const a = Math.PI / 12, at = (s, t, r) => [-(s * Math.cos(a) - t * Math.sin(a)), s * Math.sin(a) + t * Math.cos(a), r];
  face.holes.push(hole([at(-2, 5.5, 1), at(6, 5.5, 1), at(6, 10, 2), at(-2, 10, 1)])); // L37-L40
  g.add(mesh(slab(face, -1.35, -1.05, .1, 96), steel));
  g.add(mesh(slab(annulus(12.1, 12.48), -1.22, .1, 0, 96), steel));
  g.add(mesh(slab(annulus(12.1, 15.5), .085, .35, .05, 96), steel));           // D6
  return g;
}

/* ---------- label: one strip folded round the bottom edge ---------- */

async function paperLabel() {
  const w = 71.6, top = 9, backTop = -30.6, z = 1.45, e = BOTTOM - .06, r = .14;
  const path = [[top, z], [e + r, z]];
  for (let i = 1; i <= 5; i++) { const t = i / 5 * Math.PI / 2; path.push([e + r - r * Math.sin(t), z - r + r * Math.cos(t)]); }
  for (let i = 0; i <= 5; i++) { const t = i / 5 * Math.PI / 2; path.push([e + r - r * Math.cos(t), -z + r - r * Math.sin(t)]); }
  path.push([backTop, -z]);
  const len = [0];
  for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const total = len.at(-1), pos = [], uv = [], idx = [];
  path.forEach(([y, zz], i) => {
    pos.push(-w / 2, y, zz, w / 2, y, zz);
    uv.push(0, 1 - len[i] / total, 1, 1 - len[i] / total);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const map = await T.label(w, total, len[1]);
  const paper = new THREE.MeshStandardMaterial({ map, roughness: .82, alphaTest: .5, envMapIntensity: .75 });
  const adhesive = paper.clone(); // same outline, no print
  adhesive.side = THREE.BackSide;
  adhesive.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = vec3(.70, .66, .55);');
  };
  const both = new THREE.Group();
  both.add(mesh(g, paper), mesh(g, adhesive));
  return both;
}

/* ---------- shutter spring: a hairpin whose long arm follows the shutter ---------- */

function spring(steel) {
  const g = new THREE.Group();
  const cx = -41.2, cy = 43.6, wire = .3;
  const pts = [new THREE.Vector3(-43, 46.6, -.35), new THREE.Vector3(-42.9, 45, -.35)];
  for (let i = 0; i <= 44; i++) {
    const t = Math.PI - i / 44 * Math.PI * 4.5;
    pts.push(new THREE.Vector3(cx + 1.5 * Math.cos(t), cy + 1.5 * Math.sin(t), -.35 + i / 44 * .7));
  }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, wire, 8), steel));
  const root = pts.at(-1);
  const arm = mesh(new THREE.CylinderGeometry(wire, wire, 1, 10), steel);
  const hook = mesh(new THREE.TorusGeometry(.6, wire, 8, 20, Math.PI * 1.4), steel);
  g.add(arm, hook);
  const tip = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  g.userData.follow = open => {
    tip.set(-32.4 + (1 - open) * TRAVEL, 46, root.z);
    dir.subVectors(tip, root);
    arm.position.addVectors(root, tip).multiplyScalar(.5);
    arm.scale.y = dir.length();
    arm.quaternion.setFromUnitVectors(up, dir.normalize());
    hook.position.set(tip.x, tip.y + .6, tip.z);
    hook.rotation.z = -Math.PI / 2;
  };
  g.userData.follow(0);
  return g;
}

/* ---------- write-protect tab ---------- */

// Modelled clear of its hole (protected); slides -y to cover it (writable).
function protectTab(plastic, moulded) {
  const g = new THREE.Group(), t = -29.5, b = -34.7;
  g.add(mesh(slab(poly([[-41.9, b, .3], [-38.1, b, .3], [-38.1, t, .3], [-39.1, t, .2], [-39.1, t - 1.4, .3],
    [-40.9, t - 1.4, .3], [-40.9, t, .2], [-41.9, t, .3]]), -1.35, -.1, .08), plastic));   // forked end
  for (let i = 0; i < 3; i++) g.add(mesh(slab(poly(rect(-40, -33.7 + i, 2.8, .4, .1)), -1.5, -1.3), moulded));
  // the real tab is tiny, so give it a larger unseen target
  const target = new THREE.Mesh(new THREE.BoxGeometry(9, 9, .5), plastic);
  target.position.set(-40, -32.5, -1.6); target.visible = false;
  g.add(target);
  return g;
}

/* ---------- wiper tab: clear flap glued inside the back shell, under the liner ---------- */

function wiperTab(clear) {
  const g = new THREE.Group(), y = -26.5, h = 19, crease = -10.5, floor = -.89;
  const glued = mesh(slab(poly([[crease, y - h / 2], [-4.5, y - h / 2, .8], [-4.5, y + h / 2, .8], [crease, y + h / 2]]), 0, .06), clear, false);
  glued.position.z = floor;
  const flap = new THREE.Group();
  flap.position.set(crease, 0, floor);
  flap.add(mesh(slab(poly([[-10, y - h / 2, .8], [0, y - h / 2], [0, y + h / 2], [-10, y + h / 2, .8]]), 0, .06), clear, false));
  g.add(glued, flap);
  // Pressed nearly flat by the liner; springs up once the shell comes away.
  g.userData.relax = t => { flap.rotation.y = .008 + t * .24; };
  return g;
}

/* ---------- assembly ---------- */

export async function buildFloppy() {
  const grain = T.plasticGrain(), brush = T.brushed(), lathe = T.turned(), cloth = T.fabric(), f = T.film();

  const plastic = new THREE.MeshStandardMaterial({ color: '#222225', roughness: .42, bumpMap: grain, bumpScale: 1.4, envMapIntensity: 1.3 });
  const moulded = new THREE.MeshStandardMaterial({ color: '#4a4a4e', roughness: .5 }); // edges catch the light
  const metal = new THREE.MeshStandardMaterial({ color: '#c9cbce', metalness: 1, roughness: .62, roughnessMap: brush.rough, bumpMap: brush.bump, bumpScale: .5, envMapIntensity: 1.25 });
  const edgeMetal = new THREE.MeshStandardMaterial({ color: '#c9cbce', metalness: 1, roughness: .36 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c4c6ca', metalness: 1, roughness: .55, roughnessMap: lathe, bumpMap: lathe, bumpScale: .6, envMapIntensity: 1.4 });
  const wire = new THREE.MeshStandardMaterial({ color: '#d5d7da', metalness: 1, roughness: .25 });
  const filmMat = new THREE.MeshPhysicalMaterial({ map: f.map, roughness: .75, roughnessMap: f.rough, clearcoat: .35, clearcoatRoughness: .28 });
  const linerMat = new THREE.MeshStandardMaterial({ map: cloth, bumpMap: cloth, bumpScale: 1, roughness: 1, envMapIntensity: .8 });
  const clear = new THREE.MeshPhysicalMaterial({ color: '#dfe6ea', roughness: .12, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 });

  const liner = (z0, z1, inner) => {
    // a disc whose outline dips in for the head window
    const s = new THREE.Shape(), a = Math.acos(5 / 42.6);
    const pts = [];
    for (let i = 0; i <= 120; i++) { // from the left of the slot, round the bottom, to the right
      const t = Math.PI - a + (Math.PI + 2 * a) * i / 120;
      pts.push(new THREE.Vector2(42.6 * Math.cos(t), 42.6 * Math.sin(t)));
    }
    pts.push(new THREE.Vector2(5, 18.8), new THREE.Vector2(-5, 18.8));
    s.setFromPoints([...pts.slice(60), ...pts.slice(0, 60)]);
    s.holes.push(circle(0, 0, inner));
    return mesh(slab(s, z0, z1, 0, 96), linerMat);
  };

  const parts = {
    label: await paperLabel(),
    front: shellHalf(false, plastic, moulded),
    frontLiner: liner(.6, .82, 16.2),
    disk: diskAndHub(filmMat, steel),
    backLiner: liner(-.72, -.5, 16.2),
    wiper: wiperTab(clear),
    protect: protectTab(plastic, moulded),
    back: shellHalf(true, plastic, moulded),
    spring: spring(wire),
    shutter: shutter(metal, edgeMetal),
  };

  // Where each part goes in the exploded view, its caption, and where the caption points.
  // A positive x there means "whichever edge is on the open side"; main.js mirrors it.
  const explode = {
    label: [[0, 0, 62], 'Paper label', [35, -8, 1.4]],
    front: [[0, 0, 38], 'Front shell', [44, 28, 1.6]],
    frontLiner: [[0, 0, 19], 'Front liner', [36, 22, .7]],
    disk: [[0, 0, 0], 'Magnetic disk and hub', [42, 4, 0]],
    backLiner: [[0, 0, -17], 'Back liner', [38, -18, -.6]],
    wiper: [[0, 0, -62], 'Wiper tab', [-17, -26.5, .5]], // same move as the back shell: it stays attached
    back: [[0, 0, -62], 'Back shell', [44, -30, -1.6]],
    protect: [[-22, -12, -62], 'Write-protect tab', [-40, -33, -1]],
    spring: [[-26, 20, 0], 'Shutter spring', [-41.2, 43.6, 0]],
    shutter: [[0, 40, 0], 'Metal shutter', [-20, 40, 0]],
  };

  // Order of disassembly, as [start, end] fractions of the whole move. Played backwards to
  // reassemble, so the shutter is first off and last on.
  const span = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function offset(k, [ox, oy, oz], x, out) {
    if (k === 'shutter') return out.set(0, oy * span(x, 0, .34), 0);   // slides up off the edge
    if (k === 'label') // folded round the bottom edge: drops clear, comes forward, rises
      return out.set(0, -18 * (span(x, .26, .44) - span(x, .76, .94)), oz * span(x, .44, .76));
    const apart = span(x, .44, .84), aside = span(x, .7, 1);           // shells part, then loose bits move out
    // the write-protect tab first lifts out of its slot, then goes round the shell's edge
    const lift = k === 'protect' ? 6 * (span(x, .46, .64) - span(x, .88, 1)) : 0;
    return out.set(ox * aside, oy * aside, oz * apart + lift);
  }

  const root = new THREE.Group();
  for (const [k, p] of Object.entries(parts)) { p.name = k; root.add(p); }

  return {
    root, parts, explode, tab: parts.protect,
    pose(open, angle, x, covered) { // x: 0 assembled, 1 exploded. covered: 1 = writable
      for (const [k, [o]] of Object.entries(explode)) offset(k, o, x, parts[k].position);
      parts.protect.position.y -= covered * TAB_TRAVEL;
      parts.shutter.position.x += (1 - open) * TRAVEL;
      // Only the attached shutter loads the spring; as it lifts off, the spring relaxes and stays put.
      parts.spring.userData.follow(open * (1 - span(x, 0, .12)));
      parts.wiper.userData.relax(span(x, .5, .9));
      parts.disk.rotation.z = -angle; // anticlockwise seen from the hub side (ECMA-125 Fig. 4)
    },
  };
}
