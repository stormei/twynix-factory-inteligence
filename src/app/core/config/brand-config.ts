/**
 * Default customer branding for this deployment. Keep product UI independent
 * of customer identity so another deployment can replace these values later.
 */
export interface FactoryBrandConfig {
  organizationName: string;
  productName: string;
  /** Empty string hides the monogram; a configured logo takes precedence. */
  monogram: string;
  logoUrl?: string;
  /** Independent display scales (%); old settings use 100 in both contexts. */
  logoScale?: { topbar: number; login: number };
  showOrganizationName?: boolean;
  showProductName?: boolean;
  theme: {
    primary: string;
    primaryStrong: string;
    headerSurface: string;
  };
}

export const FACTORY_BRAND: FactoryBrandConfig = {
  organizationName: 'Brunvoll',
  productName: 'Factory Intelligence',
  monogram: 'BF',
  logoScale: { topbar: 100, login: 100 },
  showOrganizationName: true,
  showProductName: true,
  theme: {
    primary: '#007cbb',
    primaryStrong: '#0f4c81',
    headerSurface: '#072746',
  },
};
