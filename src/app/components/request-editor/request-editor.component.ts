import { Component, inject, effect, untracked, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormArray } from '@angular/forms';
import { WorkspaceService } from '../../core/services/workspace.service';
import { RequestModel } from '../../core/services/request-runner.service';
import { debounceTime } from 'rxjs/operators';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-request-editor',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="flex flex-col bg-zinc-900 border border-zinc-850 rounded-lg p-5 shadow-lg w-full">
      @if (wsService.activeTab(); as tab) {
        <form [formGroup]="requestForm" (ngSubmit)="sendRequest()" class="flex flex-col gap-4">
          
          <!-- Request Name Edit -->
          <div class="flex items-center gap-2">
            <input 
              type="text" 
              formControlName="name"
              placeholder="Kérés neve (pl. Pokémon lekérése)"
              class="bg-transparent border-b border-transparent hover:border-zinc-750 focus:border-indigo-500 text-sm font-semibold text-zinc-100 px-1 py-0.5 focus:outline-none transition-colors w-full"
            />
          </div>

          <!-- URL and Method Input -->
          <div class="flex gap-2">
            <!-- Method select -->
            <select 
              formControlName="method"
              class="bg-zinc-950 border border-zinc-850 hover:border-zinc-700 rounded-md px-3 py-2.5 text-xs font-bold font-mono text-zinc-200 focus:outline-none focus:border-indigo-500 transition-colors cursor-pointer">
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
              <option value="PATCH">PATCH</option>
              <option value="OPTIONS">OPTIONS</option>
              <option value="HEAD">HEAD</option>
            </select>

            <!-- URL input -->
            <div class="relative flex-1">
              <input 
                type="text" 
                formControlName="url"
                placeholder="https://api.example.com/endpoint vagy {{ '{{baseUrl}}' }}/posts"
                class="w-full bg-zinc-950 border border-zinc-850 hover:border-zinc-700 focus:border-indigo-500 rounded-md px-4 py-2.5 text-xs text-zinc-100 focus:outline-none font-mono transition-colors"
              />
            </div>

            <!-- Send button -->
            <button 
              type="submit" 
              [disabled]="tab.loading || !requestForm.get('url')?.value"
              [class.opacity-60]="tab.loading || !requestForm.get('url')?.value"
              class="flex items-center justify-center gap-1.5 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white rounded-md transition-all shadow-md active:scale-98">
              @if (tab.loading) {
                <div class="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Küldés...</span>
              } @else {
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
                <span>Küldés</span>
              }
            </button>
          </div>

          <!-- Tabs for Headers / Body -->
          <div class="flex flex-col mt-2">
            <!-- Tabs selection -->
            <div class="flex border-b border-zinc-850 gap-4 mb-4 select-none">
              <button 
                type="button"
                (click)="activeSubTab.set('headers')"
                [class.border-b-2]="activeSubTab() === 'headers'"
                [class.border-indigo-500]="activeSubTab() === 'headers'"
                [class.text-zinc-100]="activeSubTab() === 'headers'"
                [class.text-zinc-500]="activeSubTab() !== 'headers'"
                class="pb-2 text-xs font-semibold hover:text-zinc-350 transition-colors">
                Fejlécek (Headers)
                @if (headersArray.length > 0) {
                  <span class="ml-1 bg-zinc-800 text-zinc-400 text-[10px] px-1.5 py-0.5 rounded-full font-mono">{{ getEnabledHeadersCount() }}</span>
                }
              </button>
              <button 
                type="button"
                (click)="activeSubTab.set('body')"
                [class.border-b-2]="activeSubTab() === 'body'"
                [class.border-indigo-500]="activeSubTab() === 'body'"
                [class.text-zinc-100]="activeSubTab() === 'body'"
                [class.text-zinc-500]="activeSubTab() !== 'body'"
                class="pb-2 text-xs font-semibold hover:text-zinc-350 transition-colors">
                Kérés Törzse (Body)
                @if (requestForm.get('bodyType')?.value !== 'none') {
                  <span class="ml-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500 inline-block align-middle"></span>
                }
              </button>
            </div>

            <!-- Headers Tab Content -->
            @if (activeSubTab() === 'headers') {
              <div class="flex flex-col gap-2">
                <div class="flex items-center justify-between mb-1.5">
                  <span class="text-xs text-zinc-500 font-medium">Egyedi HTTP Fejlécek</span>
                  <button 
                    type="button" 
                    (click)="addHeaderRow()"
                    class="flex items-center gap-1 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 4v16m8-8H4" />
                    </svg>
                    Fejléc hozzáadása
                  </button>
                </div>

                <div formArrayName="headers" class="flex flex-col gap-2 max-h-[200px] overflow-y-auto pr-1">
                  @if (headersArray.length === 0) {
                    <div class="text-center py-6 text-zinc-600 text-xs border border-dashed border-zinc-800 rounded-lg">
                      Nincsenek egyedi fejlécek. Az Angular alapértelmezett fejléceket fog használni.
                    </div>
                  }
                  
                  @for (ctrl of headersArray.controls; track $index) {
                    <div [formGroupName]="$index" class="flex items-center gap-2 group">
                      <input 
                        type="checkbox" 
                        formControlName="enabled"
                        class="rounded border-zinc-800 bg-zinc-950 text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                      />
                      <input 
                        type="text" 
                        formControlName="key"
                        placeholder="Fejléc kulcs (pl. Authorization)"
                        class="flex-1 bg-zinc-950 border border-zinc-850 focus:border-zinc-750 rounded px-2.5 py-1.5 text-xs text-white font-mono placeholder-zinc-700 focus:outline-none"
                      />
                      <input 
                        type="text" 
                        formControlName="value"
                        placeholder="Érték (pl. Bearer key)"
                        class="flex-1 bg-zinc-950 border border-zinc-850 focus:border-zinc-750 rounded px-2.5 py-1.5 text-xs text-white font-mono placeholder-zinc-700 focus:outline-none"
                      />
                      <button 
                        type="button" 
                        (click)="removeHeaderRow($index)"
                        class="text-zinc-600 hover:text-red-400 p-1.5 rounded transition-colors opacity-80 group-hover:opacity-100">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- Body Tab Content -->
            @if (activeSubTab() === 'body') {
              <div class="flex flex-col gap-3">
                <!-- Body Type Select -->
                <div class="flex flex-wrap gap-3 items-center border-b border-zinc-850/60 pb-3">
                  <span class="text-xs text-zinc-500 font-medium mr-2">Törzs Típusa:</span>
                  @for (type of bodyTypes; track type.id) {
                    <label class="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer select-none">
                      <input 
                        type="radio" 
                        formControlName="bodyType"
                        [value]="type.id"
                        class="border-zinc-800 bg-zinc-950 text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                      />
                      <span>{{ type.label }}</span>
                    </label>
                  }
                </div>

                <!-- Conditional Body Inputs -->
                @switch (requestForm.get('bodyType')?.value) {
                  @case ('none') {
                    <div class="text-center py-8 text-zinc-600 text-xs border border-dashed border-zinc-800 rounded-lg">
                      Ez a kérés nem tartalmaz törzset (Body-t). GET/HEAD kéréseknél ez az ajánlott.
                    </div>
                  }
                  @case ('json') {
                    <div class="flex flex-col gap-1.5">
                      <div class="flex items-center justify-between">
                        <span class="text-xs text-zinc-500 font-medium">JSON Törzs</span>
                        <span class="text-[10px] text-zinc-500 font-mono font-semibold uppercase">Application/JSON</span>
                      </div>
                      <textarea 
                        formControlName="body"
                        rows="6"
                        placeholder="&#123;&#10;  &quot;key&quot;: &quot;value&quot;&#10;&#125;"
                        class="w-full bg-zinc-950 border border-zinc-850 hover:border-zinc-750 focus:border-indigo-500 rounded-lg p-3 text-xs text-zinc-200 font-mono focus:outline-none resize-y"
                      ></textarea>
                    </div>
                  }
                  @case ('raw') {
                    <div class="flex flex-col gap-1.5">
                      <div class="flex items-center justify-between">
                        <span class="text-xs text-zinc-500 font-medium">Nyers Szöveg</span>
                        <span class="text-[10px] text-zinc-500 font-mono font-semibold uppercase">Text/Plain</span>
                      </div>
                      <textarea 
                        formControlName="body"
                        rows="6"
                        placeholder="Nyers kérés tartalom..."
                        class="w-full bg-zinc-950 border border-zinc-850 hover:border-zinc-750 focus:border-indigo-500 rounded-lg p-3 text-xs text-zinc-200 font-mono focus:outline-none resize-y"
                      ></textarea>
                    </div>
                  }
                  @case ('url-encoded') {
                    <div class="flex flex-col gap-2">
                      <div class="flex items-center justify-between">
                        <span class="text-xs text-zinc-500 font-medium">URL-encoded Paraméterek</span>
                        <button 
                          type="button" 
                          (click)="addUrlEncodedRow()"
                          class="flex items-center gap-1 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300">
                          <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 4v16m8-8H4" />
                          </svg>
                          Sor hozzáadása
                        </button>
                      </div>
                      
                      <div formArrayName="urlEncoded" class="flex flex-col gap-2 max-h-[180px] overflow-y-auto">
                        @if (urlEncodedArray.length === 0) {
                          <div class="text-center py-6 text-zinc-650 text-xs border border-dashed border-zinc-800 rounded-lg">
                            Nincsenek paraméterek megadva.
                          </div>
                        }
                        @for (ctrl of urlEncodedArray.controls; track $index) {
                          <div [formGroupName]="$index" class="flex items-center gap-2 group">
                            <input 
                              type="checkbox" 
                              formControlName="enabled"
                              class="rounded border-zinc-800 bg-zinc-950 text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                            />
                            <input 
                              type="text" 
                              formControlName="key"
                              placeholder="Kulcs"
                              class="flex-1 bg-zinc-950 border border-zinc-850 focus:border-zinc-750 rounded px-2.5 py-1.5 text-xs text-white font-mono placeholder-zinc-700 focus:outline-none"
                            />
                            <input 
                              type="text" 
                              formControlName="value"
                              placeholder="Érték"
                              class="flex-1 bg-zinc-950 border border-zinc-850 focus:border-zinc-750 rounded px-2.5 py-1.5 text-xs text-white font-mono placeholder-zinc-700 focus:outline-none"
                            />
                            <button 
                              type="button" 
                              (click)="removeUrlEncodedRow($index)"
                              class="text-zinc-600 hover:text-red-400 p-1.5 rounded transition-colors opacity-80 group-hover:opacity-100">
                              <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        }
                      </div>
                    </div>
                  }
                  @case ('form-data') {
                    <div class="flex flex-col gap-2">
                      <div class="flex items-center justify-between">
                        <span class="text-xs text-zinc-500 font-medium">Multipart Form-Data Mezők</span>
                        <button 
                          type="button" 
                          (click)="addFormDataRow()"
                          class="flex items-center gap-1 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300">
                          <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 4v16m8-8H4" />
                          </svg>
                          Sor hozzáadása
                        </button>
                      </div>
                      
                      <div formArrayName="formData" class="flex flex-col gap-2 max-h-[180px] overflow-y-auto">
                        @if (formDataArray.length === 0) {
                          <div class="text-center py-6 text-zinc-650 text-xs border border-dashed border-zinc-800 rounded-lg">
                            Nincsenek form mezők megadva.
                          </div>
                        }
                        @for (ctrl of formDataArray.controls; track $index) {
                          <div [formGroupName]="$index" class="flex items-center gap-2 group">
                            <input 
                              type="checkbox" 
                              formControlName="enabled"
                              class="rounded border-zinc-800 bg-zinc-950 text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                            />
                            <input 
                              type="text" 
                              formControlName="key"
                              placeholder="Mezőnév"
                              class="flex-1 bg-zinc-950 border border-zinc-850 focus:border-zinc-750 rounded px-2.5 py-1.5 text-xs text-white font-mono placeholder-zinc-700 focus:outline-none"
                            />
                            <input 
                              type="text" 
                              formControlName="value"
                              placeholder="Érték"
                              class="flex-1 bg-zinc-950 border border-zinc-850 focus:border-zinc-750 rounded px-2.5 py-1.5 text-xs text-white font-mono placeholder-zinc-700 focus:outline-none"
                            />
                            <button 
                              type="button" 
                              (click)="removeFormDataRow($index)"
                              class="text-zinc-600 hover:text-red-400 p-1.5 rounded transition-colors opacity-80 group-hover:opacity-100">
                              <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        }
                      </div>
                    </div>
                  }
                }
              </div>
            }
          </div>

        </form>
      }
    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }
  `]
})
export class RequestEditorComponent {
  wsService = inject(WorkspaceService);
  private fb = inject(FormBuilder);

  requestForm!: FormGroup;
  activeSubTab = signal<'headers' | 'body'>('headers');

  bodyTypes = [
    { id: 'none', label: 'None' },
    { id: 'json', label: 'JSON' },
    { id: 'raw', label: 'Raw Text' },
    { id: 'url-encoded', label: 'x-www-form-urlencoded' },
    { id: 'form-data', label: 'Form Data' }
  ];

  private formSubscription?: Subscription;

  constructor() {
    // Watch for activeTabId changes and reload the form
    effect(() => {
      const activeId = this.wsService.activeTabId();
      untracked(() => {
        const tab = this.wsService.activeTab();
        if (tab) {
          this.initForm(tab.request);
        }
      });
    });
  }

  initForm(request: RequestModel) {
    if (this.formSubscription) {
      this.formSubscription.unsubscribe();
    }

    // Build the form using values from the request model
    this.requestForm = this.fb.group({
      name: [request.name],
      method: [request.method],
      url: [request.url],
      bodyType: [request.bodyType],
      body: [request.body],
      headers: this.fb.array(
        (request.headers || []).map(h => this.fb.group({
          key: [h.key],
          value: [h.value],
          enabled: [h.enabled]
        }))
      ),
      formData: this.fb.array(
        (request.formData || []).map(fd => this.fb.group({
          key: [fd.key],
          value: [fd.value],
          enabled: [fd.enabled]
        }))
      ),
      urlEncoded: this.fb.array(
        (request.urlEncoded || []).map(ue => this.fb.group({
          key: [ue.key],
          value: [ue.value],
          enabled: [ue.enabled]
        }))
      )
    });

    // Auto-save changes back to the Workspace Tab
    this.formSubscription = this.requestForm.valueChanges.pipe(
      debounceTime(150)
    ).subscribe(value => {
      const activeTab = this.wsService.activeTab();
      if (activeTab) {
        this.wsService.updateActiveRequest({
          id: activeTab.request.id,
          name: value.name || activeTab.request.name,
          method: value.method || 'GET',
          url: value.url || '',
          headers: value.headers || [],
          bodyType: value.bodyType || 'none',
          body: value.body || '',
          formData: value.formData || [],
          urlEncoded: value.urlEncoded || []
        });
      }
    });
  }

  // Helpers for FormArrays
  get headersArray(): FormArray {
    return this.requestForm.get('headers') as FormArray;
  }

  get formDataArray(): FormArray {
    return this.requestForm.get('formData') as FormArray;
  }

  get urlEncodedArray(): FormArray {
    return this.requestForm.get('urlEncoded') as FormArray;
  }

  getEnabledHeadersCount(): number {
    return this.headersArray.value.filter((h: any) => h.enabled && h.key.trim()).length;
  }

  addHeaderRow() {
    this.headersArray.push(this.fb.group({ key: '', value: '', enabled: true }));
  }

  removeHeaderRow(index: number) {
    this.headersArray.removeAt(index);
  }

  addFormDataRow() {
    this.formDataArray.push(this.fb.group({ key: '', value: '', enabled: true }));
  }

  removeFormDataRow(index: number) {
    this.formDataArray.removeAt(index);
  }

  addUrlEncodedRow() {
    this.urlEncodedArray.push(this.fb.group({ key: '', value: '', enabled: true }));
  }

  removeUrlEncodedRow(index: number) {
    this.urlEncodedArray.removeAt(index);
  }

  sendRequest() {
    if (this.requestForm.valid) {
      this.wsService.runActiveRequest();
    }
  }
}
