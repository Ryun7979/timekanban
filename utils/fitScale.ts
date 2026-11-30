// 操作が無理なく並ぶ、画面の最小の幅（px）。これより狭ければ、この幅で配置して縮小する。
// index.html の viewport の width（スマホ用）もこの値に合わせる。
export const MIN_LAYOUT_WIDTH = 1280;

/** 表示領域の大きさから、縮小率と、縮小前の配置の大きさを求める */
export const computeFit = (viewWidth: number, viewHeight: number) => {
    const scale = viewWidth > 0 ? Math.min(1, viewWidth / MIN_LAYOUT_WIDTH) : 1;
    return { scale, width: viewWidth / scale, height: viewHeight / scale };
};
