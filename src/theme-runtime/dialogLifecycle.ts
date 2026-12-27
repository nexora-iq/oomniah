let users=0,previousOverflow='';
/** Shared by nested native dialogs; a child cannot unlock its parent's page. */
export function lockDialogPage(){
 if(users++===0){previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';}
 let released=false;return()=>{if(released)return;released=true;if(--users===0)document.body.style.overflow=previousOverflow;};
}
