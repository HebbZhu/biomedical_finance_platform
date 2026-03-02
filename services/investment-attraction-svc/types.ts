export interface ProfileCriteria {
  industries?: string[];
  regions?: string[];
  financingStages?: string[];
  minEmployees?: number;
  maxEmployees?: number;
  keywords?: string[];
}

export interface CreateProfileInput {
  name: string;
  criteria: ProfileCriteria;
  weights?: Record<string, number>;
}

export interface ScreeningInput {
  profileId: string;
  limit?: number;
}

export interface CreateProjectInput {
  name: string;
  companyId: string;
  profileId: string;
  managerId: string;
  status?: "potential" | "contacting" | "negotiating" | "won" | "lost";
  notes?: Record<string, unknown>;
}
