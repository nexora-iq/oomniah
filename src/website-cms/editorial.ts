import type {Collection} from './collections.ts';
import type {EditorialPage} from './content.ts';
export type Chapter={id:string;title:string;body:string;image:string;visible:boolean};
export type Testimonial={name:string;quote:string;visible:boolean;approved_real:boolean;id?:string;stars?:number|null;created_at?:string;updated_at?:string;source?:'manual';archived?:boolean;theme_slug?:string;image?:string;featured?:boolean};
export type SiteAd={id:string;title:string;heading?:string;body?:string;button?:string;type:'internal'|'external';media:'image'|'video';asset:string;href:string;alt:string;placement:'home'|'catalog';priority:number;starts:string;ends:string;state:'draft'|'published'|'stopped';visible:boolean};
export type Partner={id:string;name:string;href:string;description:string;image:string;visible:boolean};
export type LegalDocument=EditorialPage&{version:string;approved:boolean};
export type OccasionPreference={key:string;visible:boolean};
export type Editorial={directory?:{visible:boolean;title:string;description:string};testimonials?:Testimonial[];collections?:Collection[];guide?:Chapter[];ads?:SiteAd[];partners?:Partner[];partnersVisible?:boolean;occasions?:OccasionPreference[];agentTerms?:LegalDocument;agentPrivacy?:LegalDocument;portal?:{title:string;description:string;visible:boolean}};
export const guideSeed:Chapter[]=[
 ['المنصة والوكالة','تبيع هدايا رقمية عبر حساب واحد وصفحة بيع واحدة.'],
 ['التسجيل والتحقق','اطلب دعوة من أمنية، أكد بريدك وارفع المستمسكات داخل الحساب. انتظر المراجعة والتفعيل.'],
 ['الدخول إلى لوحة الوكيل','سجّل الدخول بالبريد وكلمة المرور، ثم أدخل رمز التحقق المرسل إلى بريدك.'],
 ['صفحة البيع الشخصية','استخدم الصفحة المرتبطة بحسابك من لوحة الوكيل.'],
 ['فتح نقاط البيع','من الرئيسية، اختر «إنشاء طلب جديد» وحدد طريقة إصدار الهدية.'],
 ['اختيار ثيم الهدية','اختر ثيماً متاحاً وباقة المدة. راجع السعر المعتمد قبل الاتفاق.'],
 ['إنشاء الطلب أو الحجز','اختر إصداراً مباشراً أو طلب تعبئة. إذا كانت أمنية تستلم المال، قد يبقى الطلب قيد مراجعة الدفع ضمن الحد المسموح. لا تتاح الأرباح قبل تأكيد القبض.'],
 ['الأسماء والرسالة والوسائط','أدخل الأسماء والرسالة وارفع الصور ضمن الحد المسموح. اختر الأغنية من مكتبة أمنية أو اطلب إضافتها من لوحة الوكيل.'],
 ['معاينة المسودة','افتح المعاينة وراجع الأسماء قبل الحفظ. المعاينة لا تبدأ الاشتراك.'],
 ['الإصدار والتسليم','انسخ الرابط من شاشة النجاح وشاركه. عند انقطاع الرد استعد الطلب نفسه.'],
 ['الطلبات والحجوزات','افتح سجل الطلبات أو صفحة الحجوزات، ثم استخدم الفلاتر والحالة.'],
 ['العمولة والرصيد','افتح «المالية» لتمييز أرباحك المستحقة والرصيد المتاح وطلبات السحب المعلقة.'],
 ['التسوية أو السحب','قدّم تسوية حصة أمنية في A أو طلب سحب من المستحقات المتاحة في B. الإدارة تؤكد العملية الفعلية.'],
 ['التعديل والتجديد','افتح أدوات الصيانة حسب الصلاحية، واقرأ الرسم قبل التأكيد.'],
 ['معالجة الأخطاء','تحقق من نتيجة العملية قبل إنشاء طلب جديد، وراجع الصلاحية عند رفض الوصول.'],
 ['الأسئلة والدعم','راسل أمنية عبر الحسابات الرسمية. أبقِ بيانات العميل والمستمسكات خارج المحادثات العامة.'],
].map(([title,body],i)=>({id:'chapter-'+(i+1),title,body,image:'',visible:true}));
export const defaultPortal={title:'كن وكيلاً مع أمنية',description:'ساعد الزبائن على تحويل رسائلهم وصورهم إلى هدايا رقمية يشاركونها عبر رابط.',visible:true};
export const draftLegal=(kind:'terms'|'privacy'):LegalDocument=>kind==='terms'
 ?{title:'شروط وأحكام الوكلاء',description:'محاور المراجعة القانونية للوكالة الرقمية.',date:'',version:'',approved:false,blocks:[{title:'الحساب والتفعيل',body:'تسجيل الوكيل، مراجعة الهوية والصلاحيات وتعليق الحساب.'},{title:'العقد والتحصيل',body:'المبيعات، العمولة، التسوية والسحب وفق العقد المعتمد.'}]}
 :{title:'سياسة خصوصية الوكلاء',description:'محاور المراجعة القانونية لمعالجة بيانات الوكيل.',date:'',version:'',approved:false,blocks:[{title:'الهوية والتواصل',body:'بيانات التسجيل والتحقق والمستمسكات وسبب طلب كل فئة.'},{title:'المعالجة والحقوق',body:'تحديد جهات الوصول والاحتفاظ وطلبات الدعم والحقوق بعد اعتماد المالك.'}]};
