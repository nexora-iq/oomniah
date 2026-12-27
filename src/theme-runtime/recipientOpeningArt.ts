type Ornament=[string,number,number,number,number];
const rose:Ornament[]=[
 ['rose',16,70,23,-12],['rose',85,22,18,14],['petal',19,25,5,21],['petal',87,69,6,-14],['kitty',79,81,10,14],
];
const box:Ornament[]=[
 ['box',17,72,23,-12],['box',83,26,17,14],['ribbon',15,27,6,-22],['ribbon',82,74,7,23],['kitty',78,89,8,15],
];
export const openingArt:Record<string,{art?:Ornament[];marks:string[]}> = {
 'them-1-hello-kitty':{art:rose,marks:['❧','♡','✧']},
 'them-2-kitty-box':{art:box,marks:['◇','✦','♡']},
 'them-9-wenter-wendow-final':{marks:['│','╵','⋮']},
 'them-3-mekasa':{art:[['scarf',17,72,26,-13],['scarf',86,25,22,21]],marks:['∿','⌁']},
 'them-8-love-me1':{art:[['bear',17,73,23,-15],['bear',84,24,17,11]],marks:['♥','♡','·']},
 'them-6-happy-birthday':{art:[['balloon-pink',13,27,24,-14],['balloon-yellow',85,72,24,12],['party-hat',17,79,16,-14]],marks:['✦','✧','◆']},
 'them-5-stars':{marks:['✦','✧','·','⋆']},
 'them-4-kromi':{art:[['duo',18,72,26,-8],['meter',84,26,19,12]],marks:['♥','◌','✧']},
 'them-10-arrow-letter':{art:[['arrow-bow',14,30,22,-10],['arrow-envelope',85,23,23,14],['arrow-cat',84,76,15,12],['arrow-heart',14,75,8,-13]],marks:['♥','✧','▪']},
};

const art=(name:string)=>'/theme-runtime/entry-art/'+name+'.webp';
export const openingScenes:Record<string,{title:string;visual?:string;decor?:string;kind:string}> = {
 'them-1-hello-kitty':{title:'وردة كيتي',kind:'rose',visual:art('rose'),decor:art('kitty')},
 'them-2-kitty-box':{title:'صندوق كيتي',kind:'box',visual:art('box'),decor:art('ribbon')},
 'them-9-wenter-wendow-final':{title:'تحت المطر',kind:'rain',visual:'/themes/them-9-wenter-wendow-final/v4-5/assets/rain-poster.webp'},
 'them-3-mekasa':{title:'السكارف الأحمر',kind:'scarf',visual:art('scarf')},
 'them-8-love-me1':{title:'تحبني لو لا؟',kind:'bears',visual:art('bear')},
 'them-6-happy-birthday':{title:'يوم ميلادك',kind:'birthday',visual:art('balloon-pink'),decor:art('party-hat')},
 'them-5-stars':{title:'بين النجوم',kind:'stars'},
 'them-4-kromi':{title:'مقياس الحب',kind:'meter',visual:art('meter'),decor:art('duo')},
 'them-10-arrow-letter':{title:'سهم الرسالة',kind:'arrow',visual:art('arrow-envelope'),decor:art('arrow-cat')},
};
