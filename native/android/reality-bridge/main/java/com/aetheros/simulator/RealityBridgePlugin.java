package com.aetheros.simulator;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.provider.Settings;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityManager;
import android.app.AppOpsManager;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.BatteryManager;
import android.provider.AlarmClock;
import android.view.KeyEvent;
import com.getcapacitor.JSArray;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.os.PowerManager;
import android.provider.CalendarContract;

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

@PluginMethod
    public void getSnapshot(PluginCall call) {
        try {
            Context ctx = getContext();
            JSObject out = new JSObject();

            try {
                Intent battery = ctx.registerReceiver(null, new android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED));
                if (battery != null) {
                    int level = battery.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                    int scale = battery.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
                    int status = battery.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                    int percent = (level >= 0 && scale > 0) ? Math.round(level * 100f / scale) : -1;
                    out.put("batteryPercent", percent);
                    out.put("charging", status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL);
                }
            } catch (Exception ignored) { }

            String net = "none";
            try {
                ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
                if (cm != null) {
                    Network active = cm.getActiveNetwork();
                    NetworkCapabilities caps = active == null ? null : cm.getNetworkCapabilities(active);
                    if (caps != null) {
                        if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) net = "wifi";
                        else if (caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) net = "cellular";
                        else net = "other";
                    }
                }
            } catch (Exception ignored) { }
            out.put("network", net);

            boolean hasUsage = false;
            try {
                AppOpsManager appOps = (AppOpsManager) ctx.getSystemService(Context.APP_OPS_SERVICE);
                if (appOps != null) {
                    int mode = appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), ctx.getPackageName());
                    hasUsage = mode == AppOpsManager.MODE_ALLOWED;
                }
            } catch (Exception ignored) { }
            out.put("hasUsageAccess", hasUsage);

            JSArray apps = new JSArray();
            if (hasUsage) {
                try {
                    UsageStatsManager usm = (UsageStatsManager) ctx.getSystemService(Context.USAGE_STATS_SERVICE);
                    Calendar cal = Calendar.getInstance();
                    cal.set(Calendar.HOUR_OF_DAY, 0);
                    cal.set(Calendar.MINUTE, 0);
                    cal.set(Calendar.SECOND, 0);
                    cal.set(Calendar.MILLISECOND, 0);
                    long startDay = cal.getTimeInMillis();
                    long now = System.currentTimeMillis();
                    Map<String, Long> totals = new HashMap<>();
                    if (usm != null) {
                        List<UsageStats> stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startDay, now);
                        if (stats != null) {
                            for (UsageStats s : stats) {
                                if (s == null) continue;
                                long t = s.getTotalTimeInForeground();
                                if (t <= 0) continue;
                                String p = s.getPackageName();
                                Long old = totals.get(p);
                                totals.put(p, old == null ? t : old + t);
                            }
                        }
                    }
                    List<Map.Entry<String, Long>> list = new ArrayList<>(totals.entrySet());
                    Collections.sort(list, (a, b) -> Long.compare(b.getValue(), a.getValue()));
                    int added = 0;
                    for (Map.Entry<String, Long> e : list) {
                        if (added >= 4) break;
                        String pkg = e.getKey();
                        if (pkg.equals(ctx.getPackageName())) continue;
                        long minutes = Math.round(e.getValue() / 60000.0);
                        if (minutes <= 0) continue;
                        JSObject item = new JSObject();
                        item.put("package", pkg);
                        item.put("minutes", minutes);
                        try {
                            PackageManager pm = ctx.getPackageManager();
                            CharSequence label = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0));
                            item.put("label", label == null ? pkg : label.toString());
                        } catch (Exception ignored) {
                            item.put("label", pkg);
                        }
                        apps.put(item);
                        added++;
                    }
                } catch (Exception ignored) { }
            }
boolean screenOn = true;
            boolean locked = false;
            try {
                PowerManager pmw = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
                screenOn = pmw != null && pmw.isInteractive();
                KeyguardManager kg = (KeyguardManager) ctx.getSystemService(Context.KEYGUARD_SERVICE);
                locked = kg != null && kg.isKeyguardLocked();
            } catch (Exception ignored) { }
            out.put("screenOn", screenOn);
            out.put("locked", locked);

            String dnd = "all";
            boolean dndAccess = false;
            try {
                NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) {
                    dndAccess = nm.isNotificationPolicyAccessGranted();
                    int f = nm.getCurrentInterruptionFilter();
                    if (f == NotificationManager.INTERRUPTION_FILTER_NONE) dnd = "none";
                    else if (f == NotificationManager.INTERRUPTION_FILTER_PRIORITY) dnd = "priority";
                    else if (f == NotificationManager.INTERRUPTION_FILTER_ALARMS) dnd = "alarms";
                    else dnd = "all";
                }
            } catch (Exception ignored) { }
            out.put("dnd", dnd);
            out.put("dndAccess", dndAccess);

            out.put("apps", apps);
            call.resolve(out);
        } catch (Exception error) {
            call.reject("读取手机状态失败", "SNAPSHOT_FAILED", error);
        }
    }

    @PluginMethod
    public void setTorch(PluginCall call) {
        Boolean on = call.getBoolean("on");
        if (on == null) { call.reject("缺少 on", "INVALID_ARGS"); return; }
        try {
            CameraManager cam = (CameraManager) getContext().getSystemService(Context.CAMERA_SERVICE);
            String target = null;
            if (cam != null) {
                for (String id : cam.getCameraIdList()) {
                    try {
                        CameraCharacteristics cc = cam.getCameraCharacteristics(id);
                        Boolean has = cc.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                        Integer facing = cc.get(CameraCharacteristics.LENS_FACING);
                        if (Boolean.TRUE.equals(has) && facing != null && facing == CameraCharacteristics.LENS_FACING_BACK) {
                            target = id;
                            break;
                        }
                    } catch (Exception ignored) { }
                }
            }
            if (target == null || cam == null) { call.reject("这台设备没有可用的闪光灯", "NO_TORCH"); return; }
            cam.setTorchMode(target, on);
            JSObject r = new JSObject();
            r.put("on", on);
            call.resolve(r);
        } catch (Exception error) {
            call.reject("手电筒没切换成功", "TORCH_FAILED", error);
        }
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !(url.startsWith("http://") || url.startsWith("https://"))) {
            call.reject("只能开 http/https 链接", "INVALID_URL");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject r = new JSObject();
            r.put("opened", true);
            call.resolve(r);
        } catch (Exception error) {
            call.reject("打不开这个链接", "OPEN_FAILED", error);
        }
    }

    @PluginMethod
    public void setAlarm(PluginCall call) {
        Integer hour = call.getInt("hour");
        Integer minute = call.getInt("minute");
        if (hour == null || minute == null) { call.reject("缺少小时/分钟", "INVALID_ARGS"); return; }
        try {
            Intent intent = new Intent(AlarmClock.ACTION_SET_ALARM);
            intent.putExtra(AlarmClock.EXTRA_HOUR, hour);
            intent.putExtra(AlarmClock.EXTRA_MINUTES, minute);
            intent.putExtra(AlarmClock.EXTRA_SKIP_UI, true);
            String message = call.getString("message");
            if (message != null && !message.isEmpty()) intent.putExtra(AlarmClock.EXTRA_MESSAGE, message);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject r = new JSObject();
            r.put("set", true);
            call.resolve(r);
        } catch (Exception error) {
            call.reject("闹钟没设上", "ALARM_FAILED", error);
        }
    }

    @PluginMethod
    public void setTimer(PluginCall call) {
        Integer seconds = call.getInt("seconds");
        if (seconds == null || seconds <= 0) { call.reject("缺少秒数", "INVALID_ARGS"); return; }
        try {
            Intent intent = new Intent(AlarmClock.ACTION_SET_TIMER);
            intent.putExtra(AlarmClock.EXTRA_LENGTH, seconds);
            intent.putExtra(AlarmClock.EXTRA_SKIP_UI, true);
            String message = call.getString("message");
            if (message != null && !message.isEmpty()) intent.putExtra(AlarmClock.EXTRA_MESSAGE, message);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject r = new JSObject();
            r.put("set", true);
            call.resolve(r);
        } catch (Exception error) {
            call.reject("倒计时没设上", "TIMER_FAILED", error);
        }
    }

    @PluginMethod
    public void media(PluginCall call) {
        String action = call.getString("action", "play");
        int code;
        if ("pause".equals(action)) code = KeyEvent.KEYCODE_MEDIA_PAUSE;
        else if ("next".equals(action)) code = KeyEvent.KEYCODE_MEDIA_NEXT;
        else if ("prev".equals(action)) code = KeyEvent.KEYCODE_MEDIA_PREVIOUS;
        else code = KeyEvent.KEYCODE_MEDIA_PLAY;
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am == null) { call.reject("读不到音频服务", "NO_AUDIO"); return; }
            am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, code));
            am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, code));
            JSObject r = new JSObject();
            r.put("ok", true);
            call.resolve(r);
        } catch (Exception error) {
            call.reject("媒体控制没生效", "MEDIA_FAILED", error);
        }
    }

    @PluginMethod
    public void openUsageAccessSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject r = new JSObject();
            r.put("opened", true);
            call.resolve(r);
        } catch (Exception error) {
            call.reject("打不开使用情况设置", "SETTINGS_FAILED", error);
        }
    }

@PluginMethod
    public void setDnd(PluginCall call) {
        Boolean on = call.getBoolean("on");
        if (on == null) { call.reject("缺少 on", "INVALID_ARGS"); return; }
        try {
            NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) { call.reject("读不到通知服务", "NO_NOTIFY"); return; }
            if (!nm.isNotificationPolicyAccessGranted()) { call.reject("还没给勿扰权限", "NO_DND_ACCESS"); return; }
            nm.setInterruptionFilter(on ? NotificationManager.INTERRUPTION_FILTER_NONE : NotificationManager.INTERRUPTION_FILTER_ALL);
            JSObject r = new JSObject();
            r.put("on", on);
            call.resolve(r);
        } catch (Exception error) {
            call.reject("勿扰没切换成功", "DND_FAILED", error);
        }
    }

    @PluginMethod
    public void openDndAccessSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject r = new JSObject();
            r.put("opened", true);
            call.resolve(r);
        } catch (Exception error) {
            call.reject("打不开勿扰设置", "SETTINGS_FAILED", error);
        }
    }

    @PluginMethod
    public void addCalendarEvent(PluginCall call) {
        String title = call.getString("title", "小手机的日程");
        Double beginMs = call.getDouble("beginMs");
        Double endMs = call.getDouble("endMs");
        long now = System.currentTimeMillis();
        long start = beginMs == null ? now + 3600000L : beginMs.longValue();
        long stop = endMs == null ? start + 3600000L : endMs.longValue();
        try {
            Intent intent = new Intent(Intent.ACTION_INSERT);
            intent.setData(CalendarContract.Events.CONTENT_URI);
            intent.putExtra(CalendarContract.Events.TITLE, title);
            intent.putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, start);
            intent.putExtra(CalendarContract.EXTRA_EVENT_END_TIME, stop);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject r = new JSObject();
            r.put("opened", true);
            call.resolve(r);
        } catch (Exception error) {
            call.reject("打不开日历", "CALENDAR_FAILED", error);
        }
    }
}
