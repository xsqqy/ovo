import io, os
ROOT = r'D:\projects\ovo'
v = os.path.join(ROOT, 'css', 'v153.css')
def rd(p): return io.open(p, 'rb').read().decode('utf-8')
def wr(p, t): io.open(p, 'wb').write(t.encode('utf-8'))
css = rd(v)
old = """html body #chat-container .message-wrapper .message .reply-indicator {
    display: flex !important;
    align-items: center !important;
    gap: 5px !important;
}"""
new = """html body #chat-container .message-wrapper .message .reply-indicator {
    display: flex !important;
    flex-direction: row !important;
    align-items: center !important;
    justify-content: flex-start !important;
    gap: 5px !important;
}"""
if old not in css:
    print('anchor missing'); raise SystemExit(1)
css = css.replace(old, new)
wr(v, css)
base = rd(os.path.join(ROOT, 'css', 'bundle-v152.css'))
if not base.endswith('\n'):
    base += '\r\n'
wr(os.path.join(ROOT, 'css', 'bundle-v153.css'), base + '\r\n' + css)
print('css row fixed')
