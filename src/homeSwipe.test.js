import {describe,it,expect} from 'vitest';
import {homeSwipeAction as action} from './homeSwipe.js';
describe('Android home drawer navigation',()=>{
 it('left swipe opens right drawer without page navigation',()=>expect(action({dx:-100,dy:10})).toBe('open-right'));
 it('right swipe opens existing left drawer',()=>expect(action({dx:100,dy:10})).toBe('open-left'));
 it('right swipe closes right drawer',()=>expect(action({dx:100,dy:10,rightOpen:true})).toBe('close-right'));
 it('left swipe on right drawer does not navigate',()=>expect(action({dx:-100,dy:10,rightOpen:true})).toBeNull());
 it('left swipe closes left drawer only',()=>expect(action({dx:-100,dy:10,leftOpen:true})).toBe('close-left'));
 it('ignores vertical and short gestures',()=>{expect(action({dx:100,dy:90})).toBeNull();expect(action({dx:-25,dy:0})).toBeNull()});
});
