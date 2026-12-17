export function offerForAction(action, yearly) {
  return action.includes('200-page') ? 'pack_200_once_v2' : action.includes('Plus') ? (yearly ? 'plus_yearly_v2' : 'plus_monthly_v3') : action.includes('Studio') ? (yearly ? 'studio_yearly_v2' : 'studio_monthly_v2') : '';
}
export function accountAction(user, offer, path) {
  if (user) return {kind: offer ? 'checkout' : 'account'};
  const target = new URL(path, 'https://bankstatementconverteronline.com');
  if (offer) target.searchParams.set('checkout_offer', offer);
  else target.searchParams.set('account', '1');
  return {kind:'google',href:'/api/auth/google/start?returnTo='+encodeURIComponent(target.pathname+target.search)};
}
export function freeAllowance(stored, limit, day) {
  return Math.max(0, limit - (stored?.day === day && Number.isFinite(stored.pages) ? stored.pages : 0));
}
export function planLabel(data, free) {
  if (!data || data.plan === 'free') return `Free · ${free} pages remaining today`;
  const name = {plus:'Plus',studio:'Studio',pack_200:'200-page pack'}[data.plan] || data.plan;
  return `${name} · ${Number.isFinite(data.remaining) ? data.remaining+' pages remaining' : 'Remaining pages unavailable'}`;
}
