// Six invented teams. Each has its own artwork (a 3D shader design, so graphics flow unbroken
// across nose, sidepods, engine cover and wings) and its own invented sponsors.
import * as THREE from 'three';
const X0 = -2.75, X1 = 3.0, YT = 1.15, S = 600; // decal sheets: metres covered, pixels per metre
export const FONTS = ['800 40px "Saira Condensed"', '40px "Michroma"', '40px "Racing Sans One"', '800 40px "Exo 2"', '40px "Audiowide"'];
const F = { sans: '800 #px "Saira Condensed"', wide: '#px "Michroma"', race: '#px "Racing Sans One"', exo: 'italic 800 #px "Exo 2"', tech: '#px "Audiowide"' };

export const TEAMS = {
  Solara: { name: 'Solara Racing', num: '56', id: 0, a: '#ffc400', b: '#101216', c: '#ffffff', d: '#ff5a00', ground: '#2a5cf0', ink: '#ffffff', suit: '#15171c', glove: '#ffc400', rough: .3, coat: 1, font: 'race',
    big: ['HELIOT', 'tech', '#101216', 'sun'], pod: ['ZEPHRA', 'race', '#101216', 'bolt'], small: ['Oriven', 'KOVALT', 'tessaro'], wing: ['HELIOT', '#101216', '#ffc400'], ink1: '#101216', ink2: '#ffc400', numCol: '#101216', finCol: '#ffc400' },
  Corsa: { name: 'Aldera Corse', num: '08', id: 1, a: '#f5f3ee', b: '#d4121f', c: '#0f1d45', d: '#f2b63c', ground: '#ff9d8a', ink: '#2a0c10', suit: '#f1efe9', glove: '#d4121f', rough: .26, coat: 1, font: 'exo',
    big: ['Lumenar', 'exo', '#0f1d45', 'ring'], pod: ['BRIGHTMOOR', 'wide', '#ffffff', 'tri'], small: ['PELLARO', 'nimbrel', 'HALCYRE'], wing: ['LUMENAR', '#ffffff', '#ffffff'], ink1: '#0f1d45', ink2: '#ffffff', numCol: '#d4121f', finCol: '#ffffff' },
  Nordlys: { name: 'Nordlys GP', num: '71', id: 2, a: '#1238c8', b: '#0a1440', c: '#ffffff', d: '#ff4f3a', ground: '#ffc83d', ink: '#141a33', suit: '#0f1d5c', glove: '#ff4f3a', rough: .34, coat: 1, font: 'tech',
    big: ['KOVALT', 'wide', '#ffffff', 'hex'], pod: ['nimbrel', 'tech', '#ffffff', 'ring'], small: ['TESSARO', 'Zephra', 'ORIVEN'], wing: ['KOVALT', '#ffffff', '#ffffff'], ink1: '#ffffff', ink2: '#ffffff', numCol: '#ffffff', finCol: '#ffffff' },
  Mako: { name: 'Mako Motorsport', num: '24', id: 3, a: '#00b8a9', b: '#0c0f14', c: '#e9fffb', d: '#ffe14d', ground: '#ff7f6b', ink: '#1c1013', suit: '#0c0f14', glove: '#00b8a9', rough: .52, coat: .25, font: 'sans',
    big: ['TERRAVOX', 'sans', '#ffe14d', 'bolt'], pod: ['HALCYRE', 'exo', '#e9fffb', 'tri'], small: ['Lumenar', 'PELLARO', 'kovalt'], wing: ['TERRAVOX', '#ffe14d', '#ffe14d'], ink1: '#e9fffb', ink2: '#ffe14d', numCol: '#ffe14d', finCol: '#ffe14d' },
  Volta: { name: 'Volta Racing', num: '33', id: 4, a: '#ff3d8b', b: '#1b1030', c: '#ffffff', d: '#7be0ff', ground: '#3b1f6b', ink: '#ffffff', suit: '#1b1030', glove: '#ff3d8b', rough: .28, coat: 1, font: 'wide',
    big: ['NIMBREL', 'wide', '#ffffff', 'hex'], pod: ['LUMENAR', 'sans', '#ffffff', 'ring'], small: ['Zephra', 'PELLARO', 'oriven'], wing: ['NIMBREL', '#ffffff', '#ffffff'], ink1: '#ffffff', ink2: '#ffffff', numCol: '#ffffff', finCol: '#7be0ff' },
  Harrow: { name: 'Harrow Grand Prix', num: '12', id: 5, a: '#0f5a3c', b: '#e9dfc4', c: '#0a2f22', d: '#d9a441', ground: '#c9b98a', ink: '#0a2f22', suit: '#0c4a32', glove: '#e9dfc4', rough: .3, coat: 1, font: 'exo',
    big: ['HALCYRE', 'exo', '#e9dfc4', 'tri'], pod: ['Oriven', 'race', '#0a2f22', 'sun'], small: ['TERRAVOX', 'Tessaro', 'KOVALT'], wing: ['HALCYRE', '#e9dfc4', '#e9dfc4'], ink1: '#e9dfc4', ink2: '#e9dfc4', numCol: '#d9a441', finCol: '#e9dfc4' }
};

// ---------- decal sheets
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return { c, t, g: c.getContext('2d') }; };
let sheets;
function mark(g, kind, r) { // simple sponsor symbols, drawn around 0,0
  g.beginPath();
  if (kind === 'sun') { for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.fillRect(r * .62, -r * .11, r * .38, r * .22); g.restore(); } g.arc(0, 0, r * .46, 0, 7); g.fill(); }
  if (kind === 'ring') { g.lineWidth = r * .3; g.arc(0, 0, r * .8, .5, 5.4); g.stroke(); g.beginPath(); g.arc(0, 0, r * .26, 0, 7); g.fill(); }
  if (kind === 'hex') { for (const [q, w] of [[1, 1], [.55, 0]]) { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * Math.PI / 3 + .52) * r * q, Math.sin(i * Math.PI / 3 + .52) * r * q); g.closePath(); if (w) { g.lineWidth = r * .22; g.stroke(); } else g.fill(); } }
  if (kind === 'tri') { for (const o of [-.5, .15]) { g.beginPath(); g.moveTo(r * o - r * .4, r * .8); g.lineTo(r * o + r * .25, -r * .8); g.lineTo(r * o + r * .6, -r * .8); g.lineTo(r * o - r * .05, r * .8); g.fill(); } }
  if (kind === 'bolt') { g.moveTo(r * .35, -r); g.lineTo(-r * .6, r * .15); g.lineTo(-r * .05, r * .15); g.lineTo(-r * .35, r); g.lineTo(r * .6, -r * .2); g.lineTo(r * .05, -r * .2); g.fill(); }
}
function word(g, s, font, h, col, kind, maxW) { // centred on 0,0; h is the cap height in pixels
  g.font = F[font].replace('#', Math.round(h * 1.4)); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = g.strokeStyle = col;
  const w = g.measureText(s).width, m = kind ? h * 1.45 : 0, k = maxW ? Math.min(1, maxW / (w + m)) : 1; g.save(); g.scale(k, k); g.translate(-(w + m) / 2, 0);
  if (kind) { g.save(); g.translate(h * .5, 0); mark(g, kind, h * .56); g.restore(); } g.fillText(s, m, h * .5); g.restore();
}
function drawSheets(t) {
  const W = (X1 - X0) * S; sheets ??= { R: mk(W, YT * S), L: mk(W, YT * S), T: mk(W, 2 * S), U: mk(W, 2 * S) };
  for (const k in sheets) sheets[k].g.clearRect(0, 0, W, 2 * S);
  const side = (x, y, f, rot = 0) => { for (const k of 'RL') { const g = sheets[k].g; g.save(); g.translate((k === 'R' ? x - X0 : X1 - x) * S, (YT - y) * S); g.rotate(k === 'R' ? -rot : rot); f(g); g.restore(); } };
  const top = (k, x, z, rot, f) => { const g = sheets[k].g; g.save(); g.translate((x - X0) * S, (z + 1) * S); g.rotate(rot); f(g); g.restore(); };
  const [b, p] = [t.big, t.pod], m = v => v * S;
  side(-.945, .700, g => word(g, b[0], b[1], m(.084), b[2], b[3], m(.56)), .08);
  side(-.36, .452, g => word(g, p[0], p[1], m(.100), p[2], p[3], m(.80)), -.03);
  side(1.10, .515, g => word(g, t.small[0], 'sans', m(.056), t.ink1, null, m(.42)), -.10);
  side(-1.86, .715, g => word(g, t.num, t.font, m(.105), t.finCol), .12);
  side(-2.36, .800, g => word(g, t.small[1], 'sans', m(.062), t.ink2, 'hex', m(.38)));
  side(-2.36, .680, g => word(g, t.small[0], 'exo', m(.036), t.ink2, null, m(.30)));
  side(2.355, .252, g => word(g, t.small[2], 'sans', m(.036), t.id === 4 ? '#ffffff' : t.id ? t.ink2 : t.ink1, null, m(.30)));
  top('T', 1.80, 0, -Math.PI / 2, g => word(g, t.num, t.font, m(.135), t.numCol));                    // nose number, read from the front
  if (t.id !== 1 && t.id !== 5) top('T', 1.42, 0, -Math.PI / 2, g => word(g, t.small[0], 'sans', m(.045), t.ink1, null, m(.26)));
  for (const z of [.50, -.50]) { top('T', -.05, z, -Math.PI / 2, g => word(g, p[0], p[1], m(.055), t.id === 1 ? t.c : t.id === 5 ? t.b : p[2], null, m(.34)));
    top('T', 2.50, z, -Math.PI / 2, g => word(g, t.wing[0], b[1], m(.060), t.wing[1], null, m(.52))); }
  top('T', -2.475, 0, -Math.PI / 2, g => word(g, t.wing[0], b[1], m(.085), t.wing[2], b[3], m(.86)));
  top('U', -2.475, 0, Math.PI / 2, g => { g.scale(1, -1); word(g, t.wing[0], b[1], m(.085), t.wing[2], b[3], m(.86)); });   // underside, read from behind
  // smaller partners along the lower edge of the sidepod, the nose flank and the engine cover
  t.small.forEach((s, i) => side(.02 - i * .37, .318, g => word(g, s, ['sans', 'exo', 'wide'][i], m(.030), LOW, null, m(.29)), -.02)); side(1.72, .440, g => word(g, t.small[1], 'sans', m(.034), t.ink1, null, m(.24)), -.09); side(-1.42, .560, g => word(g, t.small[2], 'exo', m(.040), t.ink2, null, m(.26)), .06); side(.52, .600, g => word(g, p[0], p[1], m(.034), t.ink1, null, m(.26)), -.04);
  for (const k in sheets) sheets[k].t.needsUpdate = true;
}
const LOW = '#e4e7ea'; // on bare carbon

// ---------- artwork shader, rendered into each panel's UV layout
const bake = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false,
  uniforms: { id: { value: 0 }, A: { value: new THREE.Vector3() }, B: { value: new THREE.Vector3() }, C: { value: new THREE.Vector3() }, D: { value: new THREE.Vector3() }, R: { value: null }, L: { value: null }, T: { value: null }, U: { value: null } },
  vertexShader: 'varying vec3 p,n;void main(){p=position;n=normal;gl_Position=vec4(uv*2.-1.,0.,1.);}',
  fragmentShader: `varying vec3 p,n;uniform int id;uniform vec3 A,B,C,D;uniform sampler2D R,L,T,U;
float e(float d){float w=fwidth(d)*.7+1e-5;return smoothstep(-w,w,d);}
float band(float s,float c,float w){return e(w-abs(s-c));}
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
float h3(vec3 q){return fract(sin(dot(q,vec3(127.1,311.7,74.7)))*43758.5);}
float ns(vec3 q){vec3 i=floor(q),f=fract(q);f=f*f*f*(f*(f*6.-15.)+10.);float r=0.;for(int k=0;k<8;k++){vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1);vec3 w=mix(1.-f,f,o);r+=h3(i+o)*w.x*w.y*w.z;}return r;}
vec3 art(){vec3 c;float az=abs(p.z);
 if(id==0){ // Solara: sun rays breaking into black towards the tail, black nose arrow
  c=A;float s=-(p.x+.62)-(p.y-.45)*1.15;
  for(int i=0;i<6;i++){float f=float(i);c=mix(c,B,band(s,.86-f*.115,.043-f*.0066));}
  c=mix(c,B,e(s-.93));c=mix(c,D,band(s,.965,.018));
  float lo=.235+.05*sin(p.x*1.7+.6);c=mix(c,D,e(lo+.022-p.y)*e(1.9-p.x));c=mix(c,B,e(lo-p.y));
  float t=p.x-2.20+az*1.9;c=mix(c,B,e(t));c=mix(c,C,band(t,-.03,.014));c=mix(c,A,e(.030-az)*e(p.x-2.2)*e(p.y-.2));
  if(p.x<-1.95&&p.y>.55)c=mix(B,A,band(fract((p.x+p.y*.8)*4.),.5,.0));
  if(p.x>2.05&&p.y<.34&&az>.12){float k=p.x*.9-az*.55;c=mix(A,B,e(k-2.02));c=mix(c,D,band(k,2.00,.012));}
 }else if(id==1){ // Aldera: a red wave rising from the nose, with trailing ribbons, navy tail
  c=A;float w=p.y-(.235+.27*smoothstep(2.3,-1.3,p.x)+.045*sin(p.x*2.6+.4));
  c=mix(c,B,e(-w));c=mix(c,C,band(w,.030,.012));c=mix(c,B,band(w,.062,.009));c=mix(c,D,band(w,.088,.005));
  float s=-(p.x+1.42)-(p.y-.5)*.8+.10*sin(p.y*9.);c=mix(c,D,e(s+.03));c=mix(c,C,e(s));
  float t=p.x-2.36+az*az*9.;c=mix(c,C,e(t+.035));c=mix(c,B,e(t));
  float sp=e(.030-abs(az-.045))*e(2.3-p.x)*e(p.x-.75)*e(n.y-.6)*e(abs(p.x-1.80)-.23);c=mix(c,p.z>0.?B:C,sp);
  if(p.x<-2.05&&p.y>.55)c=mix(B,C,e(-(p.x+2.47)-(p.y-.75)*.5));
  if(p.x>2.05&&p.y<.34&&az>.12){float k=p.x+az*.35;c=mix(B,C,e(2.52-k));c=mix(c,A,band(k,2.52,.012));}
 }else if(id==2){ // Nordlys: faceted ice shards igniting to coral at nose and tail
  vec2 q=vec2(p.x+p.y*.35,(p.y+az*.75)*1.25)*4.6;q.x-=q.y*.5;vec2 i=floor(q),f=q-i;float up=step(1.,f.x+f.y);float r=h(i+up*17.3);
  vec3 ice=mix(B,A,smoothstep(.05,.75,r));ice=mix(ice,A*1.45+.10,step(.86,r));
  float heat=smoothstep(-.55,-2.1,p.x)+smoothstep(1.55,2.55,p.x);c=ice;c=mix(c,mix(D,D*.72,h(i.yx+up)),step(1.-heat*.95,h(i*1.7+up*3.1)));
  float g=min(min(f.x,f.y),min(min(1.-f.x,1.-f.y),abs(f.x+f.y-1.)*.707));c=mix(c,B,(1.-smoothstep(.0,.035,g))*.55);
  float quiet=e(.105-abs(p.y-.452))*e(.10-p.x)*e(p.x+.95)*step(.3,az);c=mix(c,mix(B,A,.35),quiet*.92);
  float q2=e(.075-abs(p.y-.69+(p.x+1.02)*.10))*e(.40-abs(p.x+1.02))*e(.4-az);c=mix(c,mix(B,A,.35),q2*.92);
 }else if(id==4){ // Volta: hot pink breaking up into dots over deep violet, with one sharp cyan bolt
  float s=p.x*.62+(p.y-.45)*.75+.55;vec2 g=vec2(p.x-p.y*.35,(p.y+az*.8)+p.x*.35)*21.;vec2 f=fract(g)-.5;float f2=clamp(s*.95+.06,0.,1.);float r=length(f);
  c=mix(B,A,e(f2*.80-r));c=mix(c,A,e(s-.86));c=mix(c,B,e(-s-.02));
  float z=(p.y-.47)+.10*(abs(fract(p.x*.72+.18)-.5)*4.-1.);float on=e(1.95-p.x)*e(p.x+1.9);c=mix(c,B,band(z,0.,.026)*on);c=mix(c,D,band(z,0.,.013)*on);
  float t=p.x-2.18+az*2.2;c=mix(c,B,e(t));c=mix(c,D,band(t,-.02,.012));
  float q=e(.075-abs(p.y-.452))*e(.10-p.x)*e(p.x+.84)*step(.3,az);c=mix(c,B,q);float q2=e(.070-abs(p.y-.69+(p.x+1.02)*.10))*e(.36-abs(p.x+1.02))*e(.4-az);c=mix(c,B,q2);
  if(p.x<-2.05&&p.y>.55){c=B;c=mix(c,A,e(.70-p.y));c=mix(c,D,band(p.y,.70,.007));}
  if(p.x>2.05&&p.y<.34&&az>.12){float k=p.x+az*.6;c=mix(B,A,e(k-2.72));c=mix(c,D,band(k,2.70,.010));}
 }else if(id==5){ // Harrow: deep green, a cream centre stripe edged in gold, cream shoulder that sweeps to the tail
  c=mix(C,A,smoothstep(.22,.62,p.y));float top=e(n.y-.25)+e(p.y-.80);float st=e(.062-az)*clamp(top,0.,1.);c=mix(c,D,e(.074-az)*clamp(top,0.,1.));c=mix(c,B,st);
  float s=p.y-(.60-.115*(p.x+.2)*(p.x+.2)*.42);float on=e(1.55-p.x)*e(p.x+1.95)*step(.10,az);c=mix(c,B,band(s,.0,.017)*on);c=mix(c,D,band(s,-.030,.004)*on);c=mix(c,D,band(s,.030,.004)*on);
  float t=p.x-2.34+az*az*8.;c=mix(c,D,e(t+.030));c=mix(c,B,e(t));
  if(p.x<-2.05&&p.y>.55){c=A;c=mix(c,D,band(p.y,.655,.005));c=mix(c,B,e(.640-p.y));}
  if(p.x>2.05&&p.y<.34&&az>.12){c=C;c=mix(c,D,band(az,.80,.008));c=mix(c,B,e(az-.812));}
 }else{ // Mako: matte black body, teal back, depth-chart contour lines
  float n1=ns(p*vec3(1.7,3.2,2.2))*.65+ns(p*vec3(3.6,6.4,4.4)+7.)*.35;float d=p.y+.10*sin(p.x*1.5+1.)-.50+(n1-.5)*.16+smoothstep(-1.2,-2.2,p.x)*-.35;
  c=mix(B,A,e(d));float k=n1*17.;float ln=abs(fract(k)-.5);float w=fwidth(k)*.9;float line=1.-smoothstep(w*.6,w*1.6,ln);
  c=mix(c,d>0.?A*.62:A*.55,line*.85);c=mix(c,D,band(d,0.,.0065));
  float t=p.x-2.15+az*1.2;c=mix(c,D,e(t+.02));c=mix(c,B,e(t));c=mix(c,A*.55,line*.8*e(t));
  if(p.x<-2.05&&p.y>.55){c=mix(B,A*.55,line*.8);c=mix(c,A,e(p.y-.905));c=mix(c,D,band(p.y,.905,.006));}
 }
 return c;}
vec4 tx(sampler2D s,vec2 u){return (u.x<0.||u.x>1.||u.y<0.||u.y>1.)?vec4(0.):texture2D(s,u);}
void main(){vec3 c=art();if(p.x<1.55&&p.x>-2.0&&id!=3){float low=.345+.030*sin(p.x*1.9+.5)-.10*smoothstep(.4,1.5,p.x)+.10*smoothstep(-1.1,-2.,p.x);vec2 tw=vec2(p.x*.7+p.y*.7+p.z*.5,p.x*.7-p.y*.7-p.z*.5)*150.;float wv=.5+.5*sin(tw.x)*sin(tw.y);vec3 cf=vec3(.055,.058,.064)+.030*wv;c=mix(c,D,e(low+.010-p.y)*(id==0?0.:1.));c=mix(c,cf,e(low-p.y));}float x=(p.x+2.75)/5.75;vec3 m=normalize(n);
 vec4 s=m.z>0.?tx(R,vec2(x,p.y/1.15)):tx(L,vec2(1.-x,p.y/1.15));s.a*=step(.42,abs(m.z));c=mix(c,s.rgb/max(s.a,.001),clamp(s.a,0.,1.)*step(.42,abs(m.z)));
 vec2 q=vec2(x,(1.-p.z)*.5);vec4 t=m.y>0.?tx(T,q):tx(U,q);c=mix(c,t.rgb/max(t.a,.001),t.a*step(.5,abs(m.y)));
 gl_FragColor=vec4(clamp(c,0.,1.),1.);}` });
bake.uniforms.T.value = null;
const hex = (s, v) => { const n = parseInt(s.slice(1), 16); return v.set((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };

export function applyLivery(renderer, team, jobs, M, cv) { // jobs: [{ material, size, geos }]
  drawSheets(team); const u = bake.uniforms; u.id.value = team.id; ['A', 'B', 'C', 'D'].forEach((k, i) => hex(team['abcd'[i]], u[k].value)); for (const k in sheets) u[k].value = sheets[k].t;
  const cam = new THREE.Camera(), was = renderer.getRenderTarget(), clear = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha(), sh = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false;
  for (const j of jobs) {
    const N = j.size, rt = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false }), sc = new THREE.Scene();
    for (const g of j.geos) { const m = new THREE.Mesh(g, bake); m.frustumCulled = false; sc.add(m); }
    renderer.setRenderTarget(rt); renderer.setClearColor(new THREE.Color().setStyle(team.a, THREE.LinearSRGBColorSpace), 1); renderer.clear(); renderer.render(sc, cam);
    const px = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px); rt.dispose();
    if (!j.sheet) { j.sheet = mk(N, N); j.sheet.t.colorSpace = THREE.SRGBColorSpace; j.sheet.t.name = j.material.name; j.material.map = j.sheet.t; j.material.needsUpdate = true; }
    const im = j.sheet.g.createImageData(N, N); for (let y = 0; y < N; y++) im.data.set(px.subarray(y * N * 4, (y + 1) * N * 4), (N - 1 - y) * N * 4); j.sheet.g.putImageData(im, 0, 0); j.sheet.t.needsUpdate = true;
    j.material.roughness = team.rough; j.material.clearcoat = team.coat;
  }
  renderer.setRenderTarget(was); renderer.setClearColor(clear, alpha); renderer.shadowMap.enabled = sh;
  M.main.color.set(team.a); M.main.roughness = team.rough; M.main.clearcoat = team.coat; M.accent.color.set(team.d); M.glove.color.set(team.glove); M.belt.color.set(team.id === 1 ? '#0f1d45' : team.d);
  helmet(team, cv.helmet, cv.visor); suit(team, cv.suit); tyres(cv.side);
}
const poly = (g, col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.fill(); };
function helmet({ a, b, c, d, id, num, big, font }, { g, t, c: k }, vis) { // sheet centre is the face
  const W = k.width, H = k.height; g.fillStyle = [a, a, b, b, b, a][id]; g.fillRect(0, 0, W, H);
  for (const m of [1, -1]) { const x = q => W * (.5 + m * q);
    if (id === 0) { for (let i = 0; i < 7; i++) poly(g, i % 2 ? d : b, [[x(i * .075), 0], [x(i * .075 + .04), 0], [x(i * .075 + .13), H * .30], [x(i * .075 + .10), H * .30]]); poly(g, b, [[x(0), H * .80], [x(.15), H * .70], [x(.5), H * .58], [x(.5), H], [x(0), H]]); }
    if (id === 1) { poly(g, b, [[x(0), 0], [x(.05), 0], [x(.06), H * .3], [x(0), H * .3]]); for (const [o, col] of [[0, c], [.05, d], [.075, b]]) poly(g, col, [[x(0), H * (.72 + o)], [x(.14), H * (.66 + o)], [x(.3), H * (.5 + o)], [x(.5), H * (.36 + o)], [x(.5), H], [x(0), H]]); }
    if (id === 2) for (let i = 0; i < 14; i++) for (let j = 0; j < 9; j++) { const r = Math.abs(Math.sin(i * 12.9 + j * 78.2)) % 1, X = q => x((i + q - (j % 2) * .5) / 26), Y = q => H * (j + q) / 9; g.globalAlpha = .35 + r * .65; poly(g, r > .82 ? d : r > .4 ? a : b, [[X(0), Y(1)], [X(.5), Y(0)], [X(1), Y(1)]]); g.globalAlpha = 1; }
    if (id === 3) { g.strokeStyle = a; for (let i = 0; i < 9; i++) { g.lineWidth = i === 4 ? 16 : 6; g.strokeStyle = i === 4 ? d : a; g.beginPath(); for (let q = 0; q <= 50; q++) g.lineTo(x(q / 100), H * (.06 + i * .032 + .045 * Math.sin(q * .16 + i * .35))); g.stroke(); } poly(g, a, [[x(0), H * .82], [x(.2), H * .74], [x(.5), H * .70], [x(.5), H], [x(0), H]]); }
    if (id === 4) { for (let i = 0; i < 26; i++) for (let j = 0; j < 14; j++) { g.fillStyle = a; g.beginPath(); g.arc(x((i + (j % 2) * .5) / 52), H * j / 26, Math.max(0, W * .0098 * (1.15 - j / 13)), 0, 7); g.fill(); } poly(g, a, [[x(0), H * .80], [x(.2), H * .72], [x(.34), H * .78], [x(.5), H * .64], [x(.5), H], [x(0), H]]); g.strokeStyle = d; g.lineWidth = 9; g.beginPath(); for (const [q, y] of [[0, .775], [.2, .695], [.34, .755], [.5, .615]]) g.lineTo(x(q), H * y); g.stroke(); }
    if (id === 5) { poly(g, b, [[x(0), 0], [x(.035), 0], [x(.05), H * .3], [x(0), H * .3]]); poly(g, d, [[x(.042), 0], [x(.048), 0], [x(.064), H * .3], [x(.057), H * .3]]); poly(g, b, [[x(0), H * .80], [x(.5), H * .66], [x(.5), H], [x(0), H]]); g.strokeStyle = d; g.lineWidth = 7; g.beginPath(); g.moveTo(x(0), H * .775); g.lineTo(x(.5), H * .635); g.stroke(); }
    const ink = [b, c, '#ffffff', d, '#ffffff', b][id]; g.save(); g.translate(x(.345), H * .47); g.scale(.82, 1); word(g, num, font, 105, ink); g.restore();
    g.save(); g.translate(x(.15), H * .735); g.scale(.85, 1); word(g, big[0], big[1], 30, [c, '#ffffff', '#ffffff', b, '#ffffff', c][id], null, 300); g.restore(); }
  t.needsUpdate = true;
  { const { g, t, c: k } = vis, W = k.width, H = k.height, q = g.createLinearGradient(0, 0, W, H); [[['#131a30', '#3a2f86', '#9a4a78', '#1a1430'], ['#1a1210', '#8c4a14', '#c98a2c', '#2a1408'], ['#061326', '#0f5a8c', '#2fb0c0', '#0a1830'], ['#0a1412', '#0c6b62', '#8fae3a', '#0a1512'], ['#120a24', '#5a2a9c', '#38b6d8', '#1a0d30'], ['#17130a', '#7a5a1c', '#d8b050', '#1c1508']][id]].forEach(cs => cs.forEach((col, i) => q.addColorStop([0, .35, .62, 1][i], col)));
    g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = b; g.fillRect(0, 0, W, H * .23); g.fillStyle = d; g.fillRect(0, H * .23, W, H * .022); g.save(); g.translate(W / 2, H * .125); word(g, big[0], big[1], 40, id === 1 ? '#ffffff' : id === 5 ? a : c); g.restore(); t.needsUpdate = true; }
}
function suit({ suit: base, a, b, d, id, small }, { g, t, c: k }) { // u runs along a limb, v around it
  const W = k.width, H = k.height; g.fillStyle = base; g.fillRect(0, 0, W, H);
  g.fillStyle = id === 1 ? b : a; g.fillRect(0, H * .66, W, H * .10); g.fillRect(0, H * .24, W, H * .10); g.fillStyle = d; g.fillRect(0, H * .775, W, H * .018); g.fillRect(0, H * .207, W, H * .018);
  for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * W, Math.random() * H, 5, 1.5); }
  g.strokeStyle = 'rgba(0,0,0,.28)'; g.setLineDash([5, 4]); for (const v of [.655, .765, .235, .345]) { g.beginPath(); g.moveTo(0, H * v); g.lineTo(W, H * v); g.stroke(); } g.setLineDash([]); t.needsUpdate = true;
}
export function tyres({ g, t, c: k }, kind = 'M') { const col = { S: '#ff3a34', M: '#ffd21f', H: '#f3f5f6' }[kind], label = { S: 'SOFT  18', M: 'MEDIUM  18', H: 'HARD  18' }[kind]; // u around the tyre, v from rim to tread
  const W = k.width, H = k.height; g.clearRect(0, 0, W, H);
  for (const o of [0, .5]) { g.fillStyle = col; g.fillRect(W * (o + .015), H * .10, W * .47, H * .09); g.save(); g.translate(W * (o + .16), H * .58); word(g, 'TORVANE', 'race', 62, col); g.restore(); g.save(); g.translate(W * (o + .36), H * .58); word(g, label, 'sans', 34, '#e9e9e9'); g.restore(); }
  t.needsUpdate = true;
}
