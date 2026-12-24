// GLSL for every effect layer.
// uT = fx clock, uH = stage height field (so ground effects hug hills and debris lands on them)
export const COMMON = /* glsl */`
uniform float uT; uniform sampler2D uH; uniform vec4 uHB; // uHB: half, 1/size, valid, texel
uniform vec4 uPS; uniform vec2 uRes; uniform float uDim; // player's screen position + depth, buffer size, busy-screen dimmer
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
`;
// fragment helper: whatever sits between the camera and the player turns glassy, and everything thins out when the screen is busy
export const CLEAR = /* glsl */`
float clearView(float dim){ vec2 d=(gl_FragCoord.xy/uRes-uPS.xy)*vec2(uRes.x/uRes.y,1.); float front=smoothstep(uPS.z+.0008,uPS.z-.0008,gl_FragCoord.z); return mix(1.,.16,front*smoothstep(.24,.09,length(d*vec2(1.25,1.))))*mix(1.,uDim,dim); }
`;
export const GROUND = /* glsl */`
float ground(vec2 xz, float ref){ if(uHB.z<.5) return ref; vec2 uv=(xz+uHB.x)*uHB.y; float h=texture2D(uH, uv*(1.-uHB.w)+.5*uHB.w).r; return abs(h-ref)>3.5 ? ref : h; }
`;
const FRAG_END = `\n#include <colorspace_fragment>\n`;

export const particleVS = COMMON + GROUND + /* glsl */`
attribute vec4 a0,a1,a2,a3,a4,a5; // pos t0 | vel life | c0 sprite | c1 solid | s0 s1 grav drag | rot spin stretch floor
varying vec2 vUv; varying vec4 vC; varying float vSolid;
void main(){
  float age=uT-a0.w, k=age/max(a1.w,1e-4);
  if(age<0.||k>=1.||a1.w<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float d=max(a4.w,.001), e=(1.-exp(-d*age))/d;
  vec3 p=a0.xyz+a1.xyz*e; p.y-=.5*a4.z*age*age;
  float s=mix(a4.x,a4.y,k)*min(1.,age*30.+.35);
  if(a5.w>.5){ float g=ground(p.xz,a0.y)+s*.35; p.y=max(p.y,g); }
  vec4 mv=viewMatrix*vec4(p,1.);
  vec3 v=a1.xyz*exp(-d*age); v.y-=a4.z*age; vec2 vv=(viewMatrix*vec4(v,0.)).xy;
  float a=a5.x+a5.y*age; vec2 q=position.xy*s;
  if(a5.z>0.){ float l=length(vv); vec2 dir=l>.01?vv/l:vec2(0.,1.); q.y*=1.+a5.z*l; q.x*=.75; q=vec2(q.x*dir.y+q.y*dir.x, -q.x*dir.x+q.y*dir.y); }
  else { float c=cos(a),n=sin(a); q=mat2(c,n,-n,c)*q; }
  mv.xy+=q;
  float near=smoothstep(1.2,3.5,-mv.z); // never blind the camera
  gl_Position=projectionMatrix*mv;
  float cell=a2.w; vUv=(vec2(mod(cell,8.),1.-floor(cell/8.))+vec2(uv.x,uv.y))*vec2(.125,.5);
  float fade=k<.6?1.:1.-(k-.6)/.4;
  vC=vec4(mix(a2.rgb,a3.rgb,smoothstep(0.,.8,k)),fade*near); vSolid=a3.w;
}`;
export const particleFS = COMMON + CLEAR + /* glsl */`
uniform sampler2D uTex; varying vec2 vUv; varying vec4 vC; varying float vSolid;
void main(){ vec4 t=texture2D(uTex,vUv); float a=t.a*vC.a*clearView(.5); if(a<.03) discard; gl_FragColor=vec4(vC.rgb*t.rgb,1.); ${FRAG_END} gl_FragColor=vec4(gl_FragColor.rgb*a,a*vSolid); }`;

// ---- things painted on the ground -----------------------------------------------------------------
export const groundVS = COMMON + GROUND + /* glsl */`
attribute vec4 a0,a1,a2,a3; // pos t0 | radius life type seed | rgb alpha | p0 p1 p2 p3
varying vec2 vP; varying vec4 vC; varying vec4 vE; varying vec3 vT; varying float vR;
void main(){
  float age=uT-a0.w, life=a1.y, k=life<0.?0.:age/max(life,1e-4);
  if(a1.x<=0.||age<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 p=vec3(a0.x+position.x*a1.x, a0.y, a0.z+position.z*a1.x);
  p.y=ground(p.xz,a0.y)+.09+mod(a1.w,1.)*.05;
  vP=position.xz; vC=a2; vE=a3; vT=vec3(k,a1.z,a1.w); vR=a1.x;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z-=.0012*gl_Position.w;
}`;
export const groundFS = COMMON + CLEAR + /* glsl */`
varying vec2 vP; varying vec4 vC; varying vec4 vE; varying vec3 vT; varying float vR;
void main(){
  float k=vT.x, ty=vT.y, sd=vT.z; float px=max(5.,vR*7.); vec2 p=(floor(vP*px)+.5)/px; // chunky ground pixels
  float r=length(p), an=atan(p.y,p.x); vec3 c=vC.rgb; float a=0., solid=0.;
  if(r>1.) discard;
  if(ty<.5){ // 0 shockwave ring
    float e=1.-pow(1.-k,2.5), w=mix(.3,.05,k); float d=(r-e*(1.-.02)+w)/w; a=(r<e? smoothstep(0.,1.,d):0.)*(1.-k*k); a=floor(a*4.+.5)/4.; c=mix(c,vec3(1.),step(.85,d)*.7); solid=.7; }
  else if(ty<1.5){ // 1 scorch
    float q=max(1.,vR*.45); float n=vnoise(p*5.*q+sd*17.)*.5+vnoise(p*11.*q+sd*7.)*.3; float edge=r+n*.55; a=step(edge,.86)*(k<.7?1.:1.-(k-.7)/.3)*.62; solid=1.;
    float ember=step(.68,vnoise(p*9.*q+sd*3.+k*2.))*smoothstep(.35,0.,k); c=mix(vec3(.02,.015,.02),vec3(1.4,.35,.02),ember); }
  else if(ty<2.5){ // 2 gold aura: rim, runes, faint sun rays
    float t=vE.x; float rim=smoothstep(.055,.0,abs(r-.95)); float n=floor(12.); float seg=fract(an/6.2831853*n+t*.12);
    float notch=step(.5,seg)*step(.80,r)*step(r,.875); float ray=step(.5,fract(an/6.2831853*8.-t*.09))*smoothstep(.25,.8,r)*.17;
    float pulse=fract(t*.8); float ring=smoothstep(.07,0.,abs(r-pulse*.9))*(1.-pulse)*.5;
    a=rim*.95+notch*.6+ray+ring+.05; a*=vC.a; c=mix(c,vec3(1.,.95,.7),rim*.6); solid=.6; }
  else if(ty<3.5){ // 3 frost burst
    float e=1.-pow(1.-min(1.,k*2.2),3.); float sp=abs(fract(an/6.2831853*14.+vnoise(vec2(floor(an*2.3),sd))*.4)-.5)*2.; float ice=step(r,e*(.62+.38*sp));
    float rim=smoothstep(.12,0.,abs(r-e*(.60+.38*sp))); float n=step(.6,vnoise(p*10.+sd)); a=(ice*(.74+.2*n)+rim*.3*ice)*(k<.45?1.:1.-(k-.45)/.55); solid=.9; c=mix(c,vec3(.80,.97,1.),step(.6,rim)*.8+n*.2); }
  else if(ty<4.5){ // 4 flame patch
    float t=vE.x; float n=vnoise(p*3.2+vec2(sd*9.,-t*2.1))*.6+vnoise(p*6.5+vec2(sd*5.,t*3.3))*.4; float v=(1.-r)*1.25+n*.75-.62; v*=vC.a;
    if(v<.10) discard; c= v>.52?vec3(1.,.86,.32): v>.30?vec3(1.,.42,.04): vec3(.72,.09,.02); a=.88; solid=.75; }
  else if(ty<5.5){ // 5 black hole accretion swirl
    float t=vE.x; float sw=an*3.+log(max(r,.03))*5.5+t*7.; float arm=smoothstep(.1,.9,sin(sw)*.5+.5)*smoothstep(1.,.35,r); float n=vnoise(vec2(sw*.8,r*9.-t*3.));
    float core=smoothstep(.30,.18,r); a=clamp(arm*.75+n*.25*smoothstep(1.,.5,r),0.,1.)*vC.a; c=mix(c*.55,c*1.25,arm); c=mix(c,vec3(1.,.55,1.),smoothstep(.40,.24,r)*arm); c=mix(c,vec3(.01,0.,.03),core); solid=.9+.1*core; a=max(a,core*vC.a); }
  else if(ty<6.5){ // 6 flash disc
    a=(1.-k)*(1.-k)*smoothstep(1.,.2,r); a=floor(a*5.+.5)/5.; }
  else if(ty<7.5){ // 7 warning / proximity circle
    float t=vE.x; a=smoothstep(.10,0.,abs(r-.9))*step(.35,fract(an/6.2831853*10.+t*.3))*(.55+.45*sin(t*9.))+.06; a*=vC.a; }
  else { // 8 crackle star
    float sp=vnoise(vec2(an*3.+sd*20.,sd*9.)); float e=.35+.65*sp; a=smoothstep(e,e*.3,r)*(1.-k); a=floor(a*4.+.5)/4.; c=mix(c,vec3(1.),smoothstep(.35,.0,r)); solid=.85; }
  if(ty>.5&&ty<1.5) {} else if(!(ty>3.5&&ty<5.5)&&!(ty>1.5&&ty<2.5)&&!(ty>6.5&&ty<7.5)) a*=vC.a;
  a*=mix(1.,uDim,.7); if(a<.02) discard; gl_FragColor=vec4(c,1.); ${FRAG_END} gl_FragColor=vec4(gl_FragColor.rgb*a,a*solid);
}`;

// ---- lumpy spheres: fireballs, singularities, domes ----------------------------------------------
export const orbVS = COMMON + /* glsl */`
attribute vec4 a0,a1,a2; // pos t0 | radius life type seed | rgb alpha
varying vec3 vN; varying float vD; varying vec3 vV; varying vec4 vC; varying vec3 vT;
void main(){
  float age=uT-a0.w, life=a1.y, k=life<0.?0.:age/max(life,1e-4);
  if(a1.x<=0.||age<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float ty=a1.z, s=a1.x; vec3 n=normalize(position); float lump=0.;
  if(ty<.5){ s*=1.-pow(1.-min(1.,k*1.6),3.); lump=(vnoise(n.xy*2.6+a1.w*13.+k*1.5)+vnoise(n.yz*2.6+a1.w*7.))*.5-.35; s*=1.+lump*.75; }
  else if(ty>1.5) s*=1.-pow(1.-k,3.);
  vec3 p=a0.xyz+n*s*(ty>1.5&&ty<2.5?vec3(1.,.55,1.):vec3(1.)); if(ty<.5) p.y+=k*a1.x*.35;
  vN=n; vD=smoothstep(1.5,5.5,distance(cameraPosition,p)); vV=normalize(cameraPosition-p); vC=a2; vT=vec3(k,ty,a1.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
export const orbFS = COMMON + CLEAR + /* glsl */`
varying vec3 vN; varying float vD; varying vec3 vV; varying vec4 vC; varying vec3 vT;
void main(){
  float k=vT.x, ty=vT.y; float f=1.-abs(dot(normalize(vN),vV)); vec3 c; float a, solid=0.;
  if(ty<.5){ vec2 q=floor((vN.xy+vN.zz*.7)*9.)/9.; float n=vnoise(q*3.+vT.z*20.+vec2(0.,-k*3.))*.65+vnoise(q*7.+vT.z*9.)*.35;
    if(n<smoothstep(.12,.95,k)*1.02) discard; float h=.98-k*1.2-f*.42+(n-.42)*.85;
    c= h>1.06?vec3(1.,.93,.62): h>.70?mix(vC.rgb,vec3(1.,.72,.12),.6): h>.34?vC.rgb: vC.rgb*vec3(.32,.2,.22); a=mix(.92,.6,k)*vC.a; solid=.92; }
  else if(ty<1.5){ float rim=smoothstep(.45,.95,f); c=mix(vec3(.008,0.,.02),vC.rgb*1.3,rim); a=1.; solid=1.; }
  else if(ty<2.5){ a=pow(f,1.6)*(1.-k)*.85*vC.a; vec2 q=floor(vN.xz*8.)/8.; a+=step(.72,vnoise(q*6.+vT.z*9.))*.25*(1.-k); a=floor(a*5.+.5)/5.; c=vC.rgb; solid=.6; }
  else { a=(1.-k)*(1.-f*.7)*vC.a; a=floor(a*4.+.5)/4.; c=mix(vec3(1.),vC.rgb,.3+k*.7); }
  a*=(ty>.5&&ty<1.5)?1.:clearView(1.)*vD; if(a<.03) discard; gl_FragColor=vec4(c,1.); ${FRAG_END} gl_FragColor=vec4(gl_FragColor.rgb*a,a*solid);
}`;

// ---- slash arcs ----------------------------------------------------------------------------------
export const arcVS = COMMON + /* glsl */`
attribute vec4 a0,a1,a2,a3; // pos t0 | yaw roll radius life | rgb type | arcAngle thickness dir seed
varying vec2 vU; varying vec4 vC; varying vec3 vT; varying float vD;
void main(){
  float age=uT-a0.w, life=a1.w, k=life<0.?0.:age/max(life,1e-4);
  if(a1.z<=0.||age<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float u=position.x, v=position.y; float th=a3.y*sin(3.14159*u)*(a2.w<.5?1.-k*.55:1.);
  float r=a1.z*(1.-th*(1.-v))*(a2.w<.5?.86+.14*min(1.,k*4.):1.); float an=(u-.5)*a3.x*a3.z;
  vec3 p=vec3(sin(an)*r,0.,cos(an)*r); if(a2.w>.5&&a2.w<1.5) p.z-=a1.z*.6; // flying crescents pivot on their own centre
  p.y+=sin(3.14159*u)*.12*(1.-v);
  float cr=cos(a1.y),sr=sin(a1.y); p=vec3(p.x*cr-p.y*sr, p.x*sr+p.y*cr, p.z); float cy=cos(a1.x),sy=sin(a1.x);
  p=vec3(p.x*cy+p.z*sy, p.y, -p.x*sy+p.z*cy)+a0.xyz;
  vU=vec2(u,v); vC=a2; vT=vec3(k,a3.w,a1.z); vD=smoothstep(1.,4.5,distance(cameraPosition,p)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
export const arcFS = COMMON + CLEAR + /* glsl */`
varying vec2 vU; varying vec4 vC; varying vec3 vT; varying float vD;
void main(){
  float k=vT.x, u=vU.x, v=vU.y; float ty=vC.w; float a; vec3 c=vC.rgb;
  float st=vnoise(vec2(floor(u*28.)/28.*4.-k*4.+vT.y*9., floor(v*7.)/7.*8.)); 
  if(ty<.5){ float head=min(1.,k*2.6)*1.05; float tail=head-u; if(tail<0.) discard; a=smoothstep(1.15,.0,tail+(k>.38?(k-.38)*1.9:0.)); a*=smoothstep(0.,.28,v); a*=.55+.55*st; float edge=step(.74,v); c=mix(c,vec3(1.),edge*.85); a=max(a,edge*a*1.6); }
  else { a=smoothstep(0.,.45,v)*(.65+.5*st)*(1.-smoothstep(.75,1.,k)); float edge=step(.68,v); c=mix(c,vec3(1.,1.,.93),edge*.9); a=max(a,edge*(1.-smoothstep(.75,1.,k))); }
  a=floor(clamp(a,0.,1.)*5.+.5)/5.; a*=clearView(1.)*vD; if(a<.05) discard; gl_FragColor=vec4(c,1.); ${FRAG_END} gl_FragColor=vec4(gl_FragColor.rgb*a,a*.85);
}`;

// ---- ribbons: beams, lightning segments, blade cuts ------------------------------------------------
export const ribbonVS = COMMON + /* glsl */`
attribute vec4 a0,a1,a2,a3; // A t0 | B life | rgb width | type seed taperIn taperOut
varying vec2 vU; varying vec3 vC; varying vec4 vT;
void main(){
  float age=uT-a0.w, life=a1.w, k=life<0.?0.:age/max(life,1e-4);
  if(a2.w<=0.||age<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 A=a0.xyz,B=a1.xyz; vec3 d=B-A; float L=length(d); d/=max(L,1e-4); vec3 p=mix(A,B,position.x);
  vec3 s=normalize(cross(d,cameraPosition-p)+vec3(1e-5)); float w=a2.w; if(a3.x<.5) w*=k<.12?.4+k*5.:1.-(k-.12)*.9;
  p+=s*position.y*w; if(a3.x<1.5&&a3.x>.5) p+=d*(position.x-.5)*w*.6;
  vU=vec2(position.x,position.y*2.); vC=a2.rgb; vT=vec4(k,a3.x,a3.y,L); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
export const ribbonFS = COMMON + CLEAR + /* glsl */`
varying vec2 vU; varying vec3 vC; varying vec4 vT;
void main(){
  float k=vT.x, ty=vT.y, y=abs(vU.y), u=vU.x, a, s=.6; vec3 c=vC;
  if(ty<.5){ float n=vnoise(vec2(floor(u*vT.w*2.5)/2.5-k*26.,floor(vU.y*5.)*.7+vT.z)); float core=step(y,.30); a=core+(1.-core)*(1.-y)*(.45+.75*n); a*=1.-smoothstep(.45,1.,k); a*=smoothstep(0.,.02,u)*(1.-smoothstep(.93,1.,u)); c=mix(c,vec3(1.),core*.9); }
  else if(ty<1.5){ float core=step(y,.36); a=(core+(1.-core)*.42)*(k<.3?1.:step(.3,fract(k*9.+vT.z))*(1.-k)*1.3); c=mix(c,vec3(1.),core*.92); s=.75; }
  else { float w=sin(3.14159*u); float head=min(1.,k*4.5); if(u>head) discard; float yy=y/max(w,.02); if(yy>1.) discard; float core=step(yy,.42); a=(1.-smoothstep(.3,1.,k+ (1.-u)*.25))*(core+(1.-core)*.6); c=mix(c,vec3(1.),core*.9); s=.85; }
  a=clamp(a,0.,1.); a=floor(a*5.+.5)/5.; a*=clearView(.7); if(a<.04) discard; gl_FragColor=vec4(c,1.); ${FRAG_END} gl_FragColor=vec4(gl_FragColor.rgb*a,a*s);
}`;

// ---- tornado funnel ------------------------------------------------------------------------------
export const funnelVS = COMMON + /* glsl */`
attribute vec4 a0,a1,a2; // pos seed | radius height fade spin | rgb _
varying vec2 vU; varying vec4 vC; varying float vF; varying float vD;
void main(){
  if(a1.x<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float h=position.y; float r=(.14+.70*pow(h,1.2))*a1.x; float t=uT*3.+a0.w*20.;
  vec3 p=vec3(position.x*r+sin(t+h*3.6)*.24*a1.x*h, h*a1.y, position.z*r+cos(t*.9+h*3.1)*.24*a1.x*h);
  vU=vec2(uv.x,h); vC=vec4(a2.rgb,a1.z); vF=a0.w; vD=smoothstep(1.5,6.,distance(cameraPosition,p+a0.xyz)); gl_Position=projectionMatrix*viewMatrix*vec4(p+a0.xyz,1.);
}`;
export const funnelFS = COMMON + CLEAR + /* glsl */`
varying vec2 vU; varying vec4 vC; varying float vF; varying float vD;
void main(){ float x=fract(vU.x), y=floor(vU.y*22.)/22.; float s=x*3.+y*2.2-uT*2.6+vF; float band=fract(s); float n=vnoise(vec2(floor(x*24.)/24.*6.+floor(s),y*9.+uT*3.));
  float a=step(.42,band*.7+n*.5); if(a<.5) discard; float w=step(.78,band); vec3 c=mix(vC.rgb,vec3(1.),w*.85); c*=.62+.38*vU.y; a=(.34+.4*w)*vC.a*(1.-smoothstep(.88,1.,vU.y)*.6)*clearView(.8)*vD;
  gl_FragColor=vec4(c,1.); ${FRAG_END} gl_FragColor=vec4(gl_FragColor.rgb*a,a*.85); }`;

// ---- damage numbers ------------------------------------------------------------------------------
export const textVS = /* glsl */`
uniform float uT; uniform vec2 uRes;
attribute vec4 a0,a1,a2,a3; // pos t0 | glyph xOff(px) scale life | rgb style | driftX driftY _ glyphW
varying vec2 vUv; varying vec3 vC; varying float vA; varying float vY; varying float vS;
void main(){
  float age=uT-a0.w, k=age/max(a1.w,1e-4); if(a1.w<=0.||age<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec4 c=projectionMatrix*viewMatrix*vec4(a0.xyz,1.); if(c.w<.6){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float unit=uRes.y/360.; float far=clamp(13./c.w,.75,1.25);
  float s=max(1.,floor(a1.z*unit*far+.5)); // whole pixels per font pixel once settled
  float pop=k<1.? 1.+ (a2.w>.5?1.5:.55)*exp(-age*13.) *step(.0,age) : 1.; pop*=min(1.,.3+age*22.);
  float up=(1.-exp(-age*4.5)); vec2 off=vec2(a3.x*up, a3.y*up)*unit; if(a2.w>1.5) off.x+=sin(age*70.)*3.*unit*exp(-age*6.);
  vec2 px=vec2(a1.y+position.x*8., position.y*10.)*s*pop+floor(off+.5); 
  vec2 ndc=c.xy/c.w; vec2 snap=(floor(ndc*uRes*.5)+.5)/(uRes*.5);
  gl_Position=vec4(snap+px*2./uRes,0.,1.); 
  vUv=vec2((mod(a1.x,16.)+position.x+.5)/16.,1.-(floor(a1.x/16.)+.5-position.y)/4.); vC=a2.rgb; vA=1.-smoothstep(.72,1.,k); vY=position.y+.5; vS=a2.w;
}`;
export const textFS = /* glsl */`
uniform sampler2D uTex; varying vec2 vUv; varying vec3 vC; varying float vA; varying float vY; varying float vS;
void main(){ vec4 t=texture2D(uTex,vUv); if(t.a<.5||vA<.05) discard; vec3 f=vC*(vY>.5?1.:.74); f=mix(f,vec3(1.),vY>.66?(vS>.5?.55:.25):0.); vec3 c=mix(vec3(.02,.01,.04),f,step(.5,t.r));
  gl_FragColor=vec4(c,1.); ${FRAG_END} gl_FragColor=vec4(gl_FragColor.rgb*vA,vA); }`;
