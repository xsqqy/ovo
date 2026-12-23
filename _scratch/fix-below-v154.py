# -*- coding: utf-8 -*-
import io
p = r'D:\projects\ovo\css\v154.css'
t = io.open(p, 'rb').read().decode('utf-8')
old = """body.reply-outside .message-content-wrapper > .reply-indicator.reply-below {
    align-self: stretch;
    width: var(--ri-width, auto);
    margin-top: 2px;
}"""
new = """body.reply-outside .message-content-wrapper > .reply-indicator.reply-below {
    /* 气泡下方的基础兜底：独立成块、贴气泡那一侧；所有值都可用 --ri-* 覆盖 */
    --ri-width: auto;
    --ri-bg: rgba(var(--primary-bg-rgb), .55);
    --ri-border: 1px solid rgba(43, 36, 49, .18);
    --ri-radius: 4px;
    --ri-padding: 6px 8px;
    --ri-margin: 3px 0 0 0;
    align-self: flex-start;
    max-width: 100%;
}
body.reply-outside .message-wrapper.sent .message-content-wrapper > .reply-indicator.reply-below {
    align-self: flex-end;
}
html[data-chat-night="1"] body.reply-outside .reply-indicator.reply-below {
    --ri-bg: rgba(255, 255, 255, .07);
    --ri-border: 1px solid rgba(255, 255, 255, .18);
}"""
assert t.count(old) == 1, t.count(old)
io.open(p, 'wb').write(t.replace(old, new).encode('utf-8'))
print('below mode base style updated')
