import React from 'react';
import { buildExportFilename, buildRecoveryData } from '../utils/exportData';
import { downloadJson } from '../utils/download';

interface State {
    error: Error | null;
}

// 描画中の例外で画面全体が真っ白になるのを防ぎ、手元のデータを書き出せる画面を出す
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
    state: State = { error: null };

    static getDerivedStateFromError(error: Error): State {
        return { error };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        console.error('Unexpected render error:', error, info.componentStack);
    }

    private handleExport = () => {
        // React の状態は壊れているかもしれないので、localStorage から読む
        const data = buildRecoveryData(key => localStorage.getItem(key));
        downloadJson(data, buildExportFilename(data.appName));
    };

    render() {
        if (!this.state.error) return this.props.children;
        return (
            // #root の大きさは App（useFitScale）が決めていて、落ちた後は画面に合わせ直されないので、画面全体に固定する
            <div className="fixed inset-0 overflow-auto flex items-center justify-center bg-slate-50 p-6">
                <div role="alert" className="max-w-lg w-full bg-white rounded-xl shadow-lg border border-slate-200 p-6 space-y-4">
                    <h1 className="text-lg font-bold text-red-600">画面の表示中にエラーが起きました</h1>
                    <p className="text-sm text-slate-600">
                        ブラウザに保存されているデータを JSON で書き出してから、再読み込みしてください。
                        書き出したファイルは、インポートで読み込めます。
                    </p>
                    <p className="text-xs text-slate-400 break-all">{this.state.error.message}</p>
                    <div className="flex gap-3 justify-end">
                        <button
                            type="button"
                            onClick={this.handleExport}
                            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                        >
                            データを JSON で書き出す
                        </button>
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
                        >
                            再読み込み
                        </button>
                    </div>
                </div>
            </div>
        );
    }
}
