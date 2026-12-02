# Reeks agenda-beelden feesten 2 (02-12-2026): 9 beelden. Gebruik: python3 reeks_agenda_feesten2.py [uitvoermap]
import sys, math
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from teken import *
A = {}
NAVY="#14213d"; BLAUW="#2a3f8f"; ROOD="#d9442e"; ORANJE="#f0a43a"; HOUT="#a8743f"; HOUT2="#c8924a"; HOUT3="#7a532c"
ROZE="#d96a8a"; PAARS="#6b3a7a"; STAAL="#9aa3ab"; STAAL2="#6c757d"; LUCHT="#dcecf2"
def vlak(c_): return r(0,0,1600,900,c_)
def bust(x,y,s=1,f=I):
    return c(x,y-92*s,21*s,f)+p(f"M{x-30*s} {y} q0 {-62*s} {30*s} {-68*s} q{30*s} {6*s} {30*s} {68*s} z",f)
def rug(x,y,s=1,f=I): return c(x,y-120*s,26*s,f)+p(f"M{x-48*s} {y} q0 {-80*s} {48*s} {-86*s} q{48*s} {6*s} {48*s} {86*s} z",f)
def lijnl(d,col=GR,w=4): return lijn(d,col,w)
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
    return p(f"M{x-30*s} {y-90*s} h{60*s} q0 {60*s} {-30*s} {64*s} q{-30*s} {-4*s} {-30*s} {-64*s} z","#f3f6f7")+p(f"M{x-27*s} {y-60*s} h{54*s} q0 {30*s} {-27*s} {32*s} q{-27*s} {-2*s} {-27*s} {-32*s} z",f)
def fles(x,y,col=G,s=1): return r(x-9*s,y-60*s,18*s,60*s,col,5)+r(x-5*s,y-84*s,10*s,28*s,col,3)
def schaal(x,y,w,col,vul): return e(x,y,w,w*.28,"#f3f6f7")+e(x,y-4,w*.8,w*.2,vul)+c(x-w*.3,y-w*.2,w*.12,col)+c(x+w*.25,y-w*.22,w*.12,ROOD)
def vlag(x,y,s=1,h=150,vl=True):
    u=lijn(f"M{x} {y} v{-h*s}",HT,7)+c(x,y-h*s-8,8,OK)
    w=34*s; ht=70*s
    return u+r(x+3,y-h*s,w,ht,BLAUW)+r(x+3+w,y-h*s,w,ht,W)+r(x+3+2*w,y-h*s,w,ht,ROOD)
def bloem(x,y,R,pet,mid=OK,n=8):
    u="".join(e(round(x+R*.6*math.cos(2*math.pi*k/n)),round(y+R*.6*math.sin(2*math.pi*k/n)),R*.42,R*.28,pet) for k in range(n))
    return u+c(x,y,R*.3,mid)
def bladen(x,y,s=1): return p(f"M{x} {y} q{30*s} {-50*s} {70*s} {-20*s} q{-30*s} {40*s} {-70*s} {20*s} z",G)
def tegelrij(y,col="#d3c5b3"): return tegels(y,160,col)
def kozijnl(x,y,w=70,h=100,licht=False):
    return r(x,y,w,h,OK if licht else GR)+lijn(f"M{x+w/2} {y} v{h} M{x} {y+h/2} h{w}",ZA,3)+r(x-6,y+h,w+12,10,HT)
def luikpaar(x,y,w=70,h=100,col=G): return r(x-w*.45,y,w*.45,h,col)+r(x+w,y,w*.45,h,col)
def boom_plataan(x,yb,s=1):
    stam=r(x-22*s,yb-330*s,44*s,330*s,"#c9bfa8")
    vlek="".join(p(f"M{x+dx*s} {yb-dy*s} q14 -10 24 4 q-8 22 -26 10 z",HT) for dx,dy in [(-18,240),(0,160),(-14,90),(2,290),(-6,40)])
    kr=e(x,yb-390*s,230*s,150*s,GL)+e(x-120*s,yb-330*s,140*s,100*s,G)+e(x+130*s,yb-340*s,150*s,100*s,GL)
    return stam+vlek+kr

# 1 Fête des voisins
u=[vlak("#f1dcc0"),r(0,520,1600,380,"#d9cdbf"),tegels(520,160,"#c4b5a2")]
u+=[r(0,90,520,430,"#e3d6c6"),r(1080,90,520,430,"#e9dcc8"),r(0,70,540,30,"#8a4a3a"),r(1060,70,540,30,"#8a4a3a")]
for x,y in [(60,160),(250,160),(60,330),(250,330),(1130,160),(1320,160),(1130,330),(1320,330)]:
    u+=[luikpaar(x,y,80,120),kozijnl(x,y,80,120,True)]
u+=[r(560,200,480,320,"#efe6da"),p("M540 205 L800 100 L1060 205 z",M),r(740,350,120,170,HOUT3),c(800,350,60,HOUT3)]
u+=[kozijnl(600,250,70,90,True),kozijnl(930,250,70,90,True)]
u+=[draad(0,1600,150,70,24,[OK,W,OK,M],12),draad(0,1600,260,60,22,[OK,OK,W,G],12)]
u+=[lijn("M540 520 V220",GR,8)]
# lange tafel met kleed
u+=[r(110,640,1380,34,W),p("M110 674 h1380 v110 h-1380 z","#efe6da"),*[lijn(f"M{150+k*90} 674 v110","#e7dfd8",3) for k in range(15)]]
u+=[bust(x,640,1.05,col) for x,col in [(240,I),(380,M),(520,GR),(660,BLAUW),(800,I),(950,M),(1090,GR),(1230,I),(1370,BLAUW)]]
u+=[r(110,625,1380,24,W),r(110,640,1380,34,W)]
u+=[schaal(x,632,48,ROOD,G) for x in (300,730,1160)]+[schaal(x,632,40,OK,"#d9a441") for x in (520,950)]
u+=[fles(x,636,col) for x,col in [(430,G),(620,M),(860,G),(1040,M),(1300,G)]]
u+=[glas(x,640,.5,"#9a3b2a") for x in (360,570,790,1000,1240)]
u+=[figuur(140,880,1.2,I),figuur(1470,880,1.2,GR),figuur(1380,880,.75,M)]
u+=[plant(1500,880,GL)]
A["toerisme-fete-des-voisins-fr"]=svgo(*u)

# 2 Vin d'honneur bij de mairie
u=[vlak(LUCHT),r(0,700,1600,200,"#d9cdbf"),tegels(700,160,"#c4b5a2")]
u+=[boom_plataan(110,700,.8),boom_plataan(1500,700,.8)]
u+=[r(340,260,920,440,"#e3d6c6"),r(300,250,1000,30,"#c9bfa8"),r(300,690,1000,20,HT)]
u+=[p("M300 250 L800 140 L1300 250 z",GR),p("M560 270 L800 70 L1040 270 z","#e9dcc8"),c(800,200,34,W)+c(800,200,18,GR)]
u+=[lijn("M800 200 v-14 M800 200 l10 6",I,4)]
u+=[r(560,270,480,430,"#efe6da")]
u+=[*[r(600+k*70,290,30,390,"#e3d6c6") for k in range(0)]]
for x in (390,470,1010,1090,1170):
    pass
u+=[kozijnl(x,360,64,120) for x in (390,490,1050,1150)]+[kozijnl(x,540,64,110) for x in (390,490,1050,1150)]
u+=[kozijnl(610,320,60,100),kozijnl(930,320,60,100)]
u+=[p("M700 700 V520 Q700 460 800 460 Q900 460 900 520 V700 z",HOUT3),lijn("M800 460 V700",ZA,4)]
u+=[r(640,700,320,16,"#c9bfa8"),r(620,716,360,16,"#b8a48a")]
# driekleur-banier boven de deur
u+=[r(740,400,40,70,BLAUW),r(780,400,40,70,W),r(820,400,40,70,ROOD)]
u+=[vlag(360,260,1.3,200),vlag(1210,260,1.3,200),vlag(300,700,1.6,330)]
# tafel met glazen
u+=[r(1000,770,500,26,W),p("M1010 796 h480 v90 h-480 z","#efe6da"),r(1040,796,0,0,I)]
u+=[glas(1040+k*55,770,.42,"#d9b84a" if k%2 else "#9a3b2a") for k in range(8)]
u+=[fles(1080,772,G,.9),fles(1250,772,G,.9),fles(1420,772,M,.9)]
u+=[e(1170,762,48,12,"#f3f6f7")]+[e(1150+k*20,754,10,6,ORANJE) for k in range(3)]
u+=[figuur(180,880,1.2,I),figuur(270,880,1.15,M),figuur(1000,720,.7,GR),figuur(1560,880,1.1,I),glas(190,640,.5,"#9a3b2a")]
A["toerisme-vin-d-honneur-mairie-fr"]=svgo(*u)

# 3 Bal des pompiers
u=[vlak("#f0dfc8"),r(0,690,1600,210,"#d9cdbf")]
u+=[r(80,220,1440,470,"#c9a79a"),r(60,200,1480,34,"#8a4a3a"),p("M60 200 L800 90 L1540 200 z",GR)]
u+=[*[r(100+k*120,250,0,0,I) for k in range(0)]]
u+=[p("M160 690 V430 Q160 330 280 330 Q400 330 400 430 V690 z",I),p("M1200 690 V430 Q1200 330 1320 330 Q1440 330 1440 430 V690 z",I)]
u+=[kozijnl(560,280,70,110,True),kozijnl(700,280,70,110,True),kozijnl(840,280,70,110,True),kozijnl(980,280,70,110,True)]
u+=[r(520,520,520,170,"#a97c6e")]
# open deuren
u+=[p("M160 690 V430 L110 450 V690 z",ROOD),p("M400 690 V430 L450 450 V690 z",ROOD),p("M1200 690 V430 L1150 450 V690 z",ROOD),p("M1440 690 V430 L1490 450 V690 z",ROOD)]
# brandweerauto in linkerdeur
u+=[r(180,520,260,150,ROOD,10),r(180,520,150,60,STAAL,6),r(330,480,110,190,ROOD,8),r(345,500,80,60,STAAL,6)]
u+=[lijn("M200 480 H430 M200 460 H430 M240 460 V480 M300 460 V480 M360 460 V480",STAAL2,7),c(300,440,10,BLAUW)]
u+=[c(260,680,28,I)+c(260,680,12,GR),c(380,680,28,I)+c(380,680,12,GR)]
u+=[lampions(0,800,220,70,8,[M,OK,W,G,BLAUW],20),lampions(800,1600,220,70,8,[OK,M,G,W,BLAUW],20),lampions(100,1500,360,90,12,[W,M,OK,BLAUW,G],20)]
# dansvloer
u+=[p("M330 740 H1270 L1370 890 H230 z",HOUT2),*[lijn(f"M{330+k*100} 740 L{230+k*128} 890",HOUT3,3) for k in range(10)],lijn("M290 815 H1310",HOUT3,3)]
u+=[figuur(560,830,1.1,M),figuur(650,830,1.1,I),figuur(900,820,1.0,BLAUW),figuur(990,830,1.1,GR),figuur(1130,850,1.15,I),figuur(1220,850,1.15,M)]
u+=[lijn("M580 740 l36 -40",I,10),lijn("M920 740 l-30 -40",I,10)]
A["toerisme-bal-des-pompiers-fr"]=svgo(*u)

# 4 Fête de la musique
u=[vlak("#f0dfc8"),r(0,640,1600,260,"#d9cdbf"),tegels(640,160,"#c4b5a2")]
u+=[r(0,100,420,540,"#e3d6c6"),r(1200,60,400,580,"#e9dcc8"),r(0,80,440,26,"#8a4a3a"),r(1180,40,420,26,"#8a4a3a")]
u+=[kozijnl(x,y,70,110,True) for x,y in [(60,170),(220,170),(60,380),(220,380),(1260,130),(1420,130),(1260,340),(1420,340)]]
u+=[lantaarn(1130,640),draad(100,1130,150,50,10,[M,OK,W,G],12)]
# versterker
u+=[r(1010,520,140,120,I,8),c(1080,580,40,GR),c(1080,580,16,I),r(1020,528,120,12,ST,3)]
# drumstel
u+=[c(560,570,70,M)+c(560,570,48,W),r(480,640,160,8,GR),e(430,500,50,10,OK),e(700,490,50,10,OK),lijn("M430 510 V640 M700 500 V640",GR,6),c(430,550,0,I)]
u+=[figuur(620,640,1.1,I)]
u+=[e(660,540,0,0,I)]
# gitarist
u+=[figuur(820,640,1.5,I),p("M770 480 l150 -70 l12 26 l-150 70 z",HOUT2),e(780,470,44,32,HOUT2),c(780,470,10,I)]
# zangeres met microfoon
u+=[figuur(330,640,1.5,M),lijn("M350 480 q30 -30 60 -40",I,12),lijn("M420 640 V440",GR,6),e(420,434,12,16,I)]
# publiek
u+=[rug(x,880,1.2,col) for x,col in [(160,I),(300,GR),(450,I),(1000,GR),(1160,I),(1330,M),(1470,I)]]
u+=[lijn(f"M{x-30} 760 l-14 -60",I,10) for x in (300,1160)]
# noten
def noot(x,y,col=M,s=1): return e(x,y,16*s,12*s,col)+lijn(f"M{x+14*s} {y} v{-60*s} q{20*s} 4 {22*s} {26*s}",col,6)
u+=[noot(480,330),noot(600,270,OK),noot(720,340),noot(900,300,OK),noot(1040,380),noot(210,500,OK)]
A["toerisme-fete-de-la-musique-fr"]=svgo(*u)

# 5 Repas des aînés
u=[vlak("#f1e3cc"),r(0,640,1600,260,"#c8a67c"),*[lijn(f"M0 {y} h1600","#b4936a",3) for y in (700,770,850)]]
u+=[r(0,0,1600,120,"#e7dfd8"),r(0,560,1600,90,"#b89a78")]
for x in (140,520,900,1280):
    u+=[r(x,150,180,380,GR),r(x+16,166,148,348,"#cfe0e6"),lijn(f"M{x+90} 166 V514 M{x+16} 340 H{x+164}",GR,4)]
    u+=[p(f"M{x-34} 140 h50 v400 q-30 -60 -50 -10 z",M),p(f"M{x+164} 140 h50 v380 q-30 -60 -50 -10 z",M)]
u+=[draad(0,1600,60,40,24,[M,OK,W,G],12)]
u+=[p("M700 120 h200 l-10 40 h-180 z",OK),lijn("M800 0 V120",GR,5),p("M240 100 h160 l-10 34 h-140 z",OK),lijn("M320 0 V100",GR,5),p("M1180 100 h160 l-10 34 h-140 z",OK),lijn("M1260 0 V100",GR,5)]
def ronde(x,y,s=1):
    u=[]
    u+=[e(x,y+90*s,150*s,40*s,ZA)]
    u+=[r(x-10*s,y,20*s,100*s,HOUT3)]
    return "".join(u)
def stoel(x,y,s=1,f=HOUT): return r(x-30*s,y-80*s,60*s,12*s,f,4)+r(x-26*s,y-72*s,8*s,70*s,f)+r(x+18*s,y-72*s,8*s,70*s,f)
def tafelrond(x,y,s=1):
    out=r(x-8*s,y,16*s,130*s,HOUT3)+e(x,y+130*s,70*s,14*s,HOUT3)+e(x,y,190*s,46*s,W)+p(f"M{x-190*s} {y} q0 {70*s} {40*s} {80*s} q{150*s} {30*s} {300*s} 0 q{40*s} {-10*s} {40*s} {-80*s} q{-190*s} {60*s} {-380*s} 0 z","#efe6da")
    out+="".join(e(round(x+dx*s),round(y+dy*s),24*s,8*s,"#f3f6f7") for dx,dy in [(-120,0),(-70,22),(70,22),(120,0),(-40,-20),(40,-20)])
    out+=r(x-8*s,y-60*s,16*s,60*s,G,3)
    out+=bloem(x-16*s,y-66*s,22*s,M,OK,6)+bloem(x+22*s,y-80*s,22*s,ROZE,OK,6)+bloem(x,y-96*s,20*s,OK,ROOD,6)
    out+=bladen(x+10*s,y-50*s,.6*s)
    return out
u+=[bust(x,640,.95,col) for x,col in [(380,GR),(500,I),(610,GR),(720,I)]]
u+=[tafelrond(560,680,.8)]
u+=[bust(x,640,.95,col) for x,col in [(1010,I),(1120,GR),(1240,I),(1350,GR)]]
u+=[tafelrond(1180,680,.8)]
u+=[bust(x,860,1.25,col) for x,col in [(150,GR),(280,M),(960,I)]]
u+=[tafelrond(250,800,1.1)]
u+=[bust(x,860,1.25,col) for x,col in [(620,GR),(760,BLAUW),(1500,GR)]]
u+=[tafelrond(1330,830,1.0),tafelrond(780,840,1.15)]
u+=[bust(x,880,1.3,col) for x,col in [(60,I),(1560,GR)]]
A["toerisme-repas-des-aines-fr"]=svgo(*u)

# 6 Middeleeuws feest
u=[vlak(LUCHT),c(1380,130,70,OK),p("M0 520 Q400 420 800 500 T1600 470 V900 H0 z","#a9b884"),r(0,700,1600,200,"#b8a48a")]
# kasteelmuur met toren
u+=[r(260,260,1080,440,STAAL),r(230,230,1140,40,STAAL2)]
u+=[r(230+k*78,190,50,44,STAAL2) for k in range(15)]
u+=[*[lijn(f"M260 {330+k*70} h1080",STAAL2,3) for k in range(6)]]
u+=[r(1080,100,260,600,STAAL2),*[r(1070+k*68,60,44,46,STAAL) for k in range(4)],r(1160,200,40,90,I),p("M1160 290 V215 Q1180 195 1200 215 V290 z",I)]
u+=[p("M660 700 V440 Q660 360 760 360 Q860 360 860 440 V700 z",I)]
u+=[*[lijn(f"M{665+k*30} 400 V700",HOUT3,4) for k in range(6)]]
# banieren
u+=[vaan for vaan in []]
def baniere(x,yt,h,col,w=80):
    return lijn(f"M{x} {yt} h{w+20}",HT,7)+p(f"M{x+10} {yt} h{w} v{h} l{-w/2} -30 l{-w/2} 30 z",col)
u+=[baniere(300,300,260,M),baniere(430,300,260,BLAUW),baniere(540,300,220,OK),baniere(930,300,260,G),baniere(1020,300,220,M)]
# kramen
def kraam(x,y,w,c1,c2):
    out=r(x,y+60,w,120,HOUT2)+r(x+8,y+60,12,160,HOUT3)+r(x+w-20,y+60,12,160,HOUT3)
    n=6; sw=w/n
    out+=p(f"M{x-14} {y+60} L{x+w+14} {y+60} L{x+w} {y} L{x} {y} z",c1)
    out+="".join(p(f"M{x+k*sw*1} {y} h{sw} l{(w+28)/n*0+4} 60 h{-sw-4} z",c2) for k in range(0,n,2))
    return out
u+=[kraam(60,540,250,M,W),kraam(1280,540,250,BLAUW,W)]
u+=[e(130,660,40,16,OK),e(190,664,40,16,"#d9a441"),e(250,660,40,16,OK)]
u+=[*[c(1330+k*50,650,18,ROOD) for k in range(4)],c(1340,615,18,G),c(1390,618,18,G)]
# ridderhelm op standaard
u+=[r(500,820,260,26,HOUT3,6),lijn("M630 820 V660",HOUT3,18),r(560,640,140,26,HOUT3,6)]
u+=[p("M520 640 V500 Q520 400 630 390 Q740 400 740 500 V640 Z",STAAL),p("M520 520 H740 V570 H520 z",STAAL2)]
u+=[r(530,520,200,16,I,5),r(600,520,16,50,I,3),*[lijn(f"M{570+k*30} 575 v40",I,5) for k in range(4)]]
u+=[p("M610 396 q20 -90 80 -70 q-20 30 -4 70 z",M),lijn("M630 396 V640",STAAL2,6)]
u+=[figuur(930,830,1.0,I),figuur(1020,840,.95,GR),figuur(260,860,.9,M)]
A["toerisme-fete-medievale-fr"]=svgo(*u)

# 7 Transhumance
u=[vlak("#e2eef0"),c(1400,110,60,OK),p("M0 330 Q300 220 640 300 T1280 270 T1600 300 V900 H0 z","#a9b884")]
u+=[r(0,420,1600,480,"#cdbfa9")]
# dorpshuizen in de verte en kerkje
u+=[r(520,330,200,200,"#e9dcc8"),p("M500 340 h240 l-40 -70 h-160 z",M),r(880,350,220,180,"#e3d6c6"),p("M860 360 h260 l-40 -60 h-180 z",BLAUW)]
u+=[r(740,260,110,270,"#e3d6c6"),p("M730 270 L795 170 L860 270 z",GR),r(775,300,40,70,I),p("M775 370 V320 Q795 295 815 320 V370 z",I)]
u+=[kozijnl(550,380,50,70),kozijnl(640,380,50,70),kozijnl(910,390,50,70),kozijnl(1010,390,50,70)]
# huizen links en rechts
u+=[r(0,230,430,320,"#e3d6c6"),p("M0 230 h470 l-50 -80 h-420 z",M),r(1170,200,430,350,"#e9dcc8"),p("M1130 210 h470 v-90 l-50 -20 h-370 z",BLAUW)]
u+=[luikpaar(60,300,80,130),kozijnl(60,300,80,130),luikpaar(250,300,80,130),kozijnl(250,300,80,130),luikpaar(1230,280,80,130),kozijnl(1230,280,80,130),luikpaar(1430,280,80,130),kozijnl(1430,280,80,130)]
u+=[r(0,545,1600,18,"#b8a48a"),*[lijn(f"M{x} 563 L{800+(x-800)*1.9:.0f} 900","#b8a48a",3) for x in range(200,1500,150)]]
def schaap(x,y,s=1):
    out=r(x-58*s,y+6*s,15*s,46*s,GR,5)+r(x+44*s,y+6*s,15*s,46*s,GR,5)+r(x-30*s,y+10*s,15*s,44*s,GR,5)+r(x+18*s,y+10*s,15*s,44*s,GR,5)
    out+=e(x,y-6*s,70*s,48*s,"#efe8e1")
    out+="".join(c(round(x+dx*s),round(y+dy*s),r_*s,"#efe8e1") for dx,dy,r_ in [(-56,-14,26),(-30,-44,28),(4,-52,28),(38,-40,26),(60,-12,22),(-46,20,24),(-10,30,26),(30,26,26)])
    out+=e(x+82*s,y-6*s,22*s,28*s,I)+p(f"M{x+74*s} {y-26*s} l{-18*s} {-12*s} l{4*s} {24*s} z",I)+p(f"M{x+92*s} {y-26*s} l{20*s} {-8*s} l{-6*s} {22*s} z",I)
    out+=c(round(x+88*s),round(y-10*s),4*s,W)
    out+=lijn(f"M{x+66*s} {y+14*s} q{4*s} {16*s} {12*s} {10*s}",HT,5)+c(round(x+76*s),round(y+34*s),9*s,OK)
    return out
for y,s,xs in [(640,.8,[140,300,460,620,780,940,1100,1260,1420]),(740,1.0,[260,560,860,1160,1460]),(830,1.45,[250,720,1190])]:
    u+=[schaap(x,y,s) for x in xs]
u+=[figuur(95,640,1.0,I),lijn("M130 500 V650",HOUT3,10),p("M118 500 q-24 -10 -4 -28",HOUT3)]
u+=[e(1510,590,46,20,I),r(1482,596,11,30,I,4),r(1530,596,11,30,I,4),c(1550,578,15,I),p("M1548 566 l6 -16 l8 14 z",I)]
u+=[figuur(1330,580,.8,GR),figuur(1400,580,.55,M)]
A["toerisme-transhumance-fr"]=svgo(*u)

# 8 Corso fleuri
u=[vlak(LUCHT),r(0,700,1600,200,"#9a9188")]
u+=[r(0,280,300,420,"#e3d6c6"),r(1320,280,280,420,"#e9dcc8"),p("M0 280 h320 l-40 -50 h-280 z",M)]
u+=[kozijnl(70,360,70,100),kozijnl(70,530,70,100),kozijnl(1420,360,70,100),kozijnl(1420,530,70,100)]
u+=[draad(0,1600,120,70,22,[ROOD,W,BLAUW],12)]
# wagen
u+=[r(250,590,1100,100,HOUT2,6),r(250,590,1100,18,HOUT3,4)]
cols=[M,ROOD,ORANJE,OK,ROZE,PAARS,W,BLAUW]
u+=[c(280+k*28,650+(k%2)*12,22,cols[k%8]) for k in range(38)]
u+=[c(x,720,60,I)+c(x,720,24,GR) for x in (420,640,960,1180)]
# bloemenboog
for k in range(24):
    a=math.pi*(1-k/23); x=800+400*math.cos(a); y=590-380*math.sin(a)
    u+=[c(round(x),round(y),40,cols[(k*3)%8])]
for k in range(16):
    a=math.pi*(1-k/15); x=800+270*math.cos(a); y=590-250*math.sin(a)
    u+=[c(round(x),round(y),30,cols[(k*5+2)%8])]
# reuzenbloem midden
u+=[lijn("M800 590 V330",G,18),bladen(800,520,1.6),p("M800 470 q-80 -50 -150 -10 q70 50 150 10 z",G)]
u+=[bloem(800,300,150,OK,ROOD,10),c(800,300,52,M),c(800,300,26,ORANJE)]
# bloemenkaskaden
u+=[c(300+(k%3)*24,600-k*26,26,cols[(k+2)%8]) for k in range(6)]+[c(1300-(k%3)*24,600-k*26,26,cols[(k+4)%8]) for k in range(6)]
u+=[figuur(540,590,.8,I),figuur(1060,590,.8,M)]
u+=[rug(x,900,1.3,col) for x,col in [(160,I),(330,GR),(560,I),(1040,GR),(1280,I),(1470,M)]]
u+=[bloem(560,810,16,ROOD,OK,6),bloem(1040,790,16,ROZE,OK,6)]
A["toerisme-corso-fleuri-fr"]=svgo(*u)

# 9 Pétanque-toernooi
u=[vlak("#e2eef0"),r(0,380,1600,520,"#d9cdbf")]
u+=[r(0,260,400,160,"#e3d6c6"),r(1250,230,350,190,"#e9dcc8"),p("M0 260 h420 l-30 -60 h-390 z",M),p("M1230 230 h390 v-60 h-370 z",BLAUW)]
u+=[kozijnl(60,300,70,90),kozijnl(240,300,70,90),kozijnl(1310,280,70,90),kozijnl(1450,280,70,90)]
u+=[boom_plataan(170,560,.95),boom_plataan(800,500,.7),boom_plataan(1440,560,.95)]
# baan
u+=[p("M200 560 H1400 L1560 800 H40 z",ZA),*[lijn(f"M{240+k*85} 570 L{120+k*95} 790","#d3c0a6",3) for k in range(14)]]
u+=[r(190,550,1220,16,HOUT3),lijn("M40 800 L200 566",HOUT3,12),lijn("M1560 800 L1400 566",HOUT3,12),r(30,796,1540,18,HOUT3)]
# boules en cochonnet
def boule(x,y,s=1,col=STAAL2):
    return c(x,y,26*s,col)+c(round(x-8*s),round(y-8*s),7*s,"#f3f6f7")+lijn(f"M{x-20*s} {y} q{20*s} {10*s} {40*s} 0",I,3)
u+=[c(850,640,13,ROOD),*[boule(x,y,.8) for x,y in [(790,660),(900,650),(820,610),(740,630)]],boule(1020,690,.9,STAAL),boule(610,700,.9,STAAL)]
u+=[*[boule(x,y,1.1,col) for x,y,col in [(380,745,STAAL2),(470,760,STAAL2),(1230,750,STAAL),(1150,770,STAAL)]]]
# spelers
u+=[figuur(430,720,1.1,I),lijn("M450 585 q40 40 66 78",I,18),lijn("M410 585 q-20 40 -10 70",I,18),c(528,664,16,STAAL2)]
u+=[figuur(1250,700,1.0,M),lijn("M1230 570 q-40 30 -60 70",M,16),c(1160,642,14,STAAL)]
u+=[figuur(640,610,.75,GR),figuur(1020,600,.75,I),figuur(700,600,.7,BLAUW)]
u+=[r(80,840,420,18,HOUT3),r(120,858,16,40,HOUT3),r(440,858,16,40,HOUT3)]
u+=[bust(160,840,1.0,I),bust(260,840,1.0,GR),bust(360,840,1.0,M)]
u+=[e(1230,870,130,30,W),r(1224,886,12,14,HOUT3),glas(1200,870,.4,"#d9b84a"),fles(1290,872,G,.8)]
A["toerisme-petanque-toernooi-fr"]=svgo(*u)

def tonneau(x,y,w,h,col=HOUT2):
    return (p(f"M{x-w*.42} {y} Q{x-w*.62} {y-h/2} {x-w*.42} {y-h} H{x+w*.42} Q{x+w*.62} {y-h/2} {x+w*.42} {y} z",col)
      +lijn(f"M{x-w*.5} {y-h*.22} Q{x} {y-h*.12} {x+w*.5} {y-h*.22} M{x-w*.5} {y-h*.78} Q{x} {y-h*.68} {x+w*.5} {y-h*.78}",I,7)
      +e(x,y-h/2,w*.07,h*.06,I))
def vis(x,y,s=1,col=STAAL):
    return p(f"M{x-50*s} {y} Q{x-10*s} {y-26*s} {x+34*s} {y-4*s} L{x+60*s} {y-24*s} V{y+22*s} L{x+34*s} {y+4*s} Q{x-10*s} {y+26*s} {x-50*s} {y} z",col)+c(round(x-34*s),round(y-4*s),4*s,I)
def appel(x,y,r_,col=ROOD): return c(x,y,r_,col)+lijn(f"M{x} {y-r_} q{r_*.2} {-r_*.5} {r_*.5} {-r_*.6}",HOUT3,4)
def bij(x,y,s=1): return e(x,y,13*s,9*s,OK)+lijn(f"M{x-4*s} {y-8*s} v{16*s} M{x+4*s} {y-8*s} v{16*s}",I,3)+e(x-4*s,y-14*s,9*s,6*s,"#f3f6f7")+e(x+6*s,y-14*s,9*s,6*s,"#f3f6f7")
def kraamdak(x,y,w,c1,c2,h=70):
    n=8; sw=w/n
    out=r(x,y,w,h*.8,c1)+"".join(p(f"M{x+k*sw} {y} h{sw} v{h*.8} h{-sw} z",c2) for k in range(0,n,2))
    out+="".join(p(f"M{x+k*sw} {y+h*.8} h{sw} q{-sw/2} {h*.35} {-sw} 0 z",c2 if k%2==0 else c1) for k in range(n))
    return out
def pot(x,y,s=1,col=ORANJE): return r(x-26*s,y-56*s,52*s,56*s,col,8)+r(x-22*s,y-66*s,44*s,12*s,"#c9bfa8",4)+r(x-18*s,y-40*s,36*s,20*s,"#f3e3b0",4)

# 10 Fête du hareng
u=[vlak(LUCHT),r(0,380,1600,200,"#8fb0bb"),r(0,560,1600,340,"#cdbfa9"),r(0,552,1600,26,HOUT3)]
u+=[lijn(f"M{x} {y} h{w}","#c9dde3",6) for x,y,w in [(100,430,200),(500,470,260),(900,420,180),(1300,480,200),(1150,530,240)]]
u+=[r(0,260,300,300,"#e3d6c6"),p("M0 260 h320 l-40 -60 h-280 z",M),kozijnl(60,330,70,100),kozijnl(190,330,70,100)]
for x,col in [(620,BLAUW),(1020,M)]:
    u+=[p(f"M{x-220} 470 H{x+240} L{x+170} 540 H{x-150} z",col),r(x-220,462,460,12,W),lijn(f"M{x} 462 V170",HOUT3,10),lijn(f"M{x} 200 L{x+160} 440 M{x} 200 L{x-130} 440",GR,4),r(x-90,400,100,62,W),r(x-70,415,26,24,GR)]
u+=[p("M1380 470 l30 -40 l30 40 z",W),lijn("M1410 430 v-90",HOUT3,8)]
# kraam
u+=[kraamdak(780,600,520,M,W,90),r(790,660,16,200,HOUT3),r(1274,660,16,200,HOUT3),r(790,720,500,24,HOUT2),r(800,744,480,110,"#a8743f")]
u+=[vis(x,712,.6,STAAL) for x in (850,930,1010)]+[vis(x,712,.6,ROZE) for x in (1090,)]
# grill met rook
u+=[r(1110,740,150,18,I),r(1120,758,14,100,I),r(1240,758,14,100,I),r(1100,700,170,40,"#5c2a1a",6)]
u+=[vis(1150,690,.45,STAAL2),vis(1220,690,.45,STAAL2)]
u+=[c(1180,640,26,"#d3ccc4"),c(1210,590,34,"#e3ddd5"),c(1190,530,40,"#d3ccc4"),c(1230,470,44,"#e3ddd5")]
u+=[figuur(700,860,1.35,I),figuur(1400,860,1.3,M),figuur(1500,860,1.0,GR),r(150,780,240,90,HOUT2,8),vis(210,790,.6,STAAL),vis(300,800,.6,STAAL2),vis(340,780,.6,STAAL)]
u+=[lijn(f"M{x} {y} q14 -16 28 0 q14 -16 28 0",I,4) for x,y in [(300,170),(420,120),(1200,110),(1350,200)]]
A["toerisme-fete-du-hareng-fr"]=svgo(*u)

# 11 Fête du miel
u=[vlak(LUCHT),c(1420,110,60,OK),p("M0 420 Q400 300 800 400 T1600 360 V900 H0 z","#a9b884"),p("M0 560 Q500 470 1000 540 T1600 500 V900 H0 z","#8aa064")]
def kast(x,y,s=1):
    out=r(x-10*s,y,12*s,70*s,HOUT3)+r(x+80*s,y,12*s,70*s,HOUT3)
    for k in range(3):
        out+=r(x-14*s,y-(k+1)*54*s,110*s,54*s,[W,"#e3d6c6",W][k],6)+r(x+16*s,y-(k+1)*54*s+36*s,50*s,8*s,I,3)
    out+=p(f"M{x-24*s} {y-162*s} h130 l-14 -34 h-102 z",M if k==0 else BLAUW)
    return out
u+=[kast(180,700,1.5),kast(420,720,1.4),kast(660,700,1.3)]
for x,y in [(160,420),(300,520),(450,360),(560,470),(700,380),(280,600),(520,590)]: u+=[bij(x,y,1.4)]
u+=[kraamdak(940,420,560,OK,W,90),r(950,490,16,330,HOUT3),r(1474,490,16,330,HOUT3),r(950,640,540,26,HOUT2),r(960,666,520,150,"#a8743f")]
u+=[pot(1000+k*68,640,1.1,[ORANJE,OK,"#d9a441"][k%3]) for k in range(7)]
u+=[pot(1020+k*80,810,1.0,[OK,ORANJE][k%2]) for k in range(6)]
u+=[figuur(880,860,1.3,I),figuur(1560,860,1.3,GR)]
u+=[figuur(100,880,1.3,W),e(100,688,56,12,HOUT2),p("M60 690 q40 -50 80 0 z",HOUT2),lijn("M70 690 q30 80 60 0",GR,3)]
for x,y,col in [(60,820,ROZE),(330,860,PAARS),(560,850,ROZE),(780,830,PAARS),(1560,760,OK),(1530,800,ROZE)]: u+=[lijn(f"M{x} {y} v40",G,6),bloem(x,y,22,col,OK,6)]
A["toerisme-fete-du-miel-fr"]=svgo(*u)

# 12 Fête du cidre
u=[vlak(LUCHT),p("M0 430 Q400 340 800 420 T1600 380 V900 H0 z","#a9b884"),r(0,640,1600,260,"#8aa064")]
for x,y,s in [(180,540,1.0),(1420,540,1.0),(800,500,.7)]:
    u+=[r(x-18*s,y-190*s,36*s,200*s,HOUT3),e(x,y-260*s,200*s,130*s,GL),e(x-120*s,y-210*s,120*s,90*s,G),e(x+120*s,y-210*s,120*s,90*s,GL)]
    u+=[appel(round(x+dx*s),round(y-260*s+dy*s),16*s,[ROOD,OK][k%2]) for k,(dx,dy) in enumerate([(-100,-20),(-30,40),(50,-40),(120,10),(-60,-70),(10,-90),(90,50)])]
# appelpers
u+=[r(520,640,520,40,HOUT3,6),r(540,520,480,130,HOUT2,10)]+[lijn(f"M{560+k*70} 520 v130",HOUT3,6) for k in range(7)]
u+=[r(520,300,40,340,HOUT3),r(1000,300,40,340,HOUT3),r(520,290,520,44,HOUT3,8),lijn("M780 334 V470",STAAL2,22),r(660,470,240,34,HOUT3,6)]
u+=[lijn("M690 250 H870",I,12),c(690,250,16,I),c(870,250,16,I)]+[appel(560+k*55,530,17,[ROOD,OK,G][k%3]) for k in range(8)]
u+=[p("M1040 600 l80 30 v20 h-80 z",HOUT2),lijn("M1060 640 q30 40 60 40",GR,6)]
u+=[tonneau(1250,860,200,190),tonneau(1440,880,170,160),tonneau(230,880,190,180)]
u+=[r(330,780,200,100,HOUT2,10)]+[appel(360+k*40,782,22,[ROOD,OK,ROOD,G,ROOD][k%5]) for k in range(5)]
u+=[figuur(700,850,1.3,I),figuur(870,860,1.2,M),glas(1030,880,.5,"#d9b84a")]
A["toerisme-fete-du-cidre-fr"]=svgo(*u)

# 13 Fête de la fraise
u=[vlak(LUCHT),c(1380,110,60,OK),p("M0 330 Q400 240 800 320 T1600 290 V900 H0 z","#a9b884"),r(0,380,1600,520,"#8aa064")]
for k in range(7):
    y=400+k*70; sk=.4+k*.18
    u+=[p(f"M0 {y+30*sk} Q800 {y-10*sk} 1600 {y+30*sk} V{y+55*sk} Q800 {y+20*sk} 0 {y+55*sk} z","#7a532c")]
    u+=[e(40+j*(60+k*14),y+2*sk,22*sk+10,14*sk+8,GL)+c(60+j*(60+k*14),y-4*sk,5*sk+2,ROOD) for j in range(0,26-k*2) if 40+j*(60+k*14)<1600]
u+=[kraamdak(240,330,820,ROOD,W,100),r(250,410,18,330,HOUT3),r(1030,410,18,330,HOUT3),r(250,610,810,34,HOUT2),r(260,644,790,170,"#a8743f")]
def bakje(x,y,s=1):
    out=p(f"M{x-40*s} {y-40*s} h80 l-10 40 h-60 z",HOUT2)
    out+="".join(c(round(x+dx*s),round(y-44*s+dy*s),17*s,ROOD)+c(round(x+dx*s),round(y-58*s+dy*s),6*s,G) for dx,dy in [(-24,0),(0,-8),(24,0),(-8,8),(14,8)])
    return out
u+=[bakje(310+k*88,605,1.1) for k in range(8)]+[bakje(330+k*110,760,1.2) for k in range(6)]
u+=[figuur(180,860,1.35,I),e(180,676,52,12,OK),p("M148 678 q32 -40 64 0 z",OK),figuur(1200,860,1.3,M),figuur(1320,850,1.1,GR)]
u+=[r(1380,760,160,100,HOUT2,10)]+[c(1400+k*34,762,20,ROOD)+c(1400+k*34,746,7,G) for k in range(4)]
A["toerisme-fete-de-la-fraise-fr"]=svgo(*u)

# 14 Feest van de nieuwe wijn
u=[vlak("#f0dfc8"),r(0,640,1600,260,"#d9cdbf"),tegels(640,160,"#c4b5a2")]
u+=[r(0,150,440,490,"#e3d6c6"),r(1160,150,440,490,"#e9dcc8"),r(0,130,460,28,"#8a4a3a"),r(1140,130,460,28,"#8a4a3a")]
u+=[luikpaar(x,y,70,110) for x,y in [(80,230),(260,230),(1210,230),(1380,230)]]+[kozijnl(x,y,70,110,True) for x,y in [(80,230),(260,230),(1210,230),(1380,230),(80,430),(260,430),(1210,430),(1380,430)]]
u+=[draad(0,1600,170,80,22,[OK,W,OK,M],12),draad(100,1500,290,70,18,[OK,OK,W,G],12)]
u+=[tonneau(330,700,300,260),tonneau(1270,700,300,260),tonneau(640,620,200,170),tonneau(960,620,200,170)]
u+=[r(660,500,280,22,HOUT3,6),r(700,520,12,100,HOUT3),r(890,520,12,100,HOUT3),r(560,640,480,24,HOUT3,6)]
u+=[glas(610+k*55,640,.5,[M,"#9a3b2a"][k%2]) for k in range(9)]
u+=[fles(700,500,G,.9),fles(800,500,M,.9),fles(900,500,G,.9)]
u+=[figuur(520,880,1.4,I),figuur(1060,880,1.35,M),figuur(1130,880,1.1,GR),figuur(100,880,1.3,GR),figuur(1500,880,1.3,I),glas(580,700,.5,M)]
u+=[figuur(780,760,.8,BLAUW)]
A["toerisme-fete-vin-nouveau-fr"]=svgo(*u)

out=sys.argv[1] if len(sys.argv)>1 else "."
import os; os.makedirs(out, exist_ok=True)
for k,v in A.items(): open(f"{out}/{k}.svg","w").write(v)
print(len(A))
