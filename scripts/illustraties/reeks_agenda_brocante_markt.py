# Reeks agenda-beelden brocante en markt (02-12-2026): 18 beelden. Gebruik: python3 reeks_agenda_brocante_markt.py [uitvoermap]
import sys, math
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from teken import *
A = {}
CU = "#b8693a"; CUL = "#d98a52"; HOUT = "#a8743f"; HOUTD = "#7a532c"; KIST = "#c8924a"; GLAS = "#e4eef0"; BLAUW = "#2a3f8f"
TOM = "#c8402e"; WORT = "#e9822b"; KOOL = "#7fae5a"; AUB = "#5a3a6a"

def lucht(c="#e9f0ef"): return r(0,0,1600,900,c)
def vlak(c): return r(0,0,1600,900,c)
def rug(x,y,s=1,f=I): return c(x,y-120*s,26*s,f)+p(f"M{x-48*s} {y} q0 {-80*s} {48*s} {-86*s} q{48*s} {6*s} {48*s} {86*s} z",f)
def doorzichtig(x,y,rr,col,op=.3): return f'<circle cx="{x}" cy="{y}" r="{rr}" fill="{col}" fill-opacity="{op}" stroke="none"/>'
def ring(x,y,rr,col=I,w=6): return f'<circle cx="{x}" cy="{y}" r="{rr}" fill="none" stroke="{col}" stroke-width="{w}"/>'
def luifel(x,y,w,h=60,n=8,c1=M,c2=W):
    sw = w/n; o = p(f"M{x-24} {y} L{x+36} {y-80} H{x+w-36} L{x+w+24} {y} z", c1)
    for i in range(n):
        o += p(f"M{x+i*sw:.1f} {y} h{sw:.1f} v{h} a{sw/2:.1f} {sw/2:.1f} 0 0 1 {-sw:.1f} 0 z", c1 if i%2==0 else c2)
    return o
def palen(x,w,yt,yb): return r(x-7,yt,14,yb-yt,GR)+r(x+w-7,yt,14,yb-yt,GR)
def tafel(x,y,w,bodem,cloth=W,top=HOUT):
    return r(x+14,y,16,bodem-y,HOUTD)+r(x+w-30,y,16,bodem-y,HOUTD)+r(x+6,y+14,w-12,bodem-y-70,cloth,4)+r(x,y,w,18,top,4)
def kist(x,y,w,h,col=KIST): return r(x,y,w,h,col,4)+lijn(f"M{x+4} {y+h/3} h{w-8} M{x+4} {y+2*h/3} h{w-8}",HOUTD,2.5)
def fles(x,y,h,col,cap=HOUT):
    w = h*.32; bh = h*.62
    return r(x-w*.16,y-h,w*.32,h-bh+8,col,3)+r(x-w/2,y-bh,w,bh,col,w/3)+r(x-w*.2,y-h-8,w*.4,12,cap,3)+r(x-w*.3,y-bh*.75,w*.6,bh*.4,W,3)
def weck(x,y,s=1,inhoud="#e3c26b"):
    w = 80*s; h = 100*s
    return (r(x-w/2,y-h,w,h,GLAS,10*s)+r(x-w/2+8*s,y-h*.72,w-16*s,h*.64,inhoud,6*s)
            +r(x-w/2-2*s,y-h-4*s,w+4*s,12*s,"#c8402e",4)+r(x-w/2-5*s,y-h-22*s,w+10*s,18*s,"#c9cdd1",5)
            +lijn(f"M{x+w/2+8*s} {y-h-14*s} v{h*.6}",GR,5))
def lamp(x,y,s=1,col=M,voet=GR):
    return (e(x,y-6*s,38*s,12*s,voet)+r(x-6*s,y-120*s,12*s,114*s,voet)+p(f"M{x-62*s} {y-118*s} l{22*s} {-88*s} h{80*s} l{22*s} {88*s} z",col))
def glas(x,y,s=1,f="#9a3b2a"):
    return p(f"M{x-30*s} {y-90*s} h{60*s} q0 {60*s} {-30*s} {64*s} q{-30*s} {-4*s} {-30*s} {-64*s} z","#f3f6f7")+p(f"M{x-27*s} {y-60*s} h{54*s} q0 {30*s} {-27*s} {32*s} q{-27*s} {-2*s} {-27*s} {-32*s} z",f)+r(x-3*s,y-26*s,6*s,26*s,"#c9cdd1")+r(x-20*s,y-4*s,40*s,6*s,"#c9cdd1",3)
def tomaat(x,y,rr=30,col=TOM): return c(x,y,rr,col)+p(f"M{x-rr*.5} {y-rr*.8} l{rr*.5} {rr*.35} l{rr*.5} {-rr*.35} l{-rr*.5} {-rr*.1} z",GL)
def wortel(x,y,s=1): return p(f"M{x-14*s} {y} h{28*s} l{-14*s} {110*s} z",WORT)+p(f"M{x-14*s} {y} q{14*s} {-40*s} {28*s} 0 z",GL)
def kool(x,y,rr=44,col=KOOL): return c(x,y,rr,col)+lijn(f"M{x-rr*.6} {y+rr*.5} q{rr*.6} {-rr*1.3} {rr*1.2} 0 M{x} {y+rr*.9} v{-rr*1.5}","#4f8a3f",3)
def aubergine(x,y,s=1): return e(x,y,26*s,50*s,AUB)+p(f"M{x-22*s} {y-38*s} q{22*s} {-30*s} {44*s} 0 l{-22*s} {10*s} z",GL)
def paprika(x,y,s=1,col="#e3c26b"): return p(f"M{x-30*s} {y-30*s} q{30*s} {-26*s} {60*s} 0 q{10*s} {40*s} {-14*s} {64*s} q{-16*s} {10*s} {-32*s} 0 q{-24*s} {-24*s} {-14*s} {-64*s} z",col)+r(x-4*s,y-46*s,8*s,18*s,GL,2)
def boom_plataan(x,y):
    patch = "".join(e(x+dx,y-h,16,28,"#b8b09a") for dx,h in [(-8,150),(10,260),(-6,350)])
    return r(x-34,y-420,68,420,ZA)+patch
def kroon(x,y,s=1): return e(x-130*s,y,210*s,130*s,G)+e(x+130*s,y+10*s,210*s,130*s,GL)+e(x,y-70*s,230*s,120*s,G)
def vloerstenen(y=700,col="#d9cdbf"): return grond(y,col)+"".join(lijn(f"M{x} {y+20} h50 M{x+30} {y+90} h60 M{x-10} {y+160} h70","#c4b6a4",3) for x in range(40,1600,170))

# 1 brocante onder platanen
def tf(x,y,w,items): return tafel(x,y,w,720)+items
A["toerisme-brocante-plein-platanen-fr"]=svgo(lucht("#eaf0ee"),
 r(80,300,640,420,"#e9dcc8"),r(900,340,640,380,"#e3d6c6"),kozijn(160,380,90,130),kozijn(560,380,90,130),kozijn(960,420,90,120),kozijn(1380,420,90,120),
 luik(150,380,10,130),vloerstenen(),
 boom_plataan(250,730),boom_plataan(800,740),boom_plataan(1350,730),kroon(250,200),kroon(800,170,1.05),kroon(1350,200),
 tf(330,590,400,r(350,470,40,120,"#7d9ad6",)+r(358,440,24,34,"#7d9ad6",3)+lamp(470,590,.9,M)+r(560,520,70,70,HOUT,4)+e(670,585,50,10,W)+e(670,572,50,10,W)+e(670,559,50,10,W)),
 tf(880,590,400,r(900,490,90,100,"#c9b8a8",6)+c(945,490,34,OK)+r(1030,500,120,90,"#e3c26b",4)+r(1040,510,100,60,W,3)+fles(1200,590,100,"#3f6b4a")+fles(1235,590,80,"#9a3b2a")),
 rug(560,860,1.15,GR),rug(1100,880,1.2,M),figuur(1460,850,.9,I),figuur(170,860,.9,GR))

# 2 kofferbakmarkt
def groot(k,cx,cy,inh): return f'<g transform="translate({cx} {cy}) scale({k}) translate({-cx} {-cy})">{inh}</g>'
def auto(x0,y,col,flip=False):
    body = p(f"M{x0} {y-50} V{y-140} L{x0+90} {y-232} H{x0+280} L{x0+365} {y-150} L{x0+445} {y-140} Q{x0+462} {y-135} {x0+460} {y-100} V{y-50} z",col)
    raam_ = p(f"M{x0+100} {y-150} L{x0+135} {y-212} H{x0+262} L{x0+322} {y-150} z","#cfe3ee")
    luikje = p(f"M{x0+86} {y-236} L{x0+4} {y-352} L{x0+32} {y-372} L{x0+120} {y-246} z",col)+p(f"M{x0+30} {y-345} L{x0+8} {y-348} L{x0+80} {y-262} L{x0+104} {y-250} z","#cfe3ee")
    ruimte = p(f"M{x0} {y-140} L{x0+88} {y-232} V{y-150} z","#4a423e")
    wielen = "".join(c(x0+wx,y-40,46,I)+c(x0+wx,y-40,20,GR) for wx in (95,365))
    strip = r(x0+330,y-120,120,24,GR,4)+r(x0,y-80,460,12,GR,0)
    s = ruimte+luikje+body+raam_+strip+wielen
    if flip: s = f'<g transform="translate({2*x0+460} 0) scale(-1 1)">{s}</g>'
    return s
A["toerisme-kofferbakmarkt-fr"]=svgo(lucht("#e8f0ec"),p("M0 520 Q400 400 900 480 T1600 440 V900 H0 z","#a9b884"),
 *[boom(x,600,s) for x,s in [(120,.9),(760,.7),(1500,1.0)]],r(0,640,1600,260,"#bfcfa9"),
 groot(1.3,330,760,auto(100,760,M,True)),groot(1.3,1270,760,auto(1040,760,W,False)),
 p("M590 820 L1030 820 L1060 880 L560 880 z","#e3c26b"),lijn("M620 835 h400 M610 850 h420",M,5),
 kist(640,770,110,52)+kist(760,780,90,42,"#c8924a"),weck(900,822,.9,"#9a3b2a"),fles(960,822,120,"#3f6b4a"),boekstapel(870,822,3,.5) if False else 
 r(700,650,220,18,HOUT,4)+r(712,668,12,150,HOUTD)+r(896,668,12,150,HOUTD)+r(720,590,60,60,HOUT,4)+weck(850,650,.55)+fles(810,650,90,"#9a3b2a"),
 figuur(560,880,.7,GR),rug(1120,890,.85,I))

# 3 servies en koperen pannen
def pan(x,w,h,yb=150):
    return (r(x-6,110,12,yb-110,CU)+r(x-w/2,yb,w,h,CU,14)+r(x-w/2,yb,w,16,CUL,6)+r(x-w/2+10,yb+h*.4,w-20,10,CUL,4)+c(x,104,10,GR))
A["toerisme-brocante-servies-koper-fr"]=svgo(vlak("#efe6da"),r(0,640,1600,260,HOUT),
 r(60,100,1480,16,GR,6),*[pan(x,w,h) for x,w,h in [(200,150,130),(400,110,160),(590,180,110),(800,130,150),(1010,170,120),(1190,110,170),(1380,150,130)]],
 r(60,560,1480,36,HOUTD,8),r(120,596,1360,100,W,6),lijn("M120 640 h1360",BLAUW,10),
 *[e(260,560-i*22,110,26,W)+e(260,552-i*22,92,18,"#f3ece4")+lijn(f"M168 {558-i*22} q92 14 184 0",BLAUW,4) for i in range(5)],
 e(640,500,120,70,W)+r(520,440,240,50,W,0)+e(640,440,120,36,"#f3ece4")+e(640,404,70,22,W)+c(640,376,18,BLAUW)+lijn("M520 480 q-60 -20 -70 30",BLAUW,10)+lijn("M760 480 q60 -20 70 30",BLAUW,10)+lijn("M540 520 h200",BLAUW,6),
 *[e(950+i*150,546,76,16,W)+p(f"M{920+i*150} 546 v-50 q30 40 60 0 v50 z",W)+lijn(f"M{982+i*150} 515 q26 0 26 22 t-26 22",I,6) for i in range(3)],
 p("M1310 560 l-20 -190 h200 l-20 190 z",CU)+r(1280,360,240,22,CUL,6)+lijn("M1500 380 q80 0 70 90 t-70 70",CU,18))

# 4 commode op de stoep
def stoel(x,y,s=1):
    return (r(x,y-250*s,14*s,250*s,HOUTD)+r(x+90*s,y-120*s,14*s,120*s,HOUTD)+r(x+10*s,y-250*s,12*s,12*s,HOUTD)
            +r(x-6*s,y-130*s,116*s,18*s,HOUT,4)+r(x,y-250*s,10*s,10*s,HOUTD)+lijn(f"M{x+7*s} {y-240*s} q{50*s} {-10*s} {10*s} {-60*s}","none",1)
            +r(x+2*s,y-250*s,14*s,130*s,HOUT)+r(x+4*s,y-232*s,10*s,10,HOUTD)+lijn(f"M{x+10*s} {y-232*s} v{100*s}",OK,6))
A["toerisme-brocante-commode-stoep-fr"]=svgo(vlak("#e9dcc8"),r(0,0,1600,40,"#c9b8a8"),*[lijn(f"M0 {y} h1600","#d6c7b4",3) for y in range(120,700,110)],
 r(110,160,260,540,G,6),r(140,190,200,200,"#2a6a3a",4),c(320,450,12,OK),
 p("M0 700 h1600 v200 h-1600 z","#cfc3b3"),r(0,690,1600,24,"#b8a48a"),
 plant(450,700,GL),
 stoel(1240,790,1.1),stoel(1420,780,.9),
 r(1150,480,70,20,"#e3d6c6"),
 p("M560 450 h640 v26 h-640 z",HOUTD),r(580,476,600,210,HOUT,6),
 *[r(600,492+i*64,560,54,"#b8864f",6)+c(880,519+i*64,13,OK)+r(870,512+i*64,20,12,I) for i in range(3)],
 p("M600 686 q-10 70 -30 100 h60 q10 -50 20 -100 z",HOUTD),p("M1160 686 q10 70 30 100 h-60 q-10 -50 -20 -100 z",HOUTD),
 lamp(680,450,1.1,"#e3c26b"),r(800,380,80,70,"#c9b8a8",6)+p("M840 380 q-30 -50 -60 -70 M840 380 q0 -60 20 -80 M840 380 q40 -40 70 -50","none",'stroke="#2f6b3a" stroke-width="7"')+c(780,310,16,M)+c(860,300,16,OK)+c(910,330,16,M),
 *[r(1000+i*30,410-i*0,28,40,[M,BLAUW,G][i]) for i in range(3)],
 figuur(300,870,.85,GR))

# 5 kratten met flessen en weckpotten
kl = ["#3f6b4a","#b8742a","#9fc3d0","#3f6b4a","#6b4a2a"]
def krat_flessen(x,w,top,n,hh=220):
    fl = "".join(fles(x+30+i*(w-60)/(n-1),top+90,hh-i%3*30,kl[(i+int(x/10))%5]) for i in range(n))
    return fl+kist(x,top,w,150)
A["toerisme-brocante-flessen-weckpotten-fr"]=svgo(vlak("#e9dcc8"),*[lijn(f"M0 {y} h1600","#d6c7b4",3) for y in range(60,900,100)],
 r(0,700,1600,200,"#cfc3b3"),
 r(60,372,1480,24,HOUT,6),r(100,396,18,300,HOUTD),r(1482,396,18,300,HOUTD),
 *[weck(150+i*136,372,1.25,col) for i,col in enumerate(["#9a3b2a","#7fae5a","#e9a23b",GLAS,"#9a3b2a","#c9a27a","#7fae5a","#e9a23b",GLAS,"#9a3b2a"])],
 krat_flessen(90,460,560,7),krat_flessen(580,440,560,6),krat_flessen(1060,450,560,7),
 kist(120,720,420,130),kist(570,730,420,120),kist(1020,720,420,130))

# 6 bak met platen en boeken
def plaat_hoes(x,y,w,col,dek):
    return r(x,y,w,w,col,4)+c(x+w/2,y+w/2,w*.28,dek)+c(x+w/2,y+w/2,w*.08,W)
def bak_platen():
    o = ""
    cols = [M,BLAUW,OK,G,GR,M,"#c47a4a"]
    for i in range(7):
        o += r(130+i*98+((i*7)%5),250+(i%3)*30,150,260,cols[i],4)+c(205+i*98,340+(i%3)*30,38,I)+c(205+i*98,340+(i%3)*30,12,W if i%2 else OK)
    o += c(520,250,120,I)+ring(520,250,95,GR,4)+ring(520,250,60,GR,3)+c(520,250,36,M)+c(520,250,7,W)
    return o
A["toerisme-brocante-platen-boeken-fr"]=svgo(vlak("#efe6da"),r(0,690,1600,210,"#c9b8a8"),
 r(60,520,800,40,HOUT,6),r(90,560,60,150,HOUTD),r(770,560,60,150,HOUTD),
 bak_platen(),r(100,430,780,170,KIST,6),lijn("M100 470 h780 M100 520 h780",HOUTD,3),
 r(940,520,560,40,HOUT,6),r(970,560,50,150,HOUTD),r(1430,560,50,150,HOUTD),
 *[r(960+i*50,300+((i*37)%60),44,240-((i*37)%60),[M,BLAUW,G,OK,GR,"#c47a4a",M,BLAUW,OK,G,GR][i],3)+r(964+i*50,330+((i*37)%60),36,10,W,2) for i in range(11)],
 p("M1520 520 l-20 -80 l-160 0 z","none"),r(1330,430,170,90,"#c47a4a",3)+r(1330,520,0,0,W),
 r(1000,440,360,90,"#9a3b2a",3) if False else "",
 boekstapel(1060,520,4,1.2) if False else "")
# boekstapel (lokaal)
def boekstapel(x,y,n=4,s=1):
    kl2=[M,BLAUW,G,OK,GR]; u=""; yy=y
    for i in range(n):
        w=(170+((i*37)%50))*s; h=36*s; u+=r(x+((i*13)%20)*s,yy-h,w,h,kl2[i%5],3)+r(x+((i*13)%20)*s+8*s,yy-h+9*s,w-16*s,7*s,W,2); yy-=h
    return u
A["toerisme-brocante-platen-boeken-fr"]=svgo(vlak("#efe6da"),r(0,690,1600,210,"#c9b8a8"),
 r(60,540,840,40,HOUT,6),r(100,580,60,130,HOUTD),r(800,580,60,130,HOUTD),
 bak_platen(),r(100,420,800,120,KIST,6),lijn("M100 460 h800 M100 500 h800",HOUTD,3),
 r(960,540,540,40,HOUT,6),r(990,580,50,130,HOUTD),r(1420,580,50,130,HOUTD),
 boekstapel(1000,540,6,1.0),boekstapel(1250,540,4,.9),
 r(1200,160,300,230,"#e3d6c6",8)+lijn("M1230 220 h240 M1230 270 h200 M1230 320 h220","#c9b8a8",6) if False else "")

# 7 oude fiets bij emaille kannen
def wiel(cx,cy,rr):
    spaken = "".join(lijn(f"M{cx} {cy} l{rr*.92*math.cos(k*math.pi/9):.1f} {rr*.92*math.sin(k*math.pi/9):.1f} M{cx} {cy} l{-rr*.92*math.cos(k*math.pi/9):.1f} {-rr*.92*math.sin(k*math.pi/9):.1f}",GR,2.5) for k in range(9))
    return spaken+ring(cx,cy,rr,I,18)+ring(cx,cy,rr,"#6f6660",9)+ring(cx,cy,rr-18,I,2)+c(cx,cy,16,GR)
def kan(x,y,s=1):
    return (e(x,y,60*s,12*s,W)+r(x-60*s,y-150*s,120*s,150*s,W,12*s)+r(x-62*s,y-176*s,124*s,30*s,BLAUW,6)+r(x-60*s,y-14*s,120*s,14*s,BLAUW,6)
            +lijn(f"M{x+60*s} {y-130*s} q{60*s} 0 {50*s} {70*s} t{-50*s} {50*s}",BLAUW,14)+c(x-46*s,y-200*s,0.1,W)+e(x,y-196*s,56*s,12*s,W)+c(x,y-224*s,14*s,BLAUW))
fr = lambda d: lijn(d,I,24)+lijn(d,M,15)
A["toerisme-brocante-fiets-emaille-fr"]=svgo(vlak("#e9dcc8"),*[lijn(f"M0 {y} h1600","#d6c7b4",3) for y in range(90,700,110)],
 vloerstenen(720,"#cfc3b3"),
 wiel(470,590,165),wiel(960,590,165),
 fr("M470 590 L650 590 L610 360 L470 590 M650 590 L900 390 L610 360 M900 390 L960 590"),
 lijn("M900 390 L880 310 Q940 270 1000 296",I,14),lijn("M880 312 L860 296",I,14),
 e(610,346,58,16,GR)+r(600,346,20,20,I),lijn("M650 590 l30 40",I,12),r(655,630,60,16,I,4),
 p("M930 270 h150 l-22 100 h-106 z","#c8924a")+lijn("M945 300 h120 M940 335 h120","#7a532c",4)+p("M960 270 l90 -70 l24 24 l-80 70 z","#d9a860"),
 plant(300,720,GL) if False else "",
 tafel(1210,560,290,720,W),kan(1290,560,1.0),kan(1420,560,.8) if False else "",
 e(1400,556,70,16,W),p("M1340 556 l10 -60 h100 l10 60 z",W),r(1334,496,126,16,BLAUW,5) if False else "",
 e(1420,548,64,40,BLAUW)+e(1420,540,56,32,W),
 p("M1180 220 h0 a110 110 0 0 0 220 0 z",W)+r(1170,214,240,16,BLAUW,6)+c(1290,170,12,GR)+lijn("M1290 170 v-60",GR,5),
 figuur(120,860,.8,GR) if False else "")

# 8 kraam met lampen en spiegels
def hanglamp(x,y0,y1,col):
    return lijn(f"M{x} {y0} V{y1}",I,4)+p(f"M{x-60} {y1+70} q10 -70 60 -70 q50 0 60 70 z",col)+c(x,y1+80,12,OK)
def spiegel(x,y,w,h,lijst=OK):
    return e(x,y,w/2+18,h/2+18,lijst)+e(x,y,w/2,h/2,"#cfe3ee")+p(f"M{x-w*.3} {y+h*.1} L{x-w*.05} {y-h*.3}","none")+lijn(f"M{x-w*.28} {y-h*.1} l{w*.22} {-h*.2}","#faf7f4",8)
A["toerisme-brocante-lampen-spiegels-fr"]=svgo(vlak("#efe6da"),vloerstenen(720,"#d9cdbf"),
 luifel(120,170,1360,64,16,M,W),palen(150,1300,170,730),
 *[hanglamp(x,240,300+(i%2)*40,col) for i,(x,col) in enumerate([(320,"#e3c26b"),(520,M),(720,W),(1100,"#e3c26b"),(1300,M)])],
 doorzichtig(720,400,120,OK,.35),doorzichtig(320,380,100,OK,.3),
 spiegel(1010,480,250,400),spiegel(280,500,170,230,HOUT),
 tafel(200,590,900,730,"#e3d6c6"),
 *[lamp(x,590,s,col) for x,s,col in [(300,1.0,M),(470,.8,"#e3c26b"),(640,1.1,W),(820,.85,M)]],
 lamp(1330,730,1.9,"#e3c26b","#6f6660"),
 p("M1180 730 q-10 -250 60 -250 q70 0 60 250 z","none"),
 figuur(1130,860,.8,GR))

# 9 vide-grenier met parasols op een sportveld
def parasol(x,y,rr,c1,c2):
    o = lijn(f"M{x} {y} v{rr*1.15}",GR,8)
    o += p(f"M{x-rr} {y} Q{x} {y-rr*.85} {x+rr} {y} q{-rr*.25} {rr*.1} {-rr*.5} 0 q{-rr*.25} {rr*.1} {-rr*.5} 0 q{-rr*.25} {rr*.1} {-rr*.5} 0 q{-rr*.25} {rr*.1} {-rr*.5} 0 z",c1)
    o += p(f"M{x-rr*.5} {y-rr*.38} Q{x} {y-rr*.7} {x+rr*.5} {y-rr*.38} L{x+rr*.3} {y} H{x-rr*.3} z",c2)
    return o
def kraamtje(x,y,w,s=1):
    return (r(x,y,w,14*s,HOUT,3)+r(x+8,y+14*s,12*s,100*s,HOUTD)+r(x+w-20*s,y+14*s,12*s,100*s,HOUTD)
            +r(x+w*.1,y-40*s,50*s,40*s,M,3)+r(x+w*.4,y-60*s,36*s,60*s,OK,3)+c(x+w*.75,y-24*s,24*s,BLAUW if False else "#7d9ad6"))
A["toerisme-vide-grenier-sportveld-fr"]=svgo(lucht("#e6eff2"),p("M0 360 Q600 300 1600 350 V900 H0 z","#a9b884"),
 *[boom(x,400,s) for x,s in [(120,.7),(320,.6),(1180,.65),(1460,.75)]],
 r(0,380,1600,40,"#7d9067"),*[lijn(f"M{x} 380 v40","#5d7a4f",2) for x in range(0,1600,24)],
 r(0,420,1600,480,"#bfcfa9"),
 lijn("M0 520 H1600",W,8),lijn("M200 520 L90 900 M1400 520 L1510 900",W,8),ring(800,700,150,W,8),lijn("M800 520 V900",W,8),
 r(700,330,200,110,"none"),lijn("M690 420 V300 H910 V420",W,14),lijn("M700 300 L690 420 M900 300 L910 420",GR,3),
 *[kraamtje(x,y,w,s) for x,y,w,s in [(200,640,260,1),(640,610,240,.9),(1100,650,280,1.05)]],
 parasol(330,520,190,M,W),parasol(760,500,170,OK,W),parasol(1240,540,200,GR,W),
 parasol(520,780,0.1,M,M) if False else "",
 figuur(120,860,.9,I),figuur(560,880,.95,GR),rug(980,890,1.0,M),figuur(1460,870,.85,I))

# 10 oude markthal
def balk(d,w=26): return lijn(d,I,w+8)+lijn(d,HOUT,w)
def kraam_hal(x,w,kleur):
    return (palen(x,w,470,720)+luifel(x,470,w,44,8,kleur,W)+tafel(x+20,620,w-40,740,kleur if False else "#e3d6c6")
            +kist(x+30,590,100,50)+kist(x+150,590,100,50)+kist(x+270,590,100,50)
            +"".join(c(x+50+i*30,584,13,TOM) for i in range(3))+"".join(c(x+170+i*30,584,13,KOOL) for i in range(3))+"".join(c(x+290+i*30,584,13,OK) for i in range(3)))
A["toerisme-markthal-oud-fr"]=svgo(vlak("#eadfce"),
 *[lijn(f"M0 {y} h1600","#d6c7b4",3) for y in range(380,700,40)],
 r(0,330,1600,370,"#e3d6c6"),
 p("M120 330 L800 40 L1480 330 Z","#efe6da"),
 balk("M120 330 L800 60 L1480 330"),balk("M120 330 H1480"),balk("M800 60 V330",30),balk("M800 330 L460 195"),balk("M800 330 L1140 195"),balk("M460 330 L460 195",18),balk("M1140 330 L1140 195",18),
 *[p(f"M{x-14} 330 h28 v18 l-28 0 z",HOUTD) for x in (460,1140)],
 *[p(f"M{x} 640 V440 a80 80 0 0 1 160 0 V640 z","#cfe3ee")+lijn(f"M{x+80} 360 V640 M{x} 520 h160",GR,5) for x in (330,1110)],
 r(130,330,56,370,HOUT,4),r(1414,330,56,370,HOUT,4),r(135,330,46,20,HOUTD,2),
 *[lijn(f"M{x} 330 V400",I,4)+p(f"M{x-40} 460 q10 -60 40 -60 q30 0 40 60 z",I)+doorzichtig(x,480,70,OK,.3) for x in (420,800,1180)],
 vloerstenen(700,"#d9cdbf"),
 kraam_hal(180,500,M),kraam_hal(920,520,G),
 rug(780,880,1.0,GR),rug(860,850,.8,I),figuur(1470,880,.8,M))

# 11 groentekraam met kisten
A["toerisme-markt-groentekraam-fr"]=svgo(vlak("#efe6da"),vloerstenen(740,"#d9cdbf"),
 luifel(100,130,1400,70,10,G,W),palen(130,1340,130,760),
 lijn("M600 210 v60",GR,4),lijn("M800 210 v60",GR,4),p("M580 270 h240 l-30 18 h-180 z",GR),lijn("M700 270 v50",I,5),
 r(110,540,1380,26,HOUT,6),r(130,566,1340,200,"#f3ece4",6),
 *[kist(x,560+d*0,300,130) for x,d in [(130,0),(450,0),(770,0),(1090,0)]] if False else "",
 *[kist(x,520,300,150) for x in (140,470,800,1130)],
 *[tomaat(180+(i%4)*60,500-(i//4)*10+(i%2)*6,28) for i in range(8)],
 *[wortel(500+i*52,430+(i%2)*10,1.15) for i in range(5)],
 *[kool(860+(i%3)*80,490-(i//3)*60,40) for i in range(5)],
 *[aubergine(1180+i*66,495,1.0) for i in range(3)],
 *[paprika(1330+i*40,530-i*0,1.0,["#e3c26b","#c8402e","#7fae5a"][i]) for i in range(3)] if False else "",
 *[kist(x,640,300,110,"#b8864f") for x in (140,470,800,1130)],
 *[paprika(x,650,1.1,col) for x,col in [(180,"#e3c26b"),(250,TOM),(320,KOOL),(520,TOM),(590,"#e3c26b"),(660,TOM),(850,KOOL),(920,TOM),(1170,"#e3c26b"),(1240,KOOL),(1310,TOM)]],
 rug(1500,900,1.2,I) if False else "")

# 12 kaaskraam
def kaasrad(x,y,w,h,col=OK,gaten=True):
    o = r(x,y,w,h,col,6)+e(x+w/2,y,w/2,h*.35,"#f1d98f")+e(x+w/2,y+h,w/2,h*.35,col)
    o = p(f"M{x} {y} v{h} a{w/2} {h*.35} 0 0 0 {w} 0 v{-h} z",col)+e(x+w/2,y,w/2,h*.35,"#f1d98f")
    if gaten: o += c(x+w*.3,y+2,w*.05,"#d8b24c")+c(x+w*.6,y-4,w*.06,"#d8b24c")+c(x+w*.45,y+h*.45,w*.045,"#c9a03a")
    return o
A["toerisme-markt-kaaskraam-fr"]=svgo(vlak("#efe6da"),vloerstenen(740,"#d9cdbf"),
 luifel(100,130,1400,70,10,M,W),palen(130,1340,130,760),
 r(150,250,1300,20,HOUT,4),*[kaasrad(200+i*200,230,160,50,[OK,"#f1d98f","#e3c26b"][i%3]) for i in range(6)] if False else "",
 *[kaasrad(220,200,200,60),kaasrad(240,150,160,50) if False else "",kaasrad(1180,200,200,60)],
 r(110,520,1380,26,HOUT,6),r(130,546,1340,220,"#f3ece4",6),lijn("M130 600 h1340",M,8),
 kaasrad(180,420,300,100),kaasrad(210,340,240,80,"#f1d98f"),
 kaasrad(560,430,260,90,"#e3c26b"),
 p("M880 510 L1120 510 L1120 430 Z",OK)+p("M880 510 L1120 430 L1120 410 L890 440 z","#f1d98f")+c(1020,486,12,"#d8b24c")+c(1070,470,9,"#d8b24c"),
 p("M1180 510 h260 v-110 q-130 -90 -260 0 z","#cfe3ee")+r(1170,500,280,20,HOUTD,4)+kaasrad(1220,500,180,60)+lijn("M1300 410 q0 -30 20 -30",GR,5) if False else "",
 p("M1160 520 h280 v-130 q-140 -90 -280 0 z","#dbe9ee")+kaasrad(1210,500,180,56)+c(1300,334,12,GR),
 r(560,480,0,0,W),lijn("M860 540 l60 -10",GR,6) if False else "",
 kaasrad(590,560,200,70,"#f3ece4",False) if False else "",
 *[e(260+i*60,690,22,14,W) for i in range(0)],
 *[p(f"M{x} 700 h50 v-50 a25 12 0 0 0 -50 0 z","#f3ece4") for x in (200,270,340)],
 r(900,620,180,16,HOUTD,3)+p("M910 620 l70 -70 l-4 70 z","#a89a88"))

# 13 olijven en kruiden
def schaal_olijven(x,y,w,col,rr=14):
    o = p(f"M{x} {y} h{w} l-30 90 h{-w+60} z","#c9b8a8" if False else "#e3d6c6")+e(x+w/2,y,w/2,22,"#cdbfae")
    for i in range(int(w/rr/1.7)):
        for j in range(2):
            o += c(x+rr+i*rr*1.7+(j%2)*rr*.8,y-6-j*rr*.9,rr*.8,col)
    return o
def lavendel(x,y,s=1):
    o = lijn(f"M{x} {y} L{x} {y+90*s}","#6a8a4a",5)+"".join(lijn(f"M{x} {y+40*s} l{dx*s} {-30*s}","#6a8a4a",4) for dx in (-20,0,20))
    o += "".join(e(x+dx*s,y+8*s-abs(dx)*.2*s,10*s,28*s,"#8a6ab5") for dx in (-20,0,20))+r(x-8*s,y+90*s,16*s,10*s,M,3)
    return o
A["toerisme-markt-olijven-kruiden-fr"]=svgo(vlak("#f3e9d4"),vloerstenen(740,"#d9cdbf"),
 luifel(100,130,1400,70,10,"#e3c26b",W),palen(130,1340,130,760),
 lijn("M150 215 H1450",GR,5),*[lavendel(x,222,1.15) for x in range(220,1450,150)],
 r(110,500,1380,26,HOUT,6),r(130,526,1340,240,"#e3c26b",6),*[lijn(f"M{x} 526 v240","#2a3f8f",6) for x in range(190,1340,120)],
 schaal_olijven(160,470,300,"#5d7a2f"),schaal_olijven(520,470,300,"#2a2428"),schaal_olijven(880,470,300,"#6a3f5a"),
 *[r(1230,390,80,110,GLAS,8)+r(1236,430,68,64,"#5d7a2f",6)+r(1226,380,88,16,"#c9cdd1",4)+weck(1360+i*0,500,0.01) if False else "" for i in range(1)],
 r(1210,400,90,100,GLAS,10)+r(1218,440,74,52,"#5d7a2f",6)+r(1204,386,102,16,"#c9cdd1",4),r(1320,420,80,80,GLAS,10)+r(1328,452,64,40,"#2a2428",6)+r(1314,406,92,16,"#c9cdd1",4),
 p("M180 700 q0 -60 40 -80 h120 q40 20 40 80 z","#c9a27a")+e(280,620,80,16,"#8a6ab5")+e(280,610,70,12,"#a58ac5"),
 p("M460 700 q0 -60 40 -80 h120 q40 20 40 80 z","#c9a27a")+e(560,620,80,16,"#6a8a4a")+e(560,610,70,12,"#8aae6a"),
 p("M740 700 q0 -60 40 -80 h120 q40 20 40 80 z","#c9a27a")+e(840,620,80,16,"#e3c26b")+e(840,610,70,12,"#f1d98f"))

# 14 bloemenkraam
def emmer(x,y,w=130,h=110): return p(f"M{x-w/2} {y-h} h{w} l-14 {h} h{-w+28} z","#a9b0b4")+r(x-w/2-4,y-h-8,w+8,14,"#c9cdd1",5)+lijn(f"M{x-w/2+8} {y-h*.5} h{w-16}",GR,3)
def bloem(x,y,rr,col,hart=OK): return "".join(c(x+rr*.9*math.cos(k*math.pi/3),y+rr*.9*math.sin(k*math.pi/3),rr*.55,col) for k in range(6))+c(x,y,rr*.5,hart)
def boeket(x,y,h,cols,n=5,hart=OK):
    o = ""
    pos = [(-60,-h*.82),(-20,-h*.98),(30,-h*.88),(70,-h*.72),(0,-h*.7),(-45,-h*.6)]
    for i in range(n):
        dx,dy = pos[i]
        o += lijn(f"M{x+dx*.2} {y} L{x+dx} {y+dy}","#4f8a3f",7)
    for i in range(n):
        dx,dy = pos[i]; o += bloem(x+dx,y+dy,26,cols[i%len(cols)],hart)
    return o
A["toerisme-markt-bloemenkraam-fr"]=svgo(vlak("#f3ece4"),vloerstenen(740,"#d9cdbf"),
 luifel(100,110,1400,70,10,G,W),palen(130,1340,110,770),
 r(130,560,1340,26,HOUT,6),r(150,586,1300,180,"#e3d6c6",4),
 r(180,400,1240,24,HOUT,6),r(200,424,18,140,HOUTD),r(1382,424,18,140,HOUTD),
 *[boeket(x,560,300,cols) for x,cols in [(220,[M,"#f3ece4"]),(420,["#e8a0a8","#faf7f4"]),(620,[OK,WORT]),(820,[M,OK]),(1020,["#e8a0a8","#f3ece4"]),(1220,[WORT,M])]],
 *[emmer(x,586) for x in (220,420,620,820,1020,1220)],
 *[boeket(x,424,220,cols,4) for x,cols in [(300,["#8a6ab5","#f3ece4"]),(540,[M,"#e8a0a8"]),(780,[OK,W]),(1000,["#8a6ab5",M]),(1260,["#e8a0a8",OK])]],
 *[emmer(x,424,100,70) for x in (300,540,780,1000,1260)],
 plant(110,760,GL) if False else "",
 p("M1400 760 q10 -50 40 -50 h60 q-5 50 -30 50 z","#7d9ad6")+lijn("M1500 712 q40 -20 50 -50",GR,8))

# 15 avondmarkt met lampionnen en lange tafels
def lampion(x,y,rr,col):
    return (doorzichtig(x,y,rr*1.9,OK,.2)+lijn(f"M{x} {y-rr*1.1} v-18",I,3)+e(x,y,rr,rr*1.1,col)
            +lijn(f"M{x-rr*.5} {y-rr*.95} Q{x-rr*.4} {y} {x-rr*.5} {y+rr*.95} M{x+rr*.5} {y-rr*.95} Q{x+rr*.4} {y} {x+rr*.5} {y+rr*.95}",I,2.5)
            +r(x-rr*.34,y-rr*1.16,rr*.68,10,I,2)+r(x-rr*.34,y+rr*1.06,rr*.68,10,I,2))
def tafel_lang(x,y,w):
    return r(x,y,w,20,HOUT,5)+r(x+20,y+20,18,180,HOUTD)+r(x+w-38,y+20,18,180,HOUTD)
def kaars(x,y):
    return doorzichtig(x,y-34,38,OK,.35)+r(x-9,y-24,18,24,W,3)+p(f"M{x} {y-52} q10 14 0 26 q-10 -12 0 -26",OK)
DK = "#171318"
A["toerisme-avondmarkt-lampionnen-fr"]=svgo(vlak("#33406a"),r(0,380,1600,520,"#2a3358"),
 *[doorzichtig(x,300,r_,"#e9c46a",.12) for x,r_ in [(300,260),(800,300),(1300,260)]],
 r(60,260,300,440,"#262033"),r(1240,230,300,470,"#262033"),r(700,300,200,400,"#262033"),
 *[r(x,y,36,52,OK) for x,y in [(110,310),(210,310),(110,420),(210,420),(1290,290),(1390,290),(1290,410),(1390,410),(760,350),(820,350)]],
 *[c(x,y,3,W) for x,y in [(100,60),(400,110),(620,40),(900,80),(1200,50),(1450,120),(1550,40),(250,180)]],
 r(0,700,1600,200,"#3a3a52"),
 lijn("M0 120 Q400 260 800 130 T1600 150",I,4),lijn("M0 230 Q400 340 800 230 T1600 250",I,4),
 *[lampion(x,y,26,col) for x,y,col in [(110,185,M),(250,225,OK),(400,242,W),(560,224,M),(700,186,OK),(860,168,W),(1020,190,M),(1180,222,OK),(1330,236,W),(1480,214,M),
    (80,290,OK),(230,325,M),(400,338,W),(570,318,OK),(720,280,M),(870,262,W),(1030,285,OK),(1190,312,M),(1340,322,W),(1500,304,OK)]],
 *[figuur(x,640,1.25,DK) for x in (240,520,830,1130,1400)],
 tafel_lang(60,640,1480),r(40,636,1520,8,W if False else HOUT,0),
 r(70,660,1460,60,"#e3d6c6",4),
 r(50,830,1500,26,HOUT,6),r(90,856,22,60,HOUTD),r(1480,856,22,60,HOUTD),
 *[e(x,632,34,9,W) for x in range(160,1500,150)],
 *[glas(x,640,.5,"#9a3b2a") for x in range(220,1500,300)],
 *[fles(x,640,80,"#3f6b4a") for x in (470,1070)],
 *[kaars(x,640) for x in (340,720,1000,1300)])

# 16 marché au gras
def gans(x,y,s=1):
    o = ""
    o += p(f"M{x-90*s} {y-60*s} q-40 {-6*s} -50 {-26*s} q50 {-4*s} 70 {-14*s} z",W)
    o += lijn(f"M{x+55*s} {y-70*s} q{50*s} {-20*s} {44*s} {-110*s}",I,46*s)+lijn(f"M{x+55*s} {y-70*s} q{50*s} {-20*s} {44*s} {-110*s}",W,38*s)
    o += e(x,y-65*s,105*s,62*s,W)+p(f"M{x-40*s} {y-90*s} q{50*s} {-30*s} {100*s} {10*s} q{-40*s} {30*s} {-100*s} {-10*s} z","#f3ece4")
    o += e(x+103*s,y-190*s,30*s,22*s,W)+p(f"M{x+127*s} {y-198*s} l{50*s} {10*s} l{-48*s} {16*s} z",WORT)+c(x+108*s,y-196*s,5*s,I)
    o += r(x-26*s,y-6*s,10*s,-0*s+30*s,WORT)+r(x+30*s,y-6*s,10*s,30*s,WORT)+p(f"M{x-40*s} {y+24*s} h40 l-4 8 h-34 z",WORT)+p(f"M{x+20*s} {y+24*s} h44 l-4 8 h-38 z",WORT)
    return o
def eend(x,y,s=1):
    o = e(x,y-45*s,80*s,44*s,"#8a6a45")+p(f"M{x-76*s} {y-56*s} l{-34*s} {-12*s} l{30*s} {-8*s} z","#6a4e30")
    o += e(x+30*s,y-48*s,36*s,18*s,"#a58560")
    o += e(x+66*s,y-96*s,26*s,24*s,G)+r(x+52*s,y-76*s,28*s,10*s,W,3)+r(x+56*s,y-82*s,16*s,36*s,"#8a6a45")
    o += p(f"M{x+86*s} {y-98*s} l{36*s} {8*s} l{-34*s} {10*s} z",OK)+c(x+72*s,y-102*s,4*s,I)
    o += r(x-20*s,y-8*s,8*s,26*s,WORT)+r(x+20*s,y-8*s,8*s,26*s,WORT)+p(f"M{x-32*s} {y+18*s} h32 l-3 7 h-26 z",WORT)+p(f"M{x+12*s} {y+18*s} h32 l-3 7 h-26 z",WORT)
    return o
def foie(x,y,s=1):
    return e(x,y,100*s,22*s,"#f3ece4")+e(x-30*s,y-14*s,46*s,22*s,"#e9c9a0")+e(x+30*s,y-10*s,50*s,24*s,"#e0b98a")+e(x,y-22*s,38*s,15*s,"#efd5b0")+e(x-34*s,y-22*s,18*s,6*s,"#f6e7cf")+e(x+32*s,y-20*s,18*s,6*s,"#f0dcc0")
A["toerisme-marche-au-gras-fr"]=svgo(vlak("#efe6da"),r(0,700,1600,200,"#d9cdbf"),
 luifel(100,100,1400,66,10,M,W),palen(130,1340,100,770),
 r(0,740,700,160,"#e3c26b"),*[lijn(f"M{x} 745 l30 30 M{x+40} 745 l-20 40","#c9a03a",3) for x in range(10,680,60)],
 r(60,640,640,22,HOUT,5),*[r(x,520,14,140,HOUTD) for x in (80,200,330,450,570,680)],lijn("M60 560 H700 M60 620 H700",HOUTD,6),
 gans(240,740,1.35),eend(500,745,1.15),gans(560,790,0.01) if False else "",
 r(760,470,780,24,HOUT,6),r(780,494,740,240,W,4),lijn("M780 560 h740",M,8),
 *[e(x,480,150,26,"#e3d6c6") for x in (900,1150,1400)] if False else "",
 e(930,460,150,30,"#e3d6c6"),foie(930,450,1.35),e(1200,460,150,30,"#e3d6c6"),foie(1200,450,1.35),e(1450,470,120,26,"#e3d6c6"),foie(1450,462,1.05),
 *[weck(x,470,.6,"#e9c9a0") for x in (800,1060)] if False else "",
 *[weck(x,622,.7,"#e9c9a0") for x in (840,940,1040,1140,1240)],
 r(770,640,740,12,HOUT,4) if False else "")

# 17 truffelmarkt met mandjes
def truffel(x,y,rr):
    o = c(x,y,rr,"#3b2f2a")
    for dx,dy in [(-.4,-.3),(.3,-.4),(0,.1),(-.3,.4),(.45,.3),(.1,-.7)]: o += c(x+dx*rr,y+dy*rr,rr*.1,"#6b5a4e")
    return o
def mand(x,y,w,h):
    o = p(f"M{x-w/2} {y-h} h{w} l{-w*.1} {h} h{-w*.8} z",KIST)
    o += lijn(f"M{x-w*.46} {y-h*.66} h{w*.92} M{x-w*.42} {y-h*.33} h{w*.84}",HOUTD,3)+"".join(lijn(f"M{x+i*w*.2} {y-h} l{-w*.02} {h}",HOUTD,3) for i in range(-2,3))
    o += e(x,y-h,w/2,14,HOUTD)
    return o
A["toerisme-truffelmarkt-fr"]=svgo(vlak("#e3d6c6"),r(0,0,1600,460,"#d9cdbf"),
 *[lijn(f"M0 {y} h1600","#c4b6a4",3) for y in (110,230,350)],*[lijn(f"M{x} {y} v120","#c4b6a4",3) for x,y in [(300,110),(700,110),(1100,110),(500,230),(900,230),(1300,230),(200,350),(600,350),(1000,350)]],
 lijn("M1600 70 Q1300 130 1150 60 Q1050 20 940 80","#7a532c",18),*[e(1500-i*90+(i%2)*20,120+(i%3)*14-(i%2)*60,44,24,[G,GL][i%2]) for i in range(6)],*[e(1180-i*60,100-(i%2)*40,36,20,[GL,G][i%2]) for i in range(3)],
 c(1420,180,12,"#c9a03a"),c(1300,170,12,"#c9a03a"),
 r(0,700,1600,200,"#cfc3b3"),
 r(80,520,1440,40,HOUT,6),r(120,560,50,160,HOUTD),r(1430,560,50,160,HOUTD),r(100,556,1400,170,"#c9a27a",4),*[lijn(f"M100 {y} h1400","#b88e62",3) for y in (590,630,670)],
 mand(420,540,420,170),*[truffel(290+(i%6)*52+(i//6)*26,376-(i//6)*44+(i%2)*6,32) for i in range(15)],
 mand(1110,540,320,150),*[truffel(1010+(i%4)*50+(i//4)*25,396-(i//4)*42+(i%2)*6,30) for i in range(9)],
 p("M660 540 h120 v-110 a60 60 0 0 0 -120 0 z","#dbe9ee")+truffel(720,510,26)+r(650,530,140,14,HOUTD,4),
 r(830,500,40,40,GR,4)+lijn("M850 500 V400 M770 400 H930",I,8)+p("M740 400 q30 0 30 40 h-60 q0 -40 30 -40z","#c9a03a")+p("M900 400 q30 0 30 40 h-60 q0 -40 30 -40z","#c9a03a")+lijn("M770 400 L740 400 M930 400 L900 400",I,4)+r(820,538,60,12,I,3),
 lijn("M1260 520 l120 -50",I,10)+r(1340,455,80,30,HOUT,4)+e(1250,516,28,10,"#c9a03a"))

# 18 landbouwfoire met koeien en tractor
def koe(x,y,s=1,kleur="#c47a4a",vlekken=False):
    o = ""
    o += lijn(f"M{x-130*s} {y-170*s} q{-40*s} {40*s} {-20*s} {120*s}",I,10*s)
    o += "".join(r(lx,y-90*s,26*s,90*s,kleur,6*s) for lx in (x-110*s,x-80*s,x+70*s,x+100*s))
    o += r(x-134*s,y-215*s,300*s,140*s,kleur,50*s)
    if vlekken: o += e(x-30*s,y-160*s,40*s,28*s,I)+e(x+80*s,y-130*s,34*s,24*s,I)+e(x-100*s,y-110*s,26*s,20*s,I)
    o += p(f"M{x+110*s} {y-220*s} q{40*s} {-20*s} {70*s} {20*s} q{20*s} {50*s} {-10*s} {100*s} q{-40*s} {20*s} {-70*s} {-20*s} z",kleur)
    o += e(x+190*s,y-110*s,38*s,26*s,"#e8c9b8")+c(x+205*s,y-115*s,5*s,I)+c(x+176*s,y-112*s,5*s,I)+c(x+170*s,y-176*s,7*s,I)
    o += p(f"M{x+130*s} {y-212*s} l{-16*s} {-26*s} l{34*s} {10*s} z",kleur)+lijn(f"M{x+138*s} {y-226*s} q{10*s} {-26*s} {40*s} {-26*s}","#efe6da",9*s)
    o += e(x+30*s,y-76*s,34*s,16*s,"#e8a0a8")
    return o
def wiel_t(cx,cy,rr):
    nop = "".join(p(f"M{cx+rr*.82*math.cos(k*math.pi/6)-8} {cy+rr*.82*math.sin(k*math.pi/6)-8} h16 v16 h-16 z",GR) for k in range(12))
    return c(cx,cy,rr,I)+c(cx,cy,rr*.62,GR)+c(cx,cy,rr*.3,M)+c(cx,cy,rr*.1,I)
A["toerisme-landbouwfoire-fr"]=svgo(lucht("#e8f0f2"),wolk(220,120),wolk(1050,170,.8),
 p("M0 480 Q400 380 800 450 T1600 400 V900 H0 z","#a9b884"),p("M0 560 Q500 470 1000 540 T1600 500 V900 H0 z","#7d9067" if False else "#9ab07a"),
 lijn("M0 70 Q400 150 800 80 T1600 100",I,4),*[p(f"M{x} {y} l36 0 l-18 50 z",c_) for x,y,c_ in [(60,100,M),(200,125,OK),(340,133,W),(480,125,M),(620,100,OK),(760,86,W),(900,92,M),(1040,112,OK),(1180,130,W),(1320,126,M),(1460,108,OK)]],
 r(560,440,320,160,"#e3d6c6",4) if False else "",
 p("M80 560 L240 430 L400 560 z","#e3d6c6")+r(80,560,320,60,"#e3d6c6",0)+p("M80 560 h320 v-10 l-160 -110 l-160 110 z",M),
 koe(780,640,.65,W,True),
 koe(300,830,1.15,"#c47a4a"),
 r(0,690,1600,16,HOUTD) if False else "",
 *[r(x,670,18,100,HOUTD,3) for x in range(480,1600,200)],lijn("M480 690 H1600 M480 735 H1600",HOUT,12),
 r(1020,520,420,150,M,10)+r(1020,500,160,30,I,4)+p("M1210 440 h210 v110 h-210 z","#cfe3ee")+r(1190,420,260,26,M,6)+r(1330,380,18,60,I,4)+r(1120,466,20,60,I,4) if False else "",
 r(1020,600,360,130,M,12),r(1120,470,280,130,M,10),p("M1160 480 h200 v110 h-200 z","#cfe3ee"),r(1130,454,280,26,M,6),r(1030,560,40,50,GR,4),r(1036,500,18,70,I,4),
 wiel_t(1340,770,125),wiel_t(1080,810,70),
 *[c(x,860,28,GL) for x in (700,860)] if False else "")

out = sys.argv[1] if len(sys.argv)>1 else "."
import os; os.makedirs(out, exist_ok=True)
for k,v in A.items(): open(f"{out}/{k}.svg","w").write(v)
print(len(A))
