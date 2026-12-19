from pathlib import Path

def embedded(name):
    # Keep standalone 4.5 snapshots intact. Remove the old food module only in WHUHome.
    s=Path('original/'+name+'.html').read_bytes().decode('utf8')
    s=s[:s.index('const zones44=')]+s[s.index('function center4()',s.index('const zones44=')):]
    for old in [
        "btn('吃什么',()=>mealTab44(),false,bar)",
        "['foot44','bowl','美食足迹',logs44.length+' 餐'],",
        "$('#foot44').onclick=()=>mealTab44(true);",
        '''<button id="food44">'+ico('bowl')+'吃什么</button>''',
        "$('#food44').onclick=()=>mealTab44();",
    ]:
        assert s.count(old)==1,old
        s=s.replace(old,'')
    s=s.replace('mealTab44();return', '''modal('吃什么','<p>选餐和美食足迹已移到 WHUHome 首页的「吃什么」。</p>');return''')
    assert 'mealTab44' not in s and 'logs44.length' not in s
    return s.encode('utf8')

