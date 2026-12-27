export function localR2Environment(){
 // The existing R2 buckets now serve production. Local workflows use the
 // isolated Supabase Storage fallback, regardless of old credentials on disk.
 return {};
}
