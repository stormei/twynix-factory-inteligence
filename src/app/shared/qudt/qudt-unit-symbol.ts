import { Pipe, PipeTransform, inject } from '@angular/core';
import { QudtCatalog } from './qudt-catalog.js';
@Pipe({ name: 'qudtUnitSymbol', pure: false })
export class QudtUnitSymbol implements PipeTransform {
  private readonly catalog = inject(QudtCatalog);
  transform(iri: string | undefined): string {
    return this.catalog.symbol(iri);
  }
}
