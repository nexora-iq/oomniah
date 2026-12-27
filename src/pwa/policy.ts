export const agentWorkspacePath=(path:string)=>path==='/workspace/agent'||path.startsWith('/workspace/agent/');
export const managedPath=(path:string)=>path==='/app'||path==='/auth/sign-in'||path==='/auth/security'||path==='/control/platform'||path.startsWith('/control/platform/')||path==='/workspace'||path.startsWith('/workspace/');
export const authorityPath=(path:string)=>path==='/control/platform'||path.startsWith('/control/platform/')||path==='/workspace'||path.startsWith('/workspace/');
export const accountPath=(path:string)=>authorityPath(path)||path==='/auth/security';
export const isStandalone=()=>window.matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true;

export function manifestKind(path:string){
 if(path==='/control/platform'||path.startsWith('/control/platform/'))return 'admin';
 if(agentWorkspacePath(path))return 'agent';
 return /^(?:\/|\/(?:themes|invitations|prices|how-it-works|faq|agents|about|contact|privacy-policy|terms)(?:\/[^/]+)*)$/.test(path)?'manifest':undefined;
}
