import { Capacitor, registerPlugin } from '@capacitor/core';

export interface RealityBridgeStatus {
    accessibilityEnabled: boolean;
    accessibilityConnected: boolean;
    sdkInt: number;
}

export interface RealitySnapshot {
    batteryPercent: number;
    charging: boolean;
    network: 'wifi' | 'cellular' | 'other' | 'none';
    hasUsageAccess: boolean;
    apps: Array<{ package: string; label: string; minutes: number }>;
    screenOn: boolean;
    locked: boolean;
    dnd: 'all' | 'priority' | 'alarms' | 'none' | 'unknown';
    dndAccess: boolean;
}

export interface RealityBridgePlugin {
    getStatus(): Promise<RealityBridgeStatus>;
    getSnapshot(): Promise<RealitySnapshot>;
    openApp(options: { package: string }): Promise<{ opened: boolean }>;
    openUrl(options: { url: string }): Promise<{ opened: boolean }>;
    setBrightness(options: { level: number }): Promise<{ level: number }>;
    setVolume(options: { level: number }): Promise<{ level: number; max: number }>;
    setTorch(options: { on: boolean }): Promise<{ on: boolean }>;
    setDnd(options: { on: boolean }): Promise<{ on: boolean }>;
    openDndAccessSettings(): Promise<{ opened: boolean }>;
    addCalendarEvent(options: { title: string; beginMs?: number; endMs?: number }): Promise<{ opened: boolean }>;
    setAlarm(options: { hour: number; minute: number; message?: string }): Promise<{ set: boolean }>;
    setTimer(options: { seconds: number; message?: string }): Promise<{ set: boolean }>;
    media(options: { action: 'play' | 'pause' | 'next' | 'prev' }): Promise<{ ok: boolean }>;
    openAccessibilitySettings(): Promise<{ opened: boolean }>;
    openUsageAccessSettings(): Promise<{ opened: boolean }>;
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
