/**
 * NovelAI（NAI）生图调用层。
 * POST https://image.novelai.net/ai/generate-image
 * Bearer token，回的是一个 zip，里面装着一张 png。
 * 这里自己解 zip（DecompressionStream），再把 png 转成 dataURL 交给调用方。
 */

export interface NaiImageConfig {
    token: string;
    /** 官方 https://image.novelai.net；第三方中转填它的域名，后面会自动补 /ai/generate-image */
    baseUrl: string;
    model: string;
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
    token: '',
    baseUrl: 'https://image.novelai.net',
    model: 'nai-diffusion-4-5-full',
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

export function resolveNaiEndpoint(baseUrl: string): string {
    const raw = (baseUrl || '').trim();
    if (!raw) return NAI_ENDPOINT;
    const base = raw.replace(/\/+$/, '');
    if (/\/ai\/generate-image$/.test(base)) return base;
    return base + '/ai/generate-image';
}

export interface NaiGenerateOptions {
    signal?: AbortSignal;
    /** 想固定的种子，不传就用 config 里的（0 = 随机） */
    seed?: number;
}

export async function naiGenerateImage(prompt: string, config: NaiImageConfig, options: NaiGenerateOptions = {}): Promise<string> {
    const token = config.token.trim();
    if (!token) throw new Error('NAI token 还没填');
    const input = prompt.trim();
    if (!input) throw new Error('prompt 是空的');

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
    const png = await extractFirstPngFromZip(buffer);
    return pngToDataUrl(png);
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
