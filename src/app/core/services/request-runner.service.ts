import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpResponse, HttpErrorResponse } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { EnvironmentService } from './environment.service';

export interface RequestModel {
  id: string;
  name: string;
  method: string;
  url: string;
  headers: { key: string; value: string; enabled: boolean }[];
  bodyType: 'none' | 'json' | 'form-data' | 'url-encoded' | 'raw';
  body: string; // JSON string or raw text
  formData: { key: string; value: string; enabled: boolean }[];
  urlEncoded: { key: string; value: string; enabled: boolean }[];
}

export interface ResponseModel {
  status: number;
  statusText: string;
  headers: { key: string; value: string }[];
  body: any;
  time: number; // milliseconds
  size: number; // bytes
  error?: string;
  rawResponse?: string;
}

@Injectable({
  providedIn: 'root'
})
export class RequestRunnerService {
  private http = inject(HttpClient);
  private envService = inject(EnvironmentService);

  executeRequest(request: RequestModel): Observable<ResponseModel> {
    const startTime = performance.now();

    // 1. Interpolate variables in URL, headers, and body
    const interpolatedUrl = this.envService.interpolate(request.url.trim());
    
    // Ensure URL has protocol
    let finalUrl = interpolatedUrl;
    if (finalUrl && !/^https?:\/\//i.test(finalUrl)) {
      finalUrl = 'https://' + finalUrl;
    }

    // 2. Build headers
    let headers = new HttpHeaders();
    request.headers.forEach(h => {
      if (h.enabled && h.key.trim()) {
        const key = this.envService.interpolate(h.key.trim());
        const val = this.envService.interpolate(h.value);
        headers = headers.set(key, val);
      }
    });

    // 3. Build body
    let finalBody: any = null;
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      if (request.bodyType === 'json') {
        try {
          const rawBody = this.envService.interpolate(request.body);
          if (rawBody.trim()) {
            finalBody = JSON.parse(rawBody);
            if (!headers.has('Content-Type')) {
              headers = headers.set('Content-Type', 'application/json');
            }
          }
        } catch (e) {
          // Fallback to raw text if not valid JSON, or pass it as is
          finalBody = this.envService.interpolate(request.body);
          if (!headers.has('Content-Type')) {
            headers = headers.set('Content-Type', 'text/plain');
          }
        }
      } else if (request.bodyType === 'raw') {
        finalBody = this.envService.interpolate(request.body);
        if (!headers.has('Content-Type')) {
          headers = headers.set('Content-Type', 'text/plain');
        }
      } else if (request.bodyType === 'url-encoded') {
        const params = new URLSearchParams();
        request.urlEncoded.forEach(p => {
          if (p.enabled && p.key.trim()) {
            params.set(this.envService.interpolate(p.key.trim()), this.envService.interpolate(p.value));
          }
        });
        finalBody = params.toString();
        if (!headers.has('Content-Type')) {
          headers = headers.set('Content-Type', 'application/x-www-form-urlencoded');
        }
      } else if (request.bodyType === 'form-data') {
        // Direct browser FormData
        const formData = new FormData();
        request.formData.forEach(p => {
          if (p.enabled && p.key.trim()) {
            formData.append(this.envService.interpolate(p.key.trim()), this.envService.interpolate(p.value));
          }
        });
        finalBody = formData;
        // Browser sets multipart/form-data boundary automatically, do not set manually
      }
    }

    // Execute request requesting text response so we can parse it ourselves (prevents JSON parse errors breaking the stream)
    return this.http.request(request.method, finalUrl, {
      body: finalBody,
      headers: headers,
      observe: 'response',
      responseType: 'text'
    }).pipe(
      map((res: HttpResponse<string>) => {
        const endTime = performance.now();
        const duration = Math.round(endTime - startTime);
        
        const responseHeaders: { key: string; value: string }[] = [];
        res.headers.keys().forEach(key => {
          responseHeaders.push({ key, value: res.headers.get(key) || '' });
        });

        const rawBody = res.body || '';
        let parsedBody: any = rawBody;
        try {
          parsedBody = JSON.parse(rawBody);
        } catch {
          // Keep as string if not JSON
        }

        const size = this.calculateSize(res.headers, rawBody);

        return {
          status: res.status,
          statusText: res.statusText || 'OK',
          headers: responseHeaders,
          body: parsedBody,
          rawResponse: rawBody,
          time: duration,
          size: size
        };
      }),
      catchError((err: HttpErrorResponse) => {
        const endTime = performance.now();
        const duration = Math.round(endTime - startTime);

        const responseHeaders: { key: string; value: string }[] = [];
        if (err.headers) {
          err.headers.keys().forEach(key => {
            responseHeaders.push({ key, value: err.headers.get(key) || '' });
          });
        }

        const rawErrorBody = typeof err.error === 'string' ? err.error : JSON.stringify(err.error) || '';
        let parsedErrorBody: any = rawErrorBody;
        try {
          parsedErrorBody = JSON.parse(rawErrorBody);
        } catch {
          // Keep as is
        }

        // Handle case where CORS error occurs or connection refused (status 0)
        let errorMsg = err.message;
        if (err.status === 0) {
          errorMsg = 'Hálózati hiba (Network Error). Ezt okozhatja CORS korlátozás a szerver oldalon, vagy a végpont nem elérhető.';
        }

        const size = this.calculateSize(err.headers, rawErrorBody);

        return of({
          status: err.status,
          statusText: err.statusText || (err.status === 0 ? 'Network Error / CORS' : 'Error'),
          headers: responseHeaders,
          body: parsedErrorBody || err.error,
          rawResponse: rawErrorBody,
          time: duration,
          size: size,
          error: errorMsg
        });
      })
    );
  }

  private calculateSize(headers: any, bodyText: string): number {
    if (headers) {
      const contentLength = headers.get('Content-Length');
      if (contentLength) {
        const parsed = parseInt(contentLength, 10);
        if (!isNaN(parsed)) return parsed;
      }
    }
    // Fallback: estimate size in bytes using UTF-8 length
    return new Blob([bodyText]).size;
  }
}
