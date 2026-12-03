// 案名斷詞測試（交接規格 項目 3 第 3.2 節）。執行：npm test
// 「｜」表示可以換行的位置。不同 Node 版本的詞典可能有細微差異，失敗時請先確認 Node 版本。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { phrase } from './phrase.js';

const cases = [
  ['114年度嘉義市政府「全嘉藝起來」跨年晚會', '114年度｜嘉義市｜政府｜「全嘉藝起來」｜跨年｜晚會'],
  ['【範例】古蹟走讀導覽', '【範例】｜古蹟走讀｜導覽'],
  ['某區公所傳統藝術推廣暨地方文化節慶活動委託案', '某區公所｜傳統｜藝術｜推廣暨｜地方｜文化｜節慶｜活動｜委託案'],
  ['2025 草地藝術節暨親子市集', '2025 ｜草地｜藝術節暨｜親子市集'],
];

for (const [input, expected] of cases) {
  test(input, () => assert.equal(phrase(input).join('｜'), expected));
}

test('斷詞後文字不變（只加換行位置，不增減任何字）', () => {
  for (const [input] of cases) assert.equal(phrase(input).join(''), input);
});

test('空白案名不出錯', () => assert.deepEqual(phrase(''), []));
