import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WorkspaceService } from '../../core/services/workspace.service';
import { JsonTreeViewComponent } from '../json-tree-view/json-tree-view.component';

@Component({
  selector: 'app-response-viewer',
  standalone: true,
  imports: [CommonModule, JsonTreeViewComponent],
  template: `
    <div class="flex flex-col bg-zinc-900 border border-zinc-850 rounded-lg p-5 shadow-lg w-full flex-1">
      
      @if (wsService.activeTab(); as tab) {
        
        <!-- Loading State -->
        @if (tab.loading) {
          <div class="flex flex-col items-center justify-center py-20 gap-3">
            <div class="h-10 w-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
            <div class="text-sm text-zinc-400 font-medium animate-pulse">Válaszra várakozás...</div>
          </div>
        }

        <!-- No Response State -->
        @else if (!tab.response) {
          <div class="flex flex-col items-center justify-center py-20 text-center text-zinc-500">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 text-zinc-700 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <h3 class="text-sm font-semibold text-zinc-400 mb-1">Küldj el egy kérést</h3>
            <p class="text-xs max-w-xs leading-normal">Nyomj a Küldés gombra a fejlécben az API lekérdezéséhez.</p>
          </div>
        }

        <!-- Response Display State -->
        @else {
          @let res = tab.response;
          
          <div class="flex flex-col gap-4 flex-1">
            <!-- Response Stats Header -->
            <div class="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-850 pb-4 select-none">
              <div class="flex flex-wrap items-center gap-3">
                <!-- Status Badge -->
                <div [class]="getStatusBadgeClass(res.status)" class="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold font-mono">
                  <span class="h-2 w-2 rounded-full" [class]="getStatusDotClass(res.status)"></span>
                  <span>{{ res.status }} {{ res.statusText }}</span>
                </div>

                <!-- Duration Stat -->
                <div class="flex items-baseline gap-1 bg-zinc-950 border border-zinc-850 px-3 py-1.5 rounded-md text-xs">
                  <span class="text-zinc-500 font-medium">Idő:</span>
                  <span class="text-indigo-400 font-bold font-mono">{{ res.time }} ms</span>
                </div>

                <!-- Size Stat -->
                <div class="flex items-baseline gap-1 bg-zinc-950 border border-zinc-850 px-3 py-1.5 rounded-md text-xs">
                  <span class="text-zinc-500 font-medium">Méret:</span>
                  <span class="text-indigo-400 font-bold font-mono">{{ formatBytes(res.size) }}</span>
                </div>
              </div>
            </div>

            <!-- Sub Tabs for Response Body / Headers -->
            <div class="flex flex-col flex-1">
              <div class="flex border-b border-zinc-850 gap-4 mb-4 select-none text-xs">
                <button 
                  (click)="activeSubTab.set('body')"
                  [class.border-b-2]="activeSubTab() === 'body'"
                  [class.border-indigo-500]="activeSubTab() === 'body'"
                  [class.text-zinc-100]="activeSubTab() === 'body'"
                  [class.text-zinc-500]="activeSubTab() !== 'body'"
                  class="pb-2 font-semibold hover:text-zinc-350 transition-colors">
                  Válasz törzs (Body)
                </button>
                <button 
                  (click)="activeSubTab.set('headers')"
                  [class.border-b-2]="activeSubTab() === 'headers'"
                  [class.border-indigo-500]="activeSubTab() === 'headers'"
                  [class.text-zinc-100]="activeSubTab() === 'headers'"
                  [class.text-zinc-500]="activeSubTab() !== 'headers'"
                  class="pb-2 font-semibold hover:text-zinc-350 transition-colors">
                  Válasz fejlécek (Headers)
                  <span class="ml-1 bg-zinc-800 text-zinc-400 text-[10px] px-1.5 py-0.5 rounded-full font-mono font-normal">{{ res.headers.length }}</span>
                </button>
              </div>

              <!-- Body Viewer -->
              @if (activeSubTab() === 'body') {
                <div class="flex-1 flex flex-col">
                  <!-- CORS / Network Error Warning -->
                  @if (res.status === 0) {
                    <div class="bg-amber-950/20 border border-amber-900/40 rounded-lg p-4 mb-4 text-xs text-amber-300 flex items-start gap-3 leading-normal">
                      <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 shrink-0 text-amber-500 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      <div>
                        <span class="font-bold block mb-1">CORS korlátozás vagy hálózati hiba!</span>
                        <p class="mb-2">A kérés meghiúsult. Mivel az alkalmazás közvetlenül a böngészőből küldi a kéréseket, a célkiszolgálónak engedélyeznie kell a <strong>CORS (Cross-Origin Resource Sharing)</strong> fejléceket a kérés elfogadásához.</p>
                        <p>Próbáld ki a listában lévő ingyenes nyilvános API-kat (pl. <strong>PokéAPI</strong>, <strong>JokeAPI</strong>), amelyek engedélyezik a CORS-t, vagy tesztelj olyan helyi API végpontot, ahol be van állítva a CORS.</p>
                      </div>
                    </div>
                  }

                  <!-- Error message display -->
                  @if (res.error && res.status !== 0) {
                    <div class="bg-rose-950/20 border border-rose-900/40 rounded-lg p-3.5 mb-4 text-xs text-rose-300 flex gap-2 font-mono">
                      <svg xmlns="http://www.w3.org/2000/svg" class="h-4.5 w-4.5 shrink-0 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>Hiba történt: {{ res.error }}</span>
                    </div>
                  }

                  <!-- JSON Tree View -->
                  @if (res.body) {
                    <app-json-tree-view [data]="res.body"></app-json-tree-view>
                  } @else if (res.rawResponse) {
                    <!-- Raw HTML or text display -->
                    <div class="border border-zinc-800 rounded-lg p-4 bg-zinc-950 max-h-[400px] overflow-y-auto">
                      <pre class="font-mono text-xs text-zinc-300 whitespace-pre-wrap break-all">{{ res.rawResponse }}</pre>
                    </div>
                  } @else if (!res.error) {
                    <div class="text-center py-12 text-zinc-500 text-xs font-semibold">A válasz törzse üres.</div>
                  }
                </div>
              }

              <!-- Headers Viewer -->
              @if (activeSubTab() === 'headers') {
                <div class="bg-zinc-950 border border-zinc-850 rounded-lg overflow-hidden max-h-[400px] overflow-y-auto">
                  <table class="w-full text-left text-xs font-mono">
                    <thead class="bg-zinc-900 text-zinc-400 select-none">
                      <tr>
                        <th class="px-4 py-2 border-b border-zinc-850 font-sans font-bold">Fejléc Kulcs</th>
                        <th class="px-4 py-2 border-b border-zinc-850 font-sans font-bold">Érték</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-zinc-850 text-zinc-300 select-text">
                      @for (header of res.headers; track header.key) {
                        <tr class="hover:bg-zinc-900/40">
                          <td class="px-4 py-2 text-indigo-400 font-medium break-all align-top select-all">{{ header.key }}</td>
                          <td class="px-4 py-2 text-zinc-300 break-all select-all">{{ header.value }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>

          </div>
        }
      }
    </div>
  `,
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      width: 100%;
    }
  `]
})
export class ResponseViewerComponent {
  wsService = inject(WorkspaceService);
  activeSubTab = signal<'body' | 'headers'>('body');

  getStatusBadgeClass(status: number): string {
    if (status >= 200 && status < 300) {
      return 'bg-emerald-950/40 text-emerald-400 border border-emerald-900/50';
    }
    if (status >= 300 && status < 400) {
      return 'bg-amber-950/40 text-amber-400 border border-amber-900/50';
    }
    if (status >= 400) {
      return 'bg-rose-950/40 text-rose-400 border border-rose-900/50';
    }
    return 'bg-zinc-950 text-zinc-400 border border-zinc-800';
  }

  getStatusDotClass(status: number): string {
    if (status >= 200 && status < 300) return 'bg-emerald-500';
    if (status >= 300 && status < 400) return 'bg-amber-500';
    if (status >= 400) return 'bg-rose-500';
    return 'bg-zinc-500';
  }

  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}
