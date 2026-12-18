export async function packSchema(env) {
  return !!await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='bsc_pack_allocations'").first();
}
export async function packBalance(env,user) {
  if (!await packSchema(env)) return null;
  const rows=await env.DB.prepare("SELECT pack_id,created_at,expires_at,remaining FROM bsc_pack_balances WHERE user_id=? AND status='active' AND julianday(expires_at)>julianday(?) ORDER BY expires_at,created_at,pack_id").bind(user.user_id,new Date().toISOString()).all();
  return rows.results;
}
export async function reservePacks(env,user,row) {
  // The insert and FEFO allocation trigger are one SQLite statement/transaction.
  const r=await env.DB.prepare("INSERT INTO bsc_reservations(id,user_id,action,idempotency_key,pages,status,period_start,expires_at) SELECT ?,?,?,?,?,'reserved','packs:v1',? WHERE (SELECT COALESCE(SUM(remaining),0) FROM bsc_pack_balances WHERE user_id=? AND status='active' AND julianday(expires_at)>julianday(?))>=? ON CONFLICT(user_id,idempotency_key) DO NOTHING").bind(row.id,user.user_id,row.action,row.idempotency_key,row.pages,row.expires_at,user.user_id,new Date().toISOString(),row.pages).run();
  return r.meta.changes>0;
}
export async function finishPacks(env,user,row,status,pages) {
  const now=new Date().toISOString();
  const guard="id=? AND user_id=? AND status='reserved'";
  if(status==='committed') {
    const valid=await env.DB.prepare("SELECT COUNT(*) n FROM bsc_pack_allocations a JOIN bsc_subscriptions s ON s.id=a.pack_id WHERE a.reservation_id=? AND (s.status<>'active' OR julianday(s.period_end)<=julianday(?))").bind(row.id,now).first();
    if(valid.n || Date.parse(row.expires_at)<=Date.now()) return false;
  }
  const statements=[];
  if(status==='committed') statements.push(env.DB.prepare(`UPDATE bsc_pack_allocations SET committed_pages=MAX(0,MIN(pages,?-(SELECT COALESCE(SUM(b.pages),0) FROM bsc_pack_allocations b WHERE b.reservation_id=bsc_pack_allocations.reservation_id AND b.position<bsc_pack_allocations.position))) WHERE reservation_id=? AND EXISTS(SELECT 1 FROM bsc_reservations WHERE ${guard} AND julianday(expires_at)>julianday(?) AND NOT EXISTS(SELECT 1 FROM bsc_pack_allocations a JOIN bsc_subscriptions s ON s.id=a.pack_id WHERE a.reservation_id=? AND (s.status<>'active' OR julianday(s.period_end)<=julianday(?))))`).bind(pages,row.id,row.id,user.user_id,now,row.id,now));
  statements.push(env.DB.prepare(`UPDATE bsc_reservations SET status=?,pages=? WHERE ${guard}${status==='committed' ? " AND julianday(expires_at)>julianday(?) AND NOT EXISTS(SELECT 1 FROM bsc_pack_allocations a JOIN bsc_subscriptions s ON s.id=a.pack_id WHERE a.reservation_id=? AND (s.status<>'active' OR julianday(s.period_end)<=julianday(?)))" : ""}`).bind(status,pages,row.id,user.user_id,...(status==='committed'?[now,row.id,now]:[])));
  await env.DB.batch(statements);
  const after=await env.DB.prepare('SELECT status FROM bsc_reservations WHERE id=? AND user_id=?').bind(row.id,user.user_id).first();
  return after?.status===status;
}
