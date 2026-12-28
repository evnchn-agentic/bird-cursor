// Bird Cursor: a small see-through window that shows web/index.html, with the bird's beak tip always in its middle.
// It needs no permissions and uses no network. Clicks pass through it.
import Cocoa
import WebKit

// macOS has no public way for a background app to hide the arrow, or to tell when its shape changes. These are undocumented and may stop working.
@_silgen_name("_CGSDefaultConnection") func windowServer() -> Int32
@_silgen_name("CGSSetConnectionProperty") @discardableResult func setProperty(_ from: Int32, _ to: Int32, _ key: CFString, _ value: CFTypeRef) -> Int32
@_silgen_name("CGSCurrentCursorSeed") func cursorSeed() -> Int32          // changes whenever the pointer's shape does
@_silgen_name("CGCursorIsVisible") func arrowIsVisible() -> Int32

/// Serves the web folder to the web view. JavaScript modules do not load from plain files.
final class WebFolder: NSObject, WKURLSchemeHandler {
    let folder = Bundle.main.resourceURL!.appendingPathComponent("web")
    func webView(_ view: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!, type = url.pathExtension == "js" ? "text/javascript" : "text/html"
        guard let data = try? Data(contentsOf: folder.appendingPathComponent(url.path)) else { return task.didFailWithError(URLError(.fileDoesNotExist)) }
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil, headerFields: ["Content-Type": type])!)
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ view: WKWebView, stop task: WKURLSchemeTask) {}
}

/// When a window lies across two screens, macOS 26 keeps moving it by the other screen's offset. This ignores the message that starts it.
final class BirdWindow: NSWindow {
    override func sendEvent(_ event: NSEvent) {
        if event.type != .appKitDefined || event.subtype != .windowMoved { super.sendEvent(event) }
    }
}

final class App: NSObject, NSApplicationDelegate, NSMenuDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    let settings = UserDefaults.standard
    var window: BirdWindow!, web: WKWebView!, menuBarItem: NSStatusItem!, clock: CADisplayLink?, mouseMonitor: Any?
    var shown = true, arrowHidden = false, clicked = false
    var birdAt: NSPoint?                                                  // where the beak tip is while it follows
    var lastMouse = NSPoint.zero, lastMove = 0.0, lastAnswer = 0.0        // times in seconds since the Mac started
    var seed: Int32 = -1
    var themes: [[String]] = []                                           // [id, name] of every bird in web/themes.js
    lazy var arrows = Set([NSCursor.arrow, .pointingHand].map { picture($0, 16, 16) })

    var leads: Bool { settings.bool(forKey: "leads") }                    // the bird is the pointer
    var size: Int { settings.object(forKey: "size") as? Int ?? 48 }       // height of the standing bird, in points
    var theme: String { settings.string(forKey: "theme") ?? themes.first?[0] ?? "" }
    var now: Double { ProcessInfo.processInfo.systemUptime }

    func applicationDidFinishLaunching(_ notification: Notification) {
        setProperty(windowServer(), windowServer(), "SetsCursorInBackground" as CFString, kCFBooleanTrue)

        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(WebFolder(), forURLScheme: "bird")
        configuration.userContentController.add(self, name: "ready")
        web = WKWebView(frame: .zero, configuration: configuration)
        web.setValue(false, forKey: "drawsBackground")
        web.navigationDelegate = self
        window = BirdWindow(contentRect: .zero, styleMask: .borderless, backing: .buffered, defer: false)
        window.contentView = web
        window.isOpaque = false
        window.backgroundColor = .clear
        window.ignoresMouseEvents = true
        window.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.cursorWindow)))
        window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
        window.alphaValue = 0
        resize()
        load()
        window.orderFrontRegardless()

        menuBarItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        menuBarItem.button?.image = NSImage(systemSymbolName: "bird.fill", accessibilityDescription: "Bird Cursor")
        menuBarItem.menu = NSMenu()
        menuBarItem.menu!.delegate = self

        mouseMonitor = NSEvent.addGlobalMonitorForEvents(matching: [.mouseMoved, .leftMouseDragged, .rightMouseDragged, .leftMouseDown, .rightMouseDown]) { [weak self] event in
            if event.type == .leftMouseDown || event.type == .rightMouseDown { self?.clicked = true }
            self?.place()                                                 // at once, without waiting for the next frame
        }
        startClock()
        NotificationCenter.default.addObserver(self, selector: #selector(startClock), name: NSApplication.didChangeScreenParametersNotification, object: nil)
    }

    /// The clock belongs to a screen, not to the window: a window's own clock stops when the bird crosses a gap between two screens.
    @objc func startClock() {
        clock?.invalidate()
        clock = NSScreen.screens.first?.displayLink(target: self, selector: #selector(frame))
        clock?.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 60, preferred: 60)
        clock?.add(to: .main, forMode: .common)
    }

    func load() { web.load(URLRequest(url: URL(string: "bird://app/index.html?app&theme=\(theme)")!)) }
    /// The page says it is ready and lists its birds. The end of loading is too early: the bird's code has not run yet.
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        themes = message.body as? [[String]] ?? []
        seed = -1
        run("bird.setSize(\(size)); bird.setLeads(\(leads))")
    }
    func webViewWebContentProcessDidTerminate(_ view: WKWebView) { load() }
    func run(_ script: String) { web.evaluateJavaScript("if (window.bird) { \(script) }; 0", completionHandler: nil) }

    func place() {
        guard let at = leads ? NSEvent.mouseLocation : birdAt else { return }
        window.setFrameOrigin(NSPoint(x: at.x - window.frame.width / 2, y: at.y - window.frame.height / 2))
        if arrowHidden && arrowIsVisible() != 0 { CGDisplayHideCursor(CGMainDisplayID()) }          // another app brought it back
    }

    @objc func frame() {
        let mouse = NSEvent.mouseLocation
        if mouse != lastMouse { lastMouse = mouse; lastMove = now }
        place()
        if leads { showPointerShape() }

        // The page counts y downwards, macOS upwards.
        let screen = (NSScreen.screens.first { NSMouseInRect(mouse, $0.frame, false) } ?? NSScreen.screens.first)?.frame ?? .zero
        let pressed = clicked || NSEvent.pressedMouseButtons != 0
        clicked = false
        let script = "window.bird ? (bird.point(\(mouse.x), \(-mouse.y), \(screen.minX), \(-screen.maxY), \(screen.maxX), \(-screen.minY)), bird.press(\(pressed)), bird.frame()) : null"
        web.evaluateJavaScript(script) { [weak self] answer, _ in
            guard let self, let at = answer as? [Double] else { return }
            self.lastAnswer = self.now
            self.birdAt = NSPoint(x: at[0], y: -at[1])
            if !self.leads { self.place() }
        }

        // Like the arrow, the bird goes away while you type, until the mouse moves. This reads when a key was last pressed, never which one.
        let working = shown && now - lastAnswer < 0.7
        let typing = CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: .keyDown) < now - lastMove
        window.alphaValue = working && (leads ? !typing : arrowIsVisible() != 0) ? 1 : 0
        if working && leads { if !arrowHidden { arrowHidden = true; CGDisplayHideCursor(CGMainDisplayID()) } } else { bringArrowBack() }
    }

    func bringArrowBack() {
        guard arrowHidden else { return }
        arrowHidden = false
        for _ in 0..<200 where arrowIsVisible() == 0 { CGDisplayShowCursor(CGMainDisplayID()); usleep(500) }          // it was hidden more than once
    }

    /// The beak stands in for the arrow and the hand. Any other shape (text bar, resize arrows) is shown as it is, on the click point.
    func showPointerShape() {
        guard cursorSeed() != seed else { return }
        seed = cursorSeed()
        guard let cursor = NSCursor.currentSystem else { return }
        let size = cursor.image.size, spot = cursor.hotSpot
        if arrows.contains(picture(cursor, 16, 16)) { return run("bird.setCursor(null)") }
        let data = picture(cursor, Int(size.width * 2), Int(size.height * 2)).base64EncodedString()
        run("bird.setCursor({ src: 'data:image/png;base64,\(data)', x: \(spot.x), y: \(spot.y), width: \(size.width), height: \(size.height) })")
    }

    func picture(_ cursor: NSCursor, _ width: Int, _ height: Int) -> Data {
        var box = CGRect(x: 0, y: 0, width: width, height: height)
        guard let image = cursor.image.cgImage(forProposedRect: &box, context: nil, hints: nil),
              let canvas = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return Data() }
        canvas.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        return canvas.makeImage().flatMap { NSBitmapImageRep(cgImage: $0).representation(using: .png, properties: [:]) } ?? Data()
    }

    // MARK: Menu

    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        func add(_ title: String, _ action: Selector, _ value: Any? = nil, on: Bool = false) {
            let item = menu.addItem(withTitle: title, action: action, keyEquivalent: "")
            item.target = self
            item.representedObject = value
            item.state = on ? .on : .off
        }
        add("Bird follows the pointer", #selector(chooseMode), false, on: !leads)
        add("Bird is the pointer", #selector(chooseMode), true, on: leads)
        menu.addItem(.separator())
        for item in themes { add(item[1], #selector(chooseTheme), item[0], on: theme == item[0]) }
        menu.addItem(.separator())
        for (title, points) in [("Small", 36), ("Medium", 48), ("Large", 76)] { add(title, #selector(chooseSize), points, on: size == points) }
        menu.addItem(.separator())
        add(shown ? "Hide the bird" : "Show the bird", #selector(toggle))
        add("Quit Bird Cursor", #selector(quit))
    }
    @objc func chooseMode(_ item: NSMenuItem) { settings.set(item.representedObject, forKey: "leads"); seed = -1; run("bird.setLeads(\(leads))") }
    @objc func chooseTheme(_ item: NSMenuItem) { settings.set(item.representedObject, forKey: "theme"); load() }
    @objc func chooseSize(_ item: NSMenuItem) { settings.set(item.representedObject, forKey: "size"); resize(); run("bird.setSize(\(size))") }
    @objc func toggle() { shown.toggle() }
    @objc func quit() { NSApp.terminate(nil) }
    func resize() { window.setContentSize(NSSize(width: size * 5, height: size * 5)); place() }          // a little more than the picture bird.js draws
    func applicationWillTerminate(_ notification: Notification) { bringArrowBack() }
}

let delegate = App()
NSApplication.shared.delegate = delegate
NSApp.setActivationPolicy(.accessory)          // no Dock icon
NSApp.run()
