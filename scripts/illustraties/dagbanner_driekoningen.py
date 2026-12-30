# Dagbanner 6 januari (Driekoningen), akkoord eigenaar 30-12-2026. Draaien vanuit de hoofdmap van de repo.
import cairosvg,sys
I="#1f1a18";W="#faf7f4";OK="#e3c26b";G="#2f6b3a";M="#800000";ZA="#e3d6c6";GR="#6f6660";HT="#7a532c";HL="#c9a27a";BL="#2a3f8f"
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
def ogen(x,y,d=3.2,dx=0,dicht=False):
  for s in(-1,1):
    if dicht:L(f"M{x+dx+s*d-1.6} {y} q1.6 1.8 3.2 0",I,1.2)
    else:c(x+dx+s*d,y,1.1,I,NS)
def gezicht(x,y,h,r_=9,dx=0,dicht=False):
  c(x,y,r_,h);ogen(x,y-.5,dx=dx,dicht=dicht);L(f"M{x+dx-2.4} {y+4} q2.4 2 4.8 0",I,1.1)
# lucht, sterren, heuvels
r(0,0,904,200,"#14213d",0,NS)
for x,y in[(30,24),(88,52),(150,20),(214,44),(268,18),(330,52),(590,22),(640,54),(706,18),(770,48),(826,20),(880,58),(120,84),(858,92),(560,60)]:c(x,y,1.4,W,NS)
p("M-6 128 Q90 84 200 116 T430 108 T660 112 T910 92 V206 H-6Z","#26365c",NS)
# dorp op de heuvel
for x,y,w,h,m in[(40,96,24,26,ZA),(66,88,20,34,"#d8c4a4"),(88,98,26,24,ZA),(116,94,20,28,"#d8c4a4")]:
  r(x,y,w,h,m);p(f"M{x-3} {y} L{x+w/2} {y-10} L{x+w+3} {y}Z","#b5613c");r(x+w/2-3,y+8,6,7,OK)
for x,h in[(150,44),(164,34),(20,40),(588,40),(894,36)]:
  p(f"M{x} {128-h} q9 {h*.55} 0 {h} q-9 -{h*.45} 0 -{h}Z","#1f4a2a")
p("M-6 140 Q220 128 452 134 T910 136 V206 H-6Z","#a98a5c")
for x,y in[(24,190),(160,192),(262,150),(610,150),(660,193),(720,152),(890,186),(330,193)]:L(f"M{x} {y} l-4 -8 M{x} {y} v-10 M{x} {y} l4 -8","#5f6f3a",1.6)
# stal
p("M352 158 V84 L452 38 L552 84 V158Z","#3a2f2a")
for x in(376,402,428,476,502,528):L(f"M{x} {90 if 376<x<528 else 92} V156","#544238",1.5)
e(452,120,56,40,"#e3c26b",NS+' opacity=".22"')
# os (links, kijkt naar kribbe) en ezel (rechts)
G0("translate(422 112)");e(-16,24,24,16,"#9a6b43");p("M-3 -6 q-14 -2 -15 -13 M17 -6 q14 -2 15 -13","none",'stroke="#e9dcc3" stroke-width="4"')
e(-8,1,7,4,"#9a6b43",'transform="rotate(18 -8 1)"');e(22,1,7,4,"#9a6b43",'transform="rotate(-18 22 1)"')
p("M-5 -6 Q7 -13 19 -6 L16 14 Q7 22 -2 14Z","#9a6b43");e(7,13,9,6.5,"#dcb591");c(4,12.5,1.1,I,NS);c(10,12.5,1.1,I,NS);c(1.5,1,1.4,I,NS);c(12.5,1,1.4,I,NS);G1()
G0("translate(478 115) scale(.88)");e(18,22,26,16,"#8a817b")
e(-6,-17,4,12,"#8a817b",'transform="rotate(-14 -6 -17)"');e(8,-17,4,12,"#8a817b",'transform="rotate(14 8 -17)"');e(-6,-16,1.6,8,"#d9b9a5",NS+' transform="rotate(-14 -6 -17)"');e(8,-16,1.6,8,"#d9b9a5",NS+' transform="rotate(14 8 -17)"')
p("M-9 -7 Q1 -14 11 -7 L8 13 Q1 20 -6 13Z","#8a817b");e(1,12,8,6,"#e6ddd4");c(-1.6,12,1,I,NS);c(3.6,12,1,I,NS);c(-4,-1,1.4,I,NS);c(6,-1,1.4,I,NS);p("M-3 -9 l4 8 l4 -8Z","#4d4540");G1()
# stro
p("M346 164 Q452 144 558 164 L566 178 H338Z",OK)
for x in range(352,556,17):L(f"M{x} 174 l7 -7","#a8743f",1.6)
# dak en balken
for x in(352,543):r(x,82,9,80,HT)
r(346,80,212,8,HT)
p("M336 88 L452 34 L568 88 L564 98 L452 47 L340 98Z",HL)
for x in(370,396,422):L(f"M{x} {72-(x-370)*.465:.1f} l3 11",HT,1.6);L(f"M{904-x} {72-(x-370)*.465:.1f} l-3 11",HT,1.6)
# ster
p("M452 2 L455.5 14 L467 9 L459.5 18.5 L472 22 L459.5 25.5 L467 35 L455.5 30 L452 42 L448.500 30 L437 35 L444.5 25.5 L432 22 L444.5 18.5 L437 9 L448.5 14Z",OK);c(452,22,4.5,W)
# Jozef
G0("translate(392 176)")
p("M-15 0 Q-17 -38 -7 -48 H7 Q17 -38 15 0Z","#8a5a34");p("M-15 0 Q-17 -38 -7 -48 L-2 -46 Q-7 -20 -6 0Z","#6b4327")
gezicht(0,-56,H2,9,dx=2);p("M-9 -57 Q-9 -66 0 -66 Q9 -66 9 -58 Q3 -63 -5 -61 Q-7 -58 -8 -54Z","#4a2f1f");p("M-8 -54 Q-6 -43 2 -43 Q9 -45 9 -55 Q6 -50 2 -51 Q-4 -50 -8 -54Z","#4a2f1f")
L("M19 2 V-62 q0 -7 -6 -5",HT,3);p("M4 -40 Q14 -36 20 -32 L18 -26 Q8 -28 2 -32Z","#8a5a34");c(19,-29,3.2,H2);G1()
# Maria (knielend)
G0("translate(507 178)")
p("M-14 0 Q-18 -28 -6 -40 H7 Q20 -26 21 0Z",BL);p("M-10 -2 Q-12 -24 -4 -36 L1 -36 Q-2 -18 -1 -2Z","#c94f4f")
p("M-11 -38 Q-15 -59 1 -60 Q15 -58 12 -36 Q2 -30 -11 -38Z",W);gezicht(-1,-47,H1,7.6,dx=-1.5,dicht=True)
p("M-4 -33 Q-14 -30 -19 -27 L-17 -22 Q-7 -22 3 -26Z",BL);c(-19,-25,3,H1);G1()
# kribbe met kind
L("M430 176 L472 154 M474 176 L432 154",HT,4.5)
p("M426 152 H478 L471 166 H433Z",HT);p("M428 152 q4 -7 9 -3 q6 -7 13 -2 q7 -6 13 0 q8 -5 13 5Z",OK)
p("M440 152 Q441 141 453 142 Q468 143 472 151 Q458 157 440 152Z",W);L("M449 142.500 q4 5 2 11 M458 143 q4 5 2 10","#bfb3a6",1.3)
c(440,145,6.4,H1);L("M436.500 145.500 q1.300 1.500 2.600 0 M441 145.500 q1.300 1.500 2.600 0",I,1.1);L("M438.600 148.600 q1.500 1.200 3 0",I,1);L("M439 139 q3 -2 3 1","#8a5a34",1.5)
# santon-basis
def lijf(kl,br=14,h=44):p(f"M-{br} 0 Q-{br+1} -{h*.6:.0f} -7 -{h} H7 Q{br+1} -{h*.6:.0f} {br} 0Z",kl)
def schort(k):p("M-8 -26 H8 L10 -1 H-10Z",k)
# visvrouw
G0("translate(62 180)");lijf("#3f6f8f");schort(W);p("M-7 -44 L0 -30 L7 -44Z",M);gezicht(0,-52,H1);p("M-10 -51 Q-11 -64 0 -64 Q11 -64 10 -51 Q7 -58 0 -58 Q-7 -58 -10 -51Z",W)
p("M6 -40 Q15 -34 14 -24 L9 -23 Q9 -31 2 -34Z","#3f6f8f");p("M-6 -40 Q-15 -34 -12 -24 L-7 -23 Q-8 -31 -2 -34Z","#3f6f8f")
for q in(-8,-1,6):p(f"M{q} -21 q5 -9 9 -4 l4 -4 v8 l-4 -2 q-4 4 -9 2Z","#b9c7cf")
p("M-15 -21 H17 L13 -9 H-11Z",HL);L("M-13 -15 H15","#8a5a34",1.4);G1()
# bakker
G0("translate(112 178)");lijf(W,15);r(-15,-20,30,4,M,1);gezicht(0,-53,H1,9.5);L("M-5 -48 q5 -3 10 0","#6b4327",2.4)
p("M-9 -58 Q-15 -70 -5 -70 Q0 -76 6 -70 Q15 -70 9 -58Z",W);G0("rotate(8 14 -28)")
for q in(8,14,20):r(q,-56,5,38,"#d69a4c",2.5);L(f"M{q+1} -48 l3 -3 M{q+1} -41 l3 -3",HT,1.1)
G1();p("M6 -30 H26 L23 -10 H9Z",HL);L("M7 -23 H25 M8 -16 H24","#8a5a34",1.3);c(7,-22,3.2,H1);G1()
# tamboerijnspeler
G0("translate(166 181)");lijf("#4a3d36");p("M-7 -44 H7 L9 -20 H-9Z",W);p("M-7 -44 L-3 -20 H-11Z",M);p("M7 -44 L3 -20 H11Z",M);gezicht(0,-52,H2);p("M-15 -58 Q0 -53 15 -58 Q8 -61 8 -61 Q7 -69 0 -69 Q-7 -69 -8 -61Z",I)
L("M1 -47 L-15 -39",HT,3);c(-11,-40,3,H2);r(4,-30,17,26,"#c9803a",2);L("M4 -26 H21 M4 -8 H21",M,2.4);L("M5 -25 l5 16 l5 -16 l5 16",W,1.2);L("M22 -38 L15 -30",HT,2.4);c(23,-39,3,H2);G1()
# schaap
def schaap(x,y,s=1,sp=1):
  G0(f"translate({x} {y}) scale({s*sp} {s})")
  for q in(-9,-3,6,11):r(q-1.5,-9,3.4,10,I,1)
  p("M-14 -12 q-5 -7 2 -10 q1 -7 8 -5 q5 -5 10 0 q8 -1 8 6 q5 5 -1 10 q-3 5 -9 2 q-5 3 -10 0 q-6 2 -8 -3Z",W);e(17,-21,6,5,"#4a3d36",'transform="rotate(28 17 -21)"');e(12,-24,3.6,2,"#4a3d36",'transform="rotate(-20 12 -24)"');c(18,-22,1,W,NS);G1()
schaap(218,190,.95);schaap(312,186,.85)
# herder
G0("translate(266 180)");lijf("#6b4f2f",19,48);gezicht(0,-57,H2,9.5,dx=2);p("M-7 -53 Q0 -44 8 -53 Q8 -46 1 -44 Q-6 -46 -7 -53Z",W);p("M-17 -62 Q0 -56 17 -62 Q9 -65 9 -65 Q8 -74 0 -74 Q-8 -74 -9 -65Z","#3a2f2a")
L("M23 4 V-66 q1 -9 9 -7 q6 3 1 8",HT,3);p("M7 -44 Q17 -38 23 -33 L21 -26 Q10 -30 3 -34Z","#6b4f2f");c(23,-30,3.2,H2);L("M-10 -10 q3 -5 6 0 M4 -14 q3 -5 6 0 M-4 -24 q3 -5 6 0","#8f7048",1.6);G1()
# kameel
G0("translate(839 180)")
K="#c4935a";p("M36 -48 Q46 -36 41 -20","none",f'stroke="{I}" stroke-width="2.4"')
a('<g transform="scale(-1 1)">')
for q in(-26,-15,24,34):p(f"M{q} -34 L{q+1} -2 h8 L{q+9} -34Z",K if q in(-26,34) else "#a87a45")
p("M-36 -34 Q-38 -56 -20 -58 Q-14 -76 0 -76 Q12 -76 17 -58 Q32 -56 42 -46 Q54 -52 54 -74 Q53 -84 62 -85 Q72 -86 80 -79 Q84 -74 78 -71 Q70 -70 66 -72 Q68 -48 52 -34 Q42 -26 30 -28 H-24 Q-34 -28 -36 -34Z",K)
G1();
a('<g transform="scale(-1 1)">');p("M58 -84 l-2 -8 l7 6Z",K);c(66,-79,1.4,I,NS);L("M74 -74 h6",I,1.2);L("M70 -85 L67 -72 M54 -70 L69 -76",M,2)
p("M-18 -60 Q0 -52 20 -58 L18 -34 H-16Z",M);L("M-16 -40 H18 M-17 -50 Q0 -44 19 -50",OK,2)
for q in(-13,-4,5,14):L(f"M{q} -34 v6",OK,2)
G1();G1()
# koningen, op weg naar de stal
def koning(x,y,mantel,kleed,huid,baard,gift,haar,s=1.0):
  G0(f"translate({x} {y}) scale({s})")
  p("M-13 0 Q-14 -34 -7 -52 H7 Q22 -34 27 0Z",mantel);p("M-13 0 Q-14 -34 -7 -52 H2 Q-2 -26 3 0Z",kleed);L("M3 -1 Q-2 -26 2 -50",OK,2.4);L("M-12 -4 H2",OK,2.4)
  p("M-9 -52 H9 L11 -44 Q0 -39 -11 -44Z",W);
  for q in(-6,0,6):c(q,-46.5,.9,I,NS)
  if haar:p("M-8 -64 Q-2 -72 9 -66 Q13 -56 10 -50 H2Z",haar)
  gezicht(-1,-60,huid,9.5,dx=-2)
  if baard:p("M-10 -58 Q-8 -45 -1 -46 Q9 -46 8.500 -60 Q5 -54 -2 -55.500 Q-7 -54 -10 -58Z",baard);L("M-5 -53 q2 1.500 4 0",I,1)
  p("M-11 -67 L-13 -80 L-6.500 -74 L-1 -83 L4.500 -74 L11 -80 L9 -67Z",OK);c(-1,-71,1.8,M,NS);c(-1,-84,1.8,W)
  p("M4 -44 Q-8 -40 -17 -34 L-15 -27 Q-3 -29 7 -34Z",mantel)
  if gift==1:r(-29,-40,15,11,OK,1.5);p("M-30 -40 Q-21.500 -49 -13 -40Z",OK);c(-21.5,-37,1.500,M,NS)
  if gift==2:p("M-28 -33 H-14 L-17 -26 H-25Z",OK);p("M-28 -34 Q-21 -46 -14 -34Z",OK);L("M-21 -43 q-4 -5 0 -9 q4 -4 0 -9","#d9d3cc",1.8)
  if gift==3:p("M-26 -28 Q-31 -37 -23 -41 V-47 H-17 V-41 Q-9 -37 -14 -28Z","#7fb0b5");c(-20,-49,2.600,OK)
  c(-15,-29,3.300,huid);G1()
koning(615,180,M,"#e8dcc4",H1,"#f1ede8",1,"#f1ede8",1.05)
koning(673,184,G,"#d9b36a",H2,"#5a3a22",2,"#5a3a22",1.05)
koning(731,181,"#5a3277","#f0a43a",H3,None,3,I,1.05)
s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 904 200"><g stroke="#1f1a18" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">'+"".join(o)+'</g></svg>'
open("public/illustraties/toerisme-dag-driekoningen-fr.svg","w").write(s);cairosvg.svg2png(bytestring=s.encode(),write_to="public/illustraties/toerisme-dag-driekoningen-fr.png",output_width=1808)
