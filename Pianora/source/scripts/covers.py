from pathlib import Path
from math import sin,cos,pi
def wheel(n,d):
    return ''.join(f'<path transform="rotate({360*i/n:.2f})" d="{d}"/>' for i in range(n))
def book(id,base,ink,d):
    Path('public/covers/'+id+'.svg').write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400">
<defs><linearGradient id="a" x2=".87" y2="1"><stop stop-color="#fff" stop-opacity=".14"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0b0b0b" stop-opacity=".24"/></linearGradient>
<filter id="grain"><feTurbulence baseFrequency=".65" numOctaves="3"/></filter></defs>
<rect width="300" height="400" fill="{base}"/><rect width="300" height="400" fill="url(#a)"/><rect width="300" height="400" filter="url(#grain)" opacity=".12"/>
<g fill="none" stroke="{ink}" stroke-width="1.45"><path d="M15 15H285V385H15Z M23 23H277V377H23Z"/><path opacity=".54" d="M9 0V400M11 0V400"/>
<g transform="translate(150 200)">{d}</g></g></svg>''')
dots=''.join(f'<circle cx="{i*79%224-112}" cy="{i*i*29%324-162}" r="{.6+i%4*.45}" fill="#ffe9ad" stroke="none"/>' for i in range(54))
book('star','#143f35','#f8d68f',dots+'<ellipse rx="86" ry="136" stroke-dasharray="2 6"/><circle r="71"/>'+wheel(16,'M0 -90 L4 -28 0 0 -4 -28Z')+'<g fill="#f9e6b5">'+wheel(4,'M0 -124 L8 -15 0 0 -8 -15Z')+'</g>'+wheel(8,'M0 -54L16 -16 0 0 -16 -16Z'))
waves=''.join(f'<path transform="translate(0 {i*7})" d="M-113 17C-5 -60 -17 91 113 3"/>' for i in range(5))
book('ode','#904734','#ffe0a4','<path fill="#ebbc77" d="M-38 0a38 38 0 0 1 76 0Z"/>'+''.join(f'<path transform="rotate({i*5})" d="M0 -47V-{(107+i%2*9) if abs(i)>8 else (146+i%2*12)}"/>' for i in range(-17,18))+waves+'<path d="M-97 74Q-58 101 0 104T97 74 M0 104V153M-56 66Q0 154 56 66M-32 71Q0 149 32 71"/><circle cy="144" r="6"/>')
book('bach','#172f50','#ecd6a3','<path d="M0 -163 113 0 0 163 -113 0Z M0 -148 104 0 0 148 -104 0Z"/>'+wheel(4,'M-82 -82H82V82H-82Z M0 -103Q91 -27 0 0Q-91 -27 0 -103Z')+wheel(12,'M0 -69Q44 -18 0 23Q-44 -18 0 -69Z')+'<circle r="72"/><circle r="14"/>')
petal='<g transform="translate(19 -59)">'+wheel(7,'M0 0 Q-33 -48 0 -47Q33 -48 0 0')+'<circle r="10" fill="#dba885"/></g>'
book('elise','#70232e','#fff1ce',petal+''.join(f'<path transform="translate({i*4} 0)" d="M-76 151C122 96 -113 47 17 -56 M-101 -3C-106 -104 -29 -153 54 -144"/>' for i in range(4))+'<path d="M11 95Q54 102 91 32Q32 29 11 95ZM-11 31Q-91 36 -92 -45Q-28 -21 -11 31ZM-66 -118Q114 -142 101 2Q76 148 -49 147"/><g transform="translate(57 57) scale(.42)">'+petal+'</g>')
book('minuet','#bbceb7','#3c6050','<path fill="#efe8cb" fill-opacity=".68" d="M-92 124V-53A92 92 0 0 1 92 -53V124Z"/><path d="M-101 133V-53A101 101 0 0 1 101 -53V133Z M0 -145V124 M-92 -53H92 M-92 28H92 M-52 -53V124M52 -53V124 M-92 -53A92 92 0 0 0 92 -53 M0 -53L65 -118 M0 -53L-65 -118 M-111 141H111M-74 149H74"/>'+''.join(f'<g transform="scale({sg} 1)"><path d="M8 111Q81 95 74 52C66 35 53 64 72 65 M8 111Q-8 49 39 70Q50 86 31 81Z M-2 -53Q-12 -94 38 -92Q52 -63 -2 -53Z"/></g>' for sg in (-1,1)))
