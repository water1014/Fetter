import React, { useState } from 'react';
import {
    NAI_MODELS,
    NAI_SAMPLERS,
    NAI_SIZE_PRESETS,
    loadNaiConfig,
    saveNaiConfig,
    type NaiImageConfig,
} from '../../utils/naiImageApi';

const row = 'flex items-center gap-2 py-2';
const labelCls = 'text-sm text-slate-500 w-[76px] shrink-0';
const inputCls = 'flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none';

/** API 配置 → 生图：画室（NovelAI）用的那一套，只存活在本地 sully.nai.config。 */
export default function NaiImageSettingsPanel() {
    const [config, setConfig] = useState<NaiImageConfig>(() => loadNaiConfig());

    const patch = (updates: Partial<NaiImageConfig>) => {
        setConfig(prev => {
            const next = { ...prev, ...updates };
            saveNaiConfig(next);
            return next;
        });
    };

    return (
        <div className="api-connection-compact">
            <p className="text-xs text-slate-400 pb-2">画室（NovelAI）用的设置，和对话 API 分开存。</p>

            <div className={row}>
                <span className={labelCls}>Token</span>
                <input className={inputCls} type="password" value={config.token} placeholder="Persistent API token" onChange={e => patch({ token: e.target.value })} />
            </div>

            <div className={row}>
                <span className={labelCls}>模型</span>
                <select className={inputCls} value={config.model} onChange={e => patch({ model: e.target.value })}>
                    {NAI_MODELS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
            </div>

            <div className={row}>
                <span className={labelCls}>尺寸</span>
                <select
                    className={inputCls}
                    value={`${config.width}x${config.height}`}
                    onChange={e => {
                        const [w, h] = e.target.value.split('x').map(Number);
                        patch({ width: w, height: h });
                    }}
                >
                    {NAI_SIZE_PRESETS.map(s => (
                        <option key={s.label} value={`${s.width}x${s.height}`}>{s.label}</option>
                    ))}
                </select>
            </div>

            <div className={row}>
                <span className={labelCls}>步数</span>
                <input className={inputCls} type="number" value={config.steps} onChange={e => patch({ steps: Math.max(1, Number(e.target.value) || 28) })} />
            </div>

            <div className={row}>
                <span className={labelCls}>Scale</span>
                <input className={inputCls} type="number" step="0.5" value={config.scale} onChange={e => patch({ scale: Number(e.target.value) || 5 })} />
            </div>

            <div className={row}>
                <span className={labelCls}>采样器</span>
                <select className={inputCls} value={config.sampler} onChange={e => patch({ sampler: e.target.value })}>
                    {NAI_SAMPLERS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
            </div>

            <div className="flex items-start gap-2 py-2">
                <span className={labelCls + ' pt-2'}>负面词</span>
                <textarea className={inputCls} rows={3} value={config.negativePrompt} onChange={e => patch({ negativePrompt: e.target.value })} />
            </div>

            <div className={row}>
                <span className={labelCls}>种子</span>
                <input className={inputCls} type="number" value={config.seed} onChange={e => patch({ seed: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
            </div>

            <p className="text-[11px] text-slate-400 pt-1">改了就存，不用点保存。画室 App 里也有同一份设置。</p>
        </div>
    );
}
