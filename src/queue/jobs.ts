// Nomes de jobs — usar sempre estas constantes, nunca strings soltas
export const JOB_NAMES = {
  ECHO: "echo",
  // Adicionar aqui os futuros: SEARCH_EBAY, SEARCH_AMAZON, etc.
} as const;

export type JobName = (typeof JOB_NAMES)[keyof typeof JOB_NAMES];

// -------- Echo job (só para desenvolvimento / smoke tests) --------
export interface EchoPayload {
  message: string;
  delayMs?: number; // simula processamento
}

export interface EchoResult {
  echoed: string;
  processedAt: string;
  durationMs: number;
}

// União de todos os payloads (útil para tipagem estrita)
export type AnyJobPayload = EchoPayload;
