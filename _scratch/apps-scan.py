import io, re
t = io.open(r'D:\projects\ovo\js\bundle-v165-src.js', 'rb').read().decode('utf-8')
keys = ['宠物', '商城', '记账', '日历', '朋友圈', '写信', '信封', '摸鱼', '地图', '抉择', '礼物', '手帐', '占卜', '统计', '手机']
for k in keys:
    idxs = [m.start() for m in re.finditer(k, t)]
    print(k, len(idxs), idxs[:6])
# app script section headers (js/apps/...)
for m in re.finditer(r'/\* =+ (?:js/apps/)?([a-zA-Z0-9\-]+)\.js', t):
    print('APP', m.group(1), m.start())
