"""Extract one record per table row from the 2025 attachment, no PDF metadata."""
from pathlib import Path
import hashlib,json,sys,fitz,collections
pdf=Path(sys.argv[1])
doc=fitz.open(pdf)
out=[]
for page,count in zip(doc,[37,40,40,41,38,39,2]):
    n=page.number+1
    tables=page.find_tables().tables
    assert len(tables)==1
    rows=tables[0].extract()
    assert rows[0]==['推荐单位','赛事名称','主办/承办单位','认定级别','备注'] and len(rows)==count+1
    note=unit=''
    for i,row in enumerate(rows[1:],1):
        u,name,org,level,remark=[x.replace('\n','').strip() if x!=None else None for x in row]
        if u is not None:unit=u
        if remark is not None:note=remark
        continuation=(n==2 and i<=3) or (n==4 and i>=36)
        assert bool(unit)!=continuation and name and org and level in ('国家级','省部级','校级')
        assert '\ufffd' not in ''.join(x or '' for x in row)
        out.append(dict(page=n,row=i,name=name,organizer=org,unit=unit,level=level,note=note))
assert len(doc)==7 and len(out)==237
print(collections.Counter(r['level'] for r in out),sum(bool(r['note']) for r in out))
Path('recognition.json').write_text(json.dumps(dict(title='武汉大学本科生学科竞赛认定信息表（2025年）',sha256=hashlib.sha256(pdf.read_bytes()).hexdigest(),rows=out),ensure_ascii=False,indent=1)+'\n',encoding='utf8')
