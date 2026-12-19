// Every bar opens the same way. One number, p from 0 to 1, drives it: the wrapper peels back, tears off,
// and the place printed on it rises out of the chocolate. Shapes and light come from Blender (assets/3d).
import * as THREE from './vendor/three.module.js';

const COMMON = `
vec3 tone(vec3 x){ x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }`;
const CUT = .45, WW = 9.5, LL = 19.6, TEAR = -LL / 2 + CUT * LL;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };

// small value noise, so the crinkles are the same on every visit
function noise(x, y, s = 0) {
  const h = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}
const tearEdge = u => CUT + .022 * noise(u * 6, 3, 1) + .012 * noise(u * 24, 7, 2) + .005 * noise(u * 70, 1, 3);

function wrapperPiece(top, nx, ny, card) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, e = tearEdge(u), v = top ? e + (1 - e) * j / ny : e * j / ny;
    const x = (u - .5) * WW, y = -LL / 2 + v * LL;
    const ex = Math.min(1, (1 - Math.abs(2 * u - 1)) * 7), end = Math.min(1, Math.min(v, 1 - v) * 13);
    let z = .42 + (ex * (2 - ex)) ** .6 * (end * (2 - end));
    z += .13 * noise(x * .55, y * .35, 4) * end + .07 * noise(x * 1.7, y * 1.1, 5) * (1.6 - ex) + .025 * noise(x * 4, y * 3, 6);
    z += .045 * Math.sin(x * 9 + 3 * noise(x, y, 9)) * (1 - end);
    if (card) z = .06 + 1.39 * Math.min(1, (1 - Math.abs(2 * u - 1)) * 26) * Math.min(1, Math.min(v, 1 - v) * 60) + .03 * noise(x * .5, y * .3, 4);
    pos.push(x, y, z); uv.push(.014 + u * .972, .008 + v * .984);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = j * (nx + 1) + i; idx.push(q, q + 1, q + nx + 2, q, q + nx + 2, q + nx + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

const wrapVert = `
uniform float curl, rollR; varying vec2 vUv; varying vec3 vN, vP; varying float vRoll;
void main(){
  vUv=uv; vec3 p=position, n=normal; vRoll=0.;
  float d=p.y-curl;                       // everything past the curl line winds into a roll, foil side out
  if(d>0.){ float r0=rollR, k=.075, a=(sqrt(r0*r0+2.*k*d)-r0)/k; float r=r0+k*a; float rr=rollR+k*((sqrt(r0*r0+2.*k*(${LL}/2.-curl))-r0)/k);
    float R=rr-(r-r0)-(p.z-1.42)*.35; p.y=curl+R*sin(a); p.z=p.z*exp(-d*.6)+1.42*(1.-exp(-d*.6))+rr-R*cos(a);
    float c=cos(a), s=sin(a); n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c); vRoll=1.; }
  vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w; }`;
const wrapFrag = COMMON + `
uniform sampler2D map; uniform float glow, fade; varying vec2 vUv; varying vec3 vN, vP; varying float vRoll;
void main(){
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N;
  bool foil=!gl_FrontFacing;
  vec3 tx=texture2D(map,vUv).rgb; tx=pow(tx,vec3(2.2)); vec3 base=foil?vec3(.62,.60,.58):tx;
  vec3 L1=normalize(vec3(-14.,-12.,16.)), L2=normalize(vec3(10.,12.,14.));
  float d1=max(dot(N,L1),0.), d2=max(dot(N,L2),0.);
  vec3 c=base*(vec3(.10,.10,.14)+d1*vec3(1.05,.86,.74)+d2*vec3(.20,.24,.42));
  float g=foil?26.:60.; vec3 H1=normalize(L1+V), H2=normalize(L2+V);
  c+=(foil?1.1:.34)*pow(max(dot(N,H1),0.),g)*vec3(1.,.84,.72)+(foil?.5:.16)*pow(max(dot(N,H2),0.),g)*vec3(.6,.72,1.);
  float near=exp(-max(vP.y*-1.-.2,0.)*.42)*smoothstep(6.,0.,abs(vP.x));        // window light on the paper
  c+=base*glow*near*vec3(1.1,.48,.16)*.9;
  gl_FragColor=vec4(tone(c*1.05),fade); }`;

const chocVert = `
attribute vec4 bake; attribute vec4 bake2; uniform float scale, range; uniform vec3 lo; varying vec3 vA,vB,vN,vP;
void main(){ vec3 p=position*scale+lo; vA=bake.rgb*bake.rgb*range; vB=bake2.rgb*bake2.rgb*range; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }`;
const chocFrag = COMMON + `
uniform float open, gain; varying vec3 vA,vB,vN,vP;
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP); vec3 c=mix(vA,vB,open)*gain;
  vec3 H=normalize(normalize(vec3(-14.,-12.,16.))+V), H2=normalize(normalize(vec3(10.,12.,14.))+V);
  c+=.16*pow(max(dot(N,H),0.),38.)*vec3(1.,.86,.74)+.12*pow(max(dot(N,H2),0.),30.)*vec3(.6,.72,1.);
  float rim=pow(1.-max(dot(N,V),0.),3.); c+=rim*vec3(.05,.06,.12);
  c*=.9; c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.14); gl_FragColor=vec4(tone(c),1.); }`;

const CARD = new Set(['ube', 'genmaicha', 'pineapple', 'hojicha', 'golden', 'carandas']);
// the room takes a little of each wrapper's colour
const GAIN = {};
// how far above the table the camera ends up, for places that lie flat
const VIEW = { 'dark-80': .30, 'dark-72': .22, milk: .19, 'dark-65': .17, pineapple: .17, golden: .17, carandas: .17 };
const ROOM = { white: [1, 1, 1], 'dark-80': [.75, 1.05, 1.3], 'dark-72': [1.7, .95, 1], 'dark-65': [.6, 1.25, .75], milk: [1.75, .95, .9], ube: [1.45, .8, 1.3],
  genmaicha: [.5, 1.5, .8], pineapple: [.6, 1.45, .6], hojicha: [1.6, 1.05, .65], golden: [1.9, 1.2, .5], carandas: [1.5, .8, .95] };
export async function makeScene(canvas, { low = false } = {}) {
  const base = new URL('./assets/', import.meta.url);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // the shaders already write display colours
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(39, 1, 1, 400); camera.up.set(0, 0, 1);

  const all = new THREE.Group(), model = new THREE.Group(); scene.add(all); all.add(model); let now = {};   // everything that slides together
  const geo = (h, bin) => { const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint16Array(bin, h.pos, h.n * 4), 4), 3, 0, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(bin, h.idx, h.ni), 1)); g.computeVertexNormals();
    h.cols.forEach((o, i) => g.setAttribute(i ? 'bake2' : 'bake', new THREE.BufferAttribute(new Uint8Array(bin, o, h.n * 4), 4, true)));
    if (h.cols.length === 1) g.setAttribute('bake2', g.getAttribute('bake')); return g; };
  const choc = (h, bin, gain) => { const m = new THREE.Mesh(geo(h, bin), new THREE.ShaderMaterial({ vertexShader: chocVert, fragmentShader: chocFrag,
    uniforms: { scale: { value: h.s }, range: { value: h.m }, lo: { value: new THREE.Vector3(...h.lo) }, open: { value: 0 }, gain: { value: gain } } })); m.frustumCulled = false; return m; };
  const winMesh = (h, bin) => { const m = new THREE.Mesh(geo(h, bin), new THREE.ShaderMaterial({ uniforms: { scale: { value: h.s }, lo: { value: new THREE.Vector3(...h.lo) }, t: { value: 0 } },
    vertexShader: `uniform float scale; uniform vec3 lo; varying vec3 q; void main(){ q=position*scale+lo; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(q,1.); }`,
    fragmentShader: COMMON + `uniform float t; varying vec3 q; void main(){ float on=smoothstep(q.z*.1+.04*sin(floor(q.x*1.3)*5.),q.z*.1+.12+.04*sin(floor(q.x*1.3)*5.),t*1.25);
      gl_FragColor=vec4(tone(mix(vec3(.05,.03,.03),vec3(3.0,1.12,.26),on)),1.); }` })); m.frustumCulled = false; return m; };
  const texs = {}, models = {};
  const wrapper = id => texs[id] ??= new THREE.TextureLoader().loadAsync(new URL(`bars/${id}.webp`, base).href).then(t => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; }).catch(e => { delete texs[id]; throw e; });
  const place = id => models[id] ??= (async () => {
    const r = await fetch(new URL(`3d/${id}.json`, base)); if (!r.ok) throw new Error(`${id} ${r.status}`); const head = await r.json();
    const raw = atob(head.data), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); const bin = bytes.buffer;
    const gain = GAIN[id] || 1, pl = choc(head.place, bin, gain); pl.geometry.computeBoundingBox();
    return { id, bar: choc(head.bar, bin, gain), place: pl, win: head.windows && winMesh(head.windows, bin), drop: head.place.lo[2] + head.place.s * pl.geometry.boundingBox.max.z };
  })().catch(e => { delete models[id]; throw e; });
  const drop = m => { for (const x of [m.bar, m.place, m.win]) if (x) { x.geometry.dispose(); x.material.dispose(); } };

  const wrapMat = () => new THREE.ShaderMaterial({ vertexShader: wrapVert, fragmentShader: wrapFrag, side: THREE.DoubleSide, transparent: false,
    uniforms: { map: { value: null }, curl: { value: 99 }, rollR: { value: .42 }, glow: { value: 0 }, fade: { value: 1 } } });
  const k = low ? .6 : 1;
  const pair = card => [new THREE.Mesh(wrapperPiece(false, 90 * k | 0, 90 * k | 0, card), wrapMat()), new THREE.Mesh(wrapperPiece(true, 90 * k | 0, 200 * k | 0, card), wrapMat())];
  const packs = [pair(false), pair(true)]; packs.flat().forEach(m => { m.frustumCulled = false; m.visible = false; all.add(m); }); let [lower, upper] = packs[0];
  const tint = new THREE.Vector3(1, 1, 1), goal = new THREE.Vector3(1, 1, 1);

  // table with a contact shadow and the pool of window light, then the night behind it
  const table = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShaderMaterial({ uniforms: { glow: { value: 0 }, sx: { value: 0 }, tint: { value: tint } },
    vertexShader: `varying vec3 q0; void main(){ q0=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: COMMON + `uniform float glow, sx; uniform vec3 tint; varying vec3 q0; void main(){ vec3 q=q0-vec3(sx,0.,0.); vec2 d=abs(q.xy)-vec2(4.2,9.); float s=length(max(d,0.))+min(max(d.x,d.y),0.);
      float r=length(q0.xy*vec2(1.,.8)); vec3 c=mix(vec3(.021,.021,.046),vec3(.0065,.0075,.021),smoothstep(4.,40.,r))*tint; float s2=length(max(abs(q.xy-vec2(.9,.7))-vec2(4.,8.8),0.)); c*=mix(.22,1.,smoothstep(0.,2.6,min(s+.3,s2)));
      vec2 e=q.xy-vec2(0.,1.); c+=glow*vec3(.13,.045,.012)*exp(-dot(e,e)*.010)*smoothstep(0.,2.2,s);
      c+=(hash(gl_FragCoord.xy)-.5)*.004; gl_FragColor=vec4(tone(c),1.); }` })); scene.add(table);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { hz: { value: 0 }, tint: { value: tint } },
    vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader: COMMON + `uniform float hz; uniform vec3 tint; varying vec2 u; void main(){ float h=(u.y*2.-1.-hz)*.5; vec3 c=mix(vec3(.034,.022,.052),vec3(.009,.012,.036),smoothstep(0.,.75,h)); c=mix(vec3(.0065,.0075,.021),c,smoothstep(-.02,.2,h))*tint;
      c+=(hash(gl_FragCoord.xy)-.5)*.004; gl_FragColor=vec4(tone(c),1.); }` })); sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky);
  const sp = [], ss = []; for (let i = 0; i < (low ? 160 : 320); i++) { const a = (noise(i * 3.7, 1, 11) * .5 + .5) * Math.PI * 1.1 - .05 * Math.PI, z = 4 + (noise(i * 5.3, 2, 12) * .5 + .5) * 105; sp.push(Math.cos(a) * 190, Math.sin(a) * 190, z); ss.push(1.4 + (noise(i * 9.1, 3, 13) * .5 + .5) * 2); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('s', new THREE.Float32BufferAttribute(ss, 1));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 1 } }, vertexShader: `attribute float s; uniform float px; varying float b; void main(){ b=s/3.2; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_PointSize=s*px; }`,
    fragmentShader: `varying float b; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(.95,.86,.84,smoothstep(.5,.15,d)*b*.8); }` })); stars.renderOrder = -1; scene.add(stars);
  const ms = new THREE.Shape(); ms.absarc(0, 0, 1, .9, .9 + Math.PI * 1.36, false); ms.absarc(.46, .3, .80, .9 + Math.PI * 1.36 - .22, .9 + .1, true);
  const moon = new THREE.Mesh(new THREE.ShapeGeometry(ms, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(.96, .86, .82), side: THREE.DoubleSide })); moon.scale.setScalar(5); scene.add(moon);

  let W = 1, H = 1, mx = 0, my = 0, cx = 0, cy = 0, p = 0, cam = 0, slide = 0, shown = '';
  const A = new THREE.Vector3(), T = new THREE.Vector3(), v = new THREE.Vector3(); const mix = (a, b, t) => a + (b - a) * t;
  function draw() {
    const peel = ease(p, .03, .34), off = clamp((p - .30) / .20), rise = ease(p, .40, .82), lit = ease(p, .70, .95), tall = W / H < .8, away = 1 - Math.min(1, Math.abs(slide) / 26);
    all.position.x = slide; table.material.uniforms.sx.value = slide;
    upper.visible = off < 1; upper.material.uniforms.curl.value = mix(LL / 2 + .3, TEAR + .55, peel);
    const o2 = off * off; upper.position.set(o2 * 30, -o2 * 4, Math.sin(off * Math.PI * .5) * 3.2); upper.rotation.set(0, off * .35, -off * .5);
    const glow = lit * (now.win ? 1 : .3) * away;
    if (now.place) { now.place.position.z = -(1 - rise) * now.drop; now.place.visible = rise > .002; now.place.material.uniforms.open.value = lit; now.bar.material.uniforms.open.value = rise * mix(.35, 1, lit);
      if (now.win) { now.win.position.z = now.place.position.z; now.win.visible = now.place.visible; now.win.material.uniforms.t.value = lit; } }
    lower.material.uniforms.glow.value = upper.material.uniforms.glow.value = glow; table.material.uniforms.glow.value = glow;
    // camera: above the print first, then down and round to look up at the church
    const c = ease(cam, .10, .86), squat = clamp((W / H - .46) / .12), far = tall ? mix(43 + 9 * squat, 42 + 4 * squat, c) : mix(30, 28, c);
    const az = mix(-.10, -.23, c) + cx * .16, el = mix(.98, VIEW[now.id] || .135, c) + cy * .07;
    T.set(0, mix(-.4, .6, c), mix(.6, tall ? 3.6 : 4.6, c)); A.set(Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el), Math.sin(el)).multiplyScalar(far).add(T);
    camera.position.copy(A); camera.lookAt(T); camera.fov = 39; camera.aspect = W / H;
    camera.setViewOffset(W, H, tall ? 0 : -W * .17, tall ? H * mix(-.10 - .03 * squat, .10, c) : 0, W, H);
    camera.updateMatrixWorld(); v.set(A.x, A.y, 0).normalize().multiplyScalar(-190); v.z = A.z; const hz = v.project(camera).y; sky.material.uniforms.hz.value = hz;
    moon.scale.setScalar(tall ? 3.2 : 4.6); v.set(tall ? -1 + 96 / W : -.26, Math.max(tall ? 1 - 212 / H : .66, hz + (tall ? .06 : .24)), .5).unproject(camera).sub(A).normalize(); moon.position.copy(A).addScaledVector(v, 150); moon.quaternion.copy(camera.quaternion); renderer.render(scene, camera);
  }
  const api = {
    renderer, draw,
    set(v, c = v, x = 0) { p = clamp(v); cam = clamp(c); slide = x; },
    wrapper, place,
    // put a bar on the table: its closed wrapper first, its model when that has loaded
    async wrap(id) { const t = await wrapper(id); return () => { packs.flat().forEach(m => { m.visible = false; }); [lower, upper] = packs[+CARD.has(id)]; lower.visible = true;
      lower.material.uniforms.map.value = upper.material.uniforms.map.value = t; goal.set(...ROOM[id]); model.clear(); now = {}; shown = ''; }; },
    async fill(id) { const m = await place(id); return () => { model.clear(); now = m; model.add(m.bar, m.place); if (m.win) model.add(m.win); shown = '';
      renderer.compile(scene, camera); const ids = Object.keys(models); if (ids.length > (low ? 2 : 4)) { const old = ids.find(x => x !== id); models[old].then(o => o !== now && drop(o)).catch(() => {}); delete models[old]; } }; },
    look(x, y) { mx = x; my = y; },
    size(w, h) { W = w; H = h; renderer.setSize(w, h, false); stars.material.uniforms.px.value = renderer.getPixelRatio(); shown = ''; },
    ratio(r) { renderer.setPixelRatio(r); stars.material.uniforms.px.value = r; shown = ''; },
    tick() { cx += (mx - cx) * .06; cy += (my - cy) * .06; tint.lerp(goal, .07); const key = [p, cam, slide, cx, cy, tint.x, tint.y, tint.z].map(n => n.toFixed(4)).join(); if (key === shown) return false; shown = key; draw(); return true; },
  };
  return api;
}
