# Reeks agenda-beelden feesten (02-12-2026): 11 beelden. Gebruik: python3 reeks_agenda_feesten.py [uitvoermap]
import sys, math
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from teken import *
A = {}
NAVY="#14213d"; NAVY2="#1f3a5f"; BLAUW="#2a3f8f"; ROOD="#d9442e"; ORANJE="#f0a43a"; HOUT="#a8743f"; HOUT2="#c8924a"; PAARS="#5b2a6b"; DRUIF="#9bb04a"
def vlak(c): return r(0,0,1600,900,c)
def rug(x,y,s=1,f=I): return c(x,y-120*s,26*s,f)+p(f"M{x-48*s} {y} q0 {-80*s} {48*s} {-86*s} q{48*s} {6*s} {48*s} {86*s} z",f)
def teardrop(x,y,w,h,f): return p(f"M{x-w} {y} C{x-w} {y-h*.5} {x-w*.3} {y-h*.6} {x} {y-h} C{x+w*.3} {y-h*.6} {x+w} {y-h*.5} {x+w} {y} z",f)
def burst(cx,cy,R,col,n=16,r0=0.25,dot=9):
    u=""
    for k in range(n):
        a=2*math.pi*k/n; x1=cx+R*r0*math.cos(a); y1=cy+R*r0*math.sin(a); x2=cx+R*math.cos(a); y2=cy+R*math.sin(a)
        u+=lijn(f"M{x1:.0f} {y1:.0f} L{x2:.0f} {y2:.0f}",col,6)+c(round(x2),round(y2),dot,col)
        a2=a+math.pi/n; x3=cx+R*.62*math.cos(a2); y3=cy+R*.62*math.sin(a2)
        u+=c(round(x3),round(y3),dot*.7,col)
    return u+c(cx,cy,R*.1,col)
def ster(cx,cy,R,rr,f,n=8):
    pts=[]
    for k in range(2*n):
        a=math.pi*k/n-math.pi/2; q=R if k%2==0 else rr
        pts.append(f"{cx+q*math.cos(a):.0f} {cy+q*math.sin(a):.0f}")
    return p("M"+" L".join(pts)+" z",f)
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
def kroon(x,y,s=1): return p(f"M{x-16*s} {y} l-2 {-24*s} l{9*s} {12*s} l{9*s} {-20*s} l{9*s} {20*s} l{9*s} {-12*s} l-2 {24*s} z",OK)
def cadeau(x,y,s,col): return r(x-18*s,y-30*s,36*s,30*s,col,3)+lijn(f"M{x} {y-30*s} v{30*s}",OK,5)+r(x-20*s,y-38*s,40*s,10*s,OK,3)
def raamnacht(x,y,w=60,h=90): return r(x,y,w,h,OK)+lijn(f"M{x+w/2} {y} v{h} M{x} {y+h/2} h{w}",I,3)
def paard(x,y,s=1,body=W,zadel=M):
    return (r(x-60*s,y+20*s,15*s,70*s,body,6)+r(x+30*s,y+20*s,15*s,70*s,body,6)+
      p(f"M{x+30*s} {y+10*s} l{50*s} {30*s} l{-10*s} {20*s} l{-50*s} {-20*s} z",body)+
      e(x,y,75*s,38*s,body)+p(f"M{x+45*s} {y-20*s} L{x+82*s} {y-100*s} L{x+118*s} {y-86*s} L{x+88*s} {y-6*s} z",body)+
      p(f"M{x+80*s} {y-100*s} L{x+142*s} {y-74*s} Q{x+152*s} {y-56*s} {x+134*s} {y-52*s} L{x+92*s} {y-76*s} z",body)+
      p(f"M{x+84*s} {y-100*s} l{4*s} {-26*s} l{16*s} {18*s} z",body)+c(round(x+112*s),round(y-76*s),5*s,I)+
      p(f"M{x+80*s} {y-96*s} q{-26*s} {20*s} {-6*s} {56*s} q{-4*s} {-34*s} {20*s} {-46*s} z",M)+
      p(f"M{x-70*s} {y-10*s} q{-40*s} {20*s} {-30*s} {70*s} q{20*s} {-40*s} {44*s} {-52*s} z",M)+
      r(x-34*s,y-48*s,60*s,22*s,zadel,8))
def vaandel(x,ytop,h,col,w=70):
    return lijn(f"M{x} {ytop-10} V{ytop+h}",HT,6)+c(x,ytop-14,9,OK)+r(x+3,ytop+6,w,h*.55,col,3)+p(f"M{x+3} {ytop+6+h*.55} h{w} l{-w/2} 18 l{-w/2} -18 z",col)

# 1 vuurwerk boven de rivier
u=[vlak(NAVY)]
u+=[c(x,y,4,W) for x,y in [(120,80),(380,40),(700,70),(1000,40),(1450,90),(250,200),(1500,260),(60,320),(900,160)]]
u+=[burst(520,300,250,OK,18),burst(1120,260,280,M,20),burst(850,420,150,W,14,dot=7),burst(1420,140,100,"#7d9ad6",12,dot=6)]
u+=[r(0,640,1600,260,NAVY2)]
u+=[r(0,520,1600,120,"#0d1530")]
u+=[r(x,y,w,h,"#0d1530") for x,y,w,h in [(40,440,120,120),(200,400,100,160),(330,470,140,90),(1180,430,130,130),(1330,390,110,170),(1470,450,110,110)]]
u+=[r(x,y,16,22,OK) for x,y in [(70,470),(110,470),(230,430),(260,430),(230,480),(1210,460),(1250,460),(1360,420),(1360,470),(1500,480)]]
# brug met bogen
u+=[r(480,520,700,120,"#3a3f55"),r(470,500,720,26,"#2a2f45")]
u+=[p(f"M{x} 640 v-60 a60 60 0 0 1 120 0 v60 z",NAVY2) for x in (510,650,790,930,1060)]
# weerspiegeling
u+=[lijn(f"M{x} {y} h{w}",col,8) for x,y,w,col in [(420,700,160,OK),(520,740,100,OK),(1020,690,200,M),(1120,740,120,M),(820,780,80,W),(300,820,140,OK),(1250,820,160,M),(720,860,120,W)]]
u+=[p("M600 830 q90 20 190 0 l-20 24 h-150 z",GR),lijn("M690 830 v-60",I,5),p("M690 770 l40 40 h-40 z",W)]
u+=[figuur(1000,640,.45,"#0d1530"),figuur(1060,640,.4,"#0d1530"),figuur(120,640,.5,"#0d1530")]
A["toerisme-vuurwerk-rivier-fr"]=svgo(*u)

# 2 guinguette aan het water
u=[vlak("#f1dcc0"),r(0,380,1600,260,"#8fb0bb"),r(0,640,1600,260,ZA),r(0,630,1600,24,HOUT)]
u+=[lijn(f"M{x} {y} h{w}","#c9dde3",6) for x,y,w in [(860,430,200),(1100,480,260),(940,540,160),(1300,420,180),(760,590,140)]]
u+=[boom(1420,640,1.3,GL),p("M1380 460 q-30 160 -10 260 M1450 470 q30 150 8 240 M1500 480 q40 140 10 200","none",f'stroke="{GL}" stroke-width="12"')]
# hut
u+=[r(80,230,560,410,"#e3d6c6"),p("M60 240 L360 90 L660 240 Z",M),r(110,330,160,310,"#7a532c"),r(330,350,260,150,"#9fb6bf"),lijn("M460 350 v150 M330 425 h260",ZA,4),r(310,500,300,26,HOUT)]
u+=[p(f"M{90+i*70} 260 h70 v50 q-35 30 -70 0 z",[M,W][i%2]) for i in range(8)]
u+=[r(300,555,300,70,HOUT2,6)]
u+=[draad(100,1200,230,60,14,[OK,M,W,G]),draad(640,1500,300,50,12,[OK,W,M,G])]
u+=[r(1198,230,12,420,"#7a532c")]
def tafel(x,y,s=1):
    return (r(x-6*s,y,12*s,110*s,"#7a532c")+e(x,y,120*s,32*s,M)+e(x,y,70*s,18*s,W)+r(x-60*s,y+100*s,120*s,10*s,"#7a532c")+glas(x-30*s,y-4*s,.6*s)+glas(x+36*s,y-2*s,.6*s,OK)
      +r(x-190*s,y+30*s,70*s,12*s,HOUT)+r(x-175*s,y+42*s,10*s,60*s,HOUT)+r(x+120*s,y+30*s,70*s,12*s,HOUT)+r(x+165*s,y+42*s,10*s,60*s,HOUT))
def glas(x,y,s=1,f="#9a3b2a"):
    return p(f"M{x-30*s} {y-90*s} h{60*s} q0 {60*s} {-30*s} {64*s} q{-30*s} {-4*s} {-30*s} {-64*s} z","#f3f6f7")+p(f"M{x-27*s} {y-60*s} h{54*s} q0 {30*s} {-27*s} {32*s} q{-27*s} {-2*s} {-27*s} {-32*s} z",f)
u+=[figuur(840,660,.7,GR),figuur(960,670,.7,I),tafel(900,720,1.0)]
u+=[tafel(1280,800,.8),figuur(1100,790,.85,M)]
A["toerisme-guinguette-water-fr"]=svgo(*u)

# 3 bal musette
u=[vlak("#f0dfc8"),r(0,660,1600,240,"#d9cdbf")]
u+=[tegels(660,140,"#c4b5a2")]
u+=[r(0,160,420,500,"#e3d6c6"),r(1180,160,420,500,"#e9dcc8"),r(0,140,430,26,"#8a4a3a"),r(1170,140,430,26,"#8a4a3a")]
u+=[kozijn(x,y,70,110) for x,y in [(60,220),(220,220),(60,420),(220,420),(1220,220),(1380,220),(1220,420),(1380,420)]]
u+=[r(x-10,y,90,16,GR) for x,y in [(50,205),(210,205),(1210,205),(1370,205)]]
u+=[lampions(0,800,150,60,9,[M,OK,W,G,BLAUW]),lampions(800,1600,150,60,9,[OK,M,G,W,BLAUW]),lampions(120,1480,300,70,12,[W,M,OK,BLAUW,G])]
# podium
u+=[r(400,590,800,100,HOUT,8),r(400,590,800,20,HOUT2,6)]
# accordeonist met groot accordeon
u+=[r(560,545,130,46,"#7a532c",4),figuur(640,545,1.45,I)]
u+=[r(690,330,90,230,M,14)]
u+=[r(780+i*34,342+i*3,30,206-i*6,[W,"#e7dfd8"][i%2],4) for i in range(6)]
u+=[r(984,330,100,230,M,14)]
u+=[c(1034,372+k*34,10,W) for k in range(5)]+[r(700,370+k*34,60,18,W,3) for k in range(5)]
# dansers
u+=[figuur(190,880,1.45,I),figuur(285,880,1.45,M),figuur(1270,880,1.4,BLAUW),figuur(1370,880,1.4,GR)]
u+=[r(1010,700,170,18,HOUT,4),r(1085,718,16,120,HOUT),glas(1040,700,.6),glas(1140,700,.6,OK)]
A["toerisme-bal-musette-plein-fr"]=svgo(*u)

# 4 praalwagen carnaval
u=[vlak("#dcecf2"),r(0,700,1600,200,"#9a9188"),r(0,300,260,400,"#e3d6c6"),r(1340,300,260,400,"#e9dcc8")]
u+=[kozijn(70,380,70,100),kozijn(70,540,70,100),kozijn(1430,380,70,100),kozijn(1430,540,70,100)]
# wagen
u+=[r(240,560,1120,120,M,6),r(240,560,1120,24,OK,4)]
u+=[p(f"M{260+i*80} 680 l40 60 l40 -60 z",[OK,W,G,BLAUW][i%4]) for i in range(14)]
u+=[c(x,730,62,I)+c(x,730,26,GR) for x in (400,620,980,1200)]
# torenmasker
u+=[r(700,440,200,120,BLAUW,8),r(740,330,120,120,OK,8)]
u+=[p("M560 420 Q800 120 1040 420 Q1000 500 920 470 Q860 420 800 440 Q740 420 680 470 Q600 500 560 420 z",M)]
u+=[p("M640 400 q40 -30 100 -10 q-20 50 -70 50 q-30 -5 -30 -40 z",W),p("M960 400 q-40 -30 -100 -10 q20 50 70 50 q30 -5 30 -40 z",W)]
u+=[p("M610 330 q-60 -120 20 -190 q-10 90 50 150 z",G),p("M780 200 q-20 -100 20 -150 q30 60 10 150 z",OK),p("M990 330 q60 -120 -20 -190 q10 90 -50 150 z",BLAUW)]
u+=[lijn("M610 390 q40 -40 80 -10 M990 390 q-40 -40 -80 -10",I,5),lijn("M760 360 l40 40 l40 -40",I,5)]
u+=[figuur(380,560,.75,GR),figuur(1100,560,.75,I)]
u+=[ellipse for ellipse in []]
bal=[(300,300,M),(340,230,OK),(1280,280,BLAUW),(1240,200,G),(200,160,G),(1420,150,M)]
u+=[lijn(f"M{x} {y+30} q10 60 -10 120",GR,3)+e(x,y,28,36,col) for x,y,col in bal]
u+=[lijn("M0 200 q200 80 400 0 t400 0 t400 0 t400 0",ROOD,8),lijn("M0 240 q200 -60 400 0 t400 0 t400 0 t400 0",BLAUW,6)]
u+=[c(x,y,7,col) for x,y,col in [(500,260,OK),(560,310,M),(1060,280,G),(1130,230,OK),(450,380,BLAUW),(1180,360,M),(620,200,W),(990,190,W)]]
u+=[rug(560,900,.9,GR),rug(1020,890,.9,M)]
A["toerisme-carnaval-praalwagen-fr"]=svgo(*u)

# 5 vreugdevuur Saint-Jean
u=[vlak("#2d2a4a"),r(0,430,1600,120,"#5a3a4a"),r(0,540,1600,360,"#4a3d36")]
u+=[c(220,150,56,"#efe8d8"),c(240,140,50,"#2d2a4a")]
u+=[c(x,y,4,W) for x,y in [(500,80),(800,40),(1100,100),(1400,60),(1500,200),(660,180),(960,230)]]
u+=[c(800,560,360,"#7a4a44")]
u+=[r(1180,260,110,300,"#5a4a58"),p("M1160 270 L1235 150 L1310 270 z","#3a3040"),r(1225,330,26,50,OK)]
u+=[r(1300,380,200,180,"#5a4a58"),p("M1290 390 L1400 310 L1510 390 z","#3a3040"),r(1380,440,40,120,"#3a3040")]
u+=[r(100,380,260,180,"#5a4a58"),p("M90 390 L230 300 L370 390 z","#3a3040"),r(180,450,40,110,OK)]
# stapel
u+=[p("M640 700 L960 700 L900 560 L700 560 z","#6a3f22"),r(630,690,350,34,"#7a532c",16),r(660,650,300,34,HT,16),r(690,610,240,34,"#7a532c",16),r(720,570,180,34,HOUT,16)]
u+=[r(580,720,100,26,"#7a532c",13),r(940,716,100,26,"#7a532c",13)]
# vlammen
u+=[teardrop(800,580,170,420,ROOD),teardrop(700,580,110,300,ROOD),teardrop(910,580,110,330,ROOD),teardrop(800,580,120,330,ORANJE),teardrop(740,580,70,220,ORANJE),teardrop(870,580,70,240,ORANJE),teardrop(800,580,60,220,OK),teardrop(800,580,28,110,W)]
u+=[c(x,y,s,OK) for x,y,s in [(640,300,7),(960,260,6),(760,180,5),(880,120,6),(560,420,6),(1040,380,7),(700,230,4),(930,330,5)]]
# figuren rond
u+=[figuur(380,830,1.1,I),figuur(480,780,.9,I),figuur(1200,830,1.1,I),figuur(1090,780,.9,I),figuur(560,860,.7,I),figuur(1020,860,.7,I),figuur(300,740,.7,I),figuur(1300,740,.7,I)]
A["toerisme-vreugdevuur-saint-jean-fr"]=svgo(*u)

# 6 fête des vendanges
u=[vlak("#e2eef0"),c(1350,140,70,OK),p("M0 470 Q400 330 800 430 T1600 380 V900 H0 z","#a9b884")]
u+=[p("M0 560 Q500 450 1000 540 T1600 500 V900 H0 z","#8aa064")]
for i in range(5):
    yy=470+i*30
    u+=[lijn(f"M{40+i*20} {yy} q300 -40 600 -10 t600 -10","#5d7a4f",8)]
    u+=[c(100+i*260+j*20,yy-8+((j*7)%5),9,[PAARS,DRUIF][j%2]) for j in range(0) ]
u+=[r(0,700,1600,200,ZA),tegels(700,160,"#d3c5b3")]
# kar
u+=[r(380,520,760,40,HOUT,6),r(400,380,720,170,HOUT2,10)]
u+=[lijn(f"M{x} 380 v170",HOUT,5) for x in (500,620,740,860,980)]
u+=[lijn("M1120 540 L1400 600 h40",HT,14)]
for cx,cy,col in [(440,370,PAARS),(520,330,DRUIF),(600,360,PAARS),(680,320,PAARS),(760,350,DRUIF),(840,320,PAARS),(920,350,PAARS),(1000,330,DRUIF),(1080,370,PAARS),(560,290,PAARS),(660,270,DRUIF),(760,290,PAARS),(860,270,PAARS),(960,290,DRUIF),(1040,300,PAARS),(740,240,PAARS),(840,230,DRUIF)]:
    u+=[c(cx,cy,42,col)]
u+=[p("M720 250 q20 -50 60 -30 q-10 40 -60 30 z",G),p("M840 230 q30 -50 70 -20 q-20 40 -70 20 z",G)]
u+=[lijn(f"M{x-6} {y-12} q10 -8 18 4",W,3) for x,y in [(520,330),(680,320),(920,350)]]
u+=[c(x,640,100,I)+c(x,640,86,HOUT)+c(x,640,22,HT)+"".join(lijn(f"M{x} 640 l{86*math.cos(k*math.pi/4):.0f} {86*math.sin(k*math.pi/4):.0f}",I,6) for k in range(8)) for x in (500,1000)]
# vat en manden
u+=[e(1300,780,90,24,HOUT2),r(1210,640,180,140,HOUT2,10),r(1210,670,180,14,I),r(1210,730,180,14,I),e(1300,640,90,24,HOUT),
    r(200,750,170,100,HOUT2,10),e(285,750,85,20,"#7a532c"),c(250,742,24,PAARS),c(290,735,24,DRUIF),c(325,742,24,PAARS)]
u+=[figuur(1450,870,.8,GR)]
A["toerisme-fete-des-vendanges-fr"]=svgo(*u)

# 7 fête du pain
u=[vlak("#f3e8dc"),r(0,640,1600,260,"#d9cdbf")]
u+=[r(440,110,130,150,"#9a3b2a"),r(425,95,160,26,GR,6),*[c(510+k*14,60-k*0,30+k*6,"#e7e2da") for k in range(0)],c(500,60,34,"#e7e2da"),c(560,20,28,"#efe8e1")]
u+=[p("M160 700 L160 460 Q160 220 500 220 Q840 220 840 460 L840 700 z","#c4774f"),r(130,670,740,50,"#8a4a3a",6)]
u+=[*[lijn(f"M{160+(k%2)*40} {300+k*60} h{680-(k%2)*80}","#a6603c",4) for k in range(6)]]
u+=[p("M360 700 L360 520 Q360 400 500 400 Q640 400 640 520 L640 700 z",I),p("M400 700 L400 540 Q400 460 500 460 Q600 460 600 540 L600 700 z",ROOD),p("M440 700 L440 580 Q440 520 500 520 Q560 520 560 580 L560 700 z",ORANJE),p("M470 700 L470 620 Q470 570 500 570 Q530 570 530 620 L530 700 z",OK)]
u+=[figuur(960,770,1.2,I),r(925,555,70,30,W,10),r(935,520,50,40,W,10),lijn("M930 700 L560 690",HT,14),e(540,690,48,20,"#d9a441")]
# tafel met broden
u+=[r(1130,690,420,28,HOUT,6),r(1160,718,26,150,HOUT),r(1500,718,26,150,HOUT)]
u+=[e(1200+k*70,670,40,26,OK) for k in range(0)]
u+=[e(1200,666,52,30,"#d9a441"),e(1300,666,52,30,"#e3c26b"),e(1400,666,52,30,"#d9a441"),*[lijn(f"M{x-20} 660 l12 -10 M{x} 660 l12 -10",ZA,4) for x in (1200,1300,1400)]]
u+=[p("M1160 620 l180 -30 l10 24 l-180 30 z","#d9a441"),p("M1360 590 l160 20 l-6 24 l-160 -20 z","#e3c26b")]
u+=[r(190,770,200,90,"#a8743f",12),*[e(235+k*50,770,26,20,"#d9a441") for k in range(3)],*[lijn(f"M{225+k*50} 766 l10 -8",ZA,3) for k in range(3)]]
A["toerisme-fete-du-pain-broodoven-fr"]=svgo(*u)

# 8 dorpsmaaltijd lange tafels
u=[vlak("#f1e3cc"),r(0,430,1600,470,"#d9cdbf")]
def plataan(x,s=1): return r(x-18*s,260*s,36*s,420*s,"#c9bfa8")+e(x,170*s+60,200*s,150*s,GL)+p(f"M{x-8*s} {420*s} l-10 -30 M{x+6*s} {500*s} l14 -24",GR)
u+=[r(100,170,36,500,"#c9bfa8"),e(118,170,210,150,GL),r(800,160,36,510,"#c9bfa8"),e(818,150,230,160,GL),r(1450,170,36,500,"#c9bfa8"),e(1468,170,210,150,GL)]
u+=[draad(100,1480,340,80,22,[BLAUW,W,M]) ]
# wimpels
u+=[p(f"M{60+i*66} {300+int(70*math.sin(math.pi*(i/23.0)))} l34 0 l-17 46 z",[BLAUW,W,M][i%3]) for i in range(24)]
# achterste rij
u+=[figuur(x,560,.8,col) for x,col in [(330,GR),(460,I),(600,M),(740,GR),(900,I),(1040,BLAUW),(1180,GR),(1320,I)]]
u+=[r(120,540,1360,30,W),r(160,570,18,60,HOUT),r(1420,570,18,60,HOUT)]
u+=[r(120,640,1360,20,"#c9bfa8")]
# voorste rij
u+=[figuur(x,780,1.05,col) for x,col in [(260,I),(480,M),(700,GR),(940,I),(1160,BLAUW),(1380,GR)]]
u+=[r(60,730,1480,40,W),r(100,770,28,130,HOUT),r(1470,770,28,130,HOUT)]
u+=[r(200,850,1200,24,"#c9bfa8")]
for x in (300,560,820,1080,1340):
    u+=[e(x,736,34,10,"#eef1f4")]
u+=[r(x,670,22,64,G,6)+r(x+6,650,10,22,G,3) for x in (420,900,1240)]
u+=[r(660,700,90,32,OK,12),e(705,700,45,12,"#d9a441"),r(1010,700,90,32,OK,12),e(1055,700,45,12,"#d9a441")]
u+=[glas(x,736,.55,M) for x in (350,610,1130)]
u+=[glas(x,556,.45,OK) for x in (520,820,1260)]
A["toerisme-dorpsmaaltijd-lange-tafels-fr"]=svgo(*u)

# 9 draaimolen
u=[vlak("#f1dcc0"),r(0,700,1600,200,"#d9cdbf")]
u+=[r(0,300,320,400,"#e3d6c6"),p("M0 300 h320 l-30 -60 h-260 z",M),*[p(f"M{i*64} 300 h32 v46 q-16 20 -32 0 z",W) for i in range(5)]]
u+=[r(1300,330,300,370,"#e9dcc8"),p("M1300 330 h300 v-70 h-300 z",BLAUW),*[r(1320+i*60,350,30,50,[OK,M,W,G][i%4],4) for i in range(4)]]
u+=[ellipse for ellipse in []]
u+=[lampions(0,320,200,40,5,[OK,M],16),lampions(1280,1600,200,40,5,[OK,W],16)]
# molen
u+=[r(600,170,24,200,HT),p("M612 120 L626 170 L598 170 z",OK)]
u+=[p("M290 360 L612 120 L934 360 z",M),*[p(f"M{612+(k-4)*0} 120 L{290+k*80.5} 360 L{290+(k+1)*80.5} 360 z",[M,W][k%2]) for k in range(8)]]
u+=[r(270,360,684,40,OK,6)]
u+=[c(300+k*53,380,10,W) for k in range(13)]
u+=[r(290,400,640,40,"#7a532c",4)]
u+=[r(290,440,640,230,"#e7dfd8"),*[r(300+k*80,450,70,210,[BLAUW,"#9fb6bf"][k%2],4) for k in range(8)]]
u+=[r(520,160,0,0,I)]
u+=[r(250,670,720,50,HOUT,10),e(612,720,380,30,HOUT2)]
# paarden op stangen
for x,y,col in [(380,600,W),(830,570,"#e3d6c6")]:
    u+=[lijn(f"M{x+20} {y-80} V{y+80}",OK,10)]
    u+=[paard(x,y,1.25,col,M if col==W else BLAUW)]
u+=[lijn("M610 440 V670",OK,14)]
u+=[figuur(1100,800,.9,I),figuur(1170,810,.55,GR),e(1170,640,30,38,M),lijn("M1170 678 q-10 60 0 120",GR,3),e(1215,610,30,38,OK),lijn("M1215 648 q-10 80 -20 150",GR,3)]
A["toerisme-draaimolen-kermis-fr"]=svgo(*u)

# 10 kerststal
u=[vlak(NAVY)]
u+=[c(x,y,4,W) for x,y in [(120,80),(330,200),(560,60),(1000,100),(1240,60),(1450,210),(1500,90),(80,380),(1540,420)]]
u+=[p("M0 640 Q300 520 700 600 T1600 580 V900 H0 z","#2a3a5f")]
u+=[r(0,700,1600,200,"#4a3d36"),p("M440 700 L440 420 L800 260 L1160 420 L1160 700 z","#2a2f45")]
u+=[r(460,430,680,270,"#3a2f2a")]
u+=[p("M380 450 L800 230 L1220 450 L1200 490 L800 290 L400 490 z",HOUT2),p("M360 470 L800 240 L1240 470 l-20 30 L800 300 L380 500 z","#c9a27a")]
u+=[*[lijn(f"M{440+k*80} {440-k*4+abs(k-4)*0} l{-10} 40","#9a6a3a",3) for k in range(0)]]
u+=[r(440,420,34,290,"#7a532c"),r(1126,420,34,290,"#7a532c"),r(440,420,720,24,"#7a532c")]
u+=[p("M470 760 Q800 690 1130 760 L1160 830 L440 830 z",OK),*[lijn(f"M{480+k*45} 790 l22 -20",HOUT,4) for k in range(14)]]
# kribbe
u+=[r(690,630,220,36,"#7a532c",6),p("M700 630 L900 630 L880 580 L720 580 z","#7a532c"),lijn("M700 630 L660 700 M900 630 L940 700",HOUT,10),*[lijn(f"M{730+k*30} 626 l12 -34",OK,5) for k in range(6)]]
u+=[e(800,586,80,12,OK)]
# ster
u+=[ster(800,120,100,34,OK,8),c(800,120,26,W)]
u+=[lijn("M800 220 L800 262",OK,6)]
# os
u+=[e(560,690,100,52,"#8a6a4a"),r(480,700,22,80,"#8a6a4a",8),r(600,700,22,80,"#8a6a4a",8),p("M630 650 q40 -30 70 10 l10 50 l-50 20 z","#8a6a4a"),p("M660 650 q-20 -40 0 -50 M700 660 q30 -30 20 -50","none",f'stroke="{I}" stroke-width="8"'),c(690,690,5,I),e(500,670,24,30,"#8a6a4a")]
# ezel
u+=[e(1040,700,90,44,GR),r(970,710,18,70,GR,8),r(1090,710,18,70,GR,8),p("M1000 660 q-40 -10 -50 30 q40 -10 50 -30 z",GR),p("M1090 670 l50 -40 l30 20 l-20 70 l-60 -10 z",GR),p("M1110 640 l-14 -64 l30 40 z",GR),p("M1140 636 l14 -64 l-6 70 z",GR),c(1150,690,5,I)]
# koningen
for x,col in [(300,M),(190,G),(1320,BLAUW)]:
    u+=[p(f"M{x-52} 860 q10 -170 52 -190 q42 20 52 190 z",col),c(x,682,24,I),kroon(x,668,1.0)]
u+=[cadeau(300,850,1.1,OK),cadeau(190,860,1.1,W),cadeau(1320,850,1.1,ORANJE)]
u+=[lijn("M1450 500 v200",GR,8),p("M1430 500 h40 l-6 -40 h-28 z",OK),c(1450,486,10,OK)]
A["toerisme-kerststal-santons-fr"]=svgo(*u)

# 11 processie door de straat
u=[vlak("#e8d3b4"),p("M800 250 L1000 250 L1000 680 L800 680 z","#f1e3cc")]
u+=[p("M0 0 L560 120 L560 680 L0 900 z","#d6c7b4"),p("M1600 0 L1040 120 L1040 680 L1600 900 z","#cdbfa9")]
u+=[p("M0 900 L560 680 L1040 680 L1600 900 z","#b8a48a")]
u+=[p("M560 120 L640 160 L640 660 L560 680 z","#c4b49c"),p("M1040 120 L960 160 L960 660 L1040 680 z","#bcab93")]
u+=[p("M640 160 L960 160 L960 660 L640 660 z","#e3d6c6")]
u+=[p("M640 160 L700 190 L700 650 L640 660 z","#c9b8a8"),p("M960 160 L900 190 L900 650 L960 660 z","#c1b09c")]
u+=[p("M700 190 L900 190 L900 650 L700 650 z","#efe6da")]
# ramen links/rechts
for y,h,x,w in [(240,200,60,170),(560,230,60,170)]:
    u+=[p(f"M{x} {y} h{w} v{h} h-{w} z",GR),lijn(f"M{x+w/2} {y} v{h} M{x} {y+h/2} h{w}",ZA,4)]
    u+=[p(f"M{1600-x-w} {y} h{w} v{h} h{w*0} z","none")]
u+=[r(60,240,170,200,GR),r(60,560,170,230,GR),r(1370,240,170,200,GR),r(1370,560,170,230,GR)]
u+=[r(230,240,50,200,G),r(10,240,50,200,G),r(1540,240,50,200,G),r(1320,240,50,200,G)]
u+=[lijn("M145 240 v200 M60 340 h170 M145 560 v230 M60 675 h170 M1455 240 v200 M1370 340 h170 M1455 560 v230 M1370 675 h170",ZA,4)]
u+=[r(590,300,40,80,GR),r(590,420,40,80,GR),r(970,300,40,80,GR),r(970,420,40,80,GR),r(720,230,60,90,GR),r(820,230,60,90,GR),r(720,400,60,90,GR),r(820,400,60,90,GR)]
u+=[lampions(640,960,200,50,5,[OK,W],12)]
# kasseien
u+=[lijn(f"M{800+(k-6)*40} 680 L{800+(k-6)*140} 900","#9a8774",3) for k in range(13)]+[lijn(f"M0 {y} h1600","#9a8774",3) for y in (720,770,840)]
# optocht, van ver naar dichtbij
def lant(x,y,s,col=I):
    top=y-290*s
    return lijn(f"M{x+34*s} {y} V{top}",HT,6)+r(x+22*s,top-4,24*s,34*s,OK,4)+c(round(x+34*s),round(top+14),9*s,W)
rijen=[(700,.34,[790,850,910]),(720,.4,[760,840,920]),(790,.55,[700,810,920,1030]),(900,.85,[360,520,1080,1240]),]
for y,s,xs in rijen:
    for k,x in enumerate(xs):
        col=[I,M,GR,BLAUW][(k+int(y/10))%4]
        u+=[figuur(x,y,s,col)]
        if k%2==0: u+=[lant(x,y,s)]
u+=[vaandel(620,330,300,M,76),vaandel(960,360,260,G,64),vaandel(1190,480,320,OK,80),vaandel(430,500,330,BLAUW,84)]
u+=[figuur(520,860,1.1,M),figuur(1160,880,1.1,I),figuur(600,780,.8,I),figuur(1030,770,.8,GR)]
A["toerisme-processie-straat-fr"]=svgo(*u)

out=sys.argv[1] if len(sys.argv)>1 else "."
import os; os.makedirs(out, exist_ok=True)
for k,v in A.items(): open(f"{out}/{k}.svg","w").write(v)
print(len(A))
