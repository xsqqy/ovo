import io, re

t = io.open(r'D:\projects\ovo\js\bundle-v160.js', 'rb').read().decode('utf-8').replace('\r\n', '\n')
css = io.open(r'D:\projects\ovo\css\bundle-v160.css', 'rb').read().decode('utf-8').replace('\r\n', '\n')

def show(kw, src, n=3, before=100, after=160):
    print('==========', kw, src.count(kw))
    for m in list(re.finditer(re.escape(kw), src))[:n]:
        i = m.start()
        print(' ', i, src[max(0, i - before):i + after].replace('\n', ' | '))

for kw in ['customIconSizes', 'iconSizePer', 'appIconSize', 'customIconColors', 'customNameSizes',
           'applyIconMetrics', 'icon-metrics']:
    show(kw, t, 2, 140, 200)

for kw in ['moments-header', 'moments-app-header', 'm-topbar', 'moments-nav', '朋友圈']:
    show(kw, t, 3, 120, 180)
    show(kw, css, 2, 100, 160)

for kw in ['补发', 'pendingMessages', 'lastActiveAt', 'resumeQueue', 'pendingReplyQueue',
           'scheduleReply', 'wakeReply', 'missedReply']:
    show(kw, t, 3, 140, 200)

for kw in ['字卡库', '运势占卜', '会话管理', '退出登录', 'collapse-panel', 'chat-tools']:
    show(kw, t, 3, 140, 200)
