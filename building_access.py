"""Regenerate from the three cached OSM extracts used by campus_buildings.py."""
import json, re
import xml.etree.ElementTree as ET
from pathlib import Path

def load(file):
    return json.loads(Path(file + '.json').read_text(encoding='utf8'))

def extract():
    r, network = load('raster'), load('network')
    ways = {a[0]: a[4] for a in load('campus-buildings')['rows']
            if '教学楼' in a[4] or re.fullmatch(r'(梅园|信息学部|桂园|工学部|湖滨|枫园|樱园)[一二三四五六七八九十0-9]+舍', a[4])}
    nodes = {tuple(p): i for i, p in enumerate(network['pts'])}
    entrances = {}
    for k in range(3):
        root = ET.parse(Path('delivery') / ('osm%d.xml' % k)).getroot()
        if 'odbl' not in root.get('license', '').lower():
            raise ValueError('OSM licence')
        for node in root.findall('node'):
            tags = {t.get('k'): t.get('v') for t in node.findall('tag')}
            if tags.get('entrance') not in ('yes', 'main') or tags.get('access') not in (None, 'yes', 'permissive') or tags.get('foot') in ('no', 'private'):
                continue
            xy = (round((float(node.get('lon')) - r['west']) * 12000 * r['mx'], 1),
                  round((r['north'] - float(node.get('lat'))) * 12000 * r['my'], 1))
            if xy in nodes:
                entrances[node.get('id')] = [int(node.get('id')), tags['entrance'], nodes[xy], list(xy)]
        for w in root.findall('way'):
            wid = int(w.get('id'))
            if wid not in ways:
                continue
            for ref in {n.get('ref') for n in w.findall('nd')}:
                if ref in entrances:
                    yield [wid, *entrances[ref]]

if __name__ == '__main__':
    rows = sorted({(w, n): row for row in extract() for w, n in [row[:2]]}.values())
    data = dict(credit='© OpenStreetMap contributors, ODbL 1.0', snapshot=load('network')['snapshot'],
                buildings=load('campus-buildings')['retrieved'], rows=rows)
    Path('building-access.json').write_text(json.dumps(data, ensure_ascii=False, indent=1)+'\n', encoding='utf8')
    print(len(rows), 'linked entrances across', len({r[0] for r in rows}), 'ways')
