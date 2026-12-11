import re, os, shutil, sys
files = sys.argv[1:]
BK = "Claude outputs/dec10d-components/before/"
def strip_prop(tag_body, name):
    # remove name={...} (balanced braces) or name="..."
    out=''; i=0
    pat=re.compile(r'\s+'+name+r'=')
    while True:
        m=pat.search(tag_body,i)
        if not m: out+=tag_body[i:]; break
        out+=tag_body[i:m.start()]; j=m.end()
        if tag_body[j]=='"': k=tag_body.index('"',j+1)+1
        elif tag_body[j]=='{':
            d=0;k=j
            while True:
                if tag_body[k]=='{': d+=1
                elif tag_body[k]=='}':
                    d-=1
                    if d==0: k+=1; break
                k+=1
        i=k
    return out
def find_tag_end(s, start):
    # start at '<', return index after '/>' or '>' honoring braces
    d=0; i=start
    while i < len(s):
        c=s[i]
        if c=='{': d+=1
        elif c=='}': d-=1
        elif c=='>' and d==0: return i+1
        i+=1
    raise Exception('no end')
for f in files:
    s=open(f).read()
    shutil.copy(f, BK+os.path.basename(f)+'.before')
    out=''; i=0; used=set()
    rx=re.compile(r'<(FieldBox|TextFieldBox)\b')
    while True:
        m=rx.search(s,i)
        if not m: out+=s[i:]; break
        out+=s[i:m.start()]
        e=find_tag_end(s,m.start())
        tag=s[m.start():e]
        new='SelectField' if m.group(1)=='FieldBox' else 'InputField'
        used.add(new)
        body=tag[len(m.group(0)):]
        for p in ['valueLetterSpacing','valueRowGap','chevronColor','switchColor']:
            body=strip_prop(body,p)
        out+='<'+new+body
        i=e
    s=out
    # import from CareerUI: drop FieldBox/TextFieldBox
    def fix_imp(m):
        names=[n.strip() for n in m.group(1).split(',') if n.strip()]
        names=[n for n in names if n not in ('FieldBox','TextFieldBox')]
        if not names: return ''
        return 'import { '+', '.join(names)+' } from '+m.group(2)+';'
    s=re.sub(r'import \{([^}]*)\} from ("[^"]*CareerUI");', fix_imp, s)
    rel=os.path.relpath('src/components/FormField', os.path.dirname(f))
    if not rel.startswith('.'): rel='./'+rel
    line='import { '+', '.join(sorted(used))+' } from "'+rel+'";'
    # insert after last import line
    imps=list(re.finditer(r'^import .*?;\s*$', s, re.M|re.S))
    last=[m for m in re.finditer(r'^import[^;]*;', s, re.M)][-1]
    s=s[:last.end()]+'\n'+line+s[last.end():]
    open(f,'w').write(s)
    print('ok',f,sorted(used))
