export const websiteAppearances = {
 white:'الأبيض',red:'الأحمر',black:'الأسود',ramadan:'رمضان',eid:'العيد',christmas:'الكريسماس',valentine:'عيد الحب',
} as const;
export type WebsiteAppearance = keyof typeof websiteAppearances;
export function websiteAppearance(value:unknown):WebsiteAppearance {
 return typeof value==='string'&&Object.hasOwn(websiteAppearances,value)?value as WebsiteAppearance:'white';
}

export const whiteBrand=(value:unknown)=>['red','black','ramadan','christmas'].includes(websiteAppearance(value));

export const websiteHeaderTone=(value:unknown)=>['red','black','ramadan'].includes(websiteAppearance(value))?'white':'red';
