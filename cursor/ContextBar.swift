// Context Bar of Hope for Cursor: a floating pill over Cursor showing how
// full the current chat's context is, with a "New chat from here" button.
// Drag it anywhere on Cursor's window; it keeps that spot as the window moves.
import AppKit
import SQLite3

let cursorBundleID = "com.todesktop.230313mzl4w4u92"
let dbPath = NSHomeDirectory() + "/Library/Application Support/Cursor/User/globalStorage/state.vscdb"

let crowded = 70.0
let full = 85.0
// Cursor's own look is monochrome, so the bar fills in the system text colour
// (near-black in light mode, near-white in dark) until it gets crowded.
let cursorFill = NSColor.labelColor
let amber = NSColor(srgbRed: 0xE0 / 255, green: 0xA2 / 255, blue: 0x3B / 255, alpha: 1)
let red = NSColor(srgbRed: 0xD4 / 255, green: 0x57 / 255, blue: 0x4E / 255, alpha: 1)

func fillColor(_ pct: Double) -> NSColor { pct >= full ? red : pct >= crowded ? amber : cursorFill }

let barHeight: CGFloat = 26
// Where the pill sits, as its top-right corner's distance from the top-right
// of Cursor's window. The default lands in the title bar's empty strip, left
// of Cursor's own buttons; dragging the pill saves a new one.
let defaultOffset = NSPoint(x: 112, y: 7)
let offsetKey = "pillOffsetFromTopRight"

func savedOffset() -> NSPoint {
    guard let a = UserDefaults.standard.array(forKey: offsetKey) as? [Double], a.count == 2 else { return defaultOffset }
    return NSPoint(x: a[0], y: a[1])
}

// Cursor's frontmost normal window, in screen coordinates (origin bottom-left).
func cursorWindowFrame() -> NSRect? {
    guard let pid = NSRunningApplication.runningApplications(withBundleIdentifier: cursorBundleID).first?.processIdentifier,
          let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]],
          let primaryHeight = NSScreen.screens.first?.frame.height else { return nil }
    for info in list { // front to back
        guard (info[kCGWindowOwnerPID as String] as? pid_t) == pid,
              (info[kCGWindowLayer as String] as? Int) == 0,
              let dict = info[kCGWindowBounds as String] as! CFDictionary?,
              let b = CGRect(dictionaryRepresentation: dict),
              b.width > 400, b.height > 200 else { continue }
        return NSRect(x: b.minX, y: primaryHeight - b.minY - b.height, width: b.width, height: b.height)
    }
    return nil
}

struct Chat { let id: String; let name: String; let percent: Double? }

// The chat Cursor touched last: the one you're in.
func currentChat() -> Chat? {
    var db: OpaquePointer?
    guard sqlite3_open_v2(dbPath, &db, SQLITE_OPEN_READONLY, nil) == SQLITE_OK else { return nil }
    defer { sqlite3_close(db) }
    sqlite3_busy_timeout(db, 500)
    let sql = """
    select key, json_extract(value,'$.name'), json_extract(value,'$.contextUsagePercent')
    from cursorDiskKV
    where key >= 'composerData:' and key < 'composerData;' and json_valid(value)
      and coalesce(json_extract(value,'$.isBestOfNSubcomposer'), 0) = 0
    order by json_extract(value,'$.lastUpdatedAt') desc limit 1
    """
    var stmt: OpaquePointer?
    guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK else { return nil }
    defer { sqlite3_finalize(stmt) }
    guard sqlite3_step(stmt) == SQLITE_ROW else { return nil }
    let key = String(cString: sqlite3_column_text(stmt, 0))
    let name = sqlite3_column_type(stmt, 1) == SQLITE_NULL ? "New chat" : String(cString: sqlite3_column_text(stmt, 1))
    let pct: Double? = sqlite3_column_type(stmt, 2) == SQLITE_NULL ? nil : sqlite3_column_double(stmt, 2)
    return Chat(id: String(key.dropFirst("composerData:".count)), name: name, percent: pct)
}

final class PillView: NSView {
    var percent: Double? { didSet { needsDisplay = true } }
    override var intrinsicContentSize: NSSize { NSSize(width: 120, height: 8) }
    override func draw(_ dirtyRect: NSRect) {
        // Resolve the system colours against this view's light or dark look.
        effectiveAppearance.performAsCurrentDrawingAppearance { self.drawPill() }
    }
    func drawPill() {
        let r = bounds.height / 2
        NSColor.gray.withAlphaComponent(0.25).setFill()
        NSBezierPath(roundedRect: bounds, xRadius: r, yRadius: r).fill()
        guard let p = percent, p > 0 else { return }
        let w = max(bounds.height, bounds.width * CGFloat(min(p, 100)) / 100)
        fillColor(p).setFill()
        NSBezierPath(roundedRect: NSRect(x: 0, y: 0, width: w, height: bounds.height), xRadius: r, yRadius: r).fill()
    }
}

final class Controller: NSObject, NSWindowDelegate {
    let panel: NSPanel
    let pill = PillView()
    let figure = NSTextField(labelWithString: "0%")
    let hint = NSTextField(labelWithString: "")
    let button = NSButton(title: "New chat from here", target: nil, action: nil)
    var chat: Chat?
    var isBusy = false
    var isPlacing = false

    override init() {
        panel = NSPanel(contentRect: NSRect(x: 0, y: 0, width: 330, height: barHeight),
                        styleMask: [.nonactivatingPanel, .borderless], backing: .buffered, defer: false)
        super.init()
        panel.level = .floating
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        panel.backgroundColor = .clear
        panel.isOpaque = false
        panel.hasShadow = false
        panel.hidesOnDeactivate = false
        panel.isMovableByWindowBackground = true
        panel.delegate = self

        let bg = NSVisualEffectView()
        bg.material = .popover
        bg.state = .active
        bg.wantsLayer = true
        bg.layer?.cornerRadius = barHeight / 2
        bg.layer?.masksToBounds = true

        let label = NSTextField(labelWithString: "Context")
        label.font = .systemFont(ofSize: 11)
        label.textColor = .secondaryLabelColor
        figure.font = .monospacedDigitSystemFont(ofSize: 11, weight: .medium)
        figure.textColor = .secondaryLabelColor
        hint.font = .systemFont(ofSize: 11)
        pill.translatesAutoresizingMaskIntoConstraints = false
        pill.widthAnchor.constraint(equalToConstant: 90).isActive = true
        pill.heightAnchor.constraint(equalToConstant: 6).isActive = true
        button.bezelStyle = .rounded
        button.controlSize = .small
        button.font = .systemFont(ofSize: 11)
        button.target = self
        button.action = #selector(newChat)

        let row = NSStackView(views: [label, pill, figure, hint, button])
        row.orientation = .horizontal
        row.alignment = .centerY
        row.spacing = 7
        row.edgeInsets = NSEdgeInsets(top: 0, left: 11, bottom: 0, right: 3)
        row.setCustomSpacing(10, after: hint)
        row.translatesAutoresizingMaskIntoConstraints = false
        bg.addSubview(row)
        NSLayoutConstraint.activate([
            row.leadingAnchor.constraint(equalTo: bg.leadingAnchor),
            row.trailingAnchor.constraint(equalTo: bg.trailingAnchor),
            row.topAnchor.constraint(equalTo: bg.topAnchor),
            row.bottomAnchor.constraint(equalTo: bg.bottomAnchor),
            bg.heightAnchor.constraint(equalToConstant: barHeight),
        ])
        panel.contentView = bg

        let menu = NSMenu()
        let reset = menu.addItem(withTitle: "Move back to the title bar", action: #selector(resetPosition), keyEquivalent: "")
        reset.target = self
        menu.addItem(.separator())
        menu.addItem(withTitle: "Quit Context Bar of Hope", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "")
        bg.menu = menu

        NSWorkspace.shared.notificationCenter.addObserver(
            self, selector: #selector(appChanged), name: NSWorkspace.didActivateApplicationNotification, object: nil)
        Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in self?.refresh() }
        // Follow Cursor's window as it moves and resizes.
        Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in self?.appChanged() }
        refresh()
        appChanged()
    }

    // The person dragged the pill: remember where, relative to Cursor's window.
    func windowDidMove(_ notification: Notification) {
        guard !isPlacing, let win = cursorWindowFrame() else { return }
        let f = panel.frame
        let x = min(max(win.maxX - f.maxX, 0), win.width - f.width)
        let y = min(max(win.maxY - f.maxY, 0), win.height - f.height)
        UserDefaults.standard.set([Double(x), Double(y)], forKey: offsetKey)
    }

    @objc func resetPosition() {
        UserDefaults.standard.removeObject(forKey: offsetKey)
        appChanged()
    }

    // Follows Cursor's window at the saved offset from its top-right corner.
    @objc func appChanged() {
        let frontApp = NSWorkspace.shared.frontmostApplication
        let isCursorFront = frontApp?.bundleIdentifier == cursorBundleID
        // Only while the current chat has context to show (not a fresh, empty chat).
        let hasContext = (chat?.percent ?? 0) > 0
        guard (isCursorFront || frontApp?.bundleIdentifier == Bundle.main.bundleIdentifier || isBusy),
              hasContext || isBusy,
              let win = cursorWindowFrame() else { return hide() }
        // While the mouse is down the person may be dragging: leave it be.
        if NSEvent.pressedMouseButtons & 1 == 1 && panel.isVisible { return }
        let size = panel.contentView!.fittingSize
        guard win.width >= size.width + 40, win.height >= size.height + 40 else { return hide() }
        let off = savedOffset()
        let x = min(max(win.maxX - off.x - size.width, win.minX), win.maxX - size.width)
        let y = min(max(win.maxY - off.y - size.height, win.minY), win.maxY - size.height)
        let origin = NSPoint(x: x, y: y)
        if panel.frame.origin != origin || panel.frame.size != size {
            isPlacing = true
            panel.setFrame(NSRect(origin: origin, size: size), display: true)
            isPlacing = false
        }
        if !panel.isVisible { panel.orderFrontRegardless() }
    }

    func hide() { if panel.isVisible { panel.orderOut(nil) } }

    func refresh() {
        chat = currentChat()
        let pct = chat?.percent
        pill.percent = pct
        let shown = pct ?? 0
        figure.stringValue = pct == nil ? "0%" : String(format: shown < 10 ? "%.1f%%" : "%.0f%%", shown)
        let warn = pct != nil && shown >= crowded
        figure.textColor = warn ? fillColor(shown) : .secondaryLabelColor
        hint.stringValue = shown >= full ? "· start fresh soon" : shown >= crowded ? "· getting crowded" : ""
        hint.textColor = fillColor(shown)
        hint.isHidden = hint.stringValue.isEmpty
        panel.contentView?.toolTip = chat.map { "\($0.name)\(pct.map { String(format: " — %.1f%% of context used", $0) } ?? "")" }
        if !isBusy { button.title = "New chat from here" }
        appChanged()
    }

    @objc func newChat() {
        guard !isBusy, let chat else { return }
        isBusy = true
        button.isEnabled = false
        button.title = "Writing handoff…"
        appChanged()
        let script = Bundle.main.path(forResource: "handoff", ofType: "py") ?? ""
        DispatchQueue.global().async {
            let p = Process()
            p.executableURL = URL(fileURLWithPath: "/usr/bin/python3")
            p.arguments = ["-I", script, chat.id]
            var env = ProcessInfo.processInfo.environment
            env["PATH"] = "\(NSHomeDirectory())/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
            p.environment = env
            let out = Pipe()
            p.standardOutput = out
            p.standardError = Pipe()
            var result: [String: Any] = ["ok": false, "error": "couldn't start the helper"]
            if (try? p.run()) != nil {
                p.waitUntilExit()
                let data = out.fileHandleForReading.readDataToEndOfFile()
                let line = String(data: data, encoding: .utf8)?.split(separator: "\n").last.map(String.init) ?? ""
                result = (try? JSONSerialization.jsonObject(with: Data(line.utf8))) as? [String: Any] ?? ["ok": false, "error": line]
            }
            DispatchQueue.main.async { self.finished(result) }
        }
    }

    func finished(_ result: [String: Any]) {
        isBusy = false
        button.isEnabled = true
        let ok = result["ok"] as? Bool ?? false
        let opened = result["opened"] as? Bool ?? false
        if !ok {
            button.title = "Handoff failed"
            let alert = NSAlert()
            alert.messageText = "Couldn't write the handoff"
            alert.informativeText = result["error"] as? String ?? "Unknown error"
            alert.runModal()
        } else {
            button.title = opened ? "Opened new chat ✓" : "Copied — paste in a new chat"
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) { [weak self] in self?.refresh() }
        appChanged()
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let controller = Controller()

// `--where`: print Cursor's title bar strip as x,y,w,h in screen-capture coordinates.
if CommandLine.arguments.contains("--where") {
    if let f = cursorWindowFrame(), let h = NSScreen.screens.first?.frame.height {
        print("\(Int(f.minX)),\(Int(h - f.maxY)),\(Int(f.width)),44")
    }
    exit(0)
}

// `--snapshot <png>`: draw the pill once to an image and quit (for checking the look).
if let i = CommandLine.arguments.firstIndex(of: "--snapshot"), i + 1 < CommandLine.arguments.count,
   let view = controller.panel.contentView {
    view.appearance = NSAppearance(named: CommandLine.arguments.contains("--dark") ? .darkAqua : .aqua)
    view.layoutSubtreeIfNeeded()
    if let rep = view.bitmapImageRepForCachingDisplay(in: view.bounds) {
        view.cacheDisplay(in: view.bounds, to: rep)
        try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: CommandLine.arguments[i + 1]))
    }
    exit(0)
}
app.run()
