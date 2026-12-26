/**
 * 生图调用层：NovelAI（官方 / 第三方反代）和 OpenAI 兼容两种接口。
 * - NovelAI：POST {base}/ai/generate-image，Bearer token，回一个 zip，里面装着一张 png。
 * - OpenAI 兼容：POST {base}/v1/images/generations，回 b64_json 或图片链接。
 * 这里自己解 zip（DecompressionStream），最后都转成 dataURL 交给调用方。
 */

export type NaiApiStyle = 'novelai' | 'novelai-proxy' | 'openai';

export const NAI_OFFICIAL_BASE = 'https://image.novelai.net';

export const NAI_API_STYLES: Array<{ value: NaiApiStyle; label: string; description: string }> = [
    { value: 'novelai', label: 'NovelAI 官方', description: '直连 image.novelai.net' },
    { value: 'novelai-proxy', label: '第三方 / 反代', description: 'NovelAI 格式的中转，URL 填它的地址' },
    { value: 'openai', label: 'OpenAI 兼容', description: '走 /v1/images/generations' },
];

export interface NaiImageConfig {
    apiStyle: NaiApiStyle;
    token: string;
    /** 官方留默认就行；第三方填它的域名，尾部会自动补路径 */
    baseUrl: string;
    model: string;
    /** 每个角色的外貌，按 charId 分开存 */
    charLooks: Record<string, string>;
    /** 正向预设词，生图时也会自动拼上 */
    positivePrompt: string;
    width: number;
    height: number;
    steps: number;
    scale: number;
    sampler: string;
    negativePrompt: string;
    /** 0 = 每次随机 */
    seed: number;
    cfgRescale: number;
    sm: boolean;
    smDyn: boolean;
    qualityToggle: boolean;
    ucPreset: number;
    noiseSchedule: string;
    varietyBoost: boolean;
    dynamicThresholding: boolean;
    undesiredStrength: number;
}

const STORAGE_KEY = 'sully.nai.config';

export const NAI_MODELS = [
    'nai-diffusion-4-5-full',
    'nai-diffusion-4-5-curated',
    'nai-diffusion-4-full',
    'nai-diffusion-4-curated-preview',
    'nai-diffusion-3',
];

export const NAI_SAMPLERS = [
    'k_euler_ancestral',
    'k_euler',
    'k_dpmpp_2m',
    'k_dpmpp_2s_ancestral',
    'k_dpmpp_sde',
    'k_dpmpp_2m_sde',
    'ddim',
    'k_dpm_fast',
    'k_dpm_adaptive',
];

export const NAI_SIZE_PRESETS: Array<{ label: string; width: number; height: number }> = [
    { label: '竖 832×1216', width: 832, height: 1216 },
    { label: '横 1216×832', width: 1216, height: 832 },
    { label: '方 1024×1024', width: 1024, height: 1024 },
    { label: '小竖 512×768', width: 512, height: 768 },
];

export const DEFAULT_NAI_CONFIG: NaiImageConfig = {
    apiStyle: 'novelai',
    token: '',
    baseUrl: NAI_OFFICIAL_BASE,
    model: 'nai-diffusion-4-5-full',
    charLooks: {},
    positivePrompt: '',
    width: 832,
    height: 1216,
    steps: 28,
    scale: 5,
    sampler: 'k_euler_ancestral',
    negativePrompt: 'lowres, bad anatomy, bad hands, text, error, missing fingers, extra digit, fewer digits, cropped, worst quality, low quality, normal quality, jpeg artifacts, signature, watermark, username, blurry',
    seed: 0,
    cfgRescale: 0,
    sm: false,
    smDyn: false,
    qualityToggle: true,
    ucPreset: 0,
    noiseSchedule: 'karras',
    varietyBoost: false,
    dynamicThresholding: false,
    undesiredStrength: 1,
};

export function loadNaiConfig(): NaiImageConfig {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return { ...DEFAULT_NAI_CONFIG };
        const saved = JSON.parse(raw) || {};
        return { ...DEFAULT_NAI_CONFIG, ...saved };
    } catch {
        return { ...DEFAULT_NAI_CONFIG };
    }
}

export function saveNaiConfig(config: NaiImageConfig): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
        /* 存不下就算了 */
    }
}

export const NAI_ENDPOINT = 'https://image.novelai.net/ai/generate-image';

/** 把 baseUrl 补成完整的 NovelAI 生成地址；空的就当官方。 */
export function resolveNaiEndpoint(baseUrl: string): string {
    const raw = (baseUrl || '').trim();
    if (!raw) return NAI_ENDPOINT;
    const base = raw.replace(/\/+$/, '');
    if (/\/ai\/generate-image$/.test(base)) return base;
    return base + '/ai/generate-image';
}

/** 把 baseUrl 补成完整的 OpenAI 兼容图片地址。 */
export function resolveOpenAiImageEndpoint(baseUrl: string): string {
    const raw = (baseUrl || '').trim() || 'https://api.openai.com';
    const base = raw.replace(/\/+$/, '');
    if (/\/images\/generations$/.test(base)) return base;
    if (/\/v\d+$/.test(base)) return base + '/images/generations';
    return base + '/v1/images/generations';
}

/** 取某个角色的外貌（按 charId 分开存）；没填就是空。 */
export function looksFor(config: NaiImageConfig, charId?: string): string {
    if (!charId) return '';
    const looks = config.charLooks || {};
    return (looks[charId] || '').trim();
}

/** 拼最终提示词：角色外貌 → 正向预设词 → 当场写的 prompt。 */
export function composePrompt(looks: string, preset: string, prompt: string): string {
    return [looks, preset, prompt]
        .map(part => (part || '').trim().replace(/,+$/, ''))
        .filter(Boolean)
        .join(', ');
}

export interface NaiGenerateOptions {
    signal?: AbortSignal;
    /** 想固定的种子，不传就用 config 里的（0 = 随机） */
    seed?: number;
    /** 这是哪个角色的图：拿这个角色的外貌拼进去 */
    charId?: string;
}

export async function naiGenerateImage(prompt: string, config: NaiImageConfig, options: NaiGenerateOptions = {}): Promise<string> {
    const input = composePrompt(looksFor(config, options.charId), config.positivePrompt, prompt);
    if (!input) throw new Error('prompt 是空的');
    if (config.apiStyle === 'openai') return generateViaOpenAi(input, config, options);

    const token = config.token.trim();
    if (!token) throw new Error('Key 还没填');

    const negative = config.negativePrompt || '';
    const pickedSeed = options.seed && options.seed > 0
        ? Math.floor(options.seed)
        : (config.seed > 0 ? Math.floor(config.seed) : Math.floor(Math.random() * 4294967295));

    const parameters: Record<string, any> = {
        params_version: 3,
        width: Math.round(config.width),
        height: Math.round(config.height),
        scale: config.scale,
        sampler: config.sampler,
        steps: Math.round(config.steps),
        n_samples: 1,
        ucPreset: config.ucPreset,
        qualityToggle: config.qualityToggle,
        sm: config.sm,
        sm_dyn: config.smDyn,
        dynamic_thresholding: config.dynamicThresholding,
        variety_boost: config.varietyBoost,
        cfg_rescale: config.cfgRescale,
        negative_prompt: negative,
        seed: pickedSeed,
        noise_schedule: config.noiseSchedule || 'karras',
    };

    // v4 / v4.5 的模型要把主体描述也装进 v4_prompt；v3 不需要
    if (config.model.includes('-4')) {
        parameters.v4_prompt = {
            caption: { base_caption: input, char_captions: [] },
            use_coords: false,
            use_order: true,
        };
        parameters.v4_negative_prompt = {
            caption: { base_caption: negative, char_captions: [] },
            legacy_uc: false,
        };
    }

    const response = await fetch(resolveNaiEndpoint(config.baseUrl), {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ input, model: config.model, action: 'generate', parameters }),
        signal: options.signal,
    });

    if (!response.ok) {
        let detail = '';
        try { detail = (await response.text()).slice(0, 300); } catch { /* ignore */ }
        throw new Error(`NAI 返回了 ${response.status}${detail ? `：${detail}` : ''}`);
    }

    const buffer = await response.arrayBuffer();
    // 有的中转不包 zip，直接回 png 字节
    const head = new Uint8Array(buffer.slice(0, 4));
    if (head[0] === 0x89 && head[1] === 0x50) return pngToDataUrl(new Uint8Array(buffer));
    const png = await extractFirstPngFromZip(buffer);
    return pngToDataUrl(png);
}

async function generateViaOpenAi(prompt: string, config: NaiImageConfig, options: NaiGenerateOptions): Promise<string> {
    const token = config.token.trim();
    if (!token) throw new Error('Key 还没填');
    const model = (config.model || '').trim();
    if (!model) throw new Error('模型还没填');

    const payload: Record<string, any> = {
        model,
        prompt,
        n: 1,
        size: `${Math.round(config.width)}x${Math.round(config.height)}`,
        response_format: 'b64_json',
    };
    const negative = (config.negativePrompt || '').trim();
    if (negative) payload.negative_prompt = negative;
    if (config.seed > 0 || (options.seed && options.seed > 0)) payload.seed = options.seed && options.seed > 0 ? Math.floor(options.seed) : Math.floor(config.seed);

    const response = await fetch(resolveOpenAiImageEndpoint(config.baseUrl), {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
        signal: options.signal,
    });

    if (!response.ok) {
        let detail = '';
        try { detail = (await response.text()).slice(0, 300); } catch { /* ignore */ }
        throw new Error(`生图返回了 ${response.status}${detail ? `：${detail}` : ''}`);
    }

    const json: any = await response.json();
    const item = Array.isArray(json?.data) ? json.data[0] : json?.data;
    if (item && typeof item.b64_json === 'string' && item.b64_json) {
        return `data:image/png;base64,${item.b64_json}`;
    }
    const link = (item && typeof item.url === 'string' && item.url)
        || (Array.isArray(json?.images) && typeof json.images[0] === 'string' ? json.images[0] : '');
    if (link) {
        const img = await fetch(link);
        if (!img.ok) throw new Error(`图下载失败 ${img.status}`);
        return await blobToDataUrl(await img.blob());
    }
    throw new Error('返回里没找到图片');
}

function blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('图片读不出来'));
        reader.readAsDataURL(blob);
    });
}

/** 从 zip 里把第一张 png 掏出来（NAI 的 response 就是这么个包）。 */
export async function extractFirstPngFromZip(buffer: ArrayBuffer): Promise<Uint8Array> {
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    const eocd = findEndOfCentralDirectory(view);
    if (eocd < 0) throw new Error('NAI 回的东西不是 zip');
    const count = view.getUint16(eocd + 10, true);
    let pointer = view.getUint32(eocd + 16, true);
    const decoder = new TextDecoder();
    for (let i = 0; i < count && pointer + 46 <= buffer.byteLength; i++) {
        if (view.getUint32(pointer, true) !== 0x02014b50) break;
        const method = view.getUint16(pointer + 10, true);
        const compressedSize = view.getUint32(pointer + 20, true);
        const nameLength = view.getUint16(pointer + 28, true);
        const extraLength = view.getUint16(pointer + 30, true);
        const commentLength = view.getUint16(pointer + 32, true);
        const localOffset = view.getUint32(pointer + 42, true);
        const name = decoder.decode(bytes.subarray(pointer + 46, pointer + 46 + nameLength));
        if (/\.png$/i.test(name)) {
            const localNameLength = view.getUint16(localOffset + 26, true);
            const localExtraLength = view.getUint16(localOffset + 28, true);
            const dataStart = localOffset + 30 + localNameLength + localExtraLength;
            const data = bytes.subarray(dataStart, dataStart + compressedSize);
            if (method === 0) return data.slice();
            if (method === 8) return inflateRaw(data);
            throw new Error(`zip 里这张图用了不认识的压缩方式：${method}`);
        }
        pointer += 46 + nameLength + extraLength + commentLength;
    }
    throw new Error('NAI 的 zip 里没找到 png');
}

function findEndOfCentralDirectory(view: DataView): number {
    const minimum = Math.max(0, view.byteLength - 22 - 65535);
    for (let i = view.byteLength - 22; i >= minimum; i--) {
        if (view.getUint32(i, true) === 0x06054b50) return i;
    }
    return -1;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
    const Decompression = (globalThis as any).DecompressionStream;
    if (!Decompression) throw new Error('这个设备解不了 zip（没有 DecompressionStream）');
    const stream = new Blob([data as unknown as BlobPart]).stream().pipeThrough(new Decompression('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** png 字节 → dataURL，聊天/相册里能直接当 src 用。 */
export function pngToDataUrl(bytes: Uint8Array): string {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return `data:image/png;base64,${btoa(binary)}`;
}
