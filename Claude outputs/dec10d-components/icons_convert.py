import re,json,os,shutil,sys
glyph=json.load(open('src/assets/fonts/material-symbols/glyphmap.json'))
F,R='MaterialSymbolsRoundedFilled','MaterialSymbolsRounded'
M={
 'Feather':{'x':('close',R),'corner-down-right':('subdirectory_arrow_right',R),'info':('info',R),'arrow-right':('arrow_forward',R),'chevron-right':('chevron_right',R),'chevron-up':('expand_less',R),'chevron-down':('expand_more',R),'edit-3':('edit',F),'inbox':('inbox',F),'camera':('photo_camera',F),'plus':('add',R),'message-circle':('chat_bubble',F),'user':('person',F)},
 'Entypo':{'chevron-down':('expand_more',R),'chevron-right':('chevron_right',R),'circle-with-cross':('cancel',F)},
 'AntDesign':{'close':('close',R),'checkcircle':('check_circle',F)},
 'Ionicons':{'checkmark':('check',R),'checkmark-circle':('check_circle',F),'camera-outline':('photo_camera',F),'information-circle-outline':('info',R),'chevron-forward-outline':('chevron_right',R)},
 'MaterialIcons':{'attach-money':('attach_money',R),'visibility':('visibility',F),'info-outline':('info',R),'add':('add',R),'arrow-forward':('arrow_forward',R),'edit':('edit',F),'group':('group',F),'audiotrack':('music_note',F),'audio-file':('audio_file',F),'grid-on':('grid_on',F),'directions':('directions',F),'file-download':('download',R),'access-time-filled':('schedule',F),'arrow-forward-ios':('arrow_forward_ios',R),'logout':('logout',R),'play-circle-filled':('play_circle',F),'ios-share':('ios_share',R),'repeat':('repeat',R),'chat-bubble-outline':('chat_bubble',F),'videocam':('videocam',F),'videocam-off':('videocam_off',F),'volume-up':('volume_up',F),'volume-off':('volume_off',F),'flash-on':('flash_on',F),'flash-off':('flash_off',F),'flash-auto':('flash_auto',F)},
 'MaterialCommunityIcons':{'radiobox-marked':('radio_button_checked',R),'radiobox-blank':('radio_button_unchecked',R),'dots-vertical':('more_vert',R),'check-circle':('check_circle',F),'heart':('favorite',F),'window-close':('close',R),'hand-heart':('volunteer_activism',F),'plus':('add',R),'delete-forever':('delete_forever',F),'checkbox-blank-circle-outline':('radio_button_unchecked',R)},
 'FontAwesome6':{'location-dot':('location_on',F),'minus':('remove',R)},
 'FontAwesome':{'tag':('sell',F)},
}
for fam,mp in M.items():
    for k,(n,_) in mp.items():
        if n not in glyph: print('MISSING GLYPH',fam,k,'->',n)
files=[l.strip() for l in open('/tmp/reach.txt') if l.strip()]
BK='Claude outputs/dec10d-components/before-icons/'; os.makedirs(BK,exist_ok=True)
left=[]; changed=0
for f in files:
    s=open(f).read(); o=s
    def fix(m):
        global changed
        t=m.group(0)
        fm=re.search(r'family=(\{\s*)?["\']([A-Za-z0-9]+)["\'](\s*\})?',t)
        if not fm or fm.group(2) not in M: return t
        fam=fm.group(2); mp=M[fam]
        nm=re.search(r'name=(\{[^{}]*\}|"[^"]*"|\'[^\']*\')',t)
        if not nm: left.append((f,'noname',t[:80])); return t
        expr=nm.group(1); lits=re.findall(r'["\']([A-Za-z0-9_\-]+)["\']',expr)
        if not lits or any(l not in mp for l in lits): left.append((f,fam,expr[:80])); return t
        fills={mp[l][1] for l in lits}
        newfam=F if F in fills else R
        newexpr=re.sub(r'(["\'])([A-Za-z0-9_\-]+)\1',lambda x:x.group(1)+mp[x.group(2)][0]+x.group(1),expr)
        t=t[:nm.start(1)]+newexpr+t[nm.end(1):]
        t=re.sub(r'family=(\{\s*)?["\']'+fam+r'["\'](\s*\})?','family="'+newfam+'"',t,count=1)
        changed+=1
        return t
    s=re.sub(r'<Icons\b[^>]*?/>',fix,s,flags=re.S)
    if s!=o:
        shutil.copy(f,BK+f.replace('/','__')); open(f,'w').write(s)
print('converted',changed)
for x in left: print('LEFT',*x)
