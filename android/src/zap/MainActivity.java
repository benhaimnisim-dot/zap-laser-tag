package zap;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/** Shows the game from files inside the app, under the same address as the site, so that invitations work in both. */
public class MainActivity extends Activity {
  static final String HOST = "benhaimnisim-dot.github.io", ROOT = "/zap-laser-tag/", HOME = "https://" + HOST + ROOT + "arena/";
  private WebView web;
  private PermissionRequest waiting;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    web = new WebView(this);
    web.setBackgroundColor(0xff22271a);
    setContentView(web);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100);
    web.setWebViewClient(new Files());
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onPermissionRequest(PermissionRequest r) { ask(r); }
      @Override public void onPermissionRequestCanceled(PermissionRequest r) { if (waiting == r) waiting = null; }
    });
    if (state != null && web.restoreState(state) != null) return;
    web.loadUrl(address(getIntent()));
  }
  /** The home screen, or the place an invitation leads to. */
  private static String address(Intent i) { Uri u = i == null ? null : i.getData(); return ours(u) ? u.toString() : HOME; }
  private static boolean ours(Uri u) { return u != null && "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(ROOT); }

  /** Camera and microphone: the phone asks the player, and only for the game itself. */
  private void ask(PermissionRequest r) {
    if (!HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
    List<String> need = new ArrayList<String>();
    for (String what : r.getResources()) { String p = permission(what); if (p == null) { r.deny(); return; } if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) need.add(p); }
    if (need.isEmpty()) { r.grant(r.getResources()); return; }
    waiting = r; requestPermissions(need.toArray(new String[0]), 1);
  }
  private static String permission(String what) {
    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(what)) return Manifest.permission.CAMERA;
    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(what)) return Manifest.permission.RECORD_AUDIO;
    return null;
  }
  @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
    PermissionRequest r = waiting; waiting = null; if (r == null) return;
    boolean all = results.length > 0; for (int v : results) all &= v == PackageManager.PERMISSION_GRANTED;
    if (all) r.grant(r.getResources()); else r.deny();
  }

  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (ours(i.getData())) web.loadUrl(i.getData().toString()); }
  @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
  @Override protected void onPause() { web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
  @Override public void onBackPressed() { moveTaskToBack(true); }
  @SuppressWarnings("deprecation")
  @Override public void onWindowFocusChanged(boolean has) {
    super.onWindowFocusChanged(has);
    if (has) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  private class Files extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
      Uri u = q.getUrl(); if (!ours(u)) return null;
      String path = u.getPath().substring(ROOT.length()); if (path.isEmpty() || path.endsWith("/")) path += "index.html";
      try { return new WebResourceResponse(type(path), path.matches(".*\\.(html|css|js|mjs|svg|json)") ? "utf-8" : null, getAssets().open("www/" + path)); }
      catch (IOException e) { WebResourceResponse none = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0])); none.setStatusCodeAndReasonPhrase(404, "Not Found"); return none; }
    }
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
      if (ours(q.getUrl())) return false;
      try { startActivity(new Intent(Intent.ACTION_VIEW, q.getUrl())); } catch (ActivityNotFoundException e) { /* nothing opens it */ }
      return true;
    }
  }
  private static String type(String p) {
    String[][] known = {{".html", "text/html"}, {".js", "text/javascript"}, {".mjs", "text/javascript"}, {".css", "text/css"}, {".svg", "image/svg+xml"}, {".webp", "image/webp"}, {".png", "image/png"}, {".woff2", "font/woff2"}, {".wasm", "application/wasm"}, {".json", "application/json"}};
    for (String[] k : known) if (p.endsWith(k[0])) return k[1];
    return "application/octet-stream";
  }
}
