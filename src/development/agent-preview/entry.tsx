// Visual prototype: no operational transport is installed on this page.
if(import.meta.env.DEV&&location.origin==='http://127.0.0.1:5173'){
 const original=window.fetch.bind(window);
 window.fetch=(input,init)=>{
  const url=new URL(input instanceof Request?input.url:String(input),location.href);
  const method=(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
  if(!['GET','HEAD'].includes(method)||/\/(functions\/v1|rest\/v1|auth\/v1|realtime\/v1|storage\/v1)(\/|$)/.test(url.pathname)||url.port==='54321')
   return Promise.reject(Error('TASK26A preview has no operational API connection'));
  return original(input,init);
 };
 void Promise.all([import('react-dom/client'),import('react-router-dom'),import('./Workspace')]).then(([{createRoot},{BrowserRouter},{default:Workspace}])=>{
  document.title='أمنية — معاينة مساحة الوكيل';
  createRoot(document.getElementById('root')!).render(<BrowserRouter><Workspace/></BrowserRouter>);
 });
}
