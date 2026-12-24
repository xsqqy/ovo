import io
p = r'D:\projects\ovo\css\bundle-v161.css'
c = io.open(p, 'rb').read().decode('utf-8')
add = r'''

/* 7) 朋友圈标题：和返回键同一行、垂直居中（原来 absolute + bottom 偏移导致乱飞） */
#moments-container .mo-topbar .mo-title,
#moments-container .mo-title {
    position: static !important;
    left: auto !important;
    right: auto !important;
    top: auto !important;
    bottom: auto !important;
    transform: none !important;
    margin: 0 !important;
    height: 38px !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    justify-self: center !important;
    align-self: center !important;
    padding: 0 10px !important;
    line-height: 1 !important;
}
'''
if '朋友圈标题：和返回键同一行' not in c:
    c = c.rstrip('\n') + add
io.open(p, 'w', encoding='utf-8', newline='\n').write(c)
print(len(c))
