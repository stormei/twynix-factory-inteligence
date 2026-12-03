import type { AssetIdentity } from './factory-model.js';

/** Focused IDTA 02006-3-0 field set, not a complete AAS repository or certified nameplate. */
export interface AssetNameplate {
  schemaVersion: 1;
  productUri?: string;
  productType?: string;
  orderCode?: string;
  articleNumber?: string;
  yearOfConstruction?: string;
  dateOfManufacture?: string;
  countryOfOrigin?: string;
  hardwareVersion?: string;
  firmwareVersion?: string;
  softwareVersion?: string;
}
export const NAMEPLATE_FIELDS = [
  'productUri',
  'productType',
  'orderCode',
  'articleNumber',
  'yearOfConstruction',
  'dateOfManufacture',
  'countryOfOrigin',
  'hardwareVersion',
  'firmwareVersion',
  'softwareVersion',
] as const;

export function validProductUri(value: string): boolean {
  if (!value || value.length > 1024 || /\s/.test(value)) return false;
  if (/^urn:[a-z0-9][a-z0-9-]{0,31}:[^?#]+$/i.test(value)) return true;
  try {
    const url = new URL(value);
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      !!url.hostname &&
      !url.username &&
      !url.password &&
      !url.hash &&
      !url.search
    );
  } catch {
    return false;
  }
}

export function parseAssetNameplate(value: unknown): AssetNameplate {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Nameplate must be an object.');
  const record = value as Record<string, unknown>;
  if (record['schemaVersion'] !== 1) throw new Error('Unsupported nameplate version.');
  const result: AssetNameplate = { schemaVersion: 1 };
  for (const field of NAMEPLATE_FIELDS) {
    const text = record[field];
    if (text === undefined) continue;
    if (
      typeof text !== 'string' ||
      text.length > (field === 'productUri' ? 1024 : 256) ||
      /[\u0000-\u001f]/.test(text)
    )
      throw new Error('Nameplate fields must contain bounded text.');
    if (text.trim()) result[field] = text.trim();
  }
  if (result.productUri && !validProductUri(result.productUri))
    throw new Error(
      'Use an absolute HTTP(S) product URI or URN, without credentials, query or fragment.',
    );
  if (result.yearOfConstruction && !/^\d{4}$/.test(result.yearOfConstruction))
    throw new Error('Construction year must contain four digits.');
  if (
    result.dateOfManufacture &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(result.dateOfManufacture) ||
      !Number.isFinite(Date.parse(result.dateOfManufacture)) ||
      new Date(result.dateOfManufacture).toISOString().slice(0, 10) !== result.dateOfManufacture)
  )
    throw new Error('Use a valid manufacture date.');
  if (result.countryOfOrigin && !/^[A-Z]{2}$/.test(result.countryOfOrigin))
    throw new Error('Use a two-letter uppercase country code.');
  return result;
}

/** AAS 3.0 Submodel draft: omitted mandatory address/markings are not manufactured. */
export function nameplateSubmodelDraft(assetId: string, identity: AssetIdentity) {
  const plate = parseAssetNameplate(identity.nameplate ?? { schemaVersion: 1 });
  const fields: [string, string, string | undefined, string, boolean?][] = [
    ['URIOfTheProduct', '0112/2///61987#ABN590#002', plate.productUri, 'xs:anyURI'],
    ['ManufacturerName', '0112/2///61987#ABA565#009', identity.manufacturer, 'xs:string', true],
    [
      'ManufacturerProductDesignation',
      '0112/2///61987#ABA567#009',
      identity.model,
      'xs:string',
      true,
    ],
    ['ManufacturerProductType', '0112/2///61987#ABA300#008', plate.productType, 'xs:string'],
    ['OrderCodeOfManufacturer', '0112/2///61987#ABA950#008', plate.orderCode, 'xs:string'],
    [
      'ProductArticleNumberOfManufacturer',
      '0112/2///61987#ABA581#007',
      plate.articleNumber,
      'xs:string',
    ],
    ['SerialNumber', '0112/2///61987#ABA951#009', identity.serialNumber, 'xs:string'],
    ['YearOfConstruction', '0112/2///61987#ABP000#002', plate.yearOfConstruction, 'xs:string'],
    ['DateOfManufacture', '0112/2///61987#ABB757#007', plate.dateOfManufacture, 'xs:date'],
    ['CountryOfOrigin', '0112/2///61987#ABP462#001', plate.countryOfOrigin, 'xs:string'],
    ['HardwareVersion', '0112/2///61987#ABA926#008', plate.hardwareVersion, 'xs:string'],
    ['FirmwareVersion', '0112/2///61987#ABA302#006', plate.firmwareVersion, 'xs:string'],
    ['SoftwareVersion', '0112/2///61987#ABA601#008', plate.softwareVersion, 'xs:string'],
  ];
  return {
    modelType: 'Submodel',
    id: `urn:factory:nameplate:${assetId}`,
    idShort: 'Nameplate',
    kind: 'Instance',
    semanticId: {
      type: 'ExternalReference',
      keys: [
        { type: 'GlobalReference', value: 'https://admin-shell.io/idta/nameplate/3/0/Nameplate' },
      ],
    },
    submodelElements: fields
      .filter(([, , value]) => value?.trim())
      .map(([idShort, semantic, value, valueType, multilingual]) => ({
        modelType: multilingual ? 'MultiLanguageProperty' : 'Property',
        idShort,
        semanticId: {
          type: 'ExternalReference',
          keys: [{ type: 'GlobalReference', value: semantic }],
        },
        ...(multilingual ? { value: [{ language: 'en', text: value }] } : { valueType, value }),
      })),
  };
}
