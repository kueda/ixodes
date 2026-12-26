import type { OAuthClientMetadataInput } from '@atproto/oauth-client-browser';

/** Where this is deployed. PDSes get the metadata from here, so it can't vary. */
const SITE_URL = 'https://ixodes.kueda.net';

export const CALLBACK_PATH = '/auth/atproto/callback';

// These are described in /lexicons, and changing them would leave existing searches behind
export const SPACE_TYPE = 'net.kueda.ixodes.savedSearches';
export const COLLECTION = 'net.kueda.ixodes.savedSearch';

// Naming the collection means the PDS doesn't have to look up a published lexicon for the space
// type to find out what goes in it
const SCOPE = `atproto space:${SPACE_TYPE}?collection=${COLLECTION}&manage=create`;

export const clientMetadata: OAuthClientMetadataInput = {
  client_id: `${SITE_URL}/oauth-client-metadata.json`,
  client_name: 'Ixodes',
  client_uri: SITE_URL,
  redirect_uris: [`${SITE_URL}${CALLBACK_PATH}`],
  scope: SCOPE,
  grant_types: ['authorization_code', 'refresh_token'],
  response_types: ['code'],
  token_endpoint_auth_method: 'none',
  application_type: 'web',
  dpop_bound_access_tokens: true
};

/** During development the ID says everything, because PDSes can't get metadata from here */
export function loopbackClientId(origin: string): `http://localhost?${string}` {
  const params = new URLSearchParams({ redirect_uri: `${origin}${CALLBACK_PATH}`, scope: SCOPE });
  return `http://localhost?${params}`;
}
