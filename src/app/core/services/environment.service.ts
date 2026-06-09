import { Injectable, signal, computed } from '@angular/core';

export interface EnvVariable {
  key: string;
  value: string;
  enabled: boolean;
}

export interface Environment {
  id: string;
  name: string;
  variables: EnvVariable[];
}

@Injectable({
  providedIn: 'root'
})
export class EnvironmentService {
  private readonly STORAGE_KEY = 'api_runner_environments';
  private readonly ACTIVE_ID_KEY = 'api_runner_active_env_id';

  // Signals for state management
  environments = signal<Environment[]>([]);
  activeEnvId = signal<string | null>(null);

  // Computed active environment
  activeEnv = computed(() => {
    const activeId = this.activeEnvId();
    if (!activeId) return null;
    return this.environments().find(e => e.id === activeId) || null;
  });

  // Flat key-value map of active variables for quick replacement
  activeVariablesMap = computed(() => {
    const env = this.activeEnv();
    const map = new Map<string, string>();
    if (env) {
      env.variables.forEach(v => {
        if (v.enabled && v.key.trim()) {
          map.set(v.key.trim(), v.value);
        }
      });
    }
    return map;
  });

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      const activeId = localStorage.getItem(this.ACTIVE_ID_KEY);
      
      if (stored) {
        this.environments.set(JSON.parse(stored));
      } else {
        // Seed a default environment
        const defaultEnv: Environment = {
          id: 'env-default',
          name: 'Példa Környezet',
          variables: [
            { key: 'baseUrl', value: 'https://pokeapi.co/api/v2', enabled: true },
            { key: 'limit', value: '5', enabled: true },
            { key: 'pokemonName', value: 'ditto', enabled: true }
          ]
        };
        this.environments.set([defaultEnv]);
      }

      if (activeId) {
        this.activeEnvId.set(activeId);
      } else if (this.environments().length > 0) {
        this.activeEnvId.set(this.environments()[0].id);
      }
    } catch (e) {
      console.error('Failed to load environments from storage', e);
    }
  }

  private saveToStorage() {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.environments()));
    const activeId = this.activeEnvId();
    if (activeId) {
      localStorage.setItem(this.ACTIVE_ID_KEY, activeId);
    } else {
      localStorage.removeItem(this.ACTIVE_ID_KEY);
    }
  }

  addEnvironment(name: string): Environment {
    const newEnv: Environment = {
      id: 'env-' + Date.now(),
      name,
      variables: []
    };
    this.environments.update(envs => [...envs, newEnv]);
    this.saveToStorage();
    return newEnv;
  }

  removeEnvironment(id: string) {
    this.environments.update(envs => envs.filter(e => e.id !== id));
    if (this.activeEnvId() === id) {
      const remaining = this.environments();
      this.activeEnvId.set(remaining.length > 0 ? remaining[0].id : null);
    }
    this.saveToStorage();
  }

  updateEnvironment(id: string, name: string, variables: EnvVariable[]) {
    this.environments.update(envs => envs.map(e => {
      if (e.id === id) {
        return { ...e, name, variables: [...variables] };
      }
      return e;
    }));
    this.saveToStorage();
  }

  setActiveEnvironment(id: string | null) {
    this.activeEnvId.set(id);
    this.saveToStorage();
  }

  /**
   * Substitutes placehoders like {{variableName}} with values from active variables.
   * Supports nested templates up to a depth of 3 to avoid infinite loops.
   */
  interpolate(value: string): string {
    if (!value) return '';
    
    let result = value;
    const map = this.activeVariablesMap();
    let iterations = 0;
    const pattern = /\{\{([^}]+)\}\}/g;

    while (pattern.test(result) && iterations < 3) {
      result = result.replace(pattern, (match, key) => {
        const trimmedKey = key.trim();
        if (map.has(trimmedKey)) {
          return map.get(trimmedKey) || '';
        }
        return match; // Return as is if variable not found
      });
      iterations++;
    }
    return result;
  }

  /**
   * Recursively interpolates an object, array, or string.
   */
  interpolateObject(obj: any): any {
    if (typeof obj === 'string') {
      return this.interpolate(obj);
    }
    if (Array.isArray(obj)) {
      return obj.map(item => this.interpolateObject(item));
    }
    if (obj !== null && typeof obj === 'object') {
      const result: any = {};
      for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
          result[key] = this.interpolateObject(obj[key]);
        }
      }
      return result;
    }
    return obj;
  }
}
