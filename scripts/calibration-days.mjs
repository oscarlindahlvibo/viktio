// Reproducible synthetic examples using only golden foods. Weights below define 1800-kcal templates;
// all weights scale together to exactly the requested energy, without a hidden calorie filler.
export const DAY_TEMPLATES = {
  Balanserad: [
    ['Frukost','Havregryn',45],['Frukost','Mjölk 1,5 %',200],['Frukost','Blåbär',75],
    ['Lunch','Kycklingbröst',130],['Lunch','Ris kokt',180],['Lunch','Broccoli',150],['Lunch','Rapsolja',10],
    ['Middag','Lax',120],['Middag','Potatis kokt',250],['Middag','Morot',100],['Middag','Rapsolja',10],
    ['Mellanmål','Fullkornsbröd',70],['Mellanmål','Hårdost',20],['Mellanmål','Äpple',150],
  ],
  Proteinrik: [
    ['Frukost','Ägg',100],['Frukost','Fullkornsbröd',80],['Frukost','Kvarg',150],
    ['Lunch','Kycklingbröst',180],['Lunch','Ris kokt',200],['Lunch','Broccoli',150],['Lunch','Rapsolja',10],
    ['Middag','Lax',150],['Middag','Potatis kokt',250],['Middag','Rapsolja',10],
    ['Mellanmål','Keso 1,5 %',150],['Mellanmål','Banan',120],['Mellanmål','Mandlar',20],
  ],
  Vegetarisk: [
    ['Frukost','Havregryn',55],['Frukost','Mjölk 1,5 %',200],['Frukost','Banan',100],
    ['Lunch','Linser kokta',180],['Lunch','Ris kokt',180],['Lunch','Tomat',150],['Lunch','Rapsolja',10],
    ['Middag','Kikärtor kokta',180],['Middag','Potatis kokt',180],['Middag','Broccoli',150],['Middag','Rapsolja',10],
    ['Mellanmål','Fullkornsbröd',60],['Mellanmål','Hårdost',25],['Mellanmål','Äpple',150],
  ],
  Snabbmat: [['Frukost','Fullkornsbröd',80],['Frukost','Hårdost',25],['Lunch','Pizza',300],
    ['Middag','Hamburgare',200],['Middag','Pommes frites',150],['Mellanmål','Läsk',330]],
  Sötsaker: [['Frukost','Kanelbulle',90],['Lunch','Fullkornsbröd',100],['Lunch','Hårdost',30],
    ['Middag','Pizza',250],['Mellanmål','Choklad',60],['Mellanmål','Godis',70],['Mellanmål','Läsk',330]],
};
export function calibrationDays(foods) {
  const days=[];
  for(const [name,template] of Object.entries(DAY_TEMPLATES)) {
    const entries=template.map(([meal,name,grams])=>{
      const food=foods.find(f=>f.name===name && f.golden);
      if(!food || food.v2==null) throw new Error(`Saknar golden-underlag: ${name}`);
      return {meal,food,grams};
    });
    const energy=entries.reduce((s,e)=>s+e.grams*e.food.nutrition.kcal/e.food.nutrition.per_amount,0);
    for(const kcal of [1500,1800,2200]) {
      const rows=entries.map(e=>({...e,grams:e.grams*kcal/energy}));
      const points=rows.reduce((s,e)=>s+Math.round((e.food.rawV2??e.food.v2)*e.grams/100*10+1e-9)/10,0);
      const budget=Math.round(kcal*.027);
      days.push({name,kcal,points,budget,percent:points/budget*100,rows});
    }
  }
  return days;
}
