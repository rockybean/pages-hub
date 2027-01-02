"""Build a local, single-file Pianora from the production output. No user files."""
from pathlib import Path
import base64,gzip,re,json,sys
root=Path('dist')
assets={}
for path in sorted(root.rglob('*')):
    if not path.is_file():continue
    name=path.relative_to(root).as_posix()
    if name.startswith('results/') or (name.endswith('.html') and name!='report.html'):continue
    ext=path.suffix
    mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.woff2':'font/woff2','.mp3':'audio/mpeg','.png':'image/png','.svg':'image/svg+xml','.musicxml':'application/xml','.json':'application/json','.html':'text/html'}.get(ext,'text/plain')
    data=path.read_bytes()
    if ext=='.js' and name.startswith('assets/'):
        txt=data.decode()
        txt=re.sub(r'__vite__mapDeps\(\[[0-9,]*\]\)','[]',txt)
        txt=re.sub(r'(["`\'])\./((?:index-|piano-)[\w.-]+\.js)\1',r'\1pianora/\2\1',txt)
        txt=re.sub(r'new URL\(`((?:worker-|pdf\.worker\.min-)[\w.-]+\.m?js)\x60,import.meta.url\)\.href',r'globalThis.pianoraAsset("assets/\1")',txt)
        data=txt.encode()
    zipped=ext not in ('.mp3','.png','.woff2')
    assets[name]=[mime,zipped,base64.b64encode(gzip.compress(data,5,mtime=0) if zipped else data).decode()]
html=(root/'index.html').read_text()
main=re.search(r'src="assets/([^"]+\.js)"',html.replace('="./assets/', '="assets/'))[1]
html=re.sub(r' *(?:<link [^>]+>|<script type="module".*?</script>)','',html).replace('src="./mark.svg"','id="mark"')
boot=r"""
<script type="application/json" id="bundle">__DATA__</script>
<script>
(async()=>{
 const node=document.getElementById('bundle'),pack=JSON.parse(node.textContent)
 node.remove()
 const urls=new Map(), imports={}
 const local=name=>{
   if(typeof name!=='string'||/^(data|blob):/.test(name))return name
   const u=new URL(name,location.href),prefix=new URL('.',location.href).href
   if(!u.href.startsWith(prefix))return name
   return urls.get(u.href.slice(prefix.length).split(/[?#]/)[0])||name
 }
 globalThis.pianoraAsset=local
 for(const name in pack){
   let [type,zipped,text]=pack[name]
   delete pack[name]
   const bytes=atob(text),a=new Uint8Array(bytes.length)
   for(let i=0;i<bytes.length;i++)a[i]=bytes.charCodeAt(i)
   let blob=new Blob([a],{type})
   if(zipped)blob=new Blob([await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()],{type})
   const url=URL.createObjectURL(blob)
   urls.set(name,url)
   if(name.startsWith('assets/')&&name.endsWith('.js'))imports['pianora/'+name.slice(7)]=url
   if(name==='mark.svg')document.getElementById('mark').src=url
 }
 const nativeFetch=window.fetch.bind(window)
 window.fetch=(u,options)=>nativeFetch(local(u),options)
 const set=Element.prototype.setAttribute
 Element.prototype.setAttribute=function(k,v){
   if(k==='src'||k==='href')v=local(v)
   return set.call(this,k,v)
 }
 for(const proto of [HTMLImageElement.prototype,HTMLMediaElement.prototype]){
   const d=Object.getOwnPropertyDescriptor(proto,'src')
   Object.defineProperty(proto,'src',{...d,set(v){d.set.call(this,local(v))}})
 }
 if(window.AudioWorklet){
   const add=AudioWorklet.prototype.addModule
   AudioWorklet.prototype.addModule=function(u,o){return add.call(this,local(u),o)}
 }
 if(window.MediaMetadata){
   const Metadata=window.MediaMetadata
   window.MediaMetadata=class extends Metadata{
     constructor(opts={}){super({...opts,artwork:opts.artwork?.map(x=>({...x,src:local(x.src)}))})}
   }
 }
 for(const [name,url] of urls)if(name.endsWith('.css')){
   const style=document.createElement('style')
   style.textContent=(await (await fetch(url)).text()).replace(/url\((\.\.?\/[^)]+)\)/g,(_,path)=>'url('+local(new URL('assets/'+path,document.baseURI).href)+')')
   document.head.append(style)
 }
 const map=document.createElement('script')
 map.type='importmap'
 map.textContent=JSON.stringify({imports})
 document.head.append(map)
 await import('pianora/__MAIN__')
})().catch(e=>{document.getElementById('root').textContent='无法打开本地琴房，请用新版浏览器打开。'+e.message})
</script>
"""
Path(sys.argv[1]).write_text(html.replace('</body>',boot.replace('__MAIN__',main).replace('__DATA__',json.dumps(assets,separators=(',',':')) )+'</body>'))
