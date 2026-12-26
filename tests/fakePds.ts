export const DID = 'did:plc:abcdefghijklmnopqrstuvwx';
export const HANDLE = 'alice.test';

type Json = Record<string, unknown>;
type SpaceRecord = { collection: string; rkey: string; value: Json };

/**
 * Just enough of a PDS to keep records in spaces. It responds the way the reference PDS (0.7.3)
 * does, including pretending that spaces that don't exist are empty.
 */
export class FakePds {
  did = DID;
  spaces = new Map<string, Map<string, SpaceRecord>>();
  signedIn = true;
  /** Older versions don't */
  supportsSpaces = true;
  /** The most records it will return at once */
  pageSize = 1000;
  calls: string[] = [];

  get records(): Json[] {
    return [...this.spaces.values()].flatMap(space => [...space.values()].map(r => r.value));
  }

  handle(nsid: string, params: URLSearchParams, body: Json = {}): { status: number; json: Json } {
    this.calls.push(nsid);
    const ok = (json: Json) => ({ status: 200, json });
    const fail = (status: number, error: string, message = error) => (
      { status, json: { error, message } }
    );
    // It tries to forward methods it doesn't have to another service, which needs permission
    const unknown = () => fail(
      403,
      'ScopeMissingError',
      `Missing required scope "rpc:${nsid}?aud=did:web:api.bsky.app%23bsky_appview"`
    );
    if (!this.signedIn) return fail(401, 'invalid_token');
    if (!this.supportsSpaces && nsid.startsWith('com.atproto.space.')) return unknown();

    const space = this.spaces.get(String(body.space ?? params.get('space')));
    const key = `${body.collection}/${body.rkey}`;
    switch (nsid) {
      case 'com.atproto.server.getSession':
        return ok({ did: this.did, handle: HANDLE });
      case 'com.atproto.space.createSpace': {
        const uri = `at:space/${this.did}/${body.spaceType}/${body.skey}`;
        if (this.spaces.has(uri)) return fail(400, 'SpaceAlreadyExists');
        this.spaces.set(uri, new Map());
        return ok({ space: uri });
      }
      case 'com.atproto.space.listSpaces':
        return ok({
          spaces: [...this.spaces.keys()]
            .filter(uri => uri.split('/')[2] === params.get('spaceType'))
            .map(uri => ({ space: uri }))
        });
      case 'com.atproto.space.listRecords': {
        const all = [...(space?.values() ?? [])]
          .filter(record => record.collection === params.get('collection'));
        const start = Number(params.get('cursor') ?? 0);
        const end = start + Math.min(this.pageSize, Number(params.get('limit') ?? 50));
        return ok({
          records: all.slice(start, end), ...(end < all.length && { cursor: String(end) })
        });
      }
      case 'com.atproto.space.putRecord':
        if (!space) return fail(400, 'SpaceNotFound');
        space.set(key, {
          collection: String(body.collection), rkey: String(body.rkey), value: body.record as Json
        });
        return ok({ uri: `${body.space}/${this.did}/${key}`, cid: 'cid' });
      case 'com.atproto.space.deleteRecord':
        if (!space) return fail(400, 'SpaceNotFound');
        space.delete(key);
        return ok({});
      default:
        return unknown();
    }
  }
}
