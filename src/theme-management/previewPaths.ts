export const previewSlugs={rain:'them-9-wenter-wendow-final',scarf:'them-3-mekasa',stars:'them-5-stars',arrow:'them-10-arrow-letter',birthday:'them-6-happy-birthday'} as const;
export function previewSlug(alias:string|undefined){
 return alias&&Object.hasOwn(previewSlugs,alias)?previewSlugs[alias as keyof typeof previewSlugs]:undefined;
}
export function previewPath(slug:string){
 const match=Object.entries(previewSlugs).find(([,theme])=>theme===slug);
 return match?'/p/'+match[0]:'/preview/'+encodeURIComponent(slug);
}
