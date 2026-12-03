import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MachineTemplates } from '../../core/api/machine-templates.js';
import { OperationNotifications } from '../../shared/ui/operation-snackbar.js';
import {
  TelemetrySourcePicker,
  type TelemetrySelection,
} from '../telemetry/telemetry-source-picker.js';
import type { FactoryModel } from '../model/factory-model.js';
import { parsePortableMachineTemplate } from '../model/machine-template.js';
import type { TemplateBinding } from '../model/machine-template.js';

@Component({
  selector: 'factory-machine-template-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, TelemetrySourcePicker],
  styleUrls: ['./machine-editor-dialog.scss', './machine-template-dialog.scss'],
  template: `<form [formGroup]="form" (ngSubmit)="submit()">
    <header class="dialog-heading">
      <h2 mat-dialog-title>
        {{ data.machineId ? 'Save asset template' : 'Create from template' }}
      </h2>
      <button
        class="close-dialog"
        mat-dialog-close
        type="button"
        [disabled]="busy()"
        aria-label="Close dialog"
      >
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </header>
    <mat-dialog-content>
      @if (!data.machineId) {
        <label class="twx-field"
          ><span>Template</span
          ><select
            class="twx-input"
            [value]="chosenId()"
            [disabled]="busy()"
            (change)="chooseTemplate($any($event.target).value)"
          >
            <option value="">Choose template</option>
            @for (template of templates(); track template.id) {
              <option [value]="template.id">{{ template.label || template.name }}</option>
            }
          </select></label
        >
        <label class="twx-field"
          ><span>Or import a template</span
          ><input
            type="file"
            accept="application/json,.json"
            [disabled]="busy()"
            (change)="importFile($event)"
        /></label>
        @if (importName()) {
          <p>{{ importName() }}</p>
        }
        @if (!busy() && !templates().length && !error()) {
          <p>No templates yet. Save one from an asset’s actions menu.</p>
        }
      }
      <label class="twx-field"
        ><span>{{ data.machineId ? 'Template name' : 'Technical name' }}</span
        ><input
          class="twx-input"
          formControlName="name"
          maxlength="128"
          required
          [readOnly]="busy()"
      /></label>
      @if (!data.machineId) {
        <label class="twx-field"
          ><span>Display name <small>Optional</small></span
          ><input class="twx-input" formControlName="label" maxlength="128" [readOnly]="busy()"
        /></label>
        @if (model(); as selected) {
          <h3>
            Measurement sources
            <small>{{ bindingsCount() }} / {{ selected.telemetry.length }} connected</small>
          </h3>
          @for (measurement of selected.telemetry; track measurement.id) {
            <section class="binding-summary template-binding">
              <strong>{{ measurement.name }}</strong
              ><factory-telemetry-source-picker
                [includeEntityViews]="true"
                mode="picker"
                [disabled]="busy()"
                (selected)="bind(measurement.id, $event)"
              />
              @if (bindingLabel(measurement.id); as label) {
                <code>{{ label }}</code>
              }
            </section>
          }
          <p>State mapping, calendar and cameras are configured separately on the new asset.</p>
        }
      } @else {
        <p>
          Copies measurement settings, static attributes and measurement dashboard layouts. Sources
          must be selected when creating a machine.
        </p>
      }
      @if (busy()) {
        <p role="status">{{ busyLabel() }}</p>
      }
      @if (error()) {
        <p class="field-error" role="alert">{{ error() }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end"
      ><button mat-button mat-dialog-close type="button" [disabled]="busy()">Cancel</button
      ><button
        mat-flat-button
        type="submit"
        [disabled]="busy() || form.invalid || (!data.machineId && !ready())"
      >
        {{ data.machineId ? 'Save template' : 'Create asset' }}
      </button></mat-dialog-actions
    >
  </form>`,
})
export class MachineTemplateDialog implements OnInit {
  readonly data = inject<{ machineId?: string }>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<MachineTemplateDialog, { id: string }>);
  private readonly api = inject(MachineTemplates);
  private readonly notifications = inject(OperationNotifications);
  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(128)],
    }),
    label: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(128)] }),
  });
  protected readonly templates = signal<Array<{ id: string; name?: string; label?: string }>>([]);
  protected readonly model = signal<FactoryModel | null>(null);
  protected readonly busy = signal(false);
  protected readonly busyLabel = signal('Loading templates…');
  protected readonly error = signal('');
  private templateId = '';
  protected readonly chosenId = signal('');
  protected readonly importName = signal('');
  protected readonly bindingsCount = computed(() => this.bindings().length);
  private readonly bindings = signal<TemplateBinding[]>([]);
  protected readonly ready = computed(
    () => !!this.model() && this.bindings().length === this.model()!.telemetry.length,
  );
  async ngOnInit() {
    if (this.data.machineId) return;
    this.busy.set(true);
    try {
      this.templates.set(await this.api.list());
    } catch {
      this.error.set('Could not load templates. Close and try again.');
    } finally {
      this.busy.set(false);
    }
  }
  protected async chooseTemplate(id: string) {
    this.model.set(null);
    this.bindings.set([]);
    this.templateId = id;
    this.chosenId.set(id);
    this.importName.set('');
    this.error.set('');
    if (!id) return;
    this.busy.set(true);
    this.busyLabel.set('Loading template…');
    try {
      this.model.set(await this.api.load(id));
    } catch {
      this.error.set('Could not load this template.');
    } finally {
      this.busy.set(false);
    }
  }
  protected async importFile(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || this.busy()) return;
    this.model.set(null);
    this.bindings.set([]);
    this.templateId = '';
    this.chosenId.set('');
    this.importName.set('');
    this.error.set('');
    if (file.size > 1000000) {
      this.error.set('Template files must be smaller than 1 MB.');
      return;
    }
    this.busy.set(true);
    try {
      const imported = parsePortableMachineTemplate(JSON.parse(await file.text()));
      this.model.set(imported.model);
      this.importName.set(imported.name);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Invalid template file.');
    } finally {
      this.busy.set(false);
    }
  }
  protected bind(id: string, selection: TelemetrySelection) {
    if (!selection.key) return;
    this.bindings.update((items) => [
      ...items.filter((b) => b.id !== id),
      { id, entityId: selection.source.id, key: selection.key! },
    ]);
  }
  protected bindingLabel(id: string) {
    return this.bindings().find((b) => b.id === id)?.key ?? '';
  }
  protected async submit() {
    if (this.busy() || this.form.invalid) return;
    this.busy.set(true);
    this.ref.disableClose = true;
    this.error.set('');
    this.busyLabel.set('Saving and verifying…');
    try {
      const value = this.form.getRawValue();
      if (this.data.machineId) {
        await this.api.saveFromMachine(this.data.machineId, value.name);
        this.notifications.success('Asset template saved.');
        this.ref.close();
      } else {
        const { machine, warning } = await this.api.create(
          this.templateId,
          value.name,
          value.label,
          this.bindings(),
          this.model() ?? undefined,
        );
        if (warning) this.notifications.warning(warning);
        else this.notifications.success('Asset created from template.');
        this.ref.close({ id: machine.id });
      }
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'Could not save. Check permissions and retry.',
      );
      this.notifications.failure(this.error());
    } finally {
      this.busy.set(false);
      this.ref.disableClose = false;
    }
  }
}
