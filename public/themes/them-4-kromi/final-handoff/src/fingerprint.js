export const fingerprintPaths=[
 'M20 91 C18 40 48 13 89 13 C133 13 162 44 160 84',
 'M29 119 C20 88 30 47 57 34 C90 15 124 30 140 58 C151 78 144 105 140 113',
 'M42 137 C35 113 33 82 48 60 C68 32 99 35 119 54 C140 74 135 108 124 130',
 'M56 151 C47 125 49 92 63 73 C78 51 103 54 114 76 C127 101 114 129 106 151',
 'M71 162 C64 137 69 109 80 88 C86 75 98 73 102 86 C110 108 97 142 88 160',
 'M117 157 C131 140 141 116 146 94',
 'M131 146 C145 124 153 100 152 80',
 'M21 70 C22 51 34 37 44 32',
];

export function addFingerprint(button){
 const ns='http://www.w3.org/2000/svg';
 const icon=document.createElementNS(ns,'svg');
 icon.setAttribute('viewBox','0 0 180 180');icon.setAttribute('aria-hidden','true');
 for(const line of fingerprintPaths){
  const path=document.createElementNS(ns,'path');path.setAttribute('d',line);icon.append(path);
 }
 button.append(icon);
}
