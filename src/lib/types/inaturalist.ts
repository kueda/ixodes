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
  is_active?: boolean;
  observations_count?: number;
}

export interface Place {
  id: number;
  name: string;
  display_name: string;
  place_type: number;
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
}

export interface Identification {
  id: number;
  body?: string;
  taxon: Taxon;
  user: User;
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
