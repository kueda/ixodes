declare module 'inaturalistjs' {
  import type {
    Taxon,
    Place,
    Project,
    User,
    Observation,
    SearchResult,
    SourceType,
    ApiResponse
  } from './inaturalist';

  interface ObservationSearchParams {
    id?: number | string;
    id_above?: number;
    id_below?: number;
    order?: string;
    order_by?: string;
    page?: number;
    per_page?: number;
    place_id?: number | string;
    quality_grade?: string;
    taxon_id?: number | string;
    user_id?: number | string;
    verifiable?: boolean;
    // Observed date parameters
    observed_on?: string;
    hour?: number;
    day?: number;
    month?: number;
    year?: number;
    d1?: string;
    d2?: string;
    // Created date parameters
    created_on?: string;
    created_day?: number;
    created_month?: number;
    created_year?: number;
    created_d1?: string;
    created_d2?: string;
  }

  interface SearchParams {
    q: string;
    sources: SourceType;
    per_page?: number;
  }

  const inatjs: {
    search: (params: SearchParams) => Promise<ApiResponse<SearchResult>>;
    taxa: {
      fetch: (id: number | string) => Promise<ApiResponse<Taxon>>;
    };
    places: {
      fetch: (id: number | string) => Promise<ApiResponse<Place>>;
    };
    projects: {
      fetch: (id: number | string) => Promise<ApiResponse<Project>>;
    };
    users: {
      fetch: (id: number | string) => Promise<ApiResponse<User>>;
    };
    identifications: {
      identifiers: (params: {
        user_id?: number;
        taxon_id?: number;
        own_observation?: boolean;
      }) => Promise<ApiResponse<{ user_id: number; count: number }>>;
    };
    observations: {
      search: (params: ObservationSearchParams) => Promise<ApiResponse<Observation>>;
      fetch: (
        ids: string | number | (string | number)[],
        params?: ObservationSearchParams
      ) => Promise<ApiResponse<Observation>>;
    };
  };

  export default inatjs;
}
