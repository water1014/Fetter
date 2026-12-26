import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** 现实桥：轻权限 + 无障碍（手势 / 读屏）。把插件、无障碍服务和清单一起同步进 android 工程。 */
export function syncNativeRealityBridge(wrapperRoot) {
    const root = fs.realpathSync(wrapperRoot);
    const javaDir = path.join(root, 'android/app/src/main/java/com/aetheros/simulator');
    const manifestPath = path.join(root, 'android/app/src/main/AndroidManifest.xml');
    const activityPath = path.join(javaDir, 'MainActivity.java');

    const config = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
    if (config.appId !== 'com.aetheros.simulator') throw new Error('Reality bridge sync expects com.aetheros.simulator');

    const baseUrl = '../native/android/reality-bridge/main/';
    const pluginSrc = fs.readFileSync(new URL(baseUrl + 'java/com/aetheros/simulator/RealityBridgePlugin.java', import.meta.url), 'utf8');
    const serviceSrc = fs.readFileSync(new URL(baseUrl + 'java/com/aetheros/simulator/RealityBridgeAccessibilityService.java', import.meta.url), 'utf8');
    const xmlSrc = fs.readFileSync(new URL(baseUrl + 'res/xml/reality_bridge_accessibility.xml', import.meta.url), 'utf8');

    let manifest = fs.readFileSync(manifestPath, 'utf8');
    let activity = fs.readFileSync(activityPath, 'utf8');

    if (!manifest.includes('RealityBridgeAccessibilityService')) {
        const block = [
            '    <service',
            '        android:name=".RealityBridgeAccessibilityService"',
            '        android:label="现实桥"',
            '        android:exported="true"',
            '        android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">',
            '        <intent-filter>',
            '            <action android:name="android.accessibilityservice.AccessibilityService" />',
            '        </intent-filter>',
            '        <meta-data android:name="android.accessibilityservice" android:resource="@xml/reality_bridge_accessibility" />',
            '    </service>',
            '',
        ].join('\n');
        manifest = manifest.replace('</application>', block + '</application>');
    }

    if (!/registerPlugin\(\s*RealityBridgePlugin\.class\s*\)/.test(activity)) {
        const superLine = /([ \t]*)super\.onCreate\(([^\n;]*)\);/;
        const match = activity.match(superLine);
        if (!match) throw new Error('MainActivity.onCreate not found; register RealityBridgePlugin manually');
        activity = activity.replace(superLine, `${match[1]}registerPlugin(RealityBridgePlugin.class);\n${match[0]}`);
    }

    fs.writeFileSync(path.join(javaDir, 'RealityBridgePlugin.java'), pluginSrc);
    fs.writeFileSync(path.join(javaDir, 'RealityBridgeAccessibilityService.java'), serviceSrc);
    const resXmlDir = path.join(root, 'android/app/src/main/res/xml');
    fs.mkdirSync(resXmlDir, { recursive: true });
    fs.writeFileSync(path.join(resXmlDir, 'reality_bridge_accessibility.xml'), xmlSrc);
    fs.writeFileSync(manifestPath, manifest);
    fs.writeFileSync(activityPath, activity);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    if (!process.argv[2]) throw new Error('Pass the existing Capacitor wrapper directory');
    syncNativeRealityBridge(process.argv[2]);
    console.log('RealityBridge plugin, accessibility service and registration are ready.');
}
