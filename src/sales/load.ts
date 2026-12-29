export async function loadSalesModule<T>(load: () => Promise<T>): Promise<T> {
 let timer: ReturnType<typeof setTimeout> | undefined;
 try {
  return await Promise.race([
   load(),
   new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new DOMException('Sales module timed out', 'TimeoutError')), 15000);
   }),
  ]);
 } finally {
  clearTimeout(timer);
 }
}
