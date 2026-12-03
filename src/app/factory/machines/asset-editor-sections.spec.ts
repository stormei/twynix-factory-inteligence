import { TestBed } from '@angular/core/testing';
import { describe, it, expect, vi } from 'vitest';
import { AssetDetailsSection } from './asset-details-section';
import { AssetAttributesSection } from './asset-attributes-section';
import { AssetCamerasSection } from './asset-cameras-section';
import { createAssetDetailsForm } from './asset-details-form';
import type { MachineCamera } from '../model/factory-model';

describe('extracted asset sections', () => {
  it('edits the original typed form without creating a parallel identity draft', async () => {
    const form = createAssetDetailsForm();
    form.patchValue({ name: 'M1', label: 'Mill', manufacturer: 'Existing' });
    const fixture = TestBed.createComponent(AssetDetailsSection);
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('machineId', 'asset');
    await fixture.whenStable();
    const name = fixture.nativeElement.querySelector(
      '[formControlName="name"]',
    ) as HTMLInputElement;
    name.value = 'M2';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(form.getRawValue()).toMatchObject({
      name: 'M2',
      label: 'Mill',
      manufacturer: 'Existing',
    });
    name.value = '';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    name.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(form.controls.name.invalid).toBe(true);
    expect(fixture.nativeElement.querySelector('#asset-name-error')?.textContent).toContain(
      'Enter an asset name',
    );
    expect(name.required).toBe(true);
  });
  it('preserves monitoring locks and location permissions in the details view', async () => {
    const fixture = TestBed.createComponent(AssetDetailsSection);
    fixture.componentRef.setInput('form', createAssetDetailsForm());
    fixture.componentRef.setInput('machineId', 'asset');
    fixture.componentRef.setInput('machineFeaturesConfigured', true);
    fixture.componentRef.setInput('canMove', false);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Machine state and availability');
    expect(fixture.nativeElement.textContent).not.toContain('Change location');
    expect(fixture.nativeElement.querySelector('[formControlName="equipmentType"]')).not.toBeNull();
    const requested = vi.fn();
    fixture.componentInstance.moveRequested.subscribe(requested);
    fixture.componentRef.setInput('canMove', true);
    await fixture.whenStable();
    const button = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.trim() === 'Change location')!;
    button.click();
    expect(requested).toHaveBeenCalledOnce();
    fixture.componentRef.setInput('saving', true);
    await fixture.whenStable();
    expect(button.disabled).toBe(true);
  });
  it('retains typed attribute controls, selection and busy protection', async () => {
    const fixture = TestBed.createComponent(AssetAttributesSection);
    fixture.componentRef.setInput('entries', [
      ['text', 'old'],
      ['count', 0],
      ['enabled', false],
    ]);
    fixture.componentRef.setInput('selectedId', 'attribute:count');
    await fixture.whenStable();
    expect(
      fixture.nativeElement
        .querySelector('#property-attribute\\:count')
        .classList.contains('property-selected'),
    ).toBe(true);
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    const count = fixture.nativeElement.querySelector(
      '[aria-label="count value"]',
    ) as HTMLInputElement;
    expect(count.type).toBe('number');
    count.value = '5';
    count.dispatchEvent(new Event('change', { bubbles: true }));
    expect(changed).toHaveBeenCalledWith(expect.objectContaining({ key: 'count', previous: 0 }));
    const enabled = fixture.nativeElement.querySelector(
      '[aria-label="enabled value"]',
    ) as HTMLSelectElement;
    expect(enabled.value).toBe('false');
    fixture.componentRef.setInput('saving', true);
    await fixture.whenStable();
    expect(count.disabled).toBe(true);
    expect(enabled.disabled).toBe(true);
    expect(
      (fixture.nativeElement.querySelector('[aria-label="Remove count"]') as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
  it('preserves camera source-use protection and save/discard enablement', async () => {
    const camera: MachineCamera = {
      id: 'camera',
      name: 'Machine camera',
      cameraAssetId: 'source',
      refreshIntervalMs: 5000,
      fit: 'contain',
    };
    const fixture = TestBed.createComponent(AssetCamerasSection);
    fixture.componentRef.setInput('cameras', [camera]);
    fixture.componentRef.setInput('selectedCamera', camera);
    fixture.componentRef.setInput('usedCameraIds', new Set(['camera']));
    fixture.componentRef.setInput('active', false);
    await fixture.whenStable();
    const buttons = () =>
      Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>);
    const button = (name: string) =>
      buttons().find((button) => button.textContent?.trim() === name)!;
    expect(button('Remove camera').disabled).toBe(true);
    expect(button('Save cameras').disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('factory-camera-viewer')).toBeNull();
    fixture.componentRef.setInput('dirty', true);
    await fixture.whenStable();
    expect(button('Save cameras').disabled).toBe(false);
    expect(button('Discard').disabled).toBe(false);
    const configured = vi.fn();
    fixture.componentInstance.configure.subscribe(configured);
    button('Configure camera').click();
    expect(configured).toHaveBeenCalledWith(camera);
    fixture.componentRef.setInput('saving', true);
    await fixture.whenStable();
    expect(button('Configure camera').disabled).toBe(true);
  });
});
