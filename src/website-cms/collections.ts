export const collectionPatterns={
 letters:'رسائل رومانسية',reconcile:'رسالة مصالحة',surprise:'صندوق مفاجآت',
 ceremony:'بطاقات الدعوات',holidays:'أضواء العيد',birthday:'احتفال ميلاد',
} as const;
export const collectionPalettes={
 original:'ألوان النمط',rose:'عنابي ووردي',linen:'عاجي وذهبي',jade:'أخضر ونحاسي',lilac:'بنفسجي ومرجاني',ink:'كحلي وعاجي',
} as const;
export type CollectionPattern=keyof typeof collectionPatterns;
export type CollectionPalette=keyof typeof collectionPalettes;
export type Group={slug:string;title:string;description:string;pattern:CollectionPattern;palette?:CollectionPalette;visible:boolean;themes:string[]};
export type Collection=Group&{palette:CollectionPalette;image:string;alt:string;cta:string;groups:Group[]};
type ThemeReference={id:string;slug:string};
type PublicTheme=ThemeReference&{available:boolean};

export const collectionArtwork:Record<CollectionPattern,string>={
 letters:'/official/collections/letters.webp',reconcile:'/official/collections/letters.webp',surprise:'/official/hero-gift.webp',
 ceremony:'/official/collections/ceremony.webp',holidays:'/official/collections/holidays.webp',birthday:'/official/collections/birthday.webp',
};

export const collectionIndex='/themes/collections';
export const collectionPath=(slug:string,group?:string)=>collectionIndex+'/'+slug+(group?'/'+group:'');
export function matchCollectionRoute(path:string){
 const [root,area,collection,group,...tail]=path.replace(/\/$/,'').slice(1).split('/');
 return root==='themes'&&area==='collections'&&!tail.length?{collection,group}:null;
}

export function defaultCollections(themes:ThemeReference[]):Collection[]{
 const identity=(...slugs:string[])=>slugs.flatMap(slug=>themes.find(t=>t.slug===slug)?.id??[]);
 const group=(slug:string,title:string,description:string,pattern:CollectionPattern,ids:string[]=[]):Group=>({slug,title,description,pattern,visible:true,themes:ids});
 const collection=(item:Group,cta:string,groups:Group[]):Collection=>({...item,cta,groups,palette:'original',image:'',alt:''});
 return [
  collection(group('love-and-gifts','الحب والاعتذار والهدايا','رسالة لمن تحب، وكلمة تقرّب المسافات، ومفاجأة تجد طريقها إلى القلب.','letters'),'تواصل لترتيب هديتك',[
   group('love','الحب','تفاصيل صغيرة تحمل مشاعر كبيرة.','letters',identity('them-8-love-me1')),
   group('apology','الاعتذار','ابدأ بكلماتك، واترك للرسالة مساحة هادئة.','reconcile'),
   group('surprises','الهدايا والمفاجآت','لحظة يفتحها أحبّاؤك عندما يصلهم الرابط.','surprise',identity('them-2-kitty-box')),
  ]),
  collection(group('weddings-and-events','الأعراس والخطوبة والمناسبات','احتفالات تستحق بطاقة تليق بها، من الخطوبة إلى يوم العرس.','ceremony'),'تواصل حول المناسبة',[
   group('weddings','الأعراس','اختيارات للعرس من الكتالوج.','ceremony'),
   group('engagements','الخطوبة','تفاصيل رقيقة للاحتفال بالبداية.','ceremony'),
   group('social-events','المناسبات الاجتماعية','مناسبات تجمع الأهل والأصدقاء.','ceremony'),
  ]),
  collection(group('eid','تهاني الأعياد','أرسل تحيّتك بلمسة شخصية في أيام العيد.','holidays'),'تواصل لترتيب التهنئة',[
   {...group('eid-al-fitr','عيد الفطر','تهنئة قصيرة وذكرى تبقى.','holidays'),palette:'jade'},
   {...group('eid-al-adha','عيد الأضحى','شارك أمنياتك مع من تحب.','holidays'),palette:'ink'},
  ]),
  collection(group('birthdays','أعياد الميلاد','شموع وألوان وفرحة تُفتح برابط.','birthday'),'تواصل لترتيب المفاجأة',[
   group('greetings','تهاني الميلاد','اختر تهنئة تليق بيومه.','birthday',identity('them-6-happy-birthday')),
   group('surprises','مفاجآت الميلاد','رتّب لحظة غير متوقعة في يوم الميلاد.','surprise'),
  ]),
 ];
}

export function collectionThemeIds(collection:Collection){
 return [...new Set([...collection.themes,...collection.groups.flatMap(group=>group.themes)])];
}

export function publicCollections(configured:Collection[]|undefined,themes:PublicTheme[]){
 const allowed=new Set(themes.filter(theme=>theme.available).map(theme=>theme.id));
 const filter=(ids:string[])=>ids.filter(id=>allowed.has(id));
 return (configured??defaultCollections(themes)).flatMap(collection=>{
  if(!collection.visible)return [];
  const groups=collection.groups.filter(group=>group.visible).map(group=>({...group,themes:filter(group.themes)})).filter(group=>group.themes.length);
  const result={...collection,themes:filter(collection.themes),groups};
  return collectionThemeIds(result).length?[result]:[];
 });
}
