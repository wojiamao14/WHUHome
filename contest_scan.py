"""Public contest monitor. Only catalogue URLs and same-origin notice links."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone, timedelta
from html.parser import HTMLParser
from pathlib import Path
import ipaddress, json, os, re, socket, time
from urllib import request, parse, error, robotparser

FEED='https://raw.githubusercontent.com/wojiamao14/WHUHome/contest-feed/live.json'
UA='WHUHomeContest/1.0 (+https://github.com/wojiamao14/WHUHome)'
DATE=re.compile(r'(?<!\d)(20\d\d)\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})(?!\d)日?')
KEY=re.compile(r'报\s*名|注册|网报|申报|延期|延长至|截止|作品提交|提交作品|注册|registration|submission|deadline',re.I)
LINK=re.compile(r'报名|注册|延期|参赛通知|征集|延期|关于举办|registration|deadline',re.I)
SKIP=re.compile(r'个人信息|加群|@|联系方式|电话|密码|身份证|手机|微信|验证码|\d{10,}|学号|登录账号|招标|采购|版权')
NOISE=re.compile(r'报名费|缴费|凭证|发票|住宿|报到|指导老师|系统确认|参赛承诺|承诺书|材料确认')
KINDS=['报名开始','报名截止','校内截止','作品提交','延期截止']
class Page(HTMLParser):
 def __init__(self):
  super().__init__()
  self.parts=[];self.links=[];self.hide=0;self.href='';self.anchor=[]
 def handle_starttag(self,tag,attrs):
  if tag in ('script','style','noscript','svg','template'):self.hide+=1
  if not self.hide and tag=='a':
   self.href=dict(attrs).get('href') or '';self.anchor=[]
 def handle_endtag(self,tag):
  if tag in ('script','style','noscript','svg','template'):self.hide=max(0,self.hide-1)
  if tag=='a' and self.href:
   title=' '.join(self.anchor)
   if LINK.search(title) and not SKIP.search(title):self.links.append((title[:80],self.href))
   self.href=''
 def handle_data(self,s):
  if not self.hide and s.strip():
   self.parts.append(s.strip())
   if self.href:self.anchor.append(s.strip())

def candidates(text,today):
 result=[]
 for m in DATE.finditer(text):
  try:d=date(*map(int,m.groups()))
  except ValueError:continue
  if not -90<=(d-today).days<=540:continue
  left=re.split('[。；;！？\n]',text[max(0,m.start()-46):m.start()])[-1]
  right=re.split('[。；;！？\n]',text[m.end():m.end()+24])[0]
  phrase=left+m[0]+right
  if not KEY.search(phrase) or SKIP.search(phrase):continue
  lo=max(0,m.start()-36)
  near=DATE.search(text,max(0,lo-14),m.start())
  if near and near.start()<lo<near.end():lo=near.end()
  hi=m.end()+24
  stop=re.search('[。；;！？\n]',text[m.end():hi])
  if stop:hi=m.end()+stop.start()
  quote=text[lo:hi].strip()
  # Dates in adjacent sentences must not borrow the preceding label.
  if not re.search('至|到|[-~—]',left[-4:]):
   quote=left[-36:]+m[0]+right
  if re.search(r'\d{7,}',quote):continue
  focus=left[-21:]+m[0]+right[:12]
  if re.search('延期|延长至|推迟至',focus):kind='延期截止'
  elif re.search('作品提交|提交作品|交稿|submission',focus,re.I):kind='作品提交'
  elif re.search('校内|院内|本校|我校',focus):kind='校内截止'
  elif re.search('开始报名|报名开始|开放报名|报名系统开放|注册开始',focus):kind='报名开始'
  elif re.search('报名截止|注册截止|截止报名|网报截止|registration deadline',focus,re.I):kind='报名截止'
  else:kind=''
  item=dict(day=d.isoformat(),quote=quote,kind=kind)
  if item not in result:result.append(item)
 return result[:8]

class NoRedirect(request.HTTPRedirectHandler):
 def redirect_request(self,*args):return None
def public(url,host):
 u=parse.urlsplit(url)
 return u.scheme=='https' and u.netloc==host and u.hostname==host and u.port is None and not u.username and not re.search(r'[\s\\]|logout|delete|unsubscribe|/login|\.pdf(?:$|[?#])',url,re.I)
def fetch(url,host):
 if not public(url,host):raise ValueError()
 if not all(ipaddress.ip_address(a[4][0]).is_global for a in socket.getaddrinfo(host,443,type=socket.SOCK_STREAM)):raise ValueError()
 with request.build_opener(NoRedirect).open(request.Request(url,headers={'User-Agent':UA}),timeout=6) as resp:
  if resp.headers.get_content_type() not in ('text/html','text/plain','application/xhtml+xml'):raise ValueError()
  data=resp.read(1100000)
  try:return data.decode('utf8')
  except UnicodeError:return data.decode('gb18030','replace')
def scan_host(group):
 host,urls=group
 rules=robotparser.RobotFileParser()
 try:rules.parse(fetch('https://'+host+'/robots.txt',host).splitlines())
 except error.HTTPError as e:
  if e.code not in (404,410):return {}
  rules.parse([])
 except Exception:return {}
 out={}
 delay=max(1,rules.crawl_delay(UA) or 1)
 if delay>6:return out
 def page(url):
  if not rules.can_fetch(UA,url):raise ValueError()
  time.sleep(delay)
  p=Page();p.feed(fetch(url,host))
  return p
 for url in urls:
  try:
   p=page(url)
   if len(''.join(p.parts))<70:continue
   pages={url:p}
   for title,path in p.links:
    nxt=parse.urljoin(url,path).split('#')[0]
    if nxt in pages or not public(nxt,host) or len(nxt)>300:continue
    try:pages[nxt]=page(nxt)
    except Exception:pass
    break
   out[url]=pages
  except Exception:continue
 return out


# Character n-gram nearest-neighbor classifier. Negative examples keep publication
# dates, event dates and results out of the proposed timeline.
from collections import Counter
from math import sqrt
TRAIN=[
 '报名开始D|D开始报名|报名时间D至|报名时间D-|网报起始D|报名系统于D开放|报名入口D开通|D起接受报名|D开放注册|registration opens D|registration starts D|注册开始D|D开始注册',
 '报名截止时间为D|报名截止日期D|D前完成报名|参赛队伍报名截止D|报名时间截至D|D报名结束|D截止报名|D前提交报名表|网上报名截至D|注册截止D|报名截止至D|registration deadline D|registration closes D|team registration deadline D|D网络报名截止',
 '校内报名截止D|我校报名截止时间D|校赛报名截止D|学院选拔截止D|院内报名D前|校内选拔报名时间D|校内报名截止时间为D|本校提交报名表截止D',
 '作品提交截止时间D|D前提交作品|作品上传截止D|作品提交时间D|初赛作品提交截止D|论文提交截止D|submission deadline D|上传作品截止D|D前上传参赛作品|材料提交截止D',
 '报名截止日期延长至D|延期至D|报名延长到D|报名时间调整至D|报名截止时间延至D|报名截止时间推迟至D|registration extended to D',
 '发布日期D|D发布报名通知|D报名通知|比赛时间D|初赛时间D|D发布|D关于报名的通知|D开赛|D报名工作通知|D公布名单|D发布公告|D比赛|决赛时间D|培训时间D|D截止|截止时间D|D年|D报名|报名D|D日程|公告D|D竞赛通知|D获奖|D发布竞赛通知|会议日期D'
]
def features(s):
 s=re.sub(r'[\s\d:：，。年月日、（）为]','',s.lower())
 return Counter(s[i:i+n] for n in (2,3,4) for i in range(len(s)-n+1))
def norm(v):return sqrt(sum(x*x for x in v.values())) or 1
def train():
 result=[]
 for line in TRAIN:
  result.append([features(p) for p in line.split('|')])
 return result
CENTERS=train()
def classify(item):
 q=item['quote']
 m=next((m for m in DATE.finditer(q) if '-'.join([m[1],m[2].zfill(2),m[3].zfill(2)])==item['day']),None)
 if not m:return ''
 l,r=q[:m.start()],q[m.end():]
 if re.search('发布|来源|公示|发文|更新时间|招标',l[-8:]+r[:6]):return ''
 if NOISE.search(l[-24:]+r[:24]):return ''
 if re.match(r'\s*(前|日)?[：:， ]*(各高校完成|研究综述|参赛作品查重|缴费)',r):return ''
 if re.search(r'(初赛|复赛|决赛|笔试|比赛)时间\s*[:：]?\s*$',l):return ''
 if re.search('作品提交',l[-16:]) and re.match(r'\s*(至|到|[-~—])',r):
  return '报名开始' if '报名' in l[-16:] else ''
 if DATE.search(l) and re.search('至|到|[-~—]',l[-4:]) and '报名' in l+r:return '报名截止'
 if re.search('报名时间|报名日期',l) and re.match(r'\s*(至|到|[-~—])',r):return '报名开始'
 if item['kind']=='校内截止':return '校内截止'
 v=features(l[-26:]+'D'+r[:26])
 scores=sorted([(max(sum(x*w[k] for k,x in v.items())/norm(w)/norm(v) for w in group),i) for i,group in enumerate(CENTERS) if i!=2 and (i!=4 or re.search('延期|延长|推迟|延至|extended',q,re.I))],reverse=True)
 score,i=scores[0]
 return KINDS[i] if i<len(KINDS) and score>.2 and score-scores[1][0]>.035 else ''

def main():
 stamp=datetime.now(timezone(timedelta(hours=8)))
 source=json.loads(Path('signup.json').read_text(encoding='utf-8-sig'))
 old=Path('previous.json')
 previous=json.loads(old.read_text())['rows'] if old.exists() else {}
 groups={};targets={}
 for row in source['rows']:
  for ref in row['sites']+row['notices']:
   url=ref['url'].split('#')[0]
   host=parse.urlsplit(url).hostname
   if ref.get('monitor') is False:continue
   if not public(url,host) or '转载' in ref['scope'] or '其他高校' in ref['scope']:continue
   groups.setdefault(host,set()).add(url)
   if row['id'] not in targets.setdefault(url,[]):targets[url].append(row['id'])
 data={}
 with ThreadPoolExecutor(max_workers=14) as pool:
  for part in pool.map(scan_host,sorted(groups.items())):data.update(part)
 result={};nmodel=0
 for url,ids in targets.items():
  if url not in data:
   if url in previous:result[url]=dict(previous[url],ids=ids,stale=True)
   continue
  nodes=[]
  notices=[]
  for title,path in data[url][url].links:
   dest=parse.urljoin(url,path).split('#')[0]
   if dest!=url and len(dest)<=300 and public(dest,parse.urlsplit(url).hostname) and 8<=len(title)<=80 and re.search('报名|延期|竞赛通知|大赛通知|参赛通知',title) and not re.search(r'\d{7,}|登录|报名系统|报名入口|培训|缴费',title):
    if not any(n['url']==dest for n in notices):notices.append(dict(title=title,url=dest))
    if len(notices)==4:break
  for link,p in data[url].items():
   for item in candidates(' '.join(p.parts),stamp.date()):
    label=classify(item)
    if not label:continue
    nmodel+=1
    item.update(kind=label or item['kind'],method='模型辅助',url=link)
    if not any(x['kind']==item['kind'] and x['day']==item['day'] for x in nodes):nodes.append(item)
  result[url]={'ids':ids,'checked':stamp.date().isoformat(),'nodes':nodes[:8],'links':notices}
 if not data:raise RuntimeError('No usable public pages, retaining last feed')
 payload={'version':1,'catalogue':source['rows'],'asOf':source['asOf'],'at':stamp.isoformat(timespec='seconds'),'checked':len(data),'total':len(targets),'rows':result}
 Path('live.json').write_text(json.dumps(payload,ensure_ascii=False,sort_keys=True,separators=(',',':')),encoding='utf8')
 print('Pages',len(data),'of',len(targets),'model predictions',nmodel)
if __name__=='__main__':main()

