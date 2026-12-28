(() => {
 let configured;
 const host=new URL(location.href).origin;
 const origin=host==='https://www.oomniah.com'?'https://oomniah.com':host;
 const events=new Set(['page_view','catalog_open','theme_preview_open','theme_preview_start','theme_preview_complete','theme_explore','contact_open','order_contact','order_open','social_open']);
 addEventListener('message', event => {
  if(event.origin!==origin||event.source!==parent||parent===window)return;
  const {type,id,path,theme,events:measured}=event.data??{};
  if(type!=='measure'||typeof id!=='string'||!/^G-[A-Z0-9]+$/.test(id)||configured&&configured!==id||
    typeof path!=='string'||!/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(path)||!Array.isArray(measured))return;
  const page_location=origin+path,settings={page_location,page_referrer:'',page_title:'أمنية',allow_google_signals:false,allow_ad_personalization_signals:false};
  if(!configured){
   configured=id;
   window.dataLayer=[];
   window.gtag=function(){window.dataLayer.push(arguments);};
   gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
   // Apply this before initialization so the Google tag does not count the iframe itself.
   gtag('set',{...settings,send_page_view:false});
   gtag('js',new Date());
   gtag('config',id,{...settings,send_page_view:false,cookie_domain:'none'});
   const tag=document.createElement('script');
   tag.async=true;tag.referrerPolicy='no-referrer';tag.src='https://www.googletagmanager.com/gtag/js?id='+id;
   document.head.append(tag);
  }
  gtag('set',settings);
  for(const name of measured.filter(name=>events.has(name))){
   gtag('event',name,{...settings,send_to:id,...(/^them-[a-z0-9-]+$/.test(theme??'')?{theme_slug:theme}:{})});
  }
 });
 if(parent!==window)parent.postMessage({type:'oomnia-analytics-ready'},origin);
})();
