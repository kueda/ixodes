declare module 'inaturalistjs' {
  import type {
    Taxon,
    Place,
    Project,
    User,
    Observation,
    SearchResult,
    ApiResponse
  } from './inaturalist';

  const inatjs: {
    search: (params: Record<string, unknown>) => Promise<ApiResponse<SearchResult>>;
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
    observations: {
      search: (params: Record<string, unknown>) => Promise<ApiResponse<Observation>>;
    };
  };

  export default inatjs;
}
