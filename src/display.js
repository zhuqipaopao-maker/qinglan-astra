// Extended-range presentation. The WebGL canvas transports gamma-packed highlights
// up to four times paper white. The WebGPU swap chain receives linear light.
export async function extended(canvas,post){
 if(!navigator.gpu)throw Error('浏览器未提供 WebGPU')
 const adapter=await navigator.gpu.requestAdapter()
 if(!adapter)throw Error('图形设备不支持 WebGPU')
 const device=await adapter.requestDevice(),output=document.createElement('canvas'),ctx=output.getContext('webgpu')
 if(!ctx)throw Error('无法创建 HDR 画面')
 ctx.configure({device,format:'rgba16float',toneMapping:{mode:'extended'},alphaMode:'opaque'})
 if(ctx.getConfiguration?.()?.toneMapping?.mode!=='extended')throw Error('浏览器未开启扩展亮度')
 const shader=device.createShaderModule({code:`
 @vertex fn vert(@builtin(vertex_index) n:u32)->@builtin(position) vec4f{
 var p=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
 return vec4f(p[n],0.,1.);}
 @group(0) @binding(0) var source:texture_2d<f32>;
 @fragment fn frag(@builtin(position) pos:vec4f)->@location(0) vec4f{
 let packed=textureLoad(source,vec2i(pos.xy),0).rgb;
 return vec4f(pow(packed,vec3f(2.2))*4.,1.);}`})
 const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module:shader,entryPoint:'vert'},fragment:{module:shader,entryPoint:'frag',targets:[{format:'rgba16float'}]}})
 let tex,bind
 output.style.cssText='position:fixed;inset:0;width:100vw;height:100dvh;pointer-events:none;z-index:1'
 document.body.append(output)
 return {output,show(){
 if(!tex||output.width!==canvas.width||output.height!==canvas.height){
 output.width=canvas.width;output.height=canvas.height;tex?.destroy()
 tex=device.createTexture({size:[canvas.width,canvas.height],format:'rgba8unorm',usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT})
 bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:tex.createView()}]})}
 device.queue.copyExternalImageToTexture({source:canvas},{texture:tex},[canvas.width,canvas.height])
 const cmd=device.createCommandEncoder(),pass=cmd.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store'}]})
 pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.draw(3);pass.end();device.queue.submit([cmd.finish()])},
 close(){output.remove();tex?.destroy();device.destroy()}}
}
