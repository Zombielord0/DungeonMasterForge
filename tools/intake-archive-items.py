"""Screen the owner-supplied item members. Re-run from the pre-import base."""
from collections import Counter, defaultdict
import hashlib, json, re, sys, unicodedata, zipfile
from pathlib import Path

def norm(value):
    return ''.join(c for c in unicodedata.normalize('NFKD', str(value)).casefold() if c.isalnum())
def item_keys(name):
    keys={norm(name)}
    title=str(name)
    for pattern in (r'^\+\s*([1-9])\s+(.+)$', r'^(.+?)[ ,]+\+\s*([1-9])$', r'^(.+?),\s*(.+)$'):
        m=re.match(pattern,title)
        if m: keys.add(norm(m[2])+norm(m[1]))
    return keys
def save(path, obj):
    Path(path).write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n')
def read(path):
    return json.loads(Path(path).read_text())

aliases = {'DMG':'dmg-2014','PHB':'phb-2014','MM':'mm-2014','XDMG':'dmg-2024','XPHB':'phb-2024','XMM':'mm-2025','MOT':'ther-no-silent-secret'}
# Titles are read from the archive, verified for internal consistency. Unknown abbreviations,
# standalone crossover channels, unspecified fan products and playtest rows are not inferred.
wotc = set('AAG AI AitFR-AVT AitFR-THP BAM BGDIA BGG BMT CM CRCotN CoA CoS DC DMG DSotDQ DitLCoT EGW ERLW FTD GGR GoS HftT HotB HotDQ IDRotF IMR JttRC KftGV LLK LMoP LoX MCV2DC MM MOT MTF OGA OotA PHB PSX PaBTSO PotA QftIS RMBRE RoT SCC SDW SKT SatO TCE TTP TftYP ToA UtHftLH VEoR VGM VRGR WBtW WDH WDMM XDMG XGE XMtS XPHB AZfyT FRHoF FRAiF NF'.split())
rarities = ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact']
mundane_invalid = re.compile(r'armor|weapon|shield|ammunition|vehicle|explosi|variant|^coins$|wondrous|potion|wand|^rod$|^staff$|^ring$|^mount$', re.I)
placeholder = re.compile(r'\{@[a-z]|\b(?:see (?:the )?(?:sourcebook|book) for (?:the )?(?:full|complete) rules|rules text (?:is )?(?:unavailable|not included|not reproduced)|TODO|placeholder)\b|<\s*/?\s*[a-z][^>]*>', re.I)
members = ('missing-magic-items.json','missing-mundane-items.json')
edition_codes = {'dmg-2024','phb-2024','mm-2025'}
books = read('data/extra-books.json')['books']
core = read('data/items.json')
extra = read('data/extra-items.json')
refs = read('data/book-references.json')
seen = {'2014': set(), '2024': set()}
for ed, catalog in core.items():
    for r in catalog['eq'] + catalog['mi'] + [r for r in extra if not r.get('ed') or r['ed']==ed]:
        seen[ed].update(k for t in [r['n'], *(r.get('aliases') or [])] if t for k in item_keys(t))
reviews = read('data/archive-item-known-aliases.json')
legacy_links=read('data/reference-srd-items.json')
for ed, pairs in {
    '2014': {**legacy_links.get('dmg-2014',{}),**legacy_links.get('phb-2014',{}),**reviews.get('2014',{})},
    '2024': reviews.get('2024',{})
}.items():
    for printed, canonical in pairs.items():
        if item_keys(canonical) & seen[ed]:
            seen[ed].update(item_keys(printed))
for r in refs:
    if r.get('kind') != 'Item': continue
    ed = r.get('ed','2024' if r.get('src') in edition_codes else '2014')
    seen[ed].update(k for s in [r.get('name'),r.get('srd'),*(r.get('srdVariants') or [])] if s for k in item_keys(s))
for r in read('data/recovered-content.json').get('entries',[]):
    if r.get('kind') in ('item','Item') and r.get('name'):
        for ed in seen: seen[ed].add(norm(r['name']))
with zipfile.ZipFile(sys.argv[1]) as archive:
    data = [json.loads(archive.read(m)) for m in members]
src_identity = defaultdict(set)
for rows in data:
    for r in rows: src_identity[r['source_code']].add(r['source'])
def identity(r):
    # Drop only a synthetic suffix identical to its archive source code.
    n = re.sub(r'\s*\(' + re.escape(r['source_code']) + r'\)$', '', r['name'], flags=re.I).strip()
    return n, norm(n)
intakes = Counter((r['edition'], k) for rows in data for r in rows for k in item_keys(identity(r)[0]))
added_books, accepted, records = {}, [], []
aliases_variant = re.compile(r'^\+[1-3]\s+|\s+\+[1-3]$|\s+\((?:common|uncommon|rare|very rare|legendary|artifact|base|generic variant|any type)\)$',re.I)
for kind, rows in zip(('magic','gear'), data):
    for r in rows:
        n, nk = identity(r)
        ed = r['edition']; code=r['source_code']; src=aliases.get(code,code.lower()); title=r['source']; page=r['page']; typ=r['type']; att=r['attunement']
        expected_source = f'Source: {title}, page {page}.'
        head, sep, body = r['description'].partition('\n\n')
        body = body.strip()
        prior_book=books.get(src)
        why=None
        if not nk or ed not in seen or r['kind']!='item': why='invalid-record'
        elif n in reviews.get(ed,{}) and item_keys(n) & seen[ed]: why='canonical-srd-alias'
        elif item_keys(n) & seen[ed]: why='existing-catalog-or-reference'
        elif any(intakes[(ed,k)]!=1 for k in item_keys(n)): why='archive-name-conflict'
        elif aliases_variant.search(n) and norm(aliases_variant.sub('',n).strip()) in seen[ed]: why='existing-variant-family'
        elif not isinstance(page,int) or page<1 or head != expected_source: why='missing-or-inconsistent-page'
        elif code not in wotc or len(src_identity[code]) != 1: why='unverified-source-identity'
        elif prior_book and norm(prior_book['name']) != norm(title): why='source-title-conflict'
        elif prior_book and (prior_book.get('ed') or '2014') != ed: why='source-edition-conflict'
        elif len(n)>=60 or n.count('(')!=n.count(')') or re.search(r'\b(?:a|an|and|in|of|or|the|with|numerous|set)$', n, re.I): why='possible-truncated-title'
        elif not sep or len(body)<5 or placeholder.search(body): why='incomplete-or-unsafe-text'
        elif kind=='gear' and (mundane_invalid.search(typ) or att!='no' or r['rarity']): why='unsupported-equipment-contract'
        elif kind=='magic' and (r['rarity'] not in rarities or not re.fullmatch(r'yes|no|requires attunement by .+',att,re.I)): why='unsupported-magic-metadata'
        if why:
            records.append({'kind':kind,'name':r['name'],'edition':ed,'source':code,'page':page,'status':why,**({'canonical':reviews[ed][n]} if why=='canonical-srd-alias' else {})})
            continue
        if not prior_book:
            book={'name':title,'short':code,'by':'Wizards of the Coast','lic':'reference',**({'ed':'2024'} if ed=='2024' else {})}
            if src in added_books and added_books[src]!=book:
                records.append({'kind':kind,'name':r['name'],'edition':ed,'source':code,'page':page,'status':'source-edition-conflict'})
                continue
            added_books[src]=book
        slug = re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFKD', n.lower()).encode('ascii','ignore').decode()).strip('-')[:48]
        key = 'archive-'+kind+'-'+src+'-'+slug+'-'+hashlib.sha256(f'{ed}|{src}|{nk}|{page}'.encode()).hexdigest()[:12]
        common={'k':key,'n':n,'type':typ,'src':src,'page':page,'ed':ed,'archiveManual':True,'manualEffects':True,'full':True,'d':body}
        if kind=='magic':
            cat = typ.split(' (',1)[0]
            att = '' if att=='no' else 'Required' if att=='yes' else 'Required'+re.sub(r'^requires attunement','',att,flags=re.I)
            common.update(cat=cat,r=r['rarity'],rk=rarities.index(r['rarity']),att=att,cons=False,base=False)
        else:
            common.update(cat=typ,g='Sourcebook Gear',c='Not listed',gp=None,w=None,st=[])
        accepted.append({'kind':kind,**common})
        records.append({'kind':kind,'name':r['name'],'edition':ed,'source':code,'page':page,'status':'accepted'})
    # No mutation of base identity accounting here: archive collisions are already handled across both members.
part_size=60
part_index=[]
for i in range(0,len(accepted),part_size):
    path='archive-items-%02d.json' % (i//part_size+1)
    part_index.append(path)
    save('data/'+path,accepted[i:i+part_size])
save('data/archive-item-index.json',part_index)
save('data/archive-item-books.json',dict(sorted(added_books.items())))
summary={'archiveSha256':hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest(),
         'counts':{kind:dict(Counter(r['status'] for r in records if r['kind']==kind)) for kind in ('magic','gear')}}
save('docs/archive-item-intake.json',summary)
held=[r for r in records if r['status']!='accepted']
for i in range(0,len(held),250):
    block=held[i:i+250]
    lines=['kind	edition	source	page	status	name	canonical-or-family-example']
    for r in block:
        lines.append('	'.join(str(r[k] if r[k] is not None else '') for k in ('kind','edition','source','page','status','name'))+'	'+r.get('canonical','-'))
    Path('docs/archive-item-held-%02d.tsv' % (i//250+1)).write_text('\n'.join(lines)+'\n')
for kind in ('magic','gear'):
    print(kind,Counter(r['status'] for r in records if r['kind']==kind))
print('accepted books',len(added_books),'accepted editions',Counter((r['kind'],r['ed']) for r in accepted))
