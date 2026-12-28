import {ARROW_ART,ARROW_SLUG,type LAUNCH_THEMES} from '../../theme-management/displayNames';
import {FIRST_WISH_SLUG} from '../../theme-management/firstWish';

export const catalogCaptions:Record<keyof typeof LAUNCH_THEMES,string>={
 'them-1-hello-kitty':'باقة ورد ورسالة من القلب.',
 'them-2-kitty-box':'صندوق يخبي بداخله مفاجأة حلوة.',
 'them-9-wenter-wendow-final':'قلب على زجاج، ورسالة تنتظر.',
 'them-3-mekasa':'اسحب السكارف واكتشف المفاجأة.',
 'them-8-love-me1':'سؤال بسيط وجواب مو سهل!',
 'them-6-happy-birthday':'احتفال مميز لشخص مميز.',
 'them-5-stars':'اسمك يلمع بين النجوم.',
 'them-4-kromi':'اكتشف شكد الحب ببصمة إصبعك.',
 [ARROW_SLUG]:ARROW_ART.description,
 [FIRST_WISH_SLUG]:'كوخ دافئ، شجرة أمنيات ورسالة للسنة الجديدة.',
};
