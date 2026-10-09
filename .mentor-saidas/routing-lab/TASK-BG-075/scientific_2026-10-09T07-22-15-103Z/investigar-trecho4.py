import json, re, urllib.request, math
from pathlib import Path

BASE = Path('/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu')
export = json.loads(Path('/home/th/Downloads/experimento-run_2026-10-09T06-31-48-352Z.json').read_text())
report = Path('/home/th/.codex/attachments/55c152a2-3829-4f4d-a8df-946c49208be5/Pasted text.txt').read_text()
table = report.split('### Sequência Completa de Paradas')[1].split('### Caminhada')[0]
coords = [tuple(map(float,p)) for p in re.findall(r'`(-\d+\.\d+), (-\d+\.\d+)`', table)]
attempt = next(a for a in export['manifest']['attempts'] if 'OR-Tools' in a['recipeName'] and '(v2)' in a['recipeName'])
anchors = [s['anchor']['position'] for s in attempt['stops']]
points = [export['manifest']['endpoints']['start']['externalCoordinate']]
points += [min(anchors,key=lambda p:(p['lat']-lat)**2+(p['lng']-lng)**2) for lat,lng in coords[1:]]
options = {'auto': export['manifest']['assumptions']['valhallaAdvanced']['auto']}

def post(path,body,port=8002):
    req = urllib.request.Request(f'http://127.0.0.1:{port}/{path}',data=json.dumps(body).encode(),headers={'Content-Type':'text/plain'})
    return json.load(urllib.request.urlopen(req,timeout=45))

locations = [{'lat':p['lat'],'lon':p['lng']} for p in points]
matrix = post('sources_to_targets',{'sources':locations,'targets':locations,'costing':'auto','costing_options':options})['sources_to_targets']
original = list(range(21))
early = list(range(4)) + [13,14] + list(range(4,13)) + list(range(15,21))

def matrix_metrics(order):
    entries = [matrix[a][b] for a,b in zip(order,order[1:])]
    return {'time':sum(round(e['time']) for e in entries),'distance':sum(round(e['distance']*1000) for e in entries)}

def route_metrics(order):
    total = {'time':0,'distance':0}; legs=[]
    start=0
    while start<len(order)-1:
        chunk=order[start:start+20]
        res=post('route',{'locations':[locations[i] for i in chunk],'costing':'auto','costing_options':options})
        for l in res['trip']['legs']:
            legs.append({'time':round(l['summary']['time']),'distance':round(l['summary']['length']*1000)})
        total['time']+=sum(l['time'] for l in legs[-(len(chunk)-1):])
        total['distance']+=sum(l['distance'] for l in legs[-(len(chunk)-1):])
        start+=len(chunk)-1
    return total,legs

out={'service':post('status',{}),'points':points,'original':original,'early':early,'matrix_original':matrix_metrics(original),'matrix_early':matrix_metrics(early)}
out['route_original'],out['original_legs']=route_metrics(original)
out['route_early'],out['early_legs']=route_metrics(early)
out['relevant_arcs']={f'{a}->{b}':matrix[a][b] for a,b in [(3,4),(3,13),(13,14),(14,4),(12,13),(14,15),(12,15)]}
Path('/tmp/trecho4-evidencias.json').write_text(json.dumps(out,indent=2))
print(json.dumps({k:v for k,v in out.items() if k not in ['points','original_legs','early_legs']},ensure_ascii=False,indent=2))
