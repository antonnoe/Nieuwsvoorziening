import cairosvg
I='#1f1a18';M='#800000';W='#faf7f4';G='#2f6b3a';GR='#6f6660';Z='#e3d6c6';O='#e3c26b'
def r(x,y,w,h,f,rx=0,s=2):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}" stroke="{I}" stroke-width="{s}"/>'
def p(d,f='none',s=2,c=I):return f'<path d="{d}" fill="{f}" stroke="{c}" stroke-width="{s}" stroke-linejoin="round" stroke-linecap="round"/>'
def ci(x,y,q,f,s=2):return f'<circle cx="{x}" cy="{y}" r="{q}" fill="{f}" stroke="{I}" stroke-width="{s}"/>'
d='<rect width="904" height="200" fill="#e7dfd8"/>'
d+=''.join(p(f'M{x} 0 V150',s=1.5,c='#d6cabf') for x in range(40,904,72))
d+='<rect y="150" width="904" height="50" fill="#a89887"/>'+p('M0 150 H904')+p('M0 176 H904',s=1.5,c='#8d7e6f')
# lamp links
d+=r(96,150,64,10,GR,4)+p('M128 150 L116 96 L150 58',s=5,c=GR)+p('M132 38 L176 66 L158 88 L118 62 Z',G)
# kalender met een omcirkelde dag
d+=r(300,24,150,134,W,5)+r(300,24,150,32,M,5)
d+=''.join(r(x,14,8,20,GR,3) for x in(328,371,414))
for j in range(4):
    for i in range(6): d+=f'<rect x="{313+i*21.5}" y="{67+j*21}" width="14" height="12" rx="2" fill="{Z}"/>'
d+=f'<circle cx="406" cy="94" r="15" fill="none" stroke="{M}" stroke-width="4"/>'
# rekenmachine
d+=r(486,34,104,130,GR,8)+r(498,46,80,26,'#cfe0d2',3)
for j in range(3):
    for i in range(4): d+=r(498+i*21,82+j*24,16,16,[W,W,W,O][i] if j<2 else [W,W,W,M][i],3,1.5)
# enveloppen met venster en formulier met rode vinkjes
d+=r(640,18,112,146,W,3)
for j in range(4):
    y=36+j*27; d+=r(654,y,15,15,W,2)+p(f'M657 {y+7} l4 5 l8 -11',s=3,c=M if j<3 else 'none')+p(f'M680 {y+8} H736',s=4,c=Z)
d+='<g transform="rotate(-6 800 130)">'+r(724,92,150,76,'#f3ebe2',4)+p('M724 95 L799 136 L874 95')+r(742,130,46,22,'#dce6ee',2,1.5)+'</g>'
# pen en munten
d+='<g transform="rotate(20 470 176)">'+r(420,170,86,9,M,4)+p('M506 170 l14 4.5 l-14 4.5 Z',O)+'</g>'
for k in range(4): d+=f'<ellipse cx="612" cy="{168-k*8}" rx="20" ry="7" fill="{O}" stroke="{I}" stroke-width="2"/>'
s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 904 200">{d}</svg>'
open('belasting.svg','w').write(s);cairosvg.svg2png(bytestring=s.encode(),write_to='png/belasting.png',output_width=1808)
