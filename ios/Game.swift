import SwiftUI
import UIKit
import WebKit

/// Shows the game from files inside the app, and gives it what Safari does not: real haptics and an opening without a download.
@main struct ZapApp: App {
  var body: some Scene {
    WindowGroup { GameView().ignoresSafeArea().statusBarHidden().persistentSystemOverlays(.hidden).defersSystemGestures(on: .all) }
  }
}

struct GameView: UIViewRepresentable {
  func makeCoordinator() -> Shell { Shell() }
  func makeUIView(context: Context) -> WKWebView { context.coordinator.open() }
  func updateUIView(_ view: WKWebView, context: Context) {}
}

final class Shell: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
  static let scheme = "zap", home = URL(string: "zap://game/arena/index.html")!
  /// Where friends open an invitation. The game reads it when it makes a link or a square to scan.
  static let site = "https://benhaimnisim-dot.github.io/zap-laser-tag/"
  private let haptics = Haptics()
  private weak var web: WKWebView?

  func open() -> WKWebView {
    let c = WKWebViewConfiguration()
    c.setURLSchemeHandler(Files(), forURLScheme: Self.scheme)
    c.allowsInlineMediaPlayback = true
    c.mediaTypesRequiringUserActionForPlayback = []
    c.userContentController.add(self, name: "zap")
    c.userContentController.addUserScript(WKUserScript(source: Self.bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    let v = WKWebView(frame: .zero, configuration: c)
    v.navigationDelegate = self; v.uiDelegate = self
    v.isOpaque = false; v.backgroundColor = UIColor(named: "Ink")
    v.scrollView.contentInsetAdjustmentBehavior = .never; v.scrollView.bounces = false
    v.allowsLinkPreview = false
    web = v
    UIApplication.shared.isIdleTimerDisabled = true
    var first = Self.home
    #if DEBUG
    if #available(iOS 16.4, *) { v.isInspectable = true }
    if let page = UserDefaults.standard.string(forKey: "page"), let u = URL(string: page, relativeTo: URL(string: "zap://game/")) { first = u.absoluteURL }
    DispatchQueue.main.asyncAfter(deadline: .now() + 20) { self.report() }
    #endif
    v.load(URLRequest(url: first))
    return v
  }

  private static let bridge = """
  (() => { const send = (m) => webkit.messageHandlers.zap.postMessage(m);
    window.zapSite = "\(site)";
    navigator.vibrate = (p) => { send({ buzz: [].concat(p) }); return true; };
    navigator.share = async (d) => { send({ share: [d.text, d.url].filter(Boolean) }); };
    addEventListener("error", (e) => send({ log: String(e.message || e.target?.src || "error") }), true);
    addEventListener("unhandledrejection", (e) => send({ log: String(e.reason) })); })();
  """

  func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
    guard message.frameInfo.isMainFrame, let m = message.body as? [String: Any] else { return }
    if let times = m["buzz"] as? [Double] { haptics.play(times) }
    if let items = m["share"] as? [String], let web, let root = web.window?.rootViewController {
      root.present(UIActivityViewController(activityItems: items.map { URL(string: $0).flatMap { $0.scheme == "https" ? $0 as Any : nil } ?? $0 }, applicationActivities: nil), animated: true)
    }
    if let text = m["log"] as? String { NSLog("zap page: %@", text) }
  }

  #if DEBUG
  private func report() {
    web?.evaluateJavaScript("JSON.stringify([location.href, document.body.dataset.screen, document.body.className, isSecureContext, !!navigator.mediaDevices?.getUserMedia, !!window.RTCPeerConnection])") { r, e in NSLog("zap report: %@", "\(r ?? e ?? "nothing")") }
  }
  #endif

  /// The phone itself asks the player the first time; a second question from the page would only repeat it.
  func webView(_ v: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame f: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
    decisionHandler(origin.`protocol` == Self.scheme ? .grant : .deny)
  }
  func webView(_ v: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    guard let u = a.request.url, u.scheme != Self.scheme, u.scheme != "about" else { return decisionHandler(.allow) }
    if u.scheme == "https" { UIApplication.shared.open(u) }
    decisionHandler(.cancel)
  }
  /// iOS may close the page's process when memory runs low.
  func webViewWebContentProcessDidTerminate(_ v: WKWebView) { v.load(URLRequest(url: Self.home)) }
}

/// Plays a web vibration pattern, on and off in milliseconds, as taps: the longer the buzz, the heavier the tap.
final class Haptics {
  private let light = UIImpactFeedbackGenerator(style: .light), medium = UIImpactFeedbackGenerator(style: .medium), heavy = UIImpactFeedbackGenerator(style: .heavy)
  func play(_ times: [Double]) {
    var at = 0.0
    for (i, t) in times.prefix(9).enumerated() {
      if i % 2 == 0 { let tap = t < 20 ? light : t < 60 ? medium : heavy; DispatchQueue.main.asyncAfter(deadline: .now() + at / 1000) { tap.impactOccurred() } }
      at += min(max(t, 0), 1000)
    }
  }
}

/// Answers the page's requests from the `www` folder.
final class Files: NSObject, WKURLSchemeHandler {
  private static let root = Bundle.main.bundleURL.appendingPathComponent("www").standardizedFileURL
  private static let types = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "mjs": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8", "svg": "image/svg+xml", "webp": "image/webp", "png": "image/png", "woff2": "font/woff2", "wasm": "application/wasm", "json": "application/json"]
  func webView(_ v: WKWebView, start task: WKURLSchemeTask) {
    let url = task.request.url!
    var path = url.path; if path.isEmpty || url.absoluteString.split(separator: "#")[0].split(separator: "?")[0].hasSuffix("/") { path += "/index.html" }
    let file = Self.root.appendingPathComponent(path).standardizedFileURL
    let data = file.path.hasPrefix(Self.root.path + "/") ? try? Data(contentsOf: file) : nil
    let type = Self.types[file.pathExtension] ?? "application/octet-stream"
    task.didReceive(HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type, "Content-Length": "\(data?.count ?? 0)"])!)
    task.didReceive(data ?? Data()); task.didFinish()
  }
  func webView(_ v: WKWebView, stop task: WKURLSchemeTask) {}
}
