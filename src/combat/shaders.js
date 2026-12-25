// GLSL for every effect layer: pen, brush and torn paper. No glow, no pixels.
// uT = fx clock, uH = stage height field (so ground effects hug hills and debris lands on them)
export const COMMON = /* glsl */`
uniform float uT; uniform sampler2D uH; uniform vec4 uHB; // uHB: half, 1/size, valid, texel
uniform vec4 uPS; uniform vec2 uRes; uniform float uDim, uFocus; // player's screen position + depth, buffer size, busy-screen dimmer, focus 0..1
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
const vec3 INKC=vec3(.006,.005,.009);
// while in focus everything of yours turns cold cyan; red-orange (someone else's fire) is left alone
vec3 cold(vec3 c){ float l=dot(c,vec3(.3,.55,.15)); return mix(c,l*vec3(.42,1.12,1.32),uFocus*.8*smoothstep(.22,.42,c.g/max(c.r,.001))); }
// bristle pattern along (u) and across (v) a stroke
float bristle(float u,float v,float s){ return vnoise(vec2(u*3.+s*9.,v*15.+s*5.))*.55+vnoise(vec2(u*11.+s,v*37.+s*3.))*.45; }
`;
// fragment helper: whatever sits between the camera and the player turns glassy, and everything thins out when the screen is busy
export const CLEAR = /* glsl */`
float clearView(float dim){ vec2 d=(gl_FragCoord.xy/uRes-uPS.xy)*vec2(uRes.x/uRes.y,1.); float front=smoothstep(uPS.z+.0008,uPS.z-.0008,gl_FragCoord.z); return mix(1.,.16,front*smoothstep(.24,.09,length(d*vec2(1.25,1.))))*mix(1.,uDim,dim); }
`;
export const GROUND = /* glsl */`
float ground(vec2 xz, float ref){ if(uHB.z<.5) return ref; vec2 uv=(xz+uHB.x)*uHB.y; float h=texture2D(uH, uv*(1.-uHB.w)+.5*uHB.w).r; return abs(h-ref)>3.5 ? ref : h; }
`;
const FRAG_END = `\n#include <colorspace_fragment>\n`;
const OUT = (a, s) => `gl_FragColor=vec4(cold(c),1.); ${FRAG_END} gl_FragColor=vec4(gl_FragColor.rgb*(${a}),(${a})*(${s}));`;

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
  float cell=a2.w; vUv=(vec2(mod(cell,8.),3.-floor(cell/8.))+uv)*vec2(.125,.25);
  float fade=k<.6?1.:1.-(k-.6)/.4;
  vC=vec4(mix(a2.rgb,a3.rgb,smoothstep(0.,.8,k)),fade*near); vSolid=a3.w;
}`;
export const particleFS = COMMON + CLEAR + /* glsl */`
uniform sampler2D uTex; varying vec2 vUv; varying vec4 vC; varying float vSolid;
void main(){ vec4 t=texture2D(uTex,vUv); float a=t.a*vC.a*clearView(.5); if(a<.03) discard; vec3 c=mix(INKC,vC.rgb,t.r); ${OUT('a', 'mix(1.,max(vSolid,.8),t.r)')} }`;

// ---- things painted on the ground: always thin and drawn underneath the enemy's telegraphs ----------
export const groundVS = COMMON + GROUND + /* glsl */`
attribute vec4 a0,a1,a2,a3; // pos t0 | radius life type seed | rgb alpha | p0 p1 p2 p3
varying vec2 vP; varying vec4 vC; varying vec4 vE; varying vec3 vT; varying float vR;
void main(){
  float age=uT-a0.w, life=a1.y, k=life<0.?0.:age/max(life,1e-4);
  if(a1.x<=0.||age<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 p=vec3(a0.x+position.x*a1.x, a0.y, a0.z+position.z*a1.x);
  p.y=ground(p.xz,a0.y)+.07+mod(a1.w,1.)*.04;
  vP=position.xz; vC=a2; vE=a3; vT=vec3(k,a1.z,a1.w); vR=a1.x;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z-=.0010*gl_Position.w;
}`;
export const groundFS = COMMON + CLEAR + /* glsl */`
varying vec2 vP; varying vec4 vC; varying vec4 vE; varying vec3 vT; varying float vR;
// a pen line of world width w around radius q, with a wavering hand and gaps where the ink ran out
float penRing(float r,float an,float q,float w,float sd,float gap){ float n=vnoise(vec2(an*2.2+sd*7.,sd*3.)), m=vnoise(vec2(an*9.+sd*5.,r*vR*6.)); float ww=w*(.45+.9*n)/vR; float d=abs(r-q-(n-.5)*.05); return smoothstep(ww,ww*.55,d)*smoothstep(gap,gap+.16,m+.12); }
void main(){
  float k=vT.x, ty=vT.y, sd=vT.z; vec2 p=vP; float r=length(p), an=atan(p.y,p.x); vec3 c=vC.rgb; float a=0., solid=1.;
  if(r>1.) discard;
  if(ty<.5){ // 0 thin rough ring, racing outwards
    float e=(1.-pow(max(0.,1.-k),2.6))*.94; float w=mix(.26,.10,k)*min(1.6,.6+vR*.12);
    float l=penRing(r,an,e,w,sd,.12+.5*k), l2=penRing(r,an,e*.86,w*.4,sd+3.,.40+.4*k); float ink=penRing(r,an,e-.10/vR,w*1.1,sd+1.,.15+.5*k);
    a=max(max(l,l2*.8),ink*.55)*(1.-k*k); c=mix(INKC,c,max(l,l2)); }
  else if(ty<1.5){ // 1 ink blot
    float n=vnoise(p*4.+sd*17.)*.55+vnoise(p*11.+sd*7.)*.3; float ray=vnoise(vec2(an*5.+sd*9.,sd*4.)); float edge=r*(1.25-ray*.75)+n*.42; float body=smoothstep(.66,.60,edge); float drops=step(.80,vnoise(p*9.+sd*31.))*smoothstep(1.,.7,r)*step(.5,r);
    float grow=smoothstep(0.,.06,k); a=max(body,drops)*step(r,grow)*(k<.55?1.:1.-(k-.55)/.45)*.55; c=INKC; }
  else if(ty<2.5){ // 2 chalk circle: two thin lines, hand-made ticks
    float t=vE.x; float rim=penRing(r,an,.955,.10,floor(sd*9.),.10), rim2=penRing(r,an,.90,.045,floor(sd*9.)+2.,.25); float seg=abs(fract(an/6.2831853*18.+t*.05)-.5); float tick=smoothstep(.09,.04,seg)*step(.80,r)*step(r,.875)*step(.35,vnoise(vec2(floor(an/6.2831853*18.+t*.05),3.)));
    float pulse=fract(t*.55); float ring=penRing(r,an,.2+pulse*.7,.07,sd+2.,.42)*(1.-pulse); a=max(max(rim*.75,rim2*.5),max(tick*.4,ring*.4))*vC.a; }
  else if(ty<3.5){ // 3 hoarfrost: cracks racing out from the centre
    float e=1.-pow(1.-min(1.,k*2.4),3.); float bend=an+(vnoise(p*5.+sd*3.)-.5)*.9; float sp=abs(fract(bend/6.2831853*11.+sd)-.5)*2.; float ww=(.10+.16*r)*(1.15-r)/max(r,.12)*.33; float vein=smoothstep(1.-ww,1.-ww*.45,sp); float side=abs(fract(r*7.+sp*1.8+sd)-.5)*2.; float tw=smoothstep(.86,.95,side)*smoothstep(.45,.8,sp);
    float rim=penRing(r,an,e*.95,.09,sd,.25); a=max(max(vein,tw*.7)*step(r,e*.95),rim*.9)*(k<.5?1.:1.-(k-.5)/.5)*.8; float hz=(.5+.5*vnoise(p*7.+sd))*.13*step(r,e*.95)*(1.-k); a=max(a,hz); }
  else if(ty<4.5){ // 4 cinders: charred paper with gold crawling through it
    float t=vE.x; float n=vnoise(p*3.4+sd*9.)*.6+vnoise(p*8.+sd*5.)*.4; float edge=smoothstep(1.02,.66,r+n*.42); float crawl=vnoise(p*6.+vec2(sd*5.,t*.7))*.6+vnoise(p*13.-vec2(t*.5,sd))*.4; float glow=smoothstep(.09,.02,abs(crawl-.5));
    float lit=glow*vC.a; if(edge<.05) discard; c=mix(INKC*2.,c*1.5,lit); a=edge*mix(.42,.85,lit)*min(1.,vC.a*1.6); }
  else if(ty<5.5){ // 5 ink whirlpool
    float t=vE.x; float sw=an*2.+log(max(r,.03))*4.5+t*5.; float br=bristle(sw*.35,r*2.6,1.); float arm=smoothstep(.30,.62,sin(sw)*.5+.5+(br-.5)*.8); float edge=smoothstep(1.,.80,r+(br-.5)*.3); float line=smoothstep(.10,.03,abs(sin(sw)*.5+.5-.42+(br-.5)*.25))*smoothstep(.2,.4,r);
    c=mix(INKC,c,line*.9); a=max(arm*.62,line*.8)*edge*vC.a; float core=smoothstep(.34,.26,r+(br-.5)*.1); a=max(a,core*vC.a); c=mix(c,INKC,core); }
  else if(ty<6.5){ // 6 dry-brush flash
    float br=bristle(an*.8,r*1.5,sd); a=smoothstep(.3+k*.7,.6+k*.7,br+(1.-r)*.6)*(1.-k)*smoothstep(1.,.6,r)*.8; }
  else if(ty<7.5){ // 7 broken gold ring around something that is open to attack
    float t=vE.x; float sg=an/6.2831853*7.+t*.12; float cut=step(.16,fract(sg)); a=max(penRing(r,an,.93,.14,floor(sg),.08)*cut,smoothstep(.10,.04,abs(fract(sg)-.58))*step(.74,r)*step(r,.88)*.9)*vC.a; }
  else if(ty<8.5){ // 8 star of cracks
    float sg=an/6.2831853*9.+sd*3.+(vnoise(p*6.+sd*9.)-.5)*.9; float id=floor(sg); float len=.45+.55*hash(vec2(id,floor(sd*31.))); float w=(1.-r/len)*.30; float d=abs(fract(sg)-.5); a=smoothstep(w,w*.6,d)*step(r,len)*(1.-k); float ink=smoothstep(w*1.9,w*1.2,d)*step(r,len)*(1.-k); c=mix(INKC,c,a); a=max(a,ink*.6); }
  else { // 9 focus: a draining brushed circle. p0 phase, p1 fraction left
    float u=fract(an/6.2831853+.25); float left=vE.y; float br=bristle(u*4.,r*9.,2.); float w=.05+.05*sin(3.14159*min(1.,u/max(left,.01))); float d=abs(r-.86); a=smoothstep(w,w*.5,d+(br-.5)*.05)*step(u,left)*smoothstep(.12,.3,br+.1)*vC.a; float ink=smoothstep(w*1.7,w*1.3,d)*step(u,left+.004)*vC.a; c=mix(INKC,c,a); a=max(a,ink*.45); }
  if(ty<.5||(ty>2.5&&ty<3.5)||(ty>5.5&&ty<6.5)||(ty>7.5&&ty<8.5)||(ty>.5&&ty<1.5)) a*=vC.a;
  a*=mix(1.,uDim,.7); if(a<.02) discard; ${OUT('a', 'solid')}
}`;

// ---- lumpy spheres: torn-paper blasts, singularities, domes ----------------------------------------
export const orbVS = COMMON + /* glsl */`
attribute vec4 a0,a1,a2; // pos t0 | radius life type seed | rgb alpha
varying vec3 vN; varying float vD; varying vec3 vV; varying vec4 vC; varying vec3 vT;
void main(){
  float age=uT-a0.w, life=a1.y, k=life<0.?0.:age/max(life,1e-4);
  if(a1.x<=0.||age<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float ty=a1.z, s=a1.x; vec3 n=normalize(position); float lump=0.;
  if(ty<.5){ s*=1.-pow(1.-min(1.,k*1.8),3.); lump=(vnoise(n.xy*3.1+a1.w*13.)+vnoise(n.yz*3.1+a1.w*7.))*.5-.35; s*=1.+lump*.95; }
  else if(ty>1.5) s*=1.-pow(max(0.,1.-k),3.);
  vec3 p=a0.xyz+n*s*(ty>1.5&&ty<2.5?vec3(1.,.55,1.):vec3(1.)); if(ty<.5) p.y+=k*a1.x*.25;
  vN=n; vD=smoothstep(1.5,5.5,distance(cameraPosition,p)); vV=normalize(cameraPosition-p); vC=a2; vT=vec3(k,ty,a1.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
export const orbFS = COMMON + CLEAR + /* glsl */`
varying vec3 vN; varying float vD; varying vec3 vV; varying vec4 vC; varying vec3 vT;
void main(){
  float k=vT.x, ty=vT.y; float f=1.-abs(dot(normalize(vN),vV)); vec3 c; float a, solid=1.;
  if(ty<.5){ vec2 q=vN.xy*1.3+vN.zz*vec2(.9,-.7); float n=vnoise(q*3.2+vT.z*20.)*.62+vnoise(q*8.5+vT.z*9.)*.38; // sheets of paper tearing open
    float tear=smoothstep(.05,1.,k)*1.05; float g=n-tear; if(g<0.) discard; float rim=smoothstep(.055,.02,g); float ink=smoothstep(.12,.075,g)*(1.-rim); float layer=n+(1.-f)*.30-k*.5;
    c=mix(vC.rgb*.55,vC.rgb,smoothstep(.42,.50,layer)); c=mix(c,vec3(.93,.82,.62),smoothstep(.70,.76,layer)); c=mix(c,INKC,smoothstep(.70,.86,f)); c=mix(c,INKC,ink); c=mix(c,vec3(.86,.78,.62),rim); a=vC.a; }
  else if(ty<1.5){ float rim=smoothstep(.62,.86,f+(vnoise(vN.xy*7.+uT*3.)-.5)*.3); c=mix(INKC,vC.rgb,rim); a=1.; }
  else if(ty<2.5){ float n=bristle(atan(vN.x,vN.z)*2.,vN.y*2.,vT.z); a=smoothstep(.62,.9,f+(n-.5)*.5)*(1.-k)*vC.a*.8; c=vC.rgb; }
  else { float n=vnoise(vN.xy*5.+vT.z*9.); a=(1.-k)*smoothstep(.95,.55,f+(n-.5)*.5)*vC.a; c=vC.rgb; solid=.8; }
  a*=(ty>.5&&ty<1.5)?1.:clearView(1.)*vD; if(a<.03) discard; ${OUT('a', 'solid')}
}`;

// ---- brushed slash arcs ---------------------------------------------------------------------------
export const arcVS = COMMON + /* glsl */`
attribute vec4 a0,a1,a2,a3; // pos t0 | yaw roll radius life | rgb type | arcAngle thickness dir seed
varying vec2 vU; varying vec4 vC; varying vec3 vT; varying float vD;
void main(){
  float age=uT-a0.w, life=a1.w, k=life<0.?0.:age/max(life,1e-4);
  if(a1.z<=0.||age<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float u=position.x, v=position.y; float th=a3.y*pow(sin(3.14159*clamp(u*.96+.02,0.,1.)),.7)*(a2.w<.5?1.-k*.35:1.);
  float r=a1.z*(1.-th*(1.-v))*(a2.w<.5?.88+.12*min(1.,k*5.):1.); float an=(u-.5)*a3.x*a3.z;
  vec3 p=vec3(sin(an)*r,0.,cos(an)*r); if(a2.w>.5&&a2.w<1.5) p.z-=a1.z*.6; // flying crescents pivot on their own centre
  p.y+=sin(3.14159*u)*.12*(1.-v);
  float cr=cos(a1.y),sr=sin(a1.y); p=vec3(p.x*cr-p.y*sr, p.x*sr+p.y*cr, p.z); float cy=cos(a1.x),sy=sin(a1.x);
  p=vec3(p.x*cy+p.z*sy, p.y, -p.x*sy+p.z*cy)+a0.xyz;
  vU=vec2(u,v); vC=a2; vT=vec3(k,a3.w,a1.z); vD=smoothstep(1.,4.5,distance(cameraPosition,p)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
export const arcFS = COMMON + CLEAR + /* glsl */`
varying vec2 vU; varying vec4 vC; varying vec3 vT; varying float vD;
void main(){
  float k=vT.x, u=vU.x, v=vU.y; vec3 c=vC.rgb; float dry, fade, br;
  if(vC.w<.5){ float head=min(1.,k*3.6)*1.04, tail=head-u; if(tail<0.) discard; fade=smoothstep(.30,1.,k); br=bristle(u*1.4,v,vT.y); dry=tail*.42+fade*.75+(1.-v)*.42; }
  else { fade=smoothstep(.75,1.,k); br=bristle(u*1.2-uT*1.5,v,vT.y); dry=abs(u-.5)*.75+(1.-v)*.50+fade*.8; }
  float m=br+.26-dry*.78; float body=smoothstep(0.,.05,m)*smoothstep(1.,.95,v); // bristles split towards the tail and the inner edge
  float wet=smoothstep(.05,.17,m)*smoothstep(.16,.34,v)*smoothstep(.985,.93,v); // what is not wet with colour is the ink under it
  c=mix(INKC,c,wet); float a=body*(1.-fade*fade)*clearView(1.)*vD; if(a<.05) discard; ${OUT('a', '1.')}
}`;

// ---- ribbons: long brush beams, lightning segments, blade cuts --------------------------------------
export const ribbonVS = COMMON + /* glsl */`
attribute vec4 a0,a1,a2,a3; // A t0 | B life | rgb width | type seed taperIn taperOut
varying vec2 vU; varying vec3 vC; varying vec4 vT; varying float vW, vD;
void main(){
  float age=uT-a0.w, life=a1.w, k=life<0.?0.:age/max(life,1e-4);
  if(a2.w<=0.||age<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 A=a0.xyz,B=a1.xyz; vec3 d=B-A; float L=length(d); d/=max(L,1e-4); vec3 p=mix(A,B,position.x);
  vec3 s=normalize(cross(d,cameraPosition-p)+vec3(1e-5)); float w=a2.w; if(a3.x<.5) w*=k<.1?.4+k*6.:1.-(k-.1)*.7;
  p+=s*position.y*w; if(a3.x<1.5&&a3.x>.5) p+=d*(position.x-.5)*w*.5;
  vU=vec2(position.x,position.y*2.); vC=a2.rgb; vT=vec4(k,a3.x,a3.y,L); vW=w; vD=smoothstep(1.5,5.,distance(cameraPosition,p)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
export const ribbonFS = COMMON + CLEAR + /* glsl */`
varying vec2 vU; varying vec3 vC; varying vec4 vT; varying float vW, vD;
void main(){
  float k=vT.x, ty=vT.y, y=abs(vU.y), u=vU.x, a, wet; vec3 c=vC;
  if(ty<.5){ float br=bristle(u*vT.w*.12-k*.6,vU.y*.7+.5,vT.z); float m=br+.42-y*.45-smoothstep(.15,1.,k)*.95-smoothstep(.8,1.,u)*.5; a=smoothstep(0.,.06,m)*smoothstep(1.,.9,y)*smoothstep(0.,.015,u); wet=smoothstep(.05,.14,m)*smoothstep(.90,.76,y); }
  else if(ty<1.5){ float gone=k<.55?1.:step(.2+.5*k,hash(vec2(floor(u*3.),vT.z))+.25); a=(1.-smoothstep(.6,1.,k))*gone; wet=smoothstep(.55,.40,y); }
  else { float w=pow(max(0.,sin(3.14159*u)),.8); float head=min(1.,k*5.); if(u>head) discard; float yy=y/max(w,.02); if(yy>1.) discard; float br=bristle(u*1.5,vU.y*.8+.5,vT.z); float m=br+.45-yy*.4-smoothstep(.2,1.,k+(1.-u)*.2)*.95; a=smoothstep(0.,.06,m); wet=smoothstep(.05,.16,m)*smoothstep(.78,.60,yy); }
  c=mix(INKC,c,wet); a*=clearView(.7)*vD; if(a<.04) discard; ${OUT('a', '1.')}
}`;

// ---- tornado: loops of ink wound round nothing -------------------------------------------------------
export const funnelVS = COMMON + /* glsl */`
attribute vec4 a0,a1,a2; // pos seed | radius height fade spin | rgb _
varying vec2 vU; varying vec4 vC; varying float vF; varying float vD;
void main(){
  if(a1.x<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float h=position.y; float r=(.14+.70*pow(max(0.,h),1.2))*a1.x; float t=uT*3.+a0.w*20.;
  vec3 p=vec3(position.x*r+sin(t+h*3.6)*.24*a1.x*h, h*a1.y, position.z*r+cos(t*.9+h*3.1)*.24*a1.x*h);
  vU=vec2(uv.x,h); vC=vec4(a2.rgb,a1.z*.5); vF=a0.w; vD=smoothstep(1.5,6.,distance(cameraPosition,p+a0.xyz)); gl_Position=projectionMatrix*viewMatrix*vec4(p+a0.xyz,1.);
}`;
export const funnelFS = COMMON + CLEAR + /* glsl */`
varying vec2 vU; varying vec4 vC; varying float vF; varying float vD;
void main(){ float x=vU.x, y=vU.y; float s=y*6.-x*2.-uT*.0+vF*3., id=floor(s), b=fract(s); float n=vnoise(vec2(fract(x-uT*.55-id*.31)*9.,id*3.+vF)); float ln=.13+.22*n; float d=abs(b-.5)/ln; float gap=smoothstep(.30,.44,n+.12*sin(6.2831*(x-uT*.55-id*.37)));
  float a=smoothstep(1.,.86,d)*gap; if(a<.05) discard; vec3 c=mix(INKC,vC.rgb*(.55+.45*y),smoothstep(.80,.55,d)); a*=.92*vC.a*clearView(.8)*vD; ${OUT('a', '1.')} }`;

// ---- lettering --------------------------------------------------------------------------------------
export const textVS = /* glsl */`
uniform float uT; uniform vec2 uRes;
attribute vec4 a0,a1,a2,a3; // pos t0 | glyph xOff scale life | rgb style | driftX driftY tilt _
varying vec2 vUv; varying vec3 vC; varying float vA;
void main(){
  float age=uT-a0.w, k=age/max(a1.w,1e-4); if(a1.w<=0.||age<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec4 c=projectionMatrix*viewMatrix*vec4(a0.xyz,1.); if(c.w<.6){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float unit=uRes.y/360.; float far=clamp(13./c.w,.72,1.2); float s=a1.z*unit*far;
  float pop=1.+(a2.w>.5?.9:.3)*exp(-age*15.); pop*=min(1.,.4+age*20.);
  float up=(1.-exp(-age*4.)); vec2 off=vec2(a3.x*up,a3.y*up)*unit; if(a2.w>1.5) off.x+=sin(age*60.)*2.*unit*exp(-age*7.);
  vec2 px=vec2(a1.y+position.x*8.,position.y*10.)*s*pop; float cs=cos(a3.z),sn=sin(a3.z); px=mat2(cs,sn,-sn,cs)*px+off;
  gl_Position=vec4(c.xy/c.w+px*2./uRes,0.,1.);
  vUv=vec2((mod(a1.x,16.)+position.x+.5)/16.,1.-(floor(a1.x/16.)+.5-position.y)/4.); vC=a2.rgb; vA=1.-smoothstep(.65,1.,k);
}`;
export const textFS = COMMON + /* glsl */`
uniform sampler2D uTex; varying vec2 vUv; varying vec3 vC; varying float vA;
void main(){ vec4 t=texture2D(uTex,vUv,-.6); float a=t.a*vA; if(a<.03) discard; vec3 c=mix(INKC,vC,smoothstep(.35,.75,t.r)); ${OUT('a', '1.')} }`;
