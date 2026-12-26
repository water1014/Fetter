import React, { useEffect, useRef, useState } from 'react';
import { useOS } from '../context/OSContext';
import { DB } from '../utils/db';
import {
    NAI_MODELS,
    NAI_SAMPLERS,
    NAI_SIZE_PRESETS,
    loadNaiConfig,
    naiGenerateImage,
    saveNaiConfig,
    type NaiImageConfig,
} from '../utils/naiImageApi';

const labelCls = 'text-[11px] text-slate-400 shrink-0 w-[64px]';
const fieldCls = 'flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-violet-300';

const ImageStudioApp: React.FC = () => {
    const { closeApp, activeCharacterId } = useOS();
    const [config, setConfig] = useState<NaiImageConfig>(() => loadNaiConfig());
    const [showSettings, setShowSettings] = useState(false);
    const [prompt, setPrompt] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [image, setImage] = useState('');
    const [elapsed, setElapsed] = useState(0);
    const [savedTip, setSavedTip] = useState('');
    const abortRef = useRef<AbortController | null>(null);

    useEffect(() => () => { abortRef.current?.abort(); }, []);

    const patch = (updates: Partial<NaiImageConfig>) => {
        setConfig(prev => {
            const next = { ...prev, ...updates };
            saveNaiConfig(next);
            return next;
        });
    };

    const run = async () => {
        if (busy) return;
        if (!config.token.trim()) { setError('还没填 NAI token，点右上角「设置」。'); return; }
        const text = prompt.trim();
        if (!text) { setError('先写 prompt。'); return; }
        setError('');
        setSavedTip('');
        setBusy(true);
        const controller = new AbortController();
        abortRef.current = controller;
        const started = Date.now();
        try {
            const url = await naiGenerateImage(text, config, { signal: controller.signal, charId: activeCharacterId || undefined });
            setImage(url);
            setElapsed(Math.round((Date.now() - started) / 1000));

            // 生图出来就自动进相册（挂当前角色名下），省得忘了点那个按钮
            try {
                const owner = activeCharacterId || 'studio';
                const exist = await DB.findGalleryImageByUrl(owner, url);
                if (!exist) {
                    await DB.saveGalleryImage({
                        id: 'studio_' + Date.now(),
                        charId: owner,
                        url,
                        timestamp: Date.now(),
                    });
                }
                setSavedTip('已自动存进相册');
            } catch {
                setSavedTip('');
            }
        } catch (err: any) {
            setError(err?.message || String(err));
        } finally {
            setBusy(false);
            abortRef.current = null;
        }
    };

    const stop = () => { abortRef.current?.abort(); };

    const saveToGallery = async () => {
        if (!image) return;
        try {
            await DB.saveGalleryImage({
                id: 'studio_' + Date.now(),
                charId: activeCharacterId || 'studio',
                url: image,
                timestamp: Date.now(),
            });
            setSavedTip('已存进相册');
        } catch (err: any) {
            setSavedTip('存不进去：' + (err?.message || String(err)));
        }
    };

    return (
        <div className="h-full w-full bg-slate-50 flex flex-col font-light">
            <div className="bg-white/70 backdrop-blur-md border-b border-white/40 shrink-0" style={{ paddingTop: 'var(--chrome-top)' }}>
                <div className="flex items-center px-4 py-3">
                    <button onClick={() => closeApp()} className="p-2 -ml-2 rounded-full hover:bg-black/5 active:scale-90 transition-transform">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-slate-600">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
                        </svg>
                    </button>
                    <h1 className="text-xl font-medium text-slate-700 tracking-wide flex-1">画室</h1>
                    <button onClick={() => setShowSettings(v => !v)} className="px-3 py-1.5 rounded-full text-xs bg-slate-100 text-slate-600 active:scale-95">
                        {showSettings ? '收起' : '设置'}
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                {showSettings && (
                    <div className="bg-white rounded-2xl p-4 space-y-2.5 shadow-sm">
                        <div className="flex items-center gap-2">
                            <span className={labelCls}>Token</span>
                            <input className={fieldCls} type="password" value={config.token} placeholder="Persistent API token" onChange={e => patch({ token: e.target.value })} />
                        </div>
                        <div className="flex items-center gap-2">
                            <span className={labelCls}>模型</span>
                            <select className={fieldCls} value={config.model} onChange={e => patch({ model: e.target.value })}>
                                {NAI_MODELS.map(m => <option key={m} value={m}>{m}</option>)}
                            </select>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className={labelCls}>步数</span>
                            <input className={fieldCls} type="number" value={config.steps} onChange={e => patch({ steps: Math.max(1, Number(e.target.value) || 28) })} />
                        </div>
                        <div className="flex items-center gap-2">
                            <span className={labelCls}>Scale</span>
                            <input className={fieldCls} type="number" step="0.5" value={config.scale} onChange={e => patch({ scale: Number(e.target.value) || 5 })} />
                        </div>
                        <div className="flex items-center gap-2">
                            <span className={labelCls}>采样器</span>
                            <select className={fieldCls} value={config.sampler} onChange={e => patch({ sampler: e.target.value })}>
                                {NAI_SAMPLERS.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <div className="flex items-start gap-2">
                            <span className={labelCls + ' pt-1.5'}>负面词</span>
                            <textarea className={fieldCls} rows={3} value={config.negativePrompt} onChange={e => patch({ negativePrompt: e.target.value })} />
                        </div>
                        <div className="flex items-start gap-2">
                            <span className={labelCls + ' pt-1.5'}>外貌</span>
                            <textarea className={fieldCls} rows={3} placeholder="1girl, long black hair, ..." value={(config.charLooks || {})[activeCharacterId || 'default'] || ''} onChange={e => patch({ charLooks: { ...(config.charLooks || {}), [activeCharacterId || 'default']: e.target.value } })} />
                        </div>
                        <div className="flex items-center gap-2">
                            <span className={labelCls}>种子</span>
                            <input className={fieldCls} type="number" value={config.seed} onChange={e => patch({ seed: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
                        </div>
                    </div>
                )}

                <textarea
                    value={prompt}
                    onChange={e => setPrompt(e.target.value)}
                    rows={4}
                    placeholder="1girl, smile, ..."
                    className="w-full rounded-2xl border border-slate-200 bg-white p-3 text-sm text-slate-700 outline-none focus:border-violet-300 resize-none"
                />

                <div className="flex flex-wrap gap-2">
                    {NAI_SIZE_PRESETS.map(s => {
                        const active = config.width === s.width && config.height === s.height;
                        return (
                            <button
                                key={s.label}
                                onClick={() => patch({ width: s.width, height: s.height })}
                                className={`px-3 py-1 rounded-full text-[11px] ${active ? 'bg-violet-100 text-violet-600' : 'bg-white text-slate-500 border border-slate-200'}`}
                            >
                                {s.label}
                            </button>
                        );
                    })}
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={run}
                        disabled={busy}
                        className={`flex-1 py-2.5 rounded-2xl text-sm font-medium transition-all ${busy ? 'bg-slate-200 text-slate-400' : 'bg-violet-500 text-white active:scale-95'}`}
                    >
                        {busy ? '画着…' : '生成'}
                    </button>
                    {busy && (
                        <button onClick={stop} className="px-4 rounded-2xl text-xs bg-white border border-slate-200 text-slate-500">
                            停
                        </button>
                    )}
                </div>

                {error && <div className="text-xs text-rose-500 break-words">{error}</div>}

                {image && (
                    <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white">
                        <img src={image} alt="nai" className="w-full block" />
                        <div className="px-3 py-2 flex items-center gap-2 text-[11px] text-slate-400">
                            <span className="flex-1">{config.width}×{config.height} · {config.steps} 步 · scale {config.scale}{elapsed ? ` · ${elapsed}s` : ''}</span>
                            {savedTip ? (
                                <span className="text-emerald-500">{savedTip}</span>
                            ) : (
                                <button onClick={saveToGallery} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 active:scale-95">存相册</button>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ImageStudioApp;
