// The teams' cars. Each has its own artwork (a 3D shader design, so graphics flow unbroken
// across nose, sidepods, engine cover and wings) and its own invented sponsors.
import * as THREE from 'three';
const X0 = -2.75, X1 = 3.0, YT = 1.15, S = 600; // decal sheets: metres covered, pixels per metre
export const FONTS = ['800 40px "Saira Condensed"', '40px "Michroma"', '40px "Racing Sans One"', '800 40px "Exo 2"', '40px "Audiowide"'];
const F = { sans: '800 #px "Saira Condensed"', wide: '#px "Michroma"', race: '#px "Racing Sans One"', exo: 'italic 800 #px "Exo 2"', tech: '#px "Audiowide"' };

import { TEAMS } from './teams.js?v=b854323c';
export { TEAMS };

// ---------- decal sheets
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return { c, t, g: c.getContext('2d') }; };
let sheets;
function mark(g, kind, r) { // simple sponsor symbols, drawn around 0,0
  g.beginPath();
  if (kind === 'sun') { for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.fillRect(r * .62, -r * .11, r * .38, r * .22); g.restore(); } g.arc(0, 0, r * .46, 0, 7); g.fill(); }
  if (kind === 'ring') { g.lineWidth = r * .3; g.arc(0, 0, r * .8, .5, 5.4); g.stroke(); g.beginPath(); g.arc(0, 0, r * .26, 0, 7); g.fill(); }
  if (kind === 'hex') { for (const [q, w] of [[1, 1], [.55, 0]]) { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * Math.PI / 3 + .52) * r * q, Math.sin(i * Math.PI / 3 + .52) * r * q); g.closePath(); if (w) { g.lineWidth = r * .22; g.stroke(); } else g.fill(); } }
  if (kind === 'tri') { for (const o of [-.5, .15]) { g.beginPath(); g.moveTo(r * o - r * .4, r * .8); g.lineTo(r * o + r * .25, -r * .8); g.lineTo(r * o + r * .6, -r * .8); g.lineTo(r * o - r * .05, r * .8); g.fill(); } }
  if (kind === 'drop') { g.moveTo(0, -r); g.bezierCurveTo(r * .3, -r * .4, r * .75, 0, r * .62, r * .45); g.bezierCurveTo(r * .5, r * 1.05, -r * .5, r * 1.05, -r * .62, r * .45); g.bezierCurveTo(-r * .75, 0, -r * .3, -r * .4, 0, -r); g.fill(); }
  if (kind === 'dots') for (let i = 0; i < 9; i++) { g.beginPath(); g.arc((i % 3 - 1) * r * .68, (Math.floor(i / 3) - 1) * r * .68, r * [.12, .19, .27][(i % 3 + Math.floor(i / 3)) >> 1 > 2 ? 2 : (i % 3 + Math.floor(i / 3)) >> 1], 0, 7); g.fill(); }
  if (kind === 'bars') for (const [i, h] of [[0, .5], [1, 1], [2, 1.5], [3, 2]]) g.fillRect(-r * .9 + i * r * .48, r - r * h, r * .32, r * h);
  if (kind === 'wing') for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-r + i * r * .25, -r * .7 + i * r * .55); g.lineTo(r, -r * .7 + i * r * .55); g.lineTo(r * .7 - i * r * .1, -r * .35 + i * r * .55); g.lineTo(-r * .7 + i * r * .25, -r * .35 + i * r * .55); g.fill(); }
  if (kind === 'bolt') { g.moveTo(r * .35, -r); g.lineTo(-r * .6, r * .15); g.lineTo(-r * .05, r * .15); g.lineTo(-r * .35, r); g.lineTo(r * .6, -r * .2); g.lineTo(r * .05, -r * .2); g.fill(); }
}
export function word(g, s, font, h, col, kind, maxW) { if (!s) return; // centred on 0,0; h is the cap height in pixels
  g.font = F[font].replace('#', Math.round(h * 1.4)); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = g.strokeStyle = col;
  const w = g.measureText(s).width, m = kind ? h * 1.45 : 0, k = maxW ? Math.min(1, maxW / (w + m)) : 1; g.save(); g.scale(k, k); g.translate(-(w + m) / 2, 0);
  if (kind) { g.save(); g.translate(h * .5, 0); mark(g, kind, h * .56); g.restore(); } g.fillText(s, m, h * .5); g.restore();
}
function drawSheets(t) {
  const W = (X1 - X0) * S; sheets ??= { R: mk(W, YT * S), L: mk(W, YT * S), T: mk(W, 2 * S), U: mk(W, 2 * S) };
  for (const k in sheets) sheets[k].g.clearRect(0, 0, W, 2 * S);
  const side = (x, y, f, rot = 0) => { for (const k of 'RL') { const g = sheets[k].g; g.save(); g.translate((k === 'R' ? x - X0 : X1 - x) * S, (YT - y) * S); g.rotate(k === 'R' ? -rot : rot); f(g, c => t.split && k === 'L' && c === '#ffffff' ? '#0c0d0f' : c); g.restore(); } };
  const top = (k, x, z, rot, f) => { const g = sheets[k].g; g.save(); g.translate((x - X0) * S, (z + 1) * S); g.rotate(rot); f(g); g.restore(); };
  const [b, p] = [t.big, t.pod], m = v => v * S;
  side(-.945, .700, (g, I) => word(g, b[0], b[1], m(.084), I(b[2]), b[3], m(.56)), .08);
  side(-.36, .452, (g, I) => word(g, p[0], p[1], m(.100), I(p[2]), p[3], m(.80)), -.03);
  side(1.10, .515, (g, I) => word(g, t.small[0], 'sans', m(.056), I(t.ink1), null, m(.42)), -.10);
  side(-1.86, .715, (g, I) => word(g, t.num, t.font, m(.105), t.finCol), .12);
  side(-2.36, .800, (g, I) => word(g, t.small[1], 'sans', m(.062), I(t.ink2), t.marks[1], m(.38)));
  side(-2.36, .680, (g, I) => word(g, t.small[0], 'exo', m(.036), I(t.ink2), null, m(.30)));
  side(2.355, .252, (g, I) => word(g, t.small[2], 'sans', m(.036), I(t.ink2), null, m(.30)));
  top('T', 1.80, 0, -Math.PI / 2, g => word(g, t.num, t.font, m(.135), t.numCol));                    // nose number, read from the front
  if (![1, 5, 10].includes(t.id)) top('T', 1.42, 0, -Math.PI / 2, g => word(g, t.small[0], 'sans', m(.045), t.ink1, null, m(.26)));
  for (const z of [.50, -.50]) { top('T', -.05, z, -Math.PI / 2, g => word(g, p[0], p[1], m(.055), t.id === 1 ? t.c : t.split && z < 0 ? '#0c0d0f' : p[2], null, m(.34)));
    top('T', 2.50, z, -Math.PI / 2, g => word(g, t.wing[0], b[1], m(.060), t.wing[1], null, m(.52))); }
  top('T', -2.475, 0, -Math.PI / 2, g => word(g, t.wing[0], b[1], m(.085), t.wing[2], b[3], m(.86)));
  top('U', -2.475, 0, Math.PI / 2, g => { g.scale(1, -1); word(g, t.wing[0], b[1], m(.085), t.wing[2], b[3], m(.86)); });   // underside, read from behind
  // smaller partners along the lower edge of the sidepod, the nose flank and the engine cover
  t.small.forEach((s, i) => side(.02 - i * .37, .318, g => word(g, s, ['sans', 'exo', 'wide'][i], m(.030), LOW, null, m(.29)), -.02)); side(1.72, .440, (g, I) => word(g, t.small[1], 'sans', m(.034), I(t.ink1), null, m(.24)), -.09); side(-1.42, .560, (g, I) => word(g, t.small[2], 'exo', m(.040), I(t.ink2), null, m(.26)), .06); side(.52, .600, (g, I) => word(g, p[0], p[1], m(.034), I(t.ink1), null, m(.26)), -.04);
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
 }else if(id==6){ // Aldera: deep red, a white blade behind the driver, black lower edge and a yellow hairline
  c=A;float s=-(p.x+.50)-(p.y-.45)*.75;float up=e(p.y-.42+.05*sin(p.x*2.));c=mix(c,B,e(s)*e(.80-s)*up);c=mix(c,C,band(s,-.035,.010)*up);c=mix(c,D,band(s,.835,.009)*up);
  float nz=p.x-1.55;c=mix(c,B,band(az,.0,.020)*e(nz)*e(n.y-.4)*e(2.45-p.x));float t=p.x-2.42+az*az*7.;c=mix(c,B,e(t+.022));c=mix(c,C,e(t));
  float w=p.y-(.300+.05*smoothstep(1.4,-1.,p.x));c=mix(c,D,band(w,.0,.0045)*e(1.6-p.x));
  if(p.x<-2.05&&p.y>.55){c=A;c=mix(c,C,e(-.62*1.-p.x-1.98+(p.y-.7)*.3));}
  if(p.x>2.05&&p.y<.34&&az>.12){float k=p.x+az*.30;c=mix(A,C,e(k-2.74));c=mix(c,B,band(k,2.72,.010));}
 }else if(id==7){ // Nordlys: flat midnight blue, a red blade over a yellow disc, yellow nose tip
  c=A;c=mix(c,A*.72,e(.42-p.y+.05*p.x));vec2 q=vec2(p.x+1.38,p.y-.70);float disc=e(.150-length(q));c=mix(c,D,disc*step(.02,az));
  float s=(p.y-.70)+(p.x+1.30)*.34;float th=.052*smoothstep(-2.05,-1.1,p.x)*smoothstep(-.52,-.95,p.x);c=mix(c,B,band(s,-.10,max(th,.0001))*step(.02,az)*step(th,1.)*e(th-.003));
  float r=(p.y-.355)-.020*sin(p.x*3.);c=mix(c,B,band(r,.0,.013)*e(1.15-p.x)*e(p.x+1.75));c=mix(c,D,band(r,-.024,.005)*e(1.05-p.x)*e(p.x+1.65));
  float t=p.x-2.20+az*1.5;c=mix(c,B,e(t+.17)*e(n.y-.1));c=mix(c,D,e(t));
  if(p.x<-2.05&&p.y>.55){c=A;c=mix(c,B,e(.665-p.y));c=mix(c,D,band(p.y,.665,.006));}
  if(p.x>2.05&&p.y<.34&&az>.12){float k=p.x+az*.45;c=mix(A,B,e(k-2.80));c=mix(c,D,band(k,2.79,.009));}
 }else if(id==8){ // Dalton: white front, black tail, cut by red and white slashes
  float s=-(p.x+.42)-(p.y-.45)*1.05;c=mix(A,B,e(s));c=mix(c,D,band(s,-.085,.040));c=mix(c,B,band(s,-.165,.018));c=mix(c,D,band(s,-.215,.008));c=mix(c,D,band(s,.98,.03));
  float t=p.x-2.05+az*1.7;c=mix(c,B,e(t));c=mix(c,D,band(t,-.045,.022));c=mix(c,D,e(.018-az)*e(p.x-1.0)*e(1.45-p.x)*e(n.y-.6));
  if(p.x<-2.05&&p.y>.55){c=B;c=mix(c,D,e(.668-p.y));}
  if(p.x>2.05&&p.y<.34&&az>.12){float k=p.x-az*.40;c=mix(A,B,e(k-2.24));c=mix(c,D,band(k,2.23,.012));}
 }else if(id==9){ // Kessler: bare titanium in front, a red block, then black, all on one hard angle
  float s=-(p.x-.02)-(p.y-.45)*.62;c=A*(1.-.05*step(.5,fract((p.y+az*.4)*46.)));c=mix(c,D,e(s));c=mix(c,D*.80,e(s)*step(.5,fract((p.x-p.y*1.6)*13.))*.5);c=mix(c,B,e(s-.50));c=mix(c,C,band(s,-.03,.008));
  float t=p.x-2.30;c=mix(c,B,e(t-.0));c=mix(c,D,band(t,-.03,.018));
  if(p.x<-2.05&&p.y>.55){c=B;c=mix(c,D,e(p.y-.86));}
  if(p.x>2.05&&p.y<.34&&az>.12){c=mix(B,A,e(.62-az));c=mix(c,D,band(az,.63,.014));}
 }else if(id==10){ // Monarch: one side black, the other white, meeting in squares along the spine
  float sd=p.z;vec2 q=vec2(p.x*9.,p.z*30.);float ck=step(.5,h(floor(q)));float edge=clamp(sd*9.+.5,0.,1.);float on=step(1.-edge,ck*.98+.01);float hard=e(sd);on=abs(sd)>.075?hard:on;c=mix(B,A,on);
  float s=-(p.x+.95)-(p.y-.6)*.8;c=mix(c,D,band(s,.0,.012)*step(.02,az));c=mix(c,D,band(s,.035,.005)*step(.02,az));float t=p.x-2.32;c=mix(c,D,band(t,.0,.012));
  if(p.x<-2.05&&p.y>.55)c=A;
  if(p.x>2.05&&p.y<.34&&az>.12){c=mix(B,A,hard);c=mix(c,D,band(az,.80,.008));}
 }else{ // Mako: brushed silver that breaks into black needles towards the tail, with teal streamlines
  float g=smoothstep(-.75,1.25,p.x-(p.y-.45)*.9);float st=fract((p.y*1.25+az*.55+p.x*.10)*17.);c=mix(B,A*(.93+.07*step(.5,fract(st*3.))),e(g*1.12-.06-st));
  for(int i=0;i<3;i++){float f=float(i);float l=(p.y-(.355+.075*f))-(.045+.02*f)*sin(p.x*1.35+.8+f*.35);float th=.0085*smoothstep(1.35-.3*f,.2,p.x)*smoothstep(-2.0,-1.4+.2*f,p.x);if(th>.0005)c=mix(c,D,band(l,.0,th));}
  float quiet=e(.080-abs(p.y-.452))*e(.10-p.x)*e(p.x+.92)*step(.3,az);c=mix(c,B,quiet);float q2=e(.078-abs(p.y-.69+(p.x+1.02)*.10))*e(.42-abs(p.x+1.02))*e(.4-az);c=mix(c,B,q2);
  float t=p.x-2.24+az*1.2;c=mix(c,D,band(t,.0,.010));c=mix(c,A*1.08,e(t-.01));
  if(p.x<-2.05&&p.y>.55){c=B;c=mix(c,D,e(p.y-.905));}
  if(p.x>2.05&&p.y<.34&&az>.12){float k=p.x+az*.35;c=mix(A,B,e(k-2.62));c=mix(c,D,band(k,2.61,.010));}
 }
 return c;}
vec4 tx(sampler2D s,vec2 u){return (u.x<0.||u.x>1.||u.y<0.||u.y>1.)?vec4(0.):texture2D(s,u);}
void main(){vec3 c=art();if(p.x<1.55&&p.x>-2.0){float low=.345+.030*sin(p.x*1.9+.5)-.10*smoothstep(.4,1.5,p.x)+.10*smoothstep(-1.1,-2.,p.x);vec2 tw=vec2(p.x*.7+p.y*.7+p.z*.5,p.x*.7-p.y*.7-p.z*.5)*150.;float wv=.5+.5*sin(tw.x)*sin(tw.y);vec3 cf=vec3(.055,.058,.064)+.030*wv;c=mix(c,D,e(low+.010-p.y)*((id==0||id==10||id==7)?0.:1.));c=mix(c,cf,e(low-p.y));}float x=(p.x+2.75)/5.75;vec3 m=normalize(n);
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
  M.main.color.set(team.a); M.main.roughness = team.rough; M.main.clearcoat = team.coat; M.accent.color.set(team.d); M.glove.color.set(team.glove); M.belt.color.set(team.id === 1 || team.id === 10 ? team.c : team.d);
  helmet(team, cv.helmet, cv.visor); M.suit.color.set(team.suit); M.suit.userData.tint?.a.value.set(team.glove); M.suit.userData.tint?.b.value.set(team.d); tyres(cv.side);
}
const poly = (g, col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.fill(); };
const lum = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .6 + (n & 255) * .1) / 255; }, inkOn = (bg, ...cs) => cs.sort((p, q) => Math.abs(lum(q) - lum(bg)) - Math.abs(lum(p) - lum(bg)))[0];
function helmet({ a, b, c, d, id: art, num, big, font }, { g, t, c: k }, vis) { // sheet centre is the face
  const id = [0, 1, 2, 3, 4, 5, 1, 5, 0, 3, 2][art], base = [a, a, b, b, b, a][id], W = k.width, H = k.height; if (art === 6) [b, c] = ['#ffffff', '#141014']; g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (const m of [1, -1]) { const x = q => W * (.5 + m * q);
    if (id === 0) { for (let i = 0; i < 7; i++) poly(g, i % 2 ? d : b, [[x(i * .075), 0], [x(i * .075 + .04), 0], [x(i * .075 + .13), H * .30], [x(i * .075 + .10), H * .30]]); poly(g, b, [[x(0), H * .80], [x(.15), H * .70], [x(.5), H * .58], [x(.5), H], [x(0), H]]); }
    if (id === 1) { poly(g, b, [[x(0), 0], [x(.05), 0], [x(.06), H * .3], [x(0), H * .3]]); for (const [o, col] of [[0, c], [.05, d], [.075, b]]) poly(g, col, [[x(0), H * (.72 + o)], [x(.14), H * (.66 + o)], [x(.3), H * (.5 + o)], [x(.5), H * (.36 + o)], [x(.5), H], [x(0), H]]); }
    if (id === 2) for (let i = 0; i < 14; i++) for (let j = 0; j < 9; j++) { const r = Math.abs(Math.sin(i * 12.9 + j * 78.2)) % 1, X = q => x((i + q - (j % 2) * .5) / 26), Y = q => H * (j + q) / 9; g.globalAlpha = .35 + r * .65; poly(g, r > .82 ? d : r > .4 ? a : b, [[X(0), Y(1)], [X(.5), Y(0)], [X(1), Y(1)]]); g.globalAlpha = 1; }
    if (id === 3) { g.strokeStyle = a; for (let i = 0; i < 9; i++) { g.lineWidth = i === 4 ? 16 : 6; g.strokeStyle = i === 4 ? d : a; g.beginPath(); for (let q = 0; q <= 50; q++) g.lineTo(x(q / 100), H * (.06 + i * .032 + .045 * Math.sin(q * .16 + i * .35))); g.stroke(); } poly(g, a, [[x(0), H * .82], [x(.2), H * .74], [x(.5), H * .70], [x(.5), H], [x(0), H]]); }
    if (id === 4) { for (let i = 0; i < 26; i++) for (let j = 0; j < 14; j++) { g.fillStyle = a; g.beginPath(); g.arc(x((i + (j % 2) * .5) / 52), H * j / 26, Math.max(0, W * .0098 * (1.15 - j / 13)), 0, 7); g.fill(); } poly(g, a, [[x(0), H * .80], [x(.2), H * .72], [x(.34), H * .78], [x(.5), H * .64], [x(.5), H], [x(0), H]]); g.strokeStyle = d; g.lineWidth = 9; g.beginPath(); for (const [q, y] of [[0, .775], [.2, .695], [.34, .755], [.5, .615]]) g.lineTo(x(q), H * y); g.stroke(); }
    if (id === 5) { poly(g, b, [[x(0), 0], [x(.035), 0], [x(.05), H * .3], [x(0), H * .3]]); poly(g, d, [[x(.042), 0], [x(.048), 0], [x(.064), H * .3], [x(.057), H * .3]]); poly(g, b, [[x(0), H * .80], [x(.5), H * .66], [x(.5), H], [x(0), H]]); g.strokeStyle = d; g.lineWidth = 7; g.beginPath(); g.moveTo(x(0), H * .775); g.lineTo(x(.5), H * .635); g.stroke(); }
    const ink = inkOn(base, b, c, d, a); g.save(); g.translate(x(.345), H * .47); g.scale(.82, 1); word(g, num, font, 105, ink); g.restore();
    g.save(); g.translate(x(.15), H * .735); g.scale(.85, 1); word(g, big[0], big[1], 30, inkOn([b, b, a, a, a, b][id], '#ffffff', '#101216', c), null, 300); g.restore(); }
  t.needsUpdate = true;
  { const { g, t, c: k } = vis, W = k.width, H = k.height, q = g.createLinearGradient(0, 0, W, H); [[['#131a30', '#3a2f86', '#9a4a78', '#1a1430'], ['#1a1210', '#8c4a14', '#c98a2c', '#2a1408'], ['#061326', '#0f5a8c', '#2fb0c0', '#0a1830'], ['#0a1412', '#0c6b62', '#8fae3a', '#0a1512'], ['#120a24', '#5a2a9c', '#38b6d8', '#1a0d30'], ['#17130a', '#7a5a1c', '#d8b050', '#1c1508']][id]].forEach(cs => cs.forEach((col, i) => q.addColorStop([0, .35, .62, 1][i], col)));
    g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = b; g.fillRect(0, 0, W, H * .23); g.fillStyle = d; g.fillRect(0, H * .23, W, H * .022); g.save(); g.translate(W / 2, H * .125); word(g, big[0], big[1], 40, inkOn(b, '#ffffff', '#101216')); g.restore(); t.needsUpdate = true; }
}
let shod = 'M'; // a repaint keeps the tyres that are on
export function tyres({ g, t, c: k }, kind = shod) { shod = kind; const col = { S: '#ff3a34', M: '#ffd21f', H: '#f3f5f6', I: '#35c45a', W: '#3d8bff' }[kind], label = { S: 'SOFT  18', M: 'MEDIUM  18', H: 'HARD  18', I: 'INTER  18', W: 'WET  18' }[kind]; // u around the tyre, v from rim to tread
  const W = k.width, H = k.height; g.clearRect(0, 0, W, H);
  for (const o of [0, .5]) { g.fillStyle = col; g.fillRect(W * (o + .065), H * .10, W * .37, H * .09); g.save(); g.translate(W * (o + .16), H * .58); word(g, 'TORVANE', 'race', 62, col); g.restore(); g.save(); g.translate(W * (o + .36), H * .58); word(g, label, 'sans', 34, '#e9e9e9'); g.restore(); }
  t.needsUpdate = true;
}
