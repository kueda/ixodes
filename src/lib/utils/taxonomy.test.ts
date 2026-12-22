import { describe, expect, it } from 'vitest';
import type { Identification, Observation, Taxon } from '$lib/types/inaturalist';
import {
  compareTaxa,
  describeDistance,
  isCoarserThanObservation,
  speciesOf,
  tallyIdentifications
} from './taxonomy';

function taxon(id: number, name: string, rank: string, ancestors: Taxon[] = []): Taxon {
  return {
    id, name, rank, rank_level: 10, ancestors, ancestor_ids: [...ancestors.map(a => a.id), id]
  };
}
const animals = taxon(1, 'Animalia', 'kingdom');
const ducks = taxon(2, 'Anatidae', 'family', [animals]);
const anas = taxon(3, 'Anas', 'genus', [animals, ducks]);
const mallard = taxon(4, 'Anas platyrhynchos', 'species', [animals, ducks, anas]);
const mareca = taxon(5, 'Mareca', 'genus', [animals, ducks]);
const gadwall = taxon(6, 'Mareca strepera', 'species', [animals, ducks, mareca]);
const oak = taxon(8, 'Quercus', 'genus', [taxon(7, 'Plantae', 'kingdom')]);

describe('compareTaxa', () => {
  it('splits lineages where they diverge', () => {
    const { shared, mine, theirs } = compareTaxa(mallard, gadwall);
    expect(shared.map(t => t.name)).toEqual(['Animalia', 'Anatidae']);
    expect(mine.map(t => t.name)).toEqual(['Anas', 'Anas platyrhynchos']);
    expect(theirs.map(t => t.name)).toEqual(['Mareca', 'Mareca strepera']);
  });
});

describe('speciesOf', () => {
  it('rolls subspecies up to species and leaves everything else alone', () => {
    const ssp = taxon(10, 'Anas platyrhynchos diazi', 'subspecies', [animals, ducks, anas, mallard]);
    expect(speciesOf(ssp)).toBe(mallard);
    expect(speciesOf(mallard)).toBe(mallard);
    expect(speciesOf(anas)).toBe(anas);
  });
});

describe('describeDistance', () => {
  it('names the rank where they split and what they share', () => {
    expect(describeDistance(mallard, gadwall)).toBe('You differ at genus, both in Anatidae');
  });

  it('handles taxa with nothing in common', () => {
    expect(describeDistance(mallard, oak)).toBe('You differ at kingdom');
  });

  it('handles an ID that is broader than mine', () => {
    expect(describeDistance(mallard, ducks)).toBe('Theirs is broader, but rules out yours');
  });

  it('does not name a rank when the lineages split at different ranks', () => {
    const tribe = taxon(9, 'Anatini', 'tribe', [animals, ducks]);
    expect(describeDistance(mallard, tribe)).toBe('Both in Anatidae');
  });
});

describe('isCoarserThanObservation', () => {
  const obs = { taxon: mallard, community_taxon: gadwall } as Observation;

  it('is true only for ancestors of the observation taxon', () => {
    expect(isCoarserThanObservation(anas, obs)).toBe(true);
    expect(isCoarserThanObservation(mallard, obs)).toBe(false);
    expect(isCoarserThanObservation(mareca, obs)).toBe(false);
    expect(isCoarserThanObservation(anas, {} as Observation)).toBe(false);
  });

  it('uses the community taxon if the observer opted out of it', () => {
    const optedOut = { ...obs, preferences: { prefers_community_taxon: false } };
    expect(isCoarserThanObservation(mareca, optedOut)).toBe(true);
    expect(isCoarserThanObservation(anas, optedOut)).toBe(false);
    const byDefault = {
      ...obs,
      preferences: { prefers_community_taxon: null },
      user: { id: 1, login: 'a', preferences: { prefers_community_taxa: false } }
    };
    expect(isCoarserThanObservation(mareca, byDefault)).toBe(true);
  });
});

describe('tallyIdentifications', () => {
  it('groups current IDs by taxon, most popular first, with withdrawn ones apart', () => {
    const id = (n: number, t: Taxon, current = true) => (
      { id: n, taxon: t, current, user: { id: n, login: `u${n}` } } as Identification
    );
    const { current, withdrawn } = tallyIdentifications([
      id(1, mallard), id(2, gadwall), id(3, gadwall), id(4, oak, false)
    ]);
    expect(current.map(g => [g.taxon.id, g.identifications.length])).toEqual([[6, 2], [4, 1]]);
    expect(withdrawn.map(i => i.id)).toEqual([4]);
  });
});
