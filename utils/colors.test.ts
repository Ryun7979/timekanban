import { describe, expect, it } from 'vitest';
import { getCategoryColor } from './colors';

const categories = [
  { id: 'a', name: 'A', color: 'bg-red-500' },
  { id: 'b', name: 'B' },
  { id: 'c', name: 'C', color: 'unknown' },
];

describe('getCategoryColor', () => {
  it('カテゴリに設定された色を返す', () => {
    expect(getCategoryColor(categories, 'a')).toBe('bg-red-500');
  });

  it('色が未設定のカテゴリ（古いデータ）は青を返す', () => {
    expect(getCategoryColor(categories, 'b')).toBe('bg-blue-500');
  });

  it('知らない色は青を返す', () => {
    expect(getCategoryColor(categories, 'c')).toBe('bg-blue-500');
  });

  it('カテゴリが見つからなければ青を返す', () => {
    expect(getCategoryColor(categories, 'x')).toBe('bg-blue-500');
  });
});
