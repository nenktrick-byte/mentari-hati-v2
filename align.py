import csv, io, requests, json

text = requests.get('https://docs.google.com/spreadsheets/d/e/2PACX-1vQT4sz0OORPYEQZEhbXGv33zR2eYXrypVhKtrqkMxOmVroY41AJV19dShfm4rGnmLQaFoYy9FzpdKC8/pub?gid=0&single=true&output=csv').text
reader = csv.reader(io.StringIO(text))
rows = list(reader)[1:]

data = json.load(open('hasil_kategori_full.json', 'r', encoding='utf-8'))
results = {str(r['id']): r for r in data}

out = open('hasil_kategori.tsv', 'w', encoding='utf-8')
written = 0

for r in rows:
    _id = str(r[0]).strip() if len(r) > 0 else ''
    
    if _id in results:
        res = results[_id]
        prim = res.get('primaryConcept', '')
        sec = ','.join(res.get('secondaryConcepts', []))
        out.write(f'{prim}\t{sec}\n')
    else:
        out.write('(kosong)\t\n')
    
    written += 1

out.close()
print(f'Total baris ditulis: {written}')
