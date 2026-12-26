/**
 * 画室 × 聊天 的对接：把回复里的 【画：…】 标记捞出来，
 * 调 NAI 画一张，作为一条 image 消息塞回聊天。
 */

import { DB } from './db';
import { loadNaiConfig, naiGenerateImage } from './naiImageApi';

const MARKER_RE = /【\s*画\s*[:：]\s*([^】\n]+)】/g;

export const IMAGE_STUDIO_TAIL_REMINDER = [
    '[画室] 你手边有一台画机（NovelAI）。只有对方明确要你画、要你发一张图的时候才用。别自己找机会画。',
    '要画的时候，在回复里单独起一行写：【画：英文 tag，逗号隔开】',
    '里面写的是给画机看的描述，不是给对方看的话：人物、穿着、动作、环境、光线，英文 tag 用逗号分隔。不要写中文长句，不要解释。',
    '这一行会被系统收走，换成一张图发过去。一条回复最多一次。',
].join('\n');

export function extractImageStudioMarkers(text: string): string[] {
    const out: string[] = [];
    if (!text) return out;
    for (const match of text.matchAll(MARKER_RE)) {
        const prompt = (match[1] || '').trim();
        if (prompt) out.push(prompt);
    }
    return out;
}

export function stripImageStudioMarkers(text: string): string {
    if (!text) return text;
    return text.replace(MARKER_RE, '').replace(/\n{3,}/g, '\n\n').trim();
}

export async function deliverImageStudioImages(
    charId: string,
    prompts: string[],
    onSaved?: () => void | Promise<void>,
): Promise<void> {
    const config = loadNaiConfig();
    if (!config.token.trim()) {
        console.warn('[ImageStudio] 没填 NAI token，【画：…】标记被丢掉');
        return;
    }
    for (const prompt of prompts) {
        try {
            const dataUrl = await naiGenerateImage(prompt, config);
            await DB.saveMessage({ charId, role: 'assistant', type: 'image', content: dataUrl });
            try { await onSaved?.(); } catch (refreshErr) { console.warn('[ImageStudio] 刷新失败', refreshErr); }
        } catch (err: any) {
            console.warn('[ImageStudio] 画不出来:', prompt, err?.message || err);
        }
    }
}
