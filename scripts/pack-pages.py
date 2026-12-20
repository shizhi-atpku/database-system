from pathlib import Path
import zipfile
r=Path(__file__).resolve().parents[1]
s=(r/'dist/server/index.js').read_text(encoding='utf8')
# 托管平台将非 API 请求转给静态文件服务。
s=s[:s.index('const assets=')]+'const assets={};\n'+s[s.index('const metadata='):]
s=s.replace("if(!path.startsWith('/api/'))return new Response('Not found',{status:404});","if(!path.startsWith('/api/'))return env.ASSETS.fetch(request);")
(r/'portable').mkdir(exist_ok=True)
with zipfile.ZipFile(r/'portable/cloudflare-pages.zip','w',zipfile.ZIP_DEFLATED) as pack:
    pack.writestr('_worker.js',s)
    for p in (r/'public').iterdir():
        if p.is_file():pack.write(r/'dist/server/admin.js' if p.name=='admin.js' else p,p.name)
    pack.writestr('_headers',"""/*
  Content-Security-Policy: default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Cache-Control: no-cache
""")
    pack.writestr('_routes.json','{"version":1,"include":["/api/*"],"exclude":[]}')
print('已构建 Cloudflare Pages 上传包')
