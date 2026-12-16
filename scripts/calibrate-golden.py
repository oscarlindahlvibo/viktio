import json
from decimal import Decimal as D, ROUND_HALF_UP
p='src/lib/__fixtures__/golden-foods-v2.json';j=json.load(open(p));j['cases']=j['cases'][:53]
groups={'spannmal':['Havregryn','Havregryn per 50 g','Gröt'],'frukt':['Äpple','Banan','Apelsin','Päron','Jordgubbar','Blåbär'],'gronsaker':['Morot','Broccoli','Tomat','Gurka'],'potatis':['Potatis kokt'],'pasta_ris':['Ris kokt','Pasta kokt'],'brod':['Fullkornsbröd','Knäckebröd'],'mejeri_latt':['Mjölk 1,5 %','Filmjölk','Yoghurt naturell','Kvarg','Mjölk med noll kalorikoefficient'],'mejeri':['Hårdost'],'agg':['Ägg'],'kycklingbrost':['Kycklingbröst'],'fisk':['Lax','Torsk'],'kott':['Nötfärs'],'baljvaxter':['Kikärtor kokta','Linser kokta','Vita bönor'],'fett_olja':['Rapsolja','Olivolja','Smör'],'notter_fron':['Mandlar','Jordnötter'],'sotsaker':['Socker'],'drycker':['Vatten','Läsk light','Läsk','Kaffe saknad fiber']}
for c in j['cases']:
 c['category']=next((k for k,v in groups.items() if c['name'] in v),'')
# Representative synthetic additions, deliberately not claimed as source-verified.
def add(name,cat,kcal,p,carb,fat,sugar=0,sat=0,fiber=0,sodium=0):
 j['cases'].append(dict(name=name,category=cat,nutrition=dict(kcal=kcal,protein_g=p,carbohydrate_g=carb,fat_g=fat,sugar_g=sugar,saturated_fat_g=sat,fiber_g=fiber,sodium_mg=sodium,per_amount=100,unit='g',salt_g=sodium/400)))
add('Champinjon','svamp',22,3,2,0.3,fiber=1)
add('Räkor','fisk',85,18,0,1)
add('Makrill','fisk',205,19,0,14,sat=3)
add('Keso 1,5 %','mejeri_latt',75,12,3,1.5)
add('Kvarg 0,2 %','mejeri_latt',60,11,4,0.2)
add('Yoghurt 0,5 %','mejeri_latt',40,4,5,0.5,sugar=5)
add('Fläskkotlett','flask',190,21,0,12,sat=4)
add('Falukorv','flask',260,11,5,22,sat=8,sodium=800)
add('Müsli','spannmal',360,10,60,8,sugar=12,fiber=9)
add('Grädde','mejeri',370,2,3,40,sat=25)
add('Fet yoghurt','mejeri',120,4,4,10,sat=6)
add('Godis','sotsaker',350,3,82,0,sugar=60)
add('Choklad','sotsaker',540,7,55,32,sugar=50,sat=19,fiber=3)
add('Chips','snacks',530,6,50,33,sat=3,fiber=4,sodium=600)
add('Kanelbulle','sotsaker',350,6,50,14,sugar=22,sat=6,fiber=2)
add('Majonnäs','sas_dressing',700,1,1,77,sat=6,sodium=500)
add('Proteinbar','snacks',380,35,25,15,sugar=3,sat=5,fiber=15)
add('Pizza','snabbmat',250,11,28,10,sugar=3,sat=4,fiber=2,sodium=600)
add('Hamburgare','snabbmat',240,13,25,10,sugar=5,sat=4,fiber=2,sodium=500)
add('Pommes frites','snabbmat',310,3,41,15,sugar=1,sat=2,fiber=4,sodium=250)

def score(n,cat):
 k=D(str(n['kcal']))*100/D(str(n['per_amount'])); fat=D(str(n.get('fat_g') or 0))*100/D(str(n['per_amount']))
 raw=sum(D(str(n.get(key) or 0))*D(w) for key,w in [('kcal','.03'),('protein_g','-.10'),('fiber_g','-.12'),('sugar_g','.04'),('added_sugar_g','.08'),('saturated_fat_g','.07'),('fat_g','.018'),('sodium_mg','.0008')])*100/D(str(n['per_amount']))
 if k<5:return D(0)
 if cat in ['gronsaker','svamp']:return D(0)
 bound=None
 if cat=='frukt':bound=('.3','1.5')
 elif cat in ['kycklingbrost','kalkonbrost','agg','baljvaxter','mejeri_latt']:bound=('.5','2.5')
 elif cat=='fisk':bound=('2.5','4.5') if fat>=8 else ('.5','2.5')
 elif cat=='potatis' or cat in ['pasta_ris','spannmal'] and k<180:bound=('2','4')
 elif cat in ['kott','flask']:bound=('4','8')
 elif cat in ['brod','spannmal']:bound=('6','10')
 elif cat=='mejeri':bound=('8','12') if fat>=8 else ('.5','2.5')
 elif cat in ['sotsaker','snacks']:bound=('14','20')
 elif cat=='fett_olja' or cat=='sas_dressing' and fat>=60:bound=('22','30')
 elif cat=='drycker':bound=('2','3')
 raw=max(raw,max(k*D('.025'), D(14) if D(str(n.get('protein_g') or 0))*100/D(str(n['per_amount']))>=20 else D(0)) if k>=350 else D('.1'),k*D('.036') if cat=='snabbmat' else D(0))
 if bound:raw=min(D(bound[1]),max(D(bound[0]),raw))
 return raw
for c in j['cases']:
 cat=c['category'];n=c['nutrition'];c['expected']=float(score(n,cat).quantize(D('.1'),rounding=ROUND_HALF_UP))
 if cat in ['gronsaker','svamp']:bounds=(0,0)
 elif cat=='frukt':bounds=(.3,1.5)
 elif cat in ['kycklingbrost','agg','baljvaxter','mejeri_latt']:bounds=(.5,2.5)
 elif cat=='fisk':bounds=(2.5,4.5) if n['fat_g']>=8 else (.5,2.5)
 elif cat=='potatis' or cat in ['pasta_ris','spannmal'] and n['kcal']*100/n['per_amount']<180:bounds=(2,4)
 elif cat in ['kott','flask']:bounds=(4,8)
 elif cat in ['brod','spannmal']:bounds=(6,10)
 elif cat=='mejeri':bounds=(8,12)
 elif cat in ['sotsaker','snacks']:bounds=(14,20)
 elif cat=='fett_olja' or cat=='sas_dressing':bounds=(22,30)
 elif cat=='drycker':bounds=(0,0) if n['kcal']<5 else (2,3)
 elif cat=='notter_fron':bounds=(14,20)
 elif c['name']=='Proteinbar':bounds=(9.5,20)
 else:bounds=(.1,30)
 c['range']=list(bounds)
j['description']='Syntetiska regressionsfall, inte källverifierad export. Separat Decimal-facit för 0016 inklusive godkända kategorier och produktintervall. Saknat tillsatt socker bidrar med 0.'
open(p,'w').write(json.dumps(j,ensure_ascii=False,indent=2)+'\n')
