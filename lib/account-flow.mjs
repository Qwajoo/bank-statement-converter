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
