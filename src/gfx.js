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
  lights: `
#define NL ${NL}
uniform vec4 uLP[NL]; uniform vec3 uLC[NL]; uniform vec3 uSpotP,uSpotD,uSpotC; uniform float uSpotA;`,
};

const VERT = `
#include <common>
#include <skinning_pars_vertex>
uniform float uTime,uBloomR,uWind; uniform vec3 uPush[2],uBloomO;
varying vec3 vW,vN,vL; varying vec4 vC;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  mat4 M=modelMatrix; vC=color; vL=transformed;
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
varying vec3 vW,vN,vL; varying vec4 vC;
uniform vec3 uCam,uAmbU,uAmbD,uMist,uTint,uFlash; uniform float uTime,uFog,uGlow,uVein,uFade,uFar0,uBloomR; uniform vec3 uBloomO;
${GLSL.noise}${GLSL.sky}${GLSL.shadow}${GLSL.lights}
void main(){
  vec3 V=uCam-vW; float dist=length(V); V/=dist; vec3 N=normalize(vN);
  #ifdef DOUBLE
    if(!gl_FrontFacing) N=-N;
  #endif
  vec3 alb=vC.rgb*uTint; float glow=vC.a*uGlow;
  if(uFade<1.&&h1(gl_FragCoord.xy)>uFade) discard;
  #ifdef ROCK
    float gr=vn(vW.xy*2.1+vW.z*1.7)*.6+vn(vW.zy*6.3+vW.x*3.)*.4; alb*=.72+.56*gr; if(uBloomR>0.) alb=mix(alb,vec3(.05,.2,.045)*(.6+gr),smoothstep(0.,9.,uBloomR-distance(vW,uBloomO))*smoothstep(.45,.85,N.y)*step(vW.y,uBloomO.y+4.));
    N=normalize(N+.35*(vec3(vn(vW.yz*3.+9.),vn(vW.xz*3.),vn(vW.xy*3.+4.))-.5));
  #endif
  vec3 L=uSunDir; float nl=dot(N,L), sh=sunlit(vW+N*.07,.0013); vec3 c;
  c=alb*mix(uAmbD,uAmbU,.5+.5*N.y);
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
  float rim=pow(1.-clamp(dot(N,V),0.,1.),3.); c+=(alb*.6+.08)*uSun*rim*RIM*mix(.25,1.,sh)*(.35+.65*clamp(N.y+.4,0.,1.));
  for(int i=0;i<NL;i++){
    vec3 q=uLP[i].xyz-vW; float d=length(q), a=clamp(1.-d*d/(uLP[i].w*uLP[i].w),0.,1.); if(a<=0.) continue; a=a*a/(1.5+d*d*.3); q/=d;
    #ifdef SSS
      vec3 k=clamp((dot(N,q)+vec3(.8,.5,.35))/(1.+vec3(.8,.5,.35)),0.,1.);
    #elif defined(LEAFY)
      vec3 k=vec3(.45+.55*abs(dot(N,q)));
    #else
      vec3 k=vec3(max(dot(N,q),0.)*.88+.12);
    #endif
    c+=alb*uLC[i]*a*k;
    #ifdef METAL
      c+=mix(vec3(.4),alb*2.,.7)*uLC[i]*a*pow(max(dot(N,normalize(q+V)),0.),24.)*1.5;
    #endif
  }
  { vec3 q=vW-uSpotP; float d=length(q); q/=d; float a=smoothstep(uSpotA,uSpotA+.025,dot(q,uSpotD)); c+=(alb+.04)*uSpotC*a*(.35+.65*max(dot(N,-q),0.)); }
  #ifdef VEIN
    glow*=smoothstep(0.,.08,uVein-vL.y/27.)*(1.6+.5*sin(vL.y*.9-uTime*3.));
  #endif
  c+=vC.rgb*glow*2.1+uFlash;
  // air: distance, plus mist lying in the low ground
  vec3 dir=-V; float f=1.-exp(-max(dist-uFar0,0.)*uFog); float low=exp(-max(vW.y-uMist.x,0.)/uMist.y)*uMist.z*smoothstep(uFar0-5.,uFar0+44.,dist)*.55;
  float air=clamp(f+low*(1.-f),0.,1.);
  c=mix(c,skyCol(normalize(vec3(dir.x,dir.y*.6+.02,dir.z))),air);
  gl_FragColor=vec4(c,1.);
}`;

const mats = [];
// kinds: rock, leaf, flesh (subsurface), metal, plain
function paint(kind, o = {}) {
  const d = { RIM: '.5', SHADOWRANGE: '150.' };
  if (kind === 'rock') d.ROCK = 1;
  if (kind === 'leaf') Object.assign(d, { LEAFY: 1, DOUBLE: 1, SWAY: (o.sway ?? 1).toFixed(2) });
  if (kind === 'flesh') Object.assign(d, { SSS: (o.dense ?? 1).toFixed(2), DOUBLE: 1, RIM: (o.rim ?? 1.3).toFixed(2) });
  if (kind === 'metal') Object.assign(d, { METAL: 1, ROCK: 1, RIM: '.8' });
  if (o.bend) d.BEND = 1; if (o.grow) d.GROW = 1; if (o.vein) d.VEIN = 1;
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: d, vertexColors: true, side: d.DOUBLE ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { ...G, uTint: { value: COL(o.tint || '#fff') }, uGlow: { value: o.glow ?? 1 }, uFlash: { value: V3() }, uFade: { value: 1 } } });
  mats.push(m); return m;
}

const SKYV = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
const SKYF = `precision highp float; varying vec3 vD; uniform float uTime; ${GLSL.noise}${GLSL.sky}
void main(){ vec3 d=normalize(vD), c=skyCol(d);
  vec3 md=moonDir(); float m=dot(d,md), disc=smoothstep(.99885-.0028*uLow,.9991-.0028*uLow,m);
  vec2 p=d.xy/max(.2,-d.z); float st=h1(floor(p*150.)); vec2 q=fract(p*150.)-.5;
  c+=vec3(.8,.9,1.)*smoothstep(.985,1.,st)*smoothstep(.32,.0,length(q))*(.6+.4*sin(uTime*2.+st*400.))*uStars*smoothstep(.02,.35,d.y)*(1.-disc)*1.6;
  float cl=vn(p*vec2(2.2,5.)+uTime*.008)*.6+vn(p*vec2(5.,12.)-uTime*.012)*.4; c+=uSun*smoothstep(.45,.95,cl)*.09*smoothstep(-.05,.3,d.y);
  c+=uSun*disc*uMoon*(1.5-.5*vn(d.xy*90.))*(1.4-.8*uLow);
  gl_FragColor=vec4(c,1.); }`;

const FULLV = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const VOLF = `precision highp float; varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uInv; uniform vec3 uCam; uniform float uTime,uDens,uFar0; uniform vec3 uMist;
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
  gl_FragColor=vec4(sum,1.); }`;
const BLURF = `precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
void main(){ vec3 c=texture2D(t,vUv).rgb*.227; c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }`;
const DOWNF = `precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 d; uniform float first;
void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2){ vec3 s=texture2D(t,vUv+vec2(x,y)*d).rgb; if(first>.5) s=min(s,vec3(14.)); c+=s; } gl_FragColor=vec4(c*.25,1.); }`;
const UPF = `precision highp float; varying vec2 vUv; uniform sampler2D t,b; uniform vec2 d; uniform float k;
void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=(texture2D(t,vUv+vec2(d.x,0.)).rgb+texture2D(t,vUv-vec2(d.x,0.)).rgb+texture2D(t,vUv+vec2(0.,d.y)).rgb+texture2D(t,vUv-vec2(0.,d.y)).rgb)*2.;
  c+=texture2D(t,vUv+d).rgb+texture2D(t,vUv-d).rgb+texture2D(t,vUv+vec2(d.x,-d.y)).rgb+texture2D(t,vUv+vec2(-d.x,d.y)).rgb; gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*k,1.); }`;
const FINALF = `precision highp float; varying vec2 vUv; uniform sampler2D tScene,tVol,tBloom,tSoft,tDepth; uniform float uFar0,uTime,uNear,uFar,uBloomK,uVig,uBlack,uSat; uniform vec3 uLift,uGain; uniform vec2 uPx;
${GLSL.noise}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  float z=texture2D(tDepth,vUv).r, dist=uNear*uFar/(uFar-z*(uFar-uNear));
  vec3 c=texture2D(tScene,vUv).rgb; float soft=max(smoothstep(uFar0-4.,uFar0-10.,dist),smoothstep(uFar0+22.,uFar0+80.,dist)*.75); c=mix(c,texture2D(tSoft,vUv).rgb,soft);
  c+=texture2D(tVol,vUv).rgb; c+=texture2D(tBloom,vUv).rgb*uBloomK;
  vec2 q=vUv-.5; c*=1.-dot(q,q)*uVig;
  c=aces(c*1.12); c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.35); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uSat); c=c*uGain+uLift*(1.-c)*.5;
  c+=(h1(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022; gl_FragColor=vec4(c*uBlack,1.); }`;

const Gfx = {
  level: 0, seen: 0, late: 0, bad: 0, dens: .02, bloom: .1, vig: 1.1, black: 1, lift: V3(.02, .03, .06), gain: V3(1, 1, 1), sat: 1.12,
  init(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.autoClear = true; r.info.autoReset = false; r.shadowMap.enabled = false;
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true;
    this.cam = new THREE.PerspectiveCamera(32, 1, 1, 420);
    this.sun = new THREE.OrthographicCamera(-40, 40, 40, -40, 1, 151); this.sun.layers.set(1);
    this.shadowRT = new THREE.WebGLRenderTarget(1536, 1536, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.shadowRT.depthTexture = new THREE.DepthTexture(1536, 1536, THREE.UnsignedIntType); G.uShadow.value = this.shadowRT.depthTexture;
    this.depthMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', vertexShader: `#include <common>\n#include <skinning_pars_vertex>\nvoid main(){ vec3 objectNormal=vec3(0.);\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*w; }` });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), new THREE.ShaderMaterial({ vertexShader: SKYV, fragmentShader: SKYF, uniforms: G, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth })); sky.frustumCulled = false; sky.renderOrder = 5; this.scene.add(sky);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    const P = (f, u) => new THREE.ShaderMaterial({ vertexShader: FULLV, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false }), U = v => ({ value: v });
    this.p = { vol: P(VOLF, { ...G, tDepth: U(null), uInv: U(new THREE.Matrix4()), uDens: U(.02) }), blur: P(BLURF, { t: U(null), d: U(new THREE.Vector2()) }), down: P(DOWNF, { t: U(null), d: U(new THREE.Vector2()), first: U(0) }),
      up: P(UPF, { t: U(null), b: U(null), d: U(new THREE.Vector2()), k: U(.85) }),
      final: P(FINALF, { tScene: U(null), tVol: U(null), tBloom: U(null), tSoft: U(null), tDepth: U(null), uTime: G.uTime, uFar0: G.uFar0, uNear: U(1), uFar: U(420), uBloomK: U(.1), uVig: U(1), uBlack: U(1), uSat: U(1), uLift: U(this.lift), uGain: U(this.gain), uPx: U(new THREE.Vector2()) }) };
    this.resize(); addEventListener('resize', () => this.resize());
  },
  resize() {
    const w = innerWidth, h = innerHeight, full = Math.sqrt(1920 * 1080 / (w * h)), own = devicePixelRatio, k = (Math.abs(own / full - 1) < .15 ? own : full) * (this.level > 3 ? .8 : 1);      // always 1080p worth of pixels; when the window is about that size, exactly its own
    this.r.setPixelRatio(1); this.r.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    for (const t of this.rts || []) { t.depthTexture && t.depthTexture.dispose(); t.dispose(); }
    const W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)), rt = (d, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, W / d | 0), Math.max(1, H / d | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.main = rt(1, { depthBuffer: true, samples: this.level < 2 ? 4 : this.level < 3 ? 2 : 0 }); this.main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const v = 3 + Math.min(this.level, 2); this.v1 = rt(v); this.v2 = rt(v); this.d = [2, 4, 8, 16, 32, 64].map(n => rt(n)); this.u = [2, 4, 8, 16, 32].map(n => rt(n)); this.soft = rt(4);
    this.rts = [this.main, this.v1, this.v2, this.soft, ...this.d, ...this.u];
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
    const c = V3(focus.x + 1, focus.y + 3, -6); sun.position.copy(c).addScaledVector(G.uSunDir.value, 75); sun.up.set(0, 1, 0); sun.lookAt(c); sun.updateMatrixWorld();
    const tx = 80 / 1536, right = V3().setFromMatrixColumn(sun.matrixWorld, 0), up = V3().setFromMatrixColumn(sun.matrixWorld, 1), a = sun.position.dot(right), b = sun.position.dot(up); sun.position.addScaledVector(right, Math.round(a / tx) * tx - a).addScaledVector(up, Math.round(b / tx) * tx - b); sun.updateMatrixWorld(); sun.matrixWorldInverse.copy(sun.matrixWorld).invert();
    G.uShadowM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(sun.projectionMatrix).multiply(sun.matrixWorldInverse);
    G.uCam.value.copy(cam.position); cam.updateMatrixWorld();
    G.uShadow.value = null; scene.overrideMaterial = this.depthMat; r.setRenderTarget(this.shadowRT); r.render(scene, sun); scene.overrideMaterial = null; G.uShadow.value = this.shadowRT.depthTexture;
    scene.matrixWorldAutoUpdate = false; r.setRenderTarget(this.main); r.render(scene, cam); scene.matrixWorldAutoUpdate = true;      // everything was placed for the shadow pass already
    const inv = p.vol.uniforms.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
    this.pass(p.vol, this.v1, { tDepth: this.main.depthTexture, uDens: this.dens });
    const w = this.v1.width, h = this.v1.height; for (const k of [1, 1.6]) { this.pass(p.blur, this.v2, { t: this.v1.texture, d: [k / w, 0] }); this.pass(p.blur, this.v1, { t: this.v2.texture, d: [0, k / h] }); }
    let src = this.main; this.d.forEach((t, i) => { this.pass(p.down, t, { t: src.texture, d: [.5 / t.width, .5 / t.height], first: i ? 0 : 1 }); src = t; });
    this.pass(p.blur, this.soft, { t: this.d[1].texture, d: [.8 / this.d[1].width, .8 / this.d[1].height] });
    for (let i = this.u.length - 1; i >= 0; i--) { this.pass(p.up, this.u[i], { t: src.texture, b: this.d[i].texture, d: [1 / src.width, 1 / src.height] }); src = this.u[i]; }
    this.pass(p.final, null, { tScene: this.main.texture, tVol: this.v1.texture, tBloom: src.texture, tSoft: this.soft.texture, tDepth: this.main.depthTexture, uBloomK: this.bloom, uVig: this.vig, uBlack: this.black, uSat: this.sat });
  },
  // 60 fps comes first. Count frames that missed the beat; if there are too many, give up what is seen least:
  // softer light shafts, then edge smoothing, and only on a machine that still cannot keep up, some sharpness
  adapt(ms) {
    if (ms > 100) return; this.seen++; if (ms > 21) this.late++; if (this.seen < 150) return;
    this.bad = this.late > 9 ? this.bad + 1 : 0; if (this.bad > 1 && this.level < 4) { this.level++; this.bad = 0; this.resize(); } this.seen = this.late = 0;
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
      const k = p.life / p.max, f = Math.min(1, k * 2.4) * Math.min(1, (1 - k) * 8 + .1); this.pos[a] = p.x; this.pos[a + 1] = p.y; this.pos[a + 2] = p.z; this.col[b] = p.c.r * f * 2; this.col[b + 1] = p.c.g * f * 2; this.col[b + 2] = p.c.b * f * 2; this.col[b + 3] = p.size * (.5 + .5 * f);
    });
    this.g.attributes.position.needsUpdate = this.g.attributes.tone.needsUpdate = true; this.o.material.uniforms.uH.value = Gfx.main.height / (2 * Math.tan(Gfx.cam.fov * Math.PI / 360)) * 2;
  }
}
const SPARK = { warm: COL('#ffd38a'), gold: COL('#ffb14a'), pale: COL('#fff1cf'), teal: COL('#6fe9d8'), pink: COL('#ff9ab5'), leaf: COL('#8ed96a'), dust: COL('#55606e'), red: COL('#ff5a3c'), ice: COL('#9ad8ff'), dark: COL('#6b55b8') };
