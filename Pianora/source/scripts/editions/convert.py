"""Convert the two pinned CC0 editions to expanded, numbered MusicXML."""
import re, pathlib,xml.etree.ElementTree as ET
from copy import deepcopy
folder=pathlib.Path(__file__).parent
def note(s,relative=None):
    k=re.match('[a-g]',s)[0]
    step='cdefgab'.index(k)
    diatonic=21+step if relative is None else relative+(step-relative+3)%7-3
    return diatonic+7*(s.count("'")-s.count(',')), int('is' in s)-int('es' in s)
def parse(s,relative=None):
    s=re.sub(r'\\(set .*? = #\(ly:make-moment -1/8\)|bar ""|ottava #. *|set Staff.ottavation = \\markup \{8\}|tupletSpan 8|partial 8|markup \{.*?\}|clef \w+|break)',' ',s)
    s=s.replace('!', '').replace('\\grace {','!').replace('\\tuplet 3/2 {','~').replace('\\appoggiatura','?').replace('\\grace','?')
    s=re.sub(r'\\(hideTupletNumber|posDynTxt|pp)','',s)
    s=re.sub(r'\\(mordent|prall)',lambda m:'%' if m[1]=='mordent' else '@',s)
    out=[]; grace=tuplet=0; dur=4; dot=False
    for match in re.finditer(r"[!?~}%@()]|(<[^>]+>|[a-gRr](?:is|es)?[,']*)(\d+)?(\.?)",s):
        tok,p,d,z=match[0],*match.groups()
        if tok in ('!','?'): grace=2 if tok=='!' else 1;continue
        if tok=='~': tuplet=1;continue
        if tok=='}': tuplet=grace=0;continue
        if tok in '%@()':out[-1][4]+=tok;continue
        if d:dur=int(d);dot=bool(z)
        pitches=[] if p.lower()=='r' else [note(x,relative) for x in p.strip('<>').split()]
        if relative!=None and pitches: relative=pitches[0][0]
        out.append([pitches,0 if grace else (144 if dot else 96)//dur*(2 if tuplet else 3)//3,dur,dot,'',tuplet])
        if grace==1:grace=0
    return out
def split(ns,spans):
    ns=ns.copy();out=[]
    for span in spans:
        bar=[]
        while span>0:
            n=ns.pop(0);span-=n[1];bar.append(n)
        assert span==0,(len(out),bar)
        out.append(bar)
    assert not ns,ns[:3]
    return out
def elise(staff):
    s=el.split('Staff = "'+staff+'"')[1].split('\\new')[0]
    first,second,tail=re.split(r'\\repeat volta 2 \{',s)[1:]+['']
    first,a=first.split('\\alternative')
    second,b=second.split('\\alternative')
    end1,end2=re.findall(r'\{ ([^{}]+?) \}',a)
    end3,end4=re.findall(r'\{ ([^{}]+?) \}',b)[:2]
    tail=b.split(end4,1)[1]
    start=split(parse(first),[12]+[36]*7)
    bridge=split(parse(second),[36]*13)
    ns=parse(tail.split(r'\bar')[0])
    print(staff,sum(n[1] for n in ns))
    return start+[parse(end1)]+start+[parse(end2)]+bridge+[parse(end3)]+bridge+[parse(end4)]+split(ns,[36]*((sum(n[1] for n in ns)-24)//36)+[24])
def minuet():
    rh=mi.split('voiceone =')[1].split('voicetwo')[0].split('volta" 2 {',1)[1].split('<<')[0]
    a=split(parse(rh.replace(r'\repeat "volta" 2 {','')+'g2.',35),[72]*32)
    a[-1][0][0]+=[note("d'"),note("b")]
    # multi-voice measures encoded separately, relative anchor is the bass
    lh=mi.split('voicetwo =')[1].split('%     <g b d>2 a4 |')[1].split('<<')[0]
    b=split(parse('g2 a4 '+lh.replace(r'\repeat "volta" 2 {',''),28),[72]*24)
    b[0][0][0]+=[note('b'),note("d'")]
    b+=list(map(parse,["b2 b4","c'2 c'4","b4 a g","d'2 r4","d2.","e4 g fis","g4 b, d","g4 d g,"]))
    return [p[:16]*2+p[16:]*2 for p in (a,b)]
el=(folder/'fur_Elise_WoO59.ly').read_text()
mi=(folder/'anna-magdalena-04.ly').read_text()
def pedal_map():
    dynamics=el.split('Dynamics = "pedalOne"')[1].split('>>')[0]
    blocks=[[]]
    for line in dynamics.splitlines():
        if 'volta' in line:blocks.append([])
        elif 'alternative' in line:blocks[-1].append('');blocks.append([])
        elif 'unfold' in line:blocks[-1].extend(['']*int(re.search(r'unfold (\d+)',line)[1]))
        elif re.search(r'\bs\d',line):blocks[-1].append(line)
    _,a,_,b,c=blocks
    assert len(a)==9 and len(b)==14 and len(c)==81
    return a+a+b+b+c
pedals=pedal_map()
def xml(id,hands):
    dance=id=='minuet'; length=72 if dance else 36
    root=ET.fromstring('<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"/></score-partwise>')
    def f(parent,k,t=None,**args):
        child=ET.SubElement(parent,k,args)
        if t!=None:child.text=str(t)
        return child
    def write(ns,staff,voice):
        accidentals={}
        prev=0;pos=0
        for i,(pitches,d,t,dot,orn,trip) in enumerate(ns):
            for j,p in enumerate(pitches or [None]):
                n=f(m,'note')
                if not d:f(n,'grace')
                if j:f(n,'chord')
                if p:
                    pitch=f(n,'pitch');f(pitch,'step','CDEFGAB'[p[0]%7])
                    if p[1]:f(pitch,'alter',p[1])
                    f(pitch,'octave',p[0]//7)
                else:f(n,'rest')
                if d:f(n,'duration',d)
                f(n,'voice',voice);f(n,'type',{2:'half',4:'quarter',8:'eighth',16:'16th',32:'32nd'}[t])
                if dot:f(n,'dot')
                if p and accidentals.get(p[0],int(dance and p[0]%7==3))!=p[1]:
                    f(n,'accidental',{-1:'flat',0:'natural',1:'sharp'}[p[1]])
                    accidentals[p[0]]=p[1]
                if trip:
                    tm=f(n,'time-modification');f(tm,'actual-notes',3);f(tm,'normal-notes',2)
                f(n,'staff',staff)
                if not j:
                    link=i+1<len(ns) and (pos+d)%(24 if dance else 12) and bool(pitches and ns[i+1][0]) and d
                    nxt=min(t,ns[i+1][2]) if link else 0
                    for z,q in enumerate([8,16,32],1):
                        if max(prev,nxt)>=q:f(n,'beam','continue' if min(prev,nxt)>=q else 'begin' if nxt>=q else 'end',number=str(z))
                    prev=nxt
                    if orn or (trip and i%3!=1):
                        nt=f(n,'notations')
                        if trip:f(nt,'tuplet',type='start' if i%3==0 else 'stop')
                        for x in orn:
                            if x in '%@':f(f(nt,'ornaments'),'mordent' if x=='%' else 'inverted-mordent')
                            else:f(nt,'slur',number=str(staff),type='start' if x=='(' else 'stop')
            pos+=d
        return pos
    assert len(hands[0])==len(hands[1])
    for bar,(u,l) in enumerate(zip(*hands),1):
        size=sum(x[1] for x in u)
        assert size==sum(x[1] for x in l) and size in (12,24,length),(bar,u,l)
        m=f(root.find('part'),'measure',number=str(bar),implicit='yes' if size!=length else 'no')
        if bar==1:
            a=f(m,'attributes');f(a,'divisions',24);f(f(a,'key'),'fifths',int(dance))
            time=f(a,'time');f(time,'beats',3);f(time,'beat-type',4 if dance else 8);f(a,'staves',2)
            for idx,sign in enumerate('GF',1):
                c=f(a,'clef',number=str(idx));f(c,'sign',sign);f(c,'line',idx+1 if idx==1 else 4)
        if not dance and bar in (1,101):
            f(f(f(f(m,'direction',placement='below'),'direction-type'),'dynamics'),'pp')
        if id=='elise' and bar in (23,25,37,39,54,55,56,57,74,76,118,120):
            c=f(f(m,'attributes'),'clef',number='2')
            treble=bar in (23,37,54,56,74,118)
            f(c,'sign','G' if treble else 'F');f(c,'line',2 if treble else 4)
        if id=='elise':
            for action,kind in [('On','start'),('Off','stop')]:
                if 'sustain'+action in pedals[bar-1]:
                    mark=f(m,'direction',placement='below')
                    f(f(mark,'direction-type'),'pedal',type=kind,line='no')
                    if action=='Off':f(mark,'offset',size-3)
                    f(mark,'staff',2)
        write(u,1,1)
        f(f(m,'backup'),'duration',size)
        extra={9:"r4 d'2",10:"r4 e'2",13:"r4 r fis"}.get((bar-1)%16+1) if dance and bar>32 else None
        if extra:
            write(parse(extra),2,2)
            f(f(m,'backup'),'duration',size)
        write(l,2,3 if extra else 2)
    f(f(m,'barline',location='right'),'bar-style','light-heavy')
    print(id,len(hands[0]),sum(int(n.text) for n in root.findall('.//measure/backup[1]/duration'))/24,len(root.findall('.//pitch')))
    ET.ElementTree(root).write(folder.parent.parent/'public'/'scores'/(id+'.musicxml'),encoding='utf-8',xml_declaration=True)
hands=[elise(s) for s in ('up','down')]
xml('elise',hands)
xml('minuet',minuet())
easy=deepcopy([p[:9] for p in hands])
easy[1]=list(map(parse,['r8','r4.','a,4.','e,4.','a,4.','r4.','a,4.','e,4.','a,4']))
xml('elise-study',easy)
