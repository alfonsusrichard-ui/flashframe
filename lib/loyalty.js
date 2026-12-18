export function normalizeRules(v) {
  const step = Number(v?.step ?? 10000), value = Number(v?.value ?? 100);
  if (!Number.isSafeInteger(step) || step < 1000 || step > 100000000 || !Number.isSafeInteger(value) || value < 1 || value > step / 10) throw new Error('Aturan poin tidak valid (nilai maksimal 10% dari nominal per poin).');
  return {step,value};
}
export async function rules(db) {
  const [r] = await db`select value from settings where key='loyalty'`;
  return normalizeRules(r?.value);
}
export async function summary(db, uid) {
  const [r] = await db`select coalesce(sum(case when loyalty_eligible and status in ('paid','done') then floor(greatest(amount-coalesce(unique_code,0),0)::numeric/earn_step) else 0 end - case when loyalty_eligible and status not in ('failed','expired','cancelled') then points_used else 0 end),0)::int as points, coalesce(sum(case when loyalty_eligible and status in ('paid','done') then greatest(amount-coalesce(unique_code,0),0) else 0 end),0)::bigint as spent from orders where user_id=${uid}`;
  const spent = Number(r.spent);
  return {points:Math.max(0,r.points),spent,level:spent>=1000000?'Platinum':spent>=250000?'Gold':'Silver'};
}
export async function balance(db, uid) { return (await summary(db,uid)).points; }
