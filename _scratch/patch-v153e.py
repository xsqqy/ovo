import io, os
ROOT = r'D:\projects\ovo'
v = os.path.join(ROOT, 'css', 'v153.css')
def rd(p): return io.open(p, 'rb').read().decode('utf-8')
def wr(p, t): io.open(p, 'wb').write(t.encode('utf-8'))

css = rd(v)
old = """html body #rp-theme-preview .v107-rp-bottom,
html body .v107-rp-card .v107-rp-bottom,
html body .rp-msg-card .v107-rp-bottom {
    color: var(--rp-note-color, #333333) !important;
}
html body .rp-transfer-note {
    color: var(--rp-note-color, #1C1C1E) !important;
}"""
new = """html body #rp-theme-preview .v107-rp-bottom,
html body #chat-container .v107-rp-card .v107-rp-bottom,
html body #chat-container .rp-msg-card .v107-rp-bottom,
html body #chat-container .message-wrapper .message .v107-rp-bottom,
html body .v107-rp-card .v107-rp-bottom,
html body .rp-msg-card .v107-rp-bottom,
html body .v107-rp-bottom {
    color: var(--rp-note-color, #333333) !important;
    -webkit-text-fill-color: var(--rp-note-color, #333333) !important;
}
html body #rp-transfer-modal .rp-transfer-note,
html body #chat-container .rp-transfer-note,
html body .rp-transfer-note {
    color: var(--rp-note-color, #1C1C1E) !important;
    -webkit-text-fill-color: var(--rp-note-color, #1C1C1E) !important;
}"""
if old not in css:
    print('anchor missing'); raise SystemExit(1)
css = css.replace(old, new)
wr(v, css)
base = rd(os.path.join(ROOT, 'css', 'bundle-v152.css'))
if not base.endswith('\n'):
    base += '\r\n'
wr(os.path.join(ROOT, 'css', 'bundle-v153.css'), base + '\r\n' + css)
print('note color rules strengthened')
