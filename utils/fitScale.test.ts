import { describe, it, expect } from 'vitest';
import { computeFit } from './fitScale';

describe('computeFit', () => {
    it('基準の幅以上なら縮小しない', () => {
        expect(computeFit(1280, 720)).toEqual({ scale: 1, width: 1280, height: 720 });
        expect(computeFit(1920, 1080)).toEqual({ scale: 1, width: 1920, height: 1080 });
    });
    it('基準より狭ければ、幅が収まるように縮小し、高さは画面いっぱいにする', () => {
        expect(computeFit(640, 480)).toEqual({ scale: 0.5, width: 1280, height: 960 });
    });
    it('幅が取れないときは縮小しない', () => {
        expect(computeFit(0, 0).scale).toBe(1);
    });
});
