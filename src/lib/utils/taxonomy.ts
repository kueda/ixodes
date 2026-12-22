import type { Identification, Observation, Taxon } from '$lib/types/inaturalist';

function lineage(taxon: Taxon): Taxon[] {
  return [...(taxon.ancestors ?? []), taxon];
}

/** The species something belongs to, or the taxon itself if it isn't below species */
export function speciesOf(taxon: Taxon): Taxon {
  return lineage(taxon).find(t => t.rank === 'species') ?? taxon;
}

/** Split two lineages into the part they share and the parts they don't, broadest first */
export function compareTaxa(mine: Taxon, theirs: Taxon): {
  shared: Taxon[];
  mine: Taxon[];
  theirs: Taxon[];
} {
  const myLineage = lineage(mine);
  const theirLineage = lineage(theirs);
  let split = 0;
  while (
    split < myLineage.length
    && split < theirLineage.length
    && myLineage[split].id === theirLineage[split].id
  ) split += 1;
  return {
    shared: myLineage.slice(0, split),
    mine: myLineage.slice(split),
    theirs: theirLineage.slice(split)
  };
}

/** Assumes the taxa conflict, i.e. that theirs is not the same as or more specific than mine */
export function describeDistance(myTaxon: Taxon, theirTaxon: Taxon): string {
  const { shared, mine, theirs } = compareTaxa(myTaxon, theirTaxon);
  if (theirs.length === 0) return 'Theirs is broader, but rules out yours';
  const common = shared.at(-1);
  const commonName = common?.preferred_common_name || common?.name;
  const parts = [];
  if (mine[0]?.rank === theirs[0].rank) parts.push(`You differ at ${theirs[0].rank}`);
  if (commonName) parts.push(parts.length > 0 ? `both in ${commonName}` : `Both in ${commonName}`);
  return parts.join(', ') || 'Nothing in common';
}

/**
 * Whether identifying an observation as this taxon would be less specific than what it already is.
 * If so we need to ask whether that's meant as a disagreement, as iNat does.
 */
export function isCoarserThanObservation(taxon: Taxon, observation: Observation): boolean {
  const forObservation = observation.preferences?.prefers_community_taxon;
  const forUser = observation.user?.preferences?.prefers_community_taxa;
  const optedOut = forObservation === false || (forUser === false && forObservation == null);
  const current = optedOut
    ? observation.community_taxon ?? observation.taxon
    : observation.taxon;
  return Boolean(
    current && current.id !== taxon.id && current.ancestor_ids?.includes(taxon.id)
  );
}

export function tallyIdentifications(identifications: Identification[]): {
  current: { taxon: Taxon; identifications: Identification[] }[];
  withdrawn: Identification[];
} {
  const byTaxon = new Map<number, { taxon: Taxon; identifications: Identification[] }>();
  for (const identification of identifications.filter(i => i.current)) {
    const { taxon } = identification;
    const group = byTaxon.get(taxon.id) ?? { taxon, identifications: [] };
    group.identifications.push(identification);
    byTaxon.set(taxon.id, group);
  }
  return {
    current: [...byTaxon.values()].sort(
      (a, b) => b.identifications.length - a.identifications.length
    ),
    withdrawn: identifications.filter(i => !i.current)
  };
}
