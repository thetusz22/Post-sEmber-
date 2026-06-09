import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';

// Services
import { WorkspaceService } from './core/services/workspace.service';
import { HistoryService, Collection, HistoryEntry } from './core/services/history.service';
import { EnvironmentService } from './core/services/environment.service';
import { WorkflowService } from './core/services/workflow.service';

// Components
import { RequestTabsComponent } from './components/request-tabs/request-tabs.component';
import { RequestEditorComponent } from './components/request-editor/request-editor.component';
import { ResponseViewerComponent } from './components/response-viewer/response-viewer.component';
import { WorkflowRunnerComponent } from './components/workflow-runner/workflow-runner.component';
import { EnvironmentManagerComponent } from './components/environment-manager/environment-manager.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RequestTabsComponent,
    RequestEditorComponent,
    ResponseViewerComponent,
    WorkflowRunnerComponent,
    EnvironmentManagerComponent
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  wsService = inject(WorkspaceService);
  historyService = inject(HistoryService);
  envService = inject(EnvironmentService);
  workflowService = inject(WorkflowService);

  // Active view: request runner or workflows
  activeView = signal<'runner' | 'workflows'>('runner');

  // Environment Manager Modal Toggle
  showEnvManager = signal(false);

  // Selected collection in sidebar for display toggling
  expandedCollections = signal<Set<string>>(new Set(['col-fun-apis']));

  toggleCollection(id: string) {
    this.expandedCollections.update(set => {
      const newSet = new Set(set);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  }

  formatTime(timestamp: number): string {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  getMethodBadgeClass(method: string): string {
    switch (method.toUpperCase()) {
      case 'GET': return 'text-emerald-400 bg-emerald-950/40 border border-emerald-900/30';
      case 'POST': return 'text-amber-400 bg-amber-950/40 border border-amber-900/30';
      case 'PUT': return 'text-sky-400 bg-sky-950/40 border border-sky-900/30';
      case 'DELETE': return 'text-rose-400 bg-rose-950/40 border border-rose-900/30';
      default: return 'text-zinc-400 bg-zinc-800';
    }
  }

  getStatusClass(status: number): string {
    if (status >= 200 && status < 300) return 'text-emerald-400 font-semibold';
    if (status >= 400) return 'text-rose-400 font-semibold';
    return 'text-zinc-400';
  }
}
