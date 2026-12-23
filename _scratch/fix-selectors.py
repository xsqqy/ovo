import io

p = r'D:\projects\ovo\css\v151.css'
t = io.open(p, 'rb').read().decode('utf-8')

reps = [
    ('.c2-actionfloat {', 'body .c2-actionfloat {'),
    ('.c2-actionfloat .meta-action-btn {', 'body .c2-actionfloat .meta-action-btn {'),
    ('.c2-actionfloat .meta-action-btn:active {', 'body .c2-actionfloat .meta-action-btn:active {'),
    ('.c2-actionfloat .meta-action-btn:hover {', 'body .c2-actionfloat .meta-action-btn:hover {'),
    ('.c2-actionfloat .c2-multi-select {', 'body .c2-actionfloat .c2-multi-select {'),
    ('.c2-actionfloat .c2-multi-select:active {', 'body .c2-actionfloat .c2-multi-select:active {'),
    ('html[data-chat-night="1"] .c2-actionfloat,', 'html[data-chat-night="1"] body .c2-actionfloat,'),
    ('html[data-theme="dark"] .c2-actionfloat {', 'html[data-theme="dark"] body .c2-actionfloat {'),
    ('html[data-chat-night="1"] .c2-actionfloat .meta-action-btn,', 'html[data-chat-night="1"] body .c2-actionfloat .meta-action-btn,'),
    ('html[data-theme="dark"] .c2-actionfloat .meta-action-btn,', 'html[data-theme="dark"] body .c2-actionfloat .meta-action-btn,'),
    ('html[data-chat-night="1"] .c2-actionfloat .c2-multi-select,', 'html[data-chat-night="1"] body .c2-actionfloat .c2-multi-select,'),
    ('html[data-theme="dark"] .c2-actionfloat .c2-multi-select {', 'html[data-theme="dark"] body .c2-actionfloat .c2-multi-select {'),
    ('html[data-chat-night="1"] .c2-actionfloat .meta-action-btn:active,', 'html[data-chat-night="1"] body .c2-actionfloat .meta-action-btn:active,'),
    ('html[data-chat-night="1"] .c2-actionfloat .c2-multi-select:active {', 'html[data-chat-night="1"] body .c2-actionfloat .c2-multi-select:active {'),
]

for a, b in reps:
    print(t.count(a), a[:60])
    t = t.replace(a, b)

io.open(p, 'wb').write(t.encode('utf-8'))
print('DONE')
