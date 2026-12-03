// 主視覺大標題 HTML 測試。執行：npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heroTitleLines } from './hero-title.js';

test('標點變黃、第二行第一個字是鏡頭穿過的字', () => {
  assert.deepEqual(heroTitleLines('荖慕，', '開場！'), [
    '荖慕<span class="hc-pn">，</span>',
    '<span class="hc-zoom">開</span>場<span class="hc-pn">！</span>',
  ]);
});

test('第二行留空時，鏡頭穿過第一行的第一個字', () => {
  assert.deepEqual(heroTitleLines('荖慕開場！', ''), ['<span class="hc-zoom">荖</span>慕開場<span class="hc-pn">！</span>']);
  assert.deepEqual(heroTitleLines('荖慕開場', '   '), ['<span class="hc-zoom">荖</span>慕開場']);
});

test('標點不會被當成第一個字；換行變成 <br>；特殊字元會被跳脫', () => {
  assert.deepEqual(heroTitleLines('A&B', '，好\n戲'), ['A&amp;B', '<span class="hc-pn">，</span><span class="hc-zoom">好</span><br>戲']);
});
