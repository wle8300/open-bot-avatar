"""Generate a tiny original MIT-licensed animated cube, no third-party artwork."""
import json, struct, pathlib, math
out=pathlib.Path(__file__).resolve().parents[1]/'public/glb';out.mkdir(exist_ok=True)
b=bytearray();views=[];access=[]
def data(values,typ,n,component=5126):
    fmt='f' if component==5126 else 'H'; raw=struct.pack('<'+fmt*len(values),*values);off=len(b); b.extend(raw);b.extend(b'\0'*(-len(b)%4));views.append({'buffer':0,'byteOffset':off,'byteLength':len(raw)});a={'bufferView':len(views)-1,'componentType':component,'count':len(values)//n,'type':typ};access.append(a);return len(access)-1
pos=data([-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1],'VEC3',3);access[pos].update(min=[-1,-1,-1],max=[1,1,1]);idx=data([0,2,1,0,3,2,4,5,6,4,6,7,0,4,7,0,7,3,1,2,6,1,6,5,3,7,6,3,6,2,0,1,5,0,5,4],'SCALAR',1,5123)
times=data([0,.7,1.4],'SCALAR',1);access[times].update(min=[0],max=[1.4]);states=['inactive','idle','listening','thinking','working','awaitingApproval','responding','success','error'];animations=[]
for i,state in enumerate(states):
    angle=[0,.10,.20,-.32,.55,-.15,.3,.5,-.35][i]
    quat=[0,0,0,1,0,math.sin(angle/2),0,math.cos(angle/2),0,0,0,1];scale=[1,1,1,1+abs(angle)*.12,1-abs(angle)*.12,1+abs(angle)*.12,1,1,1];rot=data(quat,'VEC4',4);sc=data(scale,'VEC3',3)
    animations.append({'name':state,'samplers':[{'input':times,'output':rot,'interpolation':'LINEAR'},{'input':times,'output':sc,'interpolation':'LINEAR'}],'channels':[{'sampler':0,'target':{'node':0,'path':'rotation'}},{'sampler':1,'target':{'node':0,'path':'scale'}}]})
j={'asset':{'version':'2.0','generator':'Open Bot Avatar original reference'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'name':'Reference','mesh':0}],'meshes':[{'primitives':[{'attributes':{'POSITION':pos},'indices':idx,'material':0}]}],'materials':[{'pbrMetallicRoughness':{'baseColorFactor':[.41,.72,.15,1],'metallicFactor':0,'roughnessFactor':.8}}],'buffers':[{'byteLength':len(b)}],'bufferViews':views,'accessors':access,'animations':animations}
js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4);body=struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(b),0x004e4942)+b;(out/'avatar.glb').write_bytes(struct.pack('<III',0x46546c67,2,12+len(body))+body)
(out/'manifest.json').write_text(json.dumps({'version':1,'profile':'glb','model':'avatar.glb','transitionMs':180,'states':{s:{'clip':s,'loop':s not in ('success','error')} for s in states}},indent=2)+'\n')
