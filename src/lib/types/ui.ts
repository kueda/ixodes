// UI-related type definitions

import type { Taxon, Place, Project, User } from './inaturalist';

export type ComboboxItem = {
  value: string;
  label: string;
  item: Taxon | Place | Project | User;
};
