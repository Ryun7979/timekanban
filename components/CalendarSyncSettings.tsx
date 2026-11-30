import React, { useState } from 'react';
import { Button } from './UI/Button';
import { CalendarForm, CalendarSync } from '../hooks/useCalendarSync';
import { buildGasScript } from '../utils/calendarSync';
import gasTemplate from '../gas/Code.gs?raw';

interface CalendarSyncSettingsProps {
    sync: CalendarSync;
    value: CalendarForm;
    onChange: (value: CalendarForm) => void;
    error: string;
    helpOpen: boolean;
    onToggleHelp: () => void;
}

const inputClass = 'w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none';

export const CalendarSyncSettings: React.FC<CalendarSyncSettingsProps> = ({ sync, value, onChange, error, helpOpen, onToggleHelp }) => {
    const [copyResult, setCopyResult] = useState('');

    const copyScript = async () => {
        const secret = value.secret || crypto.randomUUID();
        onChange({ ...value, secret });
        try {
            await navigator.clipboard.writeText(buildGasScript(gasTemplate, secret));
            setCopyResult('コピーしました（合言葉入り）。GASに貼り付けてください');
        } catch {
            setCopyResult('コピーできませんでした。もう一度押してください');
        }
    };

    return (
        <div className="space-y-3 pt-6 border-t border-slate-200">
            <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer select-none">
                    <input
                        type="checkbox"
                        checked={value.enabled}
                        onChange={(e) => onChange({ ...value, enabled: e.target.checked })}
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    このボードをGoogleカレンダーに書き出す
                </label>
                <button
                    type="button"
                    onClick={onToggleHelp}
                    aria-expanded={helpOpen}
                    title="カレンダー同期の手順"
                    className={`shrink-0 px-2 py-1 text-xs font-medium rounded-lg border transition-colors ${helpOpen
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                >
                    ？ 手順
                </button>
            </div>

            {value.enabled && (
                <div className="space-y-3">
                    <p className="text-xs text-slate-500">
                        未完了のタスクとイベントを、専用のカレンダーに書き出します。カレンダー側の変更は取り込みません。
                        書き出し先は、GASを公開したGoogleアカウントです。URLと合言葉は、このブラウザにだけ保存します。
                    </p>
                    <fieldset className="space-y-1 text-sm text-slate-700">
                        <legend className="text-xs font-medium text-slate-600 mb-1">書き出すタスク</legend>
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="radio"
                                name="calendarPick"
                                checked={!value.pickedOnly}
                                onChange={() => onChange({ ...value, pickedOnly: false })}
                            />
                            全部同期
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="radio"
                                name="calendarPick"
                                checked={value.pickedOnly}
                                onChange={() => onChange({ ...value, pickedOnly: true })}
                            />
                            カードの同期がONの物だけ（現在 {sync.pickedCount}件）
                        </label>
                        {value.pickedOnly && (
                            <p className="text-xs text-slate-500">
                                ONでないタスクの予定は、カレンダーから消えます。ON/OFFは、タスクの詳細画面で切り替えます（このブラウザだけに保存）。イベントは常に書き出します。
                            </p>
                        )}
                    </fieldset>
                    <div className="space-y-1">
                        <Button type="button" variant="secondary" onClick={copyScript} className="w-full text-sm">
                            GASスクリプトをコピー
                        </Button>
                        {copyResult && <p className="text-xs text-slate-500">{copyResult}</p>}
                    </div>
                    <div className="space-y-1">
                        <label htmlFor="calendarUrl" className="block text-xs font-medium text-slate-600">ウェブアプリのURL</label>
                        <input
                            id="calendarUrl"
                            type="text"
                            className={inputClass}
                            value={value.url}
                            onChange={(e) => onChange({ ...value, url: e.target.value })}
                            placeholder="https://script.google.com/macros/s/…/exec"
                        />
                    </div>
                    <div className="space-y-1">
                        <label htmlFor="calendarSecret" className="block text-xs font-medium text-slate-600">
                            合言葉（コピーすると自動で入ります）
                        </label>
                        <input
                            id="calendarSecret"
                            type="password"
                            autoComplete="new-password"
                            className={inputClass}
                            value={value.secret}
                            onChange={(e) => onChange({ ...value, secret: e.target.value })}
                        />
                    </div>
                </div>
            )}

            {!value.enabled && sync.enabled && (
                <p className="text-xs text-slate-500">
                    OFFにすると更新を止めます。書き出した予定は残るので、不要ならGoogleカレンダーで専用カレンダーを削除してください。
                </p>
            )}

            {error && <p role="alert" className="text-xs text-red-600">{error}</p>}

            {value.enabled && sync.enabled && (
                <div className="space-y-2">
                    {sync.status.message && (
                        <p className={`text-xs ${sync.status.state === 'error' ? 'text-red-600' : 'text-slate-500'}`}>{sync.status.message}</p>
                    )}
                    {sync.status.code === 'mismatch' ? (
                        <Button type="button" variant="danger" className="w-full text-sm" onClick={() => sync.syncNow({ manual: true, force: true })}>
                            カレンダーの予定を、このボードの内容に置き換える
                        </Button>
                    ) : (
                        <Button type="button" variant="secondary" className="w-full text-sm" disabled={sync.status.state === 'syncing'} onClick={() => sync.syncNow({ manual: true })}>
                            今すぐ同期
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
};
