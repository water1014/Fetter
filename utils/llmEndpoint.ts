export type LlmApiType = 'openai' | 'anthropic';

/** Per-call observations, including reads performed inside a transport adapter. */
export interface LlmResponseInfo {
    status?: number;
    bodyRead?: boolean;
}
export interface LlmRequestInit extends RequestInit {
    /** Unsaved base explicitly being tested in the main model settings. */
    __sullySettingsModelBase?: string;
    __sullyResponseInfo?: LlmResponseInfo;
}

export async function readLlmResponseText(response: Response, info?: LlmResponseInfo): Promise<string> {
    if (info) {
        info.status = response.status;
        info.bodyRead = false;
    }
    const text = await response.text();
    if (info) info.bodyRead = true;
    return text;
}

/** Native endpoints are self-describing, including in the legacy three-field amsg credential. */
export function isAnthropicEndpoint(value: string): boolean {
    try { return /\/messages(?:\/(?:chat\/completions|models))?\/?$/.test(new URL(value).pathname); }
    catch { return false; }
}

export function normalizeLlmBaseUrl(value: string, type?: LlmApiType): string {
    const base = value.trim().replace(/\/+$/, '');
    if (!base) return base;
    if (!type) return base;
    try {
        const url = new URL(base);
        if (type === 'anthropic') {
            url.pathname = url.pathname.replace(/\/(?:messages(?:\/chat\/completions)?|chat\/completions|models)\/?$/, '').replace(/\/+$/, '');
            if (!url.pathname || url.pathname === '/') url.pathname = '/v1';
            url.pathname += '/messages';
        } else {
            url.pathname = url.pathname.replace(/\/messages(?:\/chat\/completions)?\/?$/, '');
        }
        return url.href.replace(/\/$/, '');
    } catch { return base; }
}

export function nativeRequestUrl(value: string): string {
    const url = new URL(value);
    url.pathname = url.pathname.replace(/\/messages\/chat\/completions\/?$/, '/messages').replace(/\/messages\/models\/?$/, '/models');
    return url.href;
}

export const llmApiType = (api: {apiType?: LlmApiType; baseUrl: string}): LlmApiType =>
    api.apiType ?? (isAnthropicEndpoint(api.baseUrl) ? 'anthropic' : 'openai');

/* ------------------------------------------------------------------ *
 * OpenCode Go (opencode.ai/inference/go)
 * 每个请求都必须带 x-opencode-session 请求头，不带则网关回 400 MissingSessionID。
 * 会话 ID 存在 localStorage 里，同一个安装始终用同一个。
 * ------------------------------------------------------------------ */
const OPENCODE_SESSION_STORAGE_KEY = 'sully.opencode.session';

export function isOpenCodeEndpoint(value: string): boolean {
    try { return /(?:^|\.)opencode\.ai$/i.test(new URL(value).hostname); }
    catch { return false; }
}

function makeOpenCodeSessionId(): string {
    try { return crypto.randomUUID(); }
    catch { return 'oc-' + Math.random().toString(36).slice(2, 12); }
}

export function openCodeSessionId(): string {
    try {
        const cached = localStorage.getItem(OPENCODE_SESSION_STORAGE_KEY);
        if (cached) return cached;
        const fresh = makeOpenCodeSessionId();
        localStorage.setItem(OPENCODE_SESSION_STORAGE_KEY, fresh);
        return fresh;
    } catch { return makeOpenCodeSessionId(); }
}

/** 给 opencode.ai 的请求补上 x-opencode-session，别的地址原样放回。 */
export function withOpenCodeSession<T extends { headers?: HeadersInit }>(url: string, init?: T): T | undefined {
    if (!isOpenCodeEndpoint(url)) return init;
    const headers = new Headers(init?.headers);
    if (!headers.has('x-opencode-session')) headers.set('x-opencode-session', openCodeSessionId());
    return { ...(init as T), headers } as T;
}
