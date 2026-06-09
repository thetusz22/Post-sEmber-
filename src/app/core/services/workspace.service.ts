import { Injectable, inject, signal, computed } from '@angular/core';
import { RequestModel, ResponseModel, RequestRunnerService } from './request-runner.service';
import { HistoryService } from './history.service';

export interface RequestTab {
  id: string;
  name: string;
  request: RequestModel;
  response: ResponseModel | null;
  loading: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class WorkspaceService {
  private runner = inject(RequestRunnerService);
  private historyService = inject(HistoryService);

  // Signal for tabs list
  tabs = signal<RequestTab[]>([]);
  activeTabId = signal<string | null>(null);

  // Computed active tab
  activeTab = computed(() => {
    const activeId = this.activeTabId();
    if (!activeId) return null;
    return this.tabs().find(t => t.id === activeId) || null;
  });

  constructor() {
    this.initDefaultTab();
  }

  private initDefaultTab() {
    this.addTab();
  }

  createDefaultRequest(name = 'Új Kérés'): RequestModel {
    return {
      id: 'req-' + Date.now(),
      name,
      method: 'GET',
      url: '{{baseUrl}}/pokemon?limit={{limit}}',
      headers: [
        { key: 'Accept', value: 'application/json', enabled: true }
      ],
      bodyType: 'none',
      body: '{\n  "name": "mew"\n}',
      formData: [],
      urlEncoded: []
    };
  }

  addTab(request?: RequestModel): string {
    const tabId = 'tab-' + Date.now() + Math.random().toString(36).substr(2, 4);
    const req = request ? JSON.parse(JSON.stringify(request)) : this.createDefaultRequest();
    
    const newTab: RequestTab = {
      id: tabId,
      name: req.name,
      request: req,
      response: null,
      loading: false
    };

    this.tabs.update(tList => [...tList, newTab]);
    this.activeTabId.set(tabId);
    return tabId;
  }

  closeTab(tabId: string, event?: Event) {
    if (event) {
      event.stopPropagation();
    }

    const currentTabs = this.tabs();
    const index = currentTabs.findIndex(t => t.id === tabId);
    
    if (index === -1) return;

    this.tabs.update(tList => tList.filter(t => t.id !== tabId));

    // If we closed the active tab, switch to another
    if (this.activeTabId() === tabId) {
      const remainingTabs = this.tabs();
      if (remainingTabs.length > 0) {
        // Switch to adjacent tab
        const nextActiveIdx = Math.max(0, index - 1);
        this.activeTabId.set(remainingTabs[nextActiveIdx].id);
      } else {
        // If no tabs left, add a fresh one
        this.initDefaultTab();
      }
    }
  }

  selectTab(tabId: string) {
    this.activeTabId.set(tabId);
  }

  updateActiveRequest(updatedRequest: RequestModel) {
    const activeId = this.activeTabId();
    if (!activeId) return;

    this.tabs.update(tList => tList.map(t => {
      if (t.id === activeId) {
        return {
          ...t,
          name: updatedRequest.name || t.name,
          request: { ...updatedRequest }
        };
      }
      return t;
    }));
  }

  loadRequest(request: RequestModel) {
    // Search if this request is already open in a tab, otherwise open in new tab
    const openTab = this.tabs().find(t => t.request.id === request.id);
    if (openTab) {
      this.activeTabId.set(openTab.id);
    } else {
      this.addTab(request);
    }
  }

  runActiveRequest() {
    const tab = this.activeTab();
    if (!tab || tab.loading) return;

    // Set tab loading to true
    this.tabs.update(tList => tList.map(t => {
      if (t.id === tab.id) {
        return { ...t, loading: true, response: null };
      }
      return t;
    }));

    this.runner.executeRequest(tab.request).subscribe({
      next: (res) => {
        // Update tab with response
        this.tabs.update(tList => tList.map(t => {
          if (t.id === tab.id) {
            return { ...t, loading: false, response: res };
          }
          return t;
        }));

        // Add to history
        this.historyService.addToHistory(tab.request, res);
      },
      error: (err) => {
        const errorResponse: ResponseModel = {
          status: 0,
          statusText: 'Hálózati Hiba',
          headers: [],
          body: null,
          time: 0,
          size: 0,
          error: err.message || 'Kérés futtatási hiba'
        };

        this.tabs.update(tList => tList.map(t => {
          if (t.id === tab.id) {
            return { ...t, loading: false, response: errorResponse };
          }
          return t;
        }));

        this.historyService.addToHistory(tab.request, errorResponse);
      }
    });
  }
}
