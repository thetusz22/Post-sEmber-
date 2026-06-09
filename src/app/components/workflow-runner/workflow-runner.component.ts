import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WorkflowService, Workflow, WorkflowStep, WorkflowRunStatus, WorkflowStepResult } from '../../core/services/workflow.service';
import { HistoryService } from '../../core/services/history.service';
import { JsonTreeViewComponent } from '../json-tree-view/json-tree-view.component';
import { EnvironmentService } from '../../core/services/environment.service';

@Component({
  selector: 'app-workflow-runner',
  standalone: true,
  imports: [CommonModule, JsonTreeViewComponent],
  template: `
    <div class="flex flex-col bg-zinc-900 border border-zinc-850 rounded-lg p-5 shadow-lg w-full flex-1 min-h-[500px]">
      
      <!-- Top header -->
      <div class="flex items-center justify-between border-b border-zinc-850 pb-4 mb-4">
        <div class="flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          <h2 class="text-base font-bold text-zinc-100">API Munkafolyamat Runner (Workflows)</h2>
        </div>
      </div>

      <div class="flex flex-1 gap-6 overflow-hidden">
        <!-- Workflows Sidebar -->
        <div class="w-1/3 border-r border-zinc-850 pr-5 flex flex-col gap-3 overflow-y-auto">
          <div class="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1">Elérhető folyamatok</div>
          
          @for (wf of wfService.workflows(); track wf.id) {
            <div 
              (click)="selectWorkflow(wf)"
              [ngClass]="{
                'bg-zinc-800/80 border-l-4 border-l-indigo-500 text-white': selectedWf()?.id === wf.id,
                'text-zinc-300': selectedWf()?.id !== wf.id
              }"
              class="flex flex-col gap-1 p-3 rounded bg-zinc-950/40 hover:bg-zinc-800/40 border border-zinc-850/60 cursor-pointer transition-all">
              <span class="text-xs font-bold truncate">{{ wf.name }}</span>
              <span class="text-[10px] text-zinc-500 line-clamp-2 leading-normal font-medium">{{ wf.description }}</span>
              <span class="text-[9px] text-zinc-400 font-mono mt-1 font-semibold uppercase">{{ wf.steps.length }} lépés</span>
            </div>
          }
        </div>

        <!-- Workflow Details and Runner Panel -->
        <div class="flex-1 flex flex-col overflow-y-auto min-h-0">
          @if (selectedWf(); as wf) {
            <!-- Run Header -->
            <div class="flex flex-wrap items-center justify-between gap-4 bg-zinc-950/60 border border-zinc-850 p-4 rounded-lg mb-5 select-none">
              <div class="flex-1 min-w-[200px]">
                <h3 class="text-sm font-bold text-zinc-200 mb-1">{{ wf.name }}</h3>
                <p class="text-xs text-zinc-400 leading-normal">{{ wf.description }}</p>
              </div>

              <div>
                <button 
                  (click)="runActiveWorkflow(wf.id)"
                  [disabled]="isRunning()"
                  class="flex items-center justify-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 text-xs font-bold text-white disabled:text-zinc-500 rounded-md transition-all shadow-md active:scale-98">
                  @if (isRunning()) {
                    <div class="h-3.5 w-3.5 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin"></div>
                    <span>Futtatás...</span>
                  } @else {
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Folyamat Futtatása</span>
                  }
                </button>
              </div>
            </div>

            <!-- Run Aggregate Stats -->
            @if (wfService.runStatus(); as status) {
              @if (status.workflowId === wf.id && status.status !== 'idle') {
                <div class="flex flex-wrap gap-4 border border-zinc-850 bg-zinc-950/20 p-4 rounded-lg mb-5 text-xs">
                  <div class="flex flex-col gap-1">
                    <span class="text-zinc-500">Státusz</span>
                    <span 
                      [class.text-amber-400]="status.status === 'running'"
                      [class.text-emerald-400]="status.status === 'completed'"
                      [class.text-rose-400]="status.status === 'failed'"
                      class="font-bold uppercase tracking-wider text-[11px] flex items-center gap-1">
                      @if (status.status === 'running') {
                        <span class="relative flex h-2 w-2">
                          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                          <span class="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                        </span>
                        Futásban
                      } @else if (status.status === 'completed') {
                        Sikeres
                      } @else {
                        Meghiúsult
                      }
                    </span>
                  </div>
                  
                  <div class="w-px bg-zinc-800 self-stretch"></div>
                  
                  <div class="flex flex-col gap-1">
                    <span class="text-zinc-500">Lépés haladás</span>
                    <span class="font-bold text-zinc-300 font-mono">{{ status.currentStepIndex + 1 }} / {{ wf.steps.length }}</span>
                  </div>

                  <div class="w-px bg-zinc-800 self-stretch"></div>

                  <div class="flex flex-col gap-1">
                    <span class="text-zinc-500 font-medium">Összesített idő</span>
                    <span class="font-bold text-indigo-400 font-mono">{{ getRunTotalDuration(status) }} ms</span>
                  </div>

                  <!-- Active Environment Notice -->
                  <div class="ml-auto text-zinc-500 flex items-center gap-1.5 font-medium">
                    Környezet: <span class="text-zinc-300 font-bold bg-zinc-800 px-2 py-0.5 rounded font-mono">{{ envService.activeEnv()?.name || 'Nincs aktív' }}</span>
                  </div>
                </div>
              }
            }

            <!-- Steps List -->
            <div class="flex flex-col gap-3">
              <h4 class="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1">Lépések</h4>
              
              @for (step of wf.steps; track step.id; let idx = $index) {
                @let runStep = getRunStepResult(step.id);
                
                <div class="border border-zinc-850 bg-zinc-950/20 rounded-lg overflow-hidden flex flex-col transition-all">
                  <!-- Step Summary Header -->
                  <div 
                    (click)="toggleStepCollapse(step.id)"
                    class="flex items-center justify-between gap-3 px-4 py-3 bg-zinc-900/40 hover:bg-zinc-900/70 cursor-pointer select-none transition-colors">
                    
                    <div class="flex items-center gap-3">
                      <!-- Status Visual Indicator -->
                      @switch (getStepStatus(step.id)) {
                        @case ('running') {
                          <div class="h-4 w-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin"></div>
                        }
                        @case ('success') {
                          <span class="flex h-4.5 w-4.5 rounded-full bg-emerald-950 text-emerald-400 items-center justify-center font-bold text-[10px]">✓</span>
                        }
                        @case ('error') {
                          <span class="flex h-4.5 w-4.5 rounded-full bg-rose-950 text-rose-400 items-center justify-center font-bold text-[10px]">✗</span>
                        }
                        @default {
                          <span class="h-3 w-3 rounded-full bg-zinc-700"></span>
                        }
                      }

                      <!-- Method Badge -->
                      <span [class]="getMethodBadgeClass(step.request.method)" class="text-[9px] px-1.5 py-0.5 rounded font-mono uppercase font-bold shrink-0">
                        {{ step.request.method }}
                      </span>

                      <!-- Step Name -->
                      <span class="text-xs font-semibold text-zinc-200">{{ step.name }}</span>
                      
                      <!-- Real URL (Interpolated if executed) -->
                      <span class="text-[11px] font-mono text-zinc-500 truncate max-w-[250px]">{{ runStep ? runStep.request.url : step.request.url }}</span>
                    </div>

                    <div class="flex items-center gap-3">
                      @if (runStep?.response; as resp) {
                        <span class="text-[10px] font-mono text-zinc-400 bg-zinc-950 px-2 py-0.5 border border-zinc-850 rounded">
                          {{ resp.status }} | {{ resp.time }} ms
                        </span>
                      }
                      
                      <button class="text-zinc-500 hover:text-zinc-300">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 transition-transform duration-200" [class.rotate-90]="expandedSteps().has(step.id)" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  <!-- Step Details (Expanded) -->
                  @if (expandedSteps().has(step.id)) {
                    <div class="p-4 border-t border-zinc-850 bg-zinc-950/40 flex flex-col gap-4 text-xs">
                      
                      <!-- Variable Extractions Configuration -->
                      <div>
                        <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-2">Változó Kinyerési Szabályok:</div>
                        <div class="flex flex-col gap-1.5 bg-zinc-950 border border-zinc-850 rounded p-2.5">
                          @for (rule of step.extractions; track rule.key) {
                            <div class="flex items-center gap-1.5 font-mono text-[11px]">
                              <span class="text-zinc-500">Mentés ide:</span>
                              <span class="text-indigo-400 font-bold bg-indigo-950/20 px-1 rounded">{{ rule.key }}</span>
                              <span class="text-zinc-500">szűrő:</span>
                              <span class="text-amber-400 font-semibold">{{ rule.jsonPath }}</span>
                            </div>
                          }
                          @if (step.extractions.length === 0) {
                            <span class="text-zinc-650 font-medium">Nincsenek kinyerési szabályok beállítva ehhez a lépéshez.</span>
                          }
                        </div>
                      </div>

                      <!-- Step Execution Log (If executed) -->
                      @if (runStep) {
                        <!-- Extractions Performed -->
                        @if (runStep.extractedVariables.length > 0) {
                          <div>
                            <div class="text-[10px] font-semibold text-emerald-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                              <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                              Sikeres Változó Kinyerések:
                            </div>
                            <div class="flex flex-col gap-1.5 bg-emerald-950/10 border border-emerald-900/30 rounded p-2.5 font-mono text-[11px]">
                              @for (ext of runStep.extractedVariables; track ext.key) {
                                <div class="flex items-baseline gap-1.5">
                                  <span class="text-zinc-400 font-semibold">{{ ext.key }}</span>
                                  <span class="text-zinc-500">=</span>
                                  <span class="text-emerald-400 break-all">"{{ ext.value }}"</span>
                                </div>
                              }
                            </div>
                          </div>
                        }

                        <!-- Error logs -->
                        @if (runStep.errorMessage) {
                          <div class="bg-rose-950/20 border border-rose-900/40 rounded p-3 text-rose-300 font-mono leading-normal text-[11px]">
                            Hiba a lépés futtatásakor: {{ runStep.errorMessage }}
                          </div>
                        }

                        <!-- Visual response body -->
                        @if (runStep.response?.body; as body) {
                          <div>
                            <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-2">Válasz Törzse (JSON):</div>
                            <app-json-tree-view [data]="body"></app-json-tree-view>
                          </div>
                        }
                      }
                    </div>
                  }
                </div>
              }
            </div>
          } @else {
            <div class="flex-1 flex flex-col items-center justify-center text-center p-8 select-none">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-16 w-16 text-zinc-800 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
              <div class="text-sm font-semibold text-zinc-400">Válassz ki egy munkafolyamatot a listából</div>
              <p class="text-xs text-zinc-500 max-w-xs leading-normal mt-1">Lefuttathatod a meglévő PokéAPI láncot, vagy megtekintheted a lépések részleteit.</p>
            </div>
          }
        </div>
      </div>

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
export class WorkflowRunnerComponent {
  wfService = inject(WorkflowService);
  envService = inject(EnvironmentService);

  selectedWf = signal<Workflow | null>(null);
  expandedSteps = signal<Set<string>>(new Set());

  constructor() {
    // Select the seeded workflow by default if available
    const wfs = this.wfService.workflows();
    if (wfs.length > 0) {
      this.selectedWf.set(wfs[0]);
      // Expand the first step by default
      if (wfs[0].steps.length > 0) {
        this.expandedSteps.set(new Set([wfs[0].steps[0].id]));
      }
    }
  }

  selectWorkflow(wf: Workflow) {
    this.selectedWf.set(wf);
    // Expand the first step by default
    if (wf.steps.length > 0) {
      this.expandedSteps.set(new Set([wf.steps[0].id]));
    } else {
      this.expandedSteps.set(new Set());
    }
  }

  toggleStepCollapse(stepId: string) {
    this.expandedSteps.update(set => {
      const newSet = new Set(set);
      if (newSet.has(stepId)) {
        newSet.delete(stepId);
      } else {
        newSet.add(stepId);
      }
      return newSet;
    });
  }

  runActiveWorkflow(workflowId: string) {
    // Expand all steps to show execution flow live
    const wf = this.wfService.workflows().find(w => w.id === workflowId);
    if (wf) {
      const allStepIds = wf.steps.map(s => s.id);
      this.expandedSteps.set(new Set(allStepIds));
    }

    this.wfService.runWorkflow(workflowId).subscribe({
      next: (status) => {
        // Live updates are reactively handled via signals
      },
      error: (err) => {
        console.error('Workflow run failed', err);
      }
    });
  }

  isRunning(): boolean {
    const status = this.wfService.runStatus();
    const activeWf = this.selectedWf();
    if (!status || !activeWf) return false;
    return status.workflowId === activeWf.id && status.status === 'running';
  }

  getRunStepResult(stepId: string): WorkflowStepResult | undefined {
    const status = this.wfService.runStatus();
    const activeWf = this.selectedWf();
    if (!status || !activeWf || status.workflowId !== activeWf.id) return undefined;
    return status.results.find(r => r.stepId === stepId);
  }

  getStepStatus(stepId: string): 'idle' | 'running' | 'success' | 'error' {
    const res = this.getRunStepResult(stepId);
    return res ? res.status : 'idle';
  }

  getRunTotalDuration(status: WorkflowRunStatus): number {
    return status.results.reduce((acc, stepRes) => acc + (stepRes.response?.time || 0), 0);
  }

  getMethodBadgeClass(method: string): string {
    switch (method.toUpperCase()) {
      case 'GET': return 'bg-emerald-950/50 text-emerald-400 border border-emerald-900/50';
      case 'POST': return 'bg-amber-950/50 text-amber-400 border border-amber-900/50';
      case 'PUT': return 'bg-sky-950/50 text-sky-400 border border-sky-900/50';
      case 'DELETE': return 'bg-rose-950/50 text-rose-400 border border-rose-900/50';
      default: return 'bg-zinc-800 text-zinc-400';
    }
  }
}
