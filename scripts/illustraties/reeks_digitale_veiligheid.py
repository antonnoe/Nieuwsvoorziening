# Reeks Digitale veiligheid (30-12-2026): 9 beelden, binding fr, groep "digitale veiligheid".
# Elk beeld een eigen onderwerp en een eigen achtergrondkleur, zodat ze naast elkaar in het filter goed te onderscheiden zijn.
# Gebruik: python3 scripts/illustraties/reeks_digitale_veiligheid.py <uitmap>   (SVG, PNG, overzicht en lijst.json; Playwright nodig)
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from teken import *
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
A = {}; META = []
HOUT="#a8743f"; HOUT3="#7a532c"; STAAL="#9aa3ab"; STAAL2="#6c757d"; GLAS="#b8c9d0"; NACHT="#1f2d3a"; NAVY="#14213d"; BLAUW="#2a3f8f"; ROOD="#d9442e"; HUID="#e3d6c6"

def vlak(f): return r(0,0,1600,900,f)
def slot(x,y,s=1,open_=False,col=OK):  # x,y = midden bovenkant van het slotlichaam
    b=(f"M{x-45*s} {y} v{-55*s} a{45*s} {45*s} 0 0 1 {90*s} 0 v{55*s}" if not open_ else f"M{x-45*s} {y} v{-75*s} a{45*s} {45*s} 0 0 1 {90*s} 0 v{20*s}")
    return lijn(b,I,26*s)+lijn(b,STAAL,17*s)+r(x-75*s,y,150*s,120*s,col,12*s)+c(x,y+48*s,15*s,I)+r(x-6*s,y+52*s,12*s,38*s,I)
def beeld(id_,naam,cat,beschr,tw,*d):
    A[id_]=svgo(*d); META.append({"id":id_,"categorie":cat,"groep":"digitale veiligheid","naam":naam,"beschrijving":beschr,"binding":"fr","trefwoorden":tw})

# 1 boetesite dicht: beeldscherm met auto achter een gesloten slagboom, bon en betaalpas op het bureau
u=[vlak("#dfe7df"),r(0,680,1600,220,HOUT),lijn("M0 740 H1600 M0 820 H1600",HOUT3,2)]
u+=[r(720,600,160,90,STAAL2),r(640,680,320,24,STAAL,8),r(330,110,940,510,I,22),r(360,140,880,450,"#cfe0e8"),r(360,480,880,110,GR),lijn("M390 535 h90 M560 535 h90 M730 535 h90 M900 535 h90 M1070 535 h90",W,8)]
u+=[p("M480 470 q10 -70 70 -76 l50 -66 q10 -12 30 -12 h150 q20 0 34 14 l56 66 q70 6 76 74 v30 h-466 z",M),p("M622 394 l36 -48 h52 v48 z M728 394 v-48 h50 l44 48 z",GLAS),c(580,500,44,I),c(580,500,20,STAAL),c(850,500,44,I),c(850,500,20,STAAL),r(934,440,16,22,OK)]
u+=[r(1130,300,50,220,STAAL2,6),r(1116,500,78,24,I,4),r(420,330,740,34,W,6),*[p(f"M{440+k*120} 330 h56 l-20 34 h-56 z",ROOD) for k in range(6)],c(1155,347,22,I)]
u+=[p("M130 700 l170 -26 l34 170 l-170 28 z",W),lijn("M160 730 l110 -17 M166 762 l110 -17 M172 794 l70 -11",GR,6),r(1330,730,210,130,BLAUW,14),r(1330,758,210,26,I),r(1354,804,46,32,OK,5)]
beeld("verkeer-boetesite-dicht-fr","Boetesite gesloten","reizen en verkeer","Beeldscherm met een auto achter een gesloten slagboom, met een bon en een betaalpas ernaast; betaalsite voor verkeersboetes ligt eruit.",
 ["boetes online", "boetes online betalen", "boetesite", "antai", "verkeersboetes online"],*u)

# 2 nepagent aan de telefoon: groot toestel in de hand, op het scherm een pet boven een masker
u=[vlak("#f0dcc0"),c(210,190,250,"#ead0ab"),c(1420,760,300,"#ead0ab")]
u+=[r(520,60,560,820,I,56),r(550,110,500,690,NAVY,20),r(730,78,140,14,STAAL2,7),c(800,840,24,STAAL2)]
u+=[p("M610 640 q10 -150 190 -160 q180 10 190 160 v60 h-380 z",STAAL2),c(800,390,112,HUID)]
u+=[p("M672 322 q-20 -110 128 -118 q148 8 128 118 q-128 -34 -256 0 z",BLAUW),p("M660 332 q140 -46 280 0 q-10 40 -60 34 q-80 -22 -160 0 q-50 6 -60 -34 z",I),c(800,262,20,OK)]
u+=[p("M690 384 q110 -30 220 0 q0 62 -56 62 q-40 0 -54 -26 q-14 26 -54 26 q-56 0 -56 -62 z",M),e(748,408,24,13,W),e(852,408,24,13,W)]
u+=[c(660,735,42,ROOD),c(940,735,42,GL),lijn("M640 735 q20 -18 40 0 M920 735 q20 -18 40 0",W,12)]
u+=[lijn("M440 300 q-60 150 0 300 M370 250 q-90 200 0 400 M1160 300 q60 150 0 300 M1230 250 q90 200 0 400",M,14)]
beeld("algemeen-nepagent-telefoon-fr","Neptelefoontje van een oplichter","algemeen","Telefoon met op het scherm een beller met een politiepet en een masker; oplichters die zich voordoen als agent of bankmedewerker.",
 ["gegevens gestolen","oplichters","oplichting","nepagent","nepgendarmes","neptelefoontje","telefoonfraude","spoofing","arnaque"],*u)

# 3 ministerie met kabel eruit: statig gebouw, vlag, hek op slot
u=[vlak("#cfdde6"),wolk(250,150,1,W),wolk(1250,110,1.1,W),r(0,690,1600,210,"#d9cdbf"),tegels(690,160,"#c4b5a2")]
u+=[r(250,300,1100,390,"#efe3cf"),r(230,270,1140,34,ZA),p("M560 270 L800 130 L1040 270 z",ZA),c(800,212,26,W),r(796,40,8,92,I),r(804,44,34,60,BLAUW),r(838,44,34,60,W),r(872,44,34,60,ROOD)]
u+=[kozijn(x,y,70,100) for y in (340,520) for x in (300,410,1120,1230)]
u+=[r(x,310,36,380,W) for x in (560,660,904,1004)]+[p("M740 690 v-240 q60 -60 120 0 v240 z",I)]
u+=[r(x,560,12,250,I) for x in range(40,1600,62)]+[r(0,590,1600,16,I),r(0,770,1600,16,I)]+[p(f"M{x-4} 562 l10 -26 l10 26 z",OK) for x in range(40,1600,62)]
u+=[lijn("M650 640 q150 90 300 0 M650 700 q150 -90 300 0",STAAL2,22),slot(800,640,1.35)]
beeld("politiek-ministerie-op-slot-fr","Ministerie op slot","politiek","Ministerie met Franse vlag achter een hek met ketting en hangslot; cyberaanval op een ministerie of overheidsdienst.",
 ["cyberaanval bij","mailsysteem","cyberaanval bij binnenlandse zaken","cyberaanval op ministerie","aanval op ministerie","overheidssite plat","overheidssite gehackt","ministerie gehackt"],*u)

# 4 serverruimte met alarm
u=[vlak("#3a1518"),p("M0 900 L420 640 H1180 L1600 900 z","#59262a"),lijn("M210 770 H1390 M700 640 L560 900 M900 640 L1040 900","#3a1518",4)]
for k,(x,y,w,h) in enumerate([(60,90,300,720),(420,170,220,500),(960,170,220,500),(1240,90,300,720)]):
    u+=[r(x,y,w,h,I,8)]
    n=9 if h>600 else 8
    for q in range(n):
        yy=y+24+q*(h-40)/n; hh=(h-40)/n-14
        fout=(k*3+q*5)%4==0
        u+=[r(x+20,round(yy),w-40,round(hh),"#5b2a2c" if fout else NACHT,4),c(x+44,round(yy+hh/2),9,ROOD if fout else "#2f9e6a"),c(x+72,round(yy+hh/2),9,ROOD if fout else OK),lijn(f"M{x+105} {yy+hh/2:.0f} h{w-150}",STAAL2,5)]
u+=[p("M800 250 L968 560 H632 z",OK),p("M800 306 L916 526 H684 z",W),r(786,370,28,92,M,8),c(800,492,17,M)]
u+=[r(740,60,120,20,STAAL2,4),p("M752 80 h96 v36 q-48 60 -96 0 z",ROOD),lijn("M700 110 l-70 -20 M900 110 l70 -20 M720 160 l-50 40 M880 160 l50 40",ROOD,12)]
beeld("algemeen-serverruimte-alarm-fr","Alarm in de serverruimte","algemeen","Rijen servers met rode lampjes, een waarschuwingsdriehoek en een zwaailicht; golf van cyberaanvallen, storing door een hack.",
 ["gehackt","golf van cyberaanvallen","reeks cyberaanvallen","cyberaanvallen treft","servers","serverruimte","massale cyberaanval"],*u)

# 5 winkelwagen met open slot
u=[vlak("#f2cfa8"),r(0,660,1600,240,"#e0b487"),tegels(660,160,"#c99a6b")]
for y in (120,300,480):
    u+=[r(40,y+110,420,18,HOUT3),r(1180,y+110,380,18,HOUT3)]
    for k in range(4): u+=[r(60+k*98,y+20+(k%2)*26,70,90-(k%2)*26,[M,G,OK,BLAUW][(k+y//180)%4],6),r(1200+k*90,y+30-(k%2)*10,62,80+(k%2)*10,[G,OK,BLAUW,M][(k+y//180)%4],6)]
u+=[lijn("M420 250 h110 l130 400 h500",I,26),lijn("M420 250 h110 l130 400 h500",STAAL,15),p("M548 320 H1230 L1140 590 H634 z",W),lijn("M570 390 H1207 M594 456 H1184 M614 522 H1162 M680 320 l40 270 M810 320 l20 270 M940 320 v270 M1070 320 l-30 270",STAAL2,7)]
u+=[c(720,740,46,I),c(720,740,18,STAAL),c(1090,740,46,I),c(1090,740,18,STAAL),slot(890,360,1.75,True)]
beeld("economie-winkelwagen-open-slot-fr","Winkelwagen met open slot","economie en ondernemen","Winkelwagen met een groot opengebroken hangslot voor winkelschappen; gestolen klantgegevens bij winkels en webwinkels.",
 ["klantgegevens", "gegevens van klanten", "webwinkel", "cyberaanvallen treffen", "datalek bij winkel"],*u)

# 6 bankpas met schild
u=[vlak("#cfe0d2"),c(800,470,400,"#bcd3c1"),lijn("M120 180 h180 v90 M1480 740 h-190 v-90 M120 700 h150 v-110 M1480 170 h-160 v110",G,8),*[c(x,y,16,G) for x,y in [(120,180),(1480,740),(120,700),(1480,170)]]]
u+=[f'<g transform="rotate(-9 700 460)">',r(300,240,820,470,NAVY,38),r(300,310,820,84,I),r(370,450,130,96,OK,12),lijn("M370 498 h130 M435 450 v96",I,4),*[r(370+k*150,600,110,22,STAAL,8) for k in range(4)],lijn("M960 460 q34 40 0 80 M992 440 q54 60 0 120 M1024 420 q74 80 0 160",W,11),'</g>']
u+=[p("M1130 300 q100 -10 170 -70 q70 60 170 70 q10 260 -170 370 q-180 -110 -170 -370 z",W),p("M1165 332 q80 -12 135 -56 q55 44 135 56 q2 200 -135 290 q-137 -90 -135 -290 z",G),lijn("M1235 440 l50 56 l92 -108",W,30)]
beeld("economie-bankpas-schild-fr","Bankpas met schild","economie en ondernemen","Grote bankpas met een beschermend schild; banken en toezichthouders waarschuwen voor cyberaanvallen, bescherming van je rekening.",
 ["aanvallen op banken","cyberaanvallen op banken","bankgegevens","bankpas","rekening beveiligen","iban gelekt"],*u)

# 7 klantenkaart aan vishaak
u=[vlak("#a9ccd8"),r(0,0,1600,190,"#e9f1f3"),p("M0 190 q100 -40 200 0 t200 0 t200 0 t200 0 t200 0 t200 0 t200 0 t200 0 V900 H0 z","#6fa3b5"),p("M0 640 q400 -60 800 0 t800 0 V900 H0 z","#4f8799"),p("M0 830 q200 -40 420 0 t500 0 t680 -10 V900 H0 z",ZA)]
u+=[lijn("M960 0 V300",I,7),c(960,300,20,STAAL),lijn("M960 320 V600 q0 120 -120 120 q-110 0 -110 -110",I,38),lijn("M960 320 V600 q0 120 -120 120 q-110 0 -110 -110",STAAL,26),p("M730 560 l-46 74 h84 z",STAAL)]
u+=['<g transform="rotate(12 640 470)">',r(330,340,560,330,M,30),r(330,392,560,54,MD),p("M610 640 c-120 -70 -110 -150 -56 -156 q36 0 56 40 q20 -40 56 -40 c54 6 64 86 -56 156 z",W),r(780,560,70,60,OK,8),c(815,390,0,W),'</g>',lijn("M842 720 q-112 0 -112 -110 l0 -40",STAAL,26)]
u+=[p(f"M{x} {y} q{60*s} {-46*s} {130*s} 0 q{-70*s} {46*s} {-130*s} 0 z M{x+4*s} {y} l{-44*s} {-32*s} v{64*s} z",f)+c(x+100*s,y-6*s,5*s,I) for x,y,s,f in [(1160,420,1.4,OK),(1240,600,1.1,"#e7dfd8"),(180,560,1.2,"#f0a43a")]]
u+=[c(x,y,q,"#dcecf2") for x,y,q in [(1100,300,12),(1120,260,8),(300,430,14),(330,380,9),(1400,720,12)]]
beeld("economie-klantenkaart-vishaak-fr","Klantenkaart aan een vishaak","economie en ondernemen","Klantenkaart aan een grote vishaak onder water, met vissen eromheen; nepberichten en phishing na een datalek.",
 ["datalek", "klantenkaart", "phishing", "nepmails", "nepberichten", "valse sms", "hameçonnage"],*u)

# 8 laboratorium
u=[vlak("#e6dcf0"),r(0,650,1600,250,W),r(0,650,1600,26,STAAL),*[r(80+k*150,90,120,150,"#d6c8e6",6) for k in range(3)],r(60,240,460,16,STAAL2)]
u+=[p("M100 240 v-70 l24 -40 v-20 h40 v20 l24 40 v70 z",GLAS),r(262,150,60,90,OK,6),r(412,130,70,110,G,6)]
u+=[r(470,470,560,36,HOUT),r(470,610,560,46,HOUT),r(480,506,30,104,HOUT3),r(990,506,30,104,HOUT3)]
for k,f in enumerate([M,OK,M,"#6b3a7a",M]): 
    x=540+k*95; u+=[f'<path d="M{x} 330 h56 v252 a28 28 0 0 1 -56 0 z" fill="{W}"/>',p(f"M{x} {420+(k%3)*24} h56 V582 a28 28 0 0 1 -56 0 z",f),r(x-8,316,72,24,[BLAUW,G,BLAUW,G,BLAUW][k],6)]
u+=[r(470,470,560,30,HOUT),r(1100,626,300,30,I,8),r(1210,560,90,70,STAAL2),p("M1230 566 q210 -70 150 -300 l-90 -36 l-14 40 l66 28 q30 160 -130 220 z",STAAL2),'<g transform="rotate(24 1250 330)">',r(1210,180,80,230,W,10),r(1226,140,48,44,I,6),r(1228,410,44,44,I,4),'</g>',r(1130,520,170,20,I,4)]
u+=[slot(260,560,1.6,True)]
beeld("algemeen-laboratorium-datalek-fr","Laboratorium met open slot","algemeen","Reageerbuizen en een microscoop op een laboratoriumtafel met een opengebroken hangslot; gelekte medische gegevens.",
 ["datalek", "datalek bij laboratorium", "laboratoriumketen", "medische gegevens"],*u)

# 9 patientendossier
u=[vlak("#bfe0db"),r(0,720,1600,180,"#93c4bd"),r(120,90,300,470,W,8),*[kozijn(150+k*135,130+q*140,90,95) for k in range(2) for q in range(3)]]
u+=['<g transform="rotate(-5 800 470)">',r(500,130,640,700,HOUT,24),r(540,180,560,620,W,6),r(690,96,260,80,STAAL,14),c(820,120,16,I),r(600,250,150,150,M,10),r(655,268,40,114,W),r(618,305,114,40,W),lijn("M800 270 h240 M800 320 h240 M800 370 h160",GR,12),lijn("M590 500 h110 l30 -70 l50 150 l40 -110 l24 30 h206",M,12),lijn("M600 640 h420 M600 690 h420 M600 740 h260",GR,12),'</g>']
u+=[lijn("M1240 120 q-60 220 70 240 q130 -20 70 -240 M1310 360 v150 q0 110 100 110 q90 0 90 -90",I,24),lijn("M1240 120 q-60 220 70 240 q130 -20 70 -240 M1310 360 v150 q0 110 100 110 q90 0 90 -90",STAAL2,14),c(1500,500,48,STAAL),c(1500,500,24,I)]
u+=[f'<g transform="translate({x} {y}) rotate({h}) scale({z})">'+p("M0 0 q70 -26 150 0 v190 q-80 26 -150 0 z",W)+lijn("M24 48 q50 -16 102 0 M24 88 q50 -16 102 0 M24 128 q30 -12 60 0",GR,8)+'</g>' for x,y,h,z in [(1130,560,18,1.05),(1330,640,-22,.95),(1180,300,-14,.8)]]
beeld("algemeen-patientendossier-gelekt-fr","Gelekt patiëntendossier","algemeen","Klembord met medisch dossier, stethoscoop en vellen die wegwaaien; datalek bij een ziekenhuis of arts.",
 ["datalek", "datalek ziekenhuis", "datalek bij ziekenhuis", "patiëntendossier", "patiëntgegevens", "gegevens van patiënten", "cyberaanval op ziekenhuis"],*u)

for k,v in A.items(): open(f"{OUT}/{k}.svg","w").write(v)
for m in META: m["svg"]=f"/illustraties/{m['id']}.svg"; m["png"]=f"/illustraties/{m['id']}.png"
json.dump(META,open(f"{OUT}/lijst.json","w"),ensure_ascii=False,indent=1)
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={"width":1200,"height":675})
    for k,v in A.items():
        pg.set_content(f'<style>*{{margin:0}}svg{{display:block;width:1200px;height:675px}}</style>{v}'); pg.screenshot(path=f"{OUT}/{k}.png")
    pg.set_viewport_size({"width":1260,"height":900})
    pg.set_content('<style>body{margin:15px;font:600 17px sans-serif;background:#fff;display:grid;grid-template-columns:repeat(3,400px);gap:15px}svg{width:400px;display:block}</style>'+"".join(f"<div>{A[m['id']]}<p style='margin:6px 0'>{n+1}. {m['naam']}</p></div>" for n,m in enumerate(META)))
    pg.screenshot(path=f"{OUT}/overzicht.png",full_page=True); b.close()
