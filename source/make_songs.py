import sys,json; from hymns import song,S
INFO={'grace':('Amazing Grace','John Newton, 1779. Tune: New Britain. Setting: E. O. Excell, 1900',72,3,[12,12,12,12],['Amazing grace! How sweet the sound','That saved a wretch like me!','I once was lost, but now am found;','Was blind, but now I see.']),
'friend':('What a Friend We Have in Jesus','Joseph Scriven, 1855. Tune: Charles Converse, 1868',76,4,[8]*8,['What a friend we have in Jesus,','All our sins and griefs to bear!','What a privilege to carry','Everything to God in prayer!','O what peace we often forfeit,','O what needless pain we bear,','All because we do not carry','Everything to God in prayer.']),
'holy':('Holy, Holy, Holy','Reginald Heber, 1826. Tune: John Dykes, 1861',80,4,[8,8,8,8,8,8,8,8],['Holy, holy, holy!','Lord God Almighty!','Early in the morning','Our song shall rise to Thee;','Holy, holy, holy,','Merciful and mighty!','God in three Persons,','Blessed Trinity!']),
'blessed':('Blessed Assurance','Fanny Crosby, 1873. Tune: Phoebe Knapp, 1873',66,3,[9]*8,['Blessed assurance, Jesus is mine!','O what a foretaste of glory divine!','Heir of salvation, purchase of God,','Born of His Spirit, washed in His blood.','This is my story, this is my song,','Praising my Saviour, all the day long;','This is my story, this is my song,','Praising my Saviour, all the day long.']),
'hail':("All Hail the Power of Jesus' Name",'Edward Perronet, 1780. Tune: Oliver Holden, 1793',84,4,[8,8,8,12,8,12],["All hail the power of Jesus' name!",'Let angels prostrate fall;','Bring forth the royal diadem,','And crown Him Lord of all.','Bring forth the royal diadem,','And crown Him Lord of all.'])}
KEY={'G':67,'F':65,'D':62}
out=[]
for id,p,k in S:
    t,by,bpm,bar,cuts,words=INFO[id]; r,_=song(p,k,None); parts={}
    for v in 'sat':
        L=[];q=list(r[v])
        for c in cuts:
            line=[];tot=0
            while tot<c-1e-6: n=q.pop(0); line.append(n); tot+=n[1]
            assert abs(tot-c)<1e-6,(id,v,c,tot,line)
            line=[[a,int(b) if b==int(b) else b] for a,b in line]
            while line[-1][0] is None: line.pop()
            L.append(line)
        assert not q,(id,v,q); parts[v]=L
    out.append(dict(id=id,title=t,by=by,key=KEY[k],keyName=k,bpm=bpm,words=words,parts=parts))
js="/* Hymns in 3 parts, one line at a time. Notes are [semitones above doh, beats]; null is a rest. s soprano, a alto, t tenor.\n   Words, tunes and settings are in the public domain. The parts come from the Open Hymnal Project (openhymnal.org), turned into sol-fa by source/hymns.py; nothing was arranged by us. key = the written doh.\n   Only public-domain hymns or Joshua's own songs may be added. */\n'use strict';\nconst HYMNS = [\n"+",\n".join('  '+json.dumps(o,ensure_ascii=False,separators=(',',':')) for o in out)+"\n];\nif (typeof module !== 'undefined') module.exports = HYMNS;\n"
open(__import__('os').path.join(__import__('os').path.dirname(__file__),'../songs.js'),'w').write(js); print(len(js))
