export type CapturedEmail = {
  id: number;
  receivedAt: string;
  mailFrom: string;
  rcptTo: string[];
  fromHeader: string;
  toHeader: string;
  subject: string;
  body: string;
  raw: string;
};

export declare function startSmtpCapture(opts?: {
  port?: number;
  expectedUser?: string;
  expectedPass?: string;
}): Promise<{
  host: string;
  port: number;
  messages: CapturedEmail[];
  clear: () => void;
  failNext: (count: number, code?: number) => void;
  setOutage: (down: boolean) => void;
  close: () => Promise<void>;
}>;
