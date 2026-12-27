import {layerGiftPaper} from '/theme-runtime/gift-paper.js';
import {selectBrandPhrase} from '/theme-runtime/brand-memory.js';
import {mountGiftMedia} from '/theme-runtime/gift-media.js';
import {shareGiftLink} from '/theme-runtime/keepsake-output.js';
import {mountMessagePages} from '/theme-runtime/message-runtime.js';
import {prepareNaskh} from '/theme-runtime/naskh.js';
import {createAudioController} from '/theme-runtime/runtime.js';
import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {mountTouchHearts} from '/theme-runtime/touch-hearts.js';
import {touchProfiles} from '/theme-runtime/touch-profiles.js';
import {mountBow} from './bow.js';
import {drawCat} from './pixel-cat.js';
import {arrowMemory} from './artwork.js';

let fonts;
function prepareFonts() {
  fonts ??= Promise.allSettled([prepareNaskh(), (async () => {
    const face = new FontFace('Arrow Arabic','url(/themes/them-1-hello-kitty/v4/assets/fonts/Arabic-Bold.ttf)',{weight:'700'});
    document.fonts.add(face);
    await face.load();
  })()]);
  return fonts;
}

export function mountGift(tree, config, host = {}) {
  const life = storyLifetime();
  const on = life.listen.bind(life), $ = id => tree.getElementById(id);
  const set = (id,value) => { $(id).textContent = value; };
  const focus = id => $(id).focus({preventScroll:true});
  const gift = $('arrow-gift'), photos = config.photos ?? [];
  const say = (female,male) => config.gender === 'male' ? male : female;
  const phrase = selectBrandPhrase({linkId:config.giftId,gender:config.gender},'arrow-letter-preview').text;
  const displaySave = say('احفظي الذكرى','احفظ الذكرى');
  const shareUrl = config.viewerUrl || config.reviewShareUrl;
  let scene = 'aim', song, pager, gallery, exportRequest, memoryUrl, toastTimer;
  let activated = !host.onOpen, activation, round = 0;

  set('greeting',`${config.recipient}، أكو رسالة ${say('تنتظرج','تنتظرك')} 💌`);
  set('target-name',`إلى ${config.recipient}`);
  set('letter-title',`رسالة من ${config.sender}`);
  set('reveal',`هاي الرسالة من ${config.sender}، مخصوص ${say('إلج','إلك')} 💌`);
  set('letter-name',`إلى ${config.recipient}`);
  set('signature',`من ${config.sender}`);
  set('after-reading',photos.length ? say('شوفي صوركم','شوف صوركم') : 'خلّيها ذكرى');
  set('ending-names',`${config.recipient} ♡ ${config.sender}`);
  set('brand-phrase',phrase);
  set('save',displaySave);
  $('share').hidden = !shareUrl;
  drawCat($('reading-cat'),'happy');
  layerGiftPaper(tree.querySelector('.ambient'),'arrow');

  function fitNames() {
    for (const node of tree.querySelectorAll('.fit-name')) {
      if (!node.getClientRects().length) continue;
      node.style.fontSize = '';
      const allowance = node.id === 'signature' ? 42 : Math.min(70, Math.max(28, innerHeight * .115));
      let size = parseFloat(getComputedStyle(node).fontSize);
      while (size > 7 && node.getBoundingClientRect().height > allowance) {
        size -= .5;
        node.style.fontSize = size + 'px';
      }
    }
  }
  function show(next) {
    pager?.dispose();pager = undefined;
    gallery?.dispose();gallery = undefined;
    scene = next;
    gift.dataset.scene = scene;
    for (const id of ['aim','reading','album','ending']) $(id).hidden = id !== next;
    fitNames();
  }
  function notice(text) {
    life.cancel(toastTimer);
    set('notice',text);
    $('notice').hidden = !text;
    if (text) toastTimer = life.later(() => { $('notice').hidden = true; },2800);
  }
  function prepareSong() {
    song?.dispose();
    song = createAudioController(config.music,config.startSecond,undefined,{youtubeContainer:$('song')});
    host.entry?.attachAudio(song);void song.prepare();
  }
  function gesture(event) {
    if (event.isTrusted) song.play();
  }
  function launch(event) {
    if (!event.isTrusted || activated || activation) return;
    activation = host.onOpen(event).then(() => { activated = true; }).catch(() => {}).finally(() => { activation = undefined; });
  }
  const bow = mountBow(tree,{
    onGesture:gesture,
    onLaunch:launch,
    onHit:async () => {
      await activation;
      if (life.signal.aborted || scene !== 'aim') return;
      if (!activated) { bow.stop();bow.begin();notice('جرّب تفتح الهدية مرة ثانية.');return; }
      bow.stop();
      show('reading');
      const next = $('after-reading');
      next.disabled = true;
      pager = mountMessagePages($('message'),config.message,{
        signature:$('signature'),actions:[next],transition:'paper',
        nextLabel:say('كمّلي القراءة','كمّل القراءة'),interval:33,maxDuration:8400,
        onStateChange:complete => { next.disabled = !complete; },
      });
      focus('message');
    },
    hint:say('شدّي السهم وصوّبيه عالظرف','شدّ السهم وصوّبه عالظرف'),
    miss:say('قريبة! جرّبي مرة ثانية 🤭','قريبة! جرّب مرة ثانية 🤭'),
  });

  const feedback = mountTouchHearts(gift,{...touchProfiles.arrow,signal:life.signal});
  on(window,'resize',fitNames);
  on(document,'visibilitychange',() => { gift.dataset.suspended = String(document.hidden); });
  on(gift,'click',event => {
    if (event.isTrusted && scene !== 'aim' && !event.composedPath().includes($('replay')) && ['ready','blocked'].includes(song.state)) song.play();
  },{capture:true});

  on($('after-reading'),'click',() => {
    if (scene !== 'reading' || $('after-reading').disabled) return;
    if (!photos.length) { end(); return; }
    show('album');
    gallery = mountGiftMedia($('gallery'),{images:photos.map(({src,alt},order) => ({url:src,alt,id:`arrow-${order}`,order}))},{
      autoAdvance:false,theme:{accent:'#812c3c',background:'#fff6ed',foreground:'#702331',radius:'5px',fontFamily:'"Arrow Arabic",sans-serif'},
      onImageChange:(index,count) => {
        const next = $('after-album'), available = index === count - 1;
        next.disabled = !available;
        next.setAttribute('aria-hidden',String(!available));
      },
    });
    $('gallery').querySelector('.gift-media__stage')?.focus({preventScroll:true});
  });
  on($('after-album'),'click',() => { if (scene === 'album' && !$('after-album').disabled) end(); });

  function clearMemory() {
    exportRequest?.abort();exportRequest = undefined;
    $('memory-image').removeAttribute('src');
    if (memoryUrl) URL.revokeObjectURL(memoryUrl);
    memoryUrl = undefined;
  }
  async function renderMemory() {
    clearMemory();
    const request = new AbortController();exportRequest = request;
    $('save').disabled = true;
    set('memory-status','دا نجهّز الذكرى…');
    try {
      await prepareFonts();
      if (request.signal.aborted) return;
      const file = await arrowMemory({...config,phrase},request.signal);
      if (request.signal.aborted || scene !== 'ending') return;
      memoryUrl = URL.createObjectURL(file);
      $('memory-image').src = memoryUrl;
      set('memory-status','');set('save',displaySave);
    } catch {
      if (request.signal.aborted) return;
      set('memory-status','تعذّر تجهيز الذكرى. جرّب مرة ثانية.');
      set('save','إعادة المحاولة');
    }
    if (!request.signal.aborted) $('save').disabled = false;
  }
  function end() { show('ending');focus('replay');void renderMemory(); }
  on($('save'),'click',() => {
    if (!memoryUrl) { void renderMemory(); return; }
    const link = document.createElement('a');
    link.href = memoryUrl;link.download = 'OOMNIA-Arrow-Letter.png';
    gift.append(link);link.click();link.remove();
  });
  on($('share'),'click',() => { if (shareUrl) $('share-dialog').showModal(); });
  on($('share-dialog'),'click',event => {
    if (!(event.target instanceof HTMLButtonElement) || event.target.value !== 'confirm') return;
    const current = round;
    void shareGiftLink(shareUrl,'هدية من أمنية',gift).then(result => {
      if (life.signal.aborted || current !== round) return;
      if (result === 'copied') notice('تم نسخ الرابط.');
      if (result === 'failed') notice('تعذّر مشاركة الرابط. جرّب مرة ثانية.');
    });
  });
  on($('replay'),'click',() => {
    if (scene !== 'ending') return;
    round++;
    clearMemory();feedback?.clear();notice('');prepareSong();show('aim');bow.begin();focus('send');
  });

  void prepareFonts().then(() => { if (!life.signal.aborted) fitNames(); });
  prepareSong();fitNames();bow.begin();
  if(host.entry)void prepareFonts().then(()=>{if(!life.signal.aborted)host.entry.ready(undefined,()=>focus('send'));});
  return () => { life.dispose();bow.dispose();pager?.dispose();gallery?.dispose();song.dispose();clearMemory(); };
}
