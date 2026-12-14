# Símbolo de cada deporte para las placas (feed e historias). Si el evento no trae "dep", se deduce de la competencia.
import re
DEP = {'futbol': '⚽', 'padel': '🎾', 'tenis': '🎾', 'rugby': '🏉', 'basquet': '🏀', 'hockey': '🏑', 'f1': '🏎️', 'nfl': '🏈', 'golf': '⛳', 'combate': '🥊', 'autos': '🏁', 'voley': '🏐', 'polo': '🐎'}
REG = [  # el orden importa: lo más específico primero
    ('nfl', r'\bNFL\b|Super Bowl'),
    ('basquet', r'\bNBA\b|EuroLeague|Euroliga|Liga Nacional de B[aá]squet|B[aá]squet|\bLNB\b|WNBA|NCAA.*B[aá]squet'),
    ('f1', r'F[oó]rmula 1|\bF1\b|Gran Premio|\bGP\b'),
    ('autos', r'\bTC\b|TC2000|Turismo|MotoGP|Dakar|IndyCar|NASCAR|Rally'),
    ('rugby', r'Rugby|Pumas|Six Nations|Seis Naciones|\bURC\b|United Rugby|Champions Cup|Super Rugby|Nations Championship|Top 14|SVNS'),
    ('padel', r'P[aá]del|Premier Padel'),
    ('tenis', r'Tenis|\bATP\b|\bWTA\b|Copa Davis|Davis Cup|Wimbledon|Roland Garros|Abierto de Australia|United Cup'),
    ('hockey', r'Hockey|Leonas'),
    ('golf', r'Golf|PGA|DP World|LIV Golf|Masters de Augusta'),
    ('combate', r'UFC|Boxeo|\bMMA\b'),
    ('voley', r'V[oó]ley|Voleibol'),
    ('polo', r'\bPolo\b|Abierto de Palermo|Abierto de Hurlingham|Abierto de Tortugas'),
    ('futbol', r'.'),  # el resto de las competencias de la agenda son de fútbol
]
def dep_de(ev):
    d = ev.get('dep')
    if d in DEP: return d
    c = ev.get('comp') or ''
    if not c: return None
    for k, rx in REG:
        if re.search(rx, c, re.I): return k
    return None
def icono(ev):
    d = dep_de(ev)
    return DEP[d] + ' ' if d else ''
