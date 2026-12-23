# -*- coding: utf-8 -*-
"""解析 CSS，列出所有含 reply-indicator / reply-sep 的规则（含 @media 嵌套）。"""
import io, sys

path = r'D:\projects\ovo\css\bundle-v153.css'
css = io.open(path, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def rules(css):
    """返回 [(start, end, prelude, body, depth)]，prelude 为规则前导，body 为大括号内容。"""
    out = []
    i = 0
    n = len(css)
    stack = []  # [(prelude_start, prelude)]
    prelude_start = 0
    while i < n:
        c = css[i]
        if c == '{':
            pre = css[prelude_start:i]
            stack.append((prelude_start, pre))
            prelude_start = i + 1
        elif c == '}':
            if stack:
                ps, pre = stack.pop()
                sel = pre.strip()
                body = css[prelude_start:i]
                if not sel.startswith('@'):
                    out.append((ps, i + 1, sel, body, len(stack)))
                prelude_start = i + 1
        i += 1
    return out

rs = rules(css)
hits = [r for r in rs if 'reply-indicator' in r[2] or 'reply-sep' in r[2]]
print('total rules', len(rs), 'reply rules', len(hits))
for idx, r in enumerate(hits):
    pre = ' '.join(r[2].split())[:110]
    imp = '!important' in r[3]
    print(idx, 'depth=%d' % r[4], 'imp=%s' % imp, pre)
