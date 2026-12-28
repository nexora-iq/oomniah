import assert from 'node:assert/strict';
import {test} from 'node:test';
import {advanceHold,countdown,nextWishScene,ribbonDistance,wishPage,wishWords} from '../src/theme-runtime/first-wish/story.ts';
import {FIRST_WISH_RELEASE,FIRST_WISH_SLUG,FIRST_WISH_YEAR} from '../src/theme-management/firstWish.ts';
import {previewPath,previewSlug} from '../src/theme-management/previewPaths.ts';

test('First Wish uses a fixed year and keeps the separate public preview route',()=>{
 assert.equal(FIRST_WISH_YEAR,2027);
 assert.equal(FIRST_WISH_RELEASE,'v1');
 assert.equal(previewSlug('wish'),FIRST_WISH_SLUG);
 assert.equal(previewPath(FIRST_WISH_SLUG),'/p/wish');
 assert.equal(wishWords('male').instructions.door,'افتح الباب');
 assert.equal(wishWords('female').instructions.door,'افتحي الباب');
});

test('First Wish accumulates only the active holds and bounds short drags',()=>{
 const first=advanceHold(0,1250);
 assert.equal(countdown(first),2);
 assert.equal(advanceHold(first,0),first);
 const second=advanceHold(first,1120);
 assert.equal(countdown(second),1);
 assert.equal(advanceHold(second,1300),3000);
 assert.equal(ribbonDistance(40),52);
 assert.equal(ribbonDistance(900),190);
});

test('First Wish keeps blank lines, emoji and album presence in order',()=>{
 const message=['عنوان',...Array.from({length:48},(_,index)=>index%5===0?'':`ذكرى ${index+1} 🤍`),'النهاية'];
 assert.deepEqual(wishPage(message,7).flat(),message);
 assert.equal(nextWishScene('globe',true),'letter');
 assert.equal(nextWishScene('letter',true),'album');
 assert.equal(nextWishScene('letter',false),'finale');
 assert.equal(nextWishScene('album',true),'finale');
});
