// src/core/auth.ts
import { StorageMethods } from './types';

export class AuthManager {
  private state: any;
  private storage: StorageMethods;
  private socket: any;
  private requestHandler?: (options: any) => Promise<any>;

  constructor(state: any, storage: StorageMethods, socket: any) {
    this.state = state;
    this.storage = storage;
    this.socket = socket;
  }

  // Set request handler for refresh
  setRequestHandler(handler: (options: any) => Promise<any>): void {
    this.requestHandler = handler;
  }

  async set(token: string, user: any = null): Promise<void> {
    this.state.token = token;
    this.state.user = user;
    
    await this.storage.set('dolphin_token', token);
    if (user) await this.storage.set('dolphin_user', user);
    
    if (this.state.wsConnected && this.socket) {
      this.socket.disconnect();
      setTimeout(() => this.socket.connect(), 1000);
    }
  }

  async clear(): Promise<void> {
    this.state.token = null;
    this.state.user = null;
    
    await this.storage.remove('dolphin_token');
    await this.storage.remove('dolphin_user');
    
    if (this.socket) {
      this.socket.disconnect();
    }
  }

  async refresh(): Promise<string | null> {
    if (!this.state.token) return null;
    
    try {
      if (!this.requestHandler) {
        throw new Error('Request handler not set');
      }
      
      const response = await this.requestHandler({
        path: '/auth/refresh',
        method: 'POST',
        authReq: true
      });
      
      if (response.token) {
        await this.set(response.token, response.user);
        return response.token;
      }
      return null;
    } catch (error: any) {
      console.error('Token refresh failed:', error);
      await this.clear();
      throw error;
    }
  }

  getToken(): string | null {
    return this.state.token;
  }

  getUser(): any | null {
    return this.state.user;
  }

  isAuthenticated(): boolean {
    return !!this.state.token;
  }
}