import React, { useCallback, useEffect, useState } from 'react';
import { useOS } from '../context/OSContext';
import { isRealityBridgeAvailable, realityBridge, type RealityBridgeStatus, type RealitySnapshot } from '../utils/realityBridge';

const numCls = 'w-[70px] rounded-xl border border-slate-200 px-2 py-1 text-xs text-slate-700 outline-none focus:border-violet-300';
const inputCls = 'w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-violet-300';
const btn = 'px-3 py-1.5 rounded-full text-xs bg-white border border-slate-200 text-slate-600 active:scale-95';
const card = 'bg-white rounded-2xl p-4 space-y-2 shadow-sm';
const head = 'text-xs text-slate-500';

const netLabel = (n?: string) => n === 'wifi' ? 'Wi-Fi' : n === 'cellular' ? '移动网络' : n === 'other' ? '其它网络' : '没有网络';

const RealityBridgeApp: React.FC = () => {
    const { closeApp } = useOS();
    const [status, setStatus] = useState<RealityBridgeStatus | null>(null);
    const [snap, setSnap] = useState<RealitySnapshot | null>(null);
    const [error, setError] = useState('');
    const [brightness, setBrightness] = useState(60);
    const [volume, setVolume] = useState(50);
    const [torchOn, setTorchOn] = useState(false);
    const [pkg, setPkg] = useState('');
    const [url, setUrl] = useState('');
    const [alarmH, setAlarmH] = useState(7);
    const [alarmM, setAlarmM] = useState(0);
    const [timerMin, setTimerMin] = useState(20);
    const [screenText, setScreenText] = useState('');
    const [tapX, setTapX] = useState(540);
    const [tapY, setTapY] = useState(1200);
    const [swX1, setSwX1] = useState(540);
    const [swY1, setSwY1] = useState(1600);
    const [swX2, setSwX2] = useState(540);
    const [swY2, setSwY2] = useState(600);

    const available = isRealityBridgeAvailable();

    const refresh = useCallback(async () => {
        if (!available) { setError('现实桥要装成 APK 才连得上。'); return; }
        try {
            const s = await realityBridge.getStatus();
            setStatus(s);
            const sn = await realityBridge.getSnapshot().catch(() => null);
            if (sn) setSnap(sn);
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

    const summary = snap
        ? [
            snap.batteryPercent >= 0 ? `电量 ${snap.batteryPercent}%${snap.charging ? '，正在充电' : ''}` : '',
            `在用${netLabel(snap.network)}`,
            snap.apps && snap.apps.length
                ? `今天用得最多：${snap.apps.map(a => `${a.label} ${a.minutes} 分钟`).join('、')}`
                : (snap.hasUsageAccess ? '今天还没记到使用时长' : '没给「使用情况访问」权限，读不到在看什么'),
        ].filter(Boolean).join('，')
        : '';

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
                <div className={card}>
                    <div className={head}>
                        无障碍：{status?.accessibilityConnected ? '已连接' : status?.accessibilityEnabled ? '已开未连接' : '未开'}
                    </div>
                    <button onClick={() => guard(() => realityBridge.openAccessibilitySettings())} className={btn}>
                        去开无障碍
                    </button>
                    <div className="text-[11px] text-slate-400">开了无障碍，点击、滑动、返回、读屏那几样才用得动。</div>
                </div>

                <div className={card}>
                    <div className={head}>感知 · 手机现在什么样</div>
                    <div className="text-[12px] text-slate-600 leading-relaxed">{summary || '还没读到，点刷新试试。'}</div>
                    {snap && !snap.hasUsageAccess ? (
                        <button onClick={() => guard(() => realityBridge.openUsageAccessSettings())} className={btn}>
                            去给「使用情况访问」权限
                        </button>
                    ) : null}
                    <div className="text-[11px] text-slate-400">这段就是角色能看到的手机现状（电量、网络、今天在用什么）。</div>
                </div>

                <div className={card}>
                    <div className={head}>操作设备</div>
                    <div className="flex flex-wrap gap-2">
                        <button className={btn} onClick={() => guard(async () => {
                            const next = !torchOn;
                            await realityBridge.setTorch({ on: next });
                            setTorchOn(next);
                        })}>{torchOn ? '关手电筒' : '开手电筒'}</button>
                        <button className={btn} onClick={() => guard(() => realityBridge.media({ action: 'pause' }))}>暂停音乐</button>
                        <button className={btn} onClick={() => guard(() => realityBridge.media({ action: 'play' }))}>继续</button>
                        <button className={btn} onClick={() => guard(() => realityBridge.media({ action: 'prev' }))}>上一首</button>
                        <button className={btn} onClick={() => guard(() => realityBridge.media({ action: 'next' }))}>下一首</button>
                    </div>

                    <div className="pt-2">
                        <div className={head}>亮度 {brightness}%</div>
                        <input type="range" min={1} max={100} value={brightness} onChange={e => setBrightness(Number(e.target.value))} className="w-full" />
                        <button className={btn} onClick={() => guard(() => realityBridge.setBrightness({ level: brightness }))}>应用亮度</button>
                    </div>

                    <div className="pt-2">
                        <div className={head}>音量 {volume}%</div>
                        <input type="range" min={0} max={100} value={volume} onChange={e => setVolume(Number(e.target.value))} className="w-full" />
                        <button className={btn} onClick={() => guard(() => realityBridge.setVolume({ level: volume }))}>应用音量</button>
                    </div>

                    <div className="pt-2 space-y-1">
                        <div className={head}>打开应用（包名）</div>
                        <input value={pkg} onChange={e => setPkg(e.target.value)} placeholder="com.tencent.mm" className={inputCls} />
                        <button className={btn} onClick={() => guard(() => realityBridge.openApp({ package: pkg }))}>打开</button>
                    </div>

                    <div className="pt-2 space-y-1">
                        <div className={head}>打开网页</div>
                        <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://..." className={inputCls} />
                        <button className={btn} onClick={() => guard(() => realityBridge.openUrl({ url }))}>用浏览器打开</button>
                    </div>

                    <div className="pt-2 space-y-1">
                        <div className={head}>设闹钟 / 倒计时</div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <input className={numCls} type="number" min={0} max={23} value={alarmH} onChange={e => setAlarmH(Number(e.target.value))} />
                            <span className="text-xs text-slate-400">:</span>
                            <input className={numCls} type="number" min={0} max={59} value={alarmM} onChange={e => setAlarmM(Number(e.target.value))} />
                            <button className={btn} onClick={() => guard(() => realityBridge.setAlarm({ hour: alarmH, minute: alarmM, message: '小手机定的闹钟' }))}>设闹钟</button>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <input className={numCls} type="number" min={1} value={timerMin} onChange={e => setTimerMin(Number(e.target.value))} />
                            <span className="text-xs text-slate-400">分钟后提醒</span>
                            <button className={btn} onClick={() => guard(() => realityBridge.setTimer({ seconds: Math.max(1, timerMin) * 60, message: '到点啦' }))}>设倒计时</button>
                        </div>
                    </div>
                </div>

                <div className={card}>
                    <div className={head}>手势</div>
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

                <div className={card}>
                    <div className={head}>点一下（屏幕像素）</div>
                    <div className="flex gap-2 items-center">
                        <input className={numCls} type="number" value={tapX} onChange={e => setTapX(Number(e.target.value))} />
                        <input className={numCls} type="number" value={tapY} onChange={e => setTapY(Number(e.target.value))} />
                        <button className={btn} onClick={() => guard(() => realityBridge.tap({ x: tapX, y: tapY }))}>点击</button>
                    </div>
                    <div className={head + ' pt-1'}>滑一下</div>
                    <div className="flex gap-2 items-center flex-wrap">
                        <input className={numCls} type="number" value={swX1} onChange={e => setSwX1(Number(e.target.value))} />
                        <input className={numCls} type="number" value={swY1} onChange={e => setSwY1(Number(e.target.value))} />
                        <span className="text-xs text-slate-400">→</span>
                        <input className={numCls} type="number" value={swX2} onChange={e => setSwX2(Number(e.target.value))} />
                        <input className={numCls} type="number" value={swY2} onChange={e => setSwY2(Number(e.target.value))} />
                        <button className={btn} onClick={() => guard(() => realityBridge.swipe({ x1: swX1, y1: swY1, x2: swX2, y2: swY2 }))}>滑动</button>
                    </div>
                </div>

                {error ? <div className="text-xs text-rose-500 break-words">{error}</div> : null}
            </div>
        </div>
    );
};

export default RealityBridgeApp;
