import csv, json, statistics
piani=json.load(open('/home/user/MedlyMate/src/data/piani.json'))
p1={e['nome']:e for e in piani if e['corso']=='medicina' and e['anno']==1}
ordine=['BIOLOGIA','FISICA','CHIMICA E PROPEDEUTICA BIOCHIMICA','GENETICA MEDICA E BIOLOGIA MOLECOLARE','STATISTICA MEDICA','BIOCHIMICA','ISTOLOGIA ED EMBRIOLOGIA','SCIENZE UMANE',"ANATOMIA DELL'APPARATO LOCOMOTORE",'LINGUA INGLESE – LIVELLO B2','INGLESE MEDICO E COMMUNICATION SKILLS']
PESO={'Contate (app, diario, timer)':1,'Stima abbastanza precisa':0.7,'Stima a occhio':0.4}
rows=list(csv.reader(open(__import__('sys').argv[1] if len(__import__('sys').argv) > 1 else 'risposte.csv', encoding='utf-8')))[1:]
def wmed(vals):
    vals=sorted(vals); tot=sum(w for _,w in vals); acc=0
    for v,w in vals:
        acc+=w
        if acc>=tot/2: return v
out={}
for k,nome in enumerate(ordine):
    e=p1[nome]; cfu=e['cfu']; pr=sum(m['cfu'] for m in e.get('moduli',[]) if m.get('taf')=='F')
    base=4+k*8
    vals=[];prime=[];imp=[];ore=[]
    for r in rows:
        dato,o,modo,sett,tent,voto,rispetto=r[base:base+7]
        if dato!='Sì, superato': continue
        try: o=float(o.strip().replace(',','.'))
        except: continue
        hcfu=o/cfu
        if not (2<=hcfu<=60): continue
        w=PESO.get(modo,0.4)
        vals.append((hcfu,w)); ore.append(o)
        if tent.strip()=='1': prime.append((hcfu,w))
        try: imp.append(int(rispetto))
        except: pass
    out[nome]={'cfu':cfu,'pratici':pr,'tipo':e.get('tipo'),'n':len(vals),'h_cfu_med':round(wmed(vals),1) if vals else None,'h_cfu_med_primo':round(wmed(prime),1) if prime else None,'ore_med':statistics.median(ore) if ore else None,'ore_min':min(ore) if ore else None,'ore_max':max(ore) if ore else None,'impegno_med':statistics.median(imp) if imp else None}
for n,v in out.items(): print(n[:38].ljust(38), v)

def wpct(vals, q):
    vals=sorted(vals); tot=sum(w for _,w in vals); acc=0
    for v,w in vals:
        acc+=w
        if acc>=tot*q: return v
print('\n--- P60 pesato per esame (n>=8) ---')
res={}
for k,nome in enumerate(ordine):
    e=p1[nome]; cfu=e['cfu']; base=4+k*8; vals=[]
    for r in rows:
        dato,o,modo=r[base:base+3]
        if dato!='Sì, superato': continue
        try: o=float(o.strip())
        except: continue
        h=o/cfu
        if 2<=h<=60: vals.append((h,PESO.get(modo,0.4)))
    if len(vals)>=8:
        res[nome]=(round(wpct(vals,0.6)*2)/2, len(vals), e['tipo'], cfu, out[nome]['impegno_med'])
for n,v in res.items(): print(n[:38].ljust(38), 'P60=%s n=%s tipo=%s cfu=%s impegno=%s'%v)
print('\n--- base per tipo (media pesata sui CFU, esclusi gli esami leggeri: impegno <= 1.5) ---')
for t in ['mnemonico','pratico','misto']:
    xs=[(v[0],v[3]) for n,v in res.items() if v[2]==t and (v[4] or 3)>1.5]
    if xs: print(t, round(sum(a*b for a,b in xs)/sum(b for a,b in xs),1), xs)
tutti=[(v[0],v[3]) for v in res.values() if (v[4] or 3)>1.5]
print('tutti', round(sum(a*b for a,b in tutti)/sum(b for a,b in tutti),1))
