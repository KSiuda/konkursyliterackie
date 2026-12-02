import json, concurrent.futures, urllib.request, urllib.error
from pathlib import Path
data=json.loads(Path('docs/data.json').read_text(encoding='utf-8'))
urls=sorted({u for e in data['entries'] for u in [e['link'],*e.get('otherLinks',[])]})
def check(url):
    try:
        req=urllib.request.Request(url,headers={'User-Agent':'OazaCatalogueLinkCheck/1.0'},method='GET')
        with urllib.request.urlopen(req,timeout=12) as res:
            return (url,res.status,'OK')
    except urllib.error.HTTPError as ex:
        return (url,ex.code,'REVIEW')
    except Exception as ex:
        return (url,None,'REVIEW: '+str(ex))
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
    results=list(pool.map(check,urls))
report={'total':len(results),'review':sum(x[2]!='OK' for x in results),'results':results}
Path('link-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
for url,status,note in results:
    if note!='OK': print(f'REVIEW {status}: {url} ({note})')
print(f"Checked {report['total']} URLs; {report['review']} require review. HTTP errors, bot blocks and timeouts need manual confirmation.")
