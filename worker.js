import login from './admin/login.html'
import panel from './admin/index.html'
import css from './admin/panel.css'
import js from './admin/app.txt'
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'"}
function send(data,status=200,type='application/json',extra={}){
 return new Response(typeof data==='string'||data instanceof ReadableStream?data:JSON.stringify(data),{status,headers:{...headers,'Content-Type':type,...extra}})
}
async function hash(value){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
 return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('')
}
const cookie=(value,age)=>({ 'Set-Cookie':'__Host-news='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Strict' })
export default {
 async fetch(req,env){
 const u=new URL(req.url),p=u.pathname,method=req.method
 if(p!='/admin'&&!p.startsWith('/admin/')){
  if(p==='/')u.pathname='/index.html'
  return env.ASSETS.fetch(new Request(u,req))
 }
 try{
 const db=env.DB,post=method==='POST'
 if(method!=='GET'&&(!post||req.headers.get('X-Studio')!=='1'||(req.headers.has('Origin')&&req.headers.get('Origin')!==u.origin)))return send({},403)
 const now=Date.now(),sid=await hash((req.headers.get('Cookie')||'').match(/(?:^|; *)__Host-news=([a-f0-9-]+)/)?.[1]||'')
 if(p==='/admin/login'&&post){
  if(Number(req.headers.get('Content-Length'))>1024)return send({},413)
  const pass=(await req.json()).password
  const record=await db.prepare("SELECT value FROM settings WHERE id='key'").first()
  if(!record||typeof pass!=='string'||await hash(pass)!==record.value)return send({},401)
  const token=crypto.randomUUID()+crypto.randomUUID()
  await db.batch([db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),db.prepare('INSERT INTO sessions VALUES (?,?)').bind(await hash(token),now+28800000)])
  return send({},200,'application/json',cookie(token,28800))
 }
 const auth=await db.prepare('SELECT id FROM sessions WHERE id=? AND expires>?').bind(sid,now).first()
 if(!auth)return (p==='/admin'||p==='/admin/')&&!post?send(login,200,'text/html; charset=utf-8'):send({},401)
 if(p==='/admin/logout'&&post){await db.prepare('DELETE FROM sessions WHERE id=?').bind(sid).run();return send({},200,'application/json',cookie('',0))}
 if(p==='/admin'||p==='/admin/')return send(panel,200,'text/html; charset=utf-8')
 if(p==='/admin/app.js')return send(js,200,'application/javascript; charset=utf-8')
 if(p==='/admin/panel.css')return send(css,200,'text/css; charset=utf-8')
 if(p==='/admin/list'&&!post){
 const rows=await db.prepare('SELECT * FROM decks ORDER BY updated DESC').all()
 return send(rows.results.map(r=>({...JSON.parse(r.content),id:r.id,rev:r.rev})))
 }
 if(p==='/admin/upload'&&post){
 const type=req.headers.get('Content-Type')
 if(!['image/jpeg','image/png','image/webp'].includes(type))return send({},415)
 const bytes=await req.arrayBuffer()
 if(bytes.byteLength>12000000)return send({},413)
 const id=crypto.randomUUID()
 await env.MEDIA.put(id,bytes,{httpMetadata:{contentType:type}})
 return send({id})
 }
 const image=p.match(/^\/admin\/image\/([a-f0-9-]{36})$/)
 if(image&&!post){
 const obj=await env.MEDIA.get(image[1])
 return obj?send(obj.body,200,obj.httpMetadata.contentType):send({},404)
 }
 if(post&&['/admin/save','/admin/delete'].includes(p)){
 const item=await req.json(),{id,rev}=item
 if(!/^[a-f0-9-]{36}$/.test(id)||!Number.isInteger(rev))return send({},400)
 const prev=await db.prepare('SELECT * FROM decks WHERE id=?').bind(id).first()
 if((prev?.rev||0)!==rev)return send({},409)
 let q
 if(p==='/admin/delete'){
 if(!prev)return send({},404)
 q=db.prepare('DELETE FROM decks WHERE id=? AND rev=?').bind(id,rev)
 }else{
 const s=JSON.stringify(item)
 if(s.length>180000||item.cards?.length!==4)return send({},400)
 q=rev?db.prepare('UPDATE decks SET content=?,rev=rev+1,updated=? WHERE id=? AND rev=?').bind(s,now,id,rev):db.prepare('INSERT OR IGNORE INTO decks VALUES(?,1,?,?)').bind(id,s,now)
 }
 const result=await q.run()
 if(!result.meta.changes)return send({},409)
 if(prev){
 const old=JSON.parse(prev.content),files=old.outputs||[]
 if(p==='/admin/delete')for(const c of old.cards)for(const l of c.layers)if(l.src)files.push(l.src)
 if(files.length){
 const all=await db.prepare('SELECT content FROM decks').all()
 const remove=files.filter(f=>/^[a-f0-9-]{36}$/.test(f)&&!all.results.some(r=>r.content.includes(f)))
 if(remove.length)await env.MEDIA.delete([...new Set(remove)]).catch(()=>{})
 }
 }
 return send({rev:rev+1})
 }
 return send({},404)
 }catch(err){console.error(err.message);return send({},500)}
 }}
