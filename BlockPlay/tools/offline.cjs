// node BlockPlay/tools/offline.cjs <output.html>
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const read = file => fs.readFileSync(path.join(root,file))
const image = (file,type='webp') => 'data:image/'+type+';base64,'+read(file).toString('base64')
const illustrations = {}
for (const file of fs.readdirSync(path.join(root,'assets'))) {
  if (file.endsWith('.webp') && file!=='bear.webp') illustrations[path.parse(file).name]=image('assets/'+file)
}
const app = read('app.js').toString().replace(/^const picture = .*$/m,
  ()=>'const illustrations = '+JSON.stringify(illustrations)+'\nconst picture = file => illustrations[file]')
const music = read('music.js').toString().replace(/\.\/(music\/[a-z]+\.mp3)/g,
  (_,file)=>'data:audio/mpeg;base64,'+read(file).toString('base64'))
const html = read('index.html').toString()
  .replace(/<link rel="manifest".*?>/,'')
  .replace(/\.\/(icons\/house-\d+\.png)/g,(_,file)=>image(file,'png'))
  .replaceAll('./mark.svg',image('mark.svg','svg+xml'))
  .replace('./assets/bear.webp',image('assets/bear.webp'))
  .replace('href="./index.html"','href="#"')
  .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace('<link rel="stylesheet" href="./library.css">',()=>'<style>'+read('library.css')+'</style>')
  .replace(/<script defer .*<\/script>/g,'')
  .replace('</body>',()=>'<script>'+['models','catalog','play','solid','viewer','library'].map(k=>read(k+'.js')).join('\n')+'\n'+music+'\n'+app+'\n</script></body>')
fs.writeFileSync(process.argv[2],html,{flag:'wx'})
