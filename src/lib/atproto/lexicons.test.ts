import {
  LexiconIterableIndexer,
  LexiconSchemaBuilder,
  lexiconDocumentSchema
} from '@atproto/lex-document';
import { describe, expect, it } from 'vitest';
import { DID, FakePds } from '../../../tests/fakePds';
import savedSearch from '../../../lexicons/net/kueda/ixodes/savedSearch.json';
import savedSearches from '../../../lexicons/net/kueda/ixodes/savedSearches.json';
import { COLLECTION, SPACE_TYPE } from './metadata';
import { createSpace, putSearch } from './savedSearchSpace';

describe('the lexicons', () => {
  it('are valid and describe what we ask for access to', () => {
    const record = lexiconDocumentSchema.parse(savedSearch);
    expect(record.id).toBe(COLLECTION);
    expect(record.defs.main).toMatchObject({ type: 'record' });
    const space = lexiconDocumentSchema.parse(savedSearches);
    expect(space.id).toBe(SPACE_TYPE);
    expect(space.defs.main).toMatchObject({
      type: 'space', key: 'literal:self', collections: [COLLECTION]
    });
  });

  it('match the records we write', async () => {
    const pds = new FakePds();
    const agent = {
      did: DID,
      fetchHandler: async (path: string, init?: RequestInit) => {
        const { status, json } = pds.handle(
          path.replace('/xrpc/', ''), new URLSearchParams(), JSON.parse(String(init?.body))
        );
        return Response.json(json, { status });
      }
    };
    await createSpace(agent);
    await putSearch(agent, { name: 'Ducks & "geese" 🦆', query: 'taxon_id=6912' });

    const schema = await LexiconSchemaBuilder.build(
      new LexiconIterableIndexer([lexiconDocumentSchema.parse(savedSearch)]), `${COLLECTION}#main`
    );
    const [record] = pds.records;
    expect(schema.safeParse(record)).toMatchObject({ success: true });
    // Lexicons allow unknown fields, so check that it describes all of them
    expect(Object.keys(record).filter(key => key !== '$type').sort())
      .toEqual(Object.keys(savedSearch.defs.main.record.properties).sort());
  });
});
