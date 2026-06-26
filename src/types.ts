export interface Service {
  id: string;
  name: string;
  description: string;
  targetAudience: string;
  channels: string;
  requirementsAndSteps: string;
  estimatedTime: string;
  evidenceEmails: string[];
}

export interface CharterAnalysis {
  sectorInferredName: string;
  analysisSummary: string;
  services: Service[];
  emailsAnalyzed: number;
  queryUsed: string;
  date: string;
}

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}
