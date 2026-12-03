@echo off
chcp 65001 >nul
cd /d "%~dp0"
title POKEMON CHAMPIONS DOUBLES - Local Server

set "PY_CMD="
python -c "import http.server" >nul 2>&1
if not errorlevel 1 set "PY_CMD=python"
if not defined PY_CMD (
  py -3 -c "import http.server" >nul 2>&1
  if not errorlevel 1 set "PY_CMD=py -3"
)

if defined PY_CMD (
  %PY_CMD% -X utf8 -c "import functools,http.server,os,socketserver,sys,threading,webbrowser; sys.stdout.reconfigure(encoding='utf-8',errors='replace'); socketserver.ThreadingTCPServer.allow_reuse_address=True; socketserver.ThreadingTCPServer.daemon_threads=True; H=functools.partial(http.server.SimpleHTTPRequestHandler,directory=os.getcwd()); httpd=None; port=8765; exec('''for p in range(8765,8786):\n try:\n  httpd=socketserver.ThreadingTCPServer(('127.0.0.1',p),H);port=p;break\n except OSError:\n  pass'''); (httpd is None) and sys.exit('[ERROR] Ports 8765-8785 are all in use.'); url=f'http://127.0.0.1:{port}/index.html'; print('='*60); print(' POKEMON CHAMPIONS DOUBLES - \ub85c\uceec \uc11c\ubc84\uac00 \uc2e4\ud589 \uc911\uc785\ub2c8\ub2e4.'); print(' \uc8fc\uc18c:',url); print(' \uc885\ub8cc\ud558\ub824\uba74 \uc774 \ucc3d\uc744 \ub2eb\uac70\ub098 Ctrl+C \ub97c \ub204\ub974\uc138\uc694.'); print('='*60); sys.stdout.flush(); ('--no-browser' not in sys.argv) and threading.Timer(0.4,lambda:webbrowser.open(url)).start(); exec('''try:\n httpd.serve_forever()\nexcept KeyboardInterrupt:\n pass''')" %*
  if errorlevel 1 (
    echo.
    echo [ERROR] Server stopped unexpectedly.
    pause
  )
  exit /b
)

node -v >nul 2>&1
if not errorlevel 1 (
  node -e "const http=require('http'),fs=require('fs'),path=require('path'),cp=require('child_process');const mime={'.html':'text/html;charset=utf-8','.js':'application/javascript;charset=utf-8','.mjs':'application/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json;charset=utf-8','.wasm':'application/wasm','.txt':'text/plain;charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.onnx':'application/octet-stream'};const root=path.resolve(process.cwd());const srv=http.createServer((req,res)=>{let clean='/';try{clean=decodeURIComponent((req.url||'/').split('?')[0]);}catch(e){res.writeHead(400);return res.end('Bad Request');}const rel=clean==='/'?'index.html':clean.replace(/^\/+/, '');const fp=path.resolve(root,rel);if(fp!==root&&!fp.startsWith(root+path.sep)){res.writeHead(403);return res.end('Forbidden');}fs.readFile(fp,(e,d)=>{if(e){res.writeHead(404);return res.end('Not Found');}res.writeHead(200,{'Content-Type':mime[path.extname(fp).toLowerCase()]||'application/octet-stream'});res.end(d);});});let p=8765;srv.once('listening',()=>{const port=srv.address().port;const url='http://127.0.0.1:'+port+'/index.html';console.log('============================================================');console.log(' POKEMON CHAMPIONS DOUBLES - \ub85c\uceec \uc11c\ubc84\uac00 \uc2e4\ud589 \uc911\uc785\ub2c8\ub2e4.');console.log(' \uc8fc\uc18c:',url);console.log(' \uc885\ub8cc\ud558\ub824\uba74 \uc774 \ucc3d\uc744 \ub2eb\uac70\ub098 Ctrl+C \ub97c \ub204\ub974\uc138\uc694.');console.log('============================================================');if(!process.argv.includes('--no-browser'))cp.execFile('cmd.exe',['/c','start','',url],()=>{});});srv.on('error',e=>{if(e.code==='EADDRINUSE'&&p<8785){p++;srv.listen(p,'127.0.0.1');}else{console.error(e);process.exit(1);}});srv.listen(p,'127.0.0.1')" -- %*
  if errorlevel 1 (
    echo.
    echo [ERROR] Server stopped unexpectedly.
    pause
  )
  exit /b
)

echo [ERROR] Python 3 or Node.js is required to start the local server.
start "" "index.html"
pause
