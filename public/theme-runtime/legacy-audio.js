/** Own the lifecycle, not another player: keep each theme's original song card/player. */
export function installLegacyAudio(target, clock=window.__giftClock??window, gesturePlay=HTMLMediaElement.prototype.play) {
  const read=()=>window.oomniahLegacyAudio?.();
  const initial=read();
  if(!initial?.hasAudio)return {start(){},prime(){},cancel(){},dispose(){}};
  const params=window.__giftParams??new URLSearchParams(location.search);
  const raw=params.get('yt_clean')||params.get('yt')||'';
  let urlOffset=0;try{urlOffset=Number(new URL(raw,location.href).searchParams.get('start'))||0;}catch{/* An invalid optional song must not prevent opening the gift. */}
  const offset=Math.max(0,Number(params.get('start'))||urlOffset);
  const status=document.createElement('div');status.className='theme-audio-status';status.hidden=true;status.setAttribute('role','status');
  const label=document.createElement('p'),button=document.createElement('button');button.type='button';button.textContent='تشغيل الصوت / إعادة المحاولة';status.append(label,button);target?.append(status);
  const lifetime=new AbortController(),signal=lifetime.signal;
  let attempted=false,played=false,pending=false,waitingForPlayer=false,disposed=false,timer,reloading=false,reloadTimer,reloadScript,running=false;
  const local=initial.localAudio,nativePlay=local?.play;
  let primed=false,primedPlayer;
  const notify=(kind)=>{
    if(disposed)return;
    pending=false;waitingForPlayer=false;clock.clearTimeout(timer);status.hidden=false;
    label.textContent=kind==='blocked'?'منع المتصفح تشغيل الصوت. اضغط زر التشغيل.':kind==='embed'?'هذه الأغنية لا تسمح بالتضمين أو لم تعد متاحة. يمكنك متابعة الهدية.':'تعذّر تحميل الصوت. تحقق من الشبكة ثم أعد المحاولة.';
    if(window.__giftCanPlay())window.__giftAudioRetry?.(()=>play());
  };
  const success=()=>{if(disposed)return;pending=false;played=true;clock.clearTimeout(timer);status.hidden=true;document.getElementById('legacy-media-retry')?.remove();document.documentElement.removeAttribute('data-ux-audio-warning');if(!running){running=true;window.startProgressTracker?.();}const control=document.getElementById('playPauseBtn');if(control)control.textContent='⏸';};
  async function play() {
    if(disposed||pending||!window.__giftCanPlay())return;
    const audio=read();
    if(local&&!local.paused)return success();
    if(!local&&audio?.ytPlayer?.getPlayerState?.()===1)return success();
    pending=true;clock.clearTimeout(timer);timer=clock.setTimeout(()=>notify('blocked'),8000);
    if(local) {
      if(local.error)local.load();
      if(!played)try{local.currentTime=offset;}catch{/* Media may not be seekable until metadata arrives. */}
      try {await nativePlay.call(local);success();}catch(error){notify(error?.name==='NotAllowedError'?'blocked':'network');}
    } else if(audio?.isAudioLoaded&&audio.ytPlayer?.playVideo) {
      try {if(!played)audio.ytPlayer.seekTo(offset,true);audio.ytPlayer.unMute?.();audio.ytPlayer.playVideo();}catch{notify('network');}
    } else if(audio?.ytPlayer&&!waitingForPlayer){
      waitingForPlayer=true;
      clock.clearTimeout(timer);timer=clock.setTimeout(()=>notify('network'),8000);
    } else {notify('network');retryPlayer();}
  }
  function retryPlayer() {
    if(reloading||local||disposed)return;
    reloading=true;
    read()?.ytPlayer?.destroy?.();document.querySelectorAll('#yt-audio-player-inner').forEach(node=>node.remove());
    if(!document.getElementById('yt-audio-player')){const target=document.createElement('div');target.id='yt-audio-player';document.getElementById('youtube-wrapper')?.append(target);}
    if(window.YT?.Player){window.onYouTubeIframeAPIReady?.();reloading=false;return;}
    const script=document.createElement('script');reloadScript=script;script.src='https://www.youtube.com/iframe_api';
    script.addEventListener('load',()=>{reloading=false;},{once:true,signal});script.addEventListener('error',()=>{reloading=false;notify('network');},{once:true,signal});
    document.head.append(script);
    reloadTimer=clock.setTimeout(()=>{reloading=false;},8000);
  }
  const toggle=event=>{
    event.preventDefault();event.stopImmediatePropagation();
    const player=read()?.ytPlayer;
    if(local&&!local.paused)local.pause();else if(!local&&player?.getPlayerState?.()===1)player.pauseVideo();else {void play();return;}
    running=false;const control=document.getElementById('playPauseBtn');if(control)control.textContent='▶';
  };
  document.addEventListener('pointerup',event=>{if(event.isTrusted&&attempted&&!played&&!disposed&&!pending)void play()},{signal,passive:true});
  document.getElementById('playPauseBtn')?.addEventListener('click',toggle,{capture:true,signal});
  if(local) {
    // Legacy seek/loop handlers reuse this same element and consume failures here.
    local.play=()=>play();
    local.addEventListener('playing',success,{signal});
    local.addEventListener('loadedmetadata',()=>{if(pending&&!played)try{local.currentTime=offset;}catch{/* Still not seekable. */}},{signal});
    local.addEventListener('error',()=>notify('network'),{signal});
  }
  window.__giftAudioError=code=>notify([100,101,150].includes(code)?'embed':'network');
  window.__giftAudioBlocked=()=>notify('blocked');
  window.__giftLegacyPlayerReady=()=>{
    if(waitingForPlayer){waitingForPlayer=false;pending=false;clock.clearTimeout(timer);}
    if(attempted&&!pending&&!played)void play();
  };
  const tracker=clock.setInterval(()=>{if(attempted&&!primedPlayer&&!local&&read()?.ytPlayer?.getPlayerState?.()===1)success();},250);
  window.oomniahStartAudio=()=>{if(attempted||disposed)return;attempted=true;void play();};
  return {
    start(){
      if(primed&&local){primed=false;try{local.currentTime=offset;}catch{} local.muted=false;}
      if(primedPlayer){const player=primedPlayer;primedPlayer=undefined;try{player.seekTo(offset,true);player.unMute();player.playVideo();}catch{} }
      window.oomniahStartAudio();
    },
    prime(){
      if(disposed)return;
      if(!local){
        const audio=read();
        if(audio?.isAudioLoaded&&audio.ytPlayer?.mute){
          primedPlayer=audio.ytPlayer;
          try{primedPlayer.mute();primedPlayer.seekTo(offset,true);primedPlayer.playVideo();}catch{}
        }
        return;
      }
      if(local.readyState<1)return;
      primed=true;local.muted=true;
      try{local.currentTime=offset;void gesturePlay.call(local).then(()=>{if(primed){local.pause();local.currentTime=offset;}},()=>{});}catch{}
    },
    cancel(){
      primed=false;
      if(primedPlayer){try{primedPlayer.pauseVideo();primedPlayer.seekTo(offset,true);primedPlayer.unMute();}catch{}primedPlayer=undefined;}
      if(local){local.pause();local.muted=false;try{local.currentTime=offset;}catch{}}
    },
    dispose(){disposed=true;lifetime.abort();clock.clearTimeout(timer);clock.clearTimeout(reloadTimer);reloadScript?.remove();clock.clearInterval(tracker);read()?.stopProgress?.();if(local){local.pause();local.play=nativePlay;}else read()?.ytPlayer?.pauseVideo?.();status.remove();},
  };
}
