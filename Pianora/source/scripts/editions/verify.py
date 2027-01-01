"""Compare MusicXML per-hand attack sets against Mutopia's CC0 MIDI exports.
Reference hashes are from @tonejs/midi. Group by tick, sort MIDI numbers in
each group, then hash JSON.stringify(groups) as UTF-8. The Mutopia MIDIs
encode both endings once, and omit repeated material.
"""
import hashlib,json,xml.etree.ElementTree as E
from collections import defaultdict
from pathlib import Path
refs={
 'minuet':('437d667f715d154ba5aa549bbd6ff73445615598200d316e6c73e2df412ee18b','db89fee6c6701628f09d6d867fe1d04790ba08abfc941c076e7b13e60b65ac8c'),
 'elise':('bad3b8b21b5bdbfb75a25e5420a0de1b632f486ac46eb21ab1ca196954860387','db5b42ef7ef08affa414d7b0f5939266eb11a83febee2efb13bbc253e8762737')}
def groups(bar,staff):
    d=defaultdict(list)
    pos=last=0
    for n in bar:
        if n.tag=='backup':
            pos-=int(n.findtext('duration'))
        if n.tag!='note' or n.findtext('staff')!=str(staff):
            continue
        if n.find('chord') is None:
            last=pos
            pos+=int(n.findtext('duration',0))
        p=n.find('pitch')
        if p is not None:
            key=(last,len(d) if n.find('grace') is not None else 99)
            d[key].append((int(p.findtext('octave'))+1)*12+'C D EF G A B'.index(p.findtext('step'))+int(p.findtext('alter',0)))
    return [sorted(d[p]) for p in sorted(d)]
for k,expected in refs.items():
    score=Path(__file__).parents[2]/'public'/'scores'/(k+'.musicxml')
    bars=E.parse(score).findall('part/measure')
    for j,checksum in enumerate(expected,1):
        m=[groups(bar,j) for bar in bars]
        if k=='minuet':
            assert m[:16]==m[16:32] and m[32:48]==m[48:64]
            once=m[:16]+m[32:48]
        else:
            assert m[:8]==m[9:17] and m[18:31]==m[32:45]
            once=m[:9]+m[17:32]+m[45:]
        events=sum(once,[])
        assert hashlib.sha256(json.dumps(events,separators=(',',':')).encode()).hexdigest()==checksum
        print(k,j,len(events),'groups match reference')
