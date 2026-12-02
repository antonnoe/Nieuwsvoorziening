# Agenda-beeld kerkconcert (02-12-2026): 1 beeld, binding fr, groep concert.
# Gebruik: python3 reeks_agenda_kerkconcert.py   (maakt SVG, json, PNG en overzichtsblad)
import sys, math, os, json, subprocess
sys.path.insert(0, "/home/claude/nieuwsvoorziening/scripts/illustraties")
from teken import *
OUT = "/home/claude/agenda-beelden/kerkconcert"
os.makedirs(OUT, exist_ok=True)
HOUT="#a8743f"; HOUT3="#7a532c"; GEEL="#f3e3b0"; STEEN="#d3c5b3"

def fl(x): return 900-.684*x      # vloerlijn zijmuur (links)
def tp(x): return .395*x          # plafondlijn zijmuur (links)
def bust(x,y,s=1,f=I): return c(x,y-92*s,21*s,f)+p(f"M{x-30*s} {y} q0 {-62*s} {30*s} {-68*s} q{30*s} {6*s} {30*s} {68*s} z",f)
def rug(x,y,s=1,f=I): return c(x,y-120*s,26*s,f)+p(f"M{x-48*s} {y} q0 {-80*s} {48*s} {-86*s} q{48*s} {6*s} {48*s} {86*s} z",f)
def kaars(x,y,s=1,col=W):
    return r(x-7*s,y-60*s,14*s,60*s,col,2)+p(f"M{x} {y-92*s} q{11*s} {16*s} 0 {28*s} q{-11*s} {-12*s} 0 {-28*s} z",OK)
def gloed(x,y,rx,ry,op=.25): return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{OK}" opacity="{op}" stroke="none"/>'
def spits(x,yb,w,h,f=GEEL):  # spitsboogvenster, onderkant yb, midden x
    return p(f"M{x-w/2} {yb} V{yb-h*.62} Q{x-w/2} {yb-h*.9} {x} {yb-h} Q{x+w/2} {yb-h*.9} {x+w/2} {yb-h*.62} V{yb} Z",f)

u=[]
# plafond met ribben
u+=[p("M0 0 H1600 L1220 159 H380 Z",ZA)]
for yr in (40,95,140):
    xl=yr/.395; u+=[lijn(f"M{xl:.0f} {yr} Q800 {yr-46} {1600-xl:.0f} {yr}",HT,5)]
u+=[lijn("M800 0 V159",HT,5)]
# achterwand
u+=[r(380,159,840,473,B)]
u+=[lijn(f"M380 {y} H1220","#e0d6ca",2) for y in range(211,632,52)]
# zijmuren
u+=[p("M0 0 L380 159 L380 632 L0 900 Z",L),p("M1600 0 L1220 159 L1220 632 L1600 900 Z",L)]
# vloer
u+=[p("M0 900 L380 632 H1220 L1600 900 Z","#d9cdbf")]
for xb in range(0,1601,200):
    xs=800+(xb-800)*.5257; u+=[lijn(f"M{xs:.0f} 632 L{xb} 900","#c9b8a8",2)]
for yv in (655,690,740,810):
    xl=380-(yv-632)*380/268; u+=[lijn(f"M{xl:.0f} {yv} H{1600-xl:.0f}","#c9b8a8",2)]
# zuilengalerij, links en gespiegeld rechts
PIL=[(56,36),(204,24),(308,14),(362,8)]
def zijde(sign):
    X=(lambda x: x) if sign==1 else (lambda x: 1600-x)
    o=[]
    for i in range(3):
        xa=PIL[i][0]+PIL[i][1]; xb=PIL[i+1][0]-PIL[i+1][1]
        fa,fb=fl(xa),fl(xb); sa=fa-.5*(fa-tp(xa)); sb=fb-.5*(fb-tp(xb)); xm=(xa+xb)/2
        ap=(sa+sb)/2-(xb-xa)*.85; w=xb-xa
        pa=(f"M{X(xa):.0f} {fa:.0f} L{X(xa):.0f} {sa:.0f} C{X(xa):.0f} {sa-(sa-ap)*.55:.0f} {X(xa+w*.38):.0f} {ap+(sa-ap)*.18:.0f} {X(xm):.0f} {ap:.0f} "
            f"C{X(xb-w*.38):.0f} {ap+(sb-ap)*.18:.0f} {X(xb):.0f} {sb-(sb-ap)*.55:.0f} {X(xb):.0f} {sb:.0f} L{X(xb):.0f} {fb:.0f} Z")
        o+=[p(pa,STEEN)]
        if i<2:  # glas-licht in het zijschip en bovenlicht
            ww=w*.34; o+=[spits(X(xm),sa+(fa-sa)*.1+0,ww,(fa-ap)*.55-40,GEEL)] if False else []
            hh=[150,92][i]; yb=[300,282][i]
            o+=[spits(X(xm),yb,[40,26][i],hh)]
    for cx,hw in PIL:
        f_=fl(cx); sp=f_-.5*(f_-tp(cx))
        o+=[r(X(cx)-hw*.3,tp(cx),hw*.6,sp-tp(cx),B),r(X(cx)-hw,sp,hw*2,f_-sp+6,B),r(X(cx)-hw-5,sp-10,hw*2+10,12,"#e0d6ca",2),r(X(cx)-hw-5,f_-4,hw*2+10,12,"#e0d6ca",2)]
    return o
u+=zijde(1)+zijde(-1)
# kandelaars op de twee voorste zuilen
for cx,hw in PIL[:2]:
    f_=fl(cx); sp=f_-.5*(f_-tp(cx)); y=sp+70; s=[.85,.6][PIL.index((cx,hw))]
    for sg in (1,-1):
        x=cx if sg==1 else 1600-cx
        u+=[gloed(x,y-40*s,70*s,70*s,.28),r(x-14*s,y,28*s,9,HT,2),kaars(x,y,s)]
# roosvenster
u+=[c(800,215,50,"#e0d6ca"),c(800,215,42,GEEL),*[lijn(f"M800 215 L{800+42*math.cos(a*math.pi/4):.0f} {215+42*math.sin(a*math.pi/4):.0f}",GR,3) for a in range(8)],
    *[c(round(800+27*math.cos((a+.5)*math.pi/4)),round(215+27*math.sin((a+.5)*math.pi/4)),9,ZA) for a in range(8)],c(800,215,10,OK)]
# smalle spitsvensters in de achterwand
u+=[spits(470,520,56,250),lijn("M470 290 V520",GR,3),spits(1130,520,56,250),lijn("M1130 290 V520",GR,3)]
# orgel
u+=[r(650,340,300,230,HOUT3),r(750,285,100,285,HOUT3),p("M744 285 L800 270 L856 285 Z",HOUT3),p("M650 340 L700 316 L750 340 Z",HOUT3),p("M850 340 L900 316 L950 340 Z",HOUT3),r(640,552,320,30,"#5e3f20",3)]
for x,t in zip((764,782,800,818,836),(312,300,292,300,312)):
    u+=[r(x-7,t,14,545-t,OK,7),r(x-5,t+170,10,16,I,3)]
for x,t in zip((672,690,708,726,744),(420,400,380,362,350)):
    u+=[r(x-7,t,14,545-t,OK,7),r(x-5,t+90,10,14,I,3),r(1600-x-7,t,14,545-t,OK,7),r(1600-x-5,t+90,10,14,I,3)]
# kroonluchter + gloed
u+=[gloed(800,100,320,100,.22),lijn("M800 0 V70",I,4),e(800,80,112,17,OK),e(800,106,64,10,OK),lijn("M700 88 L748 106 M900 88 L852 106",I,3)]
for k in range(-3,4):
    x=800+k*32; yy=80-17*math.sqrt(max(0,1-((x-800)/112)**2))+4
    u+=[kaars(round(x),round(yy),.42)]
# podium
u+=[p("M380 632 H1220 L1270 705 H330 Z","#e0d3c0"),r(330,705,940,30,HT)]
# vleugel + pianist
u+=[r(505,605,250,28,I,6),p("M505 605 Q480 620 510 633 L535 633 z",I),p("M520 605 L748 605 L752 520 Q640 526 570 548 Z",GR),lijn("M705 605 L698 560",I,5),
    r(525,633,12,46,I),r(635,633,12,46,I),r(728,633,12,46,I),r(742,598,18,10,W,2),r(772,652,56,14,HOUT3,3),lijn("M780 666 V690 M820 666 V690",HOUT3,5)]
u+=[bust(800,655,1.2,I),lijn("M780 600 L752 612",I,13)]
# violist + lessenaar
u+=[figuur(895,692,.95,I),'<ellipse cx="921" cy="578" rx="25" ry="12" transform="rotate(-25 921 578)" fill="#a8743f"/>',lijn("M904 606 L990 560",GR,4),lijn("M900 560 L930 580",I,12)]
u+=[lijn("M970 700 V612",HOUT3,5),lijn("M970 700 l-26 16 M970 700 l26 16",HOUT3,4),r(936,566,68,48,W,3),lijn("M946 580 h48 M946 592 h48",GR,2.5)]
# cellist met cello + lessenaar
u+=[r(1004,662,56,14,HOUT3,3),lijn("M1010 676 V696 M1054 676 V696",HOUT3,5),e(1072,625,36,54,HOUT),e(1072,625,10,18,I),lijn("M1074 572 L1086 498",HOUT3,9),lijn("M1002 640 L1082 650",GR,4),
    bust(1020,662,1.25,M),lijn("M1040 600 L1070 618",M,13)]
u+=[lijn("M1160 700 V616",HOUT3,5),lijn("M1160 700 l-26 16 M1160 700 l26 16",HOUT3,4),r(1126,570,68,48,W,3),lijn("M1136 584 h48 M1136 596 h48",GR,2.5)]
# middenpad (donkerrood loper)
u+=[p("M742 735 H858 L882 900 H718 Z",M)]
# publiek van achteren, rijen van ver naar dichtbij
rows=[(732,.58),(782,.76),(848,.98),(935,1.28)]
cols=[I,GR,I,"#3a3330",I,GR,I,"#3a3330",GR,I,I,GR,I,"#3a3330",I,GR,I,GR,M,I,GR,I,I,"#3a3330",GR]
leeg={(0,3),(1,6),(2,1),(2,8)}
n=0
for ri,(y,s) in enumerate(rows):
    xs=[]
    for k in range(5):
        dx=(150+114*k)*s; xs+=[800-dx,800+dx]
    for j,x in enumerate(xs):
        if (ri,j) in leeg: continue
        n+=1; u+=[rug(round(x),y,s,cols[(n*3+ri)%len(cols)])]
    for x in xs:
        u+=[r(round(x-56*s),round(y-60*s),round(112*s),round(110*s),ST,round(9*s)),lijn(f"M{x-40*s:.0f} {y-44*s:.0f} H{x+40*s:.0f}","#a89a88",2.5)]

svg_=svgo(*u,bg=W)
ID="toerisme-kerkconcert-fr"
open(f"{OUT}/{ID}.svg","w").write(svg_)
meta=[{"id":ID,"categorie":"toerisme","groep":"concert","naam":"Concert in een kerk","binding":"fr",
 "beschrijving":"Het schip van een kerk met stenen zuilen en spitsbogen, een orgel en een klein ensemble met vleugel en strijkers voor een publiek op rijen stoelen",
 "trefwoorden":["concert in een kerk","kerkconcert","concert d'orgue","orgelconcert","concert à l'église","requiem","gospel","chœur"]}]
json.dump(meta,open("/home/claude/agenda-beelden/kerkconcert.json","w"),ensure_ascii=False,indent=1)
if "--geen-render" not in sys.argv:
    subprocess.run(["node","/home/claude/agenda-beelden/render_kerkconcert.mjs"],check=True)
