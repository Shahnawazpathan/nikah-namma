// Two ruled surfaces of bias-cut silk. Each runs from the seal to a notched tip.
// The motion follows the same timeline as the rings and the two halves of the cover.
function tieSilk(T, stage) {
  const {sin,cos,PI}=Math;
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const blend=(a,b,t)=>a+(b-a)*t;
  const length=92, across=10, steps=across+1;
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec2 cloth;
      varying vec3 N;
      void main(){
        cloth=uv; N=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 cloth;
      varying vec3 N;
      void main(){
        vec3 n=normalize(N);
        if(n.z<0.) n=-n;
        float edge=abs(cloth.y*2.-1.);
        float light=dot(n,normalize(vec3(-.44,.78,.65)));
        float strip=dot(n,normalize(vec3(.3,.6,.71)));
        float silk=pow(max(0.,1.-abs(strip-.78)),7.);
        float rim=smoothstep(.89,.96,edge);
        float thread=sin(cloth.y*183.)*.016+sin(cloth.x*420.)*.009;
        vec3 col=mix(vec3(.63,.235,.205),vec3(1.08,.765,.709),.42+.48*light);
        col+=vec3(.21,.29,.27)*(silk*.98+.49*rim+thread);
        col*=.81+.19*smoothstep(.13,.34,cloth.x);
        col-=.12*exp(-abs(edge-.89)*62.);
        gl_FragColor=vec4(col,1.);
      }`
  });
  const surfaces=[-1,1].map(side=>{
    const g=new T.BufferGeometry(),idx=[],uv=[];
    const pos=new T.BufferAttribute(new Float32Array((length+1)*steps*3),3);
    for(let i=0;i<=length;i++)for(let j=0;j<=across;j++){
      uv.push(i/length,j/across);
      if(i===length||j===across)continue;
      const a=i*steps+j,b=a+steps;
      idx.push(a,b,a+1,a+1,b,b+1);
    }
    g.setAttribute('position',pos);
    g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));
    g.setIndex(idx);
    const mesh=new T.Mesh(g,material);mesh.frustumCulled=false;
    stage.add(mesh);
    return {mesh,pos,g,side};
  });
  return (state,t,w,h,r,base)=>{
    const q=state.union,k=state.lift;
    const spread=ease((q-.65)/.35+state.turn*.63);
    const unit=Math.min(w*.373,h*.298);
    const energy=sin(PI*spread);
    for(const {mesh,pos,g,side} of surfaces){
      mesh.visible=spread<.999;
      if(!mesh.visible)continue;
      for(let i=0;i<=length;i++){
        const u=i/length, lift=ease((k*.46+q*1.2)/(1+u*.26));
        const a=u*3.56, s=sin(a),c=cos(a);
        // Leave a gentle dip where the two loops meet, then cross below the stones.
        const tail=Math.max(0,a-2.98);
        const x=(.89*s*s*s+.153*s-.19*tail)*unit;
        const y=(.8125*c-.3125*cos(2*a)-.125*cos(3*a)-.0625*cos(4*a)-1.05*tail**1.4)*unit;
        const dx=unit*(c*(2.67*s*s+.153)-(tail ? .19 : 0));
        const dy=unit*(-.8125*s+.625*sin(2*a)+.375*sin(3*a)+.25*sin(4*a)-1.47*tail**.4);
        const angle=Math.atan2(dy,dx);
        const wave=sin(7*u+t*.87+side*.8);
        const twist=blend(.55*sin(9*u+.3*wave),.85*sin(2.4*a+q*3.+side*.35),lift)+energy*2*u;
        const middle=blend(base-r*(.37*u-.11*sin(7*u)+.045*wave),h*.085+y,lift);
        const bend=blend(-.17+.2*cos(u*7),angle,lift);
        const half=blend(.35*r,.057*unit,lift)*(1+.09*wave);
        const z=blend(-r*(.48+.25*sin(9*u+wave*.23)),unit*(-.38+.23*sin(6*u+q*5.)+side*.065),lift);
        for(let j=0;j<=across;j++){
          const v=j/across*2-1;
          const fold=v*half*(1-.05*v*v), notch=half*ease((u-.90)*10)*(1-Math.abs(v));
          const wide=fold*cos(twist), deep=fold*sin(twist)+half*(.17*v*v+.04*sin(v*5));
          const px=blend((.22+2.88*u)*r,x,lift)-wide*sin(bend)-notch*cos(bend)+spread*(.94*w+unit*u);
          const py=middle+wide*cos(bend)-notch*sin(bend)+energy*unit*.28*sin(8*u+3*spread);
          pos.setXYZ(i*steps+j,side*px,py,z+deep+energy*unit*.3);
        }
      }
      pos.needsUpdate=true;
      g.computeVertexNormals();
    }
  };
}
