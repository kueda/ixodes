// Type definitions for iNaturalist API responses

export interface Taxon {
  id: number;
  name: string;
  rank: string;
  rank_level: number;
  iconic_taxon_name?: string;
  preferred_common_name?: string;
  default_photo?: {
    square_url: string;
    medium_url: string;
    url: string;
  };
  ancestor_ids?: number[];
  ancestors?: Taxon[];
  is_active?: boolean;
  observations_count?: number;
}

export interface Place {
  id: number;
  name: string;
  display_name: string;
  place_type: number | null;
  bbox_area?: number;
  location?: string;
}

export interface Project {
  id: number;
  title: string;
  description?: string;
  icon?: string;
  header_image_url?: string;
  project_type?: string;
}

export interface User {
  id: number;
  login: string;
  name?: string;
  icon?: string;
  icon_url?: string;
  preferences?: { prefers_community_taxa?: boolean | null };
}

export interface Photo {
  id: number;
  url: string;
  square_url: string;
  medium_url: string;
  large_url?: string;
  original_url?: string;
  attribution?: string;
  license_code?: string;
}

export interface Observation {
  id: number;
  species_guess?: string;
  taxon?: Taxon;
  user?: User;
  place_guess?: string;
  location?: string;
  latitude?: number;
  longitude?: number;
  positional_accuracy?: number;
  observed_on?: string;
  observed_on_string?: string;
  time_observed_at?: string;
  created_at: string;
  updated_at: string;
  quality_grade?: string;
  license?: string;
  uri?: string;
  photos?: Photo[];
  num_identification_agreements?: number;
  num_identification_disagreements?: number;
  captive?: boolean;
  obscured?: boolean;
  geoprivacy?: string;
  description?: string;
  community_taxon_id?: number;
  community_taxon?: Taxon;
  preferences?: { prefers_community_taxon?: boolean | null };
  comments?: Comment[];
  faves?: Fave[];
  identifications?: Identification[];
}

export interface Comment {
  id: number;
  body?: string;
  user?: User;
  created_at?: string;
}

export interface Fave {
  id: number;
  user?: User;
}

// A notification, as returned by /users/new_updates.json in the Rails app
export interface UpdateAction {
  id: number;
  resource_type: string;
  resource_id: number | string;
  resource_owner_id?: number | string | null;
  notifier_type: string;
  notifier_id: number | string;
  notification: string;
  created_at: string;
}

export interface Identification {
  id: number;
  body?: string;
  taxon: Taxon;
  user: User;
  created_at?: string;
  current?: boolean;
  category?: 'improving' | 'supporting' | 'leading' | 'maverick' | null;
  // Whether this disagreed with the observation's taxon when it was added, which is not
  // necessarily the same as disagreeing with any particular person's identification
  disagreement?: boolean | null;
  previous_observation_taxon?: Taxon;
}

export interface SearchResult {
  taxon?: Taxon;
  place?: Place;
  project?: Project;
  user?: User;
  record?: Place | Project | User | Taxon;
  type?: string;
  matches?: string[];
  score?: number;
}

export interface ApiResponse<T> {
  total_results: number;
  page: number;
  per_page: number;
  results: T[];
}

export type SourceType = 'taxa' | 'places' | 'projects' | 'users';

export interface UnreadUpdates {
  updates: UpdateAction[];
  // Whether there may be more unread updates than we could load
  atLimit: boolean;
}
