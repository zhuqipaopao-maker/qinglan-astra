import * as T from 'three'
export function lighting(main,light,cam,dir,post,screen,ortho){
 main.depthTexture=new T.DepthTexture(2,2,T.UnsignedIntType)
 const fog=new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,depthBuffer:false})
 const uniforms={depths:{value:main.depthTexture},shadowD:{value:light.shadow.map.depthTexture},shadowPV:{value:light.shadow.matrix},eye:{value:cam.position},inv:{value:new T.Matrix4()},sun:{value:dir}}
 const haze=new T.ShaderMaterial({uniforms,vertexShader:post.vertexShader,fragmentShader:`
 varying vec2 st;uniform sampler2D depths;uniform highp sampler2DShadow shadowD;uniform mat4 inv,shadowPV;uniform vec3 eye,sun;
 void main(){
 float z=texture2D(depths,st).r;
 vec4 endp=inv*vec4(st*2.-1.,z*2.-1.,1.);
 vec3 ray=endp.xyz/endp.w-eye;float len=min(length(ray),20.);
 vec3 rd=normalize(ray);float facing=max(dot(rd,sun),0.);
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float scat=0.;
 vec3 proj=(shadowPV*vec4(eye,1.)).xyz, dv=(shadowPV*vec4(rd,0.)).xyz;
 for(int i=0;i<32;i++){
 float d=(float(i)+jitter)*len/32.;vec3 p=eye+rd*d;
 vec3 q=proj+dv*d;
 float mist=exp(-.51*dot(p.xz-vec2(-4.3,-7.8),p.xz-vec2(-4.3,-7.8)));
 float mask=smoothstep(0.,.4,p.y+.13)*(1.-smoothstep(3.35,4.3,p.y))*(1.-smoothstep(4.5,6.,abs(p.x)))*(1.-smoothstep(8.,11.,abs(p.z+6.)));
 vec3 roof=p+sun*(4.-p.y)/sun.y;
 float ribbon=exp(-pow(abs(roof.z+6.13)*2.1,2.))*exp(-abs(roof.x+3.46)*.54);
 scat+=texture(shadowD,q)*mask*(1.+5.7*mist+7.5*ribbon);
 }
 float energy=scat*len/32.*(.002+.016*pow(facing,6.)+.065*pow(facing,19.));
 gl_FragColor=vec4(vec3(1.,.665,.295)*energy,len);}`})
 const quad=screen.children[0]
 Object.assign(post.uniforms,{fogTex:{value:fog.texture},depths:uniforms.depths})
 post.fragmentShader='uniform sampler2D fogTex,depths;\n'+post.fragmentShader.replace('vec3 bloom=',`
 float depth=.028/(1.-texture2D(depths,q).r*(1.-.028/350.));
 float ao=0.;vec3 mist=vec3(0.);
 for(int i=0;i<10;i++){
 float a=float(i)*2.39996;vec2 d=vec2(cos(a),sin(a));
 float zd=.028/(1.-texture2D(depths,q+px*d*(3.+float(i)*1.6)).r*(1.-.028/350.));
 float diff=(depth-zd)/max(.4,depth);
 ao+=smoothstep(.006,.026,diff)*(1.-smoothstep(.04,.16,diff));
 mist+=texture2D(fogTex,q+d*px*2.7).rgb;
 }
 c=c*(1.-.049*ao)+mist*.1;
 vec3 bloom=`)
 return (renderer,target=main,fast=false)=>{
 uniforms.depths.value=target.depthTexture
 const w=target.width,h=target.height,k=fast?.32:.45
 fog.setSize(Math.ceil(w*k),Math.ceil(h*k))
 uniforms.inv.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse)
 quad.material=haze;renderer.setRenderTarget(fog);renderer.render(screen,ortho);quad.material=post
 }
}
