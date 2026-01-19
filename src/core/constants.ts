// src/core/constants.ts
export const DEFAULT_CONFIG = {
  baseURL: '',
  timeout: 10000,
  retryAttempts: 3,
  retryBaseDelay: 300,
  enableOffline: true,
  enableCache: true,
  cacheFreshTime: 10000,
  cacheStaleTime: 30000,
  batchSize: 20,
  wsEndpoint: '',
  wsReconnectDelay: 5000,
  deviceId: `dev_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
};

export const PRIORITY_ORDER = {
  critical: 0,
  high: 1,
  normal: 2,
  low: 3
};

export const QUEUE_LIMIT = 200;
export const MAX_QUEUE_ATTEMPTS = 3;
export const CACHE_CLEANUP_INTERVAL = 300000; // 5 minutes
export const QUEUE_FLUSH_INTERVAL = 30000; // 30 seconds