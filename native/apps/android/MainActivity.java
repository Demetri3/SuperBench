package io.github.demetri3.superbench;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.util.Locale;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String BASE = "https://superbench-community.shinygrain16.chatgpt.site/#";
    private WebView view;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xff050910);
        if (Build.VERSION.SDK_INT >= 35) {
            frame.setOnApplyWindowInsetsListener((v,w) -> {
                android.graphics.Insets bars = w.getInsets(android.view.WindowInsets.Type.systemBars()
                        | android.view.WindowInsets.Type.displayCutout() | android.view.WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return android.view.WindowInsets.CONSUMED;
            });
        }
        view = new WebView(this);
        view.setBackgroundColor(0xff050910);
        frame.addView(view);
        setContentView(frame);
        WebSettings settings = view.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setJavaScriptEnabled(true);
        settings.setGeolocationEnabled(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                return true;
            }
            @Override public void onPageFinished(WebView v, String url) {
                v.evaluateJavascript("typeof window.receiveSuperBench", result -> {
                    if (!"\"function\"".equals(result)) {
                        Toast.makeText(MainActivity.this, "Update Android System WebView to use SuperBench.", Toast.LENGTH_LONG).show();
                    }
                });
            }
        });
        view.addJavascriptInterface(new Bridge(), "SuperBenchAndroid");
        try (InputStream input = getAssets().open("index.html");
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            for (int size; (size = input.read(buffer)) != -1; ) out.write(buffer, 0, size);
            view.loadDataWithBaseURL("https://appassets.androidplatform.net/",out.toString("UTF-8"),"text/html","UTF-8",null);
        } catch (IOException error) {
            Toast.makeText(this, "Unable to open local resources. Reinstall SuperBench.",Toast.LENGTH_LONG).show();
            finish();
        }
    }
    private void notifyPage(String json) {
        if (view != null) view.evaluateJavascript("window.receiveSuperBench && window.receiveSuperBench("+json+")", null);
    }
    private final class Bridge {
        @JavascriptInterface public void send(String action) {
            if (action == null || action.length() > 1900) return;
            runOnUiThread(() -> {
                if (isFinishing() || view == null) return;
                if ("scan".equals(action)) { scan(); return; }
                if (!action.equals("account") && !action.equals("rankings") &&
                        !action.matches("review=[A-Za-z0-9%_.!~*'()-]+")) return;
                try {
                    Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse(BASE+action));
                    open.addCategory(Intent.CATEGORY_BROWSABLE);
                    startActivity(open);
                } catch (RuntimeException error) {
                    Toast.makeText(MainActivity.this,"Open with an installed web browser.",Toast.LENGTH_LONG).show();
                }
            });
        }
    }
    @SuppressWarnings("deprecation")
    private void scan() {
        try {
            JSONObject values = new JSONObject();
            values.put("model", Build.MANUFACTURER+" "+Build.MODEL);
            values.put("os","Android "+Build.VERSION.RELEASE+" (API "+Build.VERSION.SDK_INT+")");
            if (Build.VERSION.SDK_INT >= 31 && !Build.UNKNOWN.equals(Build.SOC_MODEL))
                values.put("cpu", Build.SOC_MANUFACTURER+" "+Build.SOC_MODEL);
            values.put("threads",Integer.toString(Runtime.getRuntime().availableProcessors()));
            ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
            ((ActivityManager)getSystemService(ACTIVITY_SERVICE)).getMemoryInfo(info);
            values.put("ram",String.format(Locale.US,"%.2f GiB usable",info.totalMem/1073741824.0));
            Display display = getWindowManager().getDefaultDisplay();
            Display.Mode mode = display.getMode();
            values.put("display",mode.getPhysicalWidth()+" × "+mode.getPhysicalHeight()+" px");
            values.put("refresh",String.format(Locale.US,"%.2f Hz",display.getRefreshRate()));
            notifyPage(new JSONObject().put("type","scan").put("values",values).toString());
        } catch(Exception error) {
            notifyPage("{\"type\":\"scan\",\"error\":\"Some fields were unavailable. Enter details manually.\"}");
        }
    }
    @Override protected void onPause(){
        if(view!=null){notifyPage("{\"type\":\"pause\"}");view.onPause();}
        super.onPause();
    }
    @Override protected void onResume(){super.onResume();if(view!=null)view.onResume();}
    @Override public void onBackPressed(){
        view.evaluateJavascript("document.querySelector('dialog').open || document.getElementById('home').hidden", state -> {
            if ("true".equals(state)) notifyPage("{\"type\":\"back\"}"); else finish();
        });
    }
    @Override protected void onDestroy(){
        if(view!=null){view.removeJavascriptInterface("SuperBenchAndroid");view.destroy();view=null;}
        super.onDestroy();
    }
}
