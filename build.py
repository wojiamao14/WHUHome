from release_info import APK
from pathlib import Path as P
import os,sys,subprocess as sp,zipfile,hashlib,secrets,shutil
def run(*args):sp.run(list(map(str,args)),check=True)
run(sys.executable,'bundle.py')
# Fail before signing if a change bypasses Pages storage isolation.
from pages import page_bytes
page_bytes()
for f in ['campus-ai.js','jian-legs.js','jian-prep.js','jian-window.js','jian.js','jian-watch.js','jian-ui.js','trial.js','trial-ui.js','campus.js','forecast.js','reminders.js','contest-clocks.js','walk-timing.js','field-review.js','field-review-ui.js','reminders-ui.js','proactive.js','proactive-ui.js','hours.js','core.js','history.js','today.js','messages.js','search.js','classes.js','sync.js','schedule-table.js','extension/home.js','extension/worker.js','extension/detect.js','app.js','map.js','meal.js','study.js','domain.js','guide.js','hub.js','gap.js','gap-ui.js','advice.js','advice-ui.js','garden.js','twin.js']:run('node','--check',f)
run('node','test.cjs')
run('node','domain.test.cjs')
run('node','gap.test.cjs')
run('node','talks.test.cjs')
run('node','hours.test.cjs')
run('node','advice.test.cjs')
run('node','guide.test.cjs')
run('node','twin.test.cjs')
run('node','campus.test.cjs')
run('node','forecast.test.cjs')
run('node','sync.test.cjs')
run('node','course-rooms.test.cjs')
run('node','trial.test.cjs')
run('node','campus-ai.test.cjs')
run('node','jian.test.cjs')
run('node','jian-watch.test.cjs')
run('node','jian-window.test.cjs')
run('node','jian-prep.test.cjs')
run('node','jian-legs.test.cjs')
run('node','buildings.test.cjs')
run('node','proactive.test.cjs')
run('node','reminders.test.cjs')
run('node','contest-clocks.test.cjs')
run('node','field-review.test.cjs')
root=P(os.environ.get('WHU_TOOLCHAIN','../apk'))
tools=root/'tools';jdk=root/'java/bin';api=root/'sdk/android.jar'
def java(j,*a):run(jdk/'java.exe','-jar',tools/'lib'/j,*a)
run(tools/'aapt2.exe','compile','--dir','res','-o','resources.zip')
run(tools/'aapt2.exe','link','-I',api,'--manifest','AndroidManifest.xml','-A','assets','-o','base.apk','resources.zip')
from tempfile import TemporaryDirectory
with TemporaryDirectory(dir='.') as tmp:
 classes=P(tmp)/'classes';dex=P(tmp)/'dex'
 classes.mkdir();dex.mkdir()
 tests=P(tmp)/'tests';tests.mkdir()
 run(jdk/'javac.exe','-encoding','UTF-8','--release','8','-d',tests,'src/ReminderPolicy.java','ReminderPolicyTest.java','src/TextInbox.java','TextInboxTest.java')
 run(jdk/'java.exe','-cp',tests,'cn.whuhome.preview.ReminderPolicyTest')
 run(jdk/'java.exe','-cp',tests,'cn.whuhome.preview.TextInboxTest')
 run(jdk/'javac.exe','-encoding','UTF-8','--release','8','-classpath',api,'-d',classes,*sorted(P('src').glob('*.java')))
 run(jdk/'java.exe','-cp',tools/'lib/d8.jar','com.android.tools.r8.D8','--lib',api,'--min-api','26','--output',dex,*sorted(classes.rglob('*.class')))
 with zipfile.ZipFile('base.apk','a') as z:z.write(dex/'classes.dex','classes.dex')
run(tools/'zipalign.exe','-f','4','base.apk','aligned.apk')
pw=P('home.password');key=P('home.p12')
if not key.exists() and not pw.exists():pw.write_text(secrets.token_urlsafe(32))
os.environ['WHUHOME_SIGNING_PASS']=pw.read_text().strip()
if not key.exists():run(jdk/'keytool.exe','-genkeypair','-keystore',key,'-storepass:env','WHUHOME_SIGNING_PASS','-alias','whuhome','-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=WHUHome')
out=P('release')/APK
java('apksigner.jar','sign','--ks',key,'--ks-pass','env:WHUHOME_SIGNING_PASS','--out',out,'aligned.apk')
java('apksigner.jar','verify','--verbose',out)
run(tools/'zipalign.exe','-c','4',out)
with zipfile.ZipFile(out) as z:
 from split_luo import embedded
 assert hashlib.sha256(P('original/luo.html').read_bytes()).hexdigest()=='7f954475cb585fbe10534b95df1f45883e932dbf80831bb7e5527386674fda85'
 assert z.testzip() is None and z.read('assets/index.html')==embedded('luo')
 assert z.read('assets/home.html')==P('assets/home.html').read_bytes()
print(out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest())

