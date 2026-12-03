/** The package ships declarations but does not expose them in its exports map.
 * Describe only the catalogue metadata used by this application. */
declare module '@qudtlib/allunits' {
  interface LabelledResource {
    readonly iri: string;
    readonly labels: { text: string; languageTag: string }[];
  }
  interface CatalogUnit extends LabelledResource {
    readonly symbol?: string;
    readonly quantityKinds: LabelledResource[];
  }
  export const Units: Readonly<Record<string, CatalogUnit>>;
}
