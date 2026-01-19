// src/core/storage.ts
import { StorageMethods, PlatformType } from './types';

// Declare AsyncStorage for TypeScript
declare global {
  // React Native AsyncStorage
  const AsyncStorage: {
    getItem: (key: string) => Promise<string | null>;
    setItem: (key: string, value: string) => Promise<void>;
    removeItem: (key: string) => Promise<void>;
    flushGetRequests?: () => void;
  } | undefined;
}

export class StorageManager {
  static createStorage(platform: PlatformType): StorageMethods {
    if (platform === 'web') {
      return StorageManager.createWebStorage();
    }

    if (platform === 'mobile') {
      return StorageManager.createMobileStorage();
    }

    return StorageManager.createMemoryStorage();
  }

  private static createWebStorage(): StorageMethods {
    return {
      get: async (key: string): Promise<any> => {
        try {
          const val = localStorage.getItem(key);
          return val ? JSON.parse(val) : null;
        } catch { return null; }
      },
      set: async (key: string, val: any): Promise<void> => {
        try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
      },
      remove: async (key: string): Promise<void> => {
        try { localStorage.removeItem(key); } catch {}
      }
    };
  }

  private static createMobileStorage(): StorageMethods {
    return {
      get: async (key: string): Promise<any> => {
        try {
          // Check if AsyncStorage is available (React Native)
          if (typeof AsyncStorage !== 'undefined' && AsyncStorage) {
            const val = await AsyncStorage.getItem(key);
            return val ? JSON.parse(val) : null;
          }
          return null;
        } catch { return null; }
      },
      set: async (key: string, val: any): Promise<void> => {
        try {
          if (typeof AsyncStorage !== 'undefined' && AsyncStorage) {
            await AsyncStorage.setItem(key, JSON.stringify(val));
          }
        } catch {}
      },
      remove: async (key: string): Promise<void> => {
        try {
          if (typeof AsyncStorage !== 'undefined' && AsyncStorage) {
            await AsyncStorage.removeItem(key);
          }
        } catch {}
      }
    };
  }

  private static createMemoryStorage(): StorageMethods {
    const memory: {[key: string]: any} = {};
    return {
      get: async (key: string): Promise<any> => memory[key] || null,
      set: async (key: string, val: any): Promise<void> => { memory[key] = val; },
      remove: async (key: string): Promise<void> => { delete memory[key]; }
    };
  }
}