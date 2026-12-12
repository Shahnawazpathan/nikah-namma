// Two turned profiles with polished rolled edges and inset rails.
// One carries a narrow channel of small faceted stones.
function weddingBands(T, stage, glowMap) {
  const jewel = new T.Group();
  const gold = new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec3 normalV, pos, local;
      void main() {
        normalV=normalMatrix*normal;
        local=position;
        pos=(modelViewMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec3 normalV, pos, local;
      void main() {
        vec3 n=normalize(normalV);
        vec3 r=reflect(normalize(pos),n);
        float u=.56*r.x+.83*r.y+.16*r.z;
        float spec=pow(max(0.,1.-abs(u-.59)),8.);
        float soft=smoothstep(.26,.45,u)-smoothstep(.66,.96,u);
        float shade=.42+.26*sin(u*8.)+.16*r.x+.13*cos(6.*r.z);
        float edge=abs(local.z);
        float metal=shade+.24*soft+.38*spec+.21*smoothstep(.076,.12,edge);
        metal-=.17*exp(-abs(edge-.081)*230.);
        vec3 c=mix(vec3(.35,.108,.075), vec3(1.17,.808,.705),clamp(metal,0.,1.));
        c+=vec3(.42,.48,.48)*(spec+pow(max(0.,1.-abs(u+.69)),17.)+.43*pow(max(0.,1.-abs(u-.03)),23.));
        c+=vec3(.073,.052,.052)*cos(54.*atan(local.y,local.x))*smoothstep(.067,.12,edge);
        gl_FragColor=vec4(c,1.);
      }`
  });
  const section = [
    [.946,0],[.947,-.083],[.952,-.105],[.972,-.117],[1.018,-.117],[1.035,-.113],
    [1.045,-.101],[1.043,-.090],[1.029,-.081],[1.047,-.07],[1.058,-.05],[1.063,0]
  ];
  section.push(...section.slice(0,-1).reverse().map(([r,z])=>[r,-z]));
  const points=[], triangles=[];
  const len=section.length,segments=126;
  for(let i=0;i<segments;i++){
    const a=Math.PI*2*i/segments;
    section.forEach(([r,z],j)=>{
      points.push(r*Math.cos(a),r*Math.sin(a),z);
      if(j===len-1)return;
      const m=i*len+j,n=(i+1)%segments*len+j;
      triangles.push(m,n,m+1,m+1,n,n+1);
    });
  }
  const hoop=new T.BufferGeometry();
  hoop.setAttribute('position',new T.BufferAttribute(new Float32Array(points),3));
  hoop.setIndex(triangles);hoop.computeVertexNormals();
  const left=new T.Mesh(hoop,gold),right=left.clone();
  jewel.add(left,right);stage.add(jewel);

  // Brilliant cuts. Each stone has an individual table, crown and girdle.
  const cuts=[];
  for(let i=0;i<52;i++){
    const a=i*2*Math.PI/52, c=Math.cos(a), s=Math.sin(a);
    const facet=(j,r,z,offset=0)=>{
      const b=j*Math.PI/4+offset,x=r*Math.cos(b);
      return [c*z-s*x,s*z+c*x,r*Math.sin(b)];
    };
    for(let j=0;j<8;j++){
      const p=facet(j,.05,1.055),q=facet(j+1,.05,1.055);
      const l=facet(j,.028,1.084,.39),r=facet(j+1,.028,1.084,.39);
      cuts.push(...p,...q,...l, ...l,...q,...r, ...l,...r,...facet(0,0,1.085));
    }
  }
  const pave=new T.BufferGeometry();
  pave.setAttribute('position',new T.BufferAttribute(new Float32Array(cuts),3));pave.computeVertexNormals();
  right.add(new T.Mesh(pave,new T.ShaderMaterial({side:T.DoubleSide,
    vertexShader:`varying vec3 v;void main(){v=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;void main(){float f=sin(v.z*13.+v.y*4.);gl_FragColor=vec4(mix(vec3(.37,.3,.31),vec3(1.4,1.45,1.48),f*.5+.6),1.);}`
  })));
  const flash=new T.Sprite(new T.SpriteMaterial({map:glowMap,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  jewel.add(flash);
  function ease(a){const x=Math.min(1,Math.max(a,0));return x*x*(3-2*x)}
  return (progress,width,height,baseline)=>{
    jewel.visible=progress>0 && progress<1;
    if(!jewel.visible)return;
    const join=1-(1-Math.min(1,progress/.6))**3;
    const leave=ease((progress-.68)/.32);
    const size=Math.min(width*.128,height*.10)*join*(1-leave);
    const spin=(1-join)*5.2-progress*.56+leave*3;
    jewel.position.set(0,baseline*.57*(1-join)+(height*.085-Math.min(width*.373,height*.298)*.17)*join-height*.08*leave,0);
    jewel.scale.setScalar(size);
    jewel.rotation.set(.14*Math.sin(progress*5),spin+.28,.18*Math.cos(progress*6)-.12);
    left.rotation.set(.43,-.59,-.24);
    right.rotation.set(-.51,.48,.25);
    left.position.x=-.63;
    right.position.x=.63;
    const light=Math.exp(-(((progress-.62)*19)**2))+leave;
    flash.position.set(.08,.61,1.04);
    flash.scale.setScalar(.32+light*2.32);
    flash.material.opacity=.35+light*.64;
  };
}
