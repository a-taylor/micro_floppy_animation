import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildFloppy, TRAVEL, TAB_TRAVEL } from './parts.js';
import { shadowBlob } from './textures.js';
import { Timeline } from './timeline.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), captions = $('captions');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
stage.prepend(renderer.domElement);
const canvas = renderer.domElement;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(26, 1, 10, 2000);

/* studio: softboxes baked into an environment map */
{
  const room = new THREE.Scene();
  room.background = new THREE.Color('#6d6860');
  const box = (w, h, x, y, z, v) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v * .97), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  box(9, 6, -4, 9, 5, 7); box(3, 10, 11, 2, 3, 5); box(3, 9, -12, 1, 1, 3.4);
  box(9, 5, 4, 8, -7, 6); box(2, 9, -7, 1, -10, 4); box(16, 16, 0, -10, 0, .35);
  box(1.2, 9, 3, 1, 12, 2.2); box(1.2, 9, -3, 1, -12, 2.2);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, .025).texture;
}
const lamp = (x, y, z, i, shadow) => {
  const l = new THREE.DirectionalLight('#fff6e8', i);
  l.position.set(x, y, z);
  if (shadow) {
    l.castShadow = true; l.shadow.mapSize.set(2048, 2048);
    Object.assign(l.shadow.camera, { left: -95, right: 95, top: 110, bottom: -80, near: 20, far: 420 });
    l.shadow.bias = -.0004; l.shadow.normalBias = .06; l.shadow.radius = 4;
  }
  scene.add(l);
};
lamp(-70, 120, 150, 1.7, true);
lamp(80, 90, -150, 1.4, false);

const floppy = await buildFloppy();
const rig = new THREE.Group();
rig.add(floppy.root);
scene.add(rig);

const blob = new THREE.Mesh(new THREE.PlaneGeometry(150, 46), new THREE.MeshBasicMaterial({ map: shadowBlob(), transparent: true, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; blob.position.y = -58; blob.renderOrder = -1;
rig.add(blob);

/* camera */
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false;
controls.minDistance = 70; controls.maxDistance = 1100;
const view = { from: null, to: null, t: 1 };
const EXPLODE_TIME = 2.8;
let exploded = false, explodeX = 0, flips = 0, yaw = 0;

function preset() {
  const [az, el, w, h] = exploded ? [-.92, .3, stage.clientWidth < 900 ? 285 : 206, 200] : [.42, .2, 122, 122];
  const tan = Math.tan(camera.fov * Math.PI / 360);
  const d = Math.max(h / 2 / tan, w / 2 / tan / camera.aspect);
  return new THREE.Vector3().setFromSphericalCoords(d, Math.PI / 2 - el, az);
}
const target = () => new THREE.Vector3(0, exploded ? 9 : 0, 0);
function moveCamera(instant = calm, seconds = 1.1, delay = 0) {
  if (instant) { camera.position.copy(preset()); controls.target.copy(target()); view.t = 1; controls.update(); return; }
  view.from = [camera.position.clone(), controls.target.clone()]; view.to = [preset(), target()];
  view.t = -delay / seconds; view.seconds = seconds;
}

let touched = false;
new ResizeObserver(() => {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (!touched) moveCamera(true);
}).observe(stage);

/* state and controls */
let writable = false, tabAt = 0; // tabAt: 0 hole open (protected), 1 hole covered (writable)
const tl = new Timeline();
if (calm) { tl.playing = false; tl.open = 1; tl.phase = 'hold'; }

function sync() {
  $('play').textContent = tl.playing ? 'Pause' : 'Play';
  $('explode').textContent = exploded ? 'Reassemble' : 'Explode';
  $('explode').setAttribute('aria-pressed', exploded);
  $('write').textContent = writable ? 'Writable' : 'Write-protected';
  $('rpm').textContent = `${tl.rpm} rpm`;
  $('real').setAttribute('aria-pressed', tl.rpm === 300);
}
const actions = {
  play() { tl.playing = !tl.playing; },
  flip() { flips++; },
  write() { writable = !writable; },
  explode() { exploded = !exploded; tl.alwaysSpin = exploded; moveCamera(calm, 1.5, exploded ? 0 : EXPLODE_TIME - 1.5); },
  real() { tl.rpm = tl.rpm === 300 ? 45 : 300; $('speed').value = tl.rpm; },
  reset() { touched = false; if (flips % 2) flips++; moveCamera(); },
  speed(v) { tl.rpm = Math.min(300, Math.max(5, v)); $('speed').value = tl.rpm; },
};
for (const id of ['play', 'write', 'flip', 'explode', 'real', 'reset']) $(id).onclick = () => { actions[id](); sync(); };
$('speed').oninput = e => { actions.speed(+e.target.value); sync(); };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const onControl = e.target.closest?.('button, input');
  const k = e.key.toLowerCase();
  if (k === ' ' && !onControl) actions.play();
  else if (k === 'f') actions.flip();
  else if (k === 'w') actions.write();
  else if (k === 'e') actions.explode();
  else if (k === 'r') actions.reset();
  else if (k === 'arrowup' && e.target.id !== 'speed') actions.speed(tl.rpm + 15);
  else if (k === 'arrowdown' && e.target.id !== 'speed') actions.speed(tl.rpm - 15);
  else return;
  e.preventDefault(); sync();
});
sync();

/* dragging the shutter or the write-protect tab; anything else falls through to orbiting */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3();
let grab = null;
const aim = e => {
  const r = canvas.getBoundingClientRect();
  mouse.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
  ray.setFromCamera(mouse, camera);
};
const pick = () => {
  const h = ray.intersectObject(floppy.root, true)[0];
  if (!h) return null;
  for (let o = h.object; o; o = o.parent) {
    if (o === floppy.parts.shutter) return { part: 'shutter', point: h.point };
    if (o === floppy.tab) return { part: 'tab', point: h.point };
  }
  return null;
};
const local = () => ray.ray.intersectPlane(plane, hit) ? floppy.root.worldToLocal(hit.clone()) : null;

canvas.addEventListener('pointerdown', e => {
  if (e.button || grab) return;
  aim(e);
  const h = pick();
  touched = true; view.t = 1;
  if (!h) return;
  e.stopImmediatePropagation();
  const normal = new THREE.Vector3(0, 0, 1).transformDirection(floppy.root.matrixWorld);
  plane.setFromNormalAndCoplanarPoint(normal, h.point);
  grab = { id: e.pointerId, part: h.part, from: local(), open: tl.open, tab: tabAt, moved: 0 };
  if (h.part === 'shutter') tl.grab();
  canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing';
}, true);
canvas.addEventListener('pointermove', e => {
  if (grab?.id === e.pointerId) {
    e.stopImmediatePropagation(); aim(e);
    const p = local();
    if (!p) return;
    if (grab.part === 'shutter') tl.dragTo(grab.open - (p.x - grab.from.x) / TRAVEL);
    else {
      const dy = p.y - grab.from.y;
      grab.moved = Math.max(grab.moved, Math.abs(dy));
      if (grab.moved > .8) tabAt = Math.min(1, Math.max(0, grab.tab - dy / TAB_TRAVEL));
    }
  } else if (!grab && !e.buttons && e.pointerType === 'mouse') {
    aim(e); canvas.style.cursor = { shutter: 'grab', tab: 'pointer' }[pick()?.part] ?? 'move';
  }
}, true);
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, e => {
  if (grab?.id !== e.pointerId) return;
  const { part, moved } = grab;
  grab = null;
  if (part === 'shutter') { tl.release(); canvas.style.cursor = 'grab'; return; }
  if (moved > .8) writable = tabAt > .5; // slid: settle at the nearer end
  else if (type === 'pointerup') actions.write(); // tapped
  canvas.style.cursor = 'pointer'; sync();
}, true);
canvas.addEventListener('wheel', () => { touched = true; view.t = 1; }, { passive: true });

/* captions for the exploded view: two columns with leader lines */
const NS = 'http://www.w3.org/2000/svg';
const lines = document.createElementNS(NS, 'svg');
captions.append(lines);
const tags = Object.entries(floppy.explode).map(([k, [, text, at]]) => {
  const el = document.createElement('span'), line = document.createElementNS(NS, 'path'), dot = document.createElementNS(NS, 'circle');
  el.textContent = text; dot.setAttribute('r', 3); lines.append(line, dot); captions.append(el);
  return { k, el, line, dot, at: new THREE.Vector3(...at) };
});
const v = new THREE.Vector3(), w1 = new THREE.Vector3();
function placeCaptions() {
  const show = explodeX > .88;
  captions.style.opacity = show ? (explodeX - .88) / .12 : 0;
  if (!show) return;
  const w = stage.clientWidth, h = stage.clientHeight;
  // Which local x direction points to screen right, and which face is toward the camera?
  const m = floppy.root.matrixWorld;
  const screenX = w1.set(1, 0, 0).transformDirection(m).dot(v.setFromMatrixColumn(camera.matrixWorld, 0)) < 0 ? -1 : 1;
  const facing = w1.set(0, 0, 1).transformDirection(m).dot(camera.position) > 0 ? 1 : -1;
  // The far parts fan out to one side of the screen, the near ones to the other.
  const fan = w1.set(0, 0, -facing).transformDirection(m).dot(v.setFromMatrixColumn(camera.matrixWorld, 0)) < 0 ? -1 : 1;
  const farSide = fan > 0 ? 'right' : 'left', nearSide = fan > 0 ? 'left' : 'right';
  const cols = { left: [], right: [] };
  for (const t of tags) {
    // the wiper tab is inside the back shell, so it is out of sight from behind
    const hidden = t.k === 'wiper' && facing < 0;
    for (const n of [t.el, t.line, t.dot]) n.style.visibility = hidden ? 'hidden' : '';
    if (hidden) continue;
    v.copy(t.at);
    let side = farSide;
    if (t.k === 'label' || t.k === 'front' || t.k === 'back') {
      const near = (t.k === 'back' ? -1 : 1) === facing;
      if (near) side = nearSide;
      v.x *= screenX * fan * (near ? -1 : 1);
    } else if (t.k === 'shutter' || t.k === 'spring' || t.k === 'protect') side = null;
    else if (t.k !== 'wiper') v.x *= screenX * fan;
    if (t.k === 'disk') floppy.root.localToWorld(v); // the disk itself is turning
    else v.add(floppy.parts[t.k].position).applyMatrix4(m);
    v.project(camera);
    const p = { t, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h };
    cols[side ?? (p.x < w / 2 ? 'left' : 'right')].push(p);
  }
  const reach = Math.min(w / 2 - 10, h * .62), gap = w < 500 ? 23 : 34;
  for (const [side, list] of Object.entries(cols)) {
    list.sort((a, b) => a.y - b.y);
    const top = side === 'left' ? 96 : 24;
    list.forEach((p, i) => { p.ly = Math.max(top, p.y, i ? list[i - 1].ly + gap : 0); });
    for (let i = list.length - 1, max = h - 20; i >= 0; i--, max -= gap) list[i].ly = Math.min(list[i].ly, max);
    for (const { t, x, y, ly } of list) {
      const wide = t.el.offsetWidth, lx = side === 'left' ? w / 2 - reach : w / 2 + reach - wide;
      const from = side === 'left' ? lx + wide : lx, elbow = from + (side === 'left' ? 14 : -14);
      t.el.style.transform = `translate(${lx.toFixed(1)}px,${ly.toFixed(1)}px) translateY(-50%)`;
      t.line.setAttribute('d', `M${from} ${ly}H${elbow}L${x} ${y}`);
      t.dot.setAttribute('cx', x); t.dot.setAttribute('cy', y);
    }
  }
}

/* frame loop */
const glide = (a, b, rate, dt) => calm ? b : a + (b - a) * (1 - Math.exp(-rate * dt));
const smooth = t => t * t * (3 - 2 * t);
let last = performance.now(), clock = 0, said = '';
renderer.setAnimationLoop(now => {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  tl.update(dt);
  // steady pace; each part eases within its own slice of the move (parts.js)
  const step = calm ? 1 : dt / EXPLODE_TIME;
  explodeX = window.floppy?.scrub ?? Math.min(1, Math.max(0, explodeX + (exploded ? step : -step)));
  yaw = glide(yaw, flips * Math.PI, 5, dt);
  if (tl.playing && !grab) clock += dt;
  rig.rotation.y = yaw + (calm ? 0 : Math.sin(clock * .45) * .1);
  if (grab?.part !== 'tab') tabAt = glide(tabAt, writable ? 1 : 0, 16, dt);
  floppy.pose(tl.open, tl.angle, explodeX, tabAt);
  blob.scale.set(1, 1 + explodeX * 2.6, 1); blob.material.opacity = 1 - explodeX * .45;

  if (view.t < 1) {
    view.t = Math.min(1, view.t + dt / view.seconds);
    const k = smooth(Math.max(0, view.t));
    camera.position.lerpVectors(view.from[0], view.to[0], k);
    controls.target.lerpVectors(view.from[1], view.to[1], k);
  }
  controls.update();
  renderer.render(scene, camera);
  placeCaptions();
  if (tl.status !== said) $('status').textContent = said = tl.status;
});

window.floppy = { tl, actions, camera, renderer, parts: floppy.parts, scrub: null }; // handy in the console; scrub 0-1 holds the explode
document.body.classList.add('ready');
