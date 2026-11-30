import { useLayoutEffect } from 'react';
import { computeFit } from '../utils/fitScale';

// 画面が狭いときに、PC の配置のまま全体を縮小して収める
export const useFitScale = () => {
    useLayoutEffect(() => {
        const root = document.getElementById('root');
        if (!root) return;

        const apply = () => {
            // innerWidth はピンチ操作で変わるので、配置の基準になる大きさを使う
            const { clientWidth, clientHeight } = document.documentElement;
            const { scale, width, height } = computeFit(clientWidth, clientHeight);
            root.style.zoom = String(scale);
            root.style.width = `${width}px`;
            root.style.height = `${height}px`;
        };

        apply();
        window.addEventListener('resize', apply);
        return () => window.removeEventListener('resize', apply);
    }, []);
};
