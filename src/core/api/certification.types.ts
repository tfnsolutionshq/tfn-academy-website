export interface ApiCertificationProgramme {
  name: string;
  slug: string;
}

export interface ApiCertification {
  id: string;
  name: string;
  programmes: ApiCertificationProgramme[];
}

export interface ApiCertificationListParams {
  programme?: string;
  page?: number;
  per_page?: number;
}
