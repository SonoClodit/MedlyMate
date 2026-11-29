"""Scarica dal catalogo ufficiale UniTS (units.coursecatalogue.cineca.it, API pubblica) i dati degli insegnamenti di
Medicina e Chirurgia (ME03A) e Odontoiatria (ME04A): CFU, ore per tipo di attività, modalità d'esame, valutazione,
SSD, periodo, moduli e misura del programma. Scrive src/data/syllabus-units.json (nessun dato personale).
Uso: python3 taratura/scarica-syllabus.py [anno_offerta=2025]"""
import json, sys, time, urllib.request, urllib.parse, re, datetime

BASE = 'https://units.coursecatalogue.cineca.it/api/v1'
CORSI = {'medicina': '10790', 'odontoiatria': '10791'}
AA = sys.argv[1] if len(sys.argv) > 1 else '2025'

def get(path, **q):
    url = f'{BASE}/{path}' + ('?' + urllib.parse.urlencode(q) if q else '')
    for tentativo in range(4):
        try:
            with urllib.request.urlopen(url, timeout=40) as r:
                return json.load(r)
        except Exception:
            time.sleep(2 * (tentativo + 1))
    raise RuntimeError(url)

def parole(testo):
    return len(re.findall(r'\w+', re.sub(r'<[^>]+>', ' ', testo or '')))

def dettaglio(att, corso_cod):
    d = get('insegnamento', anno=att['aa'], insegnamento=att['cod'], ordinamento_aa=att['ordinamento_aa'],
            af_percorso=att['af_percorso_id'], corso_cod=corso_cod)
    voci = d.get('testiTotali') or []
    def campo(nome):  # i testi stanno in più voci (per docente o partizione), con o senza il prefisso mod_
        visti = []
        for t in voci:
            v = (t or {}).get(nome) or (t or {}).get('mod_' + nome)
            if v and v not in visti: visti.append(v)
        return visti
    pulisci = lambda x: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', x)).replace('&nbsp;', ' ').strip()
    verifica = ' | '.join(pulisci(v) for v in campo('verifica_apprendimento_it'))
    programma = max([parole(v) for v in campo('contenuti_it') + campo('programmazione_estesa_it')] or [0])
    testi_rif = max([parole(v) for v in campo('testi_it')] or [0])
    ore = {t['tipo_durata_cod']: t['valore'] for t in (d.get('durata') or {}).get('tipo', [])}
    return {
        'ore': ore, 'oreTotali': (d.get('durata') or {}).get('totale'),
        'esame': d.get('tipoEsaDes_it'), 'valutazione': d.get('valutazione_it'), 'ssd': d.get('ssd'),
        'periodo': d.get('periodo_didattico_it'),
        'verifica': verifica[:900],
        'paroleProgramma': programma,
        'paroleTesti': testi_rif,
    }

uscita = {'fonte': BASE, 'annoOfferta': AA, 'scaricato': datetime.date.today().isoformat(), 'insegnamenti': []}
for corso, cod in CORSI.items():
    c = get(f'corso/{AA}/{cod}')[0]
    for p in c['percorsi']:
        for anno in p['anni']:
            for gruppo in anno.get('insegnamenti', []):
                for att in gruppo['attivita']:
                    voce = {'corso': corso, 'anno': anno['anno'], 'annoOfferta': anno.get('annoOfferta'), 'gruppo': gruppo.get('label_it'),
                            'nome': att['des_it'], 'cfu': att['crediti'], 'taf': att.get('tafDes_it')}
                    try:
                        voce.update(dettaglio(att, cod))
                    except RuntimeError as e:
                        voce['errore'] = str(e)
                    voce['moduli'] = []
                    for f in att.get('adFiglie') or []:
                        m = {'nome': f['des_it'], 'cfu': f.get('crediti'), 'taf': f.get('tafDes_it')}
                        try:
                            m.update(dettaglio({**att, **f, 'aa': f.get('aa', att['aa']), 'ordinamento_aa': f.get('ordinamento_aa', att['ordinamento_aa']), 'af_percorso_id': f.get('af_percorso_id', att['af_percorso_id'])}, cod))
                        except (RuntimeError, KeyError) as e:
                            m['errore'] = str(e)
                        voce['moduli'].append(m)
                    uscita['insegnamenti'].append(voce)
                    print(corso, anno['anno'], att['des_it'][:50], att['crediti'], voce.get('esame'), file=sys.stderr)
json.dump(uscita, open('src/data/syllabus-units.json', 'w'), ensure_ascii=False, indent=1)
print(len(uscita['insegnamenti']), 'insegnamenti')
