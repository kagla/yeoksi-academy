// 첫 화면의 3D 학원 건물. 층마다 단원 간판이 걸리고, 자신 없는 단원을 고르면 그 층의 불이 꺼진다.
// 모양은 모두 코드로 만들고 바깥 모델 파일은 쓰지 않는다.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, Group, Mesh, InstancedMesh, Object3D, Vector3, CanvasTexture, SRGBColorSpace,
  ACESFilmicToneMapping, PCFShadowMap, MeshStandardMaterial, MeshBasicMaterial, SpriteMaterial, Sprite, AdditiveBlending, DoubleSide,
  BoxGeometry, PlaneGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, TorusGeometry, CapsuleGeometry, TubeGeometry, CatmullRomCurve3,
  Raycaster, Vector2, Box3, HemisphereLight, DirectionalLight, PointLight, Points, PointsMaterial, BufferGeometry, Float32BufferAttribute,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const W = 3.1, D = 2.25, G = 1.85, F = 1.92, BAND = 0.56;   // 건물 절반 너비, 절반 깊이, 1층 높이, 교실 한 층 높이, 간판 띠 높이
const SNOW = 0xe9eefb, NAVY = '#1c2a63';

// chalk: 단원 이름마다 칠판에 적을 식
export function start(canvas, { sign = '', chalk = {}, still = false, onLost, onFloor } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), camera = new PerspectiveCamera(27, 1, 0.5, 110); scene.fog = new Fog(0x4a4f86, 30, 66);

  const mats = new Map();
  const mat = (color, roughness = 0.85, extra) => { const key = color + '/' + roughness + JSON.stringify(extra || 0); if (!mats.has(key)) mats.set(key, new MeshStandardMaterial({ color, roughness, ...extra })); return mats.get(key); };
  const add = (geometry, material, x, y, z, parent = scene, cast = true) => { const m = new Mesh(geometry, typeof material === 'number' ? mat(material) : material); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
  const box = (w, h, d, c, x, y, z, parent, cast) => add(new BoxGeometry(w, h, d), c, x, y, z, parent, cast);
  const soft = (w, h, d, c, x, y, z, parent, r = 0.04) => add(new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z, parent);
  const tube = (r, h, c, x, y, z, parent, r2 = r, n = 14) => add(new CylinderGeometry(r2, r, h, n), c, x, y, z, parent);
  const ball = (r, c, x, y, z, parent, cast) => add(new SphereGeometry(r, 16, 12), c, x, y, z, parent, cast);
  const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
  const glow = paint(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  /* 하늘과 빛 */
  scene.background = paint(16, 512, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); [[0, '#141b3f'], [0.3, '#2f3672'], [0.48, '#7a5f96'], [0.58, '#d98f8b'], [0.66, '#6f689c'], [1, '#3a427a']].forEach((s) => r.addColorStop(...s)); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  scene.add(new HemisphereLight(0xa9b8f2, 0x5a5478, 1.35));
  const dusk = new DirectionalLight(0xffa9a0, 1.35); dusk.position.set(12, 12, 9); dusk.castShadow = true; dusk.shadow.mapSize.set(2048, 2048); dusk.shadow.radius = 5; dusk.shadow.bias = -0.0006; dusk.shadow.normalBias = 0.03; Object.assign(dusk.shadow.camera, { left: -14, right: 14, top: 15, bottom: -11, far: 44 }); scene.add(dusk);
  const halo = (x, y, z, size, color, parent = scene, opacity = 0.6) => { const s = new Sprite(new SpriteMaterial({ map: glow, color, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false })); s.position.set(x, y, z); s.scale.setScalar(size); parent.add(s); return s.material; };
  const pool = (x, z, w, d, color, opacity, parent = scene, y = 0.17) => { const p = new Mesh(new PlaneGeometry(w, d), new MeshBasicMaterial({ map: glow, color, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false })); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); parent.add(p); return p.material; };
  const lit = (color, power, extra) => mat(color, 0.6, { emissive: color, emissiveIntensity: power, ...extra });
  const text = (w, h, bg, draw) => new MeshBasicMaterial({ map: paint(w, h, (g) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, w, h); }), transparent: !bg });

  /* 길: 눈 쌓인 차도, 보도블록, 건널목 */
  add(new PlaneGeometry(160, 160), mat(0x4d5278, 1), 0, -0.02, 0, scene, false).rotation.x = -Math.PI / 2;
  const o = new Object3D(), tint = new Color(), bricks = [];
  for (let x = -9.6; x < 5; x += 0.5) for (let z = -8; z < 4.6; z += 0.27) { if (x > -W && x < W - 0.1 && z > -D && z < D) continue; bricks.push([x + (Math.round(z / 0.27) % 2 ? 0.25 : 0), z]); }
  soft(14.9, 0.24, 13, 0x6c6d8c, -2.4, 0.01, -1.9, scene, 0.05);
  const paving = new InstancedMesh(new RoundedBoxGeometry(0.47, 0.06, 0.24, 1, 0.02), mat(0xffffff, 0.9), bricks.length); paving.receiveShadow = true;
  bricks.forEach(([x, z], i) => { o.position.set(x, 0.125 + rnd() * 0.012, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); paving.setMatrixAt(i, o.matrix); paving.setColorAt(i, rnd() > 0.82 ? tint.setHex(0xdfe5f7) : tint.setHSL(0.02 + rnd() * 0.05, 0.16, 0.42 + rnd() * 0.12)); }); scene.add(paving);
  for (let i = 0; i < 7; i++) box(0.62, 0.02, 3, 0xe4e6f2, -7.6 + i * 1.05, 0.0, 6.7, scene, false);
  for (let i = 0; i < 9; i++) box(0.12, 0.02, 1.5, 0xd7b45a, 8.8, 0, -14 + i * 3, scene, false);
  for (let i = 0; i < 46; i++) { const m = add(new SphereGeometry(1, 14, 8), mat(SNOW, 1), 0, 0, 0, scene, false), side = i % 3; m.position.set(side ? -9 + rnd() * 13.5 : 5.25 + rnd() * 0.25, side ? 0.06 : 0.02, side ? 4.75 + rnd() * 0.3 : -8 + rnd() * 12.5); m.scale.set(0.35 + rnd() * 0.75, 0.07 + rnd() * 0.12, 0.28 + rnd() * 0.3); }

  /* 건물 */
  const house = new Group(); house.position.y = 0.15; scene.add(house); const top = G + F * 4;
  const brick = new MeshStandardMaterial({ roughness: 0.92, map: paint(512, 512, (g, w, h) => { g.fillStyle = '#6b3a35'; g.fillRect(0, 0, w, h); for (let y = 0, r = 0; y < h; y += 16, r++) for (let x = -32; x < w; x += 48) { g.fillStyle = `hsl(${8 + rnd() * 10} ${36 + rnd() * 12}% ${38 + rnd() * 13}%)`; g.fillRect(x + (r % 2 ? 24 : 0), y, 45, 13); } }) });
  const wall = (w, h, d, x, y, z) => { const g = new BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (Math.abs(n.getX(i)) > 0.5 ? d : w) / 2, uv.getY(i) * (Math.abs(n.getY(i)) > 0.5 ? d : h) / 2); brick.map.wrapS = brick.map.wrapT = 1000; return add(g, brick, x, y, z, house); };
  const sash = mat(0x2a3052, 0.5, { metalness: 0.2 }), glass = new MeshStandardMaterial({ color: 0xbcd0ff, transparent: true, opacity: 0.07, roughness: 0.05, metalness: 0.3, depthWrite: false });
  wall(W * 2, top, 0.14, 0, top / 2, -D); wall(0.14, top, D * 2, -W, top / 2, 0); wall(0.3, top, 0.3, -W + 0.08, top / 2, D - 0.08); wall(0.3, top, 0.3, W - 0.08, top / 2, D - 0.08); wall(0.16, top, 1.15, W, top / 2, -D + 0.57);

  // 교실: 층마다 재질을 따로 두어 밝기를 따로 바꾼다
  const wash = paint(256, 128, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, '#fff'); r.addColorStop(0.55, '#e2d8c8'); r.addColorStop(1, '#9d8f80'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const floors = [0, 1, 2, 3].map((f) => {
    const room = new Group(); room.position.y = G + F * f; house.add(room); const own = [];
    const m = (c, power = 0.62, map) => { const k = new MeshStandardMaterial({ color: c, roughness: 0.85, emissive: c, emissiveIntensity: 0, ...(map ? { emissiveMap: map } : 0) }); own.push([k, power * 1.12, new Color(c)]); return k; };
    const cream = m(0xffe3b3, 0.72, wash), wood = m(0xb9824d, 0.42), desk = m(0xe0a865, 0.6), leg = m(0x545a78, 0.4), green = [m(0x3f7a5c, 0.5), m(0xc6523f, 0.55), m(0x3c62b8, 0.55), m(0xe2b041, 0.6)], skin = m(0xf3c4a0, 0.6), hair = m(0x33241f, 0.35), white = m(0xffffff, 0.7), tubeLight = m(0xfff3d6, 2.6);
    box(W * 2 - 0.1, 0.07, D * 2 - 0.1, wood, 0, 0.035, 0, room, false); box(W * 2 - 0.2, F, 0.03, cream, 0, F / 2, -D + 0.1, room, false); box(0.03, F, D * 2 - 0.2, cream, -W + 0.1, F / 2, 0, room, false); box(0.03, F, 1.05, cream, W - 0.1, F / 2, -D + 0.57, room, false);
    box(W * 2 + 0.06, 0.1, D * 2 + 0.06, 0x8d8fa8, 0, F - 0.02, 0, room);
    // 칠판
    soft(3.1, 0.98, 0.07, desk, -0.1, 0.86, -D + 0.15, room, 0.02); const board = new MeshBasicMaterial({ color: 0x222222 }); add(new PlaneGeometry(2.94, 0.84), board, -0.1, 0.86, -D + 0.195, room, false); box(2.6, 0.035, 0.09, desk, -0.1, 0.38, -D + 0.2, room);
    // 책장과 게시판
    for (let s = 0; s < 3; s++) { box(0.34, 0.03, 1.5, desk, -W + 0.3, 0.3 + s * 0.38, -0.9, room); for (let b = 0; b < 12; b++) { const h = 0.18 + rnd() * 0.11; box(0.2, h, 0.05 + rnd() * 0.05, pick(green), -W + 0.3, 0.32 + s * 0.38 + h / 2, -1.55 + b * 0.115, room, false); } }
    if (f % 2) { box(0.04, 0.55, 0.9, green[3], -W + 0.14, 0.85, 1, room, false); for (let i = 0; i < 6; i++) box(0.02, 0.17, 0.17, white, -W + 0.17, 0.72 + (i % 2) * 0.24, 0.7 + Math.floor(i / 2) * 0.27, room, false); } else { ball(0.17, green[2], -W + 0.35, 1.42, -0.5, room); }
    add(new CylinderGeometry(0.15, 0.15, 0.03, 24), white, 2.05, 1.12, -D + 0.14, room, false).rotation.x = Math.PI / 2; box(0.015, 0.1, 0.01, hair, 2.05, 1.16, -D + 0.17, room, false); box(0.075, 0.015, 0.01, hair, 2.08, 1.12, -D + 0.17, room, false);
    // 사람: 앉은 학생은 칠판을 보고, 선생님은 이쪽을 본다
    const person = (x, y, z, c, turn, tall) => { const p = new Group(); p.position.set(x, y, z); p.rotation.y = turn; room.add(p); add(new CapsuleGeometry(0.095, tall ? 0.42 : 0.2, 4, 12), c, 0, tall ? 0.36 : 0.1, 0, p); ball(0.095, skin, 0, tall ? 0.78 : 0.36, 0, p); const h = ball(0.103, hair, 0, tall ? 0.8 : 0.38, -0.018, p); h.scale.set(1, 0.95, 0.95); for (const s of [-1, 1]) { const a = add(new CapsuleGeometry(0.032, 0.17, 3, 8), c, s * 0.12, tall ? 0.48 : 0.15, 0.07, p); a.rotation.x = tall && s > 0 ? -2.3 : -0.9; } return p; };
    for (const z of [-0.45, 0.55, 1.5]) for (const [i, x] of [-1.75, -0.55, 0.65, 1.85].entries()) {
      soft(0.72, 0.045, 0.38, desk, x, 0.5, z - 0.36, room, 0.015); for (const s of [-1, 1]) box(0.03, 0.46, 0.3, leg, x + s * 0.31, 0.27, z - 0.36, room); box(0.16, 0.012, 0.21, white, x - 0.08, 0.53, z - 0.36, room, false);
      soft(0.3, 0.035, 0.28, green[(i + f) % 4], x, 0.3, z, room, 0.012); box(0.3, 0.2, 0.03, green[(i + f) % 4], x, 0.5, z + 0.14, room); for (const s of [-1, 1]) box(0.025, 0.26, 0.25, leg, x + s * 0.13, 0.16, z, room);
      if (rnd() > 0.36) person(x, 0.36, z - 0.02, pick([green[0], green[1], green[2], white, leg]), Math.PI + (rnd() - 0.5) * 0.5);
    }
    person(1.62, 0.06, -D + 0.5, [green[2], green[0], leg, green[1]][f], 0.25 - f * 0.1, true);
    for (const x of [-1.5, 0.3, 2]) { box(0.95, 0.035, 0.1, tubeLight, x, F - 0.47, 0.3, room, false); for (const s of [-1, 1]) box(0.01, 0.4, 0.01, leg, x + s * 0.35, F - 0.26, 0.3, room, false); }
    // 창틀과 유리
    for (const x of [-1.95, -0.97, 0, 0.97, 1.95]) box(0.045, F - BAND, 0.07, sash, x, (F - BAND) / 2, D, room); box(W * 2, 0.06, 0.1, sash, 0, 0.03, D, room); for (const z of [-0.2, 0.62, 1.42]) box(0.07, F - BAND, 0.045, sash, W, (F - BAND) / 2, z, room); box(0.1, 0.06, D * 2 - 1.1, sash, W, 0.03, 0.55, room);
    add(new PlaneGeometry(W * 2, F - BAND), glass, 0, (F - BAND) / 2, D + 0.01, room, false); add(new PlaneGeometry(3.4, F - BAND), glass, W + 0.01, (F - BAND) / 2, 0.55, room, false).rotation.y = Math.PI / 2;
    // 간판 띠: 앞과 옆
    const plate = new MeshBasicMaterial(), c = document.createElement('canvas'); c.width = 1280; c.height = 128; plate.map = new CanvasTexture(c); plate.map.colorSpace = SRGBColorSpace; plate.map.anisotropy = 16;
    const rimM = new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0 }); soft(W * 2 + 0.12, BAND, 0.16, sash, 0, F - BAND / 2, D + 0.05, room, 0.03); soft(0.16, BAND, 3.5, sash, W + 0.05, F - BAND / 2, 0.55, room, 0.03);
    add(new PlaneGeometry(5.05, 0.505), plate, 0.42, F - BAND / 2, D + 0.14, room, false);
    const c2 = document.createElement('canvas'); c2.width = 800; c2.height = 128; const plate2 = new MeshBasicMaterial({ map: new CanvasTexture(c2) }); plate2.map.colorSpace = SRGBColorSpace; plate2.map.anisotropy = 16; add(new PlaneGeometry(3.15, 0.505), plate2, W + 0.14, F - BAND / 2, 0.6, room, false).rotation.y = Math.PI / 2;
    // 층 번호
    add(new PlaneGeometry(0.5, 0.42), text(150, 126, null, (g, w, h) => { g.fillStyle = '#dfe5ff'; g.font = '800 88px "Pretendard Variable",sans-serif'; g.fillText(`${f + 2}층`, w / 2, h / 2 + 4); }), -2.62, F - BAND / 2, D + 0.14, room, false);
    box(W * 2 + 0.2, 0.05, 0.24, mat(SNOW, 1), 0, F + 0.015, D + 0.06, room); box(0.24, 0.05, 3.6, mat(SNOW, 1), W + 0.06, F + 0.015, 0.55, room);
    const signGlow = halo(0.4, F - BAND / 2, D + 0.4, 4.6, 0xffffff, room, 0);
    return { own, board, c, c2, plate, plate2, signGlow, level: 0, sign: 0, name: '', look: '' };
  });

  // 1층: 학원 문과 분식집
  box(W * 2, 0.08, D * 2, 0x8b7a72, 0, 0.04, 0, house, false); const shop = lit(0xffc47a, 0.75), dark = mat(0x3a2b30);
  box(4, G, 0.04, shop, 0.95, G / 2, -0.3, house, false); box(1.7, G, 0.04, lit(0xfff0cf, 0.75), -2.05, G / 2, -0.6, house, false); box(0.1, G, D * 1.2, brick, -1.12, G / 2, 0.9, house);
  for (let i = 0; i < 6; i++) soft(1.5, 0.14, 0.24, 0xc9c1c4, -2.05, 0.14 + i * 0.14, 0.95 - i * 0.24, house, 0.02);
  for (const x of [-2.78, -1.3]) box(0.08, 1.5, 0.1, sash, x, 0.75, D, house); box(1.56, 0.08, 0.1, sash, -2.04, 1.48, D, house);
  add(new PlaneGeometry(1.45, 0.3), text(464, 96, '#ffd23f', (g, w, h) => { g.fillStyle = NAVY; g.font = '400 62px "Bagel Fat One",sans-serif'; g.fillText('학원 들어가는 문', w / 2, h / 2 + 4, w - 30); }), -2.04, 1.67, D + 0.09, house, false);
  soft(3.7, 0.72, 0.55, 0xc6523f, 1.02, 0.44, D + 0.05, house); soft(3.9, 0.07, 0.72, 0xf4ead8, 1.02, 0.83, D + 0.08, house, 0.02);
  const pan = mat(0xb9bec9, 0.3, { metalness: 0.75 }); const steam = [];
  [[-0.35, 0xd8391f], [0.55, 0xd9a552], [1.45, 0xe6be72]].forEach(([x, c], k) => { soft(0.74, 0.12, 0.5, pan, x, 0.92, D + 0.1, house, 0.02); box(0.66, 0.02, 0.42, lit(c, 0.28), x, 0.975, D + 0.1, house, false); for (let i = 0; i < 13; i++) { const p = k === 2 ? add(new SphereGeometry(0.06, 8, 6), 0xe4b35f, 0, 0, 0, house) : add(new CapsuleGeometry(0.026, 0.12, 3, 8), k ? 0xc98b45 : 0xf26a42, 0, 0, 0, house); p.position.set(x + (rnd() - 0.5) * 0.52, 1, D + 0.1 + (rnd() - 0.5) * 0.3); if (k < 2) p.rotation.set(Math.PI / 2, 0, rnd() * 3); } steam.push([x, D + 0.1]); });
  tube(0.2, 0.32, pan, 2.35, 1.02, D + 0.08, house, 0.22, 20); steam.push([2.35, D + 0.08]);
  for (let i = 0; i < 6; i++) box(0.4, 0.26, 0.02, lit(pick([0xfff6df, 0xffe08a]), 0.5), -0.55 + i * 0.6, 1.22, -0.26, house, false);
  { const p = new Group(); p.position.set(0.9, 0.08, 1.15); house.add(p); add(new CapsuleGeometry(0.14, 0.5, 4, 12), 0xfff4e0, 0, 0.62, 0, p); ball(0.13, 0xf3c4a0, 0, 1.18, 0, p); ball(0.14, 0x4a3a3a, 0, 1.22, -0.03, p).scale.set(1, 0.9, 0.95); soft(0.3, 0.36, 0.06, 0xc6523f, 0, 0.68, 0.14, p, 0.02); }
  for (let i = 0; i < 11; i++) { const c = i % 2 ? 0xfff2dc : 0xd6452f, x = -0.83 + i * 0.37; const s = box(0.37, 0.035, 0.95, c, x, 1.48, D + 0.5, house); s.rotation.x = 0.3; add(new CylinderGeometry(0.185, 0.185, 0.035, 12, 1, false, Math.PI / 2, Math.PI), mat(c, 0.85, { side: DoubleSide }), x, 1.33, D + 0.95, house).rotation.x = Math.PI / 2; }
  add(new PlaneGeometry(2.3, 0.33), text(736, 106, '#d6452f', (g, w, h) => { g.fillStyle = '#fff6df'; g.font = '400 78px "Bagel Fat One",sans-serif'; g.fillText('골목 분식', w / 2, h / 2 + 4); }), 1.05, 1.71, D + 0.1, house, false);
  const [shopGlow] = [pool(0.8, 3.6, 7, 4, 0xffa04a, 0.5), pool(-2, 3.3, 3.4, 3, 0xffc27a, 0.35), halo(1, 1.4, D + 0.9, 4.2, 0xff9c45, house, 0.28)];
  const warm = new PointLight(0xffa552, 17, 8, 1.5); warm.position.set(1, 1.5, D + 1.6); scene.add(warm);

  // 옆벽: 실외기, 배관, 세로 간판
  for (const [f, z] of [[0, -1.7], [1, -1.7], [2, -1.7], [3, -1.7]]) { const y = G + F * f + 0.55; soft(0.34, 0.5, 0.72, 0xd5d8e2, W + 0.28, y, z, house, 0.03); add(new CylinderGeometry(0.19, 0.19, 0.02, 24), 0x4b4f66, W + 0.46, y, z + 0.08, house).rotation.z = Math.PI / 2; box(0.36, 0.05, 0.74, mat(SNOW, 1), W + 0.28, y + 0.27, z, house); }
  tube(0.045, top, 0x9094aa, W + 0.13, top / 2, -1.2, house);
  const blade = new Group(); blade.position.set(W + 0.12, G + F * 2.1, D + 0.12); blade.rotation.y = Math.PI / 4; house.add(blade);

  // 지붕: 난간, 물탱크, 옥탑, 지붕 간판
  box(W * 2 + 0.3, 0.16, D * 2 + 0.3, 0x9a94a8, 0, top + 0.05, 0, house); for (const [w, d, x, z] of [[W * 2 + 0.3, 0.14, 0, D + 0.08], [W * 2 + 0.3, 0.14, 0, -D - 0.08], [0.14, D * 2 + 0.3, W + 0.08, 0], [0.14, D * 2 + 0.3, -W - 0.08, 0]]) { box(w, 0.42, d, 0xa98079, x, top + 0.32, z, house); soft(w + 0.06, 0.09, d + 0.08, mat(SNOW, 1), x, top + 0.56, z, house, 0.04); }
  box(W * 2, 0.06, D * 2, mat(SNOW, 1), 0, top + 0.15, 0, house); soft(1.7, 1.15, 1.5, 0xb58a80, -1.9, top + 0.7, -1.2, house); soft(1.85, 0.14, 1.65, mat(SNOW, 1), -1.9, top + 1.33, -1.2, house, 0.06); box(0.5, 0.85, 0.04, 0x3f6d8c, -1.6, top + 0.6, -0.43, house);
  tube(0.62, 0.95, 0xe7b53a, 1.85, top + 1.12, -1.1, house, 0.62, 30); tube(0.66, 0.1, 0xc99420, 1.85, top + 0.9, -1.1, house, 0.66, 30); add(new SphereGeometry(0.63, 28, 10, 0, 7, 0, 1.5), mat(SNOW, 1), 1.85, top + 1.58, -1.1, house).scale.y = 0.34; for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(0.07, 0.55, 0.07, 0x5a5f7c, 1.85 + x * 0.42, top + 0.4, -1.1 + z * 0.42, house);
  tube(0.02, 1.7, 0x5a5f7c, -2.5, top + 2.1, -1.5, house); for (let i = 0; i < 4; i++) box(0.6 - i * 0.1, 0.02, 0.02, 0x5a5f7c, -2.5, top + 2.2 + i * 0.2, -1.5, house);
  for (let i = 0; i < 6; i++) { box(0.05, 1.5, 0.05, 0x5a5f7c, -2.4 + i * 0.96, top + 0.9, D - 0.3, house); const b = box(0.04, 1.5, 0.04, 0x5a5f7c, -2.4 + i * 0.96, top + 0.8, D - 0.7, house); b.rotation.x = 0.5; } for (const y of [0.95, 1.6]) box(5, 0.05, 0.05, 0x5a5f7c, 0, top + y, D - 0.3, house);
  const roofSign = text(1280, 260, null, (g, w, h) => { g.font = '400 212px "Bagel Fat One",sans-serif'; g.shadowColor = '#ffb52e'; g.shadowBlur = 24; g.fillStyle = '#ffe07a'; g.fillText(sign, w / 2, h / 2 + 10, w - 60); }); roofSign.color.setScalar(1.25); add(new PlaneGeometry(5.3, 1.077), roofSign, 0, top + 1.32, D - 0.22, house, false); halo(0, top + 1.32, D, 6.4, 0xffa630, house, 0.28);

  /* 거리: 노란 버스, 나무, 자전거, 가로등, 눈사람, 고양이, 사람들 */
  const bus = new Group(); bus.position.set(6.75, 0, -0.4); scene.add(bus); const yellow = mat(0xffc42e, 0.45), black = mat(0x1d2036, 0.4);
  soft(1.55, 1.25, 3.9, yellow, 0, 1, 0, bus, 0.2); soft(1.42, 0.62, 3.3, yellow, 0, 1.72, -0.1, bus, 0.18); soft(1.36, 0.1, 3.1, mat(SNOW, 1), 0, 2.04, -0.1, bus, 0.05);
  const cabin = lit(0xffe2ab, 0.62); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) box(0.02, 0.44, 0.66, cabin, s * 0.775, 1.36, -1.42 + i * 0.78, bus, false); box(1.24, 0.5, 0.03, mat(0x7f93c9, 0.15, { metalness: 0.4 }), 0, 1.42, 1.945, bus); box(1.55, 0.16, 3.92, black, 0, 0.44, 0, bus);
  for (const s of [-1, 1]) add(new PlaneGeometry(2.3, 0.34), text(720, 106, null, (g, w, h) => { g.fillStyle = NAVY; g.font = '400 92px "Bagel Fat One",sans-serif'; g.fillText(sign, w / 2, h / 2 + 4, w); }), s * 0.79, 0.86, 0, bus, false).rotation.y = s * Math.PI / 2;
  for (const z of [-1.25, 1.25]) for (const s of [-1, 1]) { add(new CylinderGeometry(0.33, 0.33, 0.22, 24), black, s * 0.7, 0.33, z, bus).rotation.z = Math.PI / 2; add(new CylinderGeometry(0.15, 0.15, 0.24, 16), pan, s * 0.7, 0.33, z, bus).rotation.z = Math.PI / 2; }
  for (const s of [-1, 1]) { ball(0.12, lit(0xfff2cf, 2.2), s * 0.52, 0.8, 1.94, bus, false); halo(s * 0.52, 0.8, 2.1, 1.5, 0xffe0a0, bus, 0.55); } pool(0, 4.3, 2.8, 5, 0xffd9a0, 0.3, bus, 0.03);
  const tree = (x, z, k) => { const t = new Group(); t.position.set(x, 0.14, z); t.scale.setScalar(k); scene.add(t); const bark = mat(0x4a3a40); tube(0.09, 1.5, bark, 0, 0.75, 0, t, 0.06, 8); soft(0.8, 0.1, 0.8, 0x565a74, 0, 0.03, 0, t); for (let i = 0; i < 9; i++) { const a = i * 2.4, up = 0.95 + i * 0.13, l = 0.95 - i * 0.055, p = new Vector3(Math.cos(a) * l, up + l * 0.85, Math.sin(a) * l), mid = new Vector3(p.x * 0.5, up + l * 0.3, p.z * 0.5); add(new TubeGeometry(new CatmullRomCurve3([new Vector3(0, up, 0), mid, p]), 8, 0.03, 5), bark, 0, 0, 0, t); for (const q of [mid, p]) { ball(0.19, mat(SNOW, 1), q.x, q.y + 0.06, q.z, t).scale.set(1.25, 0.55, 1.1); ball(0.032, lit(0xffd98a, 2.6), q.x + 0.09, q.y - 0.09, q.z + 0.07, t, false); halo(q.x + 0.09, q.y - 0.09, q.z + 0.07, 0.4, 0xffb850, t, 0.55); } } };
  tree(-4.6, 3.5, 1.35); tree(4.25, -3.4, 1.15); tree(-7.8, 3.3, 1.2);
  const post = (x, z) => { const p = new Group(); p.position.set(x, 0.14, z); scene.add(p); const iron = mat(0x23294a, 0.45, { metalness: 0.4 }); tube(0.075, 3.9, iron, 0, 1.95, 0, p, 0.05); tube(0.18, 0.36, iron, 0, 0.18, 0, p, 0.13); const a = add(new TorusGeometry(0.4, 0.04, 8, 20, Math.PI), iron, 0.4, 3.9, 0, p); a.rotation.z = 0; add(new ConeGeometry(0.27, 0.2, 18, 1, true), mat(0x23294a, 0.45, { side: DoubleSide }), 0.8, 3.86, 0, p); ball(0.11, lit(0xffe2ab, 2.6), 0.8, 3.77, 0, p, false); halo(0.8, 3.75, 0, 2.6, 0xffb35a, p, 0.6); pool(0.8, 0, 4.6, 4.6, 0xffa74f, 0.4, p, 0.04); };
  post(-3.55, 4.1); const lampLight = new PointLight(0xffb45e, 14, 9, 1.5); lampLight.position.set(-2.8, 3.6, 4.3); scene.add(lampLight);
  const bike = (x, z, c) => { const b = new Group(); b.position.set(x, 0.15, z); b.rotation.y = 1.25; scene.add(b); for (const s of [-1, 1]) add(new TorusGeometry(0.24, 0.022, 8, 28), black, s * 0.36, 0.26, 0, b); const bar = (x1, y1, x2, y2, r = 0.02) => { const m = tube(r, Math.hypot(x2 - x1, y2 - y1), mat(c, 0.4), (x1 + x2) / 2, (y1 + y2) / 2, 0, b); m.rotation.z = -Math.atan2(x2 - x1, y2 - y1); }; bar(-0.36, 0.26, -0.12, 0.58); bar(-0.12, 0.58, 0.24, 0.6); bar(-0.05, 0.26, 0.24, 0.6); bar(-0.05, 0.26, -0.15, 0.68); bar(-0.36, 0.26, -0.05, 0.26); bar(0.36, 0.26, 0.22, 0.76); box(0.2, 0.05, 0.11, black, -0.16, 0.71, 0, b); box(0.03, 0.03, 0.4, black, 0.2, 0.77, 0, b); };
  [0xd6452f, 0x3c74c8, 0x3f9a6c].forEach((c, i) => bike(3.72 + i * 0.05, 1.7 - i * 0.62, c));
  const snowman = new Group(); snowman.position.set(4.05, 0.15, 3.75); snowman.rotation.y = 0.5; scene.add(snowman); const snow = mat(0xf4f7ff, 1); ball(0.36, snow, 0, 0.31, 0, snowman); ball(0.25, snow, 0, 0.77, 0, snowman); for (const s of [-1, 1]) ball(0.026, black, s * 0.08, 0.83, 0.23, snowman); const nose = add(new ConeGeometry(0.035, 0.2, 10), 0xf0802e, 0, 0.77, 0.32, snowman); nose.rotation.x = Math.PI / 2; add(new TorusGeometry(0.19, 0.05, 8, 22), 0xd6452f, 0, 0.6, 0, snowman).rotation.x = Math.PI / 2; box(0.09, 0.26, 0.05, 0xd6452f, 0.12, 0.48, 0.26, snowman); tube(0.2, 0.05, 0x2c3f8f, 0, 0.98, 0, snowman, 0.2, 20); tube(0.14, 0.2, 0x2c3f8f, 0, 1.08, 0, snowman, 0.13, 20);
  // 책가방을 멘 학생
  const kid = (x, z, turn, coat, bag, parent = scene) => { const p = new Group(); p.position.set(x, 0.15, z); p.rotation.y = turn; parent.add(p); const c = mat(coat), legs = [-1, 1].map((s) => { const l = new Group(); l.position.set(s * 0.075, 0.38, 0); p.add(l); add(new CapsuleGeometry(0.055, 0.24, 4, 8), 0x2b3157, 0, -0.17, 0, l); soft(0.11, 0.07, 0.2, 0xf1f2f7, 0, -0.35, 0.03, l, 0.02); return l; }); add(new CapsuleGeometry(0.155, 0.24, 4, 14), c, 0, 0.6, 0, p); ball(0.135, 0xf3c4a0, 0, 0.98, 0, p); ball(0.147, 0x2c2024, 0, 1.01, -0.025, p).scale.set(1, 0.93, 0.93); add(new TorusGeometry(0.11, 0.045, 8, 18), mat(bag), 0, 0.83, 0, p).rotation.x = Math.PI / 2; soft(0.27, 0.34, 0.15, bag, 0, 0.62, -0.19, p, 0.05); for (const s of [-1, 1]) { const a = add(new CapsuleGeometry(0.045, 0.24, 4, 8), c, s * 0.19, 0.58, 0.05, p); a.rotation.x = -0.4; } return { p, legs }; };
  kid(0.15, 3.35, Math.PI + 0.2, 0x3c74c8, 0xffc42e); kid(0.72, 3.42, Math.PI - 0.35, 0xd6452f, 0x2f7a6a); kid(1.95, 3.3, Math.PI + 0.1, 0xe9e3d4, 0x8a4fa8);
  const walkers = [kid(-9, 3.1, Math.PI / 2, 0x2f7a6a, 0xd6452f), kid(-9, 3.7, Math.PI / 2, 0xf0a43a, 0x3c74c8)];
  // 고양이
  const cat = new Group(); cat.position.set(2.95, 0.15, 3.25); cat.rotation.y = 0.5; scene.add(cat); const fur = mat(0x8a8794, 0.95), belly = mat(0xf6f2ea, 0.95); add(new SphereGeometry(0.17, 18, 14), fur, 0, 0.2, 0, cat).scale.set(0.9, 1.25, 1.05); ball(0.105, belly, 0, 0.23, 0.095, cat).scale.set(0.8, 1.2, 0.8);
  const head = new Group(); head.position.set(0, 0.48, 0.06); cat.add(head); add(new SphereGeometry(0.135, 18, 14), fur, 0, 0, 0, head).scale.set(1.06, 0.9, 0.95); for (const s of [-1, 1]) { add(new ConeGeometry(0.05, 0.1, 4), fur, s * 0.085, 0.125, 0, head); ball(0.018, black, s * 0.05, 0.015, 0.123, head, false); } ball(0.045, belly, 0, -0.035, 0.105, head).scale.set(1.2, 0.75, 0.8);
  // 지나가는 차
  const car = new Group(); scene.add(car); const paintC = mat(0x4f6fc4, 0.35, { metalness: 0.3 }); soft(3, 0.62, 1.4, paintC, 0, 0.62, 0, car, 0.18); soft(1.7, 0.55, 1.22, mat(0x232a4a, 0.2, { metalness: 0.3 }), -0.15, 1.12, 0, car, 0.18); soft(1.5, 0.08, 1.1, mat(SNOW, 1), -0.15, 1.41, 0, car); for (const x of [-0.95, 0.95]) for (const s of [-1, 1]) add(new CylinderGeometry(0.29, 0.29, 0.2, 20), black, x, 0.29, s * 0.62, car).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { halo(1.55, 0.66, s * 0.45, 1.5, 0xffe6b8, car, 0.8); halo(-1.52, 0.7, s * 0.5, 0.8, 0xff3a28, car, 0.8); } pool(3.8, 0, 5, 2.4, 0xffdca6, 0.35, car, 0.02);

  /* 이웃 건물 */
  const on = lit(0xffc680, 0.75), off = mat(0x2b3260, 0.4);
  const near = (x, z, w, d, h, color) => { const g = new Group(); g.position.set(x, 0, z); scene.add(g); box(w, h, d, color, 0, h / 2, 0, g); soft(w + 0.2, 0.22, d + 0.2, mat(SNOW, 1), 0, h + 0.05, 0, g, 0.08); for (let y = 1.2; y < h - 0.9; y += 1.5) { for (let i = 0.7; i < w - 0.6; i += 1.15) box(0.68, 0.85, 0.05, rnd() > 0.6 ? on : off, -w / 2 + i + 0.2, y, d / 2, g, false); for (let i = 0.7; i < d - 0.6; i += 1.15) box(0.05, 0.85, 0.68, rnd() > 0.65 ? on : off, w / 2, y, -d / 2 + i + 0.2, g, false); } if (rnd() > 0.4) { tube(0.45, 0.8, rnd() > 0.5 ? 0x3f6fae : 0xc99a35, w * 0.15, h + 0.7, 0, g, 0.45, 18); } };
  near(-7.4, -2.6, 5.2, 5.4, 7.2, 0x565b8e); near(-13.8, -3, 5.6, 6, 10, 0x4c5284); near(-3, -11, 8, 5, 12.5, 0x4a4f82); near(6, -13, 7, 5, 9.2, 0x565989); near(14, -4.5, 6, 7, 8.4, 0x5b5f92); near(15, -15, 8, 7, 14, 0x474c80); near(-14, -14, 9, 6, 15, 0x42477a); near(13.6, 5, 5.4, 6, 6, 0x5f6395);

  /* 눈과 김 */
  const N = 520, flakes = new Float32Array(N * 3), drift = Array.from({ length: N }, () => [rnd() * 6.28, 0.55 + rnd() * 0.6]); for (let i = 0; i < N; i++) flakes.set([-16 + rnd() * 32, rnd() * 17, -9 + rnd() * 24], i * 3);
  const fallG = new BufferGeometry(); fallG.setAttribute('position', new Float32BufferAttribute(flakes, 3)); const fall = new Points(fallG, new PointsMaterial({ map: glow, color: 0xffffff, size: 0.17, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); fall.frustumCulled = false; scene.add(fall); const flake = fallG.attributes.position;
  const puffs = steam.flatMap(([x, z]) => [0, 1, 2].map((i) => { const s = new Sprite(new SpriteMaterial({ map: glow, color: 0xfff0dc, transparent: true, depthWrite: false, opacity: 0, fog: false })); s.userData = { t: i / 3, x, z }; house.add(s); return s; }));

  /* 움직이지 않는 부품은 재질별로 한 덩어리로 합쳐 휴대폰의 부담을 줄인다 */
  scene.updateMatrixWorld(true); const moving = new Set([head, car, ...walkers.map((w) => w.p)]), groups = new Map();
  const collect = (node) => { if (moving.has(node)) return; if (node.isMesh && !node.isInstancedMesh && !node.material.transparent) { const key = node.material.uuid + node.castShadow; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(node); } node.children.forEach(collect); }; collect(scene);
  for (const list of groups.values()) { if (list.length < 2) continue; const parts = list.map((m) => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.clearGroups(); return g.applyMatrix4(m.matrixWorld); }); const whole = new Mesh(mergeGeometries(parts), list[0].material); whole.castShadow = list[0].castShadow; whole.receiveShadow = true; scene.add(whole); list.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); }); parts.forEach((g) => g.dispose()); }
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;

  /* 간판과 칠판 */
  const LOOK = { calm: ['#fff3d2', NAVY, 0xffd890], stuck: ['#e2402b', '#ffffff', 0xff5a3c], start: ['#2f6bff', '#ffffff', 0x4a86ff] };
  const write = (f, [name, grade], look) => {
    if (f.name === name && f.look === look && !f.asked) return; const [bg, ink, light] = LOOK[look]; f.signGlow.color.setHex(light);
    for (const [c, m] of [[f.c, f.plate], [f.c2, f.plate2]]) { const g = c.getContext('2d'), w = c.width, h = c.height; g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '400 92px "Bagel Fat One","Pretendard Variable",sans-serif'; g.fillText(name, 36, h / 2 + 6, w - 200); g.textAlign = 'right'; g.font = '750 58px "Pretendard Variable",sans-serif'; g.fillText(grade, w - 34, h / 2 + 4); m.map.needsUpdate = true; }
    if (f.name !== name || f.asked) { chalkOn(f, chalk[name] || name); f.asked = false; f.sign = f.name === name ? f.sign : 0; }
    f.name = name; f.look = look;
  };
  const chalkOn = (f, words) => { if (f.board.map) f.board.map.dispose(); f.board.map = paint(882, 252, (g, w, h) => { g.fillStyle = '#2c5a49'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(60, 40, 500, 120); g.fillStyle = '#fdf8e6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 112px "Pretendard Variable",sans-serif'; g.fillText(words, w / 2, h / 2, w - 90); }); f.board.needsUpdate = true; };
  let gap = -1, scan = false, test = null;   // test: 문제를 푸는 동안의 { floor, done }
  const light = (dt) => floors.forEach((f, i) => {
    const wake = 0.35 + i * 0.32; let goal = clock < wake ? 0 : 1;
    if (test) goal = test.done[i] === true ? 1 : test.done[i] === false ? 0 : i === test.floor ? 0.72 : 0; else if (gap >= 0) goal = i === gap ? 0 : i > gap ? 0.34 : goal; else if (scan && !still) goal *= 0.5 + 0.5 * Math.max(0, Math.sin(time * 1.6 - i * 1.1));
    f.level += (goal - f.level) * (1 - Math.exp(-dt * 7)); f.sign += ((clock < wake ? 0 : 1) - f.sign) * (1 - Math.exp(-dt * 5));
    // 받치는 층이 꺼지면 위층 불은 가끔 깜박인다
    const shake = !still && !test && gap >= 0 && i > gap && Math.sin(time * 1.3 + i * 2) > 0.72 && Math.sin(time * 37 + i) > 0 ? 0.35 : 1, v = f.level * shake;
    for (const [m, p, c] of f.own) { m.emissiveIntensity = p * v; m.color.copy(c).multiplyScalar(0.1 + 0.9 * v); } f.board.color.setScalar(0.04 + 1.01 * v); f.plate.color.setScalar(0.12 + 0.98 * f.sign); f.plate2.color.setScalar(0.12 + 0.88 * f.sign); f.signGlow.opacity = 0.16 * f.sign * (f.look === 'calm' ? 0.5 : 1.5);
  });

  /* 카메라와 손동작 */
  const target = new Vector3(0.2, 5.1, 0), base = 0.6; let zoom = 0, floorY = 5, yaw = 0, pitch = 0, wantYaw = 0, wantPitch = 0, hoverX = 0, hoverY = 0, intro = still ? 1 : 0, wide = true, far = 30, close = 14; const at = new Vector3();
  const place = () => { const ease = 1 - Math.pow(1 - intro, 3), n = zoom * zoom * (3 - 2 * zoom), a = base * (1 - n) + 0.1 * n + yaw - (1 - ease) * 0.42, p = 0.13 * (1 - n) + 0.035 * n + pitch + (1 - ease) * 0.1, r = (far + (1 - ease) * 5) * (1 - n) + close * n; at.set(target.x * (1 - n), target.y * (1 - n) + floorY * n, 0); camera.position.set(at.x + Math.sin(a) * Math.cos(p) * r, at.y + Math.sin(p) * r, at.z + Math.cos(a) * Math.cos(p) * r); camera.lookAt(at); };
  let clock = still ? 60 : 0, time = 0, last = 0, frame = 0, visible = true, dead = false;
  const step = (dt) => {
    clock += dt; time += dt; intro = Math.min(1, intro + dt / 2.6); const k = 1 - Math.exp(-dt * 6); yaw += (wantYaw + hoverX * 0.06 - yaw) * k; pitch += (wantPitch + hoverY * 0.03 - pitch) * k; zoom += Math.max(-dt / 1.1, Math.min(dt / 1.3, (test ? 1 : 0) - zoom)); if (test) floorY += (0.15 + G + F * test.floor + 0.72 - floorY) * (zoom < 0.05 ? 1 : 1 - Math.exp(-dt * 3.5)); light(dt);
    head.rotation.y = Math.sin(time * 0.45) * 0.45; head.rotation.z = Math.sin(time * 0.3) * 0.06;
    walkers.forEach((w, i) => { const t = (time * 0.62 + i * 1.1 + 3) % 15, x = Math.min(-2.05, -10.4 + t); w.p.position.set(x, 0.15 + Math.abs(Math.sin(t * 5)) * 0.03, x < -2.06 ? 3.2 + i * 0.45 : 3.2 + i * 0.45 - (t - 8.35) * 0.9); w.p.rotation.y = x < -2.06 ? Math.PI / 2 : Math.PI; w.p.visible = w.p.position.z > 1.2; w.legs[0].rotation.x = Math.sin(t * 5) * 0.55; w.legs[1].rotation.x = -Math.sin(t * 5) * 0.55; });
    const drive = (time % 17) * 3.4 - 24; car.position.set(drive, 0, 10.4);
    for (let i = 0; i < N; i++) { const [p, v] = drift[i]; let y = flake.array[i * 3 + 1] - dt * v; if (y < 0.1) y += 17; flake.array[i * 3 + 1] = y; flake.array[i * 3] += Math.sin(time * 0.7 + p) * dt * 0.22; } flake.needsUpdate = true;
    for (const s of puffs) { const t = (s.userData.t + time * 0.3) % 1; s.position.set(s.userData.x + Math.sin(t * 5 + s.userData.t * 9) * 0.1, 1.08 + t * 0.75, s.userData.z + t * 0.25); s.scale.setScalar(0.3 + t * 0.6); s.material.opacity = Math.sin(Math.PI * t) * 0.3; }
  };
  const draw = () => { place(); renderer.render(scene, camera); };
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; wide = w / h > 1.05; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, wide ? 1.75 : 2)); renderer.setSize(w, h, false); camera.aspect = w / h; far = wide ? 29.5 : Math.max(29.5, 26 / (w / h)); target.y = wide ? 5.2 : 5.6; close = wide ? Math.max(12.5, 23 / (w / h)) : 13.6 / (w / h); camera.setViewOffset(w, h, wide ? -w * 0.21 : 0, 0, w, h); camera.updateProjectionMatrix(); draw(); };   // 글자 자리를 비우려고 넓은 화면에서는 건물을 오른쪽에 둔다
  const loop = (now) => { frame = 0; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; step(dt); draw(); wake(); };
  const wake = () => { if (!still && visible && !dead && !document.hidden && !frame) frame = requestAnimationFrame(loop); };
  const settle = () => { if (still) { for (let i = 0; i < 60; i++) step(0.05); draw(); } else wake(); };
  let drag = null, moved = 0;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: wantYaw, pitch: wantPitch, id: e.pointerId }; moved = 0; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); if (drag && drag.id === e.pointerId) { moved = Math.max(moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)); wantYaw = Math.max(-0.5, Math.min(0.55, drag.yaw - (e.clientX - drag.x) / r.width * 1.7)); if (e.pointerType === 'mouse') wantPitch = Math.max(-0.08, Math.min(0.3, drag.pitch + (e.clientY - drag.y) / r.height * 0.7)); if (still) settle(); } else if (e.pointerType === 'mouse' && !still) { hoverX = -((e.clientX - r.left) / r.width - 0.5) * 2; hoverY = ((e.clientY - r.top) / r.height - 0.5) * 2; } });
  // 끌지 않고 교실을 누르면 그 층의 문제를 연다
  const ray = new Raycaster(), block = new Box3(new Vector3(-W, 0.15 + G, -D), new Vector3(W + 0.2, 0.15 + top, D + 0.2)), hit = new Vector3();
  canvas.addEventListener('click', (e) => { if (!onFloor || test || moved > 6) return; const r = canvas.getBoundingClientRect(); ray.setFromCamera(new Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera); if (ray.ray.intersectBox(block, hit)) onFloor(Math.max(0, Math.min(3, Math.floor((hit.y - 0.15 - G) / F)))); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, () => { drag = null; });
  canvas.addEventListener('webglcontextlost', () => { dead = true; if (onLost) onLost(); });
  document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); }); new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = performance.now(); wake(); }).observe(canvas); new ResizeObserver(resize).observe(canvas); resize();
  return {
    // list: 아래층부터 [단원, 학년] 네 개, at: 자신 없는 층(-1이면 모름)
    set(list, at) { list.forEach((u, i) => write(floors[i], u, i === at ? 'start' : i === 3 ? 'stuck' : 'calm')); gap = at; scan = at < 0; test = null; settle(); },
    // floor: 문제를 낼 층, done: 층마다 맞힘(true), 틀림(false), 아직(null), words: 칠판에 적을 글
    quiz(floor, done, words) { test = { floor, done: done.slice() }; if (words) { chalkOn(floors[floor], words); floors[floor].asked = true; } settle(); },
    jump(s) { for (let i = 0; i < s * 20; i++) step(0.05); draw(); },
    get info() { return renderer.info.render; },
  };
}
