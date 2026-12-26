import { describe, expect, it } from 'vitest';
import { GET } from '../../routes/oauth-client-metadata.json/+server';
import { loopbackClientId } from './metadata';

describe('the client metadata', () => {
  it('describes a public client at the URL it is served from', async () => {
    const metadata = await (GET as () => Response)().json();
    expect(metadata.client_id).toBe('https://ixodes.kueda.net/oauth-client-metadata.json');
    expect(metadata.redirect_uris).toEqual(['https://ixodes.kueda.net/auth/atproto/callback']);
    expect(metadata.token_endpoint_auth_method).toBe('none');
    expect(metadata.dpop_bound_access_tokens).toBe(true);
  });

  it('only asks for access to saved searches', async () => {
    const { scope } = await (GET as () => Response)().json();
    // Without the collection, the PDS would need to look up a published lexicon for the space type
    expect(scope).toBe('atproto space:net.kueda.ixodes.savedSearches'
      + '?collection=net.kueda.ixodes.savedSearch&manage=create');
    expect(new URL(loopbackClientId('http://127.0.0.1:5173')).searchParams.get('scope'))
      .toBe(scope);
  });
});
