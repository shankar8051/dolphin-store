// src/core/config.ts
import { DolphinConfig } from './types';
import { DEFAULT_CONFIG } from './constants';

export class ConfigManager {
  static validateConfig(userConfig: DolphinConfig): DolphinConfig {
    const errors: string[] = [];
    
    if (!userConfig.baseURL && !userConfig.wsEndpoint) {
      errors.push('Either baseURL or wsEndpoint must be provided');
    }
    
    if (userConfig.timeout && (typeof userConfig.timeout !== 'number' || userConfig.timeout < 100)) {
      errors.push('timeout must be a number >= 100ms');
    }
    
    if (userConfig.retryAttempts && (userConfig.retryAttempts < 0 || userConfig.retryAttempts > 5)) {
      errors.push('retryAttempts must be between 0 and 5');
    }
    
    if (errors.length > 0) {
      throw new Error(`Invalid configuration:\n${errors.join('\n')}`);
    }
    
    return userConfig;
  }

  static createConfig(userConfig: DolphinConfig): DolphinConfig {
    const validated = this.validateConfig(userConfig);
    return { ...DEFAULT_CONFIG, ...validated };
  }
}