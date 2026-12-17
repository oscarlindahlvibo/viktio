// Product acceptance intervals for seed/golden reporting. Unknown/mixed foods have no approved interval.
export function productRange(food) {
  const cat=food.category, name=food.name.toLocaleLowerCase('sv-SE');
  const n=food.nutrition, kcal=n.kcal*100/n.per_amount, fat=n.fat_g*100/n.per_amount;
  if(kcal<5) return [0,0];
  if(['gronsaker','svamp'].includes(cat) && !/(potatis|avokado|avocado|oliv)/.test(name)) return [0,0];
  if(cat==='frukt') return [.3,1.5];
  if(['kycklingbrost','kalkonbrost','agg','baljvaxter','mejeri_latt'].includes(cat)) { const k=kcal>=250?kcal/120:1; return [.5*k,2.5*k]; }
  if(cat==='fisk') return fat>=8?[2.5,4.5]:[.5,2.5];
  if(cat==='potatis' || ['pasta_ris','spannmal'].includes(cat)&&kcal<180 || cat==='gronsaker'&&name.includes('potatis')) return [2,4];
  if(['kott','flask'].includes(cat)) return [4,8];
  if(['brod','spannmal'].includes(cat)) return [6,10];
  if(cat==='mejeri') return fat>=60?[22,30]:fat>=8?[8,12]:[.5,2.5];
  if(['sotsaker','snacks'].includes(cat)) return [14,20];
  if(cat==='fett_olja'||cat==='sas_dressing'&&fat>=60) return [22,30];
  if(cat==='drycker') return [2,3];
  if(cat==='notter_fron') return [14,20];
  return null;
}
