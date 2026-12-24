import io, re
t = io.open(r'D:\projects\ovo\index.html', 'rb').read().decode('utf-8')
for k in ['信封投递', '摸鱼小记', '同心记账', '礼物柜', '心晴手帐', '朝夕心记', '消息统计', '日历']:
    i = t.find(k)
    s = t[i:i+1200]
    s = re.sub(r'<[^>]+>', '|', s)
    s = re.sub(r'\|+', ' | ', s)
    print('#####', k, i)
    print(s[:700])
    print()
