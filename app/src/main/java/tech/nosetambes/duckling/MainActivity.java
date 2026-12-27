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
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private WebView web;
    private Process engine;
    private OutputStream input;
    private volatile String wantedIcon;
    private final Map<String, Process> others = new HashMap<>();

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

    private File engineDir() throws IOException {
        File dir = new File(getFilesDir(), "engines");
        File stamp;
        try {
            stamp = new File(dir, "v" + getPackageManager().getPackageInfo(getPackageName(), 0).lastUpdateTime);
        } catch (PackageManager.NameNotFoundException e) {
            throw new IOException(e);
        }
        if (!stamp.exists()) {
            for (String file : new String[]{"scan.ini", "data/eval", "data/book", "go.net", "go.cfg"}) {
                File target = new File(dir, file.equals("go.net") ? "go.bin.gz" : file);
                target.getParentFile().mkdirs();
                try (InputStream in = getAssets().open("engines/" + file);
                     OutputStream out = new FileOutputStream(target)) {
                    byte[] buffer = new byte[65536];
                    int n;
                    while ((n = in.read(buffer)) > 0) out.write(buffer, 0, n);
                }
            }
            stamp.createNewFile();
        }
        return dir;
    }

    private Process launch(String name) throws IOException {
        File dir = engineDir();
        String path = getApplicationInfo().nativeLibraryDir + "/lib" + name + ".so";
        ProcessBuilder builder;
        if (name.equals("scan")) builder = new ProcessBuilder(path, "hub");
        else if (name.equals("katago")) builder = new ProcessBuilder(path, "gtp", "-model", "go.bin.gz",
                "-config", "go.cfg", "-override-config", "homeDataDir=" + dir.getAbsolutePath());
        else if (name.equals("wildbg")) builder = new ProcessBuilder(path);
        else throw new IOException("motor desconocido");
        Process process = builder.directory(dir).redirectErrorStream(true).start();
        others.put(name, process);
        new Thread(() -> {
            try (BufferedReader out = new BufferedReader(
                    new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = out.readLine()) != null) {
                    if (!line.startsWith("info")) proc(name, line);
                }
            } catch (IOException ignored) {
                // se informa abajo
            }
            proc(name, "__dead__");
        }).start();
        return process;
    }

    private void proc(String name, String line) {
        runOnUiThread(() -> {
            if (web != null) web.evaluateJavascript(
                    "window.onProc && onProc(" + JSONObject.quote(name) + "," + JSONObject.quote(line) + ")", null);
        });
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

        // Motores de damas, Go y backgammon: se arrancan solo cuando se necesitan
        @JavascriptInterface
        public synchronized void run(String name, String line) {
            try {
                Process process = others.get(name);
                if (process == null || !process.isAlive()) process = launch(name);
                OutputStream out = process.getOutputStream();
                out.write((line + "\n").getBytes(StandardCharsets.UTF_8));
                out.flush();
            } catch (IOException e) {
                proc(name, "__dead__");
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
        for (Process process : others.values()) process.destroy();
        web.destroy();
        web = null;
        super.onDestroy();
    }
}
