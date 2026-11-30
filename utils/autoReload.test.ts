import { describe, it, expect } from 'vitest';
import { decideAutoReload } from './autoReload';

const base = {
    fileModified: 2000,
    lastModified: 1000,
    hasUnsavedChanges: false,
    promptedModified: 0,
    isDialogOpen: false,
};

describe('decideAutoReload', () => {
    it('ファイルが変わっていなければ何もしない', () => {
        expect(decideAutoReload({ ...base, fileModified: 1000 })).toBe('none');
    });

    it('未保存の変更がなければ、黙って読み込み直す', () => {
        expect(decideAutoReload(base)).toBe('reload');
    });

    it('未保存の変更があれば、読み込み直す前に確認する', () => {
        expect(decideAutoReload({ ...base, hasUnsavedChanges: true })).toBe('confirm');
    });

    it('同じ版の変更について、一度確認したら二度は尋ねない', () => {
        expect(decideAutoReload({ ...base, hasUnsavedChanges: true, promptedModified: 2000 })).toBe('none');
    });

    it('確認した後に、外部でさらに変わったら、もう一度尋ねる', () => {
        expect(decideAutoReload({ ...base, hasUnsavedChanges: true, fileModified: 3000, promptedModified: 2000 })).toBe('confirm');
    });

    it('別のダイアログ（タスクの編集など）を開いている間は、確認を出さずに待つ', () => {
        expect(decideAutoReload({ ...base, hasUnsavedChanges: true, isDialogOpen: true })).toBe('none');
    });
});
