import React, { useCallback, useEffect, useState } from 'react';
import { useOS } from '../context/OSContext';
import { isRealityBridgeAvailable, realityBridge, type RealityBridgeStatus, type RealitySnapshot } from '../utils/realityBridge';

const TOGGLE_KEY = 'sully.reality.toggles.v1';

type Toggles = Record<string, boolean>;
const DEFAULT_TOGGLES: Toggles = {
    'sense.on': true, 'sense.battery': true, 'sense.network': true, 'sense.apps': true,
    'act.on': false, 'act.torch': true, 'act.volume': true, 'act.brightness': true,
    'act.app': true, 'act.url': true, 'act.alarm': true, 'act.timer': true, 'act.media': true, 'act.dnd': true, 'act.calendar': true,
};

function loadToggles(): Toggles {
    try {
        const raw = localStorage.getItem(TOGGLE_KEY);
        return { ...DEFAULT_TOGGLES, ...(raw ? JSON.parse(raw) : {}) };
    } catch { return { ...DEFAULT_TOGGLES }; }
}

const chip = 'text-[11px] px-2 py-[2px] rounded-full bg-[#e8f8ec] text-[#2fa84f]';
const chipOff = 'text-[11px] px-2 py-[2px] rounded-full bg-slate-100 text-slate-400';
const cardCls = 'bg-white rounded-[22px] shadow-[0_1px_3px_rgba(15,23,42,0.06)] overflow-hidden';
const sectionLabel = 'text-[13px] text-slate-400 font-medium px-1 pt-3 pb-1';
const numCls = 'w-[70px] rounded-xl border border-slate-200 px-2 py-1 text-xs text-slate-700 outline-none focus:border-violet-300';
const inputCls = 'w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-violet-300';
const btn = 'px-3 py-1.5 rounded-full text-xs bg-white border border-slate-200 text-slate-600 active:scale-95';
const pillBtn = 'px-3.5 py-1.5 rounded-full text-[12px] bg-white border border-slate-200 text-slate-600 active:scale-95';

const netLabel = (n?: string) => n === 'wifi' ? 'Wi-Fi' : n === 'cellular' ? '移动网络' : n === 'other' ? '其它网络' : '没有网络';

const Toggle: React.FC<{ on: boolean; onChange: (v: boolean) => void; disabled?: boolean }> = ({ on, onChange, disabled }) => (
    <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(!on)}
        className={`w-[46px] h-[26px] rounded-full shrink-0 transition-colors ${on ? 'bg-[#34c759]' : 'bg-slate-200'} ${disabled ? 'opacity-40' : ''}`}
    >
        <span className={`block w-[22px] h-[22px] rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[22px]' : 'translate-x-[2px]'}`} />
    </button>
);

const IconBox: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="w-10 h-10 rounded-[14px] bg-[#f1ecff] text-[#7c5cff] flex items-center justify-center text-[15px] shrink-0">{children}</div>
);

const RealityBridgeApp: React.FC = () => {
    const { closeApp } = useOS();
    const [tab, setTab] = useState<'bridge' | 'sense' | 'act' | 'gesture' | 'diag'>('bridge');
    const [status, setStatus] = useState<RealityBridgeStatus | null>(null);
    const [snap, setSnap] = useState<RealitySnapshot | null>(null);
    const [error, setError] = useState('');
    const [toggles, setToggles] = useState<Toggles>(() => loadToggles());
    const [brightness, setBrightness] = useState(60);
    const [volume, setVolume] = useState(50);
    const [torchOn, setTorchOn] = useState(false);
    const [pkg, setPkg] = useState('');
    const [url, setUrl] = useState('');
    const [alarmH, setAlarmH] = useState(7);
    const [alarmM, setAlarmM] = useState(0);
    const [timerMin, setTimerMin] = useState(20);
    const [eventTitle, setEventTitle] = useState('');
    const [diag, setDiag] = useState<Array<{ label: string; ok: boolean; note: string }> | null>(null);
    const [diagBusy, setDiagBusy] = useState(false);
    const [screenText, setScreenText] = useState('');
    const [tapX, setTapX] = useState(540);
    const [tapY, setTapY] = useState(1200);
    const [swX1, setSwX1] = useState(540);
    const [swY1, setSwY1] = useState(1600);
    const [swX2, setSwX2] = useState(540);
    const [swY2, setSwY2] = useState(600);

    const available = isRealityBridgeAvailable();
    const connected = !!status?.accessibilityConnected;
    const senseOn = !!toggles['sense.on'];
    const dndText = snap ? (snap.dnd === 'none' ? '开着' : snap.dnd === 'priority' ? '仅重要提醒' : snap.dnd === 'alarms' ? '仅闹钟' : '关着') : '—';
    const actOn = !!toggles['act.on'];

    const setToggle = (key: string, value: boolean) => {
        setToggles(prev => {
            const next = { ...prev, [key]: value };
            try { localStorage.setItem(TOGGLE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
            return next;
        });
    };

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

    const runDiag = async () => {
        if (diagBusy) return;
        setDiagBusy(true);
        const lines: Array<{ label: string; ok: boolean; note: string }> = [];
        const add = (label: string, ok: boolean, note = '') => { lines.push({ label, ok, note }); };
        add('原生桥', available, available ? '可调用' : '要先装成 APK');
        try {
            const s = await realityBridge.getStatus();
            setStatus(s);
            add('无障碍', !!s.accessibilityConnected, s.accessibilityConnected ? '已连接' : (s.accessibilityEnabled ? '已开未连接（回桌面再进一次）' : '未开，去开'));
        } catch (e: any) { add('无障碍', false, e?.message || String(e)); }
        try {
            const sn = await realityBridge.getSnapshot();
            setSnap(sn);
            add('电量', sn.batteryPercent >= 0, `${sn.batteryPercent}%${sn.charging ? ' 充电中' : ''}`);
            add('网络', sn.network !== 'none', netLabel(sn.network));
            add('使用情况访问', sn.hasUsageAccess, sn.hasUsageAccess ? `读到 ${sn.apps.length} 个应用` : '未授权');
            add('勿扰权限', sn.dndAccess, sn.dndAccess ? `当前：${sn.dnd}` : '未授权');
        } catch (e: any) { add('状态快照', false, e?.message || String(e)); }
        try {
            await realityBridge.setTorch({ on: true });
            await realityBridge.setTorch({ on: false });
            setTorchOn(false);
            add('手电筒', true, '亮了一下又关回去了');
        } catch (e: any) { add('手电筒', false, e?.message || String(e)); }
        try {
            const r = await realityBridge.readScreen();
            add('读屏', !!r.text, r.text ? `读到 ${r.text.length} 个字` : '读不到字（拿到前台页面再试）');
        } catch (e: any) { add('读屏', false, e?.message || String(e)); }
        setDiag(lines);
        setDiagBusy(false);
    };

    const guard = async (fn: () => Promise<any>) => {
        try { await fn(); setError(''); }
        catch (e: any) { setError(e?.message || String(e)); }
    };

    const canAct = (key: string) => actOn && !!toggles[key];

    return (
        <div className="h-full w-full flex flex-col bg-gradient-to-b from-[#fbfbfd] to-[#f0f0f5]">
            <div className="shrink-0" style={{ paddingTop: 'var(--chrome-top)' }}>
                <div className="flex items-center justify-between px-5 pt-2">
                    <button onClick={() => closeApp()} className="w-11 h-11 rounded-full bg-white shadow-[0_1px_4px_rgba(15,23,42,0.08)] flex items-center justify-center active:scale-95">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-slate-800">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
                        </svg>
                    </button>
                    <button onClick={() => void refresh()} className="w-11 h-11 rounded-full bg-white shadow-[0_1px_4px_rgba(15,23,42,0.08)] flex items-center justify-center active:scale-95">
                        <span className="text-[11px] text-slate-600">刷新</span>
                    </button>
                </div>
                <h1 className="px-5 pt-2 pb-1 text-[34px] leading-tight font-bold text-slate-900 tracking-tight">现实桥</h1>
            </div>

            <div className="flex-1 overflow-y-auto pb-8">
                <div className="grid grid-cols-3 gap-2 px-4 pt-2">
                    <div className="bg-white rounded-[20px] px-3 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                        <div className="text-[11px] text-slate-400">无障碍</div>
                        <div className={`text-[17px] font-bold mt-1 ${connected ? 'text-[#2fa84f]' : 'text-slate-500'}`}>{connected ? '已连接' : status?.accessibilityEnabled ? '已开' : '未开'}</div>
                    </div>
                    <div className="bg-white rounded-[20px] px-3 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                        <div className="text-[11px] text-slate-400">电量</div>
                        <div className="text-[17px] font-bold text-slate-900 mt-1">{snap && snap.batteryPercent >= 0 ? `${snap.batteryPercent}%` : '—'}</div>
                    </div>
                    <div className="bg-white rounded-[20px] px-3 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                        <div className="text-[11px] text-slate-400">使用权限</div>
                        <div className={`text-[17px] font-bold mt-1 ${snap?.hasUsageAccess ? 'text-slate-900' : 'text-slate-400'}`}>{snap?.hasUsageAccess ? '已开' : '未开'}</div>
                    </div>
                </div>

                <div className="flex gap-1.5 px-4 pt-3 overflow-x-auto">
                    {([['bridge', '本机安卓桥'], ['sense', '感知'], ['act', '操作设备'], ['gesture', '手势'], ['diag', '诊断']] as const).map(([id, label]) => (
                        <button
                            key={id}
                            onClick={() => setTab(id)}
                            className={`shrink-0 px-4 py-2 rounded-full text-[13px] ${tab === id ? 'bg-white text-slate-900 font-semibold shadow-[0_1px_4px_rgba(15,23,42,0.08)]' : 'text-slate-400'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {tab === 'bridge' ? (
                    <div className="px-4 pt-4 space-y-3">
                        <p className="text-[13px] leading-relaxed text-slate-500">
                            你的安卓小手机自带一套原生能力，不经过云端、数据不出本机。下面每一项都是「先读状态 / 再动手」的组合，开关在「感知」「操作设备」里，这里只负责让你看清现状。
                        </p>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="bg-white rounded-[24px] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
                                <div className="flex items-start justify-between">
                                    <IconBox>📱</IconBox>
                                    <span className={`text-[11px] px-2 py-[2px] rounded-full ${connected ? 'bg-[#f1ecff] text-[#7c5cff]' : 'bg-slate-100 text-slate-400'}`}>{connected ? '已接通' : '未接通'}</span>
                                </div>
                                <div className="text-[15px] font-bold text-slate-900 mt-3">感知 · 角色能看见什么</div>
                                <div className="text-[12px] text-slate-400 leading-snug mt-1">
                                    {senseOn ? `引擎运行中 · 无障碍${connected ? '已开' : '未开'}` : '感知已关闭'}
                                </div>
                                <div className="flex items-end justify-between mt-2">
                                    <div className="text-[12px] text-slate-500 leading-relaxed">电量 / 网络 / 今日使用</div>
                                    <button onClick={() => setTab('sense')} className="text-[12px] text-[#7c5cff] font-semibold shrink-0">去设置 →</button>
                                </div>
                            </div>

                            <div className="bg-white rounded-[24px] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
                                <div className="flex items-start justify-between">
                                    <IconBox>⚙️</IconBox>
                                    <span className={`text-[11px] px-2 py-[2px] rounded-full ${actOn ? 'bg-[#f1ecff] text-[#7c5cff]' : 'bg-slate-100 text-slate-400'}`}>{actOn ? '已接通' : '未接通'}</span>
                                </div>
                                <div className="text-[15px] font-bold text-slate-900 mt-3">操作设备 · 角色能做什么</div>
                                <div className="text-[12px] text-slate-400 leading-snug mt-1">
                                    {actOn ? '总开关已打开' : '总开关已关闭，角色动不了你的设备'}
                                </div>
                                <div className="flex items-end justify-between mt-2">
                                    <div className="text-[12px] text-slate-500 leading-relaxed">手电筒 / 音量 / 亮度 / 闹钟 / 打开应用</div>
                                    <button onClick={() => setTab('act')} className="text-[12px] text-[#7c5cff] font-semibold shrink-0">去设置 →</button>
                                </div>
                            </div>
                        </div>

                        <p className="text-[13px] leading-relaxed text-slate-500 pt-1">
                            这两项都默认保守：感知只读取（默认开），操作设备会真的改你的手机（默认全关，要逐个打开）。
                        </p>

                        {!connected ? (
                            <div className={`${cardCls} p-4`}>
                                <div className="text-[14px] font-semibold text-slate-800">无障碍还没开</div>
                                <div className="text-[12px] text-slate-400 mt-1 leading-relaxed">开了它，返回 / 桌面 / 读屏 / 点击滑动才用得动。</div>
                                <button onClick={() => guard(() => realityBridge.openAccessibilitySettings())} className={pillBtn + ' mt-3'}>去开无障碍</button>
                            </div>
                        ) : null}

                        {error ? <div className="text-xs text-rose-500 break-words pt-1">{error}</div> : null}
                    </div>
                ) : null}

                {tab === 'sense' ? (
                    <div className="px-4 pt-4 space-y-1">
                        <div className={`${cardCls} p-4`}>
                            <div className="flex items-center justify-between">
                                <div className="text-[17px] font-bold text-slate-900">让角色感知你的手机</div>
                                <span className={`text-[11px] px-2 py-[2px] rounded-full ${senseOn ? 'bg-[#e8f8ec] text-[#2fa84f]' : 'bg-slate-100 text-slate-400'}`}>{senseOn ? '运行中' : '已暂停'}</span>
                            </div>
                            <div className="grid grid-cols-3 gap-2 pt-3">
                                <div className="bg-[#f4f4f8] rounded-[16px] py-3 text-center">
                                    <div className="text-[17px] font-bold text-slate-900">{snap && snap.batteryPercent >= 0 ? `${snap.batteryPercent}%` : '—'}</div>
                                    <div className="text-[11px] text-slate-400 mt-0.5">电量</div>
                                </div>
                                <div className="bg-[#f4f4f8] rounded-[16px] py-3 text-center">
                                    <div className="text-[17px] font-bold text-slate-900">{netLabel(snap?.network)}</div>
                                    <div className="text-[11px] text-slate-400 mt-0.5">网络</div>
                                </div>
                                <div className="bg-[#f4f4f8] rounded-[16px] py-3 text-center">
                                    <div className="text-[17px] font-bold text-slate-900">{snap?.apps?.length ? `${snap.apps[0].minutes}分` : '0'}</div>
                                    <div className="text-[11px] text-slate-400 mt-0.5">今日最多</div>
                                </div>
                            </div>
                            <div className="text-[12px] text-slate-500 pt-3">屏幕{snap?.screenOn ? '亮着' : '息屏'}{snap?.locked ? ' · 已锁屏' : ''} · 勿扰{dndText}</div>
                            <div className="text-[12px] text-slate-400 leading-relaxed pt-3">
                                感知数据只保存在这台手机上。{snap?.apps?.length ? `今天用得最多：${snap.apps.map(a => `${a.label} ${a.minutes} 分钟`).join('、')}` : (snap?.hasUsageAccess ? '今天还没记到使用时长' : '没给「使用情况访问」权限，读不到在看什么')}
                            </div>
                            {snap && !snap.hasUsageAccess ? (
                                <button onClick={() => guard(() => realityBridge.openUsageAccessSettings())} className={pillBtn + ' mt-3'}>去给「使用情况访问」权限</button>
                            ) : null}
                        </div>

                        <div className={sectionLabel}>总开关</div>
                        <div className={`${cardCls} px-4 py-3 flex items-center gap-3`}>
                            <div className="flex-1">
                                <div className="text-[15px] font-semibold text-slate-900">启用感知</div>
                                <div className="text-[12px] text-slate-400 mt-0.5">关闭后停止读取，不再带去任何状态</div>
                            </div>
                            <Toggle on={senseOn} onChange={v => setToggle('sense.on', v)} />
                        </div>

                        <div className={sectionLabel}>感知能力</div>
                        <div className={cardCls + ' divide-y divide-slate-100'}>
                            <div className="flex items-start gap-3 px-4 py-3">
                                <IconBox>🔋</IconBox>
                                <div className="flex-1 min-w-0">
                                    <div className="text-[15px] font-semibold text-slate-900">电量与充电</div>
                                    <div className="text-[12px] text-slate-400 leading-snug mt-0.5">电量跌碇阈值、开始或结束充电时告诉角色。</div>
                                    <div className="flex gap-1.5 mt-1.5"><span className={senseOn ? chip : chipOff}>已开启</span><span className={chip}>App 已支持</span></div>
                                </div>
                                <Toggle on={!!toggles['sense.battery']} disabled={!senseOn} onChange={v => setToggle('sense.battery', v)} />
                            </div>
                            <div className="flex items-start gap-3 px-4 py-3">
                                <IconBox>📶</IconBox>
                                <div className="flex-1 min-w-0">
                                    <div className="text-[15px] font-semibold text-slate-900">网络状态</div>
                                    <div className="text-[12px] text-slate-400 leading-snug mt-0.5">在 WiFi 与移动网络之间切换时告诉角色（出门了 / 到家了）。</div>
                                    <div className="flex gap-1.5 mt-1.5"><span className={senseOn ? chip : chipOff}>已开启</span><span className={chip}>App 已支持</span></div>
                                </div>
                                <Toggle on={!!toggles['sense.network']} disabled={!senseOn} onChange={v => setToggle('sense.network', v)} />
                            </div>
                            <div className="flex items-start gap-3 px-4 py-3">
                                <IconBox>📊</IconBox>
                                <div className="flex-1 min-w-0">
                                    <div className="text-[15px] font-semibold text-slate-900">今日使用</div>
                                    <div className="text-[12px] text-slate-400 leading-snug mt-0.5">读当天各应用的使用时长。需要开启「使用情况访问」。</div>
                                    <div className="flex gap-1.5 mt-1.5"><span className={senseOn ? chip : chipOff}>已开启</span><span className={snap?.hasUsageAccess ? chip : chipOff}>{snap?.hasUsageAccess ? 'App 已支持' : '待授权'}</span></div>
                                </div>
                                <Toggle on={!!toggles['sense.apps']} disabled={!senseOn} onChange={v => setToggle('sense.apps', v)} />
                            </div>
                        </div>

                        {error ? <div className="text-xs text-rose-500 break-words pt-2">{error}</div> : null}
                    </div>
                ) : null}

                {tab === 'act' ? (
                    <div className="px-4 pt-4 space-y-1">
                        <div className={sectionLabel}>总开关</div>
                        <div className={`${cardCls} px-4 py-3 flex items-center gap-3`}>
                            <div className="flex-1">
                                <div className="text-[15px] font-semibold text-slate-900">启用操作设备</div>
                                <div className="text-[12px] text-slate-400 mt-0.5">关着的时候，下面那些开关全都不生效</div>
                            </div>
                            <Toggle on={actOn} onChange={v => setToggle('act.on', v)} />
                        </div>

                        <div className={sectionLabel}>操作能力</div>
                        <div className={cardCls + ' divide-y divide-slate-100'}>
                            {[
                                ['act.torch', '🔆', '手电筒', '开 / 关闪光灯'],
                                ['act.volume', '🔊', '音量', '改媒体音量'],
                                ['act.brightness', '☀️', '屏幕亮度', '改当前窗口亮度'],
                                ['act.app', '📦', '打开应用', '按包名拉起一个 App'],
                                ['act.url', '🌐', '打开网页', '用浏览器打开链接'],
                                ['act.alarm', '⏰', '设闹钟与倒计时', '交给系统时钟'],
                                ['act.media', '📸', '媒体控制', '暂停 / 继续 / 上一首 / 下一首'],
                                ['act.dnd', '🌙', '勿扰模式', '关掉响铃与横幅'],
                                ['act.calendar', '📅', '日程', '新建一条系统日历事件'],
                            ].map(([key, icon, title, desc]) => (
                                <div key={key} className="flex items-start gap-3 px-4 py-3">
                                    <IconBox>{icon}</IconBox>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-[15px] font-semibold text-slate-900">{title}</div>
                                        <div className="text-[12px] text-slate-400 leading-snug mt-0.5">{desc}</div>
                                        <div className="flex gap-1.5 mt-1.5"><span className={toggles[key] && actOn ? chip : chipOff}>{toggles[key] && actOn ? '已开启' : '已关闭'}</span><span className={chip}>App 已支持</span></div>
                                    </div>
                                    <Toggle on={!!toggles[key]} onChange={v => setToggle(key, v)} />
                                </div>
                            ))}
                        </div>

                        <div className={sectionLabel}>操作台</div>
                        <div className={`${cardCls} p-4 space-y-3`}>
                            {!actOn ? <div className="text-[12px] text-amber-600 bg-amber-50 rounded-[14px] px-3 py-2">总开关还关着，先在「启用操作设备」把它打开，下面的按钮才会亮。</div> : null}
                            <div className="flex flex-wrap gap-2">
                                <button disabled={!canAct('act.torch')} className={pillBtn + (canAct('act.torch') ? '' : ' opacity-40')} onClick={() => guard(async () => {
                                    const next = !torchOn;
                                    await realityBridge.setTorch({ on: next });
                                    setTorchOn(next);
                                })}>{torchOn ? '关手电筒' : '开手电筒'}</button>
                                <button disabled={!canAct('act.media')} className={pillBtn + (canAct('act.media') ? '' : ' opacity-40')} onClick={() => guard(() => realityBridge.media({ action: 'pause' }))}>暂停</button>
                                <button disabled={!canAct('act.media')} className={pillBtn + (canAct('act.media') ? '' : ' opacity-40')} onClick={() => guard(() => realityBridge.media({ action: 'play' }))}>继续</button>
                                <button disabled={!canAct('act.media')} className={pillBtn + (canAct('act.media') ? '' : ' opacity-40')} onClick={() => guard(() => realityBridge.media({ action: 'prev' }))}>上一首</button>
                                <button disabled={!canAct('act.media')} className={pillBtn + (canAct('act.media') ? '' : ' opacity-40')} onClick={() => guard(() => realityBridge.media({ action: 'next' }))}>下一首</button>
                            </div>

                            <div className={canAct('act.brightness') ? '' : 'opacity-40'}>
                                <div className="text-[12px] text-slate-400">亮度 {brightness}%</div>
                                <input type="range" min={1} max={100} value={brightness} onChange={e => setBrightness(Number(e.target.value))} className="w-full" />
                                <button disabled={!canAct('act.brightness')} className={pillBtn} onClick={() => guard(() => realityBridge.setBrightness({ level: brightness }))}>应用亮度</button>
                            </div>

                            <div className={canAct('act.volume') ? '' : 'opacity-40'}>
                                <div className="text-[12px] text-slate-400">音量 {volume}%</div>
                                <input type="range" min={0} max={100} value={volume} onChange={e => setVolume(Number(e.target.value))} className="w-full" />
                                <button disabled={!canAct('act.volume')} className={pillBtn} onClick={() => guard(() => realityBridge.setVolume({ level: volume }))}>应用音量</button>
                            </div>

                            <div className={canAct('act.app') ? '' : 'opacity-40'}> 
                                <div className="text-[12px] text-slate-400">打开应用（包名）</div>
                                <div className="flex gap-2 pt-1">
                                    <input value={pkg} onChange={e => setPkg(e.target.value)} placeholder="com.tencent.mm" className={inputCls} />
                                    <button disabled={!canAct('act.app')} className={pillBtn} onClick={() => guard(() => realityBridge.openApp({ package: pkg }))}>打开</button>
                                </div>
                            </div>

                            <div className={canAct('act.url') ? '' : 'opacity-40'}>
                                <div className="text-[12px] text-slate-400">打开网页</div>
                                <div className="flex gap-2 pt-1">
                                    <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://..." className={inputCls} />
                                    <button disabled={!canAct('act.url')} className={pillBtn} onClick={() => guard(() => realityBridge.openUrl({ url }))}>打开</button>
                                </div>
                            </div>

                            <div className={canAct('act.alarm') || canAct('act.timer') ? '' : 'opacity-40'}>
                                <div className="text-[12px] text-slate-400">闹钟 / 倒计时</div>
                                <div className="flex items-center gap-2 flex-wrap pt-1">
                                    <input className={numCls} type="number" min={0} max={23} value={alarmH} onChange={e => setAlarmH(Number(e.target.value))} />
                                    <span className="text-xs text-slate-400">:</span>
                                    <input className={numCls} type="number" min={0} max={59} value={alarmM} onChange={e => setAlarmM(Number(e.target.value))} />
                                    <button disabled={!canAct('act.alarm')} className={pillBtn} onClick={() => guard(() => realityBridge.setAlarm({ hour: alarmH, minute: alarmM, message: '小手机定的闹钟' }))}>设闹钟</button>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap pt-1">
                                    <input className={numCls} type="number" min={1} value={timerMin} onChange={e => setTimerMin(Number(e.target.value))} />
                                    <span className="text-xs text-slate-400">分钟后</span>
                                    <button disabled={!canAct('act.timer')} className={pillBtn} onClick={() => guard(() => realityBridge.setTimer({ seconds: Math.max(1, timerMin) * 60, message: '到点啦' }))}>设倒计时</button>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap pt-2">
                                    <span className="text-xs text-slate-400">勿扰</span>
                                    <button disabled={!canAct('act.dnd')} className={pillBtn} onClick={() => guard(() => realityBridge.setDnd({ on: true }))}>打开</button>
                                    <button disabled={!canAct('act.dnd')} className={pillBtn} onClick={() => guard(() => realityBridge.setDnd({ on: false }))}>关掉</button>
                                    <button className={pillBtn} onClick={() => guard(() => realityBridge.openDndAccessSettings())}>去给勿扰权限</button>
                                </div>
                                <div className="pt-2">
                                    <div className="text-[12px] text-slate-400">日程</div>
                                    <div className="flex gap-2 pt-1">
                                        <input value={eventTitle} onChange={e => setEventTitle(e.target.value)} placeholder="一小时后吃饭" className={inputCls} />
                                        <button disabled={!canAct('act.calendar')} className={pillBtn} onClick={() => guard(() => realityBridge.addCalendarEvent({ title: eventTitle || '小手机的日程', beginMs: Date.now() + 3600000, endMs: Date.now() + 7200000 }))}>新建</button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {error ? <div className="text-xs text-rose-500 break-words pt-2">{error}</div> : null}
                    </div>
                ) : null}

                {tab === 'gesture' ? (
                    <div className="px-4 pt-4 space-y-1">
                        <div className={sectionLabel}>手势与读屏</div>
                        <div className={`${cardCls} p-4 space-y-3`}>
                            <div className="flex flex-wrap gap-2">
                                <button className={pillBtn} onClick={() => guard(() => realityBridge.press({ action: 'back' }))}>返回</button>
                                <button className={pillBtn} onClick={() => guard(() => realityBridge.press({ action: 'home' }))}>桌面</button>
                                <button className={pillBtn} onClick={() => guard(() => realityBridge.press({ action: 'recents' }))}>最近任务</button>
                                <button className={pillBtn} onClick={() => guard(async () => { const r = await realityBridge.readScreen(); setScreenText(r.text || '（没读到字）'); })}>读屏幕</button>
                            </div>
                            {screenText ? (
                                <pre className="whitespace-pre-wrap break-words text-[11px] text-slate-500 max-h-48 overflow-y-auto bg-[#f4f4f8] rounded-[14px] p-2">{screenText}</pre>
                            ) : null}
                        </div>

                        <div className={sectionLabel}>点一下（屏幕像素）</div>
                        <div className={`${cardCls} p-4`}>
                            <div className="flex gap-2 items-center">
                                <input className={numCls} type="number" value={tapX} onChange={e => setTapX(Number(e.target.value))} />
                                <input className={numCls} type="number" value={tapY} onChange={e => setTapY(Number(e.target.value))} />
                                <button className={pillBtn} onClick={() => guard(() => realityBridge.tap({ x: tapX, y: tapY }))}>点击</button>
                            </div>
                        </div>

                        <div className={sectionLabel}>滑一下</div>
                        <div className={`${cardCls} p-4`}>
                            <div className="flex gap-2 items-center flex-wrap">
                                <input className={numCls} type="number" value={swX1} onChange={e => setSwX1(Number(e.target.value))} />
                                <input className={numCls} type="number" value={swY1} onChange={e => setSwY1(Number(e.target.value))} />
                                <span className="text-xs text-slate-400">→</span>
                                <input className={numCls} type="number" value={swX2} onChange={e => setSwX2(Number(e.target.value))} />
                                <input className={numCls} type="number" value={swY2} onChange={e => setSwY2(Number(e.target.value))} />
                                <button className={pillBtn} onClick={() => guard(() => realityBridge.swipe({ x1: swX1, y1: swY1, x2: swX2, y2: swY2 }))}>滑动</button>
                            </div>
                        </div>

                        {!connected ? <div className="text-[12px] text-slate-400 px-1 pt-2">无障碍还没开，这几样点了不会生效。</div> : null}
                        {error ? <div className="text-xs text-rose-500 break-words pt-2">{error}</div> : null}
                    </div>
                ) : null}

                {tab === 'diag' ? (
                    <div className="px-4 pt-4 space-y-1">
                        <div className={sectionLabel}>诊断与记录</div>
                        <div className={`${cardCls} p-4`}>
                            <div className="text-[13px] text-slate-500 leading-relaxed">点下面的按钮，一项项试过去：能读到的、能动的，都会在这里标出来。</div>
                            <button className={pillBtn + ' mt-3'} disabled={diagBusy} onClick={() => void runDiag()}>{diagBusy ? '跑着…' : '跑一遍自检'}</button>
                            {diag ? (
                                <div className="mt-3 space-y-2">
                                    {diag.map((d, i) => (
                                        <div key={i} className="flex items-start gap-2">
                                            <span className={d.ok ? 'text-[#2fa84f] text-[13px]' : 'text-rose-500 text-[13px]'}>{d.ok ? '✓' : '✗'}</span>
                                            <div className="flex-1 min-w-0">
                                                <div className="text-[13px] text-slate-800 font-medium">{d.label}</div>
                                                {d.note ? <div className="text-[11px] text-slate-400">{d.note}</div> : null}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : null}
                        </div>
                    </div>
                ) : null}
            </div>
        </div>
    );
};

export default RealityBridgeApp;
