import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Sync display labels only; appId, package names and URL schemes retain installation identity. */
export function syncNativeAppName(wrapperRoot, appName) {
    const root = fs.realpathSync(wrapperRoot);
    const inside = relative => {
        const target = fs.realpathSync(path.join(root, relative));
        if (!target.startsWith(root + path.sep)) throw new Error('Native label target is outside the wrapper');
        return target;
    };
    const configPath = inside('capacitor.config.json');
    const stringsPath = inside('android/app/src/main/res/values/strings.xml');
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const xmlName = appName.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    let strings = fs.readFileSync(stringsPath, 'utf8');
    for (const key of ['app_name', 'title_activity_main']) {
        const label = new RegExp(`(<string\\b[^>]*\\bname=["']${key}["'][^>]*>)[\\s\\S]*?(</string>)`);
        if (!label.test(strings)) throw new Error(`Missing Android display label: ${key}`);
        strings = strings.replace(label, (_, open, close) => open + xmlName + close);
    }
    // Validate all expected labels before changing either file.
    fs.writeFileSync(configPath, JSON.stringify({ ...config, appName }, null, 2) + '\n');
    fs.writeFileSync(stringsPath, strings);
    // 定位权限：Capacitor 的地理定位插件会检查这两个权限，缺了就直接报错。
    try {
        const manifestPath = path.join(root, 'android/app/src/main/AndroidManifest.xml');
        let manifest = fs.readFileSync(manifestPath, 'utf8');
        for (const perm of ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION']) {
            if (!manifest.includes(`android.permission.${perm}`)) {
                manifest = manifest.replace('<application', `<uses-permission android:name="android.permission.${perm}" />\n    <application`);
            }
        }
        fs.writeFileSync(manifestPath, manifest);
    } catch (e) { console.warn("定位权限注入失败", e); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    if (!process.argv[2]) throw new Error('Pass the existing Capacitor wrapper directory');
    const config = JSON.parse(fs.readFileSync(new URL('../capacitor.config.json', import.meta.url), 'utf8'));
    syncNativeAppName(process.argv[2], config.appName);
}
