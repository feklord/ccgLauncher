import type { CcgApi } from '../../shared/ipc';

declare global {
  interface Window {
    ccg: CcgApi;
  }
}

export {};
