import { Injectable, inject, signal } from '@angular/core';
import { RequestRunnerService, RequestModel, ResponseModel } from './request-runner.service';
import { EnvironmentService } from './environment.service';
import { BehaviorSubject, Observable, Subscription, concat, of } from 'rxjs';
import { map, tap } from 'rxjs/operators';

export interface ExtractionRule {
  key: string;       // Variable name to save to, e.g., "pokemonName"
  jsonPath: string;  // Path in response body, e.g., "results[0].name"
}

export interface WorkflowStep {
  id: string;
  name: string;
  request: RequestModel;
  extractions: ExtractionRule[];
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  steps: WorkflowStep[];
}

export interface WorkflowStepResult {
  stepId: string;
  stepName: string;
  request: RequestModel;   // Copy of the request as executed
  response: ResponseModel | null;
  status: 'idle' | 'running' | 'success' | 'error';
  extractedVariables: { key: string; value: any }[];
  errorMessage?: string;
}

export interface WorkflowRunStatus {
  workflowId: string;
  status: 'idle' | 'running' | 'completed' | 'failed';
  currentStepIndex: number;
  results: WorkflowStepResult[];
  startedAt?: number;
  completedAt?: number;
}

@Injectable({
  providedIn: 'root'
})
export class WorkflowService {
  private runner = inject(RequestRunnerService);
  private envService = inject(EnvironmentService);
  private readonly WORKFLOWS_KEY = 'api_runner_workflows';

  // Signals
  workflows = signal<Workflow[]>([]);
  
  // Active run state
  runStatus = signal<WorkflowRunStatus | null>(null);

  constructor() {
    this.loadWorkflows();
  }

  private loadWorkflows() {
    try {
      const stored = localStorage.getItem(this.WORKFLOWS_KEY);
      if (stored) {
        this.workflows.set(JSON.parse(stored));
      } else {
        this.seedDefaultWorkflows();
      }
    } catch (e) {
      console.error('Failed to load workflows', e);
    }
  }

  private saveWorkflows() {
    localStorage.setItem(this.WORKFLOWS_KEY, JSON.stringify(this.workflows()));
  }

  private seedDefaultWorkflows() {
    const defaultWorkflows: Workflow[] = [
      {
        id: 'wf-poke-chain',
        name: 'Pokémon Kereső & Adat Lekérő Lánc',
        description: 'Lekér egy listát a Pokémonokról, kiveszi az első elem nevét, beállítja változóként, majd lekéri annak részletes adatait és képességeit.',
        steps: [
          {
            id: 'step-poke-list',
            name: '1. Pokémon Lista Lekérése',
            request: {
              id: 'req-wf-poke-list',
              name: 'Pokémon Lista Lekérése',
              method: 'GET',
              url: '{{baseUrl}}/pokemon?limit=10',
              headers: [],
              bodyType: 'none',
              body: '',
              formData: [],
              urlEncoded: []
            },
            extractions: [
              { key: 'pokemonName', jsonPath: 'results[0].name' },
              { key: 'secondPokemon', jsonPath: 'results[1].name' }
            ]
          },
          {
            id: 'step-poke-detail',
            name: '2. Pokémon Részletek Lekérése',
            request: {
              id: 'req-wf-poke-detail',
              name: 'Pokémon Részletek Lekérése',
              method: 'GET',
              url: '{{baseUrl}}/pokemon/{{pokemonName}}',
              headers: [],
              bodyType: 'none',
              body: '',
              formData: [],
              urlEncoded: []
            },
            extractions: [
              { key: 'pokemonId', jsonPath: 'id' },
              { key: 'pokemonSprite', jsonPath: 'sprites.front_default' },
              { key: 'pokemonAbility', jsonPath: 'abilities[0].ability.name' }
            ]
          },
          {
            id: 'step-poke-ability',
            name: '3. Képesség Részletek Lekérése',
            request: {
              id: 'req-wf-poke-ability',
              name: 'Pokémon Képesség Lekérése',
              method: 'GET',
              url: '{{baseUrl}}/ability/{{pokemonAbility}}',
              headers: [],
              bodyType: 'none',
              body: '',
              formData: [],
              urlEncoded: []
            },
            extractions: [
              { key: 'abilityDescription', jsonPath: 'effect_entries[0].effect' }
            ]
          }
        ]
      }
    ];
    this.workflows.set(defaultWorkflows);
    this.saveWorkflows();
  }

  createWorkflow(name: string, description: string): Workflow {
    const newWf: Workflow = {
      id: 'wf-' + Date.now(),
      name,
      description,
      steps: []
    };
    this.workflows.update(wfs => [...wfs, newWf]);
    this.saveWorkflows();
    return newWf;
  }

  deleteWorkflow(id: string) {
    this.workflows.update(wfs => wfs.filter(w => w.id !== id));
    this.saveWorkflows();
  }

  updateWorkflow(workflow: Workflow) {
    this.workflows.update(wfs => wfs.map(w => w.id === workflow.id ? workflow : w));
    this.saveWorkflows();
  }

  /**
   * Helper to resolve path in JSON
   * e.g., results[0].name -> results -> 0 -> name
   */
  resolveJsonPath(obj: any, path: string): any {
    if (!path || !obj) return undefined;
    try {
      // Bracket notation to dot notation
      const cleanPath = path.replace(/\[(\w+)\]/g, '.$1').replace(/^\./, '');
      const keys = cleanPath.split('.');
      let current = obj;
      for (const key of keys) {
        if (current === null || current === undefined) return undefined;
        current = current[key];
      }
      return current;
    } catch {
      return undefined;
    }
  }

  /**
   * Runs the workflow step-by-step using RxJS
   */
  runWorkflow(workflowId: string): Observable<WorkflowRunStatus> {
    const workflow = this.workflows().find(w => w.id === workflowId);
    if (!workflow || workflow.steps.length === 0) {
      throw new Error('Workflow not found or has no steps');
    }

    const steps = workflow.steps;
    
    // Initialize status
    const initialResults: WorkflowStepResult[] = steps.map(s => ({
      stepId: s.id,
      stepName: s.name,
      request: JSON.parse(JSON.stringify(s.request)), // copy original
      response: null,
      status: 'idle',
      extractedVariables: []
    }));

    const statusState: WorkflowRunStatus = {
      workflowId,
      status: 'running',
      currentStepIndex: 0,
      results: initialResults,
      startedAt: Date.now()
    };

    this.runStatus.set({ ...statusState });

    // Subject to emit updates to caller
    const statusSubject = new BehaviorSubject<WorkflowRunStatus>({ ...statusState });

    // Recursively execute steps
    const executeStep = (index: number) => {
      if (index >= steps.length) {
        // Workflow completed successfully
        const finalStatus: WorkflowRunStatus = {
          ...this.runStatus()!,
          status: 'completed',
          completedAt: Date.now()
        };
        this.runStatus.set(finalStatus);
        statusSubject.next(finalStatus);
        statusSubject.complete();
        return;
      }

      const step = steps[index];
      
      // Update step status to running
      this.runStatus.update(s => {
        if (!s) return null;
        const results = [...s.results];
        results[index] = { ...results[index], status: 'running' };
        return { ...s, currentStepIndex: index, results };
      });
      statusSubject.next({ ...this.runStatus()! });

      // Run request runner
      // Note: variables in step.request will be interpolated at run-time in the runner
      this.runner.executeRequest(step.request).subscribe({
        next: (response) => {
          const isSuccess = response.status >= 200 && response.status < 300 && !response.error;
          
          const extractionsPerformed: { key: string; value: any }[] = [];
          
          if (isSuccess && step.extractions.length > 0 && response.body) {
            // Retrieve current environment variables
            const activeEnv = this.envService.activeEnv();
            if (activeEnv) {
              const variables = [...activeEnv.variables];
              
              step.extractions.forEach(rule => {
                if (rule.key.trim() && rule.jsonPath.trim()) {
                  const val = this.resolveJsonPath(response.body, rule.jsonPath.trim());
                  if (val !== undefined && val !== null) {
                    // Update variables
                    const idx = variables.findIndex(v => v.key === rule.key.trim());
                    if (idx !== -1) {
                      variables[idx] = { ...variables[idx], value: String(val) };
                    } else {
                      variables.push({ key: rule.key.trim(), value: String(val), enabled: true });
                    }
                    extractionsPerformed.push({ key: rule.key.trim(), value: val });
                  }
                }
              });

              // Save variables in environment
              this.envService.updateEnvironment(activeEnv.id, activeEnv.name, variables);
            }
          }

          this.runStatus.update(s => {
            if (!s) return null;
            const results = [...s.results];
            results[index] = {
              ...results[index],
              status: isSuccess ? 'success' : 'error',
              response,
              extractedVariables: extractionsPerformed,
              errorMessage: response.error
            };
            return { ...s, results };
          });
          statusSubject.next({ ...this.runStatus()! });

          if (isSuccess) {
            // Continue to next step
            executeStep(index + 1);
          } else {
            // Halt workflow on error
            const failedStatus: WorkflowRunStatus = {
              ...this.runStatus()!,
              status: 'failed',
              completedAt: Date.now()
            };
            this.runStatus.set(failedStatus);
            statusSubject.next(failedStatus);
            statusSubject.complete();
          }
        },
        error: (err) => {
          this.runStatus.update(s => {
            if (!s) return null;
            const results = [...s.results];
            results[index] = {
              ...results[index],
              status: 'error',
              response: null,
              extractedVariables: [],
              errorMessage: err.message || 'Ismeretlen hiba lépett fel a kérés küldésekor'
            };
            return { ...s, results };
          });
          
          const failedStatus: WorkflowRunStatus = {
            ...this.runStatus()!,
            status: 'failed',
            completedAt: Date.now()
          };
          this.runStatus.set(failedStatus);
          statusSubject.next(failedStatus);
          statusSubject.complete();
        }
      });
    };

    // Start with the first step
    executeStep(0);

    return statusSubject.asObservable();
  }
}
