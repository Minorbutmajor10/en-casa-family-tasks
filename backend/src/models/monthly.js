// Solo recibe alias de SQL internos. El último día reúne los días que faltan en meses cortos.
export function monthlyMatch(plan, date) {
  const bits = "(" + plan + ".month_mask >> (DAY(" + date + ")-1))";
  return `IF(${plan}.month_mask IS NULL,
 DAY(${date})=LEAST(${plan}.month_day,DAY(LAST_DAY(${date}))),
 MOD(PERIOD_DIFF(EXTRACT(YEAR_MONTH FROM ${date}),EXTRACT(YEAR_MONTH FROM ${plan}.month_anchor)),${plan}.cycle_months)=0
 AND IF(${date}=LAST_DAY(${date}),${bits}>0,(${bits} & 1)=1))`;
}
