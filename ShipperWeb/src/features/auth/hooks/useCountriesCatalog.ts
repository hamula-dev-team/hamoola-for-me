import { useEffect, useState } from 'react';
import {
  type CountryCatalogItem,
  fetchCountriesCatalogApi,
} from '../../../shared/api/identityAuthApi.ts';
import type { AppIconName } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type CountryOption,
  DEFAULT_COUNTRY_PLACEHOLDER,
} from '../../../shared/validation/validators.ts';

const FLAG_BY_ISO: Record<string, AppIconName> = {
  YE: 'flagYe',
  SA: 'flagSa',
  AE: 'flagAe',
  OM: 'flagOm',
};

function mapCountryItem(item: CountryCatalogItem): CountryOption {
  const iso = item.code.trim().toUpperCase();
  return {
    isoCode: iso,
    dialCode: item.dialCode,
    countryNameAr: item.countryNameAr,
    countryNameEn: item.countryNameEn,
    flagIcon: FLAG_BY_ISO[iso],
    minLength: item.phoneMinLength,
    maxLength: item.phoneMaxLength,
    placeholder: '0'.repeat(Math.min(Math.max(item.phoneMinLength, 7), 10)),
  };
}

export function useCountriesCatalog(language: string): CountryOption[] {
  const [countries, setCountries] = useState<CountryOption[]>([
    DEFAULT_COUNTRY_PLACEHOLDER,
  ]);

  useEffect(() => {
    let active = true;
    void fetchCountriesCatalogApi(language).then((res) => {
      if (!active || !res.ok || !res.data || res.data.length === 0) return;
      setCountries(res.data.map(mapCountryItem));
    });
    return () => {
      active = false;
    };
  }, [language]);

  return countries;
}
