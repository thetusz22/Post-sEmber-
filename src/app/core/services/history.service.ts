import { Injectable, signal } from '@angular/core';
import { RequestModel, ResponseModel } from './request-runner.service';

export interface HistoryEntry {
  id: string;
  timestamp: number;
  request: RequestModel;
  response: ResponseModel;
}

export interface Collection {
  id: string;
  name: string;
  requests: RequestModel[];
}

@Injectable({
  providedIn: 'root'
})
export class HistoryService {
  private readonly HISTORY_KEY = 'api_runner_history';
  private readonly COLLECTIONS_KEY = 'api_runner_collections';
  private readonly MAX_HISTORY_ITEMS = 50;

  // Signals
  history = signal<HistoryEntry[]>([]);
  collections = signal<Collection[]>([]);

  constructor() {
    this.loadData();
  }

  private loadData() {
    try {
      const storedHistory = localStorage.getItem(this.HISTORY_KEY);
      if (storedHistory) {
        this.history.set(JSON.parse(storedHistory));
      }

      const storedCollections = localStorage.getItem(this.COLLECTIONS_KEY);
      if (storedCollections) {
        this.collections.set(JSON.parse(storedCollections));
      } else {
        // Seed default collections with fun APIs
        this.seedDefaultCollections();
      }
    } catch (e) {
      console.error('Failed to load history or collections', e);
    }
  }

  private saveData() {
    localStorage.setItem(this.HISTORY_KEY, JSON.stringify(this.history()));
    localStorage.setItem(this.COLLECTIONS_KEY, JSON.stringify(this.collections()));
  }

  private seedDefaultCollections() {
    const defaultCollections: Collection[] = [
      {
        id: 'col-fun-apis',
        name: 'Fun APIs (Próbálgatáshoz)',
        requests: [
          {
            id: 'req-poke-list',
            name: 'Pokémont lista lekérése',
            method: 'GET',
            url: '{{baseUrl}}/pokemon?limit={{limit}}',
            headers: [],
            bodyType: 'none',
            body: '',
            formData: [],
            urlEncoded: []
          },
          {
            id: 'req-poke-detail',
            name: 'Kiválasztott Pokémon adatai',
            method: 'GET',
            url: '{{baseUrl}}/pokemon/{{pokemonName}}',
            headers: [],
            bodyType: 'none',
            body: '',
            formData: [],
            urlEncoded: []
          },
          {
            id: 'req-joke',
            name: 'Véletlenszerű vicc',
            method: 'GET',
            url: 'https://official-joke-api.appspot.com/random_joke',
            headers: [],
            bodyType: 'none',
            body: '',
            formData: [],
            urlEncoded: []
          },
          {
            id: 'req-cat-fact',
            name: 'Macskás tények lekérése',
            method: 'GET',
            url: 'https://catfact.ninja/fact',
            headers: [],
            bodyType: 'none',
            body: '',
            formData: [],
            urlEncoded: []
          }
        ]
      }
    ];
    this.collections.set(defaultCollections);
    this.saveData();
  }

  addToHistory(request: RequestModel, response: ResponseModel) {
    // Clone request to save its snapshot
    const reqSnapshot = JSON.parse(JSON.stringify(request));
    
    const entry: HistoryEntry = {
      id: 'hist-' + Date.now(),
      timestamp: Date.now(),
      request: reqSnapshot,
      response: {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        body: response.body,
        time: response.time,
        size: response.size,
        error: response.error,
        rawResponse: response.rawResponse
      }
    };

    this.history.update(list => {
      const updated = [entry, ...list];
      if (updated.length > this.MAX_HISTORY_ITEMS) {
        return updated.slice(0, this.MAX_HISTORY_ITEMS);
      }
      return updated;
    });

    this.saveData();
  }

  clearHistory() {
    this.history.set([]);
    this.saveData();
  }

  deleteHistoryEntry(id: string) {
    this.history.update(list => list.filter(item => item.id !== id));
    this.saveData();
  }

  createCollection(name: string): Collection {
    const newCol: Collection = {
      id: 'col-' + Date.now(),
      name,
      requests: []
    };
    this.collections.update(cols => [...cols, newCol]);
    this.saveData();
    return newCol;
  }

  deleteCollection(id: string) {
    this.collections.update(cols => cols.filter(c => c.id !== id));
    this.saveData();
  }

  saveRequestToCollection(collectionId: string, request: RequestModel) {
    const reqSnapshot = JSON.parse(JSON.stringify(request));
    // Give it a new unique id inside the collection
    reqSnapshot.id = 'req-saved-' + Date.now();

    this.collections.update(cols => cols.map(c => {
      if (c.id === collectionId) {
        // If request with same name exists, we can overwrite or append. Let's append or overwrite.
        const nameExists = c.requests.some(r => r.name === request.name);
        let requests = c.requests;
        if (nameExists) {
          requests = c.requests.map(r => r.name === request.name ? reqSnapshot : r);
        } else {
          requests = [...c.requests, reqSnapshot];
        }
        return { ...c, requests };
      }
      return c;
    }));
    this.saveData();
  }

  removeRequestFromCollection(collectionId: string, requestId: string) {
    this.collections.update(cols => cols.map(c => {
      if (c.id === collectionId) {
        return { ...c, requests: c.requests.filter(r => r.id !== requestId) };
      }
      return c;
    }));
    this.saveData();
  }
}
