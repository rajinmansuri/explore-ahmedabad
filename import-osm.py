"""One-time source conversion. OSM extract distributed under ODbL 1.0."""
import math,json,xml.etree.ElementTree as E
r=E.parse('dist/map-source.osm').getroot()
lat0,lon0=23.0164,72.57556
scaleX=111320*math.cos(math.radians(lat0));scaleZ=111320
nodes={n.get('id'):[round((float(n.get('lon'))-lon0)*scaleX,2),round((lat0-float(n.get('lat')))*scaleZ,2)] for n in r.findall('node')}
bounds=[(72.5645-lon0)*scaleX,(lat0-23.0250)*scaleZ,(72.5860-lon0)*scaleX,(lat0-23.0080)*scaleZ]; xmin,zmin,xmax,zmax=bounds
def clip_poly(points):
    p=points[:]
    for axis,lim,greater in [(0,xmin,True),(0,xmax,False),(1,zmin,True),(1,zmax,False)]:
        out=[]
        if not p:break
        for a,b in zip(p,p[1:]+p[:1]):
            ai=(a[axis]>=lim if greater else a[axis]<=lim);bi=(b[axis]>=lim if greater else b[axis]<=lim)
            if ai:out.append(a)
            if ai!=bi:
                t=(lim-a[axis])/(b[axis]-a[axis]); out.append([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
        p=out
    return [[round(v,2) for v in pt] for pt in p]
def clip_seg(a,b):
    dx,dz=b[0]-a[0],b[1]-a[1];lo,hi=0.,1.
    for p,q in [(-dx,a[0]-xmin),(dx,xmax-a[0]),(-dz,a[1]-zmin),(dz,zmax-a[1])]:
        if abs(p)<1e-9:
            if q<0:return None
        else:
            v=q/p
            if p<0:lo=max(lo,v)
            else:hi=min(hi,v)
    if lo>hi:return None
    return [[round(a[0]+dx*t,2),round(a[1]+dz*t,2)] for t in [lo,hi]]
def clip_line(points):
    paths=[];current=[]
    for a,b in zip(points,points[1:]):
        seg=clip_seg(a,b)
        if not seg: 
            if len(current)>1:paths.append(current)
            current=[];continue
        if current and current[-1]==seg[0]:current.append(seg[1])
        else:
            if len(current)>1:paths.append(current)
            current=seg
    if len(current)>1:paths.append(current)
    return paths
roads=[];buildings=[];water=[];parks=[];bridge=None
for w in r.findall('way'):
    t={x.get('k'):x.get('v') for x in w.findall('tag')};p=[nodes[n.get('ref')] for n in w.findall('nd') if n.get('ref') in nodes]
    name=t.get('name:en') or t.get('name') or ''
    if len(p)<2:continue
    if 'highway' in t:
        for path in clip_line(p):
            rec={'id':w.get('id'),'type':t['highway'],'name':name,'bridge':t.get('bridge',''),'oneway':t.get('oneway',''),'path':path}
            if w.get('id')=='1054164725':bridge=rec
            else:roads.append(rec)
    if t.get('natural')=='water':
        q=clip_poly(p)
        if len(q)>=3:water.append(q)
    if t.get('leisure') in ('park','garden') or t.get('landuse') in ('grass','recreation_ground','forest'):
        q=clip_poly(p)
        if len(q)>=3:parks.append({'name':name,'path':q})
    if 'building' in t:
        q=clip_poly(p)
        if len(q)>=3:buildings.append({'id':w.get('id'),'name':name,'type':t['building'],'path':q,'height':float(t.get('height','0').replace(' m','')) if t.get('height','0').replace(' m','').replace('.','',1).isdigit() else 0,'levels':int(t.get('building:levels','0')) if t.get('building:levels','0').isdigit() else 0})
data={'origin':[lat0,lon0],'bounds':[round(x,2)for x in bounds],'roads':roads,'buildings':buildings,'water':water,'parks':parks,'bridge':bridge,'source':'© OpenStreetMap contributors; ODbL 1.0; extract retrieved 2026-12-31','sourceUrl':'https://www.openstreetmap.org/copyright'}
json.dump(data,open('dist/map.json','w'),separators=(',',':'));print({k:len(data[k]) for k in ['roads','buildings','water','parks']},bridge,bounds)
