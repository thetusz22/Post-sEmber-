import { Component, Input, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-json-tree-view',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div [class.border]="depth === 0" [class.border-zinc-800]="depth === 0" [class.rounded-lg]="depth === 0" [class.bg-zinc-950]="depth === 0" class="w-full">
      <!-- Root Controls -->
      @if (depth === 0) {
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/50 px-4 py-2 text-xs text-zinc-400 rounded-t-lg">
          <div class="flex items-center gap-2">
            <span class="font-semibold text-zinc-300">Válasz törzse (JSON)</span>
            <span class="px-1.5 py-0.5 rounded bg-zinc-800 text-[10px] text-zinc-400 uppercase font-mono">{{ getDataTypeSummary() }}</span>
          </div>
          
          <div class="flex items-center gap-2">
            <!-- View Mode toggle -->
            <div class="flex rounded bg-zinc-800 p-0.5 border border-zinc-700">
              <button 
                (click)="viewMode.set('pretty')"
                [class.bg-zinc-700]="viewMode() === 'pretty'"
                [class.text-zinc-100]="viewMode() === 'pretty'"
                class="px-2 py-1 rounded transition-colors text-[10px] uppercase font-semibold">
                Formázott
              </button>
              <button 
                (click)="viewMode.set('raw')"
                [class.bg-zinc-700]="viewMode() === 'raw'"
                [class.text-zinc-100]="viewMode() === 'raw'"
                class="px-2 py-1 rounded transition-colors text-[10px] uppercase font-semibold">
                Nyers
              </button>
            </div>

            <!-- Copy button -->
            <button 
              (click)="copyToClipboard()"
              class="flex items-center gap-1 px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-750 text-zinc-300 hover:text-white border border-zinc-750 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                @if (copied()) {
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                } @else {
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                }
              </svg>
              <span>{{ copied() ? 'Másolva!' : 'Másolás' }}</span>
            </button>
          </div>
        </div>
      }

      <!-- Content -->
      <div 
        [ngClass]="{
          'p-4 max-h-[500px] overflow-y-auto': depth === 0
        }"
        class="font-mono text-[13px] leading-relaxed selection:bg-indigo-900 selection:text-white">
        
        @if (depth === 0 && viewMode() === 'raw') {
          <!-- Raw Response text -->
          <pre class="whitespace-pre-wrap break-all text-zinc-300">{{ getRawText() }}</pre>
        } @else {
          <!-- Pretty interactive JSON -->
          @if (isObjectOrArray(data)) {
            <div class="flex items-start select-none">
              <!-- Expand/Collapse arrow icon -->
              <button 
                (click)="toggle()" 
                class="mr-1 text-zinc-500 hover:text-zinc-300 focus:outline-none transition-transform duration-150 inline-flex items-center justify-center h-5 w-5"
                [class.rotate-90]="expanded()">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3.5" d="M9 5l7 7-7 7" />
                </svg>
              </button>
              
              <!-- Key name if present -->
              @if (keyName) {
                <span class="text-sky-400">"{{ keyName }}"</span>
                <span class="text-zinc-500 mr-1.5">:</span>
              }
              
              <span class="text-zinc-400">{{ getOpenBracket() }}</span>
              
              @if (!expanded()) {
                <span 
                  (click)="toggle()" 
                  class="text-zinc-400 hover:text-zinc-200 cursor-pointer bg-zinc-800/80 hover:bg-zinc-800 px-1.5 py-0.5 rounded text-[11px] mx-1 transition-colors select-none font-sans">
                  {{ getCollapsedSummary() }}
                </span>
                <span class="text-zinc-400">{{ getCloseBracket() }}{{ isLast ? '' : ',' }}</span>
              }
            </div>
            
            @if (expanded()) {
              <div class="border-l border-zinc-800 ml-2.5 pl-4 py-0.5">
                @if (isArray(data)) {
                  @for (item of data; track $index; let last = $last) {
                    <app-json-tree-view [data]="item" [depth]="depth + 1" [isLast]="last"></app-json-tree-view>
                  }
                } @else {
                  @for (entry of getObjectEntries(data); track entry.key; let last = $last) {
                    <app-json-tree-view [data]="entry.value" [keyName]="entry.key" [depth]="depth + 1" [isLast]="last"></app-json-tree-view>
                  }
                }
              </div>
              <div class="pl-6 text-zinc-400 select-none">
                {{ getCloseBracket() }}{{ isLast ? '' : ',' }}
              </div>
            }
          } @else {
            <!-- Primitive element -->
            <div class="pl-6 flex items-baseline flex-wrap">
              @if (keyName) {
                <span class="text-sky-400">"{{ keyName }}"</span>
                <span class="text-zinc-500 mr-1.5">:</span>
              }
              <span [class]="getValueClass(data)">{{ getValueRepresentation(data) }}</span>
              <span class="text-zinc-500">{{ isLast ? '' : ',' }}</span>
            </div>
          }
        }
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
export class JsonTreeViewComponent implements OnInit {
  @Input() data: any;
  @Input() keyName?: string;
  @Input() depth = 0;
  @Input() isLast = true;

  // Signal for expand state
  expanded = signal(true);

  // Signal for copied state (root level only)
  copied = signal(false);

  // View mode pretty vs raw (root level only)
  viewMode = signal<'pretty' | 'raw'>('pretty');

  ngOnInit() {
    // By default, collapse deep structures to keep it readable
    if (this.depth > 1) {
      this.expanded.set(false);
    }
  }

  toggle() {
    this.expanded.update(val => !val);
  }

  isObjectOrArray(val: any): boolean {
    return val !== null && typeof val === 'object';
  }

  isArray(val: any): boolean {
    return Array.isArray(val);
  }

  getOpenBracket(): string {
    return this.isArray(this.data) ? '[' : '{';
  }

  getCloseBracket(): string {
    return this.isArray(this.data) ? ']' : '}';
  }

  getObjectEntries(val: any): Array<{ key: string; value: any }> {
    if (!val) return [];
    return Object.entries(val).map(([key, value]) => ({ key, value }));
  }

  getCollapsedSummary(): string {
    if (this.isArray(this.data)) {
      return `${this.data.length} elem`;
    }
    const keys = Object.keys(this.data || {});
    return `${keys.length} kulcs`;
  }

  getDataTypeSummary(): string {
    if (this.data === null) return 'null';
    if (this.isArray(this.data)) return `array [${this.data.length}]`;
    if (typeof this.data === 'object') return `object {${Object.keys(this.data).length}}`;
    return typeof this.data;
  }

  getValueClass(val: any): string {
    if (val === null) return 'text-zinc-500 italic';
    if (typeof val === 'string') return 'text-emerald-400 break-all';
    if (typeof val === 'number') return 'text-amber-400';
    if (typeof val === 'boolean') return 'text-purple-400 font-semibold';
    return 'text-zinc-300';
  }

  getValueRepresentation(val: any): string {
    if (val === null) return 'null';
    if (typeof val === 'string') return `"${val}"`;
    return String(val);
  }

  getRawText(): string {
    if (typeof this.data === 'string') {
      return this.data;
    }
    return JSON.stringify(this.data, null, 2);
  }

  copyToClipboard() {
    const text = this.getRawText();
    navigator.clipboard.writeText(text).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    });
  }
}
