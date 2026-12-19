// HTTP chat uses the existing 12 MiB JSON budget. Model context and file limits are independent.
export const CHAT_TEXT_LIMIT = 1_000_000;
export const CHAT_TEXT_ERROR = 'Wiadomość przekracza limit 1 000 000 znaków.';
export const GENERATION_TIMEOUT_MS = 15 * 60_000;
export const OPENAI_TEXT_OUTPUT_TOKENS = 128_000;
