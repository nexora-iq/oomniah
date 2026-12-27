export const BRAND_PHRASES=[
 {id:'smile',female:'نتمنى تبقى هالضحكة بوجهج، مو بس اليوم.',male:'نتمنى تبقى هالضحكة بوجهك، مو بس اليوم.'},
 {id:'good-days',female:'نتمنى الأيام الجاية كلها تحمل لج أشياء تفرحج.',male:'نتمنى الأيام الجاية كلها تحمل لك أشياء تفرحك.'},
 {id:'deserve',female:'تستاهلين كل شي حلو بهالدنيا.',male:'تستاهل كل شي حلو بهالدنيا.'},
 {id:'warmth',female:'نتمنى تبقى هاللحظة دافية ببالج.',male:'نتمنى تبقى هاللحظة دافية ببالك.'},
 {id:'small-joys',female:'نتمنى تلقين فرحة حتى بأبسط تفاصيل يومج.',male:'نتمنى تلگه فرحة حتى بأبسط تفاصيل يومك.'},
 {id:'remember',female:'نتمنى كلما تذكرين هاليوم تبتسمين.',male:'نتمنى كلما تتذكر هاليوم تبتسم.'},
 {id:'heart',female:'نتمنى الأيام تحافظ على حلاوة گلبج.',male:'نتمنى الأيام تحافظ على حلاوة گلبك.'},
 {id:'happy',female:'كل أمنياتنا إلج، أيام أحلى وفرح ما ينتهي.',male:'كل أمنياتنا إلك، أيام أحلى وفرح ما ينتهي.'},
 {id:'beautiful',female:'نتمنى يبقى نصيبج من الفرح أكبر من كلشي.',male:'نتمنى يبقى نصيبك من الفرح أكبر من كلشي.'},
 {id:'your-moment',female:'هاي اللحظة إلج، ونتمنى تبقى بذاكرتج حلوة.',male:'هاي اللحظة إلك، ونتمنى تبقى بذاكرتك حلوة.'},
 {id:'kind',female:'كوني حنونة ويا نفسج، تستاهلين كل الحب.',male:'كون حنون ويا نفسك، تستاهل كل الحب.'},
 {id:'special',female:'نتمنى هالهدية تذكّرج دائماً بشكد انتي غالية.',male:'نتمنى هالهدية تذكّرك دائماً بشكد انت غالي.'}
];
export function selectBrandPhrase(c,linkFallback='',rng=Math.random){
 const supplied=BRAND_PHRASES.find(x=>x.id===c.brandPhraseId),key=c.linkId||c.shareUrl||linkFallback;
 let index=0;if(!supplied){if(key){let hash=2166136261;for(let i=0;i<key.length;i++){hash^=key.charCodeAt(i);hash=Math.imul(hash,16777619)}index=(hash>>>0)%BRAND_PHRASES.length}else index=Math.min(BRAND_PHRASES.length-1,Math.floor(Math.max(0,Math.min(1,rng()))*BRAND_PHRASES.length))}
 const row=supplied||BRAND_PHRASES[index];return {id:row.id,text:row[c.gender==='male'?'male':'female']}
}
