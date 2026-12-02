# Reeks agenda kerst en concert (2-12-2026): 18 beelden. Gebruik: python3 reeks_agenda_kerst_concert.py <uitvoermap>
import sys, math
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from teken import *
A={}
NB="#22303f"; NB2="#2c3d52"; LICHT="#f2c86b"; SNW="#faf7f4"; HOUT="#a8743f"; HOUTD="#7a532c"; BL="#2a3f8f"
KL=[M,LICHT,G,BL,SNW]
def rect(*a,**k): return r(*a,**k)
def nacht(bg=NB,n=14,s=0):
    u=r(0,0,1600,900,bg)
    for i in range(n):
        x=(i*271+s*57)%1560+20; y=(i*97+s*31)%260+30
        u+=f'<circle cx="{x}" cy="{y}" r="{3+i%2}" fill="{SNW}" stroke="none"/>'
    return u
def vlokken(n=26,s=0,ymax=700):
    u=""
    for i in range(n):
        x=(i*149+s*83)%1600; y=(i*211+s*47)%ymax
        u+=f'<circle cx="{x}" cy="{y}" r="{4+(i%3)*2}" fill="{SNW}" stroke="none" opacity="0.9"/>'
    return u
def bol(x,y,rr=9,f=LICHT): return f'<circle cx="{x}" cy="{y}" r="{rr}" fill="{f}" stroke-width="2.5"/>'
def slinger(x1,y1,x2,y2,sag=40,n=10,cols=None,rr=9,dr="#4a4540"):
    cols=cols or [LICHT,M,LICHT,SNW]
    cx=(x1+x2)/2; cy=(y1+y2)/2+2*sag
    u=lijn(f"M{x1} {y1} Q{cx} {cy} {x2} {y2}",dr,3)
    for i in range(n+1):
        t=i/n; x=(1-t)**2*x1+2*(1-t)*t*cx+t*t*x2; y=(1-t)**2*y1+2*(1-t)*t*cy+t*t*y2
        u+=bol(round(x,1),round(y+rr,1),rr,cols[i%len(cols)])
    return u
def den(x,y,s=1,col=G):
    u=r(x-10*s,y-30*s,20*s,34*s,HOUTD)
    for i in range(3):
        w=(150-i*35)*s; yb=y-20*s-i*65*s; h=100*s
        u+=p(f"M{x-w/2} {yb} L{x} {yb-h} L{x+w/2} {yb} z",col)
        u+=p(f"M{x-w*.2} {yb-h*.6} L{x} {yb-h} L{x+w*.2} {yb-h*.6} l{-w*.07} {10*s} l{-w*.08} {-8*s} l{-w*.08} {10*s} z",SNW)
    return u
def sneeuw(y=700,f=SNW):
    return p(f"M0 {y} Q200 {y-30} 420 {y-6} T820 {y-8} T1220 {y-4} T1600 {y-14} V900 H0 z",f)
def chalet(x,y,w,h,dak=HOUTD,kl=HOUT,stripe=M,goed=True):
    cx=x+w/2; rh=w*.3; hy=y-h
    u=r(x,hy,w,h,kl)
    u+=r(x+w*.08,hy+h*.28,w*.84,h*.42,LICHT)
    # raamkruisjes
    u+=lijn(f"M{x+w*.5} {hy+h*.28} v{h*.42}",HOUTD,3)
    u+=r(x+w*.04,hy+h*.68,w*.92,h*.07,HOUTD)
    u+=r(x+w*.04,hy+h*.75,w*.92,h*.25,kl)
    # luifel
    n=6; sw=w*.84/n
    for i in range(n): u+=p(f"M{x+w*.08+i*sw} {hy+h*.1} h{sw} l{-4} {h*.14} q{-sw/2} 10 {-sw+4} 0 z",stripe if i%2==0 else SNW)
    # dak
    u+=p(f"M{x-22} {hy} L{cx} {hy-rh} L{x+w+22} {hy} z",dak)
    ax,ay=cx,hy-rh; lx,ly=x-22,hy; rx,ry=x+w+22,hy
    f=.5
    pl=(lx+(ax-lx)*f,ly+(ay-ly)*f); pr=(rx+(ax-rx)*f,ry+(ay-ry)*f)
    u+=p(f"M{ax} {ay-8} L{pr[0]} {pr[1]} q{-w*.08} 14 {-w*.15} 0 q{-w*.08} 14 {-w*.15} 0 q{-w*.08} 14 {-w*.15} 0 q{-w*.08} 14 {-w*.15} 0 L{pl[0]} {pl[1]} z",SNW)
    if goed:
        cols=[M,G,OK,BL,SNW,M]
        for i in range(5): u+=r(x+w*.12+i*w*.16,hy+h*.6,w*.1,h*.09,cols[i],3)
    return u
def schoorsteen(x,y,s=1): return r(x,y,30*s,60*s,GR)+r(x-4*s,y-8*s,38*s,12*s,SNW)
def pion(x,y,s=1,f=I): return figuur(x,y,s,f)
def ster(x,y,rr,f=LICHT):
    pts=[]
    for i in range(10):
        a=-math.pi/2+i*math.pi/5; q=rr if i%2==0 else rr*.45
        pts.append(f"{x+q*math.cos(a):.1f} {y+q*math.sin(a):.1f}")
    return p("M"+" L".join(pts)+" z",f)
def kerstboom(x,y,s=1,ballen=True,lichtjes=True):
    u=r(x-24*s,y-50*s,48*s,60*s,HOUTD)
    lagen=[(400,170),(330,160),(260,150),(190,140),(120,130)]
    yb=y-40*s
    for i,(w,h) in enumerate(lagen):
        w*=s;h*=s
        u+=p(f"M{x-w/2} {yb} Q{x} {yb+30*s} {x+w/2} {yb} L{x} {yb-h} z",G if i%2==0 else GL)
        yb-=h*.62
    top=yb-(130*s)*0.38
    if lichtjes:
        for i,(dx,dy) in enumerate([(-120,-70),(-60,-190),(90,-120),(40,-260),(-30,-340),(130,-40),(-150,-10),(0,-130),(60,-400),(-70,-440)]):
            u+=bol(x+dx*s,y+dy*s*1.1,9*s,LICHT)
    if ballen:
        for i,(dx,dy,cc) in enumerate([(-100,-130,M),(110,-60,M),(-20,-250,OK),(70,-200,SNW),(-90,-300,OK),(30,-350,M),(-130,-50,OK),(150,-160,SNW)]):
            u+=c(x+dx*s,y+dy*s,13*s,cc)
    u+=ster(x,y-560*s+20*s,38*s,LICHT)
    return u
def kasseien(y0=720,f="#d9cdbf",stap=70):
    u=""
    for j,y in enumerate(range(y0+30,900,50)):
        for x in range(-40+(j%2)*stap//2,1640,stap): u+=f'<ellipse cx="{x}" cy="{y}" rx="{stap/2-6}" ry="18" fill="{f}" stroke-width="2"/>'
    return u
def gevel(x,y,w,h,f,vensters=True,kleur=LICHT,rij=3,kol=3,dak=None):
    u=r(x,y,w,h,f)
    if dak: u+=p(f"M{x-12} {y} L{x+w/2} {y-w*.28} L{x+w+12} {y} z",dak)
    if vensters:
        vw=w/(kol*2+1)
        for j in range(rij):
            for i in range(kol):
                u+=r(x+vw*(1+2*i),y+20+j*(h-30)/rij,vw,(h-30)/rij*.55,kleur,2)
    return u
def lantaarntje(x,y,s=1):
    return r(x-5*s,y-260*s,10*s,260*s,GR)+r(x-18*s,y-300*s,36*s,44*s,LICHT,6)+p(f"M{x-24*s} {y-300*s} L{x} {y-330*s} L{x+24*s} {y-300*s} z",I)
def mok(x,y,s=1,f=SNW,inh="#9a3b2a"):
    return r(x-22*s,y-44*s,44*s,44*s,f,6)+r(x-18*s,y-40*s,36*s,12*s,inh,3)+p(f"M{x+22*s} {y-34*s} q{20*s} 0 {20*s} {16*s} t{-20*s} {16*s}","none",f'stroke="{I}" stroke-width="{5*s}"')
def stoom(x,y,s=1,col="#ffffff",n=2):
    u=""
    for i in range(n):
        u+=f'<path d="M{x+i*26*s} {y} q{-18*s} {-30*s} 0 {-60*s} t0 {-60*s}" fill="none" stroke="{col}" stroke-width="{6*s}" stroke-linecap="round" opacity="0.85"/>'
    return u
def wimpels(x1,y1,x2,y2,sag=50,n=14,cols=None):
    cols=cols or [M,OK,G,BL,SNW]
    cx=(x1+x2)/2; cy=(y1+y2)/2+2*sag
    u=lijn(f"M{x1} {y1} Q{cx} {cy} {x2} {y2}",GR,3)
    for i in range(n):
        t=(i+.5)/n; x=(1-t)**2*x1+2*(1-t)*t*cx+t*t*x2; y=(1-t)**2*y1+2*(1-t)*t*cy+t*t*y2
        u+=p(f"M{x-16:.1f} {y:.1f} h32 l-16 40 z",cols[i%len(cols)])
    return u
def stoel(x,y,s=1,f=HOUT):
    return r(x-26*s,y-60*s,52*s,10*s,f,3)+r(x-26*s,y-130*s,10*s,80*s,f,3)+r(x-22*s,y-50*s,6*s,50*s,f)+r(x+16*s,y-50*s,6*s,50*s,f)
def lessenaar(x,y,s=1):
    return lijn(f"M{x} {y} v{-130*s} M{x-30*s} {y} L{x} {y-40*s} L{x+30*s} {y}",I,5)+p(f"M{x-45*s} {y-190*s} h90 l-8 {70*s} h-74 z",SNW)+lijn(f"M{x-32*s} {y-165*s} h64 M{x-30*s} {y-145*s} h60",GR,3)
def viool(x,y,s=1,a=0,f="#a8531f"):
    u=f'<g transform="translate({x} {y}) rotate({a}) scale({s})">'
    u+=r(-6,-150,12,100,"#3a2a1c",3)+p("M-14 -170 h28 v26 h-28 z","#3a2a1c")
    u+=e(0,-30,34,30,f)+e(0,-78,26,24,f)+r(-16,-64,32,10,f)+lijn("M0 -140 V10","#e3c26b",2)+r(-14,-12,28,8,"#3a2a1c",3)
    u+=lijn("M-8 -46 q-5 -4 -5 -10 M8 -46 q5 -4 5 -10",I,3)
    return u+'</g>'
def cello(x,y,s=1,a=0,f="#8a3f1c"):
    u=f'<g transform="translate({x} {y}) rotate({a}) scale({s})">'
    u+=r(-9,-330,18,170,"#3a2a1c",4)+p("M-18 -352 h36 v34 h-36 z","#3a2a1c")
    u+=e(0,-60,66,66,f)+e(0,-150,52,48,f)+r(-30,-124,60,22,f)+lijn("M0 -320 V-10","#e3c26b",2)+r(-24,-30,48,10,"#3a2a1c",3)+r(-3,0,6,50,GR)
    u+=lijn("M-18 -150 q-14 6 -14 18 M18 -150 q14 6 14 18",I,3)
    return u+'</g>'
def bas(x,y,s=1,f="#8a3f1c"):
    u=f'<g transform="translate({x} {y}) scale({s})">'
    u+=r(-10,-470,20,230,"#3a2a1c",4)+p("M-22 -500 h44 v46 h-44 z","#3a2a1c")+c(0,-500,18,"#3a2a1c")
    u+=e(0,-80,100,95,f)+e(0,-210,76,70,f)+r(-40,-175,80,40,f)+lijn("M-18 -140 q-18 6 -18 24 M18 -140 q18 6 18 24",I,4)
    u+=lijn("M0 -460 V-10","#e3c26b",2)+r(-30,-40,60,10,"#3a2a1c",3)+r(-4,-4,8,64,GR)
    return u+'</g>'
def saxofoon(x,y,s=1):
    u=f'<g transform="translate({x} {y}) scale({s})">'
    u+=p("M-20 -420 q-50 -10 -40 -50 l14 0 q-6 28 36 30 z","#e3c26b")
    u+=p("M-14 -450 h28 l16 330 q4 90 -40 120 q-40 30 -100 -10 l-14 -26 q14 -14 30 -4 q40 24 56 -10 q8 -40 -10 -190 z","#e3c26b")
    for k in range(6): u+=c(8,-380+k*52,9,"#b8932f")
    u+=p("M-100 -30 q-60 -40 -30 -90 l36 20 z","#e3c26b")
    return u+'</g>'
def standaard(x,y,s=1,hoog=140):
    return lijn(f"M{x} {y-hoog*s} V{y} M{x-60*s} {y} L{x} {y-30*s} L{x+60*s} {y}",I,6)
def mic(x,y,s=1):
    return lijn(f"M{x} {y} V{y-300*s} q0 {-40*s} {40*s} {-40*s}",I,5)+lijn(f"M{x-50*s} {y} L{x} {y-24*s} L{x+50*s} {y}",I,5)+e(x+46*s,y-346*s,14*s,18*s,GR)
def spot(x,y,x2,w=120,col="#f2c86b",op=.3):
    return f'<path d="M{x-14} {y} L{x2-w} 900 H{x2+w} L{x+14} {y} z" fill="{col}" opacity="{op}" stroke="none"/>'+r(x-26,y-30,52,40,I,6)
def zaal_rij(y,xs,s=.8,cols=None):
    cols=cols or [I,GR,M]
    return "".join(rug(x,y,s,cols[i%len(cols)]) for i,x in enumerate(xs))
def rug(x,y,s=1,f=I):
    return c(x,y-120*s,26*s,f)+p(f"M{x-48*s} {y} q0 {-80*s} {48*s} {-86*s} q{48*s} {6*s} {48*s} {86*s} z",f)
def golven(x0,x1,y,n=6,col="#9ec3d3",amp=14):
    u=""
    for k in range(n):
        yy=y+k*34
        d=f"M{x0} {yy}"
        for x in range(x0,x1,120): d+=f" q30 {-amp} 60 0 t60 0"
        u+=lijn(d,col,4)
    return u

# 1 chalets in de sneeuw
A["toerisme-kerstmarkt-chalets-sneeuw-fr"]=svgo(nacht(NB,16,1),c(1360,130,60,"#f6efd8"),sneeuw(680,SNW),
 den(90,700,1.1),den(1520,710,1.2),den(1400,690,.8),
 chalet(150,700,400,300),chalet(620,720,400,300,stripe=G),chalet(1090,700,400,300),
 schoorsteen(420,380),schoorsteen(1360,380),
 slinger(40,170,580,190,50,10),slinger(580,190,1110,170,50,10,[M,SNW,LICHT,G]),slinger(1110,170,1580,200,50,10),
 pion(560,860,.8,I),pion(1060,880,.75,M),pion(820,850,.65,GR),
 vlokken(34,2,880),sneeuw(860,SNW)[0:0])
# 2 vin chaud
A["toerisme-kerstmarkt-vin-chaud-fr"]=svgo(nacht(NB,10,3),r(0,0,1600,900,NB),
 p("M0 700 h1600 V900 H0 z","#3a4a5c"),
 r(160,170,1280,60,HOUTD),*[p(f"M{160+i*80} 230 h80 l-6 70 q-34 14 -68 0 z",M if i%2==0 else SNW) for i in range(16)],
 r(160,300,60,400,HOUTD),r(1380,300,60,400,HOUTD),
 slinger(180,150,800,150,45,10,[LICHT,M,SNW,G]),slinger(800,150,1420,150,45,10,[LICHT,M,SNW,G]),
 r(160,560,1280,40,HOUT),r(160,600,1280,300,HOUTD),r(160,600,1280,16,HOUT),
 r(560,480,560,80,"#6f6660"),
 # ketel
 e(840,420,190,40,"#8a4a22"),p("M650 420 q0 150 40 158 h300 q40 -8 40 -158 z","#b5651d"),e(840,420,190,40,"#7a1f1f"),e(840,416,170,30,"#9a2f2f"),
 r(640,440,12,60,"#6b3a14"),r(1030,440,12,60,"#6b3a14"),
 p("M900 410 q60 -130 160 -150","none",f'stroke="{I}" stroke-width="10" stroke-linecap="round"'),p("M1040 260 l40 -14 l8 30 l-40 14 z",I),
 stoom(780,360,1.1,"#ffffff",3),
 *[mok(x,560,1.1) for x in (260,350,440)],*[mok(x,560,1.1) for x in (1180,1270,1360)],
 *[c(x,550,26,"#e9a23b") for x in (580,1130)],*[lijn(f"M{x-14} {y} l28 -10",HOUTD,5) for x,y in ((560,540),(1120,540))],
 vlokken(20,4,700))
# 3 schaatsbaan
A["toerisme-schaatsbaan-plein-fr"]=svgo(nacht(NB,12,5),
 gevel(40,260,300,440,"#c9b8a8",True,LICHT,3,3,"#6f6660"),gevel(380,330,260,370,"#e3d6c6",True,LICHT,3,3,GR),gevel(1000,300,280,400,"#e3d6c6",True,LICHT,3,3,"#6f6660"),gevel(1320,240,260,460,"#c9b8a8",True,LICHT,3,3,GR),
 r(0,700,1600,200,"#d9cdbf"),
 den(700,720,.8),den(900,720,.8),
 e(800,790,640,150,SNW),e(800,780,610,132,"#cfe6ef"),e(800,780,520,100,"#e1f0f5"),
 lijn("M330 790 q30 -90 470 -90 t470 90",SNW,6),lijn("M420 810 q180 -50 380 -20 t380 20","#9ec3d3",4),
 *[figuur(x,y,.62,col) for x,y,col in [(560,800,I),(680,770,M),(940,780,GR),(1060,810,BL),(800,830,I)]],
 *[lijn(f"M{x-24} {y+4} h48",GR,6) for x,y in [(560,804),(680,774),(940,784),(1060,814),(800,834)]],
 slinger(0,200,800,230,50,16,[LICHT,M,SNW,G]),slinger(800,230,1600,200,50,16),
 vlokken(24,5,700))
# 4 kerstboom plein
A["toerisme-kerstboom-plein-fr"]=svgo(nacht(NB,14,6),
 gevel(30,300,300,400,"#c9b8a8",True,LICHT,3,3,"#6f6660"),gevel(1270,300,300,400,"#c9b8a8",True,LICHT,3,3,"#6f6660"),
 gevel(350,380,200,320,"#e3d6c6",True,LICHT,2,2,GR),gevel(1050,380,200,320,"#e3d6c6",True,LICHT,2,2,GR),
 r(0,700,1600,200,"#d9cdbf"),kasseien(700),
 kerstboom(800,780,1.35),
 *[rug(x,y,s,col) for x,y,s,col in [(520,880,.85,I),(640,890,.8,M),(1010,890,.8,GR),(1120,880,.85,I)]],
 r(740,780,120,60,"#c9b8a8"),
 vlokken(28,6,860))
# 5 kastanjepoffer
def kegel(x,y,s=1):
    return p(f"M{x-34*s} {y-70*s} h68*s".replace("*s","")+f" L{x+6*s} {y} h{-12*s} z","#d9c9a8")+c(x-12*s,y-80*s,12*s,"#6b3a14")+c(x+8*s,y-84*s,12*s,"#6b3a14")
A["toerisme-kastanjepoffer-fr"]=svgo(nacht(NB,10,7),r(0,700,1600,200,"#3a4a5c"),
 r(120,150,1360,50,HOUTD),*[p(f"M{120+i*85} 200 h85 l-6 60 q-36 12 -73 0 z",M if i%2==0 else SNW) for i in range(16)],
 r(120,150,50,550,HOUTD),r(1430,150,50,550,HOUTD),slinger(180,140,800,140,40,10),slinger(800,140,1420,140,40,10),
 rug(1120,600,1.3,"#2a3f8f"),r(1000,620,260,80,HOUT),
 # kachel
 r(440,560,520,40,"#4a4540"),p("M440 600 h520 l-60 160 h-400 z","#6f6660"),r(500,760,40,60,I),r(860,760,40,60,I),
 e(700,560,260,50,"#2a2522"),e(700,552,230,36,"#e9742b"),e(700,552,200,26,"#f2c86b"),
 *[e(x,y,24,16,"#6b3a14") for x,y in [(600,545),(660,538),(720,548),(780,540),(820,552),(640,560),(740,562)]],
 r(930,520,90,12,I,4),
 stoom(640,500,1.1),stoom(780,500,1.1),
 *[kegel(x,560,1.5) for x in (200,300)],*[e(x,y,26,18,"#6b3a14") for x,y in [(180,590),(250,596),(340,590),(220,640),(300,640)]],
 *[r(x,640,12,60,GR) for x in ()],vlokken(14,7,700))
# 6 kerstballen kraam
def kerstbal(x,y,rr,col,band=True):
    u=r(x-rr*.22,y-rr-14,rr*.44,16,"#c9b02f",2)+lijn(f"M{x} {y-rr-14} v-30",GR,3)+c(x,y,rr,col)
    if band: u+=lijn(f"M{x-rr*.9} {y-rr*.2} q{rr*.9} {rr*.3} {rr*1.8} 0",SNW,4)+f'<circle cx="{x-rr*.4}" cy="{y-rr*.45}" r="{rr*.16}" fill="#ffffff" stroke="none" opacity="0.8"/>'
    return u
cols6=[M,OK,G,BL,SNW,"#c47a4a"]
A["toerisme-kerstballen-kraam-fr"]=svgo(nacht("#2e3a4c",8,8),
 r(100,100,1400,70,HOUTD),*[p(f"M{100+i*100} 170 h100 l-8 60 q-42 14 -84 0 z",M if i%2==0 else SNW) for i in range(14)],
 r(100,100,50,640,HOUTD),r(1450,100,50,640,HOUTD),r(150,260,1300,440,"#4a3a2c"),
 r(150,420,1300,16,HOUT),r(150,600,1300,18,HOUT),r(150,700,1300,200,HOUTD),r(150,700,1300,16,HOUT),
 *[kerstbal(190+i*120,330,34,cols6[i%6]) for i in range(11)],
 *[kerstbal(250+i*140,500,44,cols6[(i+2)%6]) for i in range(9)],
 *[kerstbal(200+i*100,670,30,cols6[(i+4)%6],False) for i in range(13)],
 kerstbal(1280,520,62,M),
 slinger(160,260,800,260,26,12),slinger(800,260,1440,260,26,12,[LICHT,G,SNW,M]))
# 7 reuzenrad
cxr,cyr=820,400
def reuzenrad():
    R=300; u=""
    u+=p(f"M{cxr-170} 810 L{cxr} {cyr} L{cxr+170} 810 z","#6f6660")
    u+=lijn(f"M{cxr-120} 810 L{cxr} {cyr+90} L{cxr+120} 810",GR,8)
    for k in range(12):
        a=k*math.pi/6
        u+=lijn(f"M{cxr} {cyr} L{cxr+R*math.cos(a):.1f} {cyr+R*math.sin(a):.1f}","#cfd6dc",5)
    u+=f'<circle cx="{cxr}" cy="{cyr}" r="{R}" fill="none" stroke="#cfd6dc" stroke-width="12"/>'+f'<circle cx="{cxr}" cy="{cyr}" r="{R}" fill="none" stroke="{I}" stroke-width="3.5"/>'
    u+=f'<circle cx="{cxr}" cy="{cyr}" r="{R-16}" fill="none" stroke="{I}" stroke-width="3.5"/>'
    for k in range(36):
        a=k*math.pi/18; u+=bol(round(cxr+(R+2)*math.cos(a)),round(cyr+(R+2)*math.sin(a)),7,LICHT)
    cab=[M,BL,G,OK,M,BL,G,OK,M,BL,G,OK]
    for k in range(12):
        a=k*math.pi/6+.26; x=cxr+R*math.cos(a); y=cyr+R*math.sin(a)
        u+=p(f"M{x-34:.1f} {y+10:.1f} h68 l-8 64 h-52 z",cab[k])+r(round(x-24),round(y+26),48,24,LICHT,3)+c(round(x),round(y+8),8,GR)
    u+=c(cxr,cyr,26,"#cfd6dc")+c(cxr,cyr,10,I)
    return u
A["toerisme-reuzenrad-verlicht-fr"]=svgo(nacht("#1d2433",24,9),c(250,150,50,"#f6efd8"),r(0,800,1600,100,"#2c3a4a"),
 reuzenrad(),
 *[r(x,730,200,80,HOUTD)+p(f"M{x-10} 730 h220 l-20 -50 h-180 z",M if k%2==0 else G) for k,x in enumerate((60,1340))],
 slinger(60,700,260,700,20,5),slinger(1340,700,1540,700,20,5),
 *[rug(x,880,.7,col) for x,col in [(540,I),(640,GR),(1040,I),(1140,M),(940,GR)]],den(1560,820,.9),den(40,820,.9))
# 8 kerstmarkt kasteel
def kasteel():
    u=r(560,260,640,440,"#c9b8a8")+r(560,236,640,30,"#b8a48a")
    for i in range(10): u+=r(560+i*66,214,40,30,"#b8a48a")
    for x,hh in ((460,520),(1130,560)):
        u+=r(x,700-hh,150,hh,"#d6c7b4")+p(f"M{x-20} {700-hh} L{x+75} {700-hh-170} L{x+170} {700-hh} z",M)+r(x+55,700-hh+60,40,70,LICHT,20)
        u+=lijn(f"M{x+75} {700-hh-170} v-40",I,4)+p(f"M{x+75} {700-hh-210} h50 l-14 14 l14 14 h-50 z",LICHT)
    u+=p("M820 700 v-130 a70 90 0 0 1 140 0 v130 z",HOUTD)+lijn("M890 480 v220",I,3)
    for x in (620,720,1000,1100): u+=r(x,360,50,100,LICHT,25)+r(x,420,50,40,LICHT)
    return u
A["toerisme-kerstmarkt-kasteel-fr"]=svgo(nacht(NB,14,10),c(260,130,56,"#f6efd8"),
 kasteel(),sneeuw(700),r(0,720,1600,180,SNW),
 den(80,760,1.2),den(1520,760,1.2),
 chalet(120,860,300,230),chalet(480,880,300,230,stripe=G),chalet(1030,880,300,230),chalet(1330,860,300,230,stripe=G) if False else "",
 slinger(100,640,820,660,50,10),slinger(820,660,1480,640,50,10,[M,SNW,LICHT,G]),
 pion(900,860,.65,I),pion(960,880,.6,M),vlokken(26,10,860))
# 9 straat feestverlichting
def straathuis(x,y,w,h,f,dak):
    u=r(x,y,w,h,f)+p(f"M{x-14} {y} L{x+w/2} {y-w*.3} L{x+w+14} {y} z",dak)
    for j in range(3):
        for i in range(2): u+=r(x+w*(.16+i*.46),y+24+j*(h-40)/3,w*.28,(h-40)/3*.6,LICHT,2)+lijn(f"M{x+w*(.3+i*.46)} {y+24+j*(h-40)/3} v{(h-40)/3*.6}",ZA,3)
    return u
A["toerisme-feestverlichting-straat-fr"]=svgo(nacht("#1d2433",12,11),
 straathuis(20,260,300,440,"#c9b8a8",M),straathuis(340,330,260,370,"#e3d6c6",GR),straathuis(1000,330,260,370,"#e3d6c6",GR),straathuis(1280,260,300,440,"#c9b8a8",M),
 r(0,700,1600,200,"#4a4a5a"),p("M600 700 L1000 700 L1500 900 L100 900 z","#3a3a4a"),kasseien(720,"#5a5a6a"),
 *[slinger(300,230+k*0,1300,230,70+k*8,16,[LICHT,M,SNW,G,LICHT]) for k in (0,)],
 slinger(320,300,1280,300,90,16,[SNW,LICHT,M]),slinger(330,380,1270,380,110,16,[LICHT,G,SNW,M]),
 *[ster(x,y,36,LICHT) for x,y in [(480,500),(800,540),(1120,500)]],*[lijn(f"M{x} {y-36} V{y-120}",GR,3) for x,y in [(480,500),(800,540),(1120,500)]],
 *[rug(x,y,s,col) for x,y,s,col in [(660,860,.9,I),(740,870,.85,M),(930,850,.8,GR)]],
 vlokken(16,11,800))

# ---- concerten ----
# 10 kasteelbinnenplaats
A["toerisme-concert-kasteelbinnenplaats-fr"]=svgo(r(0,0,1600,900,"#3b3350"),r(0,0,1600,320,"#58467a"),p("M0 320 Q800 220 1600 320 V0 H0 z","#4a3b6a"),
 r(0,260,500,500,"#c9b8a8"),r(1100,260,500,500,"#c9b8a8"),r(480,160,300,600,"#d6c7b4"),r(820,160,300,600,"#d6c7b4"),
 *[r(x,240,50,40,"#b8a48a") for x in range(10,500,90)],*[r(x,240,50,40,"#b8a48a") for x in range(1110,1600,90)],
 p("M120 420 a50 100 0 0 1 100 0 v250 h-100 z",LICHT),p("M1300 420 a50 100 0 0 1 100 0 v250 h-100 z",LICHT),
 p("M600 760 v-260 a200 200 0 0 1 400 0 v260 z","#2a2038"),p("M640 760 v-250 a160 160 0 0 1 320 0 v250 z","#4a3b6a"),
 r(0,740,1600,160,"#bfae98"),kasseien(750,"#b0a08a"),
 r(420,700,760,50,HOUTD),
 *[stoel(x,700,.9) for x in (540,660,780,900,1020)],*[lessenaar(x+20,700,.8) for x in (540,780,1020)],
 cello(700,700,.5),viool(900,640,.6,18),viool(1060,640,.6,-14),
 slinger(0,560,800,560,60,14),slinger(800,560,1600,560,60,14,[LICHT,SNW,M]),
 zaal_rij(900,[260,400,540,680,820,960,1100,1240,1380],.9,[I,GR,M,I]),
 *[stoel(x,900,.7,"#6a5a48") for x in ()])
# 11 jazzpodium
A["toerisme-jazzpodium-fr"]=svgo(r(0,0,1600,900,"#1d1a2b"),r(100,60,1400,640,"#2c2840"),r(80,40,1440,40,I),
 p("M180 700 V140 h120 V700 z","#3a3250"),p("M1300 700 V140 h120 V700 z","#3a3250"),
 spot(400,80,500,150,"#e3c26b",.3),spot(800,80,800,150,"#c97a7a",.28),spot(1200,80,1100,150,"#7d9ad6",.3),
 r(60,700,1480,120,"#3a3650"),r(60,700,1480,14,"#e3c26b"),r(60,820,1480,80,"#241f34"),
 bas(430,700,.9),saxofoon(1010,700,.9),standaard(1110,700,1,200),mic(780,700,.95),
 r(1180,620,110,80,"#1f1a18",6),r(1180,600,110,20,"#e3d6c6",4),
 e(760,720,260,18,"#2a2438"),c(1370,430,12,LICHT),
 *[rug(x,900,.8,"#0d0b14") for x in range(40,1600,150)])
# 12 muziekkiosk
def kiosk(cx,y):
    u=r(cx-330,y-60,660,60,"#e3d6c6")+r(cx-350,y-20,700,20,"#c9b8a8")
    u+=r(cx-300,y-300,600,240,"#cfc3b2")
    u+=p(f"M{cx-400} {y-300} L{cx} {y-470} L{cx+400} {y-300} z",M)+p(f"M{cx-400} {y-300} Q{cx} {y-250} {cx+400} {y-300} z",MD)
    u+=r(cx-8,y-540,16,80,GR)+p(f"M{cx} {y-540} l60 14 l-60 18 z",OK)
    for x in (cx-300,cx-100,cx+100,cx+280):
        u+=r(x,y-300,26,240,W)
    for x in range(int(cx-290),int(cx+290),52): u+=r(x,y-120,10,60,W,2)
    u+=r(cx-300,y-130,600,12,W)
    u+=lessenaar(cx-120,y-70,.6)+lessenaar(cx+120,y-70,.6)+stoel(cx,y-60,.5)
    for x in range(int(cx-280),int(cx+280),70): u+=bol(x,y-295,8,LICHT)
    return u
A["toerisme-muziekkiosk-park-fr"]=svgo(r(0,0,1600,900,"#dfeaf0"),c(1380,140,70,OK),wolk(250,150,.9,SNW),
 p("M0 520 Q400 440 800 500 T1600 480 V900 H0 z","#a9b884"),p("M0 680 Q500 600 1000 680 T1600 640 V900 H0 z","#7d9067"),
 p("M700 900 Q760 780 800 700 L900 700 Q880 800 1000 900 z","#e3d6c6"),
 boom(120,640,1.3),boom(330,600,1.0),boom(1480,640,1.3),boom(1280,590,1.0),
 kiosk(800,700),
 wimpels(300,420,1300,420,60,16),
 r(260,760,160,16,HOUT),r(270,776,12,40,HOUT),r(400,776,12,40,HOUT),r(1180,780,160,16,HOUT),r(1190,796,12,40,HOUT),r(1320,796,12,40,HOUT),
 rug(340,760,.5,M),pion(1040,820,.7,BL),pion(1110,830,.65,I),
 *[c(x,y,10,col) for x,y,col in [(60,780,M),(110,800,OK),(1500,790,M),(1550,780,OK),(1460,810,SNW)]])
# 13 festivalterrein
def tent(x,y,w,h,col1,col2):
    u=p(f"M{x} {y} L{x+w/2} {y-h} L{x+w} {y} z",col1)
    for i in range(1,6,2):
        a=i/6; u+=p(f"M{x+w/2} {y-h} L{x+w*a} {y} L{x+w*(a+1/6)} {y} z",col2)
    u+=p(f"M{x+w/2-30} {y} L{x+w/2} {y-70} L{x+w/2+30} {y} z",I)
    return u
A["toerisme-festivalterrein-tenten-fr"]=svgo(r(0,0,1600,900,"#cfe3ee"),c(1400,130,66,OK),wolk(300,130,.8,SNW),
 p("M0 520 Q400 460 800 500 T1600 480 V900 H0 z","#a9b884"),r(0,680,1600,220,"#bfcfa9"),
 r(500,300,600,260,"#2c2840"),r(480,280,640,30,I),spot(600,330,540,70,"#f2c86b",.35),spot(1000,330,1060,70,"#e8a0a0",.35),r(500,560,600,30,"#3a3650"),
 tent(100,640,420,330,M,SNW),tent(1100,640,420,330,"#2a3f8f",SNW),tent(40,820,220,170,G,SNW),tent(1340,830,220,170,OK,SNW),
 wimpels(40,360,800,360,80,14),wimpels(800,360,1560,360,80,14,[BL,M,SNW,OK,G]),
 lijn("M40 300 v100 M1560 300 v100",GR,8),
 *[rug(x,y,s,col) for x,y,s,col in [(560,850,1,I),(680,870,1.05,M),(800,860,1,GR),(920,880,1.05,I),(1040,850,1,BL),(620,790,.8,GR),(760,790,.8,I),(880,795,.8,M),(1000,790,.8,GR)]],
 *[c(x,y,8,col) for x,y,col in [(700,690,OK),(820,680,M),(940,690,SNW)]])
# 14 strijkkwartet tuin
A["toerisme-strijkkwartet-tuin-fr"]=svgo(r(0,0,1600,900,"#e4eedf"),p("M0 400 Q400 340 800 380 T1600 360 V900 H0 z","#a9b884"),
 r(0,250,1600,200,"#5d7a4f"),*[e(x,260,110,60,"#4f6b43") for x in range(60,1600,200)],
 *[c(x,y,12,col) for x,y,col in [(120,340,M),(260,380,"#e9a0b0"),(560,360,M),(1000,350,"#e9a0b0"),(1280,380,M),(1460,340,"#e9a0b0")]],
 r(0,560,1600,340,"#c8d6a8"),e(800,760,760,135,"#d9cdbf"),
 boom(90,600,1.5),boom(1510,600,1.5),
 *[stoel(x,y,2.3,HOUT) for x,y in [(300,830),(590,850),(1010,850),(1300,830)]],
 *[lessenaar(x,y,2.0) for x,y in [(430,840),(710,860),(890,860),(1170,840)]],
 viool(210,830,1.6,-12),viool(510,850,1.55,-12),viool(1120,850,1.55,12),cello(1420,880,1.05,8),
 *[lantaarntje(x,y,.9) for x,y in ((190,560),(1410,560))],
 slinger(180,300,800,330,50,12),slinger(800,330,1420,300,50,12))
# 15 zomerpodium rivier
A["toerisme-zomerpodium-rivier-fr"]=svgo(r(0,0,1600,900,"#f6d9b0"),r(0,0,1600,260,"#f0b88a"),r(0,140,1600,160,"#f6cfa0"),c(1250,300,110,"#f7e08c"),
 p("M0 400 Q400 340 800 380 T1600 350 V560 H0 z","#8a9a7a"),
 r(0,540,1600,360,"#8fb8c8"),golven(0,1600,590,6,"#d9ecf2"),
 p("M900 540 q150 -130 300 0 v30 h-300 z","#a8743f"),r(1140,500,300,70,"#a8743f"),p("M1160 500 q200 -150 400 0 z","#6f6660"),
 r(0,700,640,200,"#bfcfa9"),
 r(60,420,500,280,"#2c2840"),r(40,400,540,26,I),r(60,700,500,26,"#3a3650"),spot(130,430,160,70,"#f2c86b",.4),spot(490,430,460,70,"#e8a0a0",.4),
 viool(250,690,.9,10),bas(410,700,.45),
 *[bol(x,y,8,LICHT) for x,y in [(100,396),(200,396),(300,396),(400,396),(500,396)]],
 p("M900 760 q60 -50 160 -50 h40 q80 0 100 50 z","#faf7f4"),r(960,690,10,70,GR),
 *[rug(x,y,s,col) for x,y,s,col in [(680,840,1,I),(790,860,1.05,M),(900,850,1,GR),(1010,870,1.05,I),(1120,850,1,BL),(1230,870,1.05,GR)]],
 boom(1500,700,1.2))
# 16 accordeon bal
def accordeon(cx,cy,s=1):
    u=f'<g transform="translate({cx} {cy}) scale({s})">'
    u+=r(-330,-210,150,420,"#6b1a1a",14)+r(180,-210,150,420,"#6b1a1a",14)
    # balg
    for i in range(10):
        x=-180+i*36
        u+=p(f"M{x} -190 h36 l-10 380 h-36 z","#d9d2c6" if i%2==0 else "#b8b0a4")
    u+=r(-190,-200,380,20,I,4)+r(-190,180,380,20,I,4)
    # toetsen rechts
    u+=r(250,-190,60,380,W,6)
    for k in range(7): u+=r(262,-170+k*52,36,34,"#f6efe2",4)
    # knoppen links
    for j in range(4):
        for i in range(2): u+=c(-290+i*70,-120+j*70,22,SNW)
    u+=r(-340,-20,10,40,OK)+r(316,-20,10,40,OK)
    u+=lijn("M-330 -210 q-20 -40 0 -60 M330 -210 q20 -40 0 -60",GR,5)
    return u+'</g>'
A["toerisme-accordeon-bal-fr"]=svgo(r(0,0,1600,900,"#3b2a2a"),r(0,0,1600,560,"#4a3636"),
 wimpels(0,120,800,120,70,16,[M,OK,SNW,G,BL]),wimpels(800,120,1600,120,70,16,[M,OK,SNW,G,BL]),
 slinger(0,60,800,60,50,14),slinger(800,60,1600,60,50,14),
 r(0,560,1600,340,"#a8743f"),*[lijn(f"M0 {y} h1600","#8a5d2c",3) for y in range(620,900,60)],*[lijn(f"M{x} 560 v340","#8a5d2c",2) for x in range(100,1600,200)],
 figuur(1420,820,.85,"#0d0b14"),figuur(1500,810,.85,M),
 figuur(100,820,.85,"#0d0b14"),figuur(190,810,.85,GR),
 r(600,830,400,22,HOUTD,4),r(630,852,16,48,HOUTD),r(960,852,16,48,HOUTD),
 accordeon(800,470,1.4),
 *[bol(x,300,10,col) for x,col in [(200,LICHT),(1400,M)]])
# 17 vleugel terras
def vleugel(x,y,s=1):
    u=f'<g transform="translate({x} {y}) scale({s})">'
    # poten
    for dx in (-300,-20,280): u+=r(dx-14,0,28,200,"#1f1a18",4)
    # klepdeksel open
    u+=p("M-340 -40 L-60 -330 L330 -150 L300 -40 z","#2a2538")+p("M-300 -40 L-60 -290 L270 -150 L250 -40 z","#3a3450")
    u+=lijn("M-60 -330 l0 -90",GR,10)
    u+=p("M-340 -40 L-340 20 Q-300 60 100 60 L360 20 L360 -40 Q300 -20 0 -40 z","#1f1a18")
    # klavier
    u+=r(180,-20,190,24,W,3)
    for k in range(7): u+=lijn(f"M{200+k*24} -20 v24",I,2)
    u+=r(180,-34,190,14,"#1f1a18",3)
    return u+'</g>'
A["toerisme-vleugel-terras-fr"]=svgo(r(0,0,1600,900,"#f4a860"),r(0,0,1600,170,"#5a4a7a"),r(0,170,1600,130,"#c47a8a"),r(0,300,1600,130,"#e88a5a"),c(1250,430,120,"#f7d68c"),
 p("M0 430 Q300 390 700 420 T1600 410 V600 H0 z","#7d6a5a"),*[p(f"M{x} 430 l20 -80 l20 80 z","#4a5a3a") for x in range(100,1600,260)],
 r(0,600,1600,300,"#d9b894"),*[lijn(f"M0 {y} h1600","#b8946a",3) for y in (680,770,860)],*[lijn(f"M{x} 600 v300","#b8946a",3) for x in range(0,1600,200)],
 r(0,560,1600,40,W),*[r(x,520,24,80,W,4) for x in range(40,1600,120)],r(0,500,1600,24,W),
 vleugel(700,560,1.3),
 r(1090,740,90,16,I,5),r(1112,756,10,80,I),r(1150,756,10,80,I),r(1090,720,90,20,"#3a3450",4),
 r(180,720,120,60,"#c9b8a8"),*[plant(x,780,GL) for x in (180,1480)],
 slinger(0,330,800,380,60,14),slinger(800,380,1600,330,60,14),
 lantaarntje(1400,800,.8))
# 18 openluchtpodium heuvel
A["toerisme-openluchtpodium-heuvel-fr"]=svgo(r(0,0,1600,900,"#cfe3ee"),c(1380,140,66,OK),wolk(280,140,.9,SNW),wolk(800,90,.7,SNW),
 p("M0 520 Q300 300 800 300 Q1300 300 1600 520 V900 H0 z","#a9b884"),p("M0 640 Q400 460 800 460 Q1200 460 1600 640 V900 H0 z","#8fa86f"),
 p("M0 780 Q400 620 800 620 Q1200 620 1600 780 V900 H0 z","#7d9067"),
 r(560,270,480,150,"#2c2840"),p("M520 270 Q800 190 1080 270 z","#6f6660"),r(520,270,560,14,I),r(540,420,520,18,"#3a3650"),
 spot(620,290,640,40,"#f2c86b",.0),*[bol(x,262,7,LICHT) for x in range(600,1040,60)],
 r(560,284,12,136,"#6f6660"),r(1028,284,12,136,"#6f6660"),
 viool(700,420,.35,8),bas(880,420,.25),
 wimpels(120,420,560,300,40,8),wimpels(1040,300,1480,420,40,8,[BL,M,SNW,OK,G]),
 boom(150,560,1.1),boom(1470,560,1.1),boom(300,520,.7),
 *[rug(x,500,.45,col) for x,col in zip(range(540,1080,60),[I,GR,M]*4)],
 *[rug(x,570,.6,col) for x,col in zip(range(480,1130,80),[GR,I,BL,M]*4)],
 *[rug(x,670,.8,col) for x,col in zip(range(360,1260,110),[I,M,GR,I]*4)],
 *[rug(x,800,1.0,col) for x,col in zip(range(160,1500,150),[GR,I,M,BL]*4)],
 *[c(x,y,8,col) for x,y,col in [(120,860,M),(1500,860,OK),(40,830,SNW)]])
out=sys.argv[1] if len(sys.argv)>1 else "."
import os; os.makedirs(out, exist_ok=True)
for k,v in A.items(): open(f"{out}/{k}.svg","w").write(v)
print(len(A))
