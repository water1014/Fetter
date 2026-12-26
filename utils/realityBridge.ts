import { Capacitor, registerPlugin } from '@capacitor/core';

export interface RealityBridgeStatus {
    accessibilityEnabled: boolean;
    accessibilityConnected: boolean;
    sdkInt: number;
}

export interface RealityBridgePlugin {
    getStatus(): Promise<RealityBridgeStatus>;
    openApp(options: { package: string }): Promise<{ opened: boolean }>;
    setBrightness(options: { level: number }): Promise<{ level: number }>;
    setVolume(options: { level: number }): Promise<{ level: number; max: number }>;
    openAccessibilitySettings(): Promise<{ opened: boolean }>;
    tap(options: { x: number; y: number }): Promise<{ ok: boolean }>;
    swipe(options: { x1: number; y1: number; x2: number; y2: number; duration?: number }): Promise<{ ok: boolean }>;
    press(options: { action: 'back' | 'home' | 'recents' }): Promise<{ ok: boolean }>;
    readScreen(): Promise<{ text: string }>;
}

const RealityBridge = registerPlugin<RealityBridgePlugin>('RealityBridge');

export function isRealityBridgeAvailable(): boolean {
    try { return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('RealityBridge'); }
    catch { return false; }
}

export const realityBridge = RealityBridge;
