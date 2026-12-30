# Reeks Dagelijks nieuws (30-12-2026): 12 beelden, binding fr: terugroepacties, geld, uitverkoop, nieuwe regels, vervoer, zorg, afval, water en sparen.
# Eén groot onderwerp per beeld en elk een eigen achtergrondkleur; te herkennen op 128 x 72.
# Gebruik: python3 scripts/illustraties/reeks_dagelijks_nieuws.py <uitmap>   (SVG, PNG, overzicht en lijst.json; Playwright nodig)
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from teken import *
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
A = {}; META = []
HOUT="#a8743f"; HOUT3="#7a532c"; STAAL="#9aa3ab"; STAAL2="#6c757d"; GLAS="#b8c9d0"; NACHT="#1f2d3a"; NAVY="#14213d"; BLAUW="#2a3f8f"; ROOD="#d9442e"; WATER="#7fb7d1"; KARTON="#c99a5f"; ROZE="#e79a9a"; ORANJE="#f0a43a"

def vlak(f): return r(0,0,1600,900,f)
def groep(tf,*d): return f'<g transform="{tf}">'+"".join(d)+'</g>'
def driehoek(x,y,s=1):  # waarschuwingsdriehoek, x,y = midden
    return groep(f"translate({x} {y}) scale({s})",p("M0 -165 L190 160 H-190 z",OK,'stroke-width="7"'),p("M0 -108 L138 128 H-138 z",W),r(-15,-48,30,98,ROOD,10),c(0,86,18,ROOD))
def munt(x,y,rr=60): return c(x,y,rr,OK)+f'<circle cx="{x}" cy="{y}" r="{rr*.72:.0f}" fill="#f0d68f"/>'
def stapel(x,y,n,b=75,h=34):  # stapel munten, y = onderkant
    return "".join(p(f"M{x-b} {y-h*(k+1)} v{h} a{b} 20 0 0 0 {2*b} 0 v{-h} z",OK) for k in range(n))+e(x,y-h*n,b,20,"#f0d68f")
def procent(x,y,s=1,f=W): # percentageteken als vorm: twee rondjes en een streep
    return lijn(f"M{x+42*s} {y-58*s} L{x-42*s} {y+58*s}",f,16*s)+f'<g fill="none" stroke="{f}" stroke-width="{14*s}"><circle cx="{x-40*s}" cy="{y-36*s}" r="{21*s}"/><circle cx="{x+40*s}" cy="{y+36*s}" r="{21*s}"/></g>'
def kruis(x,y,s,f): return p(f"M{x-s} {y-3*s} h{2*s} v{2*s} h{2*s} v{2*s} h{-2*s} v{2*s} h{-2*s} v{-2*s} h{-2*s} v{-2*s} h{2*s} z",f)
def biljet(f,f2): # bankbiljet 520 x 270 zonder cijfers, oorsprong linksboven
    return r(0,0,520,270,f,10)+r(22,22,476,226,f2,6)+c(150,135,68,f)+lijn("M112 165 v-34 a38 38 0 0 1 76 0 v34",W,12)+lijn("M280 175 q50 -76 100 0 q50 -76 100 0 M270 180 h216",f,10)
def beeld(id_,naam,cat,gr,beschr,tw,*d):
    A[id_]=svgo(*d); META.append({"id":id_,"categorie":cat,"groep":gr,"naam":naam,"beschrijving":beschr,"binding":"fr","trefwoorden":tw})

# 1 terugroepactie levensmiddelen
u=[vlak("#dfe9dc")]
for y in (40,300): 
    for k in range(9):
        f=[G,OK,"#c9b8a8",BLAUW][(k+y//100)%4]; u+=[r(50+k*172,y+50,110,170,f,10),r(50+k*172,y+100,110,60,W)]
    u+=[r(0,y+220,1600,26,HOUT3)]
u+=[r(0,700,1600,200,HOUT),lijn("M0 770 H1600 M0 840 H1600",HOUT3,2)]
u+=[p("M230 330 V760 a210 56 0 0 0 420 0 V330 z",STAAL),p("M230 410 a210 56 0 0 0 420 0 V680 a210 56 0 0 1 -420 0 z",M),e(440,330,210,56,"#d3d9de"),e(440,330,172,42,STAAL),p("M440 312 a40 18 0 1 1 -2 0 z M420 338 h40 l-6 22 h-28 z",W)]
u+=[p("M330 580 q90 -92 200 -10 l56 -44 v116 l-56 -44 q-110 82 -200 -18 z",OK),c(384,570,9,I)]
u+=[p("M730 250 l24 -34 h290 l24 34 V790 H730 z",ORANJE),lijn("M730 250 H1068 M730 300 H1068",I,4),r(765,350,268,250,W,16),p("M800 480 h198 q-10 96 -99 96 q-89 0 -99 -96 z",BLAUW),e(899,480,99,22,OK),c(860,476,13,M),c(910,484,13,M),c(945,474,13,M),lijn("M780 660 h230 M780 710 h160",HOUT3,12)]
u+=[driehoek(1250,600,1.42)]
beeld("economie-terugroepactie-levensmiddelen-fr","Terugroepactie in de supermarkt","economie en ondernemen","dagelijks leven","Conservenblik en pak voedsel voor een winkelschap met een grote waarschuwingsdriehoek; terugroepactie van levensmiddelen, salmonella of listeria in voedsel.",
 ["terugroepactie","terugroepactie levensmiddelen","teruggeroepen","terugroep van voedsel","rappel conso","salmonella","listeria"],*u)

# 2 terugroepactie speelgoed
u=[vlak("#d5e3ee"),r(0,720,1600,180,"#d9cdbf"),tegels(720,160,"#c4b5a2")]
u+=[r(960,110,600,610,ZA),r(930,70,660,56,GR),r(1170,320,190,400,HOUT3),r(1194,350,142,240,GLAS),c(1210,630,12,OK),r(1000,340,130,240,GLAS),r(1400,340,130,240,GLAS),c(1065,530,30,ROOD),r(1440,510,50,70,G),r(1000,580,130,14,HOUT),r(1400,580,130,14,HOUT)]
u+=[p(f"M{960+k*100} 190 h100 v90 a50 40 0 0 1 -100 0 z",[M,W][k%2]) for k in range(6)]+[r(950,170,620,30,MD)]
# beer
BR="#b07a45"; BR2="#dcb98a"
u+=[c(330,190,62,BR),c(330,190,32,BR2),c(590,190,62,BR),c(590,190,32,BR2),c(460,470,170,BR),p("M286 440 q-90 -60 -110 40 q30 80 130 60 z M634 440 q90 -60 110 40 q-30 80 -130 60 z",BR),c(460,270,158,BR),e(460,325,72,56,BR2),e(460,302,26,18,I),c(398,250,14,I),c(522,250,14,I),lijn("M460 320 v22 q-26 22 -44 2 M460 342 q26 22 44 2",I,6)]
u+=[p("M170 520 L60 620 L150 660 L230 560 z",KARTON),p("M750 520 L860 620 L770 660 L690 560 z",KARTON),r(170,520,580,320,KARTON),lijn("M170 560 H750",HOUT3,3),driehoek(460,705,.72)]
u+=[p("M800 700 q190 90 330 -20 l-50 -48 l190 -22 l-14 190 l-52 -52 q-190 160 -420 30 z",ROOD)]
beeld("economie-terugroepactie-speelgoed-fr","Speelgoed terug naar de winkel","economie en ondernemen","dagelijks leven","Doos met teddybeer en waarschuwingsdriehoek die met een pijl terug naar de winkel gaat; terugroepactie van speelgoed, apparaten of andere producten.",
 ["terugroepactie","terugroepacties speelgoed","terugroepactie speelgoed","terugroepactie product","gevaarlijk speelgoed","onveilig speelgoed","speelgoed teruggeroepen","onveilige producten"],*u)

# 3 contant geld
u=[vlak("#f1dfb8"),c(800,430,400,"#e8d09c"),r(0,740,1600,160,HOUT),lijn("M0 800 H1600",HOUT3,2)]
u+=[groep("translate(330 300) rotate(-22)",biljet("#6f9fc2","#cfe0ea")),groep("translate(530 95) rotate(-5)",biljet(GL,"#cfe3cf")),groep("translate(800 120) rotate(17)",biljet("#d98a4a","#f3dcc3"))]
u+=[p("M330 450 q0 -40 40 -40 H1200 q40 0 40 40 V770 q0 40 -40 40 H370 q-40 0 -40 -40 z",M),lijn("M356 476 q0 -40 40 -40 H1174 q40 0 40 40 V742 q0 40 -40 40 H396 q-40 0 -40 -40 z",OK,4),p("M1240 540 H1040 q-60 0 -60 65 q0 65 60 65 h200 z",MD),c(1050,605,24,OK)]
u+=[munt(300,770,86),munt(470,810,66),munt(1330,740,96),munt(1180,812,62),munt(1470,812,60)]
beeld("economie-contant-geld-fr","Contant geld","economie en ondernemen","geld en bedrijven","Portemonnee vol bankbiljetten met losse munten ervoor; contant betalen, geldautomaten, cash en betaalgrenzen.",
 ["contant geld","contant geld in huis","contant geld thuis","contante reserve","contant betalen","contante betaling","contanten","cash betalen","bankbiljet","geldautoma","espèces"],*u)

# 4 uitverkoop
u=[vlak("#e9d3cf"),r(0,790,1600,110,"#d9cdbf"),tegels(790,160,"#c4b5a2"),r(60,60,1480,730,HOUT3),r(110,190,1380,560,"#f7efe2"),r(110,690,1380,60,ZA)]
u+=[p(f"M{60+k*148} 60 h148 v100 a74 50 0 0 1 -148 0 z",[M,W][k%2]) for k in range(10)]
u+=[lijn("M190 700 V300 H850 V700",I,22),lijn("M190 700 V300 H850 V700",STAAL,13)]
def jas(x,f,l=230): return lijn(f"M{x} 300 v-16 q20 -20 26 4",I,5)+p(f"M{x-24} 322 h48 l66 34 l-16 86 l-28 -8 v{l} h-92 v{-l} l-28 8 l-16 -86 z",f)
u+=[jas(280,BLAUW),jas(410,OK,200),jas(540,G),p("M640 322 h60 l12 96 l62 220 h-208 l62 -220 z",ROZE),lijn("M670 300 v22",I,5),jas(790,"#6b3a7a",210)]
for x in (300,560,800): u+=[lijn(f"M{x} 440 l20 60",I,4),r(x-8,500,62,84,ROOD,6)+procent(x+23,542,.42)]
u+=[lijn("M1180 160 q-20 60 0 120",I,8),groep("rotate(10 1180 480)",p("M1180 240 l150 120 V720 H1030 V360 z",ROOD,'stroke-width="7"'),c(1180,320,24,W),procent(1180,540,1.75))]
beeld("economie-uitverkoop-etalage-fr","Uitverkoop in de etalage","economie en ondernemen","dagelijks leven","Etalage met een kledingrek en een groot rood prijskaartje met kortingsteken; winteruitverkoop, zomeruitverkoop, soldes en kortingen in winkels.",
 ["uitverkoop","winteruitverkoop","zomeruitverkoop","soldes","kortingsperiode"],*u)

# 5 nieuwe regels per 1 januari
u=[vlak("#cddbea")]+[c(x,y,q,W) for x,y,q in [(120,140,12),(260,300,9),(1430,120,13),(1500,330,9),(160,520,10),(1340,240,8),(330,90,8),(1240,80,9)]]
u+=[r(0,740,1600,160,HOUT),lijn("M0 805 H1600",HOUT3,2),r(430,130,720,640,GR,20),r(410,110,720,640,W,20),p("M410 130 q0 -20 20 -20 H1110 q20 0 20 20 V260 H410 z",M)]
u+=[r(x,70,26,90,STAAL,12) for x in (520,640,875,995)]
for j in range(4):
    for k in range(6): u+=[r(455+k*108,300+j*104,90,84,"#efe8e1" if (j,k)!=(0,0) else OK,8)]
u+=[f'<circle cx="500" cy="342" r="68" fill="none" stroke="{ROOD}" stroke-width="14"/>']
u+=[p("M1130 420 V750 H760 q210 -20 250 -130 q30 -90 120 -200 z","#b9c9d8"),p("M760 750 q130 -170 100 -260 q130 30 270 -70 q-60 120 -120 200 q-70 110 -250 130 z",ZA)]
u+=[groep("rotate(-9 260 690)",r(70,560,400,260,W,8),p("M70 568 L270 720 L470 568 z",B),lijn("M70 820 L220 682 M470 820 L320 682",I,4),c(270,716,34,M))]
u+=[stapel(1200,830,4,82),stapel(1390,840,8,82),munt(1530,810,48)]
beeld("algemeen-nieuwe-regels-januari-fr","Nieuwe regels vanaf januari","algemeen","dagelijks leven","Kalender waarvan het blad omslaat, met de eerste dag omcirkeld, een brief en stapels munten; nieuwe regels, tarieven en prijzen die in januari ingaan.",
 ["verandert er per 1 januari","verandert per 1 januari","verandert op 1 januari","verandert er op 1 januari","verandert vanaf 1 januari","nieuwe regels per 1 januari","nieuwe regels vanaf 1 januari","nieuwe regels in januari","veranderingen per 1 januari","nieuwe prijzen per 1 januari","verandert in januari","veranderen op 1 januari","veranderen per 1 januari","regels veranderen op 1 januari"],*u)

# 6 treinkaartje en tarieven
u=[vlak("#c9e0e6"),wolk(300,120,1,W),wolk(1330,90,.9,W),p("M0 420 q300 -120 700 -20 t900 -40 V640 H0 z","#a9c7a4"),r(0,600,1600,40,STAAL2),r(0,640,1600,260,"#d9cdbf"),r(0,640,1600,18,OK)]
u+=[p("M0 220 H930 q250 10 400 210 q70 110 -40 150 H0 z",W),p("M0 470 H1352 q10 80 -62 110 H0 z",BLAUW),p("M985 252 q170 40 262 150 h-226 q-36 0 -36 -40 z",NACHT),lijn("M0 450 H1340",M,14),*[r(60+k*150,290,110,100,NACHT,14) for k in range(5)],r(820,270,110,300,ZA,12),c(1290,500,20,OK),*[c(x,596,34,I) for x in (150,290,700,840,1130)]]
u+=[groep("rotate(-8 760 660)",p("M330 480 H1200 V600 a45 45 0 0 0 0 90 V830 H330 V690 a45 45 0 0 0 0 -90 z",W,'stroke-width="7"'),p("M330 480 H1200 V560 H330 z",M),lijn("M960 575 V820",GR,6).replace('/>',' stroke-dasharray="14 18"/>'),
    r(430,600,170,150,BLAUW,28),r(455,625,120,58,GLAS,8),c(470,718,13,OK),c(560,718,13,OK),lijn("M460 750 l-24 40 M570 750 l24 40",I,9),
    lijn("M650 625 h250 M650 680 h190 M650 735 h230",GR,16),*[r(990+a*37,615+b_*37,31,31,I) for a,b_ in [(0,0),(2,0),(1,1),(3,1),(0,2),(2,2),(3,3),(1,3),(0,3),(3,0)]])]
u+=[stapel(1370,850,5,88),munt(1520,810,58),munt(1240,850,44)]
beeld("verkeer-treinkaartje-tarieven-fr","Treinkaartje en tarieven","reizen en verkeer","openbaar vervoer en reizen","Groot treinkaartje met munten voor een trein aan het perron; treintarieven, prijs van een treinkaartje, abonnementen en kortingskaarten.",
 ["treinkaartje","treinkaartjes","treintarie","treintarieven","treinkaartjes duurder","treinkaartjes worden duurder","duurdere treinkaartjes","treinticket","prijs van treinkaart","prijzen van treinkaart","treinabonnement","kortingskaart trein"],*u)

# 7 nachtbus bij de halte
u=[vlak(NAVY),c(1390,130,74,"#f0e3b8"),c(1356,112,64,NAVY).replace("/>",' stroke="none"/>')]+[c(x,y,4,W) for x,y in [(100,90),(260,50),(450,120),(700,60),(960,110),(1130,50),(1250,220),(1540,260),(590,40)]]
u+=[r(x,y,w,560-y+200,"#22324f") for x,y,w in [(0,230,210),(210,300,170),(380,200,200),(580,280,240),(820,220,190),(1010,310,220),(1230,260,190),(1420,330,180)]]
u+=[r(x,y,26,36,OK) for x,y in [(50,270),(120,340),(420,240),(500,240),(640,310),(870,250),(1290,300),(1470,370)]]
u+=[r(0,700,1600,200,"#3b4658"),r(0,690,1600,28,GR),lijn("M60 840 h160 M340 840 h160 M620 840 h160 M900 840 h160 M1180 840 h160",OK,10)]
u+=[p("M1180 610 L1600 560 V760 L1180 660 z","#f0e3b8",'opacity="0.55" stroke="none"')]
u+=[r(300,290,900,450,M,44),r(300,600,900,60,W),r(340,380,150,170,"#f7e2a0",12),r(510,380,150,170,"#f7e2a0",12),r(850,380,150,170,"#f7e2a0",12),r(690,370,130,340,"#f7e2a0",10),lijn("M755 370 v340",I,6),r(1030,380,168,190,"#cfe0e8",14),r(1060,310,130,44,I,8),lijn("M1080 332 h90",OK,12),c(1180,620,20,OK)]
u+=[c(415,470,28,I)+p("M370 550 q0 -52 45 -52 q45 0 45 52 z",I),c(925,470,28,I)+p("M880 550 q0 -52 45 -52 q45 0 45 52 z",I)]
u+=[c(x,740,66,I)+c(x,740,30,STAAL) for x in (470,1030)]
u+=[r(1330,350,16,400,STAAL),r(1280,300,116,116,BLAUW,14),r(1306,330,64,46,W,8),c(1322,384,8,W),c(1354,384,8,W),figuur(1435,780,1.15,ST),figuur(1540,780,1,"#8fa3b8")]
u+=[r(40,330,14,420,STAAL),r(210,330,14,420,STAAL),r(20,310,224,26,GLAS),r(54,350,156,250,"#4a6275"),r(60,640,150,20,HOUT)]
beeld("verkeer-nachtbus-halte-fr","Nachtbus bij de halte","reizen en verkeer","openbaar vervoer en reizen","Verlichte bus bij een halte met wachtende reizigers in de nacht; nachtbussen, stadsbussen en streekvervoer.",
 ["nachtbus","nachtbussen","nachtbus parijs","buslijn","bushalte","busdienst","streekbus","stadsbus","noctilien","bussen"],*u)

# 8 vaccinatie
VI="#8fb89a"
u=[vlak("#d6ebe4")]
def virus(x,y,s,f=VI): return "".join(groep(f"translate({x} {y}) rotate({k*45}) scale({s})",lijn("M0 -60 V-92",f,12),c(0,-98,13,f)) for k in range(8))+c(x,y,64*s,f)+c(x-20*s,y-14*s,12*s,G)+c(x+22*s,y+16*s,14*s,G)
u+=[virus(210,190,1.15),virus(1420,170,.95),virus(1130,110,.6),r(0,750,1600,150,W),r(0,750,1600,22,STAAL)]
u+=[groep("rotate(-7 420 560)",r(190,350,420,470,W,10),r(170,340,420,470,OK,14),r(200,340,20,470,HOUT),c(395,520,104,W),kruis(395,520,29,G),lijn("M300 700 h190 M330 745 h130",HOUT3,12))]
u+=[r(1200,470,240,340,GLAS,30),r(1200,570,240,170,W),r(1200,600,240,60,G),r(1240,420,160,60,STAAL2,6),r(1225,360,190,74,M,12)]
u+=[groep("translate(870 440) rotate(-38)",lijn("M-300 0 H-470",I,14),lijn("M-300 0 H-470",STAAL,7),p("M-240 -30 h-50 l-20 18 v24 l20 18 h50 z",STAAL2),r(-240,-75,430,150,W,14),r(-232,-66,250,132,"#8fc7d8",8),r(18,-66,26,132,I),lijn("M-170 -75 v44 M-110 -75 v60 M-50 -75 v44 M10 -75 v60 M70 -75 v44 M130 -75 v60",I,6),r(190,-120,30,240,STAAL2,10),r(220,-18,150,36,STAAL),r(370,-85,34,170,STAAL2,14))]
beeld("algemeen-vaccinatie-prikboekje-fr","Vaccinatie","algemeen","zorg","Injectiespuit, flesje vaccin en prikboekje met virusdeeltjes op de achtergrond; vaccinatie en besmettelijke ziekten zoals griep, mazelen en hersenvliesontsteking.",
 ["vaccin","vaccinatie","vaccinatiecampagne","inenting","prikboekje","griepprik","griepgolf","besmettelijke ziekte","mazelen","kinkhoest","meningokokken","hersenvliesontsteking","griepepidemie"],*u)

# 9 online zorgdossier
u=[vlak("#f3dccb"),r(0,740,1600,160,HOUT),lijn("M0 810 H1600",HOUT3,2),plant(150,740),r(96,690,110,60,W,8)]
u+=[r(330,90,900,600,I,30),r(365,125,830,530,W,8),r(365,125,830,76,GL),c(410,163,14,W),c(452,163,14,W),lijn("M520 163 h300",W,14),p("M230 700 H1330 L1410 780 H150 z",STAAL),r(680,712,200,26,STAAL2,8)]
u+=[r(410,240,270,270,M,24),kruis(545,375,40,W),lijn("M730 265 h400 M730 325 h400 M730 385 h260",GR,18),lijn("M410 580 h170 l34 -50 l44 100 l44 -140 l40 90 h400",M,12),r(1010,365,130,100,"#d6ebe4",10),lijn("M1040 415 l24 26 l46 -52",G,14)]
s="M1190 150 q-30 210 90 220 q120 -10 90 -220 M1280 370 v170 q0 130 110 130 q95 0 95 -100"
u+=[lijn(s,I,34),lijn(s,NAVY,24),c(1190,140,18,STAAL),c(1370,140,18,STAAL),c(1485,540,64,STAAL),c(1485,540,34,W)]
beeld("algemeen-online-zorgdossier-fr","Online zorgdossier","algemeen","zorg","Laptop met een medisch kruis en hartlijn op het scherm en een stethoscoop ernaast; online medisch dossier, Mon espace santé en zorg via internet.",
 ["zorgdossier","medisch dossier","online dossier","elektronisch patiëntendossier","mon espace santé","espace santé","doctolib","teleconsult","videoconsult"],*u)

# 10 afvalcontainers
u=[vlak("#f0e4cd"),r(0,0,1600,640,"#ead7b5")]+[lijn(f"M{x} {y} h110",ST,4) for x,y in [(80,90),(420,60),(1440,80),(60,420),(1460,400),(760,70),(1100,50)]]
u+=[kozijn(500,90,110,150),kozijn(985,90,110,150),r(0,680,1600,220,"#c9c2ba"),r(0,665,1600,26,GR),tegels(700,160,HT)]
def bak(x,y,f,deksel,open_=False):
    d=[]
    if open_:
        d+=[p(f"M{x-10} {y-40} l-34 -190 q160 -50 330 -20 l24 210 z",deksel),c(x+90,y-40,82,I),c(x+215,y-52,88,GR),lijn(f"M{x+90} {y-118} l-16 -28 M{x+90} {y-118} l20 -26 M{x+215} {y-136} l-18 -26 M{x+215} {y-136} l22 -24",I,10)]
    d+=[c(x+40,y+440,44,I),c(x+270,y+440,44,I),p(f"M{x-10} {y} H{x+320} L{x+290} {y+440} H{x+20} z",f)]
    if not open_: d+=[p(f"M{x-28} {y+10} q4 -86 90 -90 h186 q86 4 90 90 z",deksel),r(x+110,y-30,90,20,I,8)]
    else: d+=[r(x-26,y-14,362,34,deksel,10)]
    return "".join(d)
u+=[bak(150,330,"#5f6a66",GR,True),bak(630,330,"#5f6a66",OK),bak(1110,330,G,GL)]
u+=[p("M735 500 h40 v-36 h30 v36 q34 20 34 64 v116 h-104 z",W).replace("M735","M738"),r(758,448,46,24,BLAUW),r(738,570,101,40,BLAUW)]
u+=[p("M1180 640 q-20 -170 190 -170 q10 190 -190 170 z",W),lijn("M1190 640 q60 -80 130 -120",G,10)]
u+=[r(212,470,206,150,W,10),lijn("M250 520 h130 M250 570 h90",GR,14)]
beeld("algemeen-afvalcontainers-fr","Afvalcontainers langs de straat","algemeen","dagelijks leven","Drie afvalcontainers voor huisvuil, verpakkingen en groenafval langs de straat; afval scheiden, ophaaldagen en afvalheffing.",
 ["huisvuil","afvalbelasting","huisvuilbelasting","teom","afvalcontainer","vuilnis","afval scheiden","afvalscheiding","afvalinzameling","afvalheffing","afvalstoffenheffing","ordures ménagères","composteren","déchetterie","milieustraat"],*u)

# 11 drinkwater
u=[vlak("#d9ecf3")]+[lijn(f"M{x} 0 V720","#b9d6e2",3) for x in range(0,1700,200)]+[lijn(f"M0 {y} H1600","#b9d6e2",3) for y in range(120,720,200)]
u+=[r(0,740,1600,160,W),r(0,740,1600,24,STAAL)]
kr="M1250 690 V330 q0 -170 -200 -170 q-230 0 -230 170 v20"
u+=[lijn(kr,I,96),lijn(kr,STAAL,82),lijn("M1262 730 V330 q0 -150 -200 -150","#d3d9de",16),r(766,330,108,50,STAAL2,10),r(1180,700,140,60,STAAL2,10),r(1290,430,130,44,STAAL2,16),c(1430,452,44,M)]
u+=[r(796,380,48,240,WATER),p("M610 440 H1030 L985 820 H655 z",W,'fill-opacity="0.75" stroke-width="8"'),p("M630 580 q50 -26 100 0 t100 0 t100 0 t82 0 L985 814 H657 z",WATER),r(796,380,48,212,WATER,0,'stroke="none"'),lijn("M796 380 V584 M844 380 V584"),lijn("M690 640 l14 120",W,14),c(790,650,14,W),c(850,690,10,W),c(900,640,12,W),c(760,720,9,W)]
u+=[p(f"M{x} {y} C{x+60*s} {y+80*s} {x+50*s} {y+150*s} {x} {y+150*s} C{x-50*s} {y+150*s} {x-60*s} {y+80*s} {x} {y} z",WATER) for x,y,s in [(300,240,1.7),(150,520,.8),(470,120,.8)]]+[lijn("M262 420 q4 40 34 50",W,12)]
beeld("algemeen-drinkwater-kraan-fr","Glas drinkwater","algemeen","dagelijks leven","Glas dat onder een kraan volloopt; drinkwater, waterkwaliteit, vervuiling van kraanwater en de waterrekening.",
 ["drinkwater","kraanwater","waterkwaliteit","waterrekening","waterprijs","eau potable"],*u)

# 12 spaarpot
u=[vlak("#d3e2cf"),c(560,430,370,"#c0d5bb"),r(0,760,1600,140,HOUT),lijn("M0 825 H1600",HOUT3,2)]
u+=[r(340,640,84,150,ROZE,16),r(690,640,84,150,ROZE,16),lijn("M846 440 q80 -20 60 -80 q-40 -30 -44 20 q10 40 70 20",I,20),lijn("M846 440 q80 -20 60 -80 q-40 -30 -44 20 q10 40 70 20",ROZE,11),e(560,490,305,225,ROZE),r(440,650,74,150,"#eeb0ae",16),r(600,650,74,150,"#eeb0ae",16)]
u+=[p("M330 340 l-40 -120 q110 0 150 76 z","#d47f80"),e(262,520,62,82,"#eeb0ae"),e(246,500,11,18,I),e(246,546,11,18,I),c(372,430,17,I),lijn("M310 610 q40 30 80 8",I,7),r(500,276,150,18,I,8)]
u+=[munt(576,150,84),lijn("M440 120 v70 M470 60 v60 M712 120 v70 M682 60 v60",G,10)]
u+=[stapel(1000,820,3,80,38),stapel(1180,820,7,80,38),stapel(1360,820,11,80,38)]
u+=[lijn("M960 600 L1130 440 L1230 480 L1400 230",I,30),lijn("M960 600 L1130 440 L1230 480 L1400 230",G,20),p("M1452 150 l-104 66 l92 62 z",G)]
beeld("economie-spaarpot-spaarrente-fr","Spaarpot en spaarrente","economie en ondernemen","geld en bedrijven","Spaarvarken met stapels munten die oplopen en een stijgende lijn; spaarrente, Livret A, LEP en andere spaarrekeningen.",
 ["spaarpot","livret a mogelijk","livret a naar","livret a stijgt","livret a daalt","spaarrente","spaargeld","spaarboekje","livret a","rente livret a","rente op livret a","rente van livret a","rente op het livret a","rente van het livret a","livret d'épargne"],*u)

for k,v in A.items(): open(f"{OUT}/{k}.svg","w").write(v)
for m in META: m["svg"]=f"/illustraties/{m['id']}.svg"; m["png"]=f"/illustraties/{m['id']}.png"
json.dump(META,open(f"{OUT}/lijst.json","w"),ensure_ascii=False,indent=1)
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={"width":1200,"height":675})
    for k,v in A.items():
        pg.set_content(f'<style>*{{margin:0}}svg{{display:block;width:1200px;height:675px}}</style>{v}'); pg.screenshot(path=f"{OUT}/{k}.png")
    pg.set_viewport_size({"width":1260,"height":900})
    pg.set_content('<style>body{margin:15px;font:600 17px sans-serif;background:#fff}.g{display:grid;grid-template-columns:repeat(3,400px);gap:15px}.g svg{width:400px;display:block}.k{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}.k svg{width:128px;height:72px}</style><div class=g>'+"".join(f"<div>{A[m['id']]}<p style='margin:6px 0'>{n+1}. {m['naam']}</p></div>" for n,m in enumerate(META))+'</div><div class=k>'+"".join(A[m['id']] for m in META)+'</div>')
    pg.screenshot(path=f"{OUT}/overzicht.png",full_page=True); b.close()
