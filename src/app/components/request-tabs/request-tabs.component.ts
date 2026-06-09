import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WorkspaceService, RequestTab } from '../../core/services/workspace.service';

@Component({
  selector: 'app-request-tabs',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="flex items-center bg-zinc-950 border-b border-zinc-850 px-4 select-none w-full overflow-x-auto scrollbar-none">
      <!-- Tabs List -->
      <div class="flex items-center gap-1.5 flex-1 min-h-[44px]">
        @for (tab of wsService.tabs(); track tab.id) {
          <div 
            (click)="wsService.selectTab(tab.id)"
            [ngClass]="{
              'bg-zinc-900 border-t-2 border-t-indigo-500 text-white': wsService.activeTabId() === tab.id,
              'text-zinc-400 hover:bg-zinc-900/50': wsService.activeTabId() !== tab.id
            }"
            class="group relative flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-t-md border-x border-zinc-850 cursor-pointer transition-all max-w-[200px] min-w-[120px] truncate select-none">
            
            <!-- HTTP Method Badge -->
            <span [class]="getMethodBadgeClass(tab.request.method)" class="text-[9px] px-1 py-0.5 rounded font-mono uppercase font-bold shrink-0">
              {{ tab.request.method }}
            </span>
            
            <!-- Request Name -->
            <span class="truncate pr-4 flex-1">{{ tab.name || 'Új kérés' }}</span>
            
            <!-- Loading Indicator -->
            @if (tab.loading) {
              <div class="absolute right-2.5 h-3 w-3 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin"></div>
            } @else {
              <!-- Close Button -->
              <button 
                (click)="wsService.closeTab(tab.id, $event)"
                class="absolute right-2.5 opacity-0 group-hover:opacity-100 hover:bg-zinc-800 text-zinc-500 hover:text-zinc-200 rounded p-0.5 transition-all">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            }
          </div>
        }

        <!-- Add Tab Button -->
        <button 
          (click)="wsService.addTab()"
          class="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors ml-2"
          title="Új lap megnyitása">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }
  `]
})
export class RequestTabsComponent {
  wsService = inject(WorkspaceService);

  getMethodBadgeClass(method: string): string {
    switch (method.toUpperCase()) {
      case 'GET': return 'bg-emerald-950/50 text-emerald-400 border border-emerald-900/50';
      case 'POST': return 'bg-amber-950/50 text-amber-400 border border-amber-900/50';
      case 'PUT': return 'bg-sky-950/50 text-sky-400 border border-sky-900/50';
      case 'DELETE': return 'bg-rose-950/50 text-rose-400 border border-rose-900/50';
      case 'PATCH': return 'bg-purple-950/50 text-purple-400 border border-purple-900/50';
      default: return 'bg-zinc-800 text-zinc-400';
    }
  }
}
