# Reeks agenda-beelden verenigingen 2 (02-12-2026): 22 beelden, binding nl, groep verenigingsleven.
# Gebruik: python3 reeks_agenda_verenigingen2.py   (maakt SVG, json, PNG en overzichtsblad)
import sys, math, os, json, subprocess
sys.path.insert(0, "/home/claude/nieuwsvoorziening/scripts/illustraties")
from teken import *
OUT = "/home/claude/agenda-beelden/verenigingen2"
os.makedirs(OUT, exist_ok=True)
A = {}; META = {}
NAVY="#14213d"; BLAUW="#2a3f8f"; ROOD="#d9442e"; ORANJE="#f0a43a"; HOUT="#a8743f"; HOUT2="#c8924a"; HOUT3="#7a532c"
ROZE="#d96a8a"; PAARS="#6b3a7a"; STAAL="#9aa3ab"; STAAL2="#6c757d"; LUCHT="#dcecf2"; NL_OR="#f26a21"
GLASK="#f3f6f7"; GEEL="#f3e3b0"

def vlak(c_): return r(0,0,1600,900,c_)
def bust(x,y,s=1,f=I):
    return c(x,y-92*s,21*s,f)+p(f"M{x-30*s} {y} q0 {-62*s} {30*s} {-68*s} q{30*s} {6*s} {30*s} {68*s} z",f)
def rug(x,y,s=1,f=I): return c(x,y-120*s,26*s,f)+p(f"M{x-48*s} {y} q0 {-80*s} {48*s} {-86*s} q{48*s} {6*s} {48*s} {86*s} z",f)
def draad(x1,x2,y,sag,n,cols,rad=14,wire=GR):
    u=lijn(f"M{x1} {y} Q{(x1+x2)/2} {y+2*sag} {x2} {y}",wire,4); out=""
    for i in range(n):
        t=(i+.5)/n; x=x1+(x2-x1)*t; yy=y+2*sag*t*(1-t)
        out+=c(round(x),round(yy+rad),rad,cols[i%len(cols)])
    return u+out
def lampions(x1,x2,y,sag,n,cols,rad=22):
    u=lijn(f"M{x1} {y} Q{(x1+x2)/2} {y+2*sag} {x2} {y}",GR,4); out=""
    for i in range(n):
        t=(i+.5)/n; x=x1+(x2-x1)*t; yy=y+2*sag*t*(1-t)
        out+=lijn(f"M{x:.0f} {yy:.0f} v8",GR,3)+e(round(x),round(yy+8+rad),rad*.85,rad,cols[i%len(cols)])+r(round(x-rad*.4),round(yy+6),rad*.8,8,I,2)
    return u+out
def glas(x,y,s=1,f="#9a3b2a"):
    return p(f"M{x-30*s} {y-90*s} h{60*s} q0 {60*s} {-30*s} {64*s} q{-30*s} {-4*s} {-30*s} {-64*s} z",GLASK)+p(f"M{x-27*s} {y-60*s} h{54*s} q0 {30*s} {-27*s} {32*s} q{-27*s} {-2*s} {-27*s} {-32*s} z",f)
def fles(x,y,col=G,s=1): return r(x-9*s,y-60*s,18*s,60*s,col,5)+r(x-5*s,y-84*s,10*s,28*s,col,3)
def bloem(x,y,R,pet,mid=OK,n=8):
    u="".join(e(round(x+R*.6*math.cos(2*math.pi*k/n)),round(y+R*.6*math.sin(2*math.pi*k/n)),R*.42,R*.28,pet) for k in range(n))
    return u+c(x,y,R*.3,mid)
def kozijnl(x,y,w=70,h=100,licht=False):
    return r(x,y,w,h,OK if licht else GR)+lijn(f"M{x+w/2} {y} v{h} M{x} {y+h/2} h{w}",ZA,3)+r(x-6,y+h,w+12,10,HT)
def luikpaar(x,y,w=70,h=100,col=G): return r(x-w*.45,y,w*.45,h,col)+r(x+w,y,w*.45,h,col)
def boom_plataan(x,yb,s=1):
    stam=r(x-22*s,yb-330*s,44*s,330*s,"#c9bfa8")
    vlek="".join(p(f"M{x+dx*s} {yb-dy*s} q14 -10 24 4 q-8 22 -26 10 z",HT) for dx,dy in [(-18,240),(0,160),(-14,90),(2,290),(-6,40)])
    kr=e(x,yb-390*s,230*s,150*s,GL)+e(x-120*s,yb-330*s,140*s,100*s,G)+e(x+130*s,yb-340*s,150*s,100*s,GL)
    return stam+vlek+kr
def kraamdak(x,y,w,c1,c2,h=70):
    n=8; sw=w/n
    out=r(x,y,w,h*.8,c1)+"".join(p(f"M{x+k*sw} {y} h{sw} v{h*.8} h{-sw} z",c2) for k in range(0,n,2))
    out+="".join(p(f"M{x+k*sw} {y+h*.8} h{sw} q{-sw/2} {h*.35} {-sw} 0 z",c2 if k%2==0 else c1) for k in range(n))
    return out
def tegelrij(y,col="#d3c5b3"): return tegels(y,160,col)
def bord(x,y,s=1): return e(x,y,36*s,10*s,GLASK)+e(x,y-1,22*s,6*s,"#e7dfd8")
def kaars(x,y,s=1,col=W):
    return r(x-7*s,y-60*s,14*s,60*s,col,2)+p(f"M{x} {y-92*s} q{11*s} {16*s} 0 {28*s} q{-11*s} {-12*s} 0 {-28*s} z",ORANJE)
def tafel(x,y,w,top=W,pot=HOUT3,h=140):
    return r(x,y,w,26,top,4)+r(x+24,y+26,26,h,pot)+r(x+w-50,y+26,26,h,pot)
def boule(x,y,s=1,col=STAAL2):
    return c(x,y,26*s,col)+c(round(x-8*s),round(y-8*s),7*s,GLASK)+lijn(f"M{x-20*s} {y} q{20*s} {10*s} {40*s} 0",I,3)
def kerstboom(x,y,s=1):
    out=r(x-14*s,y-30*s,28*s,40*s,HOUT3)
    for k,(w,h,yy) in enumerate([(150,130,y-20),(120,120,y-110),(90,110,y-190)]):
        out+=p(f"M{x-w*s} {yy*1} L{x} {yy-h*s} L{x+w*s} {yy} z",[G,GL,G][k])
    # versiering
    for dx,dy,col in [(-60,-40,ROOD),(50,-60,OK),(-20,-110,OK),(40,-150,ROOD),(-30,-190,ROOD),(70,-20,OK),(0,-70,W)]:
        out+=c(round(x+dx*s),round(y+dy*s),9*s,col)
    out+=c(x,round(y-290*s),12*s,OK)
    return out
def dennentak(x,y,L=200,ang=0,s=1,col=G):
    a=math.radians(ang); ex=x+L*math.cos(a); ey=y+L*math.sin(a)
    out=lijn(f"M{x} {y} L{ex:.0f} {ey:.0f}",HOUT3,6)
    for k in range(1,8):
        t=k/8; bx=x+(ex-x)*t; by=y+(ey-y)*t; n=-math.sin(a); m=math.cos(a)
        out+=lijn(f"M{bx:.0f} {by:.0f} l{n*34*s:.0f} {m*34*s:.0f} M{bx:.0f} {by:.0f} l{-n*34*s:.0f} {-m*34*s:.0f}",col,8)
    return out
def strik(x,y,s=1,col=M):
    return e(x-20*s,y,22*s,14*s,col)+e(x+20*s,y,22*s,14*s,col)+c(x,y,8*s,MD)+p(f"M{x-6*s} {y+6*s} l{-14*s} {40*s} l{14*s} {-10*s} z",col)+p(f"M{x+6*s} {y+6*s} l{14*s} {40*s} l{-14*s} {-10*s} z",col)
def cado(x,y,w,h,col,lint=OK):
    return r(x,y,w,h,col,3)+r(x+w/2-6,y,12,h,lint)+r(x,y+h/2-6,w,12,lint)+e(x+w/2-12,y-6,14,9,lint)+e(x+w/2+12,y-6,14,9,lint)
def arm(x,y,dx,dy,col=I,w=14): return lijn(f"M{x} {y} l{dx} {dy}",col,w)
def vlagNL(x,y,w,h):
    return r(x,y,w,h/3,ROOD)+r(x,y+h/3,w,h/3,W)+r(x,y+2*h/3,w,h/3,BLAUW)
def vlagFR(x,y,w,h):
    return r(x,y,w/3,h,BLAUW)+r(x+w/3,y,w/3,h,W)+r(x+2*w/3,y,w/3,h,ROOD)
def wielen(cx,cy,R,spaken=True):
    o=f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="{I}"/><circle cx="{cx}" cy="{cy}" r="{R*.55:.0f}" fill="{STAAL}"/>'
    if spaken: o+=lijn(f"M{cx-R*.55:.0f} {cy} h{R*1.1:.0f} M{cx} {cy-R*.55:.0f} v{R*1.1:.0f}",STAAL2,3)
    return o+c(cx,cy,R*.14,I)
def ring(cx,cy,R,col=I,w=6): return f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="none" stroke="{col}" stroke-width="{w}"/>'

def beeld(id_,naam,beschr,tw,*d,bg=W,groep="verenigingsleven",binding="nl"):
    A[id_]=svgo(*d,bg=bg); META[id_]=(naam,beschr,tw,groep,binding)

# ---------------- 1 bijpraatlunch
u=[vlak("#f1e3cc"),r(0,640,1600,260,"#d9cdbf"),tegels(640,160,"#c4b5a2")]
u+=[r(0,60,1600,580,"#e9dcc8")]
u+=[kozijnl(x,170,120,220,True) for x in (150,330,1130,1310)]
u+=[luikpaar(x,170,120,220) for x in (150,330,1130,1310)]
u+=[r(620,250,360,390,"#cfe0e6"),r(620,250,360,390,"none"),lijn("M800 250 V640 M620 440 H980",GR,5),r(600,235,400,24,HOUT3),r(600,640,400,14,HT)]
u+=[kraamdak(90,70,1420,M,W,110)]
u+=[lampions(180,1420,210,40,7,[OK,W,OK],16)]
u+=[boom_plataan(60,700,.45),boom_plataan(1560,700,.45)]
u+=[r(150,615,1300,26,W,4),p("M150 641 h1300 v140 h-1300 z","#efe6da"),*[lijn(f"M{190+k*100} 641 v140","#e7dfd8",3) for k in range(13)]]
u=[]+u[:0]+u  # (geen wijziging)
bx=[300,470,640,810,980,1150]; cols=[I,M,GR,BLAUW,I,GR]
# gasten achter de tafel, eerst figuren dan tafel
u2=[]
u2+=[bust(x,630,1.6,cc) for x,cc in zip(bx,cols)]
u2+=[r(150,615,1300,26,W,4),p("M150 641 h1300 v140 h-1300 z","#efe6da"),*[lijn(f"M{190+k*100} 641 v140","#e7dfd8",3) for k in range(13)]]
u2+=[r(480,606,150,10,M,3)]
u2+=[bord(x+60,614,.9) for x in bx]+[glas(x-50,622,.42,"#9a3b2a" if i%2 else "#d9b84a") for i,x in enumerate(bx)]
u2+=[fles(560,620,G,.8),fles(1060,620,G,.8),e(720,606,60,14,HOUT2),lijn("M690 604 l70 -14 M700 598 l60 -16",HOUT3,12)]
u2+=[rug(210,880,1.35,GR),rug(1380,880,1.4,I)]
beeld("toerisme-bijpraatlunch-nl","Bijpraatlunch","Een groepje aan een gedekte lunchtafel op een bistroterras, met borden, glazen en een mand brood",
 ["bijpraatlunch","lunch","verenigingslunch","déjeuner","restaurant","samen lunchen"],*(u+u2))

# ---------------- 2 jeu de boules
u=[vlak(LUCHT),p("M0 420 Q400 330 800 410 T1600 370 V900 H0 z","#a9b884")]
u+=[r(0,260,330,190,"#e3d6c6"),p("M0 260 h350 l-30 -60 h-320 z",M),kozijnl(60,300,70,90),kozijnl(200,300,70,90),r(1280,240,320,210,"#e9dcc8"),p("M1260 240 h360 v-60 h-340 z",BLAUW),kozijnl(1340,290,70,90),kozijnl(1470,290,70,90)]
u+=[r(0,450,1600,450,"#d9c9ae"),p("M0 450 H1600 V480 H0 z","#c9b896")]
u+=[boom_plataan(150,520,1.0),boom_plataan(1470,520,1.0),boom_plataan(830,470,.55)]
u+=[p("M60 560 H1540 L1640 820 H-40 z","#e3d6c6"),*[lijn(f"M{100+k*110} 575 L{-30+k*125} 810","#d3c0a6",3) for k in range(13)]]
u+=[lijn("M40 560 H1560",HOUT3,14),lijn("M-40 822 H1640",HOUT3,18)]
u+=[ring(780,780,64,"#b0956d",5),ring(780,780,40,"#b0956d",3)]
u+=[c(860,650,15,ROOD)]
u+=[boule(790,670,.8,STAAL2),boule(900,640,.8,STAAL),boule(830,622,.7,STAAL2),boule(770,610,.65,STAAL)]
u+=[figuur(1180,740,1.1,I),arm(1150,610,-70,60,I,16),boule(1070,672,.55,STAAL2)]
u+=[figuur(480,740,1.1,M),arm(510,600,70,40,M,16),figuur(350,690,.8,GR),figuur(1330,690,.8,BLAUW)]
u+=[boule(300,860,1.5,STAAL2),boule(480,880,1.5,STAAL),boule(1260,860,1.5,STAAL2),boule(1100,890,1.4,STAAL)]
u+=[e(800,870,34,18,ROOD),c(800,860,20,ROOD)]
u+=[lijn("M650 880 l0 -0",I,0)]
beeld("toerisme-jeu-de-boules-nl","Jeu de boules","Een boulesbaan met ballen en een rood cochonnet, spelers als silhouet en platanen langs het veld",
 ["jeu de boules","boules","pétanque","petanque","cochonnet","boulen","boulestoernooi"],*u)

# ---------------- 3 golf
u=[vlak("#dcecf2"),c(1350,120,60,OK),wolk(300,130),wolk(900,200,.8)]
u+=[p("M0 400 Q300 300 700 380 T1600 330 V900 H0 z","#a9b884"),p("M0 520 Q500 420 1000 500 T1600 460 V900 H0 z","#8aa064"),p("M0 680 Q500 600 1000 660 T1600 640 V900 H0 z","#7d9967")]
u+=[boom(140,520,.9,G),boom(300,500,.7,GL),boom(1450,480,.9,G),boom(1300,470,.7,GL)]
u+=[e(1100,640,200,48,"#8fb0bb"),e(1080,636,130,26,"#a8c4cd")]
u+=[e(420,720,200,38,"#e8dcc0"),e(420,716,150,22,"#efe6d0")]
u+=[e(820,660,300,80,"#b6cf8f"),e(820,654,230,56,"#c4dba0")]
u+=[lijn("M820 640 V380",HT,8),p("M828 380 l130 36 l-130 36 z",M),e(820,650,18,6,I),c(740,670,9,W)]
u+=[figuur(440,860,1.5,I),lijn("M470 690 q60 40 110 120",I,16),lijn("M520 745 l-70 70",STAAL2,7),e(446,818,18,8,STAAL2)]
u+=[figuur(1280,640,.7,M),lijn("M1300 560 l30 50",M,10)]
u+=[r(80,800,150,90,HOUT2,10),*[lijn(f"M{110+k*30} 800 v-80",STAAL2,6) for k in range(4)],c(150,800,8,I)]
u+=[lijn("M1500 800 l-20 -10",I,0)]
beeld("toerisme-golf-nl","Golf","Een golfer op de fairway, met een green, een rode vlag, een bunker en een vijver",
 ["golf","golfwedstrijd","golftoernooi","golfen","golfbaan","green"],*u)

# ---------------- 4 koor
u=[vlak("#efe6da"),r(0,700,1600,200,HOUT2),*[lijn(f"M0 {y} h1600",HOUT3,3) for y in (760,830)]]
u+=[kozijnl(200,100,0,0)]
for x in (260,620,980,1340): u+=[p(f"M{x} 500 V240 Q{x+100} 150 {x+200} 240 V500 z","#cfe0e6"),lijn(f"M{x+100} 190 V500 M{x} 360 H{x+200}",GR,4)]
u+=[p("M0 0 h160 v560 q-70 -40 -160 0 z",M),p("M1600 0 h-160 v560 q70 -40 160 0 z",M)]
cols=[I,GR,M,BLAUW]
for row,(ty,n,x0,st) in enumerate([(430,11,300,100),(550,12,250,100),(670,13,200,100)]):
    for k in range(n):
        x=x0+k*st+ (50 if row==0 else 0)
        u+=[bust(x,ty+10,1.0,cols[(k+row)%4]),r(x-20,ty-52,40,28,W,3)]
    u+=[r(x0-60,ty+10,n*st+40,60,HOUT2,4),r(x0-60,ty+10,n*st+40,10,HOUT3)]
u+=[figuur(800,890,1.5,I),lijn("M840 700 l60 -100",I,14),lijn("M900 600 l50 -60",W,6),lijn("M760 700 l-60 -80",I,14)]
for x in (360,1240):
    u+=[lijn(f"M{x} 880 V700",GR,8),p(f"M{x-60} 700 h120 l-10 -80 h-100 z",W),lijn(f"M{x-70} 880 h140",GR,8)]
beeld("toerisme-koor-nl","Koor","Een koor in rijen op een podium in een zaal, met een dirigent als silhouet en muziekstandaards",
 ["koor","chorale","zang","zangkoor","korenfestival","repetitie koor","zingen"],*u)

# ---------------- 5 kookatelier
u=[vlak("#f1e9de"),r(0,0,1600,640,"#efe6da"),*[lijn(f"M0 {y} h1600","#d9cdbf",3) for y in range(100,640,80)],*[lijn(f"M{x} 0 V640","#d9cdbf",3) for x in range(0,1600,80)],r(0,640,1600,260,"#c9b8a8")]
u+=[r(100,370,470,270,STAAL),r(100,370,470,40,STAAL2),*[e(x,372,52,13,I) for x in (190,290,390,490)],*[c(x,500,24,STAAL2) for x in (190,290,390,490)]]
u+=[p("M60 140 h550 l-70 150 h-410 z",STAAL2),r(240,70,230,76,STAAL)]
u+=[r(160,300,120,70,GR,6),r(150,292,140,16,STAAL2,6),r(330,320,110,50,STAAL,6),r(320,312,130,14,STAAL2,6)]
u+=[*[e(220+k*30,230-k*34,26,16,"#e7dfd8") for k in range(3)]]
u+=[lijn("M700 120 H1500",GR,8)]
for x,R in [(760,58),(900,50),(1040,62),(1190,50),(1330,58),(1440,44)]:
    u+=[lijn(f"M{x} 120 V150",GR,5),c(x,150+R,R,STAAL2),c(x,150+R,R-14,STAAL),lijn(f"M{x+R} {150+R} h46",I,10)]
u+=[r(700,400,460,26,HOUT3),*[r(720+k*70,300,50,100,[ROOD,OK,GLASK,"#c9b8a8"][k%4],6) for k in range(6)]]
u+=[bust(760,660,1.25,I),bust(1010,660,1.25,M),bust(1260,660,1.25,GR)]
u+=[e(760,478,30,10,W),r(732,484,56,14,W,4),e(1010,478,30,10,W),r(982,484,56,14,W,4),e(1260,478,30,10,W),r(1232,484,56,14,W,4)]
u+=[r(120,640,1360,50,HOUT2,6),r(120,690,1360,200,HOUT3),*[lijn(f"M{160+k*110} 690 v200",HOUT,3) for k in range(12)]]
u+=[r(240,606,180,24,HOUT,5),c(280,590,24,ROOD),c(330,592,20,ROOD),p("M352 580 q20 -30 50 -10 q-18 30 -50 10 z",G),e(400,600,40,10,OK)]
u+=[e(620,610,70,24,GLASK),e(620,604,56,16,ROOD),*[c(600+k*20,598,10,G) for k in range(3)]]
u+=[e(880,610,70,24,GLASK),e(880,604,56,16,OK)]
u+=[r(1000,600,200,20,HOUT2,5),r(1060,572,80,30,"#efe6da",8),lijn("M1020 560 l140 -16",HOUT3,12)]
u+=[e(1360,612,60,22,GLASK),*[c(1340+k*22,602,13,[ROOD,G,ORANJE][k%3]) for k in range(3)]]
beeld("toerisme-kookatelier-nl","Kookatelier","Een keuken met fornuis, pannen en een aanrecht waar silhouetten met koksmuts samen koken",
 ["kookatelier","samen koken","atelier cuisine","kookworkshop","kookles","koken","cuisine"],*u)

# ---------------- 6 kerststukjes maken
u=[vlak("#f1e3cc"),r(0,660,1600,240,"#c9b8a8"),r(0,610,1600,50,"#e3d6c6")]
u+=[kozijnl(150,100,260,340,True),p("M110 90 h40 v380 q-30 -60 -40 -10 z",M),p("M470 90 h-40 v380 q30 -60 40 -10 z",M)]
u+=[ring(1250,300,150,G,40),*[c(round(1250+150*math.cos(a/9*math.pi*2)),round(300+150*math.sin(a/9*math.pi*2)),22,GL) for a in range(9)],strik(1250,170,1.3,M),*[c(round(1250+150*math.cos(a)),round(300+150*math.sin(a)),8,ROOD) for a in (0.5,2.1,3.7,5.3)]]
u+=[bust(590,640,2.2,I),bust(1010,640,2.2,M),bust(1450,640,1.8,GR)]
u+=[r(250,600,1100,30,W,4),p("M250 630 h1100 v200 h-1100 z","#efe6da"),*[lijn(f"M{290+k*100} 630 v200","#e7dfd8",3) for k in range(11)]]
def stuk(x,y,s=1):
    o=e(x,y,120*s,26*s,HOUT3)+e(x,y-6*s,110*s,20*s,"#a8743f")
    for dx,dy,a in [(-90,-8,200),(90,-8,-20),(-50,-24,230),(50,-24,-50),(0,-30,270),(-20,-20,250),(30,-20,-70)]:
        o+=dennentak(round(x+dx*s*.4),round(y+dy*s),round(90*s),a,.7*s,[G,GL][abs(dx)%2])
    o+=kaars(x-30*s,y-22*s,.9*s,ROOD)+kaars(x+10*s,y-30*s,1.0*s,W)+kaars(x+48*s,y-22*s,.85*s,ROOD)
    o+=strik(x,y+6*s,.9*s,M)
    return o
u+=[stuk(380,600,.95),stuk(800,600,1.1),stuk(1220,600,.95)]
u+=[*[dennentak(110+k*30,880-k*18,230,-18-k*8,1.0,[G,GL][k%2]) for k in range(5)]]
u+=[lijn("M1420 760 q40 -60 80 -10 q30 40 70 -20",ROOD,8),r(1360,810,160,16,ROOD,4),c(1440,760,0,I)]
u+=[lijn("M1480 690 l40 40 M1520 690 l-40 40",STAAL2,6),c(1480,690,10,M),c(1520,690,10,M)]
beeld("toerisme-kerststukjes-maken-nl","Kerststukjes maken","Een werktafel met zelfgemaakte kerststukjes van dennengroen, kaarsen en rode linten, en een krans aan de muur",
 ["kerststukjes","kerststuk","kerststukjes maken","bloemschikken","workshop kerststuk","adventskrans","couronne de Noël","décoration de Noël"],*u)

# ---------------- 7 kerstdiner
u=[vlak("#f0dfc8"),r(0,680,1600,220,"#c8a67c"),*[lijn(f"M0 {y} h1600","#b4936a",3) for y in (740,810,870)]]
u+=[r(1130,110,330,420,"#14213d"),lijn("M1295 110 V530 M1130 320 H1460",GR,6),r(1110,100,370,20,HOUT3),*[c(1160+k*47,170+((k*53)%250),5,W) for k in range(7)]]
u+=[kerstboom(280,640,1.9)]
u+=[lijn("M0 100 Q400 220 800 100 T1600 100",G,22),*[c(100+k*150,150+(int(20*math.sin(k*1.1))),11,ROOD if k%2 else OK) for k in range(10)]]
u+=[bust(x,640,1.2,cc) for x,cc in [(520,I),(700,M),(880,GR),(1060,BLAUW),(1240,I)]]
u+=[r(380,620,1000,26,W,4),p("M380 646 h1000 v150 h-1000 z","#efe6da"),r(380,632,1000,16,M)]
u+=[*[kaars(x,630,1.6,W) for x in (640,800,960)],*[r(x-38,624,76,8,OK,3) for x in (640,800,960)]]
u+=[bord(x,626,1.0) for x in (480,560,720,880,1040,1120,1280)]+[glas(x,632,.42,"#9a3b2a" if k%2 else "#d9b84a") for k,x in enumerate((520,600,760,840,1000,1080,1240))]
u+=[fles(700,632,G,.9),fles(900,632,G,.9),e(800,612,70,16,GL),*[c(770+k*30,602,12,[ROOD,OK,ROOD][k]) for k in range(3)]]
u+=[rug(240,880,1.4,GR),rug(1420,880,1.4,I)]
beeld("toerisme-kerstdiner-nl","Kerstdiner","Een lange gedekte tafel met kaarsen en glazen, met een versierde kerstboom op de achtergrond",
 ["kerstdiner","kerstlunch","dîner de Noël","kerstmaaltijd","kerstetentje","réveillon","kerstdiner vereniging"],*u)

# ---------------- 8 nieuwjaarsreceptie
u=[vlak("#f1e9de"),r(0,700,1600,200,"#c9b8a8")]
u+=[r(440,80,720,440,"#14213d"),r(440,80,720,440,"none"),lijn("M800 80 V520 M440 300 H1160",GR,6),r(420,70,760,20,HOUT3),r(420,520,760,16,HOUT3)]
def vuur(x,y,R,col,n=12):
    o=""
    for k in range(n):
        a=2*math.pi*k/n; o+=lijn(f"M{x+R*.35*math.cos(a):.0f} {y+R*.35*math.sin(a):.0f} L{x+R*math.cos(a):.0f} {y+R*math.sin(a):.0f}",col,6)+c(round(x+R*math.cos(a)),round(y+R*math.sin(a)),7,col)
    return o
u+=[vuur(620,230,90,OK),vuur(860,190,110,ROOD),vuur(1020,330,80,W,10),vuur(700,400,60,ORANJE,10)]
u+=[draad(0,1600,90,70,22,[M,OK,W,G,BLAUW],12),draad(0,1600,190,60,20,[OK,M,G,W,BLAUW],12)]
u+=[*[lijn(f"M{x} 520 V{410+(x*7)%40}",GR,3) for x in (100,180,260)],c(100,380,36,ROOD),c(180,370,36,OK),c(260,390,36,BLAUW),*[lijn(f"M{x} 520 V{410+(x*7)%40}",GR,3) for x in (1340,1420,1500)],c(1340,380,36,OK),c(1420,370,36,M),c(1500,390,36,G)]
u+=[r(560,640,480,24,HOUT3,6),r(590,664,24,100,HOUT3),r(986,664,24,100,HOUT3),*[fles(x,640,G,1.1)+r(x-6,540,12,14,OK,2) for x in (640,800,960)],*[glas(x,640,.45,"#d9b84a") for x in (690,750,850,910)]]
xs=[250,440,1160,1350,1520]
for k,x in enumerate(xs):
    cc=[I,M,GR,BLAUW,I][k]
    u+=[figuur(x,880,1.35,cc),arm(x+30,880-150*1.35+20,50,-70,cc,16),glas(x+86,880-150*1.35-40,.4,"#d9b84a")]
u+=[figuur(700,880,1.2,M),arm(730,880-150*1.2+20,-30,-70,M,16),glas(692,880-150*1.2-40,.4,"#d9b84a"),figuur(900,880,1.2,I),arm(870,880-150*1.2+20,30,-70,I,16),glas(900,880-150*1.2-40,.4,"#d9b84a")]
beeld("toerisme-nieuwjaarsreceptie-nl","Nieuwjaarsreceptie","Silhouetten proosten met glazen onder slingers en ballonnen, met vuurwerk buiten het raam",
 ["nieuwjaarsreceptie","nieuwjaarsborrel","nieuwjaarsbijeenkomst","vœux","voeux","nieuwjaar","proosten","champagne"],*u)

# ---------------- 9 winterbarbecue
u=[vlak("#dfe6ea"),c(1300,140,50,"#f1e8c8"),p("M0 520 Q400 440 800 500 T1600 470 V900 H0 z","#eef2f3"),p("M0 640 Q500 570 1000 630 T1600 600 V900 H0 z","#f5f7f7"),r(0,760,1600,140,"#ffffff")]
def kaalboom(x,y,s=1):
    o=lijn(f"M{x} {y} V{y-260*s}",HOUT3,18*s)
    for dx,dy,ex,ey in [(0,-120,-100,-210),(0,-160,90,-240),(0,-220,-60,-320),(0,-240,60,-330),(0,-90,80,-150),(0,-190,-120,-250)]:
        o+=lijn(f"M{x} {y+dy*s} q{ex*s*.5:.0f} {(ey-dy)*s*.3:.0f} {ex*s:.0f} {ey*s:.0f}",HOUT3,8*s)
    return o
u+=[kaalboom(160,640,1.3),kaalboom(1450,620,1.4),kaalboom(420,560,.8),kaalboom(1180,540,.8)]
u+=[lijn("M0 700 h1600","#d9dfe3",3),*[c(x,y,4,W) for x,y in [(100,200),(300,320),(520,150),(760,260),(980,180),(1220,300),(1420,160),(1550,360),(650,420)]]]
u+=[lijn("M700 800 l-40 70 M900 800 l40 70 M800 800 v80",STAAL2,10),p("M690 650 q110 -150 220 0 z",I),p("M670 650 h260 q-20 140 -130 150 q-110 -10 -130 -150 z",STAAL2),r(690,640,220,16,I,4),c(800,610,16,I),lijn("M690 650 h220",STAAL,6)]
u+=[c(760,520,36,"#d9d4cf"),c(800,440,46,"#e5e0db"),c(850,350,56,"#d9d4cf"),c(900,240,62,"#e5e0db")]
u+=[r(1020,720,380,24,HOUT3,6),r(1050,744,24,120,HOUT3),r(1346,744,24,120,HOUT3),*[e(1080+k*60,708,30,12,"#a8582e") for k in range(5)],lijn("M1330 700 l60 -20 l8 14",STAAL2,8),e(1200,728,0,0,I)]
def muts(x,y,s,col,pomp):
    return p(f"M{x-28*s} {y-150*s-8*s} a{28*s} {26*s} 0 0 1 {56*s} 0 z",col)+r(x-30*s,y-150*s-10*s,60*s,12*s,pomp,3)+c(x,round(y-150*s-38*s),9*s,pomp)
def sjaal(x,y,s,col): return e(x,y-150*s+6*s,30*s,11*s,col)+r(x+8*s,y-150*s+6*s,16*s,60*s,col,3)
for x,s,cc,col,pomp in [(560,1.35,I,M,W),(1120,1.3,GR,BLAUW,OK),(380,1.1,BLAUW,OK,M),(1280,1.2,M,G,W),(1460,1.05,I,M,W)]:
    u+=[figuur(x,880 if s>1.1 else 860,s,cc),muts(x,880 if s>1.1 else 860,s,col,pomp),sjaal(x,880 if s>1.1 else 860,s,col)]
beeld("toerisme-winterbarbecue-nl","Winterbarbecue","Een rokende barbecue in de sneeuw, met gasten in muts en sjaal tussen kale bomen",
 ["winterbarbecue","winter-bbq","bbq","barbecue","winter bbq","barbecue vereniging","grillen"],*u)

# ---------------- 10 quizavond
u=[vlak("#efe6da"),r(0,690,1600,210,"#b8a48a")]
u+=[draad(0,1600,80,50,18,[OK,OK,W],12),lijn("M0 80 Q800 180 1600 80",GR,0)]
u+=[r(80,140,520,360,W,6),r(70,130,540,16,"#c9cdd1"),*[r(120+k*120,360-h,80,h,[M,BLAUW,G,OK][k%4],4) for k,h in enumerate((100,160,70,200))],lijn("M110 380 H570",I,5)]
u+=[r(1180,170,380,320,"#2f6b3a",8),r(1200,190,340,280,"#3d7a47",6),*[c(1260+k*70,330,22,[W,OK,ROOD][k%3]) for k in range(4)]]
u+=[r(560,620,220,90,HOUT3,6),figuur(670,620,1.25,M),lijn("M700 480 l50 40",M,16),r(780,560,12,60,I),e(786,552,14,18,I),e(660,590,50,0,I)]
u+=[p("M590 620 h160 v16 h-160 z",HOUT2),c(560,620,0,I)]
def kleintafel(x,y,s=1,paar=(I,M)):
    o=r(x-90*s,y,180*s,16*s,HOUT2,4)+r(x-8*s,y+16*s,16*s,100*s,HOUT3)+e(x,y+120*s,60*s,10*s,HOUT3)
    o+=bust(x-60*s,y-2,1.0*s,paar[0])+bust(x+60*s,y-2,1.0*s,paar[1])
    o+=r(x-90*s,y,180*s,16*s,HOUT2,4)
    o+=p(f"M{x-48*s} {y} h{40*s} l{8*s} {-14*s} h{-40*s} z",W)+p(f"M{x+10*s} {y} h{40*s} l{8*s} {-14*s} h{-40*s} z",W)+glas(x+4*s,y+0*s,.3*s,"#d9b84a")
    return o
u+=[kleintafel(1000,640,.8,(GR,BLAUW)),kleintafel(1320,660,.9,(I,M)),kleintafel(440,720,1.05,(M,I)),kleintafel(860,770,1.15,(BLAUW,GR)),kleintafel(1280,800,1.2,(GR,M)),kleintafel(160,830,1.3,(I,GR))]
beeld("toerisme-quizavond-nl","Quizavond","Een quizmaster achter een katheder met bel, en tafeltjes waar teams met antwoordbladen zitten",
 ["quiz","quizavond","pubquiz","verenigingsquiz","kwis","kwisavond","jeu-concours"],*u)
# bel op katheder (apart, groot)
A["toerisme-quizavond-nl"]=A["toerisme-quizavond-nl"].replace("</g></svg>",
 f'{p("M668 618 q0 -34 28 -34 q28 0 28 34 z",OK)}{r(660,616,72,8,HOUT3,3)}{c(696,578,6,I)}</g></svg>')

# ---------------- 11 cabrio
def cabrio(x,y,s,col,d=1):
    o=r(x-190*s,y-100*s,380*s,70*s,col,26*s)
    o+=p(f"M{x+80*d*s} {y-100*s} L{x+130*d*s} {y-100*s} Q{x+190*d*s} {y-96*s} {x+190*d*s} {y-60*s} V{y-100*s} z",col)
    o+=r(x-120*s,y-124*s,200*s,34*s,"#7a2a2a" if col!=M else "#2a3f8f",10*s)
    o+=bust(x-60*s,y-96*s,.78*s,I)+bust(x+10*s,y-96*s,.78*s,GR)
    o+=lijn(f"M{x+70*d*s} {y-100*s} L{x+50*d*s} {y-150*s}",I,6*s)
    o+=r(x-190*s,y-62*s,380*s,16*s,"#d9cdbf",8*s)
    o+=c(round(x+184*d*s),round(y-78*s),14*s,OK)+r(x-196*s,y-76*s,16*s,26*s,"#f3f6f7",4)
    o+=wielen(round(x-112*s),round(y-30*s),38*s)+wielen(round(x+112*s),round(y-30*s),38*s)
    return o
u=[vlak("#e2eef0"),c(1360,120,58,OK),wolk(300,140),p("M0 380 Q300 270 700 360 T1600 320 V900 H0 z","#a9b884"),p("M0 500 Q500 400 1000 480 T1600 440 V900 H0 z","#8aa064"),p("M0 620 H1600 V900 H0 z","#7d9967")]
u+=[*[boom_plataan(x,y,s) for x,y,s in [(130,640,.5),(300,600,.4),(1470,630,.55),(1300,580,.4),(160,820,.8)]]]
u+=[p("M450 900 L1250 900 C1190 800 1030 760 1010 690 C990 620 1150 610 1060 540 C990 490 790 500 760 470 L690 470 C720 520 930 530 980 570 C1030 610 880 640 880 700 C880 780 560 800 450 900 z","#bdb0a0"),lijn("M850 900 C820 820 960 790 930 720 C915 670 1010 650 960 600",W,6)]
u+=[cabrio(660,775,.95,M,1),cabrio(930,560,.5,BLAUW,-1)]
u+=[lijn(f"M{x} {y} q14 -16 28 0 q14 -16 28 0",I,4) for x,y in [(300,170),(420,120),(1100,150)]]
beeld("toerisme-cabriorit-nl","Cabriorit","Twee open cabrio's met opvarenden als silhouet op een bochtige landweg door de heuvels",
 ["cabriorit","toertocht","autorit","rallye","rit","autotocht","cabrio","uitstapje met de auto","balade en voiture"],*u)

# ---------------- 12 Koningsdag
u=[vlak("#fbe6cf"),r(0,640,1600,260,"#d9cdbf"),tegels(640,160,"#c4b5a2")]
u+=[r(0,180,520,460,"#e9dcc8"),r(1080,160,520,480,"#e3d6c6"),r(0,160,540,30,"#8a4a3a"),r(1060,140,560,30,"#8a4a3a")]
u+=[kozijnl(x,y,80,120,True) for x,y in [(60,260),(250,260),(60,450),(250,450),(1140,260),(1340,260),(1140,450),(1340,450)]]
u+=[draad(0,1600,110,80,26,[NL_OR,NL_OR,W,NL_OR,BLAUW],13,NL_OR),draad(0,1600,230,60,24,[NL_OR,W,NL_OR,ROOD],12,NL_OR)]
# grote vlag met wimpel
u+=[lijn("M800 640 V150",HT,10),c(800,142,10,OK),p("M810 120 L1180 150 L810 180 z",NL_OR),vlagNL(812,196,240,160)]
# ballonnen
for x,y,col in [(180,420,NL_OR),(250,360,NL_OR),(320,430,W),(230,500,NL_OR),(120,330,NL_OR),(1380,380,NL_OR),(1450,320,NL_OR),(1500,430,W),(1400,480,NL_OR)]:
    u+=[lijn(f"M{x} {y+44} q-6 120 {(-1 if x<800 else 1)*20} {640-y-44}",GR,3),e(x,y,40,48,col),p(f"M{x-6} {y+46} h12 l-6 12 z",col)]
# tafel
u+=[r(300,700,1000,26,W,4),p("M300 726 h1000 v120 h-1000 z",NL_OR),*[glas(x,706,.42,NL_OR) for x in (430,560,880,1010,1140)],*[e(x,692,24,8,W) for x in (700,800)]]
def hoedje(x,y,s,col=NL_OR): return r(x-30*s,y-152*s,60*s,26*s,col,6*s)+e(x,y-150*s,46*s,10*s,col)
for x,s,cc in [(500,1.25,I),(700,1.3,GR),(930,1.3,BLAUW),(1110,1.25,M),(200,1.3,I),(1480,1.3,GR)]:
    yb=700 if 300<x<1300 else 880
    u+=[bust(x,yb,s*1.1,cc),r(x-32*s*1.1,yb-128*s*1.1,64*s*1.1,28*s*1.1,NL_OR,6),e(x,yb-126*s*1.1,48*s*1.1,10*s*1.1,NL_OR)] if 300<x<1300 else [figuur(x,yb,s,cc),hoedje(x,yb,s),e(x,yb-150*s+6*s,30*s,11*s,NL_OR)]
beeld("toerisme-koningsdag-nl","Koningsdag","Een straat vol oranje, met vlaggetjes, ballonnen, een Nederlandse vlag met oranje wimpel en gasten met oranje hoedjes",
 ["koningsdag","koningsnacht","oranje","koningsdagfeest","oranjefeest","koningsdag vereniging","fête du roi","Nederlandse vlag"],*u)

# ---------------- 13 Sinterklaas stoomboot
def schimmel(x,y,s=1):
    o=""
    for dx in (-80,-45,50,85): o+=r(x+dx*s-9*s,y+20*s,18*s,110*s,W,6*s)+r(x+dx*s-10*s,y+120*s,20*s,14*s,I,3)
    o+=e(x,y,118*s,54*s,W)
    o+=p(f"M{x+70*s} {y-34*s} L{x+120*s} {y-135*s} L{x+168*s} {y-120*s} L{x+130*s} {y+14*s} z",W)
    o+=p(f"M{x+118*s} {y-136*s} q{44*s} {-32*s} {96*s} {10*s} l{-16*s} {44*s} q{-52*s} {10*s} {-86*s} {-6*s} z",W)
    o+=p(f"M{x+130*s} {y-134*s} l{6*s} {-30*s} l{16*s} {26*s} z",W)+c(round(x+176*s),round(y-110*s),5*s,I)
    o+=lijn(f"M{x+118*s} {y-132*s} q{-26*s} {40*s} {-4*s} {104*s}",GR,10*s)
    o+=p(f"M{x-112*s} {y-12*s} q{-50*s} {40*s} {-30*s} {110*s} q{20*s} {-50*s} {44*s} {-60*s} z",GR)
    # leeg zadel
    o+=r(x-58*s,y-62*s,116*s,30*s,M,8*s)+r(x-38*s,y-84*s,76*s,30*s,HOUT3,12*s)+lijn(f"M{x+60*s} {y-40*s} q{10*s} {40*s} 0 {70*s}",HT,5)
    return o
u=[vlak("#e2eef0"),c(1400,110,56,OK),wolk(380,120,.9),r(0,420,1600,280,"#8fb0bb"),*[lijn(f"M{x} {y} h{w}","#c9dde3",6) for x,y,w in [(80,520,180),(700,560,240),(1000,470,160),(1250,600,200)]]]
u+=[r(0,690,1600,210,"#bfb4a8"),r(0,676,1600,26,"#9d9186"),*[lijn(f"M{x} 702 v198","#a89a88",3) for x in range(80,1600,200)]]
# stoomboot
u+=[p("M60 440 H900 l-70 110 H130 z",NAVY),r(60,430,840,14,M),*[c(130+k*90,490,13,GLASK) for k in range(8)]]
u+=[r(180,350,540,86,W,4),*[r(210+k*80,372,46,34,"#cfe0e6",3) for k in range(6)],r(300,290,300,64,W,4),*[r(325+k*70,306,42,30,"#cfe0e6",3) for k in range(4)]]
u+=[r(740,230,86,210,M),r(736,230,94,26,I),r(736,320,94,18,I),r(500,150,0,0,I),lijn("M330 290 V140",HOUT3,8),p("M338 140 h60 l-12 18 l12 18 h-60 z",M),lijn("M330 150 L90 390 M330 150 L700 390",GR,3)]
u+=[c(790,190,30,"#d3ccc4"),c(840,140,38,"#e3ddd5"),c(900,80,46,"#d3ccc4"),c(980,40,50,"#e3ddd5")]
u+=[lijn("M110 420 H890",I,5),*[lijn(f"M{x} 420 v-34",I,5) for x in range(110,900,60)],lijn("M110 386 H890",I,4)]
# de staf tegen de reling
u+=[lijn("M570 428 L600 310 q10 -50 -30 -70 q-40 -14 -50 24",OK,14),lijn("M570 428 L600 310 q10 -50 -30 -70 q-40 -14 -50 24","none",0)]
# loper en boot-plank
u+=[p("M900 540 L1010 690 H1110 L960 540 z",HOUT3),p("M1010 690 H1600 V720 H1030 z",M)]
u+=[schimmel(1240,540,1.05)]
u+=[cado(900,690,100,86,M),cado(1010,720,120,100,BLAUW,W),cado(1130,770,90,80,G),cado(1300,730,110,95,OK,M),cado(1430,775,95,85,ROOD,W),cado(1500,700,80,70,PAARS)]
u+=[r(330,692,34,30,I),r(740,692,34,30,I),*[c(x,718,0,I) for x in (0,)]]
beeld("toerisme-sinterklaas-stoomboot-nl","Aankomst van de stoomboot","Een stoomboot aan de kade met een schimmel met leeg zadel, een gouden staf tegen de reling en cadeaus op de kade",
 ["sinterklaas","sinterklaasfeest","intocht","intocht sinterklaas","stoomboot","pakjesboot","aankomst stoomboot","sinterklaasintocht","saint-nicolas"],*u)

# ---------------- 14 pakjesavond
u=[vlak("#f1e3cc"),r(0,700,1600,200,"#c8a67c"),*[lijn(f"M0 {y} h1600","#b4936a",3) for y in (760,830)]]
u+=[r(120,100,260,380,"#14213d"),r(120,100,260,380,"none"),lijn("M250 100 V480 M120 290 H380",GR,6),r(100,90,300,20,HOUT3),r(100,480,300,16,HOUT3),*[c(150+k*40,150+((k*67)%260),5,W) for k in range(6)]]
u+=[r(560,140,560,560,"#c9a79a"),*[lijn(f"M560 {y} h560","#a97c6e",3) for y in range(190,700,50)],*[lijn(f"M{x} {y} v50","#a97c6e",3) for y in range(140,700,100) for x in (630,770,910,1050)],r(520,130,640,46,HOUT3,6),r(520,126,640,14,HOUT2,4)]
u+=[p("M660 700 V420 Q660 340 840 340 Q1020 340 1020 420 V700 z",I)]
u+=[p("M720 700 Q690 600 760 560 Q750 620 800 520 Q830 600 860 520 Q900 600 930 560 Q990 620 960 700 z",ROOD),p("M770 700 Q760 640 810 600 Q830 650 850 610 Q900 660 880 700 z",ORANJE),p("M810 700 Q810 660 840 640 Q860 670 870 700 z",OK)]
u+=[kaars(620,126,1.2,W),kaars(1060,126,1.2,ROOD),r(780,70,60,56,GR,6),e(810,70,40,12,GR)]
u+=[e(840,810,420,50,M),e(840,806,360,38,"#a82a2a")]
# schoen met wortel (klomp)
u+=[p("M560 800 q-10 -60 60 -70 q50 -4 70 30 q40 6 60 -4 v50 q-60 40 -190 -6 z",HOUT2),p("M690 760 q40 6 60 -4 v50 q-30 20 -60 18 z",HOUT3),e(630,730,50,14,I)]
u+=[p("M606 724 l-50 -70 l-8 6 l30 90 z",NL_OR),p("M618 724 l-30 -90 l-10 2 l16 90 z",NL_OR),lijn("M556 654 q-6 -20 6 -26 M548 660 q-16 -10 -6 -24",G,5),*[lijn(f"M{600+k*12} 726 l{-6+k*6} -26",OK,4) for k in range(5)]]
# pepernotenkom
u+=[p("M900 790 h200 q-10 60 -100 62 q-90 -2 -100 -62 z",HOUT2),e(1000,790,100,16,HOUT3),*[c(940+k*22,784-(k%2)*10,12,"#a8582e") for k in range(8)]]
u+=[*[c(960+k*40,770,10,"#a8582e") for k in range(3)]]
# zak en cadeaus
u+=[p("M1220 880 Q1160 700 1240 560 Q1300 500 1360 540 Q1440 580 1480 700 Q1500 800 1470 880 z","#b48a56"),lijn("M1250 590 q60 -50 140 -10",HOUT3,14),p("M1250 590 q60 -40 120 -10 l10 30 q-70 -30 -130 10 z","#9c7646")]
u+=[strik(1315,530,1.0,M),*[lijn(f"M{x} 640 q10 90 -10 200",HOUT3,4) for x in (1280,1360,1420)]]
u+=[cado(1000,860,0,0,M)]
u+=[cado(1130,810,110,90,BLAUW,W),cado(60,700,120,100,G),cado(90,790,100,80,M),cado(420,760,130,110,OK,M),cado(280,810,110,80,ROOD,W),cado(1500,520,90,80,PAARS)]
beeld("toerisme-pakjesavond-nl","Pakjesavond","Een open haard met een schoen met wortel, een kom pepernoten en een zak vol ingepakte cadeaus",
 ["pakjesavond","sinterklaasavond","sinterklaas","schoen zetten","pakjes","pepernoten","cadeautjes uitpakken","soirée Saint-Nicolas"],*u)

# ---------------- 15 zeilmiddag
def zeiljacht(x,y,s,col,d=1):
    o=p(f"M{x-110*s} {y} h{220*s} l{-30*s} {40*s} h{-160*s} z",col)+lijn(f"M{x} {y} V{y-260*s}",HOUT3,6*s)
    o+=p(f"M{x+10*d*s} {y-14*s} V{y-250*s} L{x+130*d*s} {y-14*s} z",W)+p(f"M{x-10*d*s} {y-14*s} V{y-200*s} L{x-90*d*s} {y-14*s} z","#f1e8e0")
    o+=p(f"M{x} {y-260*s} h{40*d*s} l{-40*d*s} {24*s} z",M)
    o+=e(x,y+46*s,140*s,10*s,"#6f95a3")
    return o
u=[vlak("#e2eef0"),c(1380,120,58,OK),wolk(260,140),wolk(840,100,.8),r(0,480,1600,420,"#8fb0bb"),r(0,480,1600,20,"#a8c4cd")]
u+=[*[lijn(f"M{x} {y} q18 -14 36 0 q18 -14 36 0","#c9dde3",6) for x,y in [(80,600),(300,700),(560,640),(900,780),(1200,620),(1400,760),(640,860),(1100,860)]]]
u+=[r(1100,430,500,60,"#c9bfa8"),r(1130,360,70,70,"#e3d6c6"),p("M1120 360 h90 l-45 -50 z",M),r(1260,320,60,110,W),r(1260,350,60,26,M),p("M1255 320 h70 l-35 -40 z",I),r(1370,370,100,60,"#e9dcc8"),p("M1360 370 h120 l-60 -46 z",BLAUW),r(1100,488,500,34,HOUT3),*[r(1120+k*80,520,14,60,HOUT3) for k in range(6)]]
u+=[zeiljacht(560,700,1.5,BLAUW),zeiljacht(1000,640,1.1,M,-1),zeiljacht(250,560,.8,NAVY),zeiljacht(820,530,.65,G,-1)]
u+=[zeiljacht(1400,820,.95,OK)]
beeld("toerisme-zeilmiddag-nl","Zeilmiddag","Zeilboten met witte zeilen op het water voor een kleine haven met vuurtoren en huisjes",
 ["zeilen","zeilmiddag","zeiltocht","voile","zeiltoernooi","zeilen met de vereniging","bootje varen","port"],*u)

# ---------------- 16 culturele excursie
u=[vlak(LUCHT),c(1380,110,56,OK),wolk(300,120),p("M0 420 Q400 330 800 400 T1600 360 V900 H0 z","#a9b884"),p("M0 640 H1600 V900 H0 z","#8aa064")]
u+=[p("M360 640 L640 300 L1260 300 L1500 640 z","#a9b884")]
u+=[r(520,380,800,260,STAAL),r(500,350,840,36,STAAL2),*[r(500+k*70,312,44,40,STAAL2) for k in range(12)],*[lijn(f"M520 {420+k*50} h800",STAAL2,3) for k in range(5)]]
for x,h in [(500,360),(1230,380)]:
    u+=[r(x,640-h,110,h,STAAL),r(x-14,640-h-16,138,26,STAAL2),p(f"M{x-14} {640-h-14} L{x+55} {640-h-120} L{x+124} {640-h-14} z",M),r(x+40,640-h+60,30,70,I),p(f"M{x+40} {640-h+60} q15 -26 30 0 z",I)]
u+=[r(790,170,180,470,STAAL),*[r(780+k*50,140,34,40,STAAL2) for k in range(4)],r(850,260,36,80,I),p("M850 260 q18 -30 36 0 z",I),lijn("M880 140 V40",HT,8),p("M888 40 h90 l-14 24 l14 24 h-90 z",M)]
u+=[p("M700 640 V500 Q700 420 800 420 Q900 420 900 500 V640 z",I),*[lijn(f"M{708+k*24} 440 V640",HOUT3,4) for k in range(8)]]
u+=[p("M600 900 Q700 760 780 700 L930 700 Q1010 760 1100 900 z","#e3d6c6")]
# touringbus
u+=[r(80,560,640,200,W,28),r(80,700,640,40,BLAUW,8),r(80,560,640,18,M),*[r(120+k*90,590,70,80,"#cfe0e6",6) for k in range(6)],r(640,590,64,120,"#cfe0e6",6),lijn("M600 590 v170",GR,4),r(60,730,680,26,"#9d9186",8)]
u+=[wielen(210,770,50),wielen(570,770,50),r(60,640,14,40,OK,4)]
u+=[figuur(840,860,1.0,I),figuur(930,840,.95,M),figuur(1010,820,.9,GR),figuur(1090,800,.8,BLAUW),figuur(1170,780,.75,I),figuur(1240,760,.7,M)]
u+=[lijn("M760 858 V680",HOUT3,8),p("M764 680 h70 l-12 18 l12 18 h-70 z",M),figuur(760,880,1.1,GR)]
beeld("toerisme-culturele-excursie-nl","Culturele excursie","Een touringcar bij een middeleeuws kasteel, met een groep bezoekers en een gids met wimpel op weg naar de poort",
 ["excursie","culturele excursie","uitstap","busreis","visite","kasteelbezoek","dagtocht","bezoek aan kasteel","cultureel uitstapje"],*u)

# ---------------- 17 fietstocht
def fietser(x,y,s,col,d=1):
    R=46*s
    o=ring(round(x-62*s),round(y-R),R,I,7*s)+ring(round(x+62*s),round(y-R),R,I,7*s)
    o+=lijn(f"M{x-62*s} {y-R} L{x-14*s} {y-112*s} L{x+44*s} {y-112*s} L{x+62*s} {y-R} M{x-14*s} {y-112*s} L{x+8*s} {y-52*s} L{x-62*s} {y-R} M{x+8*s} {y-52*s} L{x+44*s} {y-112*s}",STAAL2,7*s)
    o+=lijn(f"M{x-20*s} {y-116*s} L{x+36*s} {y-182*s}",col,26*s)+c(round(x+50*s),round(y-206*s),19*s,col)
    o+=lijn(f"M{x+30*s} {y-168*s} L{x+52*s} {y-114*s}",col,13*s)+lijn(f"M{x-14*s} {y-116*s} L{x+16*s} {y-60*s}",col,15*s)
    o+=lijn(f"M{x-26*s} {y-122*s} h40*{s}".replace("*"+str(s),""),I,0)
    return o
u=[vlak("#e2eef0"),c(1380,120,58,OK),wolk(300,130),p("M0 400 Q400 300 800 380 T1600 340 V900 H0 z","#a9b884")]
for k in range(14):
    y=420+k*30
    u+=[p(f"M0 {y} Q500 {y-40} 1000 {y-10} T1600 {y-20} V{y+14} Q1000 {y+10} 500 {y-26} T0 {y+14} z",["#7d9967","#a9b884"][k%2])]
u+=[p("M0 760 Q500 700 1000 740 T1600 700 V900 H0 z","#8aa064")]
u+=[*[lijn(f"M{x} {y-70} l0 70",G,0) for x,y in [(0,0)]]]
for x,yb,s in [(90,560,.9),(1530,540,.9),(1380,500,.5)]:
    u+=[r(x-8*s,yb-260*s,16*s,260*s,HOUT3),e(x,yb-300*s,46*s,150*s,G)]
u+=[p("M360 900 L1000 900 C960 830 760 810 700 760 C640 710 900 690 940 640 C970 600 800 590 780 560 L730 560 C760 600 900 620 870 650 C830 690 600 700 640 760 C680 820 520 830 360 900 z","#d9cdbf"),lijn("M720 900 C760 830 600 800 700 740",W,5)]
u+=[fietser(860,820,1.15,M),fietser(470,880,1.35,BLAUW),fietser(780,690,.7,I),fietser(1030,780,.9,GR)]
u+=[r(1170,620,100,70,"#e3d6c6"),p("M1160 620 h120 l-60 -50 z",M)]
beeld("toerisme-fietstocht-nl","Fietstocht","Een groep fietsers op een landweg tussen wijngaarden en heuvels",
 ["fietstocht","fietsen","vélo","fietsrit","fietsroute","fietsdag","balade à vélo","fietsuitstap"],*u)

# ---------------- 18 oldtimershow
def oldtimer(x,y,s,col,licht="#cfe0e6"):
    o=wielen(round(x-120*s),round(y-38*s),44*s)+wielen(round(x+125*s),round(y-38*s),44*s)
    o+=p(f"M{x-190*s} {y-50*s} Q{x-196*s} {y-110*s} {x-130*s} {y-112*s} L{x-70*s} {y-112*s} Q{x-50*s} {y-185*s} {x} {y-185*s} L{x+55*s} {y-185*s} Q{x+85*s} {y-185*s} {x+105*s} {y-120*s} L{x+170*s} {y-110*s} Q{x+205*s} {y-100*s} {x+205*s} {y-50*s} Z",col)
    o+=p(f"M{x-54*s} {y-118*s} Q{x-38*s} {y-170*s} {x} {y-170*s} L{x+50*s} {y-170*s} Q{x+70*s} {y-168*s} {x+86*s} {y-118*s} z",licht)+lijn(f"M{x+16*s} {y-170*s} V{y-118*s}",col,8*s)
    o+=e(round(x-120*s),round(y-62*s),62*s,28*s,col)+e(round(x+125*s),round(y-62*s),64*s,28*s,col)
    o+=wielen(round(x-120*s),round(y-38*s),40*s,True)+wielen(round(x+125*s),round(y-38*s),40*s,True)
    o+=r(x-130*s,y-52*s,260*s,12*s,"#9d9186",4)+c(round(x+190*s),round(y-96*s),16*s,GLASK)+r(x+196*s,y-60*s,16*s,18*s,STAAL,3)+r(x-210*s,y-56*s,20*s,10*s,STAAL,3)
    return o
u=[vlak(LUCHT),r(0,640,1600,260,"#d9cdbf"),tegels(640,160,"#c4b5a2")]
u+=[r(0,260,560,380,"#e3d6c6"),r(1040,240,560,400,"#e9dcc8"),p("M0 260 h580 l-30 -60 h-550 z",M),p("M1020 240 h600 v-60 h-570 z",BLAUW)]
u+=[kozijnl(x,320,80,120,True) for x in (60,220,380,1100,1260,1420)]+[luikpaar(x,320,80,120) for x in (60,220,380,1100,1260,1420)]
u+=[boom_plataan(700,640,.6),boom_plataan(920,640,.55)]
u+=[draad(0,1600,150,60,22,[M,OK,W,G,BLAUW],12)]
u+=[oldtimer(280,760,.8,M),oldtimer(690,780,.85,BLAUW),oldtimer(1100,760,.8,G),oldtimer(1450,790,.75,"#e3c26b")]
u+=[figuur(480,850,.9,I),figuur(900,860,1.0,GR),figuur(1300,850,.9,M),figuur(60,870,1.1,I),figuur(1560,880,1.1,GR),figuur(610,880,.9,BLAUW)]
beeld("toerisme-oldtimershow-nl","Oldtimershow","Een rij oude auto's op een dorpsplein met bezoekers die ze bekijken",
 ["oldtimer","oldtimershow","autoshow","voitures anciennes","oldtimerdag","klassieke auto's","rassemblement de voitures","autotreffen"],*u)

# ---------------- 19 schilderworkshop
def ezel(x,y,s,paint):
    o=lijn(f"M{x} {y-420*s} L{x-110*s} {y} M{x} {y-420*s} L{x+110*s} {y} M{x} {y-420*s} L{x} {y-120*s}",HOUT3,12*s)
    o+=r(x-130*s,y-250*s,260*s,16*s,HOUT3,3)+r(x-120*s,y-480*s,240*s,230*s,W,4)
    o+=paint(x,y,s)
    return o
def schil1(x,y,s): return r(x-108*s,y-468*s,216*s,206*s,"#cfe0e6")+p(f"M{x-108*s} {y-330*s} q{70*s} {-70*s} {140*s} {-20*s} t{76*s} {-20*s} v{140*s} h{-216*s} z","#7d9967")+c(round(x+50*s),round(y-420*s),22*s,OK)
def schil2(x,y,s): return r(x-108*s,y-468*s,216*s,206*s,"#f1e3cc")+c(round(x),round(y-365*s),64*s,M)+p(f"M{x-108*s} {y-262*s} q{100*s} {-80*s} {216*s} {-30*s} v{30*s} z",BLAUW)
def schil3(x,y,s): return r(x-108*s,y-468*s,216*s,206*s,"#e2eef0")+p(f"M{x-108*s} {y-262*s} V{y-340*s} L{x-30*s} {y-420*s} L{x+40*s} {y-340*s} L{x+108*s} {y-400*s} V{y-262*s} z",STAAL)+p(f"M{x-108*s} {y-262*s} q{120*s} {-40*s} {216*s} {0} z","#8aa064")
def palet(x,y,s=1):
    return p(f"M{x-50*s} {y} q{-10*s} {-40*s} {40*s} {-50*s} q{60*s} {-8*s} {70*s} {30*s} q{-10*s} {40*s} {-50*s} {26*s} q{-20*s} {-10*s} {-30*s} {10*s} q{-14*s} {16*s} {-30*s} {-16*s} z",HOUT2)+"".join(c(round(x+dx*s),round(y+dy*s),7*s,col) for dx,dy,col in [(-30,-30,ROOD),(-8,-38,OK),(14,-34,BLAUW),(30,-18,G),(-26,-12,W)])
u=[vlak("#f1e9de"),r(0,690,1600,210,HOUT2),*[lijn(f"M0 {y} h1600",HOUT3,3) for y in (760,830)]]
u+=[kozijnl(560,90,480,360,True),r(560,90,480,360,"#e7f1f4"),lijn("M800 90 V450 M560 270 H1040",GR,6),c(920,170,40,OK),p("M560 450 q120 -90 240 -30 t240 -60 v140 h-480 z","#a9b884")]
u+=[r(80,140,280,16,HOUT3),*[r(110+k*60,40,44,100,[M,BLAUW,G,OK][k],3) for k in range(4)],*[r(110+k*60+8,56,28,60,[ZA,W,"#e7dfd8",W][k],2) for k in range(4)]]
u+=[ezel(260,760,1.0,schil1),ezel(790,780,1.15,schil2),ezel(1330,760,1.0,schil3)]
u+=[figuur(470,880,1.35,I),arm(500,880-150*1.35+20,-70,40,I,16),palet(570,730,1.2),lijn("M430 690 l-70 -90",I,12),figuur(1060,880,1.35,M),arm(1030,880-150*1.35+20,70,10,M,16),palet(1000,730,1.2),figuur(1560,880,1.2,GR)]
u+=[r(1130,850,0,0,I),r(670,860,0,0,I)]
u+=[r(1440,700,0,0,I),r(30,820,170,70,HOUT3,6),r(50,770,40,60,GLASK,6),r(100,780,40,50,ROOD,6),lijn("M70 770 l10 -60 M120 780 l-4 -50",HOUT3,6)]
beeld("toerisme-schilderworkshop-nl","Schilderworkshop","Een atelier met ezels en doeken, en silhouetten met verfpalet en kwast aan het schilderen",
 ["schilderen","schilderworkshop","peinture","atelier","schilderles","kunstworkshop","schilderatelier","atelier de peinture","cursus schilderen"],*u)

# ---------------- 20 open tuin
u=[vlak(LUCHT),c(1400,110,56,OK),wolk(260,130),r(0,330,1600,570,"#8aa064")]
u+=[r(430,190,740,300,"#e9dcc8"),p("M400 200 h800 l-80 -90 h-640 z",M),*[kozijnl(x,260,70,110,True) for x in (500,640,900,1040)],*[luikpaar(x,260,70,110) for x in (500,640,900,1040)],p("M760 490 V380 Q760 340 800 340 Q840 340 840 380 V490 z",HOUT3)]
u+=[p("M0 440 Q200 400 400 440 V520 H0 z","#3d7a47"),p("M1200 440 Q1400 400 1600 440 V520 H1200 z","#3d7a47"),r(0,500,1600,40,"#3d7a47")]
u+=[p("M700 900 L860 900 L830 540 L780 540 z","#e3d6c6"),p("M560 900 H700 L770 540 H700 z","#d9cdbf"),p("M860 900 H1010 L860 540 H830 z","#d9cdbf")]
for k in range(30):
    x=40+(k*53)%520; y=620+((k*37)%250)
    u+=[lijn(f"M{x} {y} v36",G,5),bloem(x,y,22,[ROZE,PAARS,ROOD,OK,W,ORANJE][k%6],OK,6)]
for k in range(30):
    x=1040+(k*53)%520; y=620+((k*41)%250)
    u+=[lijn(f"M{x} {y} v36",G,5),bloem(x,y,22,[OK,ROZE,W,ROOD,PAARS,ORANJE][k%6],ROOD if k%2 else OK,6)]
# hekje open
u+=[r(560,640,36,220,"#c9bfa8"),r(548,626,60,24,STAAL),r(1000,640,36,220,"#c9bfa8"),r(988,626,60,24,STAAL)]
u+=[p("M596 660 L560 700 V860 L596 830 z",HOUT2),*[lijn(f"M{596-k*9} {665+k*10} V{810+k*12}",HOUT3,5) for k in range(4)],lijn("M596 700 L560 740 M596 800 L560 840",HOUT3,5)]
u+=[p("M1000 660 L1040 690 V850 L1000 826 z",HOUT2),lijn("M1000 710 L1040 730 M1000 790 L1040 810",HOUT3,5)]
u+=[figuur(780,860,1.0,I),figuur(850,820,.8,M),figuur(740,790,.65,GR),figuur(1260,860,1.2,BLAUW),figuur(300,880,1.2,GR)]
u+=[r(1370,700,150,18,HOUT2,4),r(1380,718,14,70,HOUT3),r(1496,718,14,70,HOUT3),r(1370,660,150,14,HOUT2,4),r(1384,670,0,0,I)]
u+=[p("M640 820 h50 l-10 40 h-30 z",STAAL),lijn("M690 830 q30 -20 50 -50",STAAL,8)]
beeld("toerisme-open-tuin-nl","Open tuin","Een bloeiende tuin voor een huis, met een openstaand hekje en bezoekers die over het pad wandelen",
 ["open tuin","tuinbezoek","jardin","tuinen open","jardins ouverts","tuinroute","tuinendag","bezoek aan de tuin","rendez-vous aux jardins"],*u)

# ---------------- 21 kaartmiddag / bridge
def kaartrug(x,y,w,h,col,rot=0):
    o=f'<g transform="rotate({rot} {x} {y})">'+r(x-w/2,y-h/2,w,h,col,6)+r(x-w/2+8,y-h/2+8,w-16,h-16,"none",3,f'stroke="{W}" stroke-width="3"')
    o+="".join(c(round(x+dx*w*.18),round(y+dy*h*.2),w*.06,W) for dx in (-1,0,1) for dy in (-1,0,1) if (dx+dy)%2==0)+"</g>"
    return o
u=[vlak("#efe6da"),r(0,700,1600,200,"#b8a48a")]
u+=[kozijnl(150,100,260,360,True),p("M110 90 h40 v400 q-30 -60 -40 -10 z",M),p("M470 90 h-40 v400 q30 -60 40 -10 z",M)]
u+=[lijn("M1180 0 V150",GR,5),p("M1060 190 q120 -90 240 0 z","#e3c26b"),r(1180,190,0,0,I),r(1000,260,360,220,"#e9dcc8"),r(1020,280,320,180,"#cfe0e6"),*[r(1040+k*100,300,60,60,[M,"#e3c26b","#7d9967"][k%3],3) for k in range(3)]]
u+=[bust(800,540,1.4,I),bust(380,640,1.3,M),bust(1220,640,1.3,GR)]
u+=[p("M230 600 H1370 L1500 760 H100 z","#2f6b3a"),lijn("M230 600 H1370 L1500 760 H100 z",I,0),p("M100 760 H1500 V800 H100 z","#7a532c"),r(150,800,40,100,HOUT3),r(1410,800,40,100,HOUT3)]
u+=[p("M230 610 H1370 L1440 700 H160 z","#3d7a47")]
u+=[*[kaartrug(690+k*34,640,70,100,[M,"#2a3f8f"][0],-24+k*12) for k in range(5)]]
u+=[*[kaartrug(880+k*40,700,64,90,BLAUW,8*k-14) for k in range(2)]]
u+=[kaartrug(520,690,64,90,BLAUW,-8),kaartrug(1100,680,64,90,M,10),kaartrug(780,720,64,90,M,3)]
u+=[rug(800,900,1.45,GR)]
u+=[*[kaartrug(740+k*40,540-abs(k-2)*4,52,76,M,-20+k*10) for k in range(5)]]
u+=[r(1260,660,0,0,I),e(300,728,34,12,GLASK),p("M274 720 q-6 -28 16 -28 h40 q22 0 16 28 z",W),e(1320,730,34,12,GLASK),p("M1294 722 q-6 -28 16 -28 h40 q22 0 16 28 z",W)]
beeld("toerisme-bridge-kaartmiddag-nl","Bridge of kaartmiddag","Vier spelers rond een groene kaarttafel met speelkaarten, vanuit de zijkant en achterkant gezien",
 ["bridge","kaarten","kaartmiddag","kaartavond","bridgeclub","bridgemiddag","spelletjesmiddag","jeu de cartes","tarot","kaartspel"],*u)

# ---------------- 22 taalcafé
u=[vlak("#f1e3cc"),r(0,660,1600,240,"#c9b8a8"),tegels(660,160,"#b9a894")]
u+=[r(0,0,1600,660,"#e9dcc8"),r(50,100,360,340,"#cfe0e6"),lijn("M230 100 V440 M50 270 H410",GR,6),r(30,440,400,16,HOUT3),kraamdak(30,40,400,M,W,70)]
u+=[r(1270,100,280,230,"#3d4a40",8),r(1288,118,244,194,"#4a594e",6),lijn("M1310 180 q40 -30 80 0 t80 0 M1310 250 q50 24 100 0",W,5)]
u+=[lampions(700,1000,40,30,3,[OK,M,OK],22)]
u+=[boom(1500,640,.7,G),plant(180,660,GL)]
# twee gesprekspartners links en rechts van de tafel
u+=[bust(450,730,2.1,I),bust(1150,730,2.1,M)]
u+=[p("M560 700 q10 -70 60 -70 h200 q50 0 60 70 z",HOUT2) if False else r(0,0,0,0,I)]
u+=[e(800,680,300,46,W),r(780,690,40,170,HOUT3),e(800,866,110,16,HOUT3),r(500,672,600,20,W,6)]
u+=[p("M560 686 q10 20 70 20 h340 q60 0 70 -20 z","#efe6da")]
u+=[p("M640 664 h60 q4 40 -30 40 q-34 0 -30 -40 z",GLASK),p("M700 672 q24 -4 24 16 t-24 14","none",f'stroke="{I}" stroke-width="7"'),p("M900 664 h60 q4 40 -30 40 q-34 0 -30 -40 z",GLASK),p("M960 672 q24 -4 24 16 t-24 14","none",f'stroke="{I}" stroke-width="7"'),e(670,666,28,6,"#6f4a2a"),e(930,666,28,6,"#6f4a2a")]
u+=[lijn("M740 650 V440",HOUT3,8),vlagNL(744,440,110,74),lijn("M880 650 V440",HOUT3,8),vlagFR(884,440,110,74)]
# spreekwolkjes
u+=[e(480,300,70,50,W),p("M500 340 l22 40 l-44 -26 z",W),*[c(450+k*30,300,7,GR) for k in range(3)],e(1100,300,70,50,W),p("M1070 340 l-22 40 l44 -26 z",W),*[c(1070+k*30,300,7,M) for k in range(3)]]
beeld("toerisme-taalcafe-nl","Taalcafé","Twee gesprekspartners aan een cafétafel met koffie en twee kleine vlaggetjes, Nederlands en Frans, in een zacht gesprek",
 ["taalcafé","taalcafe","conversation","Frans oefenen","taalcafe Frans","praatcafé","conversation française","Nederlands praten","taalles"],*u)

# ================= CULTUUR (binding fr, groep cultuur)
def kader(x,y,w,h,vul,lijst="#1f1a18"):
    return r(x-8,y-8,w+16,h+16,lijst,3)+r(x,y,w,h,vul)
def spot(x,y=70): return r(x-14,y-20,28,26,I,4)+p(f"M{x-12} {y+6} L{x-70} {y+300} H{x+70} L{x+12} {y+6} z","#fdf6dc","opacity='0.35' stroke='none'")
# 23 vernissage
u=[vlak("#f4f0ea"),r(0,690,1600,210,"#d9c6a6"),*[lijn(f"M{x} 690 L{x*1.3-240:.0f} 900","#c4b08c",2) for x in range(0,1700,200)]]
u+=[r(0,70,1600,14,I),*[spot(x) for x in (250,650,1050,1450)]]
u+=[kader(150,200,220,300,"#e3c26b"),r(170,230,100,120,M),r(240,360,100,100,BLAUW),c(290,280,30,W)]
u+=[kader(520,180,320,220,"#2a3f8f"),p("M540 380 L700 220 L820 380 z",W),c(780,250,28,OK),r(520,390,320,10,"#2a3f8f")]
u+=[kader(960,220,200,200,"#f1e3cc"),c(1060,320,70,M),r(970,380,180,30,G)]
u+=[kader(1280,190,200,300,"#2f6b3a"),r(1300,220,160,60,OK),r(1300,320,160,140,W),lijn("M1300 390 h160",I,6)]
u+=[r(700,640,200,30,"#c9b8a8",6),r(720,670,20,60,GR),r(860,670,20,60,GR)]
u+=[r(1240,640,300,26,W,4),p("M1240 666 h300 v120 h-300 z","#efe6da"),*[glas(1270+k*50,642,.42,[M,"#d9b84a"][k%2]) for k in range(6)],fles(1500,640,G,.9)]
for x,s,cc in [(240,1.2,I),(430,1.25,M),(560,1.1,GR),(1010,1.2,BLAUW),(1150,1.15,I)]:
    u+=[figuur(x,860,s,cc),arm(x+30,860-150*s+20,46,-52,cc,15),glas(x+78,860-150*s-30,.38,"#d9b84a")]
u+=[figuur(1380,800,1.0,GR),arm(1352,800-150+20,-44,-40,GR,14),glas(1306,800-150-30,.36,"#9a3b2a")]
beeld("toerisme-vernissage-galerie-fr","Vernissage in een galerie","Bezoekers met een glas in een lichte galerie met witte wanden en lijsten met abstracte doeken",
 ["vernissage","galerie","exposition","opening tentoonstelling","expositie opening","exposition vernissage","galerie d'art","kunstgalerie"],*u,groep="cultuur",binding="fr")

# 24 tentoonstelling in oude kapel
u=[vlak("#d9cdbf"),r(0,700,1600,200,"#bfb4a8"),*[lijn(f"M{x} 700 L{x*1.5-400:.0f} 900","#a89a88",3) for x in range(0,1700,160)],lijn("M0 790 H1600","#a89a88",3)]
u+=[r(0,0,1600,700,"#e3d6c6"),*[lijn(f"M0 {y} H1600","#cdbea9",3) for y in range(60,700,70)]]
for x in (120,440,1000,1320):
    u+=[p(f"M{x} 520 V240 Q{x} 100 {x+70} 70 Q{x+140} 100 {x+140} 240 V520 z","#cfe0e6"),lijn(f"M{x+70} 90 V520 M{x} 360 H{x+140}",GR,4)]
u+=[p("M440 700 V300 Q440 120 800 100 Q1160 120 1160 300 V700 z","#efe6da"),p("M520 700 V320 Q520 190 800 170 Q1080 190 1080 320 V700 z","#e3d6c6")]
for x in (500,1100): u+=[r(x-34,300,68,400,"#c9bfa8"),r(x-48,280,96,28,"#b8a48a"),r(x-48,690,96,22,"#b8a48a")]
u+=[kader(590,300,200,260,"#2a3f8f"),c(690,420,60,OK),kader(830,300,180,260,"#e9dcc8"),p("M840 540 L920 340 L1000 540 z",M)]
u+=[r(250,590,120,110,"#a8743f",4),p("M280 590 q-6 -60 20 -60 h20 q26 0 20 60 z",M),r(300,500,20,40,M),r(1260,600,150,100,"#a8743f",4),e(1335,596,50,18,STAAL2),p("M1295 590 q40 -80 80 0 z",STAAL)]
u+=[r(190,640,0,0,I)]
u+=[figuur(700,860,1.25,I),figuur(900,870,1.2,M),figuur(1100,860,1.15,GR),figuur(330,860,1.1,BLAUW),figuur(1470,860,1.2,I)]
u+=[boom(80,700,.4,G)]
beeld("toerisme-tentoonstelling-kapel-fr","Tentoonstelling in een oude zaal","Een tentoonstelling in een stenen gewelfzaal met schilderijen op panelen, sokkels met voorwerpen en bezoekers",
 ["exposition","expo","tentoonstelling","salon des artistes","expositie","kunsttentoonstelling","exposition d'été","salon d'art"],*u,groep="cultuur",binding="fr")

# 25 dansvoorstelling
def danser(x,y,s,col,pose=0):
    o=c(round(x),round(y-250*s),22*s,col)
    if pose==0:
        o+=lijn(f"M{x} {y-228*s} L{x} {y-110*s}",col,30*s)+lijn(f"M{x} {y-200*s} L{x-100*s} {y-270*s} M{x} {y-200*s} L{x+100*s} {y-290*s}",col,13*s)
        o+=lijn(f"M{x} {y-110*s} L{x-80*s} {y} M{x} {y-110*s} L{x+110*s} {y-30*s}",col,18*s)
    elif pose==1:
        o+=lijn(f"M{x} {y-228*s} L{x+20*s} {y-110*s}",col,30*s)+lijn(f"M{x} {y-210*s} L{x-120*s} {y-190*s} M{x} {y-210*s} L{x+120*s} {y-230*s}",col,13*s)
        o+=lijn(f"M{x+20*s} {y-110*s} L{x+10*s} {y} M{x+20*s} {y-110*s} L{x+100*s} {y-100*s}",col,18*s)
    else:
        o+=lijn(f"M{x} {y-228*s} L{x} {y-110*s}",col,30*s)+lijn(f"M{x} {y-210*s} L{x-30*s} {y-330*s} M{x} {y-210*s} L{x+30*s} {y-330*s}",col,13*s)
        o+=lijn(f"M{x} {y-110*s} L{x-24*s} {y} M{x} {y-110*s} L{x+30*s} {y-20*s}",col,18*s)
    return o
u=[vlak("#2c2430"),r(0,0,1600,700,"#3a2f3e")]
u+=[p("M0 0 h330 q-40 300 -10 700 h-320 z",M),p("M1600 0 h-330 q40 300 10 700 h320 z",M),r(0,0,1600,70,"#5c0000")]
u+=[*[lijn(f"M{x} 70 q{(x-800)*.0:.0f} 20 0 40",GR,0) for x in (0,)]]
u+=[p("M800 90 L560 700 H1040 z","#fdf6dc","opacity='0.22' stroke='none'"),p("M520 90 L300 700 H640 z","#fdf6dc","opacity='0.16' stroke='none'"),p("M1080 90 L960 700 H1300 z","#fdf6dc","opacity='0.16' stroke='none'")]
u+=[r(380,70,60,26,I),r(770,70,60,26,I),r(1160,70,60,26,I)]
u+=[p("M200 700 H1400 L1500 790 H100 z","#c8924a"),r(100,790,1400,30,HOUT3)]
u+=[danser(760,780,1.2,W,0),danser(560,780,1.1,"#f1e3cc",1),danser(1020,770,1.1,"#f1e3cc",2),danser(380,760,.9,"#e7dfd8",1),danser(1220,760,.9,"#e7dfd8",0)]
u+=[*[rug(60+k*120,900,1.0+((k*3)%4)*.05,[I,GR,M,I][k%4]) for k in range(14)]]
beeld("toerisme-dansvoorstelling-fr","Dansvoorstelling","Dansers als silhouet op een podium met rode gordijnen en bundels toneellicht, met publiek op de voorgrond",
 ["danse","spectacle de danse","ballet","dansvoorstelling","dansshow","danseres","gala de danse","dansgala"],*u,bg="#2c2430",groep="cultuur",binding="fr")

# 26 straattheater
u=[vlak(LUCHT),c(1380,110,56,OK),r(0,640,1600,260,"#d9cdbf"),tegels(640,160,"#c4b5a2")]
u+=[r(0,200,500,440,"#e3d6c6"),r(1110,170,490,470,"#e9dcc8"),p("M0 200 h520 l-30 -70 h-490 z",M),p("M1090 170 h530 v-80 h-500 z",BLAUW)]
u+=[kozijnl(x,y,80,120,True) for x,y in [(60,270),(250,270),(60,450),(250,450),(1170,250),(1350,250),(1170,440),(1350,440)]]
u+=[boom_plataan(660,640,.6),boom_plataan(950,640,.6),draad(0,1600,120,80,24,[M,OK,W,G,BLAUW],12)]
# stelten
u+=[lijn("M760 700 L770 500 M840 700 L830 500",HOUT3,10),figuur(800,500,1.2,BLAUW),p("M740 500 h120 l30 90 h-180 z",ROOD),lijn("M700 330 l-60 -40 M900 330 l60 -50",BLAUW,12),c(640,290,16,OK),c(960,280,16,M)]
# jongleur
u+=[figuur(420,700,1.15,M),lijn("M450 560 q40 -30 60 -70 M390 560 q-40 -30 -60 -70",M,13),c(510,480,13,OK),c(330,470,13,ROOD),c(420,380,13,G),lijn("M0 0",I,0)]
# kar met decor
u+=[r(1060,600,260,60,HOUT2,6),wielen(1100,680,36),wielen(1280,680,36),p("M1060 600 V420 h260 V600 z","#7a2a2a"),p("M1040 420 h300 l-40 -60 h-220 z",OK),*[c(1110+k*60,490,18,[W,OK,ROOD,W][k]) for k in range(4)]]
# publiek (halve cirkel) van achteren
u+=[rug(x,y,s,cc) for x,y,s,cc in [(160,860,1.3,I),(330,880,1.35,GR),(520,860,1.2,M),(640,890,1.3,I),(860,890,1.3,GR),(990,860,1.2,I),(1200,880,1.35,BLAUW),(1380,860,1.25,I),(1500,890,1.3,GR)]]
u+=[figuur(220,790,.6,M),figuur(1450,780,.55,GR)]
beeld("toerisme-straattheater-fr","Straattheater","Een openluchtvoorstelling op een plein met een steltloper, een jongleur en publiek rondom",
 ["spectacle","théâtre de rue","arts de la rue","straattheater","openluchtvoorstelling","spectacle de rue","openluchttheater","steltlopers"],*u,groep="cultuur",binding="fr")

# ---------------- schrijven
for k,v in A.items(): open(f"{OUT}/{k}.svg","w").write(v)
js=[]
for k in A:
    n,b,tw,gr,bi=META[k]
    js.append({"id":k,"categorie":"toerisme","groep":gr,"naam":n,"binding":bi,"beschrijving":b,"trefwoorden":tw})
json.dump(js,open("/home/claude/agenda-beelden/verenigingen2.json","w"),ensure_ascii=False,indent=1)
open("/home/claude/agenda-beelden/verenigingen2-volgorde.txt","w").write("\n".join(A.keys()))
print(len(A))
if "--geen-render" not in sys.argv:
    subprocess.run(["node","/home/claude/agenda-beelden/render_verenigingen2.mjs"]+[a for a in sys.argv[1:] if not a.startswith("--")],check=True)
