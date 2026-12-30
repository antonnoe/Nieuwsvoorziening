# Dagbanner 31 december (Saint-Sylvestre), 30-12-2026. Draaien vanuit de hoofdmap van de repo.
import cairosvg,math
I="#1f1a18";W="#faf7f4";OK="#e3c26b";G="#2f6b3a";M="#800000";ZA="#e3d6c6";HT="#7a532c";HL="#c9a27a"
H1="#eec9a5";H2="#d9a877";H3="#6b4327"
o=[]
def a(s):o.append(s)
def p(d,f="none",x=""):a(f'<path d="{d}" fill="{f}" {x}/>')
def c(x,y,r,f,e=""):a(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" {e}/>')
def e(x,y,rx,ry,f,ex=""):a(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{f}" {ex}/>')
def r(x,y,w,h,f,rx=0,ex=""):a(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}" {ex}/>')
def G0(t):a(f'<g transform="{t}">')
def G1():a('</g>')
NS='stroke="none"'
def L(d,k=I,w=2):p(d,"none",f'stroke="{k}" stroke-width="{w}"')
r(0,0,904,200,"#14213d",0,NS)
for x,y in[(24,20),(150,14),(268,60),(330,18),(560,24),(20,74),(236,16)]:c(x,y,1.3,W,NS)
# vuurwerk
def vuur(x,y,R,k,k2,n=14):
  for i in range(n):
    t=2*math.pi*i/n
    L(f"M{x+R*.32*math.cos(t):.1f} {y+R*.32*math.sin(t):.1f} L{x+R*math.cos(t):.1f} {y+R*math.sin(t):.1f}",k,2.4)
    c(round(x+R*1.14*math.cos(t),1),round(y+R*1.14*math.sin(t),1),2,k2,NS)
    t+=math.pi/n;c(round(x+R*.72*math.cos(t),1),round(y+R*.72*math.sin(t),1),1.7,k2,NS)
  c(x,y,3.4,W,NS)
L("M86 150 Q84 100 88 62","#8a7a55",1.4);L("M196 150 Q200 110 194 84","#8a7a55",1.4)
vuur(88,54,38,OK,W);vuur(194,74,27,"#e58a7a",OK,12);vuur(300,46,30,"#7fc0b5",W,12)
# heuvel en dorp in de sneeuw
p("M-6 150 Q120 122 250 142 T470 140 V206 H-6Z","#dfe6ee")
def huis(x,y,w,h,k,ramen):
  r(x,y,w,h,k);p(f"M{x-5} {y+1} L{x+w/2} {y-w*.42:.1f} L{x+w+5} {y+1}Z",W);r(x+w-13,y-w*.42+1,7,10,"#b5613c")
  for rx in ramen:r(x+rx,y+9,8,11,OK,1)
huis(26,132,46,38,"#c9a27a",(7,20,33));huis(84,124,40,44,"#b98a78",(6,24));huis(214,128,48,42,"#d8c4a4",(7,20,33));huis(276,134,42,36,"#b98a78",(7,25))
# kerktoren met klok, bijna middernacht
r(136,86,40,90,"#d5cbb9");p("M130 88 L156 42 L182 88Z","#4d5a78");c(156,40,2.6,OK);r(150,150,12,26,HT,5)
c(156,110,16,W);
for i in range(12):
  t=math.pi*i/6;L(f"M{156+12.5*math.sin(t):.1f} {110-12.5*math.cos(t):.1f} L{156+14*math.sin(t):.1f} {110-14*math.cos(t):.1f}",I,1.3)
L("M156 110 L153.8 102.300",M,3);L("M156 110 L150.700 99.800",I,2)
r(-6,172,470,34,W,0,NS)
for x,h in[(10,40),(200,34),(334,44),(352,34)]:p(f"M{x-11} 176 L{x} {176-h} L{x+11} 176Z","#2b5a3d");p(f"M{x-6} {176-h*.55:.0f} L{x} {176-h} L{x+6} {176-h*.55:.0f} Q{x} {176-h*.62:.0f} {x-6} {176-h*.55:.0f}Z",W)
# feestkamer rechts
r(384,-6,530,212,"#6b1f24",0);r(384,-6,530,212,"#7a2a2c",0,NS)
for x in range(410,904,34):L(f"M{x} 0 V150","#87383a",1.2)
r(384,150,530,56,"#8a5a34");L("M384 150 H910",I,2)
p("M384 -6 H424 Q418 80 396 150 H384Z",M);L("M396 0 Q394 80 388 148 M410 0 Q406 70 394 140","#5c0000",1.6)
# slinger met lampjes
L("M424 10 Q520 44 620 12 T904 14","#2f6b3a",5)
for i,(x,y) in enumerate([(452,18),(484,25),(520,27.5),(556,25),(590,19),(650,8),(690,5),(734,6),(790,12),(830,16),(872,17)]):c(x,y+4,3.6,[OK,"#e58a7a","#7fc0b5",W][i%4])
# maretak
L("M640 -2 V16",M,2.6)
for dx,dy,ro in[(-16,28,60),(16,28,-60),(-9,36,28),(9,36,-28),(0,38,0),(-20,20,85),(20,20,-85)]:e(640+dx,dy,4.6,11,"#5f8f4a",f'transform="rotate({ro} {640+dx} {dy})"')
for x,y in[(633,24),(646,23),(640,31)]:c(x,y,3.7,W)
p("M640 16 Q626 8 628 18 Q632 22 640 17 Q648 22 652 18 Q654 8 640 16Z",M)
# mensen die proosten
def mens(x,y,trui,huid,haar,arm,soort,s=1.0,hoed=None,dicht=False):
  G0(f"translate({x} {y}) scale({s})")
  p("M-23 0 Q-26 -40 -11 -49 H11 Q26 -40 23 0Z",trui)
  if soort=="lang":p("M-14 -62 Q-16 -84 0 -84 Q16 -84 14 -62 L15 -42 Q0 -36 -15 -42Z",haar)
  c(0,-62,12,huid)
  if soort=="kort":p("M-12.500 -62 Q-14 -77 0 -77 Q14 -77 12.500 -62 Q8 -70 0 -70 Q-8 -70 -12.500 -62Z",haar)
  if soort=="lang":p("M-12 -64 Q-9 -76 0 -76 Q9 -76 12 -64 Q2 -69 -12 -64Z",haar)
  if soort=="baard":p("M-12.500 -64 Q-14 -77 0 -77 Q14 -77 12.500 -64 Q8 -71 0 -71 Q-8 -71 -12.500 -64Z",haar);p("M-12 -60 Q-11 -46 0 -46 Q11 -46 12 -60 Q7 -55 0 -56 Q-7 -55 -12 -60Z",haar)
  d=2*arm
  for q in(-4.5,4.5):
    if dicht:L(f"M{q+d-2} -63 q2 -2.400 4 0",I,1.4)
    else:c(q+d,-63,1.5,I,NS)
  p(f"M{d-3.6} -56.500 q3.600 4.600 7.200 0Z",W if soort!="baard" else W,'stroke-width="1.2"')
  if hoed:p("M-9 -74 L1 -98 L10 -73 Q0 -78 -9 -74Z",hoed);c(1,-99,3,W);L("M-5 -83 L8 -79 M-2 -90 L5 -88",W,1.6)
  # arm met glas
  p(f"M{arm*12} -44 Q{arm*30} -46 {arm*35} -64 L{arm*28} -67 Q{arm*22} -52 {arm*8} -32Z",trui);c(arm*32,-67,4.4,huid)
  gx=arm*34;p(f"M{gx-5} -96 L{gx+5} -96 L{gx+3} -78 Q{gx} -75 {gx-3} -78Z","#f3e6b8");p(f"M{gx-4.400} -91 H{gx+4.400} L{gx+3} -78 Q{gx} -75 {gx-3} -78Z",OK,'stroke-width="1"');L(f"M{gx} -76 V-66 M{gx-4} -66 H{gx+4}",W,1.6)
  G1()
mens(470,176,G,H2,"#3a2a20",1,"baard",1.0)
mens(560,176,"#d9c08a",H1,"#a8562f",-1,"lang",1.0,hoed="#7fc0b5",dicht=True)
mens(712,176,"#3f6f8f",H3,I,1,"kort",1.0,hoed=OK)
c(806,99,7,"#d5d0ca")
mens(806,176,"#b9c7cf",H1,"#d5d0ca",-1,"kort",1.0,dicht=True)
for q in(-4.5,4.5):c(806+q-2,113,4,"none",'stroke-width="1.3"')
# sterretjes tussen de glazen
for x,y in[(515,72),(759,72)]:
  for i in range(8):
    t=math.pi*i/4;L(f"M{x+4*math.cos(t):.1f} {y+4*math.sin(t):.1f} L{x+9*math.cos(t):.1f} {y+9*math.sin(t):.1f}",OK,1.8)
# tafel
p("M400 160 H904 V206 H392Z",W);L("M400 160 H904",I,2);
for x in range(420,900,40):L(f"M{x} 172 q10 10 20 0 q10 10 20 0","#d9cfc4",1.4)
# oesters
e(470,160,38,7,"#b9c7cf")
for x,y in[(446,156),(462,153),(479,153),(495,156),(470,159)]:e(x,y,8.5,4.6,"#6f7f86");e(x,y-.6,5.6,2.7,"#efe8e1",'stroke-width="1"')
p("M466 149 l7 -7 l7 7Z","#f2d24b")
# champagne in koeler
G0("translate(640 164)");p("M-7 -34 L-5 -62 H7 L9 -34Z","#2b5a3d",'transform="rotate(10 0 -40)"');p("M1 -76 H9 L8 -58 H-1Z",OK);p("M-21 -34 H23 L18 0 H-16Z","#b9c7cf");L("M-21 -27 H22","#8fa0a9",1.8);c(-22,-24,4,"#b9c7cf");c(24,-24,4,"#b9c7cf")
for x in(-12,-3,13):p(f"M{x} -34 l5 -6 l6 5 l-3 4Z","#e8f1f5",'stroke-width="1.2"')
G1()
# buche en kaars
r(716,146,64,16,"#6b4327",8);e(778,154,5,8,"#e0b98a");c(778,154,2.6,"#6b4327",'stroke-width="1"');L("M726 150 h16 M746 154 h18 M730 158 h12","#9a6b43",1.6);p("M734 146 q6 -8 12 0Z","#5f8f4a");c(740,143,2.6,M)
for x in(596,866):r(x-4,134,8,28,M,1);p(f"M{x} 118 q6 8 0 14 q-6 -6 0 -14Z",OK)
# confetti
for i,(x,y) in enumerate([(430,50),(446,92),(505,46),(536,50),(596,58),(606,92),(664,70),(680,42),(748,38),(772,44),(842,60),(862,90),(886,44),(850,34),(676,100),(432,118)]):r(x,y,6,3.6,[OK,"#e58a7a","#7fc0b5",W][i%4],1,f'transform="rotate({i*37%90} {x} {y})" stroke="none"')
# raamkozijn tussen buiten en binnen
r(372,-6,12,212,HL);
s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 904 200"><g stroke="#1f1a18" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">'+"".join(o)+'</g></svg>'
open("public/illustraties/toerisme-dag-saint-sylvestre-fr.svg","w").write(s);cairosvg.svg2png(bytestring=s.encode(),write_to="public/illustraties/toerisme-dag-saint-sylvestre-fr.png",output_width=1808)
