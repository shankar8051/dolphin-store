// src/platform/web.ts
export class WebPlatform {
  private config: any;
  private state: any;

  constructor(config: any, state: any) {
    this.config = config;
    this.state = state;
  }

  uploadFile(
    file: File, 
    endpoint: string = '/upload', 
    onProgress?: (percent: number, loaded: number, total: number) => void
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('file', file);
      
      const xhr = new XMLHttpRequest();
      
      if (onProgress) {
        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            const percent = (event.loaded / event.total) * 100;
            onProgress(percent, event.loaded, event.total);
          }
        });
      }
      
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const response = JSON.parse(xhr.responseText);
            resolve(response);
          } catch {
            resolve(xhr.responseText);
          }
        } else {
          reject(new Error(`Upload failed: ${xhr.statusText}`));
        }
      };
      
      xhr.onerror = () => reject(new Error('Network error during upload'));
      
      xhr.open('POST', endpoint.startsWith('http') ? endpoint : `${this.config.baseURL}${endpoint}`);
      
      if (this.state.token) {
        xhr.setRequestHeader('Authorization', `Bearer ${this.state.token}`);
      }
      
      xhr.send(formData);
    });
  }
}