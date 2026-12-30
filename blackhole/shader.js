// 화면의 점마다 빛을 거꾸로 쫓아가는 셰이더. 식은 physics.js와 같다.
const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0.,1.); }`;

const TRACE = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes; uniform float uTime, uFov, uW, uBend, uDoppler, uExpo;
uniform vec3 uPos; uniform mat3 uCam;
uniform sampler2D uNoise, uSky, uHeat;
const float PI = 3.14159265, RIN = 3.0, ROUT = 13.0;

vec4 disk(vec3 p, vec3 v, float E){
  float r = length(p.xz);
  if (r < RIN || r > ROUT) return vec4(0.);
  float om = sqrt(.5/(r*r*r)), a = atan(p.z, p.x);
  float n = 0.;
  for (int i=0;i<2;i++){                     // 무늬가 끝없이 감기지 않도록 두 겹을 번갈아 보여 준다
    float c = uTime/70. + .5*float(i), f = fract(c);
    vec2 uv = vec2((a + om*f*70.)/(2.*PI) + floor(c)*.37, r*.11 + float(i)*.43);
    n += (1.-abs(2.*f-1.)) * textureLod(uNoise, uv, 0.).r;
  }
  n = smoothstep(.22, .8, n);
  float prof = pow(3./r, .75) * pow(max(1.-sqrt(RIN*.985/r), 0.), .25) / .488;
  // 원반 물질이 낸 빛이 관측자에게 닿을 때의 진동수 비율(도플러 + 중력 적색편이)
  float Ly = dot(vec3(p.z, 0., -p.x), -v);
  float g = sqrt(1.-1.5/r) / max(E - om*Ly, .02);
  g = mix(1., g, uDoppler);
  float T = 4300.*prof*g;
  vec3 col = textureLod(uHeat, vec2(clamp((T-1000.)/19000.,0.,1.), .5), 0.).rgb;
  float edge = smoothstep(RIN, RIN+.35, r) * (1.-smoothstep(ROUT*.5, ROUT, r));
  float d = edge * mix(.12, 1., n);
  float I = pow(prof*g, 4.) * 5.5 + .06*g*g;
  return vec4(col*I*mix(1.,.6,uDoppler)*(.35+.9*n), clamp(d*1.7, 0., .985));
}

vec3 hash3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
vec3 stars(vec3 d, float foot, float scale, float flux){
  vec3 q = d*scale, c = floor(q), h = hash3(c+7.);
  if (h.x > .16) return vec3(0.);
  vec3 s = normalize(c + .25 + .5*hash3(c+31.));
  float sig = max(.00045, foot*.55), x = length(d-s)/sig;
  float mag = pow(h.y, 12.)*30. + .28;
  float I = flux*mag*exp(-.5*x*x)*1e-6/(sig*sig);
  return min(I, 30.) * textureLod(uHeat, vec2(.1+.6*h.z*h.z, .5), 0.).rgb;
}

void main(){
  vec2 s = (gl_FragCoord.xy*2.-uRes)/uRes.y*uFov;
  vec3 look = uCam*normalize(vec3(s, -1.));
  float r0 = length(uPos); vec3 rh = uPos/r0;
  // 관측자의 시선을 좌표 속 빛의 방향으로 옮긴다. uW: 떨어지는 사람 기준 바깥쪽 속도(0이면 자유낙하)
  float be = sqrt(uBend/r0), ga = 1./sqrt(1.-uW*uW);
  vec3 n = -look; float nr = dot(n, rh); vec3 nt = n - nr*rh;
  float kr = ga*(nr+uW), w0 = ga*(1.+uW*nr), E = w0 - be*kr;
  vec3 x = uPos, v = -((kr-be*w0)*rh + nt);
  vec3 L = cross(x, v); float k = -1.5*uBend*dot(L,L);
  vec3 col = vec3(0.); float tr = 1.; bool hole = E <= 0.;
  float far = max(30., r0*1.02), r = r0;
  vec3 a = k*x/(r*r*r*r*r);
  if (!hole) for (int i=0;i<260;i++){
    float dt = .085*r/max(length(v), .3);
    vec3 vh = v + .5*dt*a, xn = x + dt*vh;
    r = length(xn); a = k*xn/(r*r*r*r*r);
    v = vh + .5*dt*a;
    if (x.y*xn.y < 0. && tr > .02){
      vec4 d = disk(mix(x, xn, x.y/(x.y-xn.y)), vh, E);
      col += tr*d.a*d.rgb; tr *= 1.-d.a;
    }
    x = xn;
    float out_ = dot(x, v);
    if (r < 1. && out_ < 0.) { hole = true; break; }
    if (r > far && out_ > 0.) break;
    if (i == 259) hole = r < 3.;
  }
  vec3 d = normalize(v);
  float foot = clamp(max(length(dFdx(d)), length(dFdy(d))), 1e-5, .02);
  if (!hole){
    float g = 1./max(E, .05);
    vec3 sky = textureLod(uSky, vec2(atan(d.z,d.x)/(2.*PI)+.5, acos(clamp(d.y,-1.,1.))/PI), 0.).rgb;
    sky = sky*sky*.5 + stars(d,foot,22.,2.2) + stars(d.yzx,foot,55.,.9) + stars(d.zxy,foot,110.,.45);
    col += tr*sky*min(g*g*g, 2.2/uExpo);
  }
  o = vec4(min(col*uExpo, 60.), 1.);
}`;

// 은하수를 한 번만 그려 둔다
const SKY = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uRes;
float h(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<7;i++){ s+=a*n(p); p=p*2.03+17.; a*=.52; } return s; }
void main(){
  vec2 u=gl_FragCoord.xy/uRes; float a=(u.x-.5)*6.2831853,t=u.y*3.14159265;
  vec3 d=vec3(cos(a)*sin(t),cos(t),sin(a)*sin(t));
  vec3 ax=normalize(vec3(.45,.8,.38)); float b=dot(d,ax)+.10*(fbm(d*2.5)-.5);
  float band=exp(-b*b*22.), core=exp(-b*b*90.);
  float bulge=pow(max(dot(d,normalize(cross(ax,vec3(.3,.1,1.)))),0.),5.);
  float cloud=fbm(d*5.+3.), dust=smoothstep(.42,.72,fbm(d*7.+40.))*core;
  vec3 c=vec3(.004,.005,.008)+band*cloud*(.5+.9*bulge)*mix(vec3(.62,.72,1.),vec3(1.,.80,.58),clamp(core*.6+bulge*.5,0.,1.));
  c*=1.-.8*dust;
  o=vec4(sqrt(max(c*.8,0.)),1.);
}`;

const DOWN = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D uTex; uniform vec2 uRes; uniform float uFirst;
void main(){ vec2 u=gl_FragCoord.xy/uRes, p=.5/uRes; vec3 c=vec3(0.);
  for(int i=0;i<4;i++){ vec2 q=vec2(i&1,i>>1)*2.-1.; c+=texture(uTex,u+q*p).rgb; } c*=.25;
  if(uFirst>.5){ float m=max(c.r,max(c.g,c.b)); c*=smoothstep(.7,2.5,m); }
  o=vec4(c,1.); }`;
const UP = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D uTex; uniform vec2 uRes;
void main(){ vec2 u=gl_FragCoord.xy/uRes, p=1./vec2(textureSize(uTex,0)); vec3 c=vec3(0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture(uTex,u+vec2(x,y)*p).rgb*float((2-abs(x))*(2-abs(y)));
  o=vec4(c/16.*.72,1.); }`;
const FINAL = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D uTex,uBloom; uniform vec2 uRes; uniform float uDim;
void main(){ vec2 u=gl_FragCoord.xy/uRes;
  vec3 c=texture(uTex,u).rgb+texture(uBloom,u).rgb*.075;
  c*=.85; c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  c=pow(c,vec3(1./2.2))*uDim;
  float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  o=vec4(c+(n-.5)/255.,1.); }`;
