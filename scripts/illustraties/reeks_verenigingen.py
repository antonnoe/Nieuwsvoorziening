# Reeks verenigingsleven (30-11-2026): 9 beelden voor het tabblad NL'ers in FR. Gebruik: python3 reeks_verenigingen.py <uitvoermap>
import sys, math
from teken import *
A = {}
def lucht(c="#eaf0f2"): return r(0,0,1600,900,c)
def binnen(c="#efe6da", v="#c9b8a8"): return r(0,0,1600,900,c)+r(0,700,1600,200,v)
def rug(x,y,s=1,f=I):  # persoon van achteren
    return c(x,y-120*s,26*s,f)+p(f"M{x-48*s} {y} q0 {-80*s} {48*s} {-86*s} q{48*s} {6*s} {48*s} {86*s} z",f)
def glas(x,y,s=1,f="#9a3b2a"):
    return p(f"M{x-30*s} {y-90*s} h{60*s} q0 {60*s} {-30*s} {64*s} q{-30*s} {-4*s} {-30*s} {-64*s} z","#f3f6f7")+p(f"M{x-27*s} {y-60*s} h{54*s} q0 {30*s} {-27*s} {32*s} q{-27*s} {-2*s} {-27*s} {-32*s} z",f)+r(x-3*s,y-26*s,6*s,26*s,"#c9cdd1")+r(x-20*s,y-4*s,40*s,6*s,"#c9cdd1",3)
def boekstapel(x,y,n=4,s=1):
    kl=["#800000","#2a3f8f","#2f6b3a","#e3c26b","#6f6660"]; u=""; yy=y
    for i in range(n):
        w=(150+((i*37)%50))*s; h=34*s; u+=r(x+((i*13)%20)*s,yy-h,w,h,kl[(i+int(x))%5],3); u+=r(x+((i*13)%20)*s+8*s,yy-h+8*s,w-16*s,6*s,W,2); yy-=h
    return u
# 1 kerkdienst
A["toerisme-kerkdienst-nl"]=svgo(lucht("#eef1f2"),wolk(1150,130),r(0,700,1600,200,"#bfcfa9"),p("M0 700 h1600 v40 h-1600 z","#c9b8a8"),
 r(330,230,190,470,"#e3d6c6"),p("M310 240 L425 80 L540 240 Z","#6f6660"),p("M390 330 a35 60 0 0 1 70 0 v80 h-70 z",GR),p("M390 470 a35 60 0 0 1 70 0 v80 h-70 z",GR),
 r(520,400,660,300,"#e9dcc8"),p("M500 410 L850 270 L1200 410 Z","#8a4a3a"),
 *[p(f"M{x} 600 v-120 a35 55 0 0 1 70 0 v120 z",GR) for x in (590,720,970,1090)],p("M800 700 v-170 a50 70 0 0 1 100 0 v170 z","#5c3a22"),lijn("M850 530 v170",I,3),
 r(740,700,220,24,"#bdb0a0"),r(720,724,260,22,"#b3a595"),
 figuur(1260,790,.75,I),figuur(1330,800,.7,M),figuur(1180,820,.65,GR),boom(160,700,1.0),boom(1480,700,.9))
# 2 boekenmarkt
A["toerisme-boekenmarkt-nl"]=svgo(lucht("#f6efe2"),r(0,680,1600,220,"#d9cdbf"),
 *[p(f"M{x} 280 h480 l-40 -90 h-400 z",[M,"#2a3f8f","#2f6b3a"][i])+r(x+10,280,10,400,GR)+r(x+460,280,10,400,GR)+r(x-10,500,500,24,"#a8743f")+r(x-10,524,500,160,"#c8924a")+boekstapel(x+30,500,4)+boekstapel(x+250,500,5)+boekstapel(x+380,500,3,.7)+''.join(r(x+40+k*58,330,44,150-(k%3)*20,["#800000","#e3c26b","#6f6660","#2a3f8f","#2f6b3a","#c47a4a","#800000","#e3c26b"][k],3) for k in range(8)) for i,x in enumerate((80,560,1040))],
 figuur(480,860,.9,I),figuur(1000,880,.8,GR))
# 3 online bijeenkomst
A["toerisme-online-bijeenkomst-nl"]=svgo(binnen("#eef1f4","#a8743f"),r(300,160,1000,560,"#2c2f36",30),r(340,200,920,470,"#dfe9ef",14),
 *[r(370+i*300,230+j*210,280,190,["#e3d6c6","#d6dfe3","#efe6da"][(i+j)%3],10)+c(510+i*300,320+j*210,36,I)+p(f"M{440+i*300} {420+j*210} q70 -70 140 0 v-0 z",["#800000","#2a3f8f","#2f6b3a","#6f6660","#e3c26b","#a8743f"][(i+j*3)%6]) for i in range(3) for j in range(2)],
 p("M200 720 h1200 l60 60 h-1320 z","#c9cdd1"),r(1380,560,90,110,W,10),p("M1470 590 q50 0 50 30 t-50 30","none",'stroke="#1f1a18" stroke-width="8"'),plant(180,720,GL))
# 4 borrel
A["toerisme-borrel-vereniging-nl"]=svgo(lucht("#f3e9dc"),r(0,660,1600,240,"#c9b8a8"),lijn("M0 150 q400 120 800 0 t800 0",GR,4),*[c(x,y,20,OK) for x,y in [(100,170),(300,215),(500,228),(700,185),(900,170),(1100,215),(1300,228),(1500,185)]],
 *[figuur(x,700,1.25,col)+lijn(f"M{x+30} {700-140*1.25+30} l40 -40",col,10)+glas(x+70,700-140*1.25-4,.5) for x,col in [(300,I),(560,M),(1080,"#2a3f8f"),(1330,GR)]],
 r(680,540,300,24,"#a8743f",6),r(710,564,26,190,"#a8743f"),r(924,564,26,190,"#a8743f"),glas(740,540,1,"#e3c26b"),glas(830,540,1,"#9a3b2a"),
 r(900,470,30,70,"#2f6b3a",6),r(906,445,18,30,"#2f6b3a",3))
# 5 lezing
A["toerisme-lezing-informatieavond-nl"]=svgo(binnen("#eee7dc","#b8a48a"),r(360,100,880,420,W),r(360,100,880,20,"#c9cdd1"),
 *[r(430+i*140,470-h,90,h,col,4) for i,(h,col) in enumerate([(120,"#800000"),(200,"#2a3f8f"),(160,"#2f6b3a"),(260,"#e3c26b"),(220,"#6f6660"),(300,"#800000")])],lijn("M400 480 h800",I,5),lijn("M400 480 v-340",I,5),
 r(1300,360,150,340,"#a8743f",8),r(1320,380,110,40,"#c8924a",6),figuur(1210,700,1.2,I),
 *[rug(x,y,.9,col) +r(x-60,y,120,12,"#8a7b6c",4) for x,y,col in [(260,820,GR),(480,830,"#6f6660"),(700,820,"#800000"),(920,830,GR),(1140,820,"#2a3f8f")]])
# 6 wijn en kunst
A["toerisme-wijn-kunst-nl"]=svgo(binnen("#f1e9de","#c9b8a8"),
 r(130,150,380,300,"#a8743f",6),r(160,180,320,240,"#e9dcc8"),p("M160 380 q80 -140 160 -60 t160 -80 v180 h-320 z","#7d9067"),c(400,260,40,OK),
 r(610,120,380,380,"#1f1a18",6),r(640,150,320,320,"#efe6da"),c(800,310,110,"#800000"),p("M640 470 q100 -120 160 -40 t160 -60 v100 z","#2a3f8f"),
 r(1090,170,380,280,"#a8743f",6),r(1120,200,320,220,"#e9dcc8"),*[r(1150+i*90,230,60,160,["#e3c26b","#800000","#2f6b3a"][i%3]) for i in range(3)],
 r(300,560,1000,30,"#a8743f",8),r(360,590,40,150,"#a8743f"),r(1200,590,40,150,"#a8743f"),
 p("M400 560 v-170 q0 -30 20 -50 v-70 h50 v70 q20 20 20 50 v170 z","#2f6b3a"),r(410,440,70,70,W),glas(730,560,1.1),glas(850,560,1.1,"#e3c26b"),glas(970,560,1.1))
# 7 wandeling
A["toerisme-wandeling-uitstapje-nl"]=svgo(lucht("#e9f0ef"),c(1300,170,80,OK),p("M0 520 Q300 340 700 460 T1600 380 V900 H0 z","#a9b884"),p("M0 640 Q500 520 1000 620 T1600 560 V900 H0 z","#7d9067"),
 p("M560 900 Q620 760 780 700 Q960 640 1060 560 L1130 575 Q1040 690 880 760 Q760 820 760 900 z","#e3d6c6"),
 *[boom(x,y,s) for x,y,s in [(180,640,1.0),(330,600,.8),(1350,600,.9),(1480,640,1.1)]],
 *[figuur(x,y,s,col) for x,y,s,col in [(760,860,.75,I),(850,830,.7,M),(940,790,.62,"#2a3f8f"),(1020,745,.55,GR)]],
 *[lijn(f"M{x+34} {y-100} l16 100",GR,5) for x,y in [(760,860),(850,830),(940,790)]],
 r(1170,560,16,150,"#7a532c"),p("M1186 580 h110 l30 28 l-30 28 h-110 z","#e3c26b"),p("M1170 650 h-90 l-30 -24 l30 -24 h90 z","#c9b8a8"))
# 8 koffieochtend
A["toerisme-koffieochtend-nl"]=svgo(binnen("#f1e9de","#c9b8a8"),kozijn(160,150,300,360),kozijn(1140,150,300,360),
 r(260,600,1080,36,"#a8743f",10),r(320,636,44,170,"#a8743f"),r(1236,636,44,170,"#a8743f"),
 p("M650 600 v-200 q0 -50 60 -50 h120 q60 0 60 50 v200 z","#e3d6c6"),r(670,330,200,24,"#c9b8a8",8),p("M890 440 q80 0 80 60 t-80 60","none",'stroke="#1f1a18" stroke-width="12"'),p("M650 440 q-70 -30 -70 -90 l50 10","none",'stroke="#1f1a18" stroke-width="12"'),
 *[p(f"M{x} 600 v-60 q0 -20 20 -20 h70 q20 0 20 20 v60 z",W)+p(f"M{x+110} 550 q30 0 30 25 t-30 25","none",'stroke="#1f1a18" stroke-width="7"') for x in (360,1000)],
 r(1110,540,180,60,"#e3d6c6",10),p("M1110 540 q90 -50 180 0 z","#c47a4a"),plant(220,600,GL))
# 9 ledenvergadering
A["toerisme-ledenvergadering-nl"]=svgo(binnen("#eee7dc","#b8a48a"),r(1180,180,300,320,W,6),r(1180,180,300,20,"#c9cdd1"),lijn("M1220 280 h220 M1220 340 h160 M1220 400 h200",GR,6),
 *[figuur(x,640,.95,col) for x,col in [(300,I),(520,M),(740,GR),(960,"#2a3f8f")]],
 r(180,630,1000,30,"#a8743f",8),r(240,660,34,160,"#a8743f"),r(1090,660,34,160,"#a8743f"),
 *[r(x,610,110,20,W,3) for x in (260,480,700,920)],*[p(f"M{x} 620 h60 l-6 -34 h-48 z","#c9cdd1") for x in (400,820)])
# 10 kerstmarkt (Nederlandse vereniging)
A["toerisme-kerstmarkt-nl"]=svgo(lucht("#e3e8f0"),r(0,680,1600,220,"#e9e4df"),
 *[p(f"M{x} 640 l{w} -{h} l{w} {h} z",GL) for x,w,h in [(150,110,260),(1230,120,300)]],*[p(f"M{x} 500 l{w} -{h} l{w} {h} z",G) for x,w,h in [(150,90,180),(1250,100,200)]],
 *[p(f"M{x} 280 h300 l30 -60 h-360 z",[M,G,M][i])+r(x+10,280,10,400,"#7a532c")+r(x+280,280,10,400,"#7a532c")+r(x-10,480,330,20,"#a8743f")+r(x-10,500,330,180,"#c8924a") for i,x in enumerate((420,780,1140)) if i<2],
 *[c(x,y,14,OK) for x,y in [(450,300),(520,310),(590,300),(810,300),(880,310),(950,300),(1000,260),(1060,270)]],
 *[r(x,430,40,50,col,6)+r(x+4,436,32,8,W,3) for x,col in [(460,"#e9a23b"),(540,"#2f6b3a"),(830,M),(910,"#2a3f8f")]],
 *[r(x,470,28,36,W,4)+p(f"M{x+28} 480 q16 0 16 12 t-16 12","none",'stroke="#1f1a18" stroke-width="5"') for x in (620,980)],
 figuur(1100,820,.9,I),figuur(300,850,.8,M),figuur(1450,860,.7,GR))
out=sys.argv[1] if len(sys.argv)>1 else "."
for k,v in A.items(): open(f"{out}/{k}.svg","w").write(v)
print(len(A))
