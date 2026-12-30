// The look: one lighting model for everything, a shadowed moon, light shafts marched through fog,
// light bleeding through skin and leaves, bloom, soft focus and grading.
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), COL = c => new THREE.Color(c), NL = 8;
const G = {
  uTime: { value: 0 }, uCam: { value: V3() }, uSunDir: { value: V3(-.34, .7, -.62).normalize() }, uSun: { value: COL('#fff') },
  uTop: { value: COL('#000') }, uHor: { value: COL('#000') }, uAmbU: { value: COL('#000') }, uAmbD: { value: COL('#000') }, uFog: { value: .02 }, uMist: { value: V3(0, 6, 1) },
  uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uStars: { value: 1 }, uMoon: { value: 1 },
  uLP: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -999, 0, 1)) }, uLC: { value: Array.from({ length: NL }, () => V3()) },
  uSpotP: { value: V3() }, uSpotD: { value: V3(0, -1, 0) }, uSpotC: { value: V3() }, uSpotA: { value: .95 },
  uPush: { value: [V3(0, -99, 0), V3(0, -99, 0)] }, uBloomR: { value: 0 }, uBloomO: { value: V3() }, uVein: { value: 0 }, uWind: { value: 1 }, uFar0: { value: 17 }, uLow: { value: 0 },
  uMaps: { value: null }, uWet: { value: 0 }, uClip: { value: -999 }, uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefK: { value: 0 },
  uOc: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, -999, 0, 1)) }, uOcH: { value: [1, 1, 1] }, uSea: { value: -999 }, uSnow: { value: new THREE.Vector2(0, 6) }, uAlp: { value: 0 }, uShade: { value: 0 }, uClouds: { value: null },
};

const GLSL = {
  noise: `
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }`,
  sky: `
uniform vec3 uTop,uHor,uSunDir,uSun; uniform float uStars,uMoon,uLow;
vec3 moonDir(){ return normalize(vec3(-.26+.42*uLow,.36-.225*uLow,-.9)); }
vec3 skyCol(vec3 d){
  float h=clamp(d.y*2.3+.16,0.,1.); vec3 c=mix(uHor,uTop,pow(h,.62));
  float m=max(dot(d,moonDir()),0.);
  return c+uSun*uMoon*(pow(m,26.)*.055+pow(m,6.)*.03)+uSun*uLow*(pow(m,60.)*.16+pow(m,9.)*.05);
}`,
  shadow: `
uniform sampler2D uShadow; uniform mat4 uShadowM;
float shadowTap(vec3 s){ return step(s.z-.0012, texture2D(uShadow,s.xy).r); }
float sunlit(vec3 w,float r){
  vec3 s=(uShadowM*vec4(w,1.)).xyz; if(s.x<.002||s.x>.998||s.y<.002||s.y>.998||s.z>1.) return 1.;
  float k=0.; float a=h1(gl_FragCoord.xy)*6.283; vec2 e=vec2(cos(a),sin(a))*r;
  k+=shadowTap(s+vec3(e,0)); k+=shadowTap(s-vec3(e,0)); k+=shadowTap(s+vec3(-e.y,e.x,0)*.6); k+=shadowTap(s+vec3(e.y,-e.x,0)*.6); return k*.25;
}`,
  // light thrown up and down by moving water: two layers of ridges, each bent by the same slow noise
  water: `
float caustic(vec3 w){ vec2 p=w.xz*1.15+vec2(w.y*.55,w.y*.3), k=vec2(vn(p*.8+uTime*.35),vn(p*.8-uTime*.3+5.))*1.5; float a=1.-abs(2.*vn(p+k+uTime*.25)-1.), b=1.-abs(2.*vn(p*1.35-k-uTime*.2)-1.); return pow(a*b,4.)*2.6; }`,
  lights: `
#define NL ${NL}
uniform vec4 uLP[NL]; uniform vec3 uLC[NL]; uniform vec3 uSpotP,uSpotD,uSpotC; uniform float uSpotA;`,
};

const VERT = `
#include <common>
#include <skinning_pars_vertex>
uniform float uTime,uBloomR,uWind; uniform vec3 uPush[2],uBloomO; attribute vec2 _pbr;
varying vec3 vW,vN,vL,vO,vON; varying vec4 vC; varying vec2 vP;
#ifdef FUR
  varying float vH;
#endif
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #ifdef FUR
    // each copy of the skin stands a little further out, and leans back the way hair grows. The outermost is drawn first
    vH=1.-float(gl_InstanceID)/float(FUR); vec3 lie=vec3(.12*sin(uTime*2.1+position.z*1.7+position.y),-.55,-1.); lie-=normal*dot(lie,normal); transformed+=(normal*vH*.8+lie*vH*vH*.95)*color.a;
  #endif
  #include <skinning_vertex>
  mat4 M=modelMatrix; vC=color; vL=transformed; vO=position; vON=normal; vP=_pbr;
  #ifdef USE_INSTANCING
    M=modelMatrix*instanceMatrix;
  #endif
  #ifdef GROW
    { float d=distance(M[3].xyz,uBloomO); transformed*=smoothstep(0.,1.,clamp((uBloomR-d)/7.,0.,1.))*(1.+.15*sin(uTime*1.4+d)); }
  #endif
  vec4 w=M*vec4(transformed,1.);
  vN=normalize(mat3(M)*objectNormal);
  #ifdef USE_INSTANCING_COLOR
    vC.rgb*=instanceColor;
  #endif
  #ifdef SWAY
    float hgt=length(w.xyz-M[3].xyz), k=min(hgt*hgt*.02,.55)*SWAY;
    float g=sin(uTime*.7+w.x*.12+w.z*.09)*.6+.4;
    w.x+=uWind*k*(g+.35*sin(uTime*2.3+w.x*1.3+w.z)); w.z+=uWind*k*.4*sin(uTime*1.9+w.x*.8+w.y); w.y+=.05*k*sin(uTime*3.1+w.x*4.+w.z*3.);
    #ifdef BEND
      for(int i=0;i<2;i++){ vec3 q=w.xyz-uPush[i]; float d=length(q*vec3(1.,.5,.8)); w.xyz+=vec3(sign(q.x),-.55,0.)*(1.-smoothstep(.2,1.15,d))*min(hgt,1.)*.5; }
    #endif
  #endif
  vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
}`;

const FRAG = `
precision highp float;
#ifndef PBR
  #define SHINY 0
#endif
#ifdef FUR
  varying float vH;
#endif
varying vec3 vW,vN,vL,vO,vON; varying vec4 vC; varying vec2 vP; uniform sampler2D uMaps; uniform float uWet,uClip;
uniform vec3 uCam,uAmbU,uAmbD,uMist,uTint,uFlash; uniform float uTime,uFog,uGlow,uVein,uFade,uFar0,uBloomR; uniform vec3 uBloomO; uniform vec4 uOc[3]; uniform float uOcH[3],uSea,uAlp,uShade; uniform vec2 uSnow;
${GLSL.noise}${GLSL.water}${GLSL.sky}${GLSL.shadow}${GLSL.lights}
// the material map, wrapped round the thing from three sides: red and green bend the surface, blue is how rough it is, alpha is where its light gets out
vec4 maps(vec3 p,vec3 n){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; return texture2D(uMaps,p.zy)*w.x+texture2D(uMaps,p.xz)*w.y+texture2D(uMaps,p.xy)*w.z; }
// one light on a real surface: Cook-Torrance with the GGX lobe
vec3 shine(vec3 N,vec3 V,vec3 L,vec3 F0,float a){ vec3 H=normalize(L+V); float nl=max(dot(N,L),0.), nv=max(dot(N,V),.06), nh=max(dot(N,H),0.), a2=a*a, d=nh*nh*(a2-1.)+1., k=a*.5; return (F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.))*min(a2/(3.1416*d*d),40.)*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k)); }
// does anybody stand between here and the lamp? Each of them is a capsule; the further off they are, the softer the edge
float lampShade(vec3 w,vec3 q,float d){ float k=1.; for(int j=0;j<3;j++){ vec4 o=uOc[j]; vec2 r=o.xz-w.xz; float t=clamp(dot(r,q.xz)/max(dot(q.xz,q.xz),1e-4),0.,d); vec3 p=w+q*t; float e=length(vec3(p.x-o.x,p.y-clamp(p.y,o.y,o.y+uOcH[j]),p.z-o.z)); k*=mix(1.,smoothstep(o.w*.5,o.w*1.2+t*.09,e),smoothstep(.05,.3,t)); } return k; }
void main(){
  if(vW.y<uClip) discard;
  vec3 V=uCam-vW; float dist=length(V); V/=dist; vec3 N=normalize(vN);
  #ifdef DOUBLE
    if(!gl_FrontFacing) N=-N;
  #endif
  vec3 alb=vC.rgb*uTint; float glow=vC.a*uGlow;
  #ifdef FUR
    { vec3 a=abs(normalize(vON)); vec2 q=a.x>a.y&&a.x>a.z?vO.zy*vec2(8.,19.):a.y>a.z?vO.zx*vec2(8.,19.):vO.yx*vec2(9.,19.); vec2 id=floor(q); float r=h1(id), tuft=vn(q*vec2(.35,.22)); vec2 o=fract(q)-.5-(vec2(h1(id+7.3),h1(id+13.7))-.5)*.5;
      if(vC.a<.01||length(o*vec2(.75,1.))>.62*(1.-vH/(.4+.4*r+.35*tuft))) discard; alb*=mix(vec3(.85),vec3(mix(.28,1.25,vH)*(.65+.7*r)),smoothstep(.03,.28,vC.a)); glow=0.; N=normalize(N+vec3(0.,h1(id+3.)-.5,r-.5)*.5); }
  #endif
  if(uFade<1.&&h1(gl_FragCoord.xy)>uFade) discard;
  #ifdef ROCK
    float gr=vn(vW.xy*2.1+vW.z*1.7)*.6+vn(vW.zy*6.3+vW.x*3.)*.4; alb*=.72+.56*gr; if(uBloomR>0.) alb=mix(alb,vec3(.05,.2,.045)*(.6+gr),smoothstep(0.,9.,uBloomR-distance(vW,uBloomO))*smoothstep(.45,.85,N.y)*step(vW.y,uBloomO.y+4.));
    #ifndef FAR
      { vec4 tx=maps(vO*.3,abs(N)); alb*=.78+.44*tx.b; N=normalize(N+vec3(tx.r-.5,0.,tx.g-.5)*.7); }
    #endif
    N=normalize(N+.35*(vec3(vn(vW.yz*3.+9.),vn(vW.xz*3.),vn(vW.xy*3.+4.))-.5));
  #endif
  #if defined(ROCK)||defined(LEAFY)
    // snow lies where the slope lets it, and only high enough up
    if(uSnow.x>.01){ float q=vn(vW.xz*.7)*.6+vn(vW.xz*2.9+vW.y)*.4; alb=mix(alb,vec3(.46,.52,.64),uSnow.x*smoothstep(.5,.74,N.y+(q-.5)*.5)*smoothstep(uSnow.y,uSnow.y+9.,vW.y+q*7.)); }
  #endif
  #ifdef PBR
    vec4 tx=maps(vO*MAPS,normalize(vON)); float metal=vP.x, rough=clamp(1.-vP.y*.9+(tx.b-.5)*.45,.12,1.); N=normalize(N+vec3(tx.rg-.5,tx.r-tx.g)*mix(.22,.4,metal)); glow*=mix(1.,.45+1.5*tx.a,.75);
  #else
    float metal=0., rough=.95;
  #endif
  float wet=uWet*(.35+.65*clamp(N.y,0.,1.)); rough=mix(rough,.2,wet*.85); alb*=1.-.38*wet; vec3 F0=mix(vec3(.04),alb*1.6+.05,metal);
  vec3 L=uSunDir; float nl=dot(N,L); vec3 c;
  #ifdef FAR
    float sh=.85;      // the lamps, the giant's beam and the fine shadows do not reach this far back
  #else
    #ifdef FUR
      vec3 sq=(uShadowM*vec4(vW+N*.12,1.)).xyz; float sh=shadowTap(sq);      // one look is enough for a hair
    #else
    float sh=sunlit(vW+N*.07,.0013);
    #endif
  #endif
  if(uShade>.01){ vec2 p=(vW.xz+vW.y*.5)*.045+vec2(uTime*.035,uTime*.012); p+=vn(p*2.)*.8; sh*=1.-uShade*smoothstep(.42,.68,vn(p)); }      // clouds go over
  c=alb*mix(uAmbD,uAmbU,.5+.5*N.y);
  if(uAlp>.01) c+=alb*vec3(1.5,.55,.42)*uAlp*smoothstep(7.,34.,vW.y)*pow(max(dot(N,vec3(.44,.26,.86)),0.),1.5);      // the last sun, still on the peaks when it has left the valley
  #ifndef FAR
  if(uSea>-900.&&vW.y-uSea<5.){ float q=vW.y-uSea; if(q<5.) c+=alb*(uSun*.55+uAmbU*.7)*caustic(vW)*(q<0.?1.:exp(-q*.75)*clamp(.75-.5*N.y,0.,1.))*smoothstep(2.6,1.4,vW.z); }
  #endif
  #ifdef SSS
    // light wraps round soft matter and reddens as it goes; what comes through depends on how thick the body is, read from the shadow map
    vec3 wrap=clamp((nl+vec3(.55,.32,.2))/(1.+vec3(.55,.32,.2)),0.,1.);
    vec3 s=(uShadowM*vec4(vW-N*.03,1.)).xyz; float thick=max(0.,s.z-texture2D(uShadow,s.xy).r)*SHADOWRANGE;
    vec3 through=exp(-thick*vec3(3.2,7.5,11.)*SSS)*clamp(.45-nl,0.,1.);
    float back=pow(clamp(dot(V,-normalize(L+N*.4)),0.,1.),3.);
    c+=alb*uSun*(wrap*mix(sh,1.,.12)+(through*(.9+2.6*back))*mix(vec3(1.,.62,.45),alb,.4)*1.6);
  #else
    c+=alb*uSun*max(nl,0.)*sh;
    #ifdef LEAFY
      float th=clamp(-nl,0.,1.)*.75+pow(clamp(dot(V,-L),0.,1.),4.)*1.6; c+=alb*vec3(1.05,1.25,.7)*uSun*th*sh;
    #endif
  #endif
  #ifdef METAL
    vec3 H=normalize(L+V); vec3 sp=mix(vec3(.6),alb*2.4,.7);
    c+=sp*uSun*pow(max(dot(N,H),0.),34.)*1.6*sh; vec3 R=reflect(-V,N); c+=sp*skyCol(R)*(.18+.6*pow(1.-max(dot(N,V),0.),4.));
  #endif
  #ifdef PBR
    #define SHINY 1
  #endif
  #ifndef FAR
  if(uWet>.02||SHINY==1){
    c*=1.-.5*metal; c+=shine(N,V,L,F0,rough*rough)*uSun*sh*1.4; vec3 R=reflect(-V,N); float fr=pow(1.-max(dot(N,V),0.),5.);
    c+=mix(skyCol(vec3(R.x,abs(R.y),R.z)),mix(uAmbD,uAmbU,.5+.5*R.y),rough)*(F0+(max(vec3(1.-rough),F0)-F0)*fr)*mix(.55,1.15,metal);
  }
  #endif
  float rim=pow(1.-clamp(dot(N,V),0.,1.),3.); c+=(alb*.6+.08)*uSun*rim*RIM*mix(.25,1.,sh)*(.35+.65*clamp(N.y+.4,0.,1.));
  #ifndef FAR
  for(int i=0;i<NL;i++){
    vec3 q=uLP[i].xyz-vW; float d=length(q), a=clamp(1.-d*d/(uLP[i].w*uLP[i].w),0.,1.); if(a<=0.) continue; a=a*a/(1.5+d*d*.3); q/=d;
    #if !defined(SSS)&&!defined(FUR)
      if(i<3) a*=lampShade(vW,q,d);
    #endif
    #ifdef SSS
      vec3 k=clamp((dot(N,q)+vec3(.8,.5,.35))/(1.+vec3(.8,.5,.35)),0.,1.);
    #elif defined(LEAFY)
      vec3 k=vec3(.45+.55*abs(dot(N,q)));
    #else
      vec3 k=vec3(max(dot(N,q),0.)*.88+.12);
    #endif
    c+=alb*uLC[i]*a*k*(1.-.5*metal); if(uWet>.02||SHINY==1) c+=shine(N,V,q,F0,rough*rough+.03)*uLC[i]*a*1.3;
    #ifdef METAL
      c+=mix(vec3(.4),alb*2.,.7)*uLC[i]*a*pow(max(dot(N,normalize(q+V)),0.),24.)*1.5;
    #endif
  }
  { vec3 q=vW-uSpotP; float d=length(q); q/=d; float a=smoothstep(uSpotA,uSpotA+.025,dot(q,uSpotD)); c+=(alb+.04)*uSpotC*a*(.35+.65*max(dot(N,-q),0.)); }
  #endif
  #ifdef VEIN
    glow*=smoothstep(0.,.08,uVein-vL.y/27.)*(1.6+.5*sin(vL.y*.9-uTime*3.));
  #endif
  c+=vC.rgb*uTint*glow*2.1+uFlash;
  // air: distance, plus mist lying in the low ground
  vec3 dir=-V; float f=1.-exp(-max(dist-uFar0,0.)*uFog); float low=exp(-max(vW.y-uMist.x,0.)/uMist.y)*uMist.z*smoothstep(uFar0-5.,uFar0+44.,dist)*.55;
  float air=clamp(f+low*(1.-f),0.,1.);
  c=mix(c,skyCol(normalize(vec3(dir.x,dir.y*.6+.02,dir.z))),air);
  gl_FragColor=vec4(c,1.);
}`;

// the maps themselves, worked out rather than photographed: hammered dents and scratches, worn patches, and the cracks the light comes through. They tile
function makeMaps() {
  const n = 256, H = new Float32Array(n * n), E = new Float32Array(n * n), R = new Float32Array(n * n), D = new Uint8Array(n * n * 4), h = (i, j, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const cell = (x, y, f, s) => { let a = 9, b = 9; const X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const p = (i + u + f) % f, q = (j + v + f) % f, d = Math.hypot(i + u + h(p, q, s) - X, j + v + h(p, q, s + 9) - Y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b]; }, val = (x, y, f, s) => { const X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, g = (p, q) => h((i + p) % f, (j + q) % f, s), a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, k = y * n + x, [d] = cell(u, v, 14, 1), [a, b] = cell(u, v, 7, 5), w = val(u, v, 6, 2) * .5 + val(u, v, 24, 3) * .3 + val(u, v, 64, 4) * .2; H[k] = Math.min(d, .6) * .9 + w * .7 + val(u, v, 128, 8) * .12; R[k] = Math.min(1, Math.max(0, w * 1.5 - .25)); E[k] = Math.max(0, 1 - (b - a) * 5) * (.6 + .4 * val(u, v, 12, 6)); }
  const at = (x, y) => H[((y + n) % n) * n + (x + n) % n]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = y * n + x; D.set([128 + (at(x - 1, y) - at(x + 1, y)) * 420, 128 + (at(x, y - 1) - at(x, y + 1)) * 420, R[k] * 255, E[k] * 255].map(q => Math.max(0, Math.min(255, q))), k * 4); }
  const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const mats = [];
// kinds: rock, leaf, flesh (subsurface), metal, plain
function paint(kind, o = {}) {
  const d = { RIM: '.5', SHADOWRANGE: '150.' };
  if (kind === 'rock') d.ROCK = 1;
  if (kind === 'leaf') Object.assign(d, { LEAFY: 1, DOUBLE: 1, SWAY: (o.sway ?? 1).toFixed(2) });
  if (kind === 'flesh') Object.assign(d, { SSS: (o.dense ?? 1).toFixed(2), DOUBLE: 1, RIM: (o.rim ?? 1.3).toFixed(2), PBR: 1, MAPS: (o.grain ?? 2.2).toFixed(2) });
  if (kind === 'metal') Object.assign(d, { METAL: 1, ROCK: 1, RIM: '.8' });
  if (kind === 'fur') Object.assign(d, { FUR: o.shells || 14, RIM: '1.60' });
  if (o.bend) d.BEND = 1; if (o.grow) d.GROW = 1; if (o.vein) d.VEIN = 1; if (o.far) d.FAR = 1;
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: d, vertexColors: true, side: d.DOUBLE ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { ...G, uTint: { value: COL(o.tint || '#fff') }, uGlow: { value: o.glow ?? 1 }, uFlash: { value: V3() }, uFade: { value: 1 } } });
  mats.push(m); return m;
}

const SKYV = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
const SKYF = `precision highp float; varying vec3 vD; uniform float uTime; uniform sampler2D uClouds; ${GLSL.noise}${GLSL.sky}
void main(){ vec3 d=normalize(vD), c=skyCol(d);
  vec3 md=moonDir(); float m=dot(d,md), disc=smoothstep(.99885-.0028*uLow,.9991-.0028*uLow,m);
  vec2 p=d.xy/max(.2,-d.z); float st=h1(floor(p*150.)); vec2 q=fract(p*150.)-.5;
  c+=vec3(.8,.9,1.)*smoothstep(.985,1.,st)*smoothstep(.32,.0,length(q))*(.6+.4*sin(uTime*2.+st*400.))*uStars*smoothstep(.02,.35,d.y)*(1.-disc)*1.6;
  c+=uSun*disc*uMoon*(1.5-.5*vn(d.xy*90.))*(1.4-.8*uLow);
  { vec2 u=vec2(d.x*.5,d.y)/max(.05,abs(d.z)); vec4 k=texture2D(uClouds,vec2(u.x+.5,clamp(u.y/.96,.003,.997))); float e=smoothstep(.0,.07,d.y)*smoothstep(.5,.4,abs(u.x)); c=c*(1.-k.a*e)+k.rgb*e; }
  gl_FragColor=vec4(c,1.); }`;

const FULLV = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
// clouds with a body: marched through a layer of noise that is bent by more noise, lit through their own thickness. Drawn small, a strip each frame
const CLOUDF = `precision highp float; varying vec2 vUv; uniform float uTime,uCover; ${GLSL.noise}${GLSL.sky}
float dens(vec3 p){ vec2 q=p.xz*.9+vec2(uTime*.012,0.); q+=vec2(vn(q*1.3+3.),vn(q*1.3+8.))*.75; float n=vn(q)*.52+vn(q*2.3+p.y*1.8)*.3+vn(q*5.1-p.y*3.+uTime*.02)*.18, h=clamp((p.y-1.)/.55,0.,1.); return clamp(n-(1.-uCover)-h*h*.22-(1.-smoothstep(0.,.18,h))*.12,0.,1.)*4.5; }
void main(){ vec3 d=normalize(vec3((vUv.x-.5)*2.,vUv.y*.96+.012,-1.)), md=normalize(moonDir()+vec3(0.,.25,0.)); float t0=1./(d.y+.05), dt=.62/(d.y+.05)/14., t=t0+dt*h1(gl_FragCoord.xy), T=1.; vec3 s=vec3(0.); if(t0<11.) for(int i=0;i<14;i++){ vec3 p=d*t; p.y+=t*.05; float k=dens(p); if(k>.01){ float sh=dens(p+md*.12)+dens(p+md*.3)*1.6, l=exp(-sh*.85), a=1.-exp(-k*dt*2.2); float m=max(dot(d,moonDir()),0.);
  vec3 c=uSun*(l*.42+pow(m,8.)*l*.9)+mix(uHor,uTop,.45)*(.42+.3*clamp((p.y-1.)*2.,0.,1.)); s+=c*a*T; T*=1.-a; if(T<.03) break; } t+=dt; }
  float f=smoothstep(11.,4.5,t0); gl_FragColor=vec4(s*f,(1.-T)*f); }`;
const VOLF = `precision highp float; varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uInv; uniform vec3 uCam; uniform float uTime,uDens,uFar0,uAsp,uTan; uniform vec3 uMist;
${GLSL.noise}${GLSL.sky}
uniform sampler2D uShadow; uniform mat4 uShadowM;
${GLSL.lights}
void main(){
  float z=texture2D(tDepth,vUv).r; vec4 e=uInv*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 end=e.xyz/e.w, rd=end-uCam; float T=length(rd); rd/=T; T=min(T,uFar0+56.);
  const int S=22; float t0=max(7.,uFar0-11.), dt=(T-t0)/float(S), t=t0+dt*fract(h1(gl_FragCoord.xy)+uTime*7.31); vec3 sum=vec3(0.);
  float g=.62, cs=dot(rd,uSunDir), ph=(1.-g*g)/pow(1.+g*g-2.*g*cs,1.5)*.25;
  if(dt>0.) for(int i=0;i<S;i++){ vec3 p=uCam+rd*t; vec3 s=(uShadowM*vec4(p,1.)).xyz;
    float lit=1.; if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.) lit=step(s.z-.002,texture2D(uShadow,s.xy).r);
    float n=vn(p.xy*.22+vec2(uTime*.09,-uTime*.03)+p.z*.13); float den=uDens*(.35+1.1*n)*(.4+uMist.z*exp(-max(p.y-uMist.x,0.)/uMist.y))*(p.z>1.5?smoothstep(-2.6,.6,p.y-uMist.x):1.);
    sum+=uSun*lit*ph*den*dt;
    vec3 q=p-uSpotP; float d=length(q); sum+=uSpotC*smoothstep(uSpotA-.004,uSpotA+.03,dot(q/d,uSpotD))*(.4+n)*dt*.0034;
    t+=dt; }
  // point lights scatter in closed form: no steps, no noise
  for(int i=0;i<NL;i++){ vec3 q=uCam-uLP[i].xyz; float b=dot(rd,q), c=1./sqrt(max(dot(q,q)-b*b,.02)); sum+=uLC[i]*c*(atan((T+b)*c)-atan(b*c))*.0065*(.5+uDens*14.)*smoothstep(uLP[i].w*1.15,0.,1./c); }
  // corners get less light: look round each point, and count what stands above its surface
  float ao=1.; if(z<1.&&T<uFar0+40.){ vec3 n=normalize(cross(dFdx(end),dFdy(end))); if(dot(n,rd)>0.) n=-n; float r=.9*uTan/length(end-uCam), o=0., a0=h1(gl_FragCoord.xy+3.)*6.283; for(int i=0;i<9;i++){ float a=a0+float(i)*2.4, q=r*(.12+.88*float(i)/9.); vec2 u=vUv+vec2(cos(a)*uAsp,sin(a))*q; vec4 s=uInv*vec4(u*2.-1.,texture2D(tDepth,u).r*2.-1.,1.); vec3 v=s.xyz/s.w-end; float l=dot(v,v); o+=max(dot(v,n)-.05,0.)/(l+.12)*smoothstep(4.,.6,l); } ao=clamp(1.-o*.34,0.,1.); }
  gl_FragColor=vec4(sum,ao); }`;
const BLURF = `precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
void main(){ vec4 c=texture2D(t,vUv)*.227; c+=(texture2D(t,vUv+d*1.385)+texture2D(t,vUv-d*1.385))*.316; c+=(texture2D(t,vUv+d*3.231)+texture2D(t,vUv-d*3.231))*.0703; gl_FragColor=c; }`;
const DOWNF = `precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 d; uniform float first;
void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2){ vec3 s=texture2D(t,vUv+vec2(x,y)*d).rgb; if(first>.5) s=min(s,vec3(14.)); c+=s; } gl_FragColor=vec4(c*.25,1.); }`;
const UPF = `precision highp float; varying vec2 vUv; uniform sampler2D t,b; uniform vec2 d; uniform float k;
void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=(texture2D(t,vUv+vec2(d.x,0.)).rgb+texture2D(t,vUv-vec2(d.x,0.)).rgb+texture2D(t,vUv+vec2(0.,d.y)).rgb+texture2D(t,vUv-vec2(0.,d.y)).rgb)*2.;
  c+=texture2D(t,vUv+d).rgb+texture2D(t,vUv-d).rgb+texture2D(t,vUv+vec2(d.x,-d.y)).rgb+texture2D(t,vUv+vec2(-d.x,d.y)).rgb; gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*k,1.); }`;
const FINALF = `precision highp float; varying vec2 vUv; uniform sampler2D tScene,tVol,tBloom,tSoft,tDepth; uniform float uFar0,uTime,uNear,uFar,uBloomK,uVig,uBlack,uSat; uniform vec3 uLift,uGain; uniform vec2 uPx; uniform float uLens;
${GLSL.noise}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  float z=texture2D(tDepth,vUv).r, dist=uNear*uFar/(uFar-z*(uFar-uNear));
  vec2 q=vUv-.5, ca=q*dot(q,q)*.011*uLens; vec3 c=vec3(texture2D(tScene,vUv+ca).r,texture2D(tScene,vUv).g,texture2D(tScene,vUv-ca).b);      // a real lens bends red and blue differently towards the edge
  vec4 vol=texture2D(tVol,vUv); c*=mix(mix(.35,1.,vol.a),1.,smoothstep(.7,1.8,max(c.r,c.g))); float soft=max(smoothstep(uFar0-4.,uFar0-10.,dist),smoothstep(uFar0+22.,uFar0+80.,dist)*.75); c=mix(c,texture2D(tSoft,vUv).rgb,soft);
  c+=vol.rgb; c+=texture2D(tBloom,vUv).rgb*uBloomK;
  { vec3 st=vec3(0.); for(int i=1;i<5;i++){ float o=float(i)*.026; st+=(max(texture2D(tBloom,vUv+vec2(o,0.)).rgb-1.6,0.)+max(texture2D(tBloom,vUv-vec2(o,0.)).rgb-1.6,0.))/float(i+1); } c+=st*vec3(.25,.55,1.)*.028*uLens; }      // and stretches the brightest lights sideways
  c*=1.-dot(q,q)*uVig;
  c=aces(c*1.12); c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.35); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uSat); c=c*uGain+uLift*(1.-c)*.5;
  c+=(h1(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022; gl_FragColor=vec4(c*uBlack,1.); }`;

const Gfx = {
  level: 0, seen: 0, late: 0, bad: 0, dens: .02, cover: .5, bloom: .1, vig: 1.1, black: 1, lift: V3(.02, .03, .06), gain: V3(1, 1, 1), sat: 1.12,
  init(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.autoClear = true; r.info.autoReset = false; r.shadowMap.enabled = false;
    G.uMaps.value = makeMaps(); this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.mir = new THREE.PerspectiveCamera(); this.mir.layers.set(1); this.mir.layers.enable(2); this.dark = [];
    this.cam = new THREE.PerspectiveCamera(32, 1, 1, 420);
    this.sun = new THREE.OrthographicCamera(-40, 40, 40, -40, 1, 151); this.sun.layers.set(1);
    this.shadowRT = new THREE.WebGLRenderTarget(1536, 1536, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.shadowRT.depthTexture = new THREE.DepthTexture(1536, 1536, THREE.UnsignedIntType); G.uShadow.value = this.shadowRT.depthTexture;
    this.depthMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', vertexShader: `#include <common>\n#include <skinning_pars_vertex>\nvoid main(){ vec3 objectNormal=vec3(0.);\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*w; }` });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), new THREE.ShaderMaterial({ vertexShader: SKYV, fragmentShader: SKYF, uniforms: G, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth })); sky.frustumCulled = false; sky.renderOrder = 5; sky.layers.enable(2); this.scene.add(sky);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    const P = (f, u) => new THREE.ShaderMaterial({ vertexShader: FULLV, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false }), U = v => ({ value: v });
    this.p = { vol: P(VOLF, { ...G, tDepth: U(null), uInv: U(new THREE.Matrix4()), uDens: U(.02), uAsp: U(1), uTan: U(1) }), cloud: P(CLOUDF, { ...G, uCover: U(.5) }), blur: P(BLURF, { t: U(null), d: U(new THREE.Vector2()) }), down: P(DOWNF, { t: U(null), d: U(new THREE.Vector2()), first: U(0) }),
      up: P(UPF, { t: U(null), b: U(null), d: U(new THREE.Vector2()), k: U(.85) }),
      final: P(FINALF, { tScene: U(null), tVol: U(null), tBloom: U(null), tSoft: U(null), tDepth: U(null), uTime: G.uTime, uFar0: G.uFar0, uNear: U(1), uFar: U(420), uBloomK: U(.1), uVig: U(1), uBlack: U(1), uSat: U(1), uLens: U(1), uLift: U(this.lift), uGain: U(this.gain), uPx: U(new THREE.Vector2()) }) };
    this.sky = new THREE.WebGLRenderTarget(768, 384, { type: THREE.HalfFloatType, depthBuffer: false }); G.uClouds.value = this.sky.texture; this.strip = 0;
    this.resize(); addEventListener('resize', () => this.resize());
  },
  resize() {
    const w = innerWidth, h = innerHeight, full = Math.sqrt(1920 * 1080 / (w * h)), own = devicePixelRatio, k = (Math.abs(own / full - 1) < .15 ? own : full) * [1, 1, 1, 1, .8, .67][this.level];      // always 1080p worth of pixels; when the window is about that size, exactly its own
    this.r.setPixelRatio(1); this.r.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    for (const t of this.rts || []) { t.depthTexture && t.depthTexture.dispose(); t.dispose(); }
    const W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)), rt = (d, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, W / d | 0), Math.max(1, H / d | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.main = rt(1, { depthBuffer: true, samples: this.level < 2 ? 4 : this.level < 3 ? 2 : 0 }); this.main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const v = 3 + Math.min(this.level, 2); this.v1 = rt(v); this.v2 = rt(v); this.d = [2, 4, 8, 16, 32, 64].map(n => rt(n)); this.u = [2, 4, 8, 16, 32].map(n => rt(n)); this.soft = rt(4); this.ref = this.level < 4 ? rt(this.level < 2 ? 2.5 : 4, { depthBuffer: true }) : null; G.uRef.value = this.ref && this.ref.texture;
    this.rts = [...this.ref ? [this.ref] : [], this.main, this.v1, this.v2, this.soft, ...this.d, ...this.u];
  },
  pass(m, out, set) { for (const k in set) { const v = m.uniforms[k].value; if (v && v.isVector2) v.fromArray(set[k]); else m.uniforms[k].value = set[k]; } this.quad.material = m; this.r.setRenderTarget(out); this.r.render(this.qs, this.qc); },
  // draw the whole world once behind the loading screen, so nothing is met for the first time in play
  warm() {
    const was = []; this.scene.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); this.render(V3()); this.r.getContext().finish();
    for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; }
  },
  render(focus) {
    const { r, scene, cam, sun, p } = this; r.info.reset();
    // the moon's view follows the camera, snapped to whole texels so shadows do not crawl
    const c = V3(focus.x + 1, focus.y + 3, focus.z - 6); sun.position.copy(c).addScaledVector(G.uSunDir.value, 75); sun.up.set(0, 1, 0); sun.lookAt(c); sun.updateMatrixWorld();
    const tx = 80 / 1536, right = V3().setFromMatrixColumn(sun.matrixWorld, 0), up = V3().setFromMatrixColumn(sun.matrixWorld, 1), a = sun.position.dot(right), b = sun.position.dot(up); sun.position.addScaledVector(right, Math.round(a / tx) * tx - a).addScaledVector(up, Math.round(b / tx) * tx - b); sun.updateMatrixWorld(); sun.matrixWorldInverse.copy(sun.matrixWorld).invert();
    G.uShadowM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(sun.projectionMatrix).multiply(sun.matrixWorldInverse);
    G.uCam.value.copy(cam.position); cam.updateMatrixWorld();
    this.sky.scissorTest = this.strip > 5; this.sky.scissor.set(this.strip % 6 * 128, 0, 128, 384); this.strip = (this.strip + 1) % 6 + 6; this.pass(p.cloud, this.sky, { uCover: this.cover });
    G.uShadow.value = null; scene.overrideMaterial = this.depthMat; r.setRenderTarget(this.shadowRT); r.render(scene, sun); scene.overrideMaterial = null; G.uShadow.value = this.shadowRT.depthTexture;
    scene.matrixWorldAutoUpdate = false; if (this.mirror !== null && this.ref) this.reflect(this.mirror); else G.uRefK.value = 0;
    r.setRenderTarget(this.main); r.render(scene, cam); scene.matrixWorldAutoUpdate = true;      // everything was placed for the shadow pass already
    const inv = p.vol.uniforms.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
    this.pass(p.vol, this.v1, { tDepth: this.main.depthTexture, uDens: this.dens, uAsp: 1 / cam.aspect, uTan: .5 / Math.tan(cam.fov * Math.PI / 360) });
    const w = this.v1.width, h = this.v1.height; for (const k of [1, 1.6]) { this.pass(p.blur, this.v2, { t: this.v1.texture, d: [k / w, 0] }); this.pass(p.blur, this.v1, { t: this.v2.texture, d: [0, k / h] }); }
    let src = this.main; this.d.forEach((t, i) => { this.pass(p.down, t, { t: src.texture, d: [.5 / t.width, .5 / t.height], first: i ? 0 : 1 }); src = t; });
    this.pass(p.blur, this.soft, { t: this.d[1].texture, d: [.8 / this.d[1].width, .8 / this.d[1].height] });
    for (let i = this.u.length - 1; i >= 0; i--) { this.pass(p.up, this.u[i], { t: src.texture, b: this.d[i].texture, d: [1 / src.width, 1 / src.height] }); src = this.u[i]; }
    this.pass(p.final, null, { tScene: this.main.texture, tVol: this.v1.texture, tBloom: src.texture, tSoft: this.soft.texture, tDepth: this.main.depthTexture, uBloomK: this.bloom, uVig: this.vig, uBlack: this.black, uSat: this.sat });
  },
  // still water: the near world drawn once more, small, from under the surface (y = its height)
  mirror: null,
  reflect(y) {
    const { r, scene, cam, mir } = this, f = V3(0, 0, -1).applyQuaternion(cam.quaternion), p = cam.position; mir.fov = cam.fov; mir.aspect = cam.aspect; mir.near = cam.near; mir.far = cam.far; mir.updateProjectionMatrix();
    mir.position.set(p.x, 2 * y - p.y, p.z); mir.up.set(0, -1, 0); mir.lookAt(p.x + f.x, 2 * y - p.y - f.y, p.z + f.z); mir.updateMatrixWorld(); G.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mir.projectionMatrix).multiply(mir.matrixWorldInverse);
    G.uCam.value.copy(mir.position); G.uClip.value = y + .01; G.uRef.value = null; for (const o of this.dark) { o.was = o.visible; o.visible = false; } r.setRenderTarget(this.ref); r.render(scene, mir); for (const o of this.dark) o.visible = o.was; G.uRef.value = this.ref.texture; G.uClip.value = -999; G.uCam.value.copy(cam.position); G.uRefK.value = 1;
  },
  // 60 fps comes first. Count frames that missed the beat; if there are too many, give up what is seen least:
  // softer light shafts, then edge smoothing, and only on a machine that still cannot keep up, some sharpness
  adapt(ms) {
    if (ms > 100) return; this.seen++; if (ms > 21) this.late++; if (this.seen < 150) return;
    this.bad = this.late > 9 ? this.bad + 1 : 0; const far = this.late > 60; if ((this.bad > 1 || far) && this.level < 5) { this.level = Math.min(5, this.level + 1 + far); this.bad = 0; this.resize(); } this.seen = this.late = 0;
  },
};

// soft round sparks: fireflies, dust, embers, spray. One draw call.
class Sparks {
  constructor(n) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 })); const g = this.g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('tone', new THREE.BufferAttribute(this.col, 4));
    this.o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 tone; varying vec3 vC; uniform float uH; void main(){ vC=tone.rgb; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=max(1.,tone.a*uH/-p.z); }`,
      fragmentShader: `precision mediump float; varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-d); gl_FragColor=vec4(vC*(a*a*a*1.6+smoothstep(.35,.0,d)),1.); }`, uniforms: { uH: { value: 1000 } } })); this.o.frustumCulled = false; this.o.renderOrder = 9;
  }
  add(x, y, z, o) { const p = this.p[this.i = (this.i + 1) % this.n]; Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, g: 0, drag: 1, life: 1, size: .1, c: SPARK.warm, wob: 0, to: null, tail: 0 }, o); p.max = p.life; return p; }
  burst(x, y, z, n, o) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random() * 2 - 1, v = (o.v ?? 3) * (.35 + Math.random() * .65), q = Math.sqrt(1 - e * e); this.add(x + (Math.random() - .5) * (o.r || 0), y + (Math.random() - .5) * (o.ry ?? o.r ?? 0), z + (Math.random() - .5) * (o.r || 0), { ...o, vx: Math.cos(a) * q * v + (o.bx || 0), vy: e * v + (o.up || 0), vz: Math.sin(a) * q * v * .6, life: (o.life ?? 1) * (.5 + Math.random() * .7), size: (o.size ?? .1) * (.5 + Math.random()) }); } }
  step(dt, t) {
    this.p.forEach((p, i) => {
      const a = i * 3, b = i * 4; if (p.life <= 0) { this.col[b + 3] = 0; this.col[b] = this.col[b + 1] = this.col[b + 2] = 0; return; } p.life -= dt;
      if (p.to) { const k = 1 - p.life / p.max, q = p.to(k); const s = Math.min(1, dt * (2 + k * 9)); p.x += (q.x - p.x) * s; p.y += (q.y - p.y) * s; p.z += (q.z - p.z) * s; }
      const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d - p.g * dt; p.vz *= d; p.x += p.vx * dt + p.wob * Math.sin(t * 2.1 + i) * dt; p.y += p.vy * dt + p.wob * Math.cos(t * 1.7 + i * 2) * dt; p.z += p.vz * dt;
      const k = Math.max(0, p.life / p.max), f = Math.min(1, k * 2.4) * Math.min(1, (1 - k) * 8 + .1); this.pos[a] = p.x; this.pos[a + 1] = p.y; this.pos[a + 2] = p.z; this.col[b] = p.c.r * f * 2; this.col[b + 1] = p.c.g * f * 2; this.col[b + 2] = p.c.b * f * 2; this.col[b + 3] = p.size * (.5 + .5 * f);
    });
    this.g.attributes.position.needsUpdate = this.g.attributes.tone.needsUpdate = true; this.o.material.uniforms.uH.value = Gfx.main.height / (2 * Math.tan(Gfx.cam.fov * Math.PI / 360)) * 2;
  }
}
const SPARK = { warm: COL('#ffd38a'), gold: COL('#ffb14a'), pale: COL('#fff1cf'), teal: COL('#6fe9d8'), pink: COL('#ff9ab5'), leaf: COL('#8ed96a'), dust: COL('#55606e'), red: COL('#ff5a3c'), ice: COL('#9ad8ff'), dark: COL('#6b55b8') };
