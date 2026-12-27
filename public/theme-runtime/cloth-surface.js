// One continuous textured mesh avoids seams between individually clipped Canvas tiles.
export function clothSurface(canvas,columns,rows){
 const device=canvas.ownerDocument.createElement('canvas');
 const gl=device.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false});
 if(!gl)return;
 const program=gl.createProgram();
 for(const [type,source] of [
  [gl.VERTEX_SHADER,'attribute vec2 position;attribute vec2 uv;varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position,0.,1.);}'],
  [gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D fabric;varying vec2 tex;void main(){gl_FragColor=texture2D(fabric,tex);}'],
 ]){
  const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
 gl.useProgram(program);
 const buffer=gl.createBuffer(),indices=gl.createBuffer(),texture=gl.createTexture();
 const vertices=new Float32Array((columns+1)*(rows+1)*4),faces=[];
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
  const a=row*(columns+1)+col,b=a+columns+1;faces.push(a,a+1,b+1,a,b+1,b);
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(faces),gl.STATIC_DRAW);
 for(const [name,offset] of [['position',0],['uv',8]]){
  const index=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,2,gl.FLOAT,false,16,offset);
 }
 gl.bindTexture(gl.TEXTURE_2D,texture);
 for(const option of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,option,gl.CLAMP_TO_EDGE);
 for(const option of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,option,gl.LINEAR);
 let source;
 const output=canvas.getContext('2d');
 return (image,width,height,project)=>{
  if(gl.isContextLost())return false;
  const ratio=Math.min(1.6,devicePixelRatio||1,Math.sqrt(1000000/(width*height)));
  const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
  if(device.width!==w||device.height!==h){device.width=w;device.height=h;}
  gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT);
  if(source!==image){
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);source=image;
  }
  let i=0;
  for(let row=0;row<=rows;row++)for(let col=0;col<=columns;col++){
   const u=col/columns,v=row/rows,[x,y]=project(u,v);
   vertices[i++]=2*x/width-1;vertices[i++]=1-2*y/height;vertices[i++]=u;vertices[i++]=v;
  }
  gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices);gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  output.setTransform(1,0,0,1,0,0);output.clearRect(0,0,w,h);output.drawImage(device,0,0);
  return true;
 };
}
