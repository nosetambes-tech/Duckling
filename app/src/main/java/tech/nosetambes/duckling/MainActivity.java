package tech.nosetambes.duckling;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private WebView web;
    private Process engine;
    private OutputStream input;
    private volatile String wantedIcon;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.parseColor("#262421"));
        getWindow().setNavigationBarColor(Color.parseColor("#262421"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#262421"));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.setWebChromeClient(new WebChromeClient()); // necesario para confirm()
        String error = startEngine();
        if (error == null) web.addJavascriptInterface(new Bridge(), "Engine");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        if (error != null) {
            web.postDelayed(() -> call("onEngineError", error), 800);
        }
    }

    // Stockfish se empaqueta como libstockfish.so y se ejecuta como proceso UCI
    private String startEngine() {
        try {
            String path = getApplicationInfo().nativeLibraryDir + "/libstockfish.so";
            engine = new ProcessBuilder(path).redirectErrorStream(true).start();
            input = engine.getOutputStream();
            Thread reader = new Thread(() -> {
                try (BufferedReader out = new BufferedReader(
                        new InputStreamReader(engine.getInputStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = out.readLine()) != null) {
                        if (line.startsWith("bestmove") || (line.startsWith("info") && line.contains(" score "))) {
                            String copy = line;
                            runOnUiThread(() -> call("onEngine", copy));
                        }
                    }
                } catch (IOException ignored) {
                    // El proceso se cierra al salir de la app
                }
            });
            reader.setDaemon(true);
            reader.start();
            return null;
        } catch (IOException e) {
            return "No se pudo iniciar Stockfish: " + e.getMessage();
        }
    }

    private void call(String function, String text) {
        if (web != null) web.evaluateJavascript(function + "(" + JSONObject.quote(text) + ")", null);
    }

    private class Bridge {
        @JavascriptInterface
        public synchronized void send(String command) {
            try {
                input.write((command + "\n").getBytes(StandardCharsets.UTF_8));
                input.flush();
            } catch (IOException e) {
                runOnUiThread(() -> call("onEngineError", "El motor se detuvo. Reinicia la app."));
            }
        }

        @JavascriptInterface
        public void setIcon(String name) {
            wantedIcon = name;
        }

        @JavascriptInterface
        public void copy(String text) {
            ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newPlainText("FEN", text));
        }
    }

    // El icono se cambia al salir, para que Android no cierre la partida en pantalla
    @Override
    protected void onStop() {
        super.onStop();
        if (wantedIcon == null) return;
        boolean retro = wantedIcon.equals("retro");
        setAlias(retro ? "LogoRetro" : "LogoClasico", PackageManager.COMPONENT_ENABLED_STATE_ENABLED);
        setAlias(retro ? "LogoClasico" : "LogoRetro", PackageManager.COMPONENT_ENABLED_STATE_DISABLED);
    }

    private void setAlias(String alias, int enabled) {
        getPackageManager().setComponentEnabledSetting(
                new ComponentName(this, getPackageName() + "." + alias), enabled, PackageManager.DONT_KILL_APP);
    }

    // Atrás cierra la pantalla abierta antes de salir de la app
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.onBack && window.onBack()", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }

    @Override
    protected void onDestroy() {
        if (engine != null) engine.destroy();
        web.destroy();
        web = null;
        super.onDestroy();
    }
}
