"""OSM background art extraction; playable district remains unchanged."""
import math,json,xml.etree.ElementTree as E
r=E.parse('dist/map-source.osm').getroot();m=json.load(open('dist/map.json'));lat0,lon0=m['origin'];sx=111320*math.cos(math.radians(lat0));sz=111320
nodes={n.get('id'):[round((float(n.get('lon'))-lon0)*sx,2),round((lat0-float(n.get('lat')))*sz,2)] for n in r.findall('node')}
xmin,zmin,xmax,zmax=m['bounds'];bg=[(72.5645-lon0)*sx,(lat0-23.0250)*sz,(72.5860-lon0)*sx,(lat0-23.0080)*sz]
def clip_poly(points):
 p=points[:]
 for axis,lim,greater in [(0,bg[0],True),(0,bg[2],False),(1,bg[1],True),(1,bg[3],False)]:
  out=[]
  if not p:break
  for a,b in zip(p,p[1:]+p[:1]):
   ai=(a[axis]>=lim if greater else a[axis]<=lim);bi=(b[axis]>=lim if greater else b[axis]<=lim)
   if ai:out.append(a)
   if ai!=bi:
    t=(lim-a[axis])/(b[axis]-a[axis]);out.append([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
  p=out
 return [[round(v,2) for v in pt] for pt in p]
result={'bounds':[round(x,2)for x in bg],'buildings':[],'water':[]};known={b['id']for b in m['buildings']}
for w in r.findall('way'):
 t={q.get('k'):q.get('v')for q in w.findall('tag')};p=[nodes[n.get('ref')]for n in w.findall('nd')if n.get('ref')in nodes]
 if len(p)<4:continue
 if t.get('natural')=='water':
  q=clip_poly(p)
  if len(q)>=3:result['water'].append(q)
 if 'building' in t and w.get('id')not in known:
  mid=[sum(a[i]for a in p)/len(p)for i in [0,1]]
  if xmin<=mid[0]<=xmax and zmin<=mid[1]<=zmax:continue
  q=clip_poly(p)
  if len(q)<3:continue
  h=t.get('height','').replace(' m','');lev=t.get('building:levels','')
  height=float(h) if h.replace('.','',1).isdigit() else int(lev)*3.2 if lev.isdigit() else 6+(int(w.get('id'))%5)*3
  result['buildings'].append({'id':w.get('id'),'height':min(90,max(3,height)),'path':q})
json.dump(result,open('dist/skyline.json','w'),separators=(',',':'));print('Mapped non-playable skyline buildings',len(result['buildings']),'water polygons',len(result['water']))
