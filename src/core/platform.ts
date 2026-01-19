// src/core/platform.ts
import { PlatformType } from './types';

export class PlatformDetector {
  static detect(): PlatformType {
    // 1. First check if window is undefined (IoT)
    if (typeof window === 'undefined') {
      return 'iot';
    }
    
    // 2. Then check for ReactNative (mobile)
    if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
      return 'mobile';
    }
    
    // 3. Otherwise it's web
    return 'web';
  }

  static isWeb(): boolean {
    return this.detect() === 'web';
  }

  static isMobile(): boolean {
    return this.detect() === 'mobile';
  }

  static isIoT(): boolean {
    return this.detect() === 'iot';
  }

  static isReactNative(): boolean {
    return typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
  }

  static hasWindow(): boolean {
    return typeof window !== 'undefined';
  }

  static hasLocalStorage(): boolean {
    return this.hasWindow() && typeof localStorage !== 'undefined';
  }

  static hasWebSocket(): boolean {
    return this.hasWindow() && typeof WebSocket !== 'undefined';
  }

  static hasFetch(): boolean {
    return typeof fetch !== 'undefined';
  }
}