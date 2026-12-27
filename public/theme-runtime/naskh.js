let ready;

/** A document font keeps Canvas and the isolated theme on the same face. */
export function prepareNaskh(){
 ready??=(async()=>{
  const face=new FontFace('Oomnia Naskh','url(/themes/them-3-mekasa/v2/assets/Naskh-Regular.ttf)');
  document.fonts.add(face);
  await face.load();
 })().catch(()=>{ /* The theme keeps its serif fallback if the local asset is unavailable. */ });
 return ready;
}
