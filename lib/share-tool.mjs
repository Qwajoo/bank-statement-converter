export const toolUrl = 'https://bankstatementconverteronline.com/';
export async function copyToolLink(nav = navigator, doc = document) {
  try { if (nav.clipboard?.writeText) { await nav.clipboard.writeText(toolUrl); return 'copied'; } } catch {}
  const previous = doc.activeElement;
  const field = doc.createElement('textarea');
  field.value = toolUrl;
  field.style.cssText = 'position:fixed;left:-9999px;top:0';
  doc.body.append(field);
  try { field.select(); if (doc.execCommand?.('copy')) return 'copied'; } catch {}
  finally { field.remove(); previous?.focus?.(); }
  try { if (nav.share) { await nav.share({url:toolUrl}); return 'shared'; } } catch {}
  return 'failed';
}
