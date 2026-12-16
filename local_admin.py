"""Private 8080 preview adapter. Cloudflare uses worker.js instead."""
import hashlib,json,hmac,re,secrets,sqlite3,time,uuid
from pathlib import Path
from contextlib import closing
from http.cookies import SimpleCookie
ROOT=Path(__file__).resolve().parent
STORE=ROOT.parent/'.news-private'
STORE.mkdir(exist_ok=True,mode=0o700)
MEDIA=STORE/'media'
MEDIA.mkdir(exist_ok=True)
def db():
    return sqlite3.connect(STORE/'studio.sqlite3',timeout=10)
with closing(db()) as con:con.executescript((ROOT/'schema.sql').read_text())

def session(h):
    cookies=SimpleCookie(h.headers.get('Cookie',''))
    value=cookies['studio'].value if 'studio' in cookies else ''
    return hashlib.sha256(value.encode()).hexdigest()
def authenticated(h):
    with closing(db()) as con:
        return con.execute('SELECT 1 FROM sessions WHERE id=? AND expires>?',(session(h),time.time())).fetchone() is not None

def handle(h):
    path=h.path.split('?')[0]
    post=h.command=='POST'
    def send(obj=None,status=200,kind='application/json',cookie=None):
        body=obj if isinstance(obj,bytes) else json.dumps(obj,ensure_ascii=False).encode()
        h.send_response(status)
        h.send_header('Content-Type',kind);h.send_header('Content-Length',str(len(body)))
        h.send_header('Cache-Control','private, no-store')
        h.send_header('X-Content-Type-Options','nosniff')
        if cookie is not None:
            attrs='; Secure; SameSite=None; Partitioned' if h.headers.get('X-Forwarded-Proto')=='https' or h.headers.get('Origin','').startswith('https:') else '; SameSite=Strict'
            h.send_header('Set-Cookie','studio='+cookie+'; HttpOnly; Path=/; Max-Age='+('28800' if cookie else '0')+attrs)
        h.end_headers();h.wfile.write(body)
    try:
        if post:
            size=int(h.headers.get('Content-Length',0))
            if h.headers.get('X-Studio')!='1' or h.headers.get('Sec-Fetch-Site')=='cross-site':return send({},403)
            if not 0<size<=12000000:return send({},413)
        if post and path=='/admin/login':
            if size>1024:return send({},400)
            password=json.loads(h.rfile.read(size))['password']
            if not hmac.compare_digest(password.encode(),(STORE/'admin-password.txt').read_bytes().strip()):return send({},401)
            token=secrets.token_hex(32)
            with closing(db()) as con,con:
                con.execute('DELETE FROM sessions WHERE expires<=?',(time.time(),))
                con.execute('INSERT INTO sessions VALUES(?,?)',(hashlib.sha256(token.encode()).hexdigest(),time.time()+28800))
            return send({},cookie=token)
        auth=authenticated(h)
        if not post and path in ('/admin','/admin/'):
            return send((ROOT/'admin'/('index.html' if auth else 'login.html')).read_bytes(),kind='text/html; charset=utf-8')
        if not auth:return send({},401)
        if path=='/admin/logout' and post:
            with closing(db()) as con,con:con.execute('DELETE FROM sessions WHERE id=?',(session(h),))
            return send({},cookie='')
        if path in ('/admin/app.js','/admin/panel.css'):
            js=path.endswith('.js')
            return send((ROOT/'admin'/('app.txt' if js else 'panel.css')).read_bytes(),kind=('application/javascript' if js else 'text/css')+'; charset=utf-8')
        if path=='/admin/list' and not post:
            with closing(db()) as con:
                return send([dict(json.loads(s),id=i,rev=r) for i,r,s in con.execute('SELECT id,rev,content FROM decks ORDER BY updated DESC')])
        if path=='/admin/upload' and post:
            kind=h.headers.get_content_type()
            if kind not in ['image/png','image/jpeg','image/webp']:return send({},415)
            key=str(uuid.uuid4())
            (MEDIA/key).write_bytes(h.rfile.read(size))
            return send(dict(id=key))
        if re.fullmatch('/admin/image/[a-f0-9-]{36}',path):
            img=(MEDIA/path.split('/')[-1]).read_bytes()
            return send(img,kind='image/png' if img.startswith(b'\x89PNG') else 'image/jpeg' if img.startswith(b'\xff\xd8') else 'image/webp')
        if post and path in ('/admin/save','/admin/delete'):
            data=json.loads(h.rfile.read(size));i=data['id'];r=data['rev']
            if not re.fullmatch('[a-f0-9-]{36}',i) or type(r)!=int:return send({},400)
            with closing(db()) as con,con:
                con.execute('BEGIN IMMEDIATE')
                prev=con.execute('SELECT rev,content FROM decks WHERE id=?',(i,)).fetchone()
                if (prev[0] if prev else 0)!=r:return send({},409)
                if path.endswith('delete'):
                    con.execute('DELETE FROM decks WHERE id=?',(i,))
                else:
                    if len(data['cards'])!=4 or size>180000:return send({},400)
                    con.execute('INSERT OR REPLACE INTO decks VALUES(?,?,?,?)',(i,r+1,json.dumps(data,ensure_ascii=False),time.time()))
                if prev:
                    old=json.loads(prev[1])
                    keys=set(old.get('outputs',[]))
                    if path.endswith('delete'):keys.update(l['src'] for c in old['cards'] for l in c['layers'] if l.get('src'))
                    for key in keys:
                        if re.fullmatch('[a-f0-9-]{36}',key) and not con.execute('SELECT 1 FROM decks WHERE instr(content,?)',(key,)).fetchone():(MEDIA/key).unlink(missing_ok=True)
            return send(dict(rev=r+1))
        return send({},404)
    except (ValueError,KeyError,TypeError,AttributeError):return send({},400)
    except FileNotFoundError:return send({},404)
