import { Component, input, output } from '@angular/core';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
type AttributeValue = string | number | boolean;
@Component({
  selector: 'factory-asset-attributes-section',
  imports: [MatInputModule, MatButtonModule],
  templateUrl: './asset-attributes-section.html',
  styleUrl: './asset-attributes-section.scss',
})
export class AssetAttributesSection {
  readonly entries = input<readonly [string, AttributeValue][]>([]);
  readonly selectedId = input('');
  readonly saving = input(false);
  readonly error = input('');
  readonly add = output<void>();
  readonly remove = output<string>();
  readonly changed = output<{ key: string; previous: AttributeValue; event: Event }>();
  valueType(value: AttributeValue): string {
    return typeof value;
  }
}
