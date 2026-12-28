# مراجع التصميم المعتمدة

لطبقات أول أمنية، استُخدم ImageGen لفصل الصندوق العاجي بلا شريط في الإضاءة الأصلية، وتهيئة الصندوق المفتوح مع الكرة والبطانة، والظرف ذي الختم المفتوح والورقة داخله. استُخدم أيضاً لتوسيع الكوخ الثلجي من الخارج والكوخ الدافئ من الداخل إلى خلفيتين أفقيتين. تتحرك العناصر في العارض عبر طبقات مستقلة تستجيب للمستخدم.

المسارات أدناه داخل مجلد المشروع. المجلد `.local-development` خاص بهذه الآلة. احتفظ بالحزم الأصلية عند نقل مساحة العمل. اعتمد ملفات التصميم باسمها الأصلي، وصنّف صور التنفيذ كأدلة منفصلة.

| النطاق | الأصل المعتمد على هذه الآلة | مصدر التنفيذ |
|---|---|---|
| BRAND-01 | حزمة `OOMNIA_BRAND_01_Asset_Pack.zip` في Downloads. نسخ المشروع في `brand-source/brand-01/originals/24623.webp` إلى `24628.webp` و`28346.mp4`، والفهرس `brand-source/brand-01/ASSET_MANIFEST.json` | [ملفات الهوية](../public/brand/v1)، [مكونات الهوية](../src/brand) |
| الموقع الأبيض | `.local-development/website-home-final/01_APPROVED_DESIGN` و`.local-development/website-landing-final/01_APPROVED_DESIGN` | [الموقع](../src/pages/oomniah)، [إدارة المحتوى](../src/website-cms) |
| المظاهر السبعة | `.local-development/website-appearances-final/01_APPEARANCE_DESIGNS` و`03_SPEC` داخل الحزمة نفسها | [دعم المظاهر والمحتوى](../src/website-cms) |
| الأغلفة | `C:/Users/HP/Downloads/OOMNIA_FINAL_02_APPROVED_COVERS.zip`، للويب [الأغلفة والمشاركة](../public/official/final-02) | [سجل صور الإطلاق](../src/theme-management/launchArtwork.ts) |
| أول أمنية | `C:/Users/HP/Downloads/OOMNIA_THEME_06_FIRST_WISH_COMPLETE.zip`، المشاهد المعتمدة والنظيفة والغلافان والشعار | [WebP وJPEG للإصدار الأول](../public/official/first-wish/v1)، [عناصر التحريك](../src/theme-runtime/first-wish/SceneObjects.tsx) |
| POST04 وPOST05 | `.local-development/post-launch-05-pack/DESIGN_INDEX_AR.md` يحصر 19 لوحة حالية و6 مراجع مستبدلة. تشمل اللوحات الإصدار والموسيقى والصور والباركود والتسليم والمحافظ وملف الهدية والخطأ والدفع | [المبيعات](../src/sales)، [السجلات](../src/records)، [المالية](../src/admin-finance) |
| تحت المطر | `.local-development/rain-v5/OOMNIA_RAIN_V5_FINAL` | [الإصدار الجديد](../public/themes/them-9-wenter-wendow-final/v5-post05) |
| السكارف الأحمر | `.local-development/scarf-v3/references` | [الإصدار الجديد](../public/themes/them-3-mekasa/v3-post05) |
| بين النجوم | `.local-development/stars-v2-source/OOMNIA_STARS_V2_FINAL` | [الإصدار الجديد](../public/themes/them-5-stars/v2-post05) |
| سهم الرسالة | `.local-development/arrow-v2-source/OOMNIA_ARROW_LETTER_V2_FINAL` | [الإصدار الجديد](../public/themes/them-10-arrow-letter/v2-post05) |
| يوم ميلادك | `.local-development/birthday-v2-source/OOMNIA_BIRTHDAY_V2_FINAL` | [الإصدار الجديد](../public/themes/them-6-happy-birthday/v2-post05) |

قرارات استبدلت مراجع أقدم. صفحة الإصدار صفحة واحدة، والسعر والدفع يندمجان فيها، ومكتبة الموسيقى مبسطة. تفاصيل السجلات تنزلق من اليسار على الحاسوب وتمتلئ بها شاشة الهاتف، ونوافذ التأكيد الصغيرة تبقى في المنتصف. عند خلاف بصري ارجع للوحة الحالية وقرار المؤسس في [ملف التسليم](../OOMNIA_HANDOFF.md).

### أصول مشاركة POST-LAUNCH-06

تستخدم بيانات المشاركة صور FINAL-02 المعتمدة نفسها بصيغة JPEG خفيفة من [أصول مشاركة فرع النشر](../../oomniah-post-launch-06/public/official/final-02/share). بقيت ملفات الصور الأصلية في مجلدَي `preview-social` و`gift-social`. بطاقة الموقع والأيقونات من حزمة BRAND-01، وتُلحق بصمة الأصول بعناوينها في مستند Cloudflare.
