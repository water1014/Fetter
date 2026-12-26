package com.aetheros.simulator;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.provider.Settings;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 现实桥：轻权限（开应用 / 亮度 / 音量）+ 无障碍（手势 / 读屏）。 */
@CapacitorPlugin(name = "RealityBridge")
public class RealityBridgePlugin extends Plugin {

    @PluginMethod
    public void getStatus(PluginCall call) {
        try {
            JSObject result = new JSObject();
            AccessibilityManager am = (AccessibilityManager) getContext().getSystemService(Context.ACCESSIBILITY_SERVICE);
            result.put("accessibilityEnabled", am != null && am.isEnabled());
            result.put("accessibilityConnected", RealityBridgeAccessibilityService.getInstance() != null);
            result.put("sdkInt", android.os.Build.VERSION.SDK_INT);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("读取现实桥状态失败", "STATUS_FAILED", error);
        }
    }

    @PluginMethod
    public void openApp(PluginCall call) {
        String pkg = call.getString("package");
        if (pkg == null || pkg.trim().isEmpty()) {
            call.reject("缺少包名", "INVALID_PACKAGE");
            return;
        }
        PackageManager pm = getContext().getPackageManager();
        Intent intent = pm.getLaunchIntentForPackage(pkg.trim());
        if (intent == null) {
            call.reject("找不到这个应用", "APP_NOT_FOUND");
            return;
        }
        try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject result = new JSObject();
            result.put("opened", true);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("打不开这个应用", "OPEN_FAILED", error);
        }
    }

    @PluginMethod
    public void setBrightness(PluginCall call) {
        Integer level = call.getInt("level");
        if (level == null) {
            call.reject("缺少 level", "INVALID_LEVEL");
            return;
        }
        final float value = Math.max(0.01f, Math.min(1f, level / 100f));
        getActivity().runOnUiThread(() -> {
            try {
                WindowManager.LayoutParams lp = getActivity().getWindow().getAttributes();
                lp.screenBrightness = value;
                getActivity().getWindow().setAttributes(lp);
                JSObject result = new JSObject();
                result.put("level", level);
                call.resolve(result);
            } catch (Exception error) {
                call.reject("设置亮度失败", "BRIGHTNESS_FAILED", error);
            }
        });
    }

    @PluginMethod
    public void setVolume(PluginCall call) {
        Integer level = call.getInt("level");
        if (level == null) {
            call.reject("缺少 level", "INVALID_LEVEL");
            return;
        }
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am == null) {
                call.reject("读不到音量", "NO_AUDIO");
                return;
            }
            int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            int target = Math.round(max * Math.max(0, Math.min(100, level)) / 100f);
            am.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0);
            JSObject result = new JSObject();
            result.put("level", target);
            result.put("max", max);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("设置音量失败", "VOLUME_FAILED", error);
        }
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject result = new JSObject();
            result.put("opened", true);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("打不开无障碍设置", "SETTINGS_FAILED", error);
        }
    }

    @PluginMethod
    public void tap(PluginCall call) {
        Float x = call.getFloat("x");
        Float y = call.getFloat("y");
        if (x == null || y == null) {
            call.reject("缺少坐标", "INVALID_ARGS");
            return;
        }
        RealityBridgeAccessibilityService service = RealityBridgeAccessibilityService.getInstance();
        if (service == null) {
            call.reject("无障碍还没开", "NO_ACCESSIBILITY");
            return;
        }
        boolean ok = service.tap(x, y);
        if (!ok) {
            call.reject("系统没接这次点击", "TAP_FAILED");
            return;
        }
        JSObject result = new JSObject();
        result.put("ok", true);
        call.resolve(result);
    }

    @PluginMethod
    public void swipe(PluginCall call) {
        Float x1 = call.getFloat("x1");
        Float y1 = call.getFloat("y1");
        Float x2 = call.getFloat("x2");
        Float y2 = call.getFloat("y2");
        Integer duration = call.getInt("duration", 250);
        if (x1 == null || y1 == null || x2 == null || y2 == null) {
            call.reject("缺少坐标", "INVALID_ARGS");
            return;
        }
        RealityBridgeAccessibilityService service = RealityBridgeAccessibilityService.getInstance();
        if (service == null) {
            call.reject("无障碍还没开", "NO_ACCESSIBILITY");
            return;
        }
        boolean ok = service.swipe(x1, y1, x2, y2, duration == null ? 250 : duration);
        if (!ok) {
            call.reject("系统没接这次滑动", "SWIPE_FAILED");
            return;
        }
        JSObject result = new JSObject();
        result.put("ok", true);
        call.resolve(result);
    }

    @PluginMethod
    public void press(PluginCall call) {
        String action = call.getString("action", "back");
        RealityBridgeAccessibilityService service = RealityBridgeAccessibilityService.getInstance();
        if (service == null) {
            call.reject("无障碍还没开", "NO_ACCESSIBILITY");
            return;
        }
        int code;
        if ("home".equals(action)) code = android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_HOME;
        else if ("recents".equals(action)) code = android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_RECENTS;
        else code = android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK;
        boolean ok = service.global(code);
        if (!ok) {
            call.reject("系统没接这个动作", "PRESS_FAILED");
            return;
        }
        JSObject result = new JSObject();
        result.put("ok", true);
        call.resolve(result);
    }

    @PluginMethod
    public void readScreen(PluginCall call) {
        RealityBridgeAccessibilityService service = RealityBridgeAccessibilityService.getInstance();
        if (service == null) {
            call.reject("无障碍还没开", "NO_ACCESSIBILITY");
            return;
        }
        try {
            JSObject result = new JSObject();
            result.put("text", service.readScreen());
            call.resolve(result);
        } catch (Exception error) {
            call.reject("读屏失败", "READ_FAILED", error);
        }
    }
}
