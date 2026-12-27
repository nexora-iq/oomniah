const PI=Math.PI;
function round(ctx,x,y,w,h,r){ctx.beginPath();r=Math.min(r,w/2,h/2);ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function heartPath(c,w){const h=w*.93;c.beginPath();c.moveTo(0,h*.46);c.bezierCurveTo(-w*.12,h*.27,-w*.54,h*.01,-w*.50,-h*.20);c.bezierCurveTo(-w*.46,-h*.53,-w*.12,-h*.53,0,-h*.24);c.bezierCurveTo(w*.12,-h*.53,w*.46,-h*.53,w*.50,-h*.20);c.bezierCurveTo(w*.54,h*.01,w*.12,h*.27,0,h*.46);c.closePath()}
function heart(ctx,x,y,w,angle=0,flat=false){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 if(flat){ctx.fillStyle='#ed6390';heartPath(ctx,w);ctx.fill();ctx.restore();return}
 const grad=ctx.createLinearGradient(-w*.35,-w*.46,w*.26,w*.43);grad.addColorStop(0,'#ffb7c8');grad.addColorStop(.29,'#f5759c');grad.addColorStop(.68,'#df386c');grad.addColorStop(1,'#bb2253');ctx.fillStyle=grad;
 ctx.shadowColor='#8e234b30';ctx.shadowBlur=w*.09;ctx.shadowOffsetY=w*.055;heartPath(ctx,w);ctx.fill();ctx.shadowColor='transparent';ctx.lineWidth=w*.009;ctx.strokeStyle='#c83864';ctx.stroke();
 ctx.save();ctx.scale(.91,.91);heartPath(ctx,w);ctx.setLineDash([w*.017,w*.019]);ctx.strokeStyle='#ffdae2c2';ctx.lineWidth=w*.0075;ctx.stroke();ctx.restore();
 ctx.fillStyle='#fff0f34d';ctx.beginPath();ctx.ellipse(-w*.23,-w*.28,w*.13,w*.045,-.55,0,PI*2);ctx.fill();ctx.restore()
}

export {round,heart};