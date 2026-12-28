import {activeThemeDefinitions} from './definitions.ts';
import {FIRST_WISH_SLUG} from './firstWish.ts';

export const slotDefinitions = {
 cover: { label:'غلاف الكتالوج', mime:'image/png', maxMiB:2, surface:'catalog' },
 preview: { label:'صورة المعاينة', mime:'image/png', maxMiB:2, surface:'preview' },
 background: { label:'خلفية شاشة الافتتاح', mime:'image/png', maxMiB:2, surface:'gift' },
 decoration: { label:'زينة شاشة الافتتاح', mime:'image/png', maxMiB:2, surface:'gift' },
 audio: { label:'الأغنية الافتراضية', mime:'audio/mpeg', maxMiB:3, surface:'gift' },
 video: { label:'فيديو المشهد', mime:'video/mp4', maxMiB:5, surface:'gift' },
} as const;
export type RuntimeSlot = keyof typeof slotDefinitions;
export type RuntimeAssets = Partial<Record<RuntimeSlot,string>>;
export const runtimeSlots = Object.keys(slotDefinitions) as RuntimeSlot[];
export const runtimeId = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const runtimeKey = /^[A-Za-z0-9_-]{1,128}$/;
export const runtimeExtension = (slot:RuntimeSlot) => slot==='audio'?'mp3':slot==='video'?'mp4':'png';
export function slotsForTheme(slug:string){
 if(slug===FIRST_WISH_SLUG)return runtimeSlots.filter(slot=>slot==='cover'||slot==='preview');
 if(!activeThemeDefinitions.some(theme=>theme.slug===slug))return [];
 return runtimeSlots.filter(slot=>slot!=='video'||slug==='them-3-mekasa'||slug==='them-9-wenter-wendow-final');
}
