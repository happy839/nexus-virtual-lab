"""Board-specific masters from measured top views and manufacturer dimensions."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from hardware import *

references=json.loads((root/'board-reference.json').read_text(encoding='utf-8'))
dimensions={'mb-b760m-a-ddr5':(244,244),'mb-a620m-k':(221,226),'mb-h610m-ddr5':(203,234)}
am5_references=json.loads((root.parents[1]/'src/studio/am5-board-reference.json').read_text(encoding='utf-8'))
latest_references=json.loads((root.parents[1]/'src/studio/new-board-reference.json').read_text(encoding='utf-8'))
lga_references=json.loads((root.parents[1]/'src/studio/lga1700-board-reference.json').read_text(encoding='utf-8'))
amd_references=json.loads((root.parents[1]/'src/studio/amd-board-reference.json').read_text(encoding='utf-8'))
remaining_references=json.loads((root.parents[1]/'src/studio/remaining-board-reference.json').read_text(encoding='utf-8'))
references.update(remaining_references)
references.update(amd_references)
references.update(lga_references)
references.update(am5_references)
references.update(latest_references)
dimensions.update({sku:tuple(round(d*100) for d in spec['size']) for sku,spec in {**am5_references,**latest_references,**lga_references,**amd_references,**remaining_references}.items()})
uv_sources={}
mount_centers={}
def lga_socket(cx,cy,am5,lga1851):
    width,length=(50,54) if am5 else (48.9,62.4) if lga1851 else (48,62)
    box(cx,cy,1.63,width,length,3.18,'Carbon',.27,2.4)
    for a in [-1,1]:
        box(cx+a*(width/2-3),cy,4.61,5,length-1,3.27,'Nickel',.34,1.45)
        box(cx,cy+a*(length/2-4),4.61,width-8,7.48,2.86,'Brushed',.34,1.19)
        for b in [-1,1]:screw(cx+a*(width/2-3),cy+b*(length/2-7),7.93,1.8)
    box(cx+width/2+3,cy,4.83,2.17,length-2,2.16,'Nickel',.78)
    box(cx+width/2-1,cy+length/2,4.83,10.17,2.17,2.11,'Nickel',.67)
    if am5:
        for a in [-1,1]:
            box(cx,cy+a*45.2,1.63,63,8.25,6.73,'Nylon',.56,2.2)
            for b in [-1,1]:screw(cx+b*27,cy+a*45.2,8.37,2.45)
    columns,rows=(42,42) if am5 else (41,47) if lga1851 else (39,46)
    for i in range(columns):
        for j in range(rows):
            if lga1851:
                if 17<=i<=23 and 18<=j<=27:continue
                if i in [0,40] and j in [0,1,2]:continue
            elif abs(i-20)<5 and abs(j-21)<6:continue
            x=cx+(i-(columns-1)/2)*.87
            y=cy+(j-(rows-1)/2)*.87
            box(x,y,4.83,.34,.57,.39,'Contact')

def shell_with_opening(shape,x,y,r,z,depth,material,top=None):
    # Sweep the shroud from the fan bore to its outline. The sampled
    # angles retain the corners of the original stamped outline.
    from math import atan2
    angles=sorted({atan2(b-y,a-x)%tau for a,b in shape}|{i*tau/64 for i in range(64)})
    outline=[]
    bore=[]
    for angle in angles:
        dx,dy=cos(angle),sin(angle)
        hits=[]
        for (a,b),(c,d) in zip(shape,shape[1:]+shape[:1]):
            u,v=c-a,d-b
            denominator=dx*v-dy*u
            if abs(denominator)<1e-9:continue
            distance=((a-x)*v-(b-y)*u)/denominator
            t=((a-x)*dy-(b-y)*dx)/denominator
            if distance>0 and -1e-6<=t<=1+1e-6:hits.append(distance)
        distance=min(hits)
        outline.append((x+dx*distance,y+dy*distance))
        bore.append((x+dx*r,y+dy*r))
    for i,a in enumerate(outline):
        j=(i+1)%len(outline)
        poly([a,outline[j],bore[j],bore[i]],z,depth,material,0,top)

def board(sku, asset, chipset):
    spec=references[sku]
    am4=spec.get('am4',False)
    w,h=dimensions[sku]
    x0,y0,x1,y1=spec['crop']
    sx,sy=w/(x1-x0),h/(y1-y0)
    def xy(x,y):
        return (x-x0)*sx,(y-y0)*sy
    front_mat='Silkscreen '+asset
    mount_centers[asset]=[xy(*hole) for hole in spec['holes']]
    bs=mat(front_mat,'303136',.17,.64)
    tree=materials[front_mat].node_tree
    node=tree.nodes.new('ShaderNodeTexImage')
    photo=dest.parents[1]/'hardware/board-refs'/(sku+'.jpg')
    if sku not in remaining_references:
        photo=dest.parents[1]/'hardware'/(sku+'.jpg')
    node.image=bpy.data.images.load(str(photo))
    node.image.pack()
    tree.links.new(node.outputs['Color'],bs.inputs['Base Color'])
    uv_sources[front_mat]=(node.image.size[:],spec['crop'],(w,h))
    start(asset,'Fibreglass and copper layers')
    box(w/2,h/2,0,w,h,1.63,'Mask',.09,.32,top=front_mat)
    plane('Plated standoff rings')
    for px,py in spec['holes']:
        x,y=xy(px,py)
        for z in [-.023,1.635]:
            ring(x,y,z,3.39,1.75,'Contact',36)
        for j in range(8):
            a=tau*j/8
            disk(x+2.8*cos(a),y+2.8*sin(a),1.65,.19,.06,'Solder',0,10)
    plane('VRM chokes and capacitors')
    for px,py in spec['chokes']:
        x,y=xy(px,py)
        edge=6.1 if asset=='proB760' else 8.15
        box(x,y,1.63,edge,edge,4.72,'Graphite',.39,.65)
        box(x,y,6.36,edge*.64,.24,.019,'Foil')
        box(x,y,6.38,.98,.81,.02,'Smoke')
    audio=spec.get('audio',[])
    for px,py in spec['caps']+audio:
        x,y=xy(px,py)
        sound=[px,py] in audio
        disk(x,y,1.63,2.7,6.45,'Bronze' if sound else 'Nylon',.155,24)
        disk(x,y,7.99,2.67,.36,'Nickel',.16,24)
        for a in [-1,1]:box(x+a*.71,y,8.36,.15,2.88,.018,'Graphite')
    plane('Controllers and surface mount banks')
    for px,py,s in spec.get('chips',[]):
        x,y=xy(px,py)
        u=s*sx
        box(x,y,1.64,u,u,1.04,'Basalt',.095,.27)
        disk(x-u*.36,y-u*.34,2.69,.29,.017,'Smoke',0,12)
        for j in range(max(4,int(u/.57))):
            a=-u/2+.28+j*.55
            if a>u/2:break
            for k in [-1,1]:
                box(x+a,y+k*u/2,1.65,.22,.82,.28,'Solder')
                box(x+k*u/2,y+a,1.65,.82,.22,.28,'Solder')
    for px,py,n,m in spec.get('banks',[]):
        for j in range(m):
            for i in range(n):
                x,y=xy(px+i*6.1,py+j*3.58)
                box(x,y,1.64,1.54,.7,.37,'Solder',.023)
                box(x,y,1.69,.89,.71,.39,'Ceramic' if i%3==0 else 'Nylon',.042)
    plane('Factory heat sinks')
    for i,(px,py,ex,ey,height) in enumerate(spec.get('sinks',[])):
        a,b=xy(px,py)
        c,d=xy(ex,ey)
        x,y=(a+c)/2,(b+d)/2
        u,v=c-a,d-b
        box(x,y,1.65,u,v,3,'Brushed',.44,2)
        if asset=='proB760' and i<2:
            for j in range(12):
                if i==0:box(x,b+(v/12)*(j+.5),4.65,u*.97,v*.056,height-7,'Nickel',.26,1.1)
                else:box(a+(u/12)*(j+.5),y,4.65,u*.054,v*.97,height-7,'Nickel',.26,1.1)
            box(x,y,height-2.35,u*.92,v*.92,2.6,'Brushed',.48,2,top=front_mat)
        else:
            top='Graphite' if asset=='primeA620' else 'Brushed'
            for j in range(11):
                box(a+(j+.5)*u/11,y,4.65,u*.052,v*.96,height-5,top,.13,.62)
            box(x,y,height-.31,u*.88,v*.84,1.12,top,.21,1.82,top=front_mat)
        screw(x-u*.34,y-v*.34,height+.33,1.46)
        screw(x+u*.34,y+v*.34,height+.33,1.46)
    for index,panel in enumerate(spec.get('armor',[])):
        plane(('Shield' if panel.get('primary') else 'Armour') + ' '+str(index+1))
        shape=[xy(x,y) for x,y in panel['path']]
        height=panel['height']
        bottom=panel.get('underside',spec.get('seatHeight',6.1)+1.1 if panel.get('primary') else (7.2 if index>=4 else 1.75))
        if panel.get('primary'):
            plane('Board below M2 shield')
            poly(shape,1.635,.092,'Mask',.016)
            plane('Shield '+str(index+1))
        if panel.get('ribs') and max(p[0] for p in shape)-min(p[0] for p in shape)<60:
            base_height=max(2.4,(height-bottom)*.23)
            poly(shape,bottom,base_height,panel['metal'],.23)
            left_edge=min(p[0] for p in shape)+1.4
            right_edge=max(p[0] for p in shape)-1.4
            low=min(p[1] for p in shape)+2
            high=max(p[1] for p in shape)-2
            for fin in range(panel['ribs']):
                x=left_edge+(fin+.5)*(right_edge-left_edge)/panel['ribs']
                box(x,(low+high)/2,bottom+base_height-.05,(right_edge-left_edge)/panel['ribs']*.44,high-low,height-bottom-base_height,panel['metal'],.22,.78)
            continue
        if panel.get('fan'):
            fx,fy=xy(*panel['fan'][:2])
            radius=panel['fan'][2]*sx
            shell_with_opening(shape,fx,fy,radius+.65,bottom,height-bottom,panel['metal'],front_mat)
            plane('Chipset cooling fan')
            fan(fx,fy,height-6.15,radius,9)
        else:
            poly(shape,bottom,height-bottom-.55,panel['metal'],.34)
            poly(shape,height-.55,.55,panel['metal'],.09,None if panel.get('unlit') or panel.get('mark') else front_mat)
        if panel.get('mark'):
            x=sum(p[0] for p in shape)/len(shape)
            y=sum(p[1] for p in shape)/len(shape)
            label(panel['mark'],x,y,height+.022,36,5.3,'Foil',-pi/2)
        if panel.get('unlit'):
            x,y=xy(253,181)
            label('FOR THOSE',x,y-13,height+.021,38,6.5,'Foil',-pi/2)
            label('WHO DARE',x+11,y+4,height+.021,36,6.3,'Smoke',-pi/2)
        if panel.get('ribs'):
            a,b=shape[0]
            c,d=shape[2]
            low=min(p[0] for p in shape)+2
            high=max(p[0] for p in shape)-2
            for j in range(panel['ribs']):
                box(low+j*(high-low)/(panel['ribs']-1),(b+d)/2,height-.018,.53,abs(d-b)*.76,.47,'Basalt',.1)
    plane('Processor socket and retention hardware')
    cx,cy=xy(*spec['socket'])
    am5=spec.get('am5',False)
    if am4:
        box(cx,cy,1.63,41.6,45.15,3.33,'Carbon',.29,1.49)
        box(cx-.52,cy-.64,4.91,37.4,39.1,1.53,'Nylon',.19,1.8)
        for i in range(37):
            for j in range(37):
                if (14<i<22 and 14<j<22) or (i in [0,36] and j in [0,36]):continue
                disk(cx+(i-18)*.99,cy+(j-18)*.99,6.45,.281,.012,'Carbon',0,10)
        box(cx+20.9,cy-1.4,3.26,3.1,42.2,2.64,'Graphite',.37)
        box(cx+22.8,cy+1.2,5.47,1.49,43.1,1.49,'Nickel',.53)
        box(cx+17.75,cy+22.1,5.47,8.91,1.49,1.49,'Nickel',.53)
        poly([(cx-18,cy-17),(cx-14,cy-17),(cx-18,cy-13)],6.46,.027,'Contact')
        for side in [-1,1]:
            box(cx,cy+side*45,1.63,63,8,6.73,'Nylon',.59,2.2)
            for end in [-1,1]:screw(cx+end*27,cy+side*45,8.37,2.45)
    else:
        lga_socket(cx,cy,am5,spec.get('lga1851',False))
    ddr4=spec.get('ddr4',False)
    key_offset=5.575 if ddr4 else 6.2
    contact_pitch=.85 if ddr4 else .903
    plane('DDR4 keyed sockets' if ddr4 else 'DDR5 keyed sockets')
    y=(spec['dimmEnds'][0]+spec['dimmEnds'][1])/2
    for index,px in enumerate(spec['dimm']):
        x,yc=xy(px,y)
        base=spec.get('dimmMaterial','Nylon' if index%2 else 'Basalt')
        box(x,yc,1.64,7.05,137,3.5,base,.15,1.1)
        for a in [-1,1]:
            box(x+a*2.47,yc,4.98,1.46,136.7,4.54,base,.19,.76)
            box(x,yc+a*69.8,1.64,7.6,5.4,9.29,spec.get('dimmMaterial','Graphite'),.31,1)
            if a>0 or asset=='proB760':box(x,yc+a*71,9.81,6.75,6.6,2.13,spec.get('dimmMaterial','Nylon'),.28,1.3)
            for j in range(144):
                yy=yc+(j-71.5)*contact_pitch
                if abs(yy-key_offset)<1.16:continue
                box(x+a*1.2,yy,4.94,.55,.25,3.15,'Contact')
        box(x,yc+key_offset,5.03,3.67,1.94,4.68,base,.11)
    plane('Expansion slots')
    for i,(px,py,n) in enumerate(spec['slots']):
        x,y=xy(px,py)
        length=89 if n>110 else 25
        reinforced=spec.get('reinforced',asset=='proB760' or sku in am5_references or sku in lga_references or sku in amd_references)
        if i<reinforced:
            box(x+length/2,y,1.67,length+1,9.4,7.59,'Nickel',.32,1)
        slot_color=spec.get('pcieMaterial','Nylon') if i==0 else 'Nylon'
        box(x+length/2,y,1.63,length,8.45,3.3,slot_color if slot_color!='Nylon' else 'Carbon',.16,.61)
        for a in [-1,1]:box(x+length/2,y+a*2.6,4.93,length,1.84,3.1,slot_color,.13)
        box(x+11,y,4.93,1.21,4.1,3.29,'Nylon')
        for j in range(int(length/.88)):
            if abs(j*.88-11)<1:continue
            for a in [-1,1]:box(x+j*.88,y+a*1.75,5,.33,.57,2.91,'Contact')
        if length>40:box(x+length+1.9,y,3.59,5.82,9.55,4.71,'Graphite',.29,1.62)
    plane('M2 ports and standoff threads')
    mx,my=xy(*spec['m2'])
    seats=[(mx,my,spec.get('m2Side',1),False)]
    seats.extend((*xy(x,y),side,False) for x,y,side in spec.get('drives',[]))
    seats.extend((*xy(x,y),side,True) for x,y,side in spec.get('verticalDrives',[]))
    if asset=='proB760':seats.append((mx+30.3,my+61.5,1,False))
    for index,(x,y,side,vertical) in enumerate(seats):
        if vertical:
            plane('Vertical M2 ports and standoff threads',lambda x,y,z:(y,-x,z))
            x,y=y,-x
        else:
            plane('M2 ports and standoff threads')
        seat_height=spec.get('seatHeight',6.1) if index==0 else 6.1
        rise=seat_height-6.1
        if rise>0:
            box(x,y,1.65,87,24,3.57,'Graphite',.29,1.32)
            box(x,y,1.65+rise,86,24,1.6,'Mask',.17,1)
            for direction in [-1,1]:
                disk(x+direction*39,y+8,2.83,2.41,rise,'Brushed',.21)
        box(x+side*41.35,y,1.61+rise,5.3,22,5.1,'Nylon',.22,1.01)
        for j in range(39):
            if 5.2<(j-19)*.5<7.18:continue
            box(x+side*39.85,y+side*(j-19)*.5,5.5+rise,2.67,.25,.078,'Contact')
        distances=spec.get('m2Standoffs',[-40,-24,-2]) if index==0 else [-40]
        for k in distances:
            disk(x+side*k,y,1.63,2.01,4.33+rise if k==-40 else .25+rise,'Brushed',.145)
            ring(x+side*k,y,5.975+rise if k==-40 else 1.89+rise,2.0,.86,'Contact',24)
    if spec.get('shield'):
        plane('Shield M2 Frozr')
        box(mx,my,7.3,89,23,3.42,'Brushed',.36,2,top=front_mat)
        for i in range(5):box(mx,my+7.5+i*.96,10.72,81,.46,.24,'Nickel',.1,1.25)
        screw(mx-39,my,10.76,1.92)
    plane('Internal power and headers')
    px,py=xy(*spec['power'])
    for a in [-1,1]:
        box(px+a*3.68,py,1.63,2.07,51,11.64,'Nylon',.17,1)
        box(px,py+a*24.9,1.63,7.6,1.64,11.64,'Nylon',.17,.7)
        for i in range(12):
            y=py+(i-5.5)*4.2
            box(px+a*2.02,y,1.63,3.85,.6,11.54,'Nylon')
            box(px+a*2.02,y+.62,4.89,.77,.77,6.48,'Contact',.05)
    box(px,py,1.63,1.45,50,11.64,'Nylon')
    for px,py,n in spec['headers']:
        x,y=xy(px,py)
        box(x+n*1.25,y,1.63,n*2.5,5.8,1.94,'Carbon',.07,.52)
        for j in range(n):
            for a in [-1,1]:box(x+1.27+2.5*j,y+a*1.27,3.54,.62,.62,4.67,'Contact',.037)
    for px,py,n in spec.get('verticalHeaders',[]):
        x,y=xy(px,py)
        box(x,y,1.63,5.7,n*2.5,1.94,'Carbon',.08,.51)
        for j in range(n):
            for a in [-1,1]:
                box(x+a*1.27,y+2.5*(j-(n-1)/2),3.54,.62,.62,4.67,'Contact',.037)
    if sku in am5_references or sku in latest_references or sku in lga_references or sku in amd_references or sku in remaining_references:
        plane('CPU power connector')
        eps=spec.get('eps',[(x0+93,y0+10),(x0+124,y0+10)] if am5 else [(x0+128,y0+22)])
        for px,py in eps:
            x,y=xy(px,py)
            box(x,y,1.64,17.5,9.5,3.14,'Carbon',.22)
            for a in [-1,1]:
                box(x,y+a*4.22,3.74,17.5,1.26,7.87,'Nylon',.08)
                for j in range(4):
                    u=x+(j-1.5)*4.16
                    box(u-2.07,y,3.74,.72,8.9,7.87,'Nylon')
                    box(u,y+a*2.1,4.72,.71,.63,4.98,'Contact')
            box(x+8.5,y,3.74,.8,9,7.87,'Nylon')
            box(x,y,3.74,17.6,.68,7.87,'Nylon')
        plane('SATA edge sockets')
        for px,py in spec.get('sata',[]):
            x,y=xy(px,py)
            box(x,y,1.64,10.3,13.9,7.48,'Nylon',.17,.67)
            plane('SATA apertures',right)
            for z in [4.3,7.3]:
                box(-z,y,x+5.16,2.34,11.43,.16,'Carbon',.09)
                for j in range(7):
                    box(-z,y+(j-3)*1.04,x+5.33,.39,.34,.025,'Contact')
            plane('SATA edge sockets')
        for px,py in spec.get('bottomSata',[]):
            x,y=xy(px,py)
            box(x,y,1.64,13.7,9.9,7.1,'Nylon',.17,.61)
            for z in [4.2,7.2]:
                plane('Bottom-facing SATA apertures',lambda x,y,z:(x,-z,y))
                box(x, -z, -y-4.97,11.61,2.29,.17,'Carbon',.09)
                for j in range(7):
                    box(x+(j-3)*1.04,-z,-y-5.15,.34,.39,.024,'Contact')
                plane('SATA edge sockets')
    if 'battery' in spec:
        x,y=xy(*spec['battery'])
        disk(x,y,1.63,11.3,2.8,'Nylon',.21,48)
        disk(x,y,4.43,10.21,2.65,'Nickel',.22,48)
        ring(x,y,7.088,9.68,9.22,'Graphite',64)
        label('CR2032',x,y,7.11,10.6,1.62,'Smoke')
    plane('Rear connector housings')
    for i,(px,py,ex,ey,height) in enumerate(spec['io']):
        a,b=xy(px,py);c,d=xy(ex,ey)
        u,v=c-a,d-b
        x,y=(a+c)/2,(b+d)/2
        box(x,y,1.63,u,v,height,'Brushed',.36,1.03)
        for q in range(max(1,round(v/8))):
            yy=b+(q+.5)*v/max(1,round(v/8))
            for z in [5.5,13.05] if height>15 else [7.1]:
                # Use the port aperture on the rear edge of the shield.
                plane('Rear connector mouths',left)
                box(-z,yy,-a+.07,min(7,height-2),5.46,.14,'Carbon',.2,.79)
                box(-z,yy,-a+.23,1.21,4.19,.14,'Blue' if i in [2,4] else 'Graphite',.1)
                plane('Rear connector housings')
    plane('Rear CPU backplate and solder points')
    box(cx,cy,-2.14,56 if am5 else 54,62 if am5 else 61,2.14,'Smoke',.43,3)
    for a in [-1,1]:
        for b in [-1,1]:
            disk(cx+a*22,cy+b*25,-2.44,2.48,.34,'Nickel',.09)
    for x in range(12,int(w)-8,5):
        for y in range(11,int(h)-7,6):
            if abs(x-cx)<34 and abs(y-cy)<37:continue
            if (x*7+y*13+x*y)%47<18:
                disk(x,y,-.15,.4,.135,'Solder',0,10)

batch = next(((refs,name) for flag,refs,name in [
    ('--remaining',remaining_references,'Remaining-Motherboards.blend'),
    ('--amd',amd_references,'AMD-Motherboards.blend'),
    ('--lga1700',lga_references,'Intel-Motherboards.blend'),
    ('--latest',latest_references,'Current-Motherboards.blend'),
    ('--am5',am5_references,'AM5-Motherboards.blend'),
] if flag in sys.argv),(None,'Motherboards.blend'))
selected_references,filename=batch
only={argument for argument in sys.argv if argument.startswith('mb-')}
if only:
    selected_references={sku:spec for sku,spec in selected_references.items() if sku in only}
    filename='Reviewed-Motherboards.blend'
if selected_references:
    for sku,spec in selected_references.items():
        board(sku,spec['asset'],sku)
else:
    board('mb-b760m-a-ddr5','proB760','B760')
    board('mb-a620m-k','primeA620','A620')
    board('mb-h610m-ddr5','primeH610','H610')

def prepare(obj,part):
    if obj.name.startswith('Fibreglass and copper layers'):
        cutters=[]
        for x,y in mount_centers[part]:
            bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=1.74,depth=5,location=(x,-y,.83))
            cutters.append(bpy.context.object)
        bpy.ops.object.select_all(action='DESELECT')
        for cutter in cutters:
            cutter.select_set(True)
        bpy.context.view_layer.objects.active=cutters[0]
        bpy.ops.object.join()
        cutter=bpy.context.object
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        cut=obj.modifiers.new('Through-hole mounts','BOOLEAN')
        cut.operation='DIFFERENCE'
        cut.object=cutter
        bpy.ops.object.modifier_apply(modifier=cut.name)
        bpy.data.objects.remove(cutter,do_unlink=True)
    mesh=obj.data
    photo=next((m.name for m in mesh.materials if m.name in uv_sources),None)
    if photo:
        (iw,ih),(x0,y0,x1,y1),(w,h)=uv_sources[photo]
        uv=mesh.uv_layers[0] if len(mesh.uv_layers) else mesh.uv_layers.new()
        uv.active_render=True
        for i,l in enumerate(mesh.loops):
            x,y,z=mesh.vertices[l.vertex_index].co
            uv.data[i].uv=((x0+x*(x1-x0)/w)/iw,1-(y0-y*(y1-y0)/h)/ih)

parts=export_parts(prepare)
for index,(name,collection) in enumerate(parts.items()):
    for ob in collection.objects:
        ob.location.x=((index%5)-2)*.285
        ob.location.y=.122-(index//5)*.354
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        v=area.spaces.active
        v.clip_start=.0003
        v.region_3d.view_distance=max(.62,len(parts)*.25)
        v.region_3d.view_location=(.12,-.11,.02)
        v.region_3d.view_rotation=Vector((.2,-.31,1)).to_track_quat('Z','Y')
        v.overlay.show_overlays=False
        v.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/filename),compress=True)
