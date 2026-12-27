// Shared by image exports inside versioned theme frames.
export function loadBrandWordmark(){
 const logo=new Image();
 logo.src='/brand/v1/wordmark-red.png';
 return logo.decode().then(()=>logo);
}
