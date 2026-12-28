// A small bird that follows the pointer, or is the pointer, with the tip of its beak as the click point.
// It is built from code: no model file, no recorded animation. Springs work out its pose for every frame.
import * as THREE from './three/three.module.min.js';
import { themes } from './themes.js';
export { themes };

const { PI } = Math, TAU = PI * 2;
const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const random = (a, b) => a + Math.random() * (b - a);
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

const theme = themes[new URLSearchParams(location.search).get('theme')] ?? Object.values(themes)[0], { shape } = theme;
const VIEW = 6;            // units across the picture. The beak tip is always in the middle of it
const TALL = 1.3;          // units from the feet to the top of the head
const GROUND = -0.6;       // the feet, below the middle of the body
const TILT = 0.36;         // how far the camera looks down
const SIDE_ON = 1.17;      // how far it turns to the side
const FLY_SPEED = 7;       // faster than this, in bird heights a second, it flies

// ---- Picture: the bird, then a dark line and a white edge around it, so it shows on any background ----

const renderer = new THREE.WebGLRenderer({ alpha: true, powerPreference: 'low-power' });
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-VIEW / 2, VIEW / 2, VIEW / 2, -VIEW / 2, 0.1, 30);
camera.position.set(0, Math.sin(TILT) * 10, Math.cos(TILT) * 10);
camera.lookAt(0, 0, 0);
const sun = new THREE.DirectionalLight('#fff6e6', 0.55 * PI);
sun.position.set(-1.6, 3, 2.2);
scene.add(sun, new THREE.HemisphereLight('#ffffff', '#e6dfd6', 0.7 * PI));

const picture = new THREE.WebGLRenderTarget(8, 8, { samples: 4, type: THREE.HalfFloatType });
const outline = new THREE.ShaderMaterial({
  uniforms: { picture: { value: picture.texture }, radius: { value: 0.01 }, line: { value: new THREE.Color(theme.line) } },
  blending: THREE.NoBlending, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    uniform sampler2D picture; uniform float radius; uniform vec3 line; varying vec2 at;
    void main() {
      vec4 bird = texture2D(picture, at);
      float dark = bird.a, white = bird.a;
      for (int i = 0; i < 20; i++) {
        float turn = float(i) * .314159;
        vec2 d = vec2(cos(turn), sin(turn)) * radius;
        dark = max(dark, texture2D(picture, at + d * .3).a);
        white = max(white, max(texture2D(picture, at + d).a, texture2D(picture, at + d * .62).a));
      }
      white = max(white, dark);
      gl_FragColor = vec4(bird.rgb + (1. - bird.a) * mix(vec3(1.), line, dark), 1.);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * white, white);
    }`,
});
const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), outline);
const sheetCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// ---- Body parts ----

const material = color => new THREE.MeshLambertMaterial({ color });
const ball = (parent, color, x, y, z, sx, sy = sx, sz = sx, Material = THREE.MeshLambertMaterial) => {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new Material({ color }));
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  parent.add(mesh);
  return mesh;
};

// A ball pulled into shape. `paint` gives the colour of each point, see themes.js.
function blob(parent, shape, paint) {
  const width = 512, height = 256, canvas = document.createElement('canvas'), geometry = new THREE.SphereGeometry(1, 64, 48), at = geometry.attributes.position, p = new THREE.Vector3();
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) {
    const around = (column + 0.5) / width * TAU, down = (row + 0.5) / height * PI;
    context.fillStyle = paint(Math.abs(Math.cos(around) * Math.sin(down)), Math.cos(down), Math.sin(around) * Math.sin(down));
    context.fillRect(column, row, 1, 1);
  }
  for (let i = 0; i < at.count; i++) {
    shape(p.fromBufferAttribute(at, i));
    at.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map }));
  parent.add(mesh);
  return mesh;
}

// One feather, root at the origin, lying along -z. `tip` is the colour of its end, `streak` of its middle.
function feather(parent, color, tip, length, width, streak = color) {
  const rows = 14, columns = 6, points = [], colors = [], faces = [], main = new THREE.Color(color), end = new THREE.Color(tip), middle = new THREE.Color(streak);
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) {
    const t = i / rows, s = j / columns * 2 - 1;
    const half = width / 2 * Math.sin(PI * (0.12 + 0.55 * t ** 0.8)) ** 0.6 * Math.sqrt(1 - t ** 7);
    points.push(s * half, -0.025 * s * s - 0.03 * t * t, -t * length);
    const c = t > 0.8 ? end : Math.abs(s) < 0.2 ? middle : main;
    colors.push(c.r, c.g, c.b);
    if (i < rows && j < columns) { const a = i * (columns + 1) + j, b = a + columns + 1; faces.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  parent.add(mesh);
  return mesh;
}

const hang = group(scene);          // swings around the beak tip
const pin = group(hang);            // moves the bird so that its beak tip is at the origin
const root = group(pin);
const body = group(root);

const torso = blob(body, p => {
  const slim = p.z < 0 ? 1 - 0.52 * (-p.z) ** 2.2 : 1 - 0.1 * p.z * p.z;
  p.set(p.x * 0.42 * slim, p.y * (p.y < 0 ? 0.44 : 0.38) * slim + (p.z < 0 ? 0.05 * p.z * p.z : 0), p.z * 0.6);
}, theme.body);

const neck = group(body, 0, 0.13, 0.36);
const head = group(neck);
head.scale.setScalar(shape.head);
const face = group(head, 0, 0.27, 0.13);
blob(face, p => p.set(p.x * 0.37, p.y * 0.35, p.z * 0.37), theme.head);

const beak = group(face, 0, -0.015, 0.31);
function horn(length, radius, flat) {
  const geometry = new THREE.SphereGeometry(1, 24, 16), at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const z = (at.getZ(i) + 1) / 2, w = (1 - z) ** 0.75 * 1.5 * (z + 0.12) ** 0.22;
    at.setXYZ(i, at.getX(i) * radius * w, at.getY(i) * radius * flat * w - 0.05 * z * z, z * length);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material(theme.beak));
  beak.add(mesh);
  return mesh;
}
const upperBeak = horn(shape.beakLength, shape.beakWidth, 0.85), lowerBeak = horn(shape.beakLength * 0.84, shape.beakWidth * 0.76, 0.55);
lowerBeak.position.y = -0.035;
const TIP = new THREE.Vector3(0, -0.05, shape.beakLength);

const eyes = [-1, 1].map(side => {
  const out = new THREE.Vector3(side * 0.6, 0.15, 0.78).normalize();
  const eye = group(face, out.x * 0.362, out.y * 0.342, out.z * 0.362), open = group(eye);
  eye.lookAt(eye.position.clone().add(out));
  ball(open, theme.eye, 0, 0, 0.006, 0.088, 0.088, 0.02, THREE.MeshBasicMaterial);
  ball(open, '#ffffff', -0.026, 0.034, 0.024, 0.03, 0.03, 0.01, THREE.MeshBasicMaterial);
  const shut = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 20, PI * 0.8), new THREE.MeshBasicMaterial({ color: theme.eye }));
  shut.rotation.z = PI * 1.1;
  shut.position.set(0, 0.045, 0.02);
  eye.add(shut);
  return { open, shut };
});

const tail = group(body, 0, 0.07, -0.48);
const tailFeathers = [-2, -1, 0, 1, 2].map(i => {
  const f = feather(tail, i ? theme.flight : theme.wing, theme.flight, shape.tail - 0.03 * Math.abs(i), 0.2);
  f.position.set(0.018 * i, -0.008 * Math.abs(i), 0);
  return { f, i };
});

// Every wing feather has an open place and a folded place, each [out along the wing, back, degrees outwards]. The wing slides between them.
const WING = [
  { on: 'hand', count: 7, color: theme.flight, tip: theme.flight, length: i => [0.6, 0.69, 0.76, 0.8, 0.8, 0.75, 0.66][i], width: 0.17, y: -0.03, open: i => [0.045 * i, 0.04 - 0.012 * i, 16 + 11 * i], shut: i => [0.01 * i, 0.28 - 0.01 * i, -8 + i] },
  { on: 'arm', count: 6, color: theme.wing, tip: theme.flight, streak: theme.streak, length: i => 0.6 - 0.012 * i, width: 0.19, y: 0.012, open: i => [0.04 + 0.1 * i, 0.07, -5 + 3.6 * i], shut: i => [-0.02 + 0.042 * i, 0.22 + 0.014 * i, -9 + 2.4 * i] },
  { on: 'hand', count: 4, color: theme.wing, tip: theme.bar, length: () => 0.32, width: 0.15, y: 0.03, open: i => [0.02 + 0.06 * i, 0.01, 14 + 14 * i], shut: i => [0.012 * i, 0.16, -4 + 2 * i] },
  { on: 'arm', count: 6, color: theme.wing, tip: theme.bar, streak: theme.streak, length: () => 0.36, width: 0.18, y: 0.04, open: i => [0.05 + 0.1 * i, 0.03, -4 + 4 * i], shut: i => [-0.02 + 0.045 * i, 0.13 + 0.006 * i, -8 + 2.6 * i] },
  { on: 'arm', count: 5, color: theme.back, tip: theme.back, streak: theme.streak, length: () => 0.3, width: 0.19, y: 0.062, open: i => [0.04 + 0.12 * i, -0.02, -2 + 4 * i], shut: i => [-0.02 + 0.054 * i, -0.01, -7 + 3 * i] },
];
const wings = [1, -1].map(side => {
  const flip = group(body);
  flip.scale.x = side;
  const arm = group(flip, 0.27, 0.13, 0.23), hand = group(arm);
  const feathers = WING.flatMap(row => Array.from({ length: row.count }, (_, i) => {
    const f = feather(row.on === 'hand' ? hand : arm, row.color, row.tip, row.length(i) * shape.wing, row.width, row.streak);
    f.position.y = row.y + 0.004 * i;
    return { f, open: row.open(i), shut: row.shut(i) };
  }));
  return { side, arm, hand, feathers, armPad: ball(arm, theme.back, 0, 0, 0, 1), handPad: ball(hand, theme.back, 0, 0, 0, 1) };
});

const legs = [1, -1].map(side => {
  const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1, 10).translate(0, -0.5, 0), material(theme.leg)), foot = group(root);
  root.add(bone);
  for (const turn of [-0.45, 0, 0.45, PI]) {
    const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, turn === PI ? 0.08 : 0.14, 4, 8).rotateX(PI / 2).translate(0, 0, turn === PI ? 0.05 : 0.08), bone.material);
    toe.rotation.y = turn;
    foot.add(toe);
  }
  ball(body, theme.belly, side * 0.15, -0.3, -0.1, 0.104, 0.143, 0.13);
  return { side, bone, foot };
});

// ---- State ----

const element = document.createElement('div'), cursor = document.createElement('img');
element.className = 'bird';
element.setAttribute('aria-hidden', 'true');
element.innerHTML = '<i>z</i><i>z</i><i>z</i>';
element.append(renderer.domElement, cursor);
document.body.append(element);
cursor.hidden = true;

let height = 56;                                                          // of the standing bird, in pixels
const area = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };  // the screen the pointer is on
const mouse = { x: innerWidth / 2, y: innerHeight * 0.4 };
const beakTip = { ...mouse, oldX: mouse.x, oldY: mouse.y, vx: 0, vy: 0 };
export const bird = {
  leads: false,                          // true: the bird is the pointer. false: it follows the pointer
  mode: 'perch', time: 0, slow: 0,       // perch, fly or land, and for how long
  side: -1, travelled: 0,                // which way it faces: -1 left, 1 right
  going: false, wait: 0, vx: 0, vy: 0, homeSide: -1, above: false,        // following
  still: 0, stride: 0, wingBeat: 0, swing: 0, swingSpeed: 0, ax: 0, ay: 0, hangX: 0.4, hangY: 0.6,
  act: null, actTime: 0, nextAct: 3, look: [0, 0, 0], lookTime: 1, blink: 2, pressed: false,
};
const ACTS = { shuffle: 0.5, fluff: 1.3 };
const springs = {};
function spring(name, target, stiffness, damping, dt) {
  const s = springs[name] ??= { at: target, speed: 0 };
  s.speed += ((target - s.at) * stiffness - s.speed * damping) * dt;
  return s.at += s.speed * dt;
}
const kick = (name, speed) => { if (springs[name]) springs[name].speed += speed; };
const act = name => { bird.act = name; bird.actTime = 0; };

// Following: sit still for small moves, hop after medium ones, fly after big ones, and never sit on the spot being aimed at.
function follow(dt) {
  const H = height;
  bird.homeSide = mouse.x > area.right - H * (bird.homeSide > 0 ? 2.4 : 1.9) ? 1 : -1;
  bird.above = mouse.y > area.bottom - H * (bird.above ? 2.1 : 1.7);
  const down = bird.above ? -1 : 1;
  const homeX = mouse.x - bird.homeSide * (H * 0.28 + 9), homeY = mouse.y + (bird.above ? -0.12 * H - 4 : H * 0.25 + 10);
  const dx = homeX - beakTip.x, left = Math.hypot(dx, homeY - beakTip.y);
  const inTheWay = (mouse.x - beakTip.x) * -bird.homeSide > -5 && (mouse.y - beakTip.y) * down > -5;
  if (bird.going) bird.going = left > H * 0.04;
  else {
    bird.wait = left > H * 0.8 || inTheWay && left > 3 ? bird.wait + dt : 0;
    if (bird.wait > 0.05) { bird.going = true; bird.wait = 0; }
  }
  // It comes down onto its place from above. If its body would cross the pointer on the way, it goes round the other side.
  const crosses = dx * -bird.homeSide > 0;
  const detour = crosses ? down * H * 1.15 * smooth(H * 0.35, H * 1.8, Math.abs(dx)) : -Math.min(H * 0.7, Math.max(0, left - H) * 0.14);
  const dy = homeY + detour - beakTip.y, far = Math.hypot(dx, dy) || 1;
  const top = bird.mode === 'perch' && left < H * 2 ? H * 3.6 : Math.max(H * 45, far * 2.5);
  const speed = bird.going ? Math.min(top, far * 6.5) : 0;
  const ease = 1 - Math.exp(-dt * (bird.going ? mix(26, 10, smooth(H * 1.5, H * 5, far)) : 22));
  bird.vx = mix(bird.vx, dx / far * speed, ease);
  bird.vy = mix(bird.vy, dy / far * speed, ease);
  beakTip.x += bird.vx * dt;
  beakTip.y += bird.vy * dt;
  return left < H * 2.6;
}

function move(dt) {
  const H = height, b = bird, nearHome = !b.leads && follow(dt);
  const ease = 1 - Math.exp(-dt / 0.04), oldVx = beakTip.vx, oldVy = beakTip.vy;
  beakTip.vx = mix(oldVx, (beakTip.x - beakTip.oldX) / dt, ease);
  beakTip.vy = mix(oldVy, (beakTip.y - beakTip.oldY) / dt, ease);
  beakTip.oldX = beakTip.x;
  beakTip.oldY = beakTip.y;
  const speed = Math.hypot(beakTip.vx, beakTip.vy) / H, before = b.mode;

  b.time += dt;
  b.still = speed < 0.05 && !b.pressed ? b.still + dt : 0;
  if (b.act && (b.actTime += dt) > ACTS[b.act]) b.act = null;
  if (b.mode !== 'fly' && speed > FLY_SPEED) { b.mode = 'fly'; b.slow = b.wingBeat = 0; b.act = null; }
  else if (b.mode === 'fly') { b.slow = speed < 1.4 ? b.slow + dt : 0; if (b.time > 0.2 && b.slow > 0.06) b.mode = 'land'; }
  else if (b.mode === 'land' && b.time > 0.26) { b.mode = 'perch'; kick('squash', -4.2); kick('tail', 5); act('shuffle'); }
  if (b.mode !== before) b.time = 0;
  const flying = b.mode === 'fly';

  // The body hangs from the beak tip like a pendulum: it lags when the tip sets off and swings past when it stops.
  const soften = 1 - Math.exp(-dt / 0.03);
  b.ax = mix(b.ax, (beakTip.vx - oldVx) / dt / H, soften);
  b.ay = mix(b.ay, (beakTip.vy - oldVy) / dt / H, soften);
  const limit = 1 + Math.hypot(b.ax, b.ay) / 75, cos = Math.cos(b.swing), sin = Math.sin(b.swing);
  const x = b.hangX * cos - b.hangY * sin, y = b.hangX * sin + b.hangY * cos;
  const push = (y * b.ax - x * b.ay) / limit / Math.max(0.5, x * x + y * y);
  b.swingSpeed += (push * 2.1 - 150 * b.swing * (1 + 1.5 * b.swing * b.swing) - 8 * b.swingSpeed) * dt;
  b.swing += b.swingSpeed * dt;

  // As the pointer it keeps facing the way it last travelled, and turns inwards at the edges. As a follower it faces the pointer.
  if (b.leads) {
    b.travelled = speed < 0.05 || b.travelled * beakTip.vx < 0 ? 0 : b.travelled + beakTip.vx * dt;
    if (flying && Math.abs(beakTip.vx) > H * 2.5) b.side = Math.sign(beakTip.vx);
    else if (Math.abs(b.travelled) > H * 1.5) b.side = Math.sign(b.travelled);
    if (!flying && beakTip.x > area.right - H * 1.1) b.side = 1;
    if (!flying && beakTip.x < area.left + H * 1.1) b.side = -1;
  } else if (!flying || nearHome) b.side = b.homeSide;
  else if (Math.abs(beakTip.vx) > H * 2.5) b.side = Math.sign(beakTip.vx);

  pose(dt, speed);
}

function pose(dt, speed) {
  const H = height, b = bird, now = performance.now() / 1000;
  const fly = b.mode === 'fly' ? 1 : 0, land = b.mode === 'land' ? 1 : 0, air = fly || land;
  const asleep = b.still > 26 ? 1 : 0;
  b.stride += speed * dt / 0.6;
  const hop = air ? 0 : Math.abs(Math.sin(PI * b.stride)) * smooth(0.25, 1, speed);
  if (b.mode === 'perch' && !b.act && b.still > 1 && !asleep && (b.nextAct -= dt) < 0) { b.nextAct = random(3.5, 7); act(Math.random() < 0.6 ? 'fluff' : 'shuffle'); }
  if ((b.lookTime -= dt) < 0) { b.lookTime = Math.random() < 0.35 ? random(0.16, 0.3) : random(0.6, 1.9); b.look = [random(-0.42, 0.42), random(-0.18, 0.14), random(-0.42, 0.42)]; }
  const part = b.act ? b.actTime / ACTS[b.act] : 0, strength = smooth(0, 0.15, part) * (1 - smooth(0.82, 1, part));
  const fluff = b.act === 'fluff' ? strength : 0, shuffle = b.act === 'shuffle' ? strength : 0;
  const calm = air || asleep || b.act || b.pressed || speed > 0.3 ? 0 : 1, breath = Math.sin(now * (asleep ? 1.7 : 3.2));

  // Where it points
  const atBottom = b.leads ? smooth(area.bottom - H * 1.25, area.bottom - H * 0.7, beakTip.y) : b.above ? 1 : 0;
  const climb = clamp(Math.atan2(-beakTip.vy, Math.abs(beakTip.vx) + H * 0.6), -1.05, 1.1), along = fly * smooth(1, 4, speed);
  const dive = fly * smooth(7, 18, beakTip.vy / H), ready = smooth(3, FLY_SPEED, speed), rush = spring('rush', smooth(8, 34, speed), 160, 22, dt);
  const yaw = spring('yaw', b.side * SIDE_ON + calm * b.look[0] * 0.4, fly ? 300 : b.still > 0.3 ? 120 : 420, fly ? 25 : b.still > 0.3 ? 17 : 32, dt), turning = springs.yaw.speed;
  const aim = spring('aim', mix(mix(shape.beakUp, -0.75, atBottom), climb, along) + calm * b.look[1] - 0.28 * asleep, 300, 30, dt);

  // Wing beats: harder when setting off or climbing, gliding when fast and level. The beat down is quicker than the beat up.
  const power = fly ? clamp(0.35 + (b.time < 0.35 ? 0.8 : 0) + clamp(-beakTip.vy / H * 0.06, 0, 0.5)) : 1;
  const glide = fly && speed > 9 && b.time > 0.7 && beakTip.vy > -H * 3 || dive > 0.5;
  const beat = spring('beat', fly ? (glide ? 0.12 : 0.4 + 0.6 * power) : land ? 1 - 0.6 * clamp(b.time / 0.26) : 0.35 * ready, 130, 20, dt);
  b.wingBeat += TAU * (fly ? mix(4.4, 7, power) : land || ready ? 8 : 4) * (1 + 0.38 * Math.sin(b.wingBeat)) * dt;
  const up = Math.cos(b.wingBeat), rising = Math.max(0, Math.sin(b.wingBeat));
  const fold = spring('fold', air ? 0.5 * dive : clamp(1 - 0.22 * hop - 0.4 * ready - 0.1 * fluff * Math.sin(b.actTime * 40)), air ? 420 : 170, air ? 34 : 23, dt);

  // Body
  const pitch = spring('pitch', fly ? -mix(0.1, climb, along) : land ? -1.05 : mix(-shape.upright, 0.42, atBottom) + 0.2 * hop + (b.pressed ? 0.12 : 0) + 0.22 * asleep, 190, 19, dt) - 0.07 * Math.sin(b.wingBeat) * beat;
  const bank = spring('bank', air ? clamp(-turning * 0.11, -0.85, 0.85) : calm * 0.05 * Math.sin(now * 0.9), 110, 13, dt);
  const squash = spring('squash', 1 + 0.04 * hop - (b.pressed ? 0.06 : 0), 330, 17, dt), puff = spring('puff', 1 + 0.16 * fluff + 0.15 * asleep + 0.012 * breath, 90, 12, dt);
  const wide = 1 / Math.sqrt(squash), stretch = 1 + 0.16 * rush, long = shape.length * stretch, slim = shape.width * puff / Math.sqrt(stretch);
  root.rotation.y = yaw;
  root.scale.set(wide, squash, wide);
  body.position.y = -spring('crouch', 0.2 * asleep, 220, 24, dt);
  body.rotation.set(pitch, 0, bank + 0.1 * fluff * Math.sin(b.actTime * 44));
  torso.scale.set(slim, slim, mix(1, puff, 0.3) * long);

  // Head: it stays level while the body beats up and down
  neck.position.set(0, 0.13 + 0.1 * beat * up, 0.36 * long);
  neck.rotation.set(-pitch, 0, -bank * 0.7);
  head.rotation.set(-aim, spring('look', calm * b.look[0] + clamp(turning * 0.02, -0.3, 0.3), 900, 50, dt), 0, 'YXZ');
  head.rotateZ(spring('tilt', calm * b.look[2], 900, 50, dt));
  lowerBeak.rotation.x = Math.max(0, spring('beak', b.pressed ? 0.06 : 0, 700, 36, dt)) * 1.1;          // only the lower half moves, so the tip stays put
  if ((b.blink -= dt) < -0.09) b.blink = random(1.4, 4);
  const shut = asleep || b.blink < 0 || fluff > 0.5;
  for (const eye of eyes) { eye.open.visible = !shut; eye.shut.visible = !!shut; }

  // Tail
  const sideSwing = clamp(b.swingSpeed * b.side * 0.05, -0.5, 0.5);
  const lift = spring('tail', fly ? 0.06 - 0.1 * Math.cos(b.wingBeat - 0.9) * beat + 0.1 * dive : land ? 0.6 : 0.1 + 0.22 * hop, 150, 11, dt) + sideSwing;
  const fan = spring('fan', fly ? 0.09 + 0.22 * Math.abs(bank) - 0.06 * rush : land ? 0.3 : 0.05 + 0.05 * fluff, 120, 15, dt);
  const sway = spring('sway', clamp(-turning * 0.07, -0.65, 0.65) + 0.14 * Math.sin(b.actTime * 39) * (fluff + shuffle), 110, 8, dt);
  tail.position.z = -0.48 * long;
  tail.rotation.set(-lift, sway, 0);
  for (const { f, i } of tailFeathers) f.rotation.set(0, -i * fan, -i * (0.06 + 0.1 * sway));

  // Wings
  for (const { side, arm, hand, feathers, armPad, handPad } of wings) {
    const f = clamp(fold - shuffle * 0.24 * Math.max(0, Math.sin(b.actTime * 25 + (side > 0 ? 0 : PI))) + rising * beat * 0.3 * (1 - fold), -0.05, 1), open = 1 - f;
    arm.rotation.set(mix(-0.1 + 0.3 * Math.sin(b.wingBeat) * beat, 0.05, f), mix(0, -0.1, f), mix(mix(0.12, 1.02, beat) * up * 0.92 + 0.16 + land * 0.18, -1.16, f), 'ZYX');
    arm.position.x = 0.27 * puff + 0.03 * f;
    hand.position.set(mix(0.6, 0.1, f), 0, -0.02 * f);
    hand.rotation.z = open * (0.75 * beat * Math.cos(b.wingBeat - 1.15) - 0.1);
    for (const m of feathers) {
      const [out, behind, turn] = m.open.map((v, i) => mix(v, m.shut[i], f));
      m.f.position.x = out;
      m.f.position.z = -behind;
      m.f.rotation.set(open * (0.2 * Math.sin(b.wingBeat - 0.7) * beat + 0.05 * rush), -turn * PI / 180, 0);
    }
    armPad.position.set(mix(0.29, 0.08, f), mix(0.035, 0.02, f), 0.02 * open);
    armPad.scale.set(mix(0.36, 0.15, f), mix(0.065, 0.05, f), mix(0.085, 0.17, f));
    handPad.position.set(0.13 * open, 0.012, 0);
    handPad.scale.set(mix(0.19, 0.04, f), 0.04, mix(0.055, 0.05, f));
  }

  // Legs: planted while standing, tucked in flight
  const stand = spring('stand', fly ? 0 : 1, 200, 22, dt);
  body.updateMatrix();
  for (const { side, bone, foot } of legs) {
    const hip = new THREE.Vector3(side * 0.15, -0.36, -0.1).applyMatrix4(body.matrix);
    foot.position.set(hip.x, hip.y - 0.03, hip.z - 0.12).lerp(new THREE.Vector3(side * 0.15, GROUND, 0.02 + hip.z * 0.3), stand);
    foot.position.y += 0.1 * hop;
    foot.position.z -= 0.14 * hop;
    foot.rotation.set(air * (1 - stand) * 1.3 + hop * 0.7, side * 0.18, 0);
    const reach = foot.position.clone().sub(hip);
    bone.position.copy(hip);
    bone.scale.y = reach.length();
    bone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), reach.normalize());
  }

  // Beside another pointer picture (text bar, resize arrows) it is smaller and stands a little off
  spring('scale', cursor.hidden ? 1 : 0.6, 260, 26, dt);
  spring('gap', cursor.hidden ? 0 : 8, 260, 26, dt);
  element.classList.toggle('asleep', !!asleep);
}

function draw() {
  const ratio = Math.min(devicePixelRatio, 2), unit = height / TALL, width = Math.round(unit * VIEW / 2) * 2, pixels = width * ratio;
  if (renderer.domElement.width !== pixels) {
    picture.setSize(pixels, pixels);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, width);
    renderer.domElement.style.margin = `${-width / 2}px`;
    element.style.fontSize = `${height * 0.3}px`;
    outline.uniforms.radius.value = clamp(height * 0.032, 1.8, 5) / width;
  }
  // Put the beak tip in the middle of the picture, whatever the pose
  hang.position.set(0, 0, 0);
  hang.quaternion.identity();
  hang.scale.setScalar(1);
  pin.position.set(0, 0, 0);
  scene.updateMatrixWorld(true);
  const tip = upperBeak.localToWorld(TIP.clone()), gap = springs.gap.at / unit, down = beakTip.y > area.bottom - height ? 1 : -1;
  pin.position.copy(tip).negate();
  bird.hangX = -tip.x / TALL;
  bird.hangY = (tip.y * Math.cos(TILT) - tip.z * Math.sin(TILT)) / TALL;
  hang.quaternion.setFromAxisAngle(new THREE.Vector3(0, Math.sin(TILT), Math.cos(TILT)), -bird.swing);
  hang.scale.setScalar(springs.scale.at);
  hang.position.set(-Math.sign(springs.yaw.at) * gap, down * gap * Math.cos(TILT), -down * gap * Math.sin(TILT));
  renderer.setRenderTarget(picture);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(sheet, sheetCamera);
}

// ---- Used by index.html and the Mac app ----

export function setSize(pixels) { height = clamp(pixels, 30, 260); }
export function setLeads(on) { bird.leads = on; bird.going = false; bird.vx = bird.vy = 0; if (!on) setCursor(null); }

// Another pointer picture to show exactly on the click point: {src, x, y, width, height}, x and y being its click point.
export function setCursor(image) {
  cursor.hidden = !image;
  if (!image) return;
  cursor.src = image.src;
  Object.assign(cursor.style, { left: `${-image.x}px`, top: `${-image.y}px`, width: `${image.width}px`, height: `${image.height}px` });
}

export function point(x, y, left = 0, top = 0, right = innerWidth, bottom = innerHeight) {
  if (x !== mouse.x || y !== mouse.y) bird.still = bird.leads ? 0 : Math.min(bird.still, 1);
  Object.assign(mouse, { x, y });
  Object.assign(area, { left, top, right, bottom });
  if (bird.leads) Object.assign(beakTip, mouse);
}

export function press(down) {
  if (down === bird.pressed) return;
  bird.pressed = down;
  bird.swingSpeed += bird.side * (down ? 4.5 : -1.5);
  kick('squash', down ? -2.8 : 1.6);
  if (down) { bird.still = 0; bird.act = null; kick('pitch', 4); kick('tail', -7); kick('beak', 13); }
}

export function step(seconds) {
  for (let left = seconds; left > 1e-5; left -= 1 / 120) move(Math.min(left, 1 / 120));
  draw();
}

let last = performance.now();
// Returns where the beak tip is, or null if the bird cannot be drawn, so that the normal arrow can come back.
export function frame() {
  if (renderer.getContext().isContextLost()) return null;
  const now = performance.now(), seconds = (now - last) / 1000;
  if (seconds > (bird.still > 28 ? 0.05 : 0)) { last = now; step(Math.min(seconds, 0.1)); }          // fewer pictures while asleep, to save power
  return [beakTip.x, beakTip.y];
}

// Where the beak tip really is in the picture, in pixels from its middle. For test.html.
export function tipError() {
  scene.updateMatrixWorld(true);
  const p = upperBeak.localToWorld(TIP.clone()).project(camera), half = height / TALL * VIEW / 2;
  return Math.hypot(p.x, p.y) * half;
}

step(1 / 60);
