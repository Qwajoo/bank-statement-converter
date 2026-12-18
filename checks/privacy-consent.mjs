import assert from 'node:assert/strict';
import {geoResponse, restrictedCountries} from '../backend/geo.mjs';
assert.equal(restrictedCountries.size,32);
for (const country of restrictedCountries) {
  const r = geoResponse({cf:{country}});
  assert.equal((await r.json()).requiresConsent,true);
  assert.match(r.headers.get('cache-control'),/private, no-store/);
  assert.equal(r.headers.get('cloudflare-cdn-cache-control'),'no-store');
}
for (const country of ['US','CA','CN','AU']) assert.equal((await geoResponse({cf:{country}}).json()).requiresConsent,false);
for (const country of [undefined,null,'XX','T1','ZZ','us','']) assert.deepEqual(await geoResponse({cf:{country}}).json(),{country:null,requiresConsent:true});
assert.equal((await geoResponse(new Request('https://example.test/api/geo?country=US',{headers:{'CF-IPCountry':'US'}})).json()).requiresConsent,true);
console.log('32 countries, unrestricted countries, unknown and spoofed geography: fail closed; private/no-store verified');
