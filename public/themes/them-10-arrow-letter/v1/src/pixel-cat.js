// Original 16×16 cat palette and sprites from the handoff's love-letter-main/love.js.
const palette = {k:'#221d1c',w:'#fdfdfd',p:'#15110f',r:'#e23b4e',n:'#ff8fa3',c:'#ffb3c1'};
const faces = {
  idle: ['kwwwwkkkkkkwwwwk','kwppwkkkkkkwppwk','kwppwkkkkkkwppwk'],
  happy: ['kkkkkkkkkkkkkkkk','kwkkwkkkkkkwkkwk','kkwwkkkkkkkkwwkk'],
  blink: ['kkkkkkkkkkkkkkkk','kwwwwkkkkkkwwwwk','kkkkkkkkkkkkkkkk'],
};

export function drawCat(canvas, mood = 'idle') {
  canvas.width = canvas.height = 16;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const rows = [
    '..k..........k..','.kkk........kkk.','kkkk........kkkk','kkkkkkkkkkkkkkkk',
    ...faces[mood],
    'kcckkkknnkkkkcck','.kkkkkkkkkkkkkk.','kkkkkkrrkrrkkkkk','kkkkkrrrrrrrkkkk',
    'kkkkkrrrrrrrkkkk','.kkkkkrrrrrkkkk.','..kkkkkrrrkkkk..','....kk..r.kk....','................',
  ];
  rows.forEach((row,y) => [...row].forEach((pixel,x) => {
    if (palette[pixel]) {
      ctx.fillStyle = palette[pixel];
      ctx.fillRect(x,y,1,1);
    }
  }));
}
