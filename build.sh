#!/bin/sh
# 打包成一个独立网页：精灵图以 base64 内嵌，AI 全部在页面里运行
cd "$(dirname "$0")"
JS="src/1-util.js src/2a-audio.js src/2-core.js src/2b-ai.js src/2c-xi.js src/3-scenes.js src/4-render.js src/6-world2d.js src/6b-render2d.js src/7-world3d.js src/8-scenes2.js src/5-main.js"
mkdir -p dist test
cat src/0-head.html $JS src/9-tail.html > dist/page.tmp
cat src/0-head.html $JS test/bot.js src/9-tail.html > test/test.tmp
python3 - art/xiaoxi-64x96.png art/xi-atlas.png art/xi-atlas.json art/chi56.png dist/page.tmp test/test.tmp <<'PY'
import sys, base64, os
uri = lambda p: 'data:image/png;base64,' + base64.b64encode(open(p, 'rb').read()).decode()
sub = {'__XIAOXI_SPRITE__': uri(sys.argv[1]), '__XI_ATLAS__': uri(sys.argv[2]), '__XI_META__': open(sys.argv[3]).read().strip(), '__CHI56__': uri(sys.argv[4])}
for f in sys.argv[5:]:
    s = open(f, encoding='utf-8').read()
    for k, v in sub.items(): s = s.replace(k, v)
    open(f[:-4] + '.html', 'w', encoding='utf-8').write(s); os.remove(f)
PY
mv dist/page.html dist/yixian.html
ls -la dist/yixian.html
