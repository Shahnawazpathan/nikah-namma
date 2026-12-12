// Screen-sized world units at z=0 let the embossed seal stay exactly inside the HTML button.
// The painting and paper are independent of this layer and available before it loads.
(() => {
  const T = window.THREE, state = window.nikah;
  if (!T || !window.nikahModels || !state) return;
  const canvas = document.getElementById('scene'), root = document.documentElement;
  const mark = document.getElementById('seal');
  const gl = canvas.getContext('webgl2', {alpha:true,antialias:true,powerPreference:'low-power'});
  if (!gl) return;

  const renderer = new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  const stage = new T.Scene(), camera = new T.PerspectiveCamera(32,1,1,20000);
  const clamp = x => Math.min(1, Math.max(0, x));
  const tau = 2*Math.PI, {sin,cos} = Math;
  let width, height, radius, baseline, portrait, pixel, distance;
  let x=0,y=0,tx=0,ty=0,hover=0,time=0,last=0,request,active=true;
  let seed=5327;
  function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
  const pivot = new T.Group();
  stage.add(pivot);

  // Normals, subtle casting grain, a moving strip reflection and a soft key light.
  const shimmer={value:0};
  function metal(kind) {
    return new T.ShaderMaterial({
      side:T.DoubleSide, uniforms:{time:shimmer},
      defines:{[kind.toUpperCase()]:1},
      vertexShader:`
        varying vec3 N,P;
        void main(){
          P=position; N=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 N,P;
        uniform float time;
        float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
        void main(){
          vec3 n=normalize(N);
          float grain=hash(floor(P.xy*165.))-.5;
          float key=dot(n,normalize(vec3(-.6,.82,.6)));
          float u=n.x*.86+n.y*.42+P.x*.38+P.y*.26-.32*sin(time*.73);
          float shine=exp(-u*u*27.);
          float hot=pow(max(0.,dot(n,normalize(vec3(-.42,.53,.77)))),14.);
          float edge=pow(1.-abs(n.z),2.);
          vec3 color;
          #ifdef INITIAL
            color=mix(vec3(.26,.065,.048),vec3(.58,.22,.2),.25+key*.44+shine*.35);
            color+=vec3(.98,.76,.66)*(hot*.93+edge*.51);
            if(length(P.xy)>.59)color+=vec3(.36,.25,.25);
          #else
            float r=length(P.xy);
            float well=1.-smoothstep(.68,.805,r);
            float ao=mix(.72,1.,smoothstep(.014,.145,P.z));
            float light=.34+key*.53+P.y*.105+grain*.1;
            color=mix(vec3(.43,.128,.085),vec3(1.19,.82,.75),clamp(light,0.,1.));
            color+=vec3(.44,.34,.34)*(shine*.88+hot+edge*.46)*(.98-well*.48);
            color+=well*vec3(.05,.067,.065);
            color*=ao+well*.075;
            color+=vec3(.07,.042,.01)*sin(P.x*7.+P.y*4.+sin(time*.6))*.5;
          #endif
          gl_FragColor=vec4(color,1.);
        }`
    });
  }
  const materials={};
  function binary(s,Type) {
    const raw=atob(s),a=new Uint8Array(raw.length);
    for(let j=0;j<a.length;j++)a[j]=raw.charCodeAt(j);
    return new Type(a.buffer);
  }
  for(const [key,pos,normals,faces] of Object.values(window.nikahModels)) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(Float32Array.from(binary(pos,Int16Array),v=>v/3400),3));
    g.setAttribute('normal',new T.BufferAttribute(binary(normals,Int8Array),3,true));
    g.setIndex(new T.BufferAttribute(binary(faces,Uint16Array),1));
    const mesh=new T.Mesh(g,materials[key]??=metal(key));
    pivot.add(mesh);
  }
  delete window.nikahModels;

  // Soft reflections for the diamond highlights.
  const glow=document.createElement('canvas');
  glow.width=glow.height=128;
  const ctx=glow.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [at,col] of [[0,'#fff9f0'],[.16,'#ffd4c59c'],[.38,'#ff997638'],[.71,'#e5800a13'],[1,'#d7800000']])gradient.addColorStop(at,col);
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const glowMap=new T.CanvasTexture(glow);
  const turnBands=weddingBands(T,stage,glowMap);

  // Small points catch the light along the raised edge and follow the rings.
  const count=290;
  const points=new T.BufferGeometry();
  const coords=new T.BufferAttribute(new Float32Array(count*3),3);
  const sizes=new T.BufferAttribute(new Float32Array(count*2),2);
  const flecks=Array.from({length:count},()=>[rand(),rand(),rand(),rand(),rand()]);
  points.setAttribute('position',coords); points.setAttribute('spec',sizes);
  const pointMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec2 spec;varying float shine;
      void main(){shine=spec.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=spec.x;}`,
    fragmentShader:`varying float shine;
      void main(){
        vec2 p=abs(gl_PointCoord-.5)*2.;float r=length(p);
        float rays=exp(-min(p.x,p.y)*35.)*max(0.,1.-r)*.54;
        float a=(1.-smoothstep(0.,.2,r))+.42*exp(-r*4.)+rays;
        gl_FragColor=vec4(1.,.9+rays*.3,.79+rays*.3,a*shine);
      }`});
  const dust=new T.Points(points,pointMat);dust.frustumCulled=false; stage.add(dust);

  // A single instanced mesh for every curled petal, lit by the same warm and cool sides of the sky.
  stage.add(new T.HemisphereLight(0xfff7f0,0xd99693,2.26));
  const ray=new T.DirectionalLight(0xffe7da,2.25);
  ray.position.set(-.5,1,1);stage.add(ray);
  const petalCount=92, temp=new T.Object3D();
  const petals=new T.InstancedMesh(petalGeometry(),new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.78}),petalCount);
  petals.frustumCulled=false;
  const drift=Array.from({length:petalCount},(_,i)=>{
    petals.setColorAt(i,new T.Color([0xda746b,0xf8b8ae,0xffd8cd,0xf2948d,0xffebdc][i%5]));
    return [rand(),rand(),rand(),rand(),rand(),rand()];
  });
  stage.add(petals);

  const moveSilk=tieSilk(T,stage);
  function measure(){
    const rect=canvas.getBoundingClientRect(),box=mark.getBoundingClientRect();
    width=rect.width;height=rect.height;
    if(!width||!height)return;
    if(box.width){radius=box.width*.5;baseline=height*.5-box.y-box.height*.5}
    portrait=width/height<=.8;
    pixel=Math.min(devicePixelRatio,portrait?1.85:1.4,Math.sqrt(2350000/(width*height)));
    renderer.setPixelRatio(pixel);renderer.setSize(width,height,false);
    distance=.5*height/Math.tan(16*Math.PI/180);
    camera.aspect=width/height;camera.position.z=distance;camera.updateProjectionMatrix();
  }
  function stageProps(t) {
    const k=state.lift;
    moveSilk(state,t,width,height,radius,baseline);
    turnBands(state.union,width,height,baseline);
    pivot.visible = k<.999;
    pivot.rotation.set(-.151+y*.13+sin(t*.86)*.052-k*.79,
      -.055+x*.27+sin(t*.57)*.082+k*tau*.87, -.045+sin(t*.72)*.029+k*.5);
    pivot.scale.setScalar(radius*(1+.066*hover+sin(k*Math.PI)*.55)*(1-k**4));
    pivot.position.set(0,baseline*(1-k*.91),distance*.15*k);
  }
  function stardust(t) {
    const b=state.burst,drop=state.turn;
    const n=portrait?52:110;
    let live=0;
    for(let i=0;i<count;i++){
      let [u,v,r,d,h]=flecks[i],px,py,z,size,alpha;
      if(i<n){
        const side=i%2 ? 1 : -1;
        px=side*width*((portrait?.33:.22)+u*.26)+sin(t*.57+v*22)*6+x*6*d;
        py=((v+t*(.005+r*.012))%1-.5)*height+cos(t*.62+h*14)*7;
        z=d*16;
        size=(6+d*r*27)*(portrait?.74:1);
        alpha=(.5+.5*sin(t*(1+h*2)+r*25))**2*(1-drop);
      }else{
        if(!b||b>=1)break;
        const angle=u*tau+sin(b*3.14)*1.82;
        const reach=(.04+r*.68)*height;
        const braid=Math.sin(state.union*Math.PI)**2;
        px=cos(angle)*b*reach;
        py=baseline+b*(sin(angle)*reach+height*(.58-v*b*.53));
        if(i%2){
          const l=r<.5?-1:1;
          const sz=Math.min(width*.128,height*.10);
          px=px*(1-braid)+braid*sz*(l*.64+cos(angle)*(.9+h*.4));
          py=py*(1-braid)+braid*(height*.085-Math.min(width*.373,height*.298)*.17+sz*sin(angle)*(.75+h*.42));
        }
        z=distance*b*d*.52;
        size=5+20*h;alpha=sin(b*Math.PI)*(1+r);
      }
      coords.setXYZ(live,px,py,z);sizes.setXY(live++,size*pixel,alpha);
    }
    points.setDrawRange(0,live);coords.needsUpdate=sizes.needsUpdate=true;
  }
  function blooms(t){
    let live=0;
    for(let i=0;i<petalCount;i++){
      const [u,v,r,d,h,q]=drift[i];
      let px,py,z,size,spin;
      if(i<(portrait?7:16)){
        if(state.turn>=1)continue;
        const phase=(v+t*(.025+d*.028))%1;
        px=((u>.5?1:-1)*(.48-(portrait?.095:.18)*r)+.039*sin(phase*8+h*18))*width;
        py=(.59-phase*1.2)*height;
        z=(d-.22)*height*.43;
        size=(5+12*q)*Math.min(1.2,width/900+.2)*(1-state.turn);
        spin=t*(1+q*1.3);
      }else{
        const a=state.spill;
        if(a<=0||a>=1)break;
        const f=Math.max(0,a*1.16-.14*v);
        const s=u>.5?1:-1;
        px=s*width*(.012+(u-.5)**2+f*(r*.65+.055)) + 36*sin(f*9+h*25);
        py=height*(-.29+f*(3.98-1.51*d)-3.73*f*f);
        z=-distance*.12+distance*f*(.31+.47*v);
        size=(9+17*q)*Math.min(1,width/660+.33)*clamp(f*8)*clamp((1-a)*6);
        spin=f*(7+q*8);
      }
      temp.position.set(px,py,z);
      temp.rotation.set(spin+u*16,spin*1.27+h*9,spin*.55+q*14);
      temp.scale.setScalar(size);
      temp.updateMatrix(); petals.setMatrixAt(live++,temp.matrix);
    }
    petals.count=live;petals.instanceMatrix.needsUpdate=true;
  }
  function frame(now){
    request=0;
    if(!active||state.phase==='open'||document.hidden){canvas.style.visibility='hidden';return}
    const still=state.motion.matches;
    const dt=Math.min(.065,(now-last)/1000);
    if(!still&&dt<.025&&state.phase==='cover'&&last>0){wake();return}
    last=now;time+=still?0:dt;shimmer.value=time;
    const follow=still?0:1-Math.exp(-dt*4.5);
    x+=(tx-x)*follow;y+=(ty-y)*follow;hover+=(Number(state.hover)-hover)*follow;
    stageProps(time);stardust(time);blooms(time);
    renderer.render(stage,camera);
    canvas.style.visibility='visible';
    root.classList.add('sculpted');
    if(!still)wake();
  }
  function wake(){if(!request)request=requestAnimationFrame(frame)}
  state.refresh=()=>{measure();last=0;wake()};
  addEventListener('pointermove',e=>{tx=e.clientX/width*2-1;ty=e.clientY/height*2-1},{passive:true});
  addEventListener('pointerup',e=>{if(e.pointerType==='touch')tx=ty=0},{passive:true});
  document.addEventListener('visibilitychange',state.refresh);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;root.classList.remove('sculpted');canvas.style.visibility='hidden'});
  canvas.addEventListener('webglcontextrestored',()=>{active=true;state.refresh()});
  new ResizeObserver(state.refresh).observe(canvas);
  addEventListener('resize',state.refresh);
  state.refresh();
})();
