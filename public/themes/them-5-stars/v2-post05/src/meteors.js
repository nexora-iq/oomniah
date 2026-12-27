export function makeMeteors(random=Math.random){
 const tones=['226,239,255','255,227,171','200,221,255'];
 let active=[],next=600;
 return {
  reset(now=0){active=[];next=now+650;},
  draw(ctx,now,width,height){
   active=active.filter(rock=>now-rock.start<rock.life);
   if(now>=next){
    const count=Math.min(8-active.length,random()<.48?2+Math.floor(random()*3):1);
    for(let i=0;i<count;i++){
     const direction=random()<.55?-1:1;
     active.push({
      start:now+i*(90+random()*150),life:550+random()*580,
      x:width*(.12+random()*.76),y:height*(.12+random()*.62),
      vx:direction*width*(.12+random()*.25),vy:height*(.07+random()*.18),
      tail:Math.min(width,height)*(.055+random()*.15),tone:tones[Math.floor(random()*tones.length)],
     });
    }
    next=now+640+random()*1580;
   }
   ctx.save();ctx.lineCap='round';ctx.lineWidth=1.1;
   for(const rock of active){
    const elapsed=now-rock.start;
    if(elapsed<0)continue;
    const t=elapsed/rock.life,speed=Math.hypot(rock.vx,rock.vy),alpha=Math.sin(Math.PI*t)*.66;
    const x=rock.x+rock.vx*t,y=rock.y+rock.vy*t;
    const endX=x-rock.vx/speed*rock.tail,endY=y-rock.vy/speed*rock.tail;
    const fade=ctx.createLinearGradient(endX,endY,x,y);
    fade.addColorStop(0,'rgba('+rock.tone+',0)');
    fade.addColorStop(.82,'rgba('+rock.tone+','+alpha*.6+')');
    fade.addColorStop(1,'rgba('+rock.tone+','+alpha+')');
    ctx.strokeStyle=fade;ctx.beginPath();ctx.moveTo(endX,endY);ctx.lineTo(x,y);ctx.stroke();
   }
   ctx.restore();
  },
 };
}
