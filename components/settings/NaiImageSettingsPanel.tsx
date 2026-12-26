import React, { useState } from 'react';
import {
    DEFAULT_NAI_CONFIG,
    NAI_MODELS,
    NAI_SAMPLERS,
    NAI_SIZE_PRESETS,
    loadNaiConfig,
    naiGenerateImage,
    saveNaiConfig,
    type NaiImageConfig,
} from '../../utils/naiImageApi';

const row = 'flex items-center gap-2 py-2';
const labelCls = 'text-sm text-slate-500 w-[110px] shrink-0';
const inputCls = 'flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none';
const btn = 'px-3 py-2 rounded-xl text-xs bg-white border border-slate-200 text-slate-600 active:scale-95';

const NOISE_SCHEDULES = ['karras', 'exponential', 'polyexponential', 'native'];
const UC_PRESETS = [
    { label: 'Preset 0 - Heavy', value: 0 },
    { label: 'Preset 1 - Light', value: 1 },
    { label: 'Preset 2 - Human Focus', value: 2 },
    { label: 'Preset 3 - None', value: 3 },
];

/** API 配置 → 生图：画室（NovelAI）用的设置。主面板 + 「生成设定」长页。 */
export default function NaiImageSettingsPanel() {
    const [config, setConfig] = useState<NaiImageConfig>(() => loadNaiConfig());
    const [view, setView] = useState<'main' | 'gen'>('main');
    const [busy, setBusy] = useState(false);
    const [shot, setShot] = useState('');
    const [err, setErr] = useState('');
    const [savedTip, setSavedTip] = useState('');

    const patch = (updates: Partial<NaiImageConfig>) => {
        setConfig(prev => {
            const next = { ...prev, ...updates };
            saveNaiConfig(next);
            return next;
        });
    };

    const resetSettings = () => {
        const next = { ...DEFAULT_NAI_CONFIG, token: config.token };
        saveNaiConfig(next);
        setConfig(next);
    };

    const testShot = async () => {
        if (busy) return;
        if (!config.token.trim()) { setErr('先填 Token'); return; }
        setBusy(true); setErr(''); setShot('');
        try {
            const url = await naiGenerateImage('1girl, smile, upper body, simple background', config);
            setShot(url);
        } catch (e: any) {
            setErr(e?.message || String(e));
        } finally {
            setBusy(false);
        }
    };

    if (view === 'gen') {
        return (
            <div className="api-connection-compact space-y-2">
                <div className="flex items-center gap-2 pb-1">
                    <button className={btn} onClick={() => setView('main')}>‹ 返回</button>
                    <span className="text-sm font-medium text-slate-600">NovelAI 生成设定</span>
                </div>

                <div>
                    <div className={`${labelCls} w-auto pb-1`}>图像尺寸</div>
                    <select
                        className={inputCls + ' w-full'}
                        value={`${config.width}x${config.height}`}
                        onChange={e => {
                            const [w, h] = e.target.value.split('x').map(Number);
                            patch({ width: w, height: h });
                        }}
                    >
                        {NAI_SIZE_PRESETS.map(s => (
                            <option key={s.label} value={`${s.width}x${s.height}`}>{s.width}x{s.height}（{s.label}）</option>
                        ))}
                    </select>
                </div>

                <div>
                    <div className={`${labelCls} w-auto pb-1`}>采样步数（Steps）</div>
                    <input className={inputCls + ' w-full'} type="number" value={config.steps} onChange={e => patch({ steps: Math.max(1, Number(e.target.value) || 28) })} />
                </div>

                <div>
                    <div className={`${labelCls} w-auto pb-1`}>提示词相关性（CFG Scale）</div>
                    <input className={inputCls + ' w-full'} type="number" step="0.5" value={config.scale} onChange={e => patch({ scale: Number(e.target.value) || 5 })} />
                </div>

                <div>
                    <div className={`${labelCls} w-auto pb-1`}>采样器（Sampler）</div>
                    <select className={inputCls + ' w-full'} value={config.sampler} onChange={e => patch({ sampler: e.target.value })}>
                        {NAI_SAMPLERS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>

                <div>
                    <div className={`${labelCls} w-auto pb-1`}>噪声调度（Noise Schedule）</div>
                    <select className={inputCls + ' w-full'} value={config.noiseSchedule} onChange={e => patch({ noiseSchedule: e.target.value })}>
                        {NOISE_SCHEDULES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>

                <div>
                    <div className={`${labelCls} w-auto pb-1`}>随机种子（Seed，0 / -1 为随机）</div>
                    <input className={inputCls + ' w-full'} type="number" value={config.seed} onChange={e => patch({ seed: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
                </div>

                <div>
                    <div className={`${labelCls} w-auto pb-1`}>负面提示词预设（UC Preset）</div>
                    <select className={inputCls + ' w-full'} value={config.ucPreset} onChange={e => patch({ ucPreset: Number(e.target.value) })}>
                        {UC_PRESETS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                    </select>
                </div>

                <label className={row}>
                    <span className={labelCls}>SMEA</span>
                    <input type="checkbox" checked={config.sm} onChange={e => patch({ sm: e.target.checked })} />
                </label>
                <label className={row}>
                    <span className={labelCls}>SMEA DYN</span>
                    <input type="checkbox" checked={config.smDyn} onChange={e => patch({ smDyn: e.target.checked })} />
                </label>

                <div>
                    <div className={`${labelCls} w-auto pb-1`}>CFG Rescale</div>
                    <input className={inputCls + ' w-full'} type="number" step="0.05" value={config.cfgRescale} onChange={e => patch({ cfgRescale: Number(e.target.value) || 0 })} />
                </div>

                <div>
                    <div className={`${labelCls} w-auto pb-1`}>Undesired Content Strength</div>
                    <input className={inputCls + ' w-full'} type="number" step="0.1" value={config.undesiredStrength} onChange={e => patch({ undesiredStrength: Number(e.target.value) || 1 })} />
                </div>

                <label className={row}>
                    <span className={labelCls}>Quality Tags</span>
                    <input type="checkbox" checked={config.qualityToggle} onChange={e => patch({ qualityToggle: e.target.checked })} />
                </label>
                <label className={row}>
                    <span className={labelCls}>Variety+</span>
                    <input type="checkbox" checked={config.varietyBoost} onChange={e => patch({ varietyBoost: e.target.checked })} />
                </label>
                <label className={row}>
                    <span className={labelCls}>Dynamic Thresholding</span>
                    <input type="checkbox" checked={config.dynamicThresholding} onChange={e => patch({ dynamicThresholding: e.target.checked })} />
                </label>

                <div>
                    <div className={`${labelCls} w-auto pb-1`}>负面预设词</div>
                    <textarea className={inputCls + ' w-full'} rows={4} value={config.negativePrompt} onChange={e => patch({ negativePrompt: e.target.value })} />
                </div>

                <div className="flex gap-2 pt-1">
                    <button className={btn} onClick={resetSettings}>恢复默认</button>
                    <button className={btn} onClick={() => { setSavedTip('已保存'); setTimeout(() => setSavedTip(''), 1500); }}>保存设置</button>
                    <button className={btn} onClick={testShot} disabled={busy}>{busy ? '画着…' : '测试生图'}</button>
                    {savedTip ? <span className="text-[11px] text-emerald-500 self-center">{savedTip}</span> : null}
                </div>

                {err ? <div className="text-xs text-rose-500 break-words">{err}</div> : null}
                {shot ? <img src={shot} alt="nai test" className="w-full rounded-2xl border border-slate-200" /> : null}
                <p className="text-[11px] text-slate-400">改了就存，不用点保存。</p>
            </div>
        );
    }

    return (
        <div className="api-connection-compact">
            <p className="text-xs text-slate-400 pb-2">画室（NovelAI）用的设置，和对话 API 分开存。</p>

            <div className={row}>
                <span className={labelCls}>Token</span>
                <input className={inputCls} type="password" value={config.token} placeholder="Persistent API token" onChange={e => patch({ token: e.target.value })} />
            </div>

            <div className={row}>
                <span className={labelCls}>接口地址</span>
                <input className={inputCls} value={config.baseUrl || ''} placeholder="https://image.novelai.net" onChange={e => patch({ baseUrl: e.target.value })} />
            </div>

            <div className={row}>
                <span className={labelCls}>模型</span>
                <select className={inputCls} value={config.model} onChange={e => patch({ model: e.target.value })}>
                    {NAI_MODELS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
            </div>

            <button
                className="w-full flex items-center justify-between py-3 px-1 border-t border-slate-100 text-left"
                onClick={() => setView('gen')}
            >
                <span className="text-sm text-slate-600">生成设定</span>
                <span className="text-xs text-blue-500">{config.width}x{config.height} ›</span>
            </button>

            <p className="text-[11px] text-slate-400 pt-1">用第三方中转就把接口地址改成它的，后面会自动补 /ai/generate-image；官方就留默认。</p>
            <p className="text-[11px] text-slate-400 pt-1">画室 App 里用的是同一份设置（sully.nai.config）。</p>
        </div>
    );
}
