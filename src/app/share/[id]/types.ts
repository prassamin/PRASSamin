export interface ShareApiResponse {
  id: string;
  encryptedData: string;
  burnAfterRead: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export type ShareMeta = Omit<ShareApiResponse, "encryptedData">;
