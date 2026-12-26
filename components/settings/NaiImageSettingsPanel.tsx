import React, { useState } from 'react';
import { useOS } from '../../context/OSContext';
import { ApiInput, ApiSecretInput } from './ApiInput';
import SettingsSelect from './SettingsSelect';
import { FIELD_CLASS } from '../os/fieldStyles';
import './dialogueApiFields.css';
import {
    DEFAULT_NAI_CONFIG,
    NAI_API_STYLES,
    NAI_MODELS,
    NAI_OFFICIAL_BASE,
    NAI_SAMPLERS,
    NAI_SIZE_PRESETS,
    loadNaiConfig,
    naiGenerateImage,
    saveNaiConfig,
    type NaiApiStyle,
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

/** API 配置 → 生图：画室（生图）用的设置。主面板 + 「生成设定」长页。 */
export default function NaiImageSettingsPanel() {
    const { activeCharacterId, characters } = useOS();
    const currentChar = (characters || []).find((c: any) => c.id === activeCharacterId);
    const looksKey = activeCharacterId || 'default';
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

    const charLooks = config.charLooks || {};
    const setCharLooks = (text: string) => patch({ charLooks: { ...(config.charLooks || {}), [looksKey]: text } });

    const isOpenAi = config.apiStyle === 'openai';

    const switchStyle = (next: NaiApiStyle) => {
        const updates: Partial<NaiImageConfig> = { apiStyle: next };
        if (next === 'novelai') {
            updates.baseUrl = NAI_OFFICIAL_BASE;
        } else if (config.baseUrl === NAI_OFFICIAL_BASE) {
            updates.baseUrl = '';
        }
        if (next === 'openai' && config.model.includes('nai-diffusion')) updates.model = '';
        if (next !== 'openai' && !config.model.includes('nai-diffusion')) updates.model = DEFAULT_NAI_CONFIG.model;
        patch(updates);
    };

    const resetSettings = () => {
        const next = {
            ...DEFAULT_NAI_CONFIG,
            apiStyle: config.apiStyle,
            token: config.token,
            baseUrl: config.baseUrl,
            model: config.model,
        };
        saveNaiConfig(next);
        setConfig(next);
    };

    const testShot = async () => {
        if (busy) return;
        if (!config.token.trim()) { setErr('先填 Key'); return; }
        setBusy(true); setErr(''); setShot('');
        try {
            const url = await naiGenerateImage('1girl, smile, upper body, simple background', config, { charId: activeCharacterId || undefined });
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
                    <span className="text-sm font-medium text-slate-600">生图 · 生成设定</span>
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
                    <div className={`${labelCls} w-auto pb-1`}>角色外貌</div>
                    <textarea className={inputCls + ' w-full'} rows={3} placeholder="1girl, long black hair, red eyes, ..." value={charLooks[looksKey] || ''} onChange={e => setCharLooks(e.target.value)} />
                    <p className="text-[11px] text-slate-400 pt-1">{currentChar?.name ? `正在填「${currentChar.name}」的外貌，每个角色各存一份。` : '每个角色各存一份，换角色这里跟着换。'}</p>
                </div>

                <div>
                    <div className={`${labelCls} w-auto pb-1`}>正向预设词</div>
                    <textarea className={inputCls + ' w-full'} rows={4} placeholder="每次生成都会自动拼在最前面" value={config.positivePrompt} onChange={e => patch({ positivePrompt: e.target.value })} />
                </div>

                <div>
                    <div className={`${labelCls} w-auto pb-1`}>负面预设词</div>
                    <textarea className={inputCls + ' w-full'} rows={4} value={config.negativePrompt} onChange={e => patch({ negativePrompt: e.target.value })} />
                </div>

                {!isOpenAi && (
                    <>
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
                            <div className={`${labelCls} w-auto pb-1`}>随机种子（Seed，0 为随机）</div>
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
                    </>
                )}

                <div className="flex gap-2 pt-1">
                    <button className={btn} onClick={resetSettings}>恢复默认</button>
                    <button className={btn} onClick={() => { setSavedTip('已保存'); setTimeout(() => setSavedTip(''), 1500); }}>保存设置</button>
                    <button className={btn} onClick={testShot} disabled={busy}>{busy ? '画着…' : '测试生图'}</button>
                    {savedTip ? <span className="text-[11px] text-emerald-500 self-center">{savedTip}</span> : null}
                </div>

                {err ? <div className="text-xs text-rose-500 break-words">{err}</div> : null}
                {shot ? <img src={shot} alt="nai test" className="w-full rounded-2xl border border-slate-200" /> : null}
                <p className="text-[11px] text-slate-400">{isOpenAi ? 'OpenAI 兼容的接口只用得上尺寸和提示词，上面这些 NAI 专属参数不会发过去。' : '改了就存，不用点保存。'}</p>
            </div>
        );
    }

    return (
        <div className="dialogue-api-fields">
            <p className="text-xs text-slate-400">生图（画室）用的接口，跟对话 API 分开存。</p>

            <div className="api-field-row">
                <span>接口类型</span>
                <SettingsSelect
                    label="生图接口类型"
                    value={config.apiStyle}
                    onChange={next => switchStyle(next as NaiApiStyle)}
                    options={NAI_API_STYLES}
                />
            </div>

            <div className="api-field-row">
                <label>URL</label>
                <ApiInput
                    type="text"
                    value={config.baseUrl}
                    onChange={e => patch({ baseUrl: e.target.value })}
                    placeholder={isOpenAi ? 'https://api.xxx.com/v1' : config.apiStyle === 'novelai-proxy' ? 'https://中转域名' : NAI_OFFICIAL_BASE}
                    className={`${FIELD_CLASS} font-mono`}
                />
            </div>

            <div className="api-field-row">
                <label>Key</label>
                <ApiSecretInput
                    value={config.token}
                    onApply={next => patch({ token: next })}
                    placeholder={isOpenAi ? 'sk-...' : 'Persistent API token'}
                    className={`${FIELD_CLASS} font-mono text-left`}
                />
            </div>

            <div className="api-field-row">
                <span>模型</span>
                {isOpenAi ? (
                    <ApiInput
                        type="text"
                        value={config.model}
                        onChange={e => patch({ model: e.target.value })}
                        placeholder="gpt-image-1"
                        className={`${FIELD_CLASS} font-mono`}
                    />
                ) : (
                    <select className={FIELD_CLASS} value={config.model} onChange={e => patch({ model: e.target.value })}>
                        {NAI_MODELS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                )}
            </div>

            <button
                className="w-full flex items-center justify-between py-3 px-1 border-t border-slate-100 text-left"
                onClick={() => setView('gen')}
            >
                <span className="text-sm text-slate-600">生成设定</span>
                <span className="text-xs text-blue-500">{config.width}x{config.height} ›</span>
            </button>

            <p className="text-[11px] text-slate-400">画室 App 里用的是同一份设置（sully.nai.config）。</p>
        </div>
    );
}
