import { Component, inject, signal, effect, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { EnvironmentService, EnvVariable, Environment } from '../../core/services/environment.service';
import { debounceTime } from 'rxjs/operators';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-environment-manager',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs transition-opacity duration-300">
      <!-- Modal Overlay Close Click -->
      <div class="absolute inset-0" (click)="close.emit()"></div>
      
      <!-- Drawer Body -->
      <div class="relative w-full max-w-xl h-full bg-zinc-900 border-l border-zinc-800 shadow-2xl flex flex-col z-10 transition-transform duration-300 transform translate-x-0">
        
        <!-- Header -->
        <div class="flex items-center justify-between px-6 py-4 border-b border-zinc-850">
          <div class="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <h2 class="text-lg font-bold text-zinc-100">Környezeti Változók Kezelése</h2>
          </div>
          <button (click)="close.emit()" class="text-zinc-400 hover:text-white rounded p-1 hover:bg-zinc-800 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="flex-1 flex overflow-hidden">
          <!-- Sidebar: List of environments -->
          <div class="w-1/3 border-r border-zinc-850 bg-zinc-950/40 p-4 flex flex-col gap-2 overflow-y-auto">
            <div class="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-2">Környezetek</div>
            
            @for (env of envService.environments(); track env.id) {
              <div 
                [class.bg-zinc-800]="selectedEnvId() === env.id"
                [class.text-white]="selectedEnvId() === env.id"
                [class.text-zinc-300]="selectedEnvId() !== env.id"
                (click)="selectEnvironment(env.id)"
                class="group flex items-center justify-between px-3 py-2 rounded-md hover:bg-zinc-800/60 cursor-pointer text-sm transition-colors">
                <span class="truncate pr-2 font-medium">{{ env.name }}</span>
                @if (envService.environments().length > 1) {
                  <button 
                    (click)="deleteEnvironment(env.id, $event)"
                    class="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-red-400 p-0.5 rounded transition-all">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                }
              </div>
            }

            <button 
              (click)="createNewEnvironment()"
              class="mt-4 flex items-center justify-center gap-1.5 py-2 px-3 border border-dashed border-zinc-700 hover:border-indigo-500 rounded-md text-xs text-zinc-400 hover:text-indigo-400 hover:bg-indigo-950/20 transition-all font-semibold">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
              </svg>
              Új Környezet
            </button>
          </div>

          <!-- Main area: Edit selected environment -->
          <div class="flex-1 p-6 overflow-y-auto flex flex-col">
            @if (activeFormGroup(); as form) {
              <form [formGroup]="form" class="flex-1 flex flex-col gap-4">
                <div>
                  <label class="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">Környezet Neve</label>
                  <input 
                    type="text" 
                    formControlName="name"
                    class="w-full bg-zinc-950 border border-zinc-800 focus:border-indigo-500 rounded-md px-3 py-2 text-sm text-white focus:outline-none transition-colors"
                  />
                </div>

                <div class="flex-1 flex flex-col">
                  <div class="flex items-center justify-between mb-2">
                    <span class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Változók</span>
                    <button 
                      type="button"
                      (click)="addVariableRow()"
                      class="flex items-center gap-1 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300">
                      <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 4v16m8-8H4" />
                      </svg>
                      Sor hozzáadása
                    </button>
                  </div>

                  <!-- Variables Table -->
                  <div class="flex-1 bg-zinc-950 border border-zinc-850 rounded-lg p-2 overflow-y-auto max-h-[350px]">
                    <div formArrayName="variables" class="flex flex-col gap-2">
                      @if (variablesFormArray.length === 0) {
                        <div class="text-center py-8 text-zinc-500 text-xs font-medium">Nincsenek változók definiálva. Kattints a "Sor hozzáadása" gombra!</div>
                      }
                      
                      @for (ctrl of variablesFormArray.controls; track $index) {
                        <div [formGroupName]="$index" class="flex items-center gap-2 group">
                          <!-- Enabled Checkbox -->
                          <input 
                            type="checkbox" 
                            formControlName="enabled"
                            class="rounded border-zinc-800 bg-zinc-900 text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                          />
                          <!-- Variable Key -->
                          <input 
                            type="text" 
                            formControlName="key"
                            placeholder="Változó név (pl. API_URL)"
                            class="flex-1 bg-zinc-900 border border-zinc-800 focus:border-zinc-700 rounded px-2 py-1 text-xs text-white placeholder-zinc-600 focus:outline-none"
                          />
                          <!-- Variable Value -->
                          <input 
                            type="text" 
                            formControlName="value"
                            placeholder="Érték"
                            class="flex-1 bg-zinc-900 border border-zinc-800 focus:border-zinc-700 rounded px-2 py-1 text-xs text-white placeholder-zinc-600 focus:outline-none"
                          />
                          <!-- Remove Row -->
                          <button 
                            type="button" 
                            (click)="removeVariableRow($index)"
                            class="text-zinc-600 hover:text-red-400 p-1 rounded transition-colors group-hover:opacity-100 opacity-80">
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      }
                    </div>
                  </div>
                  
                  <div class="mt-3 flex items-center justify-between text-[11px] text-zinc-500 bg-zinc-850/40 p-2 rounded border border-zinc-800">
                    <span class="flex items-center gap-1.5">
                      <span class="relative flex h-2 w-2">
                        <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                      </span>
                      Minden változás automatikusan mentésre kerül.
                    </span>
                    <span class="font-mono">Használat: {{ '{{változó_név}}' }}</span>
                  </div>
                </div>
              </form>
            } @else {
              <div class="flex-1 flex flex-col items-center justify-center text-center p-8">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 text-zinc-650 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <div class="text-sm font-medium text-zinc-400">Válassz ki egy környezetet a szerkesztéshez</div>
              </div>
            }
          </div>
        </div>

      </div>
    </div>
  `,
  styles: [`
    :host {
      display: contents;
    }
  `]
})
export class EnvironmentManagerComponent {
  envService = inject(EnvironmentService);
  private fb = inject(FormBuilder);

  @Output() close = new EventEmitter<void>();

  selectedEnvId = signal<string | null>(null);
  activeFormGroup = signal<FormGroup | null>(null);

  private formSubscription?: Subscription;

  constructor() {
    // Select the first environment if available
    const envs = this.envService.environments();
    if (envs.length > 0) {
      this.selectEnvironment(envs[0].id);
    }

    // Effect to handle state changes if environments list updates from outside (e.g. initial load)
    effect(() => {
      const activeId = this.selectedEnvId();
      if (!activeId) return;
      const exists = this.envService.environments().some(e => e.id === activeId);
      if (!exists && this.envService.environments().length > 0) {
        this.selectEnvironment(this.envService.environments()[0].id);
      }
    }, { allowSignalWrites: true });
  }

  selectEnvironment(id: string) {
    if (this.formSubscription) {
      this.formSubscription.unsubscribe();
    }
    
    this.selectedEnvId.set(id);
    const env = this.envService.environments().find(e => e.id === id);
    if (!env) {
      this.activeFormGroup.set(null);
      return;
    }

    // Build Reactive Form for the selected environment
    const form = this.fb.group({
      name: [env.name, [Validators.required]],
      variables: this.fb.array(
        env.variables.map(v => this.createVariableGroup(v))
      )
    });

    this.activeFormGroup.set(form);

    // Watch for value changes and auto-save after debounce
    this.formSubscription = form.valueChanges.pipe(
      debounceTime(300)
    ).subscribe(value => {
      if (form.valid && id) {
        this.envService.updateEnvironment(
          id,
          value.name || '',
          (value.variables || []) as EnvVariable[]
        );
      }
    });
  }

  private createVariableGroup(variable: EnvVariable): FormGroup {
    return this.fb.group({
      key: [variable.key],
      value: [variable.value],
      enabled: [variable.enabled]
    });
  }

  get variablesFormArray(): FormArray {
    const form = this.activeFormGroup();
    return form ? (form.get('variables') as FormArray) : this.fb.array([]);
  }

  addVariableRow() {
    this.variablesFormArray.push(
      this.createVariableGroup({ key: '', value: '', enabled: true })
    );
  }

  removeVariableRow(index: number) {
    this.variablesFormArray.removeAt(index);
  }

  createNewEnvironment() {
    const newEnv = this.envService.addEnvironment('Új Környezet');
    this.selectEnvironment(newEnv.id);
  }

  deleteEnvironment(id: string, event: MouseEvent) {
    event.stopPropagation();
    if (confirm('Biztosan törölni szeretnéd ezt a környezetet?')) {
      this.envService.removeEnvironment(id);
      
      const currentEnvs = this.envService.environments();
      if (currentEnvs.length > 0) {
        this.selectEnvironment(currentEnvs[0].id);
      } else {
        this.activeFormGroup.set(null);
        this.selectedEnvId.set(null);
      }
    }
  }
}
