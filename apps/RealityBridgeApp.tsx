import React, { useCallback, useEffect, useState } from 'react';
import { useOS } from '../context/OSContext';
import { isRealityBridgeAvailable, realityBridge, type RealityBridgeStatus } from '../utils/realityBridge';

const RealityBridgeApp: React.FC = () => {
    const { closeApp } = useOS();
    const [status, setStatus] = useState<RealityBridgeStatus | null>(null);
    const [error, setError] = useState('');
    const [brightness, setBrightness] = useState(60);
    const [volume, setVolume] = useState(50);
    const [pkg, setPkg] = useState('');
    const [screenText, setScreenText] = useState('');

    const available = isRealityBridgeAvailable();

    const refresh = useCallback(async () => {
        if (!available) { setError('现实桥要装成 APK 才连得上。'); return; }
        try {
            setStatus(await realityBridge.getStatus());
            setError('');
        } catch (e: any) {
            setError(e?.message || String(e));
        }
    }, [available]);

    useEffect(() => { void refresh(); }, [refresh]);

    const guard = async (fn: () => Promise<any>) => {
        try { await fn(); setError(''); }
        catch (e: any) { setError(e?.message || String(e)); }
    };

    const btn = 'px-3 py-1.5 rounded-full text-xs bg-white border border-slate-200 text-slate-600 active:scale-95';

    return (
        <div className="h-full w-full bg-slate-50 flex flex-col font-light">
            <div className="bg-white/70 backdrop-blur-md border-b border-white/40 shrink-0" style={{ paddingTop: 'var(--chrome-top)' }}>
                <div className="flex items-center px-4 py-3">
                    <button onClick={() => closeApp()} className="p-2 -ml-2 rounded-full hover:bg-black/5 active:scale-90 transition-transform">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-slate-600">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
                        </svg>
                    </button>
                    <h1 className="text-xl font-medium text-slate-700 tracking-wide flex-1">现实桥</h1>
                    <button onClick={() => void refresh()} className="px-3 py-1.5 rounded-full text-xs bg-slate-100 text-slate-600 active:scale-95">
                        刷新
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                <div className="bg-white rounded-2xl p-4 space-y-2 shadow-sm">
                    <div className="text-xs text-slate-500">
                        无障碍：{status?.accessibilityConnected ? '已连接' : status?.accessibilityEnabled ? '已开未连接' : '未开'}
                    </div>
                    <button onClick={() => guard(() => realityBridge.openAccessibilitySettings())} className={btn}>
                        去开无障碍
                    </button>
                    <div className="text-[11px] text-slate-400">开了无障碍，点击、滑动、返回、读屏那几样才用得动。</div>
                </div>

                <div className="bg-white rounded-2xl p-4 space-y-2 shadow-sm">
                    <div className="text-xs text-slate-500">手势</div>
                    <div className="flex flex-wrap gap-2">
                        <button className={btn} onClick={() => guard(() => realityBridge.press({ action: 'back' }))}>返回</button>
                        <button className={btn} onClick={() => guard(() => realityBridge.press({ action: 'home' }))}>桌面</button>
                        <button className={btn} onClick={() => guard(() => realityBridge.press({ action: 'recents' }))}>最近任务</button>
                        <button className={btn} onClick={() => guard(async () => { const r = await realityBridge.readScreen(); setScreenText(r.text || '（没读到字）'); })}>读屏幕</button>
                    </div>
                    {screenText ? (
                        <pre className="whitespace-pre-wrap break-words text-[11px] text-slate-500 max-h-48 overflow-y-auto bg-slate-50 rounded-xl p-2">{screenText}</pre>
                    ) : null}
                </div>

                <div className="bg-white rounded-2xl p-4 space-y-2 shadow-sm">
                    <div className="text-xs text-slate-500">亮度 {brightness}%</div>
                    <input type="range" min={1} max={100} value={brightness} onChange={e => setBrightness(Number(e.target.value))} className="w-full" />
                    <button className={btn} onClick={() => guard(() => realityBridge.setBrightness({ level: brightness }))}>应用亮度</button>
                    <div className="text-xs text-slate-500 pt-2">音量 {volume}%</div>
                    <input type="range" min={0} max={100} value={volume} onChange={e => setVolume(Number(e.target.value))} className="w-full" />
                    <button className={btn} onClick={() => guard(() => realityBridge.setVolume({ level: volume }))}>应用音量</button>
                </div>

                <div className="bg-white rounded-2xl p-4 space-y-2 shadow-sm">
                    <div className="text-xs text-slate-500">打开应用（包名）</div>
                    <input value={pkg} onChange={e => setPkg(e.target.value)} placeholder="com.tencent.mm" className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-violet-300" />
                    <button className={btn} onClick={() => guard(() => realityBridge.openApp({ package: pkg }))}>打开</button>
                </div>

                {error ? <div className="text-xs text-rose-500 break-words">{error}</div> : null}
            </div>
        </div>
    );
};

export default RealityBridgeApp;
