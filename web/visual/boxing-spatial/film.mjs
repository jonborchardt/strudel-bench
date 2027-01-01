// How boxing-spatial is lit and printed: a `look` for limner-spatial's renderer (gl.mjs), which goes on doing the bodies,
// the faces and everything drawn on skin and cloth. Here nothing is lit by a sun. A place has up to LAMPS practical
// lights (a bulb is a point, a tube a line), the first of them casts the shadows, and the air is thick enough to see them in:
//   the scene    linear light with distance in alpha, four samples a pixel; what the floor or a looking glass shows is drawn
//                first, at half the size, from the other side of it (and may be shown other people than the room holds)
//   the air      at half the size: smoke lit by every lamp, the key's marched through its own shadow map, so a head in front
//                of the bulb throws a dark shaft; and the dark that gathers in corners
//   the lens     a real aperture: near and far go soft, the focus is pulled by the world
//   the print    a tired copy of a copy: highlights bleed red, the blacks are crushed and green, tungsten goes to dirty amber,
//                grain, weave, dust, a frame that slips in the gate
// Everything is a function of what frame() is told: nothing is carried from one frame to the next.
export const LAMPS = 8;

const COMMON = `
uniform sampler2D uNz; float nz(vec2 p){ return texture(uNz,p).r; } float fbm(vec2 p){ return nz(p)*.55+nz(p*2.13+.37)*.28+nz(p*4.7+.71)*.17; }
uniform vec4 uLa[${LAMPS}],uLb[${LAMPS}],uLc[${LAMPS}]; uniform vec3 uLd[${LAMPS}]; uniform int uNL; uniform highp sampler2DShadow uKey; uniform mat4 uKeyM; uniform float uClock;
// a lamp runs from uLa to uLb; uLc is its light at a metre and the cosine it is shaded to (-2: bare); uLa.w how far it carries, uLb.w how thick it is
vec3 nearest(int i,vec3 p){ vec3 d=uLb[i].xyz-uLa[i].xyz; return uLa[i].xyz+d*clamp(dot(p-uLa[i].xyz,d)/max(dot(d,d),1e-3),0.,1.); }
float shaded(int i,vec3 l){ float k=uLc[i].w; return k<-1.5?1.:smoothstep(k-.16,k+.12,dot(-l,uLd[i])); }
float keyed(vec3 w){ vec4 s=uKeyM*vec4(w,1); if(s.w<=1.) return 1.; vec3 q=s.xyz/s.w*.5+.5; if(any(lessThan(q.xy,vec2(.004)))||any(greaterThan(q.xy,vec2(.996)))) return 1.; return textureLod(uKey,q,0.); }`;

const SCENE = `
${COMMON}
uniform vec4 uClip; uniform vec3 uSky,uGround; uniform vec2 uRes; uniform sampler2D uRef; uniform float uWet,uSweat,uGlow,uMirror,uCrack,uFolk; uniform vec4 uBlood,uBlood2; uniform vec3 uWrist;
// what a blow opened: under the nose, at the lip, over the brow, and on the knuckles that did it. uBlood: how much of the first three, and the side; uBlood2: the knuckles, how red the cheek is, how dry it all is
float run(vec2 p,float y0,float l,float x0,float w){ float d=p.x-x0-(nz(vec2(p.y*.045,x0))-.5)*1.1; float t=(y0-p.y)/max(l,.01); return smoothstep(w,w*.45,abs(d)*(1.+.7*t))*smoothstep(-.06,.02,t)*(1.-smoothstep(.88,1.,t)); }
float blooded(vec3 h){ float s=uBlood.w,my=uFace.y,B=0.; if(h.z>3.&&h.y>-26.){ vec2 p=h.xy; float a=uBlood.x,b=uBlood.y,d=uBlood.z;
  if(a>0.){ B=max(B,run(p,my+4.4,1.5+8.*a,s*1.5,.34+.26*a)); if(a>.6) B=max(B,run(p,my+4.4,7.*(a-.5),-s*1.4,.4)); B=max(B,.55*a*smoothstep(.50,.66,nz(p*.05))*smoothstep(3.6,.8,length((p-vec2(s*.8,my+2.2))*vec2(.8,1.)))); }
  if(b>0.){ vec2 q=p-vec2(s*uM.x*.5,my-.2); B=max(B,min(1.,b*2.)*smoothstep(1.,.55,length(q/vec2(1.3,.55)))); B=max(B,run(p,my-.2,1.+5.*b,s*uM.x*.56,.24+.22*b)); }
  if(d>0.){ vec2 q=p-vec2(s*8.,4.4); q=vec2(q.x*s,q.y)*mat2(.94,-.34,.34,.94); B=max(B,min(1.,d*2.)*smoothstep(1.,.5,length(q/vec2(1.5,.32)))); B=max(B,run(p,4.2,1.+9.5*d,s*9.3,.22+.24*d)); } } return B; }
// the skin, the cloth and the walls under one rule: how rough, how much comes straight back, how far light creeps round
vec3 light(vec3 p,vec3 n,vec3 v,vec3 c,float rough,float f0,float creep,float ao,float hair){ vec3 sum=c*mix(uGround,uSky,n.y*.5+.5)*ao; float a2=rough*rough; a2*=a2; float nv=max(dot(n,v),.04);
  float sh=0.; { vec3 l0=normalize(nearest(0,p)-p); vec3 q=p+n*2.2+l0*1.5; for(int k=0;k<5;k++){ float a=float(k)*2.4+fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)*6.28,r=sqrt(float(k)+.4)*1.7; sh+=keyed(q+vec3(cos(a),0.,sin(a))*r); } sh/=5.; }
  for(int i=0;i<uNL;i++){ vec3 q=nearest(i,p),L=q-p; float d2=dot(L,L),d=sqrt(d2); if(d>uLa[i].w) continue; vec3 l=L/d; float w=1.-d/uLa[i].w,e=1e4/(d2+2600.)*w*w*shaded(i,l)*(i==0?sh:1.); if(e<.0004) continue;
    float nl=dot(n,l),df=max(0.,(nl+creep)/(1.+creep)); vec3 col=uLc[i].rgb*e; vec3 body=c*df; if(creep>.2) body*=mix(vec3(1.12,.80,.68),vec3(1),smoothstep(-.1,.45,nl)); // the edge of a shadow on skin is blood
    vec3 r=reflect(-v,n),ab=uLb[i].xyz-uLa[i].xyz; vec3 ls=l; if(dot(ab,ab)>1.){ vec3 A=uLa[i].xyz-p; float rb=dot(r,ab),t=clamp((dot(r,A)*rb-dot(A,ab))/max(dot(ab,ab)-rb*rb,1e-3),0.,1.); ls=normalize(A+ab*t); }
    vec3 h=normalize(ls+v); float nh=max(dot(n,h),0.),g=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.)),fr=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.),sp=min(g*fr/(4.*max(nv,.25)),14.)*max(nl,0.);
    if(hair>0.){ vec3 t=normalize(vec3(0,1,0)-n*n.y+1e-3); float s=dot(t,h); sp=pow(sqrt(max(0.,1.-s*s)),60.)*.07*hair*max(nl+.2,0.); }
    sum+=col*(body*ao+vec3(sp)*mix(1.,ao,.6)); } return sum; }
vec3 tilt(vec3 n,float h,float k){ vec3 dx=dFdx(vW),dy=dFdy(vW),r1=cross(dy,n),r2=cross(n,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-k*g); }
bool plain(){ if(dot(uClip.xyz,vW)+uClip.w<0.) discard; if(uFolk<.5&&uMat>22.5&&uMat<23.5){ o=vec4(vC*uTint*uGlow,length(vW-uEye)); return true; } if(uMat>23.5&&uMat<24.5){ o=vec4(vC*uTint,uAlpha*vA); return true; } return false; }
bool looked(vec3 c,vec3 n,vec3 v){
  float dist=length(uEye-vW); c=pow(max(c,0.),vec3(2.2)); float ao=vA;
  if(uFolk>.5){ // ---- somebody
    vec3 hd=(vP-uHead.xyz)/uHead.w; bool mouth=uMat>22.5; if(mouth) c*=.45; bool skin=uMat<1.5||abs(uMat-5.)<.5||abs(uMat-4.)<.6; float rough=.92,f0=.03,creep=.06,hair=0.; if(uMetal>.5){ rough=.38; f0=.6; }
    if(uMat>2.5&&uMat<3.5){ vec3 d=normalize(vP-uE.xyz); float a=acos(clamp(d.z,-1.,1.))/uIrisR,w=fwidth(a)+.02; vec3 ir=pow(uIris,vec3(2.2)); ir=mix(vec3(dot(ir,vec3(.3,.6,.1))),ir,.42)*.62; c=vec3(.40,.35,.28); c=mix(c,ir*.35,1.-smoothstep(.56-w,.56+w,a)); c=mix(c,ir,1.-smoothstep(.44-w,.44+w,a)); c=mix(c,vec3(.004),1.-smoothstep(uPupil-w,uPupil+w,a*uIrisR)); c*=mix(.55,1.,smoothstep(1.5,.6,length(d.xy*vec2(1.,1.25))*2.2)); rough=.13; f0=.05; creep=.1; o=vec4(light(vW,n,v,c,rough,f0,creep,mix(.55,1.,ao),0.),dist); return true; }
    if(uMat>3.5&&uMat<4.5) c=mix(c,vec3(.012,.006,.005),.9*(1.-cut(vP.y-uE.y-(.15*smoothstep(0.,.12,uLid[9]-abs(vP.x-uE.x)/uE.w)+lidEdge())*uE.w,.0))*step(abs(vP.x-uE.x)/uE.w,uLid[9])*step(uE.z+.35*uE.w,vP.z));
    if(skin){ float g=dot(c,vec3(.3,.6,.1)); c=mix(vec3(g),c,.60); float pores=nz(vP.xy*.11+vP.z*.07),run=nz(vec2(vP.x*.05+vP.z*.03,vP.y*.012)); n=tilt(n,pores*.045+run*.07*uSweat,1.); c*=.86+.28*fbm(vP.xy*.013+vP.zz*.011); rough=mix(.60,.27,uSweat*smoothstep(.30,.62,run*.6+pores*.4)); f0=.035+.02*uSweat; creep=.32;
      float B=uFlex<3.5&&uBlood.x+uBlood.y+uBlood.z>0.?blooded(hd):0.; if(uBlood2.x>0.){ vec2 w=vec2(abs(vP.x)-uWrist.x,vP.y-uWrist.y)/uWrist.z; float l=dot(w,vec2(.643,-.766)); if(abs(l-9.)<4.) B=max(B,uBlood2.x*.85*smoothstep(.50,.64,nz(vP.xz*.045+vP.y*.03))*smoothstep(6.5,8.5,l)*(1.-smoothstep(11.,12.5,l))); }
      c=mix(c,c*vec3(.92,.42,.40),uBlood2.y*.8*smoothstep(7.,1.5,length(hd-vec3(uBlood.w*10.,-5.,8.)))); c=mix(c,mix(vec3(.085,.003,.003),vec3(.03,.005,.004),uBlood2.z),min(1.,B*1.25)); rough=mix(rough,mix(.34,.75,uBlood2.z),B); /* dark and not very shiny: bright, or with a highlight on it, it prints pink */ }
    else if(uMat>1.5&&uMat<2.6){ float st=nz(vec2(atan(hd.x,hd.z)*3.,hd.y*.012)); c*=.35+.9*st; rough=1.; f0=.012; hair=.5+.8*uSweat; }
    else if(uStuff>1.5&&uStuff<2.5){ rough=.42; f0=.05; n=tilt(n,nz(vP.xy*.06+vP.z*.05)*.25,1.); }
    else { float f=nz(vP.xy*vec2(.05,.012)+vP.zz*.021)+.4*nz(vP.xy*.16); n=tilt(n,f*.42,1.); c*=.78+.36*fbm(vP.xy*.009+vP.z*.008); c*=mix(1.,.45+.55*smoothstep(.25,.6,fbm(vP.xy*.021+.3)),.55*uSweat); } // sweat goes through cloth in patches
    ao=mix(.25,1.,smoothstep(.12,.95,ao)); o=vec4(light(vW,n,v,c,rough,f0,creep,ao,hair),dist); return true; }
  // ---- somewhere: vP is in the place's own centimetres, so every stain stays where it is
  vec3 g=normalize(vN); vec2 q=abs(g.y)>.7?vP.xz:abs(g.x)>.7?vP.zy:vP.xy; float up=step(.7,g.y),rough=.93,f0=.03,h=0.,wet=0.,px=dist*.0016,near=smoothstep(2.2,.4,px);
  float big=fbm(q*.0011+g.xz*.3),mid=fbm(q*.0052+.31),fine=fbm(q*.031);
  float streak=nz(vec2(q.x*.017,q.y*.0011))*.6+nz(vec2(q.x*.043,q.y*.0023))*.4; // what has run down it for years
  if(uMat<30.5){ // concrete, on the floor: worn, cracked, patched, and wet where it is lowest
    c*=.55+.75*mid; c*=.80+.4*fine; float cr=abs(nz(q*.0021+.17)-.5)+abs(nz(q*.009)-.5)*.12; float line=1.-smoothstep(.0015,.006+px*.004,cr); c*=1.-.65*line*near; h=fine*.9-line*1.2; float low=big*.62+mid*.38; wet=smoothstep(.60-.24*uWet,.66-.20*uWet,low)*step(.02,uWet); c*=mix(1.,.36,wet); c*=mix(1.,.62,smoothstep(.52,.70,nz(q*.0034+.6))*.8); }
  else if(uMat<31.5){ // concrete, standing: the boards it was poured in, tie holes, damp
    float b=fract(q.y/61.),s=smoothstep(.012,.03+px*.02,min(b,1.-b)); vec2 t=abs(fract(q/vec2(122.,61.))-.5)*vec2(122.,61.); float hole=smoothstep(3.2,2.4,length(t)); c*=.5+.8*mid; c*=.72+.28*s; c*=1.-.7*hole; c*=mix(1.,.38+.62*smoothstep(.34,.58,streak),smoothstep(-40.,260.,q.y)*.85); c=mix(c,c*vec3(.50,.62,.42),smoothstep(.55,.72,big+.12*(1.-q.y/300.))*.7); h=fine*.8+(1.-s)*-1.-hole*2.; }
  else if(uMat<32.5){ vec2 bq=q/vec2(23.,8.); bq.x+=.5*mod(floor(bq.y),2.); vec2 f=fract(bq),id=floor(bq),e=min(f,1.-f)*vec2(23.,8.); float m=smoothstep(.45,1.0+px,min(e.x,e.y)),r=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453); c*=mix(vec3(.62),mix(vec3(.62,.55,.52),vec3(1.12,.95,.86),r),mix(.7,m,near)); c*=.55+.7*mid; c*=.5+.6*smoothstep(.3,.62,streak); h=m*1.1+fine*.7; rough=mix(.9,.5,uWet*.7); }
  else if(uMat<33.5){ vec2 bq=q/15.,f=fract(bq),id=floor(bq),e=min(f,1.-f)*15.; float m=smoothstep(.25,.55+px,min(e.x,e.y)),r=fract(sin(dot(id,vec2(269.5,183.3)))*43758.5453); float gone=step(.965,r); c*=mix(vec3(.16,.14,.10),vec3(.86+.14*r),mix(.75,m,near)); c=mix(c,vec3(.10,.095,.08)*(.6+fine),gone); float dirt=smoothstep(.40,.72,streak*.55+big*.5+.16*smoothstep(90.,0.,q.y)); c=mix(c,c*vec3(.42,.36,.20),dirt*.85); rough=mix(.22,.8,max(dirt*.7,gone)); f0=.045; h=m*.6+r*.25*near-gone*1.; wet=up*smoothstep(.62-.2*uWet,.70-.2*uWet,big*.6+mid*.4)*step(.02,uWet); }
  else if(uMat<34.5){ // paint over plaster, two colours, coming away
    float peel=smoothstep(.52,.545,fbm(q*.0043+.13)+.10*smoothstep(150.,0.,q.y)),edge=smoothstep(.505,.525,fbm(q*.0043+.13)+.10*smoothstep(150.,0.,q.y))-peel; if(up<.5&&abs(g.y)<.5) c=mix(c,c*vec3(.34,.42,.36),1.-smoothstep(-1.,1.,q.y-128.)); c=mix(c*(.7+.45*mid),vec3(.17,.155,.13)*(.6+.8*fine),peel); c*=1.-.5*edge; c*=.42+.68*smoothstep(.30,.60,streak); h=-peel*1.4+fine*.25; rough=mix(.55,.95,peel); }
  else if(uMat<35.5){ float rust=smoothstep(.47,.60,mid*.7+streak*.35); c=mix(c*(.75+.4*fine),vec3(.080,.043,.025)*(.5+1.2*fine),rust); rough=mix(.38,.92,rust); f0=mix(.22,.03,rust); h=rust*.8+fine*.3; }
  else if(uMat<36.5){ // a looking glass: what the other side drew, the silver gone in patches, and broken across
    vec2 uv=gl_FragCoord.xy/uRes; float cell=9.,m1=9.; vec2 cq=q*.017*mix(.7,1.4,uCrack); vec2 ic=floor(cq),fc=fract(cq); vec2 who=vec2(0); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 b=vec2(x,y),r=vec2(fract(sin(dot(ic+b,vec2(127.1,311.7)))*43758.5),fract(sin(dot(ic+b,vec2(269.5,183.3)))*43758.5)); float d=length(b+r-fc); if(d<cell){ m1=cell; cell=d; who=r; } else if(d<m1) m1=d; }
    float ln=uCrack*(1.-smoothstep(.004,.018+px*.01,m1-cell)); vec2 off=(who-.5)*.035*uCrack; vec3 r=textureLod(uRef,uv+off,0.).rgb; float worn=smoothstep(.56,.74,fbm(q*.006+.7)+.22*smoothstep(26.,0.,q.y-118.)),dust=fbm(q*.02); r*=vec3(.80,.90,.82)*(1.-.75*worn); vec3 film=light(vW,n,v,vec3(.05,.05,.045)*(dust+worn),.7,.04,.0,1.,0.); o=vec4(mix(r+film,vec3(.004),ln*.9)+film*ln*3.,dist); return true; }
  else if(uMat<37.5){ c*=.6+.6*fine; c*=.7+.5*mid; h=fine*1.2; float low=big*.55+mid*.45; wet=smoothstep(.56-.24*uWet,.70-.24*uWet,low); c*=mix(1.,.45,max(wet,uWet*.6)); rough=mix(.85,.42,uWet); }
  else if(uMat<38.5){ c*=.55+.8*nz(vec2(q.x*.004,q.y*.05)); c*=.75+.4*mid; h=nz(vec2(q.x*.006,q.y*.07))*.5; rough=.8; }
  else { c*=.8+.3*mid; rough=.24+.25*fine; f0=.07; c=mix(c,c*.5+.02,smoothstep(.45,.7,mid)*.5); } // old car paint, rubber, enamel
  n=tilt(n,h,mix(.75,.05,wet)*near); if(wet>0.) n=normalize(mix(n,g,wet*.92)); rough=mix(rough,.09,wet); f0=mix(f0,.04,wet);
  vec3 s=light(vW,n,v,c,rough,f0,0.,ao,0.);
  if(uMirror>.5&&g.y>.7&&uMat<33.6+4.){ float fr=.04+.96*pow(1.-max(dot(n,v),0.),4.),sheen=mix(.10*uWet,1.,wet); vec2 uv=gl_FragCoord.xy/uRes+(n.xz-g.xz)*.05+(vec2(nz(q*.012+uClock*.01),nz(q*.012+.5-uClock*.013))-.5)*.012*wet; vec3 r=vec3(0); for(int i=0;i<5;i++) r+=min(textureLod(uRef,uv+vec2(0.,float(i-2))*mix(.022,.0025,wet)*vec2(1),0.).rgb,vec3(6.)); s+=r/5.*fr*sheen; }
  o=vec4(s,dist); return true; }`;

const VERT = '#version 300 es\nin vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }';
const HEAD = '#version 300 es\nprecision highp float; precision highp sampler2DShadow; in vec2 uv; out vec4 o; uniform sampler2D uSrc,uAir,uBa,uBb; uniform vec2 uRes; float h1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }\n';
const PASSES = {
  // the smoke, and the dark in the corners (alpha): what is nearer than the mean of two opposite neighbours is out in the open
  air: `${HEAD}${COMMON} uniform vec3 uEye,uR,uU,uF; uniform vec2 uTan; uniform float uHaze,uDrift,uJit; uniform vec3 uFog;
void main(){ float dist=textureLod(uSrc,uv,0.).a; if(dist<=0.) dist=2600.; vec2 s=uv*2.-1.; vec3 d=normalize(uR*s.x*uTan.x+uU*s.y*uTan.y-uF); float j=h1(gl_FragCoord.xy+uJit); vec3 sum=vec3(0);
  float D=min(dist,1500.); { vec3 c0=uLc[0].rgb; float st=D/18.; for(int i=0;i<18;i++){ float t=(float(i)+j)*st; vec3 p=uEye+d*t,L=nearest(0,p)-p; float d2=dot(L,L),dl=sqrt(d2),w=max(0.,1.-dl/uLa[0].w); vec2 a=p.xz*.0016+vec2(uDrift*.013,p.y*.0021-uDrift*.021); float k=smoothstep(.22,.80,nz(a)*.6+nz(a*2.7+p.y*.003)*.4); sum+=c0*(1e4/(d2+900.))*w*shaded(0,L/dl)*keyed(p)*(.25+1.7*k)*st*exp(-t*.0009); } }
  for(int i=1;i<uNL;i++){ vec3 m=nearest(i,uEye+d*min(dist*.5,400.)),q=m-uEye; float b=dot(q,d); if(uLb[i].xyz!=uLa[i].xyz){ m=nearest(i,uEye+d*clamp(b,0.,dist)); q=m-uEye; b=dot(q,d); } float h=sqrt(max(dot(q,q)-b*b,0.)+60.),far=min(dist,b+uLa[i].w); float I=(atan((far-b)/h)+atan(b/h))/h*1e4; vec3 mid=uEye+d*clamp(b,0.,dist); sum+=uLc[i].rgb*I*.32*(uLc[i].w<-1.5?1.:.35+.65*shaded(i,normalize(m-mid+1e-3)))*(.5+nz(mid.xz*.0018+vec2(uDrift*.01,mid.y*.002)))*smoothstep(uLa[i].w*1.4,uLa[i].w*.3,h); }
  float occ=0.; float r=clamp(34./dist/uTan.y*.5,.004,.12); for(int i=0;i<7;i++){ float a=(float(i)+j)*.8976*.5*2.,l=r*(.35+.65*fract(float(i)*.618+j)); vec2 e=vec2(cos(a)*uTan.y/uTan.x,sin(a))*l; float p0=textureLod(uSrc,uv+e,0.).a,p1=textureLod(uSrc,uv-e,0.).a,c=dist-(p0+p1)*.5; occ+=clamp(c/16.-.04,0.,1.)*smoothstep(130.,45.,dist-min(p0,p1)); }
  o=vec4(sum*uHaze*1e-4+uFog*(1.-exp(-dist*.0011*uHaze)),1.-min(.86,occ/7.*1.7)); }`,
  mix: `${HEAD} uniform float uHaze; void main(){ vec4 s=texture(uSrc,uv),a=vec4(0); vec2 e=1.6/uRes; for(int i=0;i<4;i++) a+=texture(uAir,uv+e*vec2(i&1,i>>1)*2.-e); a*=.25; float d=s.a<=0.?2600.:s.a; vec3 c=min(s.rgb,vec3(60.)); c*=mix(a.a,1.,smoothstep(1.2,4.,max(c.r,c.g))); o=vec4(c*exp(-d*.00042*uHaze)+a.rgb,d); }`,
  lens: `${HEAD} uniform vec2 uFocus; float coc(float d){ return clamp(abs(1./uFocus.x-1./d)*uFocus.y,0.,.030); }
void main(){ vec4 m=textureLod(uSrc,uv,0.); float c0=coc(m.a),j=h1(gl_FragCoord.xy)*6.28; vec3 s=m.rgb; float w=1.; float R=max(c0,.0); for(int i=0;i<4;i++){ vec2 e=vec2(i&1,i>>1)*2.-1.; float d=textureLod(uSrc,uv+e*.013*vec2(uRes.y/uRes.x,1.),0.).a; if(d<m.a) R=max(R,coc(d)); } if(R<.0009){ o=m; return; }
  for(int i=0;i<30;i++){ float a=float(i)*2.39996+j,r=sqrt((float(i)+.5)/30.)*R; vec4 q=textureLod(uSrc,uv+vec2(cos(a)*uRes.y/uRes.x,sin(a))*r,0.); float k=coc(q.a); if(q.a>m.a) k=min(k,c0*1.1); float g=smoothstep(r-.0012,r+.0012,k)+.0001; s+=min(q.rgb,vec3(12.))*g; w+=g; } o=vec4(s/w,m.a); }`,
  down: `${HEAD} uniform float uT; void main(){ vec3 s=vec3(0); for(int i=0;i<4;i++) s+=min(texture(uSrc,uv+(vec2(i&1,i>>1)*2.-1.)/uRes*.5).rgb,vec3(20.)); s*=.25; o=vec4(s*smoothstep(uT*.5,uT*1.5+.001,max(s.r,max(s.g,s.b))),1.); }`,
  blur: `${HEAD} uniform vec2 uDir; void main(){ vec3 s=texture(uSrc,uv).rgb*.2; for(int i=1;i<7;i++){ float g=.4*exp(-float(i*i)/11.); s+=(texture(uSrc,uv+uDir*float(i)*1.4).rgb+texture(uSrc,uv-uDir*float(i)*1.4).rgb)*g*.52; } o=vec4(s,1.); }`,
  print: `${HEAD} uniform sampler2D uNz; uniform float uFrame,uExpo,uGreen,uSat,uSlip,uBurn,uGhost,uDirt,uBlack; uniform vec2 uSmear;
vec3 pick(vec2 p){ vec3 s=vec3(0); float ca=.0016+.0030*dot(p-.5,p-.5); vec2 e=(p-.5)*ca*2.; for(int i=0;i<6;i++){ vec2 m=uSmear*((float(i)+h1(gl_FragCoord.xy+uFrame))/6.-.5); s+=vec3(textureLod(uSrc,p+m+e,0.).r,textureLod(uSrc,p+m,0.).g,textureLod(uSrc,p+m-e,0.).b); } return s/6.; }
void main(){ float asp=uRes.x/uRes.y,fr=uFrame; vec2 wv=vec2(h1(vec2(fr,1.))-.5,h1(vec2(fr,2.))-.5)*vec2(.0011,.0016); vec2 c=uv-.5; vec2 p=.5+c*(1.-.020+.035*dot(c*vec2(asp,1.),c*vec2(asp,1.)))+wv; p.y+=uSlip; float bar=0.; if(p.y>1.){ p.y-=1.; } else if(p.y<0.) p.y+=1.; if(abs(uSlip)>.001){ float d=min(p.y,1.-p.y); bar=1.-smoothstep(.010,.014,d); }
  vec3 s=pick(p); if(uGhost>.001) s=max(s*(1.-.35*uGhost),mix(s,textureLod(uSrc,.5+(p-.5)*.93+vec2(.045,.01)*uGhost,0.).rgb,.6*uGhost)); vec3 A=texture(uBa,p).rgb,B=texture(uBb,p).rgb; s+=A*.10+B*.085; float hal=dot(B+A*.6,vec3(.4,.4,.2)); s+=vec3(.16,.035,.004)*hal; // the red that bleeds out of a bright edge on film
  s*=uExpo*(1.+.05*(h1(vec2(floor(fr/2.),7.))-.5)); s*=1.-.62*smoothstep(.28,1.08,length(c*vec2(asp*.62,1.))*1.35);
  float g=dot(s,vec3(.30,.59,.11)); s=max(mix(vec3(g),s,uSat),0.);
  s=s*1.35; s=(s*(s*2.35+.02))/(s*(s*2.25+.62)+.16); s=pow(clamp(s,0.,1.),vec3(1./2.05)); // the curve: a long toe that swallows, a shoulder that gives in
  float l=dot(s,vec3(.3,.59,.11)); s+=mix(vec3(-.010,.020,-.002)*uGreen,vec3(.050,.016,-.060),smoothstep(.16,.80,l))*smoothstep(0.,.12,l); s=mix(s,s*vec3(.86,1.04,.84),uGreen*.75*(1.-smoothstep(.35,.95,l))); s=max(s-uBlack,0.)/(1.-uBlack)+vec3(.012,.016,.013);
  { vec2 gp=gl_FragCoord.xy/uRes.y; vec2 o1=vec2(h1(vec2(fr,3.)),h1(vec2(fr,4.))); float n1=texture(uNz,gp*3.4*vec2(1.)+o1).g-.5,n2=texture(uNz,gp*1.7+o1.yx).b-.5; float k=mix(.20,.085,smoothstep(.0,.75,l))*smoothstep(-.02,.10,l+.03); s+=(n1*1.25+n2*.6)*k*vec3(1.,.94,1.06); }
  // what has settled on it, and what it has been dragged over
  { vec2 q=uv*vec2(asp,1.); for(int i=0;i<3;i++){ float a=h1(vec2(floor(fr),float(i)+11.)); if(a>1.-.10*uDirt){ vec2 at=vec2(h1(vec2(fr,float(i)+21.))*asp,h1(vec2(fr,float(i)+31.))); float r=.0015+.006*h1(vec2(fr,float(i)+41.)); float d=length((q-at)*vec2(1.,1.+3.*h1(at)))+.004*(texture(uNz,q*1.3).r-.5); s=mix(s,vec3(i==0?.86:.02),.75*(1.-smoothstep(r*.7,r,d))); } }
    float roll=floor(fr/38.),x=h1(vec2(roll,51.)); if(h1(vec2(roll,52.))<.13*uDirt){ float d=abs(uv.x-x-.0012*sin(uv.y*9.+fr)); s+=vec3(.13,.17,.12)*(1.-smoothstep(.0004,.0011,d))*step(.25,h1(vec2(floor(uv.y*5.+fr*.7),fr))); } }
  if(uBurn>.001){ float e=texture(uNz,uv*.23+.1).r+.5*(1.-abs(uv.x*2.-1.4)); s+=vec3(1.,.36,.08)*smoothstep(1.25-uBurn,1.65-uBurn,e+.25); }
  s=mix(s,vec3(.004),bar); o=vec4(s+(h1(gl_FragCoord.xy)-.5)/255.,1.); }`,
};

const mulM = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
/** Everything as a flat glass shows it: the plane is { n, d }, its own points where n·p = d. */
export const mirrored = ({ n: [x, y, z], d }) => new Float32Array([1 - 2 * x * x, -2 * x * y, -2 * x * z, 0, -2 * x * y, 1 - 2 * y * y, -2 * y * z, 0, -2 * x * z, -2 * y * z, 1 - 2 * z * z, 0, 2 * d * x, 2 * d * y, 2 * d * z, 1]);

/** The scene, beside what every scene has: `lamps` [{ a, b?, color, dir?, cone?, reach, r? }] (the first throws the shadows: `aim` where it looks and `wide` how much of the room it sees), `ambient` { sky, ground, fog }, `glass` { n, d } the plane that shows the room again, `shown` whoever is seen in it (else everybody), `wet`, `haze`, `focus` { at, blur }, `print` { ... the print's own numbers }, `t`. */
const NONE = [0, 0, 0, 0];
export const LOOK = {
  glsl: SCENE,
  start(gl, prog) {
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float targets'); gl.getExtension('OES_texture_float_linear');
    const P = Object.fromEntries(Object.entries(PASSES).map(([k, f]) => [k, prog(VERT, f)])), tri = gl.createBuffer(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, tri); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    for (const p of Object.values(P)) { const at = gl.getAttribLocation(p.P, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0); } gl.bindVertexArray(null);
    // one tile of smooth noise and two of grain, with mips: far off it goes to its mean by itself
    const nz = gl.createTexture(); { const N = 512, d = new Uint8Array(N * N * 4), r = new Float32Array(N * N); let a = 7; const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      for (const [cells, k] of [[16, 0.5], [32, 0.27], [64, 0.15], [128, 0.08]]) { const g = Float32Array.from({ length: cells * cells }, rnd), s = N / cells; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / s, v = y / s, i = Math.floor(u), j = Math.floor(v), f = (t) => t * t * (3 - 2 * t), fu = f(u - i), fv = f(v - j), q = (m, n) => g[((n % cells) * cells) + (m % cells)]; r[y * N + x] += k * ((q(i, j) * (1 - fu) + q(i + 1, j) * fu) * (1 - fv) + (q(i, j + 1) * (1 - fu) + q(i + 1, j + 1) * fu) * fv); } }
      for (let i = 0; i < N * N; i++) { d[i * 4] = 255 * Math.min(1, Math.max(0, (r[i] - 0.5) * 1.75 + 0.5)); d[i * 4 + 1] = 255 * (rnd() + rnd()) / 2; d[i * 4 + 2] = 255 * (rnd() + rnd()) / 2; d[i * 4 + 3] = 255; }
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, nz); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
    const SM = 2048, sh = gl.createTexture(), sf = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, sh); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, SM, SM); for (const [k, v] of [['COMPARE_MODE', 'COMPARE_REF_TO_TEXTURE'], ['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]); gl.bindFramebuffer(gl.FRAMEBUFFER, sf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sh, 0); gl.drawBuffers([gl.NONE]);
    const target = (w, h, { samples = 0, depth = false } = {}) => { const f = gl.createFramebuffer(), rb = [], buf = (fmt) => { const r = gl.createRenderbuffer(); rb.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h); return r; }; gl.bindFramebuffer(gl.FRAMEBUFFER, f); let t = null;
      if (samples) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, buf(gl.RGBA16F)); else { t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); }
      if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, buf(gl.DEPTH_COMPONENT24)); return { f, t, w, h, free() { gl.deleteFramebuffer(f); if (t) gl.deleteTexture(t); rb.forEach((r) => gl.deleteRenderbuffer(r)); } }; };
    let T = null; const targets = (w, h, fine) => { if (T?.w === w && T.h === h && T.fine === fine) return T; if (T) T.all.forEach((x) => x.free()); const q = (d) => [Math.max(2, w >> d), Math.max(2, h >> d)]; T = { w, h, fine, scene: target(w, h, { samples: Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), depth: true }), glass: target(...q(1), { depth: true }), flat: target(w, h), air: target(...q(1)), lit: target(w, h), lens: target(w, h), a0: target(...q(2)), a1: target(...q(2)), b0: target(...q(4)), b1: target(...q(4)) }; T.all = [T.scene, T.glass, T.flat, T.air, T.lit, T.lens, T.a0, T.a1, T.b0, T.b1]; return T; };
    const ints = new Set(['uSrc', 'uAir', 'uBa', 'uBb', 'uNz', 'uKey', 'uRef', 'uNL']), put = (p, u) => { for (const [k, v] of Object.entries(u)) { const at = p.u(k); if (at === null) continue; if (ints.has(k)) gl.uniform1i(at, v); else if (typeof v === 'number') gl.uniform1f(at, v); else gl[`uniform${v.length}fv`](at, v); } }, tex = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
    const into = (t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : T.w, t ? t.h : T.h); }, pass = (name, dst, src, u = {}) => { const p = P[name]; into(dst); gl.useProgram(p.P); tex(4, src.t); put(p, { uSrc: 4, uRes: [dst ? dst.w : T.w, dst ? dst.h : T.h], ...u }); gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const lampsOf = (S) => { const L = S.lamps.slice(0, LAMPS), A = new Float32Array(LAMPS * 4), B = new Float32Array(LAMPS * 4), C = new Float32Array(LAMPS * 4), D = new Float32Array(LAMPS * 3); L.forEach((l, i) => { const b = l.b ?? l.a, d = l.dir ?? [0, -1, 0], n = Math.hypot(...d); A.set([...l.a, l.reach ?? 900], i * 4); B.set([...b, l.r ?? 4], i * 4); C.set([...l.color, l.cone ?? -2], i * 4); D.set(d.map((v) => v / n), i * 3); }); return { n: L.length, A, B, C, D }; };
    const lit = (p, l, S, key) => { gl.uniform4fv(p.u('uLa'), l.A); gl.uniform4fv(p.u('uLb'), l.B); gl.uniform4fv(p.u('uLc'), l.C); gl.uniform3fv(p.u('uLd'), l.D); gl.uniformMatrix4fv(p.u('uKeyM'), false, key); put(p, { uNL: l.n, uNz: 2, uKey: 3, uClock: S.t }); };
    return {
      person(p, o) { if (p.u('uSweat') !== null) { gl.uniform1f(p.u('uSweat'), o.sweat ?? 0); gl.uniform1f(p.u('uFolk'), 1); gl.uniform4fv(p.u('uBlood'), o.blood?.face ?? NONE); gl.uniform4fv(p.u('uBlood2'), o.blood?.more ?? NONE); const W = o.body.rig.wrist(1); gl.uniform3f(p.u('uWrist'), W[0], W[1], o.body.person.build.hands); } },
      thing(p, o) { if (p.u('uGlow') !== null) { gl.uniform1f(p.u('uFolk'), 0); gl.uniform1f(p.u('uGlow'), o.bright ?? 1); gl.uniform1f(p.u('uCrack'), o.crack ?? 0); } },
      frame({ main, deep, view, begin, folk, things, width: W, height: H, solid, air }, S) {
        const t = targets(W, H), cam = S.cam, l = lampsOf(S), K = S.lamps[0], F = S.quality?.fine !== false; tex(2, nz); tex(3, sh);
        const at = K.aim ?? [K.a[0] + 1, K.a[1] - 200, K.a[2] + 1], key = view({ eye: K.from ?? K.a, at, fov: K.wide ?? 2.2 }, 1, 1, 12, 2200);
        gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.bindFramebuffer(gl.FRAMEBUFFER, sf); gl.viewport(0, 0, SM, SM); tex(3, null); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4); begin(deep, key); gl.uniform1f(deep.u('uFlip'), 1); folk(deep); things(deep, solid, S.things.filter((o) => o.glow === undefined && o.shadow !== false)); gl.disable(gl.POLYGON_OFFSET_FILL); tex(3, sh);
        const V = view(cam, W, H, 6, 5200), room = (V1, eye, dst, clip, people, first) => {
          into(dst); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); begin(main, V1); lit(main, l, S, key); tex(5, first ? null : t.glass.t);
          put(main, { uRef: 5, uRes: [dst.w, dst.h], uEye: eye, uClip: clip, uSky: S.ambient.sky, uGround: S.ambient.ground, uWet: S.wet ?? 0, uMirror: !first && S.glass && S.glass.n[1] > 0.5 ? 1 : 0, uFlip: 1, uAlpha: 1, uL: [0, 1, 0], uShade: [0, 0, 0], uFall: 0, uGlow: 1, uCrack: 0, uSweat: 0 }); gl.uniform1i(main.u('uInk'), 1); gl.uniform1i(main.u('uD'), 3);
          things(main, solid, S.things.filter((o) => !(first && o.front))); folk(main, people); gl.enable(gl.BLEND); gl.depthMask(false); things(main, air); gl.depthMask(true); gl.disable(gl.BLEND);
        };
        if (S.glass && S.quality?.mirror !== false) { const M = mirrored(S.glass), e = cam.eye, g = S.glass, k = 2 * (e[0] * g.n[0] + e[1] * g.n[1] + e[2] * g.n[2] - g.d); room(mulM(V, M), e.map((v, i) => v - k * g.n[i]), t.glass, [...g.n, -g.d + 0.5], S.shown ?? S.people, true); }
        else { into(t.glass); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
        room(V, cam.eye, t.scene, [0, 0, 0, 1], S.people, false);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.scene.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.flat.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.disable(gl.DEPTH_TEST); const f = cam.eye.map((v, i) => v - cam.at[i]), n = Math.hypot(...f), fw = f.map((v) => v / n), rl = Math.hypot(fw[2], fw[0]) || 1, r0 = [fw[2] / rl, 0, -fw[0] / rl], u0 = [fw[1] * r0[2] - fw[2] * r0[1], fw[2] * r0[0] - fw[0] * r0[2], fw[0] * r0[1] - fw[1] * r0[0]], c = Math.cos(cam.roll ?? 0), s = Math.sin(cam.roll ?? 0), ty = Math.tan(cam.fov / 2), fr = Math.floor(S.t * 24);
        gl.useProgram(P.air.P); lit(P.air, l, S, key); pass('air', t.air, t.flat, { uEye: cam.eye, uR: r0.map((v, i) => v * c + u0[i] * s), uU: u0.map((v, i) => v * c - r0[i] * s), uF: fw, uTan: [ty * W / H, ty], uHaze: S.haze ?? 1, uDrift: S.t, uJit: fr % 97, uFog: S.ambient.fog });
        tex(5, t.air.t); pass('mix', t.lit, t.flat, { uAir: 5, uHaze: S.haze ?? 1 }); if (F) pass('lens', t.lens, t.lit, { uFocus: [S.focus.at, S.focus.blur] }); const out = F ? t.lens : t.lit;
        pass('down', t.a0, out, { uT: 0.9 }); pass('down', t.b0, t.a0, { uT: 0 }); for (const [x, y] of [[t.a0, t.a1], [t.b0, t.b1]]) for (let k = 0; k < 2; k++) { pass('blur', y, x, { uDir: [1 / x.w, 0] }); pass('blur', x, y, { uDir: [0, 1 / x.h] }); }
        tex(6, t.a0.t); tex(7, t.b0.t); const p = S.print; pass('print', null, out, { uBa: 6, uBb: 7, uNz: 2, uFrame: fr % 4096, uExpo: p.expo ?? 1, uGreen: p.green ?? 0.5, uSat: p.sat ?? 0.8, uSlip: p.slip ?? 0, uBurn: p.burn ?? 0, uGhost: p.ghost ?? 0, uDirt: p.dirt ?? 1, uBlack: p.black ?? 0.05, uSmear: p.smear ?? [0, 0] }); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
      },
    };
  },
};
