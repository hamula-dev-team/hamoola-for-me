import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/create_shipment_controller.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/location_stop_card.dart';

/// Opens the Country -> L1/L2 Region -> City/LogisticsHub -> District stop picker sheet.
Future<LocationStopDraft?> showLocationStopPickerSheet({
  required BuildContext context,
  required CreateShipmentController controller,
  LocationStopDraft? current,
}) {
  return showModalBottomSheet<LocationStopDraft>(
    context: context,
    isScrollControlled: true,
    backgroundColor: ShipperColors.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
    ),
    builder: (_) => _LocationStopSheetBody(
      controller: controller,
      current: current,
    ),
  );
}

class _LocationStopSheetBody extends StatefulWidget {
  const _LocationStopSheetBody({
    required this.controller,
    required this.current,
  });

  final CreateShipmentController controller;
  final LocationStopDraft? current;

  @override
  State<_LocationStopSheetBody> createState() => _LocationStopSheetBodyState();
}

class _LocationStopSheetBodyState extends State<_LocationStopSheetBody> {
  late final TextEditingController _customLocationController;
  late final TextEditingController _addressController;
  late final TextEditingController _contactNameController;
  late final TextEditingController _contactPhoneController;

  late List<CatalogCountry> _countries;
  late CatalogCountry _selectedCountry;
  late List<CatalogRegion> _l1Regions;
  CatalogRegion? _selectedL1Region;
  late List<CatalogRegion> _l2Regions;
  CatalogRegion? _selectedL2Region;

  bool _pickLogisticsHub = false;
  late List<CatalogCity> _regionCities;
  CatalogCity? _selectedCity;
  late List<CatalogLogisticsHub> _regionHubs;
  CatalogLogisticsHub? _selectedHub;
  late List<CatalogDistrict> _cityDistricts;
  CatalogDistrict? _selectedDistrict;
  bool _initialized = false;

  @override
  void initState() {
    super.initState();
    final cur = widget.current;
    _customLocationController = TextEditingController(
      text: cur?.customCityName ?? cur?.customDistrictName ?? '',
    );
    _addressController = TextEditingController(text: cur?.address ?? '');
    _contactNameController = TextEditingController(text: cur?.contactName ?? '');
    _contactPhoneController = TextEditingController(text: cur?.contactPhone ?? '');
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_initialized) return;
    _initialized = true;
    _hydrateSelections(Localizations.localeOf(context).languageCode == 'ar');
  }

  void _hydrateSelections(bool isArabic) {
    final c = widget.controller;
    final cur = widget.current;
    _countries = c.catalogCountries.isNotEmpty
        ? c.catalogCountries
        : GeographyCatalogSnapshot.baselineFallback.countries;

    final allRegions = c.catalogRegions.isNotEmpty
        ? c.catalogRegions
        : GeographyCatalogSnapshot.baselineFallback.regions;
    final curRegion = allRegions.cast<CatalogRegion?>().firstWhere(
          (r) => r?.regionId == cur?.regionId,
          orElse: () => null,
        );
    final initialCountryId = cur?.countryId ?? curRegion?.countryId;
    _selectedCountry = _countries.firstWhere(
      (ct) => ct.countryId == initialCountryId,
      orElse: () => _countries.first,
    );

    _refreshL1Regions(preferredRegion: curRegion);

    final activeRegionId =
        _selectedL2Region?.regionId ?? _selectedL1Region?.regionId ?? '';
    _loadScopeOptions(activeRegionId);

    if (cur?.isLogisticsHub == true && _regionHubs.isNotEmpty) {
      _pickLogisticsHub = true;
      _selectedHub = _regionHubs.firstWhere(
        (h) => h.hubId == cur!.logisticsHubId,
        orElse: () => _regionHubs.first,
      );
    } else if (_regionCities.isNotEmpty) {
      _selectedCity = _regionCities.firstWhere(
        (city) => city.cityId == cur?.cityId,
        orElse: () => _regionCities.first,
      );
      _cityDistricts = c.districtsForCity(_selectedCity!.cityId);
      if (cur?.districtId != null) {
        for (final d in _cityDistricts) {
          if (d.districtId == cur!.districtId) {
            _selectedDistrict = d;
            break;
          }
        }
      }
    }

    if (_addressController.text.trim().isEmpty) {
      _addressController.text = _pickLogisticsHub && _selectedHub != null
          ? _selectedHub!.label(isArabic)
          : (_selectedCity?.defaultAddress(isArabic) ?? '');
    }
  }

  void _refreshL1Regions({CatalogRegion? preferredRegion}) {
    final c = widget.controller;
    _l1Regions = c.level1RegionsForCountry(_selectedCountry.countryId);
    if (_l1Regions.isEmpty) {
      _l1Regions = c.catalogRegions.isNotEmpty
          ? c.catalogRegions.where((r) => r.adminLevel == 1).toList()
          : GeographyCatalogSnapshot.baselineFallback.regions;
    }

    if (preferredRegion != null && preferredRegion.isLevel2) {
      _selectedL1Region = _l1Regions.cast<CatalogRegion?>().firstWhere(
            (r) => r?.regionId == preferredRegion.parentRegionId,
            orElse: () => _l1Regions.isNotEmpty ? _l1Regions.first : null,
          );
      _l2Regions = _selectedL1Region == null
          ? const <CatalogRegion>[]
          : c.subRegionsForParent(_selectedL1Region!.regionId);
      _selectedL2Region = _l2Regions.cast<CatalogRegion?>().firstWhere(
            (r) => r?.regionId == preferredRegion.regionId,
            orElse: () => null,
          );
    } else {
      _selectedL1Region = _l1Regions.cast<CatalogRegion?>().firstWhere(
            (r) => r?.regionId == preferredRegion?.regionId,
            orElse: () => _l1Regions.isNotEmpty ? _l1Regions.first : null,
          );
      _l2Regions = _selectedL1Region == null
          ? const <CatalogRegion>[]
          : c.subRegionsForParent(_selectedL1Region!.regionId);
      _selectedL2Region = null;
    }
  }

  void _loadScopeOptions(String regionId) {
    final c = widget.controller;
    final directCities = c.citiesForRegion(regionId);
    final l2Ids = _l2Regions.map((r) => r.regionId).toSet();
    final directHubs = c.hubsForRegion(regionId);

    // If L1 region selected while L2 exists and direct L1 has items, include them cleanly.
    _regionCities = directCities.isNotEmpty
        ? directCities
        : (_selectedL2Region == null && l2Ids.isNotEmpty
            ? c.catalogCities.where((ct) => l2Ids.contains(ct.regionId)).toList()
            : const <CatalogCity>[]);
    _regionHubs = directHubs.isNotEmpty
        ? directHubs
        : (_selectedL2Region == null && l2Ids.isNotEmpty
            ? c.catalogLogisticsHubs
                .where((hb) => l2Ids.contains(hb.regionId))
                .toList()
            : const <CatalogLogisticsHub>[]);

    _selectedCity = _regionCities.isNotEmpty ? _regionCities.first : null;
    _selectedHub = _regionHubs.isNotEmpty ? _regionHubs.first : null;
    if (_pickLogisticsHub && _regionHubs.isEmpty) {
      _pickLogisticsHub = false;
    }
    _cityDistricts = _selectedCity != null
        ? c.districtsForCity(_selectedCity!.cityId)
        : const <CatalogDistrict>[];
    _selectedDistrict = null;
  }

  @override
  void dispose() {
    _customLocationController.dispose();
    _addressController.dispose();
    _contactNameController.dispose();
    _contactPhoneController.dispose();
    super.dispose();
  }

  String _hubKindLabel(BuildContext context, String kind) {
    final l10n = context.l10n;
    return switch (kind) {
      'Port' => l10n.screenCreateShipmentHubPortBadge,
      'BorderCrossing' => l10n.screenCreateShipmentHubBorderBadge,
      'IndustrialZone' => l10n.screenCreateShipmentHubIndustrialBadge,
      _ => kind,
    };
  }

  void _submit(bool isArabic) {
    final regionId =
        _selectedL2Region?.regionId ?? _selectedL1Region?.regionId;
    final customText = _customLocationController.text.trim();

    if (_pickLogisticsHub && _selectedHub != null) {
      final hub = _selectedHub!;
      final linkedCity = widget.controller.catalogCities
          .cast<CatalogCity?>()
          .firstWhere((c) => c?.cityId == hub.cityId, orElse: () => null);
      Navigator.of(context).pop(
        LocationStopDraft(
          countryId: _selectedCountry.countryId,
          regionId: hub.regionId,
          cityId: linkedCity?.cityId ?? '',
          cityNameAr: linkedCity?.nameAr ?? '',
          cityNameEn: linkedCity?.nameEn ?? '',
          logisticsHubId: hub.hubId,
          hubKind: hub.hubKind,
          hubNameAr: hub.nameAr,
          hubNameEn: hub.nameEn,
          address: _addressController.text.trim().isNotEmpty
              ? _addressController.text.trim()
              : hub.label(isArabic),
          contactName: _contactNameController.text.trim(),
          contactPhone: _contactPhoneController.text.trim(),
          latitude: hub.centerLatitude,
          longitude: hub.centerLongitude,
        ),
      );
      return;
    }

    final city = _selectedCity ?? CatalogCity.baselineSanaa;
    final effectiveLat =
        _selectedDistrict?.centerLatitude ?? city.centerLatitude;
    final effectiveLng =
        _selectedDistrict?.centerLongitude ?? city.centerLongitude;

    Navigator.of(context).pop(
      LocationStopDraft(
        countryId: _selectedCountry.countryId,
        regionId: regionId ?? city.regionId,
        cityId: city.cityId,
        cityNameAr: city.nameAr,
        cityNameEn: city.nameEn,
        districtId: city.isOtherOption ? null : _selectedDistrict?.districtId,
        districtNameAr: city.isOtherOption ? null : _selectedDistrict?.nameAr,
        districtNameEn: city.isOtherOption ? null : _selectedDistrict?.nameEn,
        customCityName:
            city.isOtherOption && customText.isNotEmpty ? customText : null,
        customDistrictName: !city.isOtherOption &&
                (_selectedDistrict?.isOtherOption ?? false) &&
                customText.isNotEmpty
            ? customText
            : null,
        address: _addressController.text.trim(),
        contactName: _contactNameController.text.trim(),
        contactPhone: _contactPhoneController.text.trim(),
        latitude: effectiveLat,
        longitude: effectiveLng,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final l1Label = _selectedCountry.primaryRegionLabel(isArabic);
    final l2Label = _selectedCountry.secondaryRegionLabel(isArabic);
    final needsCustomName = !_pickLogisticsHub &&
        ((_selectedCity?.isOtherOption ?? false) ||
            (_selectedDistrict?.isOtherOption ?? false));

    return Padding(
      padding: EdgeInsetsDirectional.fromSTEB(
        20,
        16,
        20,
        20 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              l10n.screenCreateShipmentEditLocationTitle,
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 14),
            if (_countries.length > 1) ...[
              DropdownButtonFormField<CatalogCountry>(
                initialValue: _selectedCountry,
                isExpanded: true,
                decoration: InputDecoration(
                  labelText: l10n.screenCreateShipmentCountryLabel,
                ),
                items: _countries
                    .map(
                      (country) => DropdownMenuItem<CatalogCountry>(
                        value: country,
                        child: Text(country.label(isArabic)),
                      ),
                    )
                    .toList(),
                onChanged: (value) {
                  if (value == null) return;
                  setState(() {
                    _selectedCountry = value;
                    _refreshL1Regions();
                    _loadScopeOptions(_selectedL1Region?.regionId ?? '');
                    _customLocationController.clear();
                    _addressController.text =
                        _selectedCity?.defaultAddress(isArabic) ?? '';
                  });
                },
              ),
              const SizedBox(height: 12),
            ],
            if (_l1Regions.isNotEmpty) ...[
              DropdownButtonFormField<CatalogRegion>(
                initialValue: _selectedL1Region,
                isExpanded: true,
                decoration: InputDecoration(labelText: l1Label),
                items: _l1Regions
                    .map(
                      (region) => DropdownMenuItem<CatalogRegion>(
                        value: region,
                        child: Text(region.label(isArabic)),
                      ),
                    )
                    .toList(),
                onChanged: (value) {
                  if (value == null) return;
                  setState(() {
                    _selectedL1Region = value;
                    _l2Regions = widget.controller.subRegionsForParent(value.regionId);
                    _selectedL2Region = null;
                    _loadScopeOptions(value.regionId);
                    _customLocationController.clear();
                    _addressController.text = _pickLogisticsHub && _selectedHub != null
                        ? _selectedHub!.label(isArabic)
                        : (_selectedCity?.defaultAddress(isArabic) ?? '');
                  });
                },
              ),
              const SizedBox(height: 12),
            ],
            if (_l2Regions.isNotEmpty && l2Label != null) ...[
              DropdownButtonFormField<CatalogRegion?>(
                initialValue: _selectedL2Region,
                isExpanded: true,
                decoration: InputDecoration(labelText: l2Label),
                items: <DropdownMenuItem<CatalogRegion?>>[
                  DropdownMenuItem<CatalogRegion?>(
                    value: null,
                    child: Text(l10n.screenCreateShipmentNoDistrictOption),
                  ),
                  ..._l2Regions.map(
                    (sub) => DropdownMenuItem<CatalogRegion?>(
                      value: sub,
                      child: Text(sub.label(isArabic)),
                    ),
                  ),
                ],
                onChanged: (value) {
                  setState(() {
                    _selectedL2Region = value;
                    _loadScopeOptions(
                      value?.regionId ?? _selectedL1Region?.regionId ?? '',
                    );
                  });
                },
              ),
              const SizedBox(height: 12),
            ],
            if (_regionHubs.isNotEmpty) ...[
              Row(
                children: [
                  Expanded(
                    child: TargetStopChip(
                      label: l10n.screenCreateShipmentLocationKindCities,
                      selected: !_pickLogisticsHub,
                      onTap: () => setState(() {
                        _pickLogisticsHub = false;
                        if (_selectedCity != null) {
                          _addressController.text =
                              _selectedCity!.defaultAddress(isArabic);
                        }
                      }),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: TargetStopChip(
                      label: l10n.screenCreateShipmentLocationKindHubs,
                      selected: _pickLogisticsHub,
                      onTap: () => setState(() {
                        _pickLogisticsHub = true;
                        _customLocationController.clear();
                        if (_selectedHub != null) {
                          _addressController.text =
                              _selectedHub!.label(isArabic);
                        }
                      }),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
            ],
            if (_pickLogisticsHub && _regionHubs.isNotEmpty) ...[
              DropdownButtonFormField<CatalogLogisticsHub>(
                initialValue: _selectedHub,
                isExpanded: true,
                decoration: InputDecoration(
                  labelText: l10n.screenCreateShipmentLogisticsHubLabel,
                ),
                items: _regionHubs
                    .map(
                      (hub) => DropdownMenuItem<CatalogLogisticsHub>(
                        value: hub,
                        child: Text(
                          '${hub.label(isArabic)} · ${_hubKindLabel(context, hub.hubKind)}',
                        ),
                      ),
                    )
                    .toList(),
                onChanged: (value) {
                  if (value == null) return;
                  setState(() {
                    _selectedHub = value;
                    _addressController.text = value.label(isArabic);
                  });
                },
              ),
            ] else if (_regionCities.isNotEmpty) ...[
              DropdownButtonFormField<CatalogCity>(
                initialValue: _selectedCity,
                isExpanded: true,
                decoration: InputDecoration(
                  labelText: l10n.screenCreateShipmentCityLabel,
                ),
                items: _regionCities
                    .map(
                      (city) => DropdownMenuItem<CatalogCity>(
                        value: city,
                        child: Text(city.label(isArabic)),
                      ),
                    )
                    .toList(),
                onChanged: (value) {
                  if (value == null) return;
                  setState(() {
                    _selectedCity = value;
                    _cityDistricts =
                        widget.controller.districtsForCity(value.cityId);
                    _selectedDistrict = null;
                    if (!value.isOtherOption) {
                      _customLocationController.clear();
                      _addressController.text = value.defaultAddress(isArabic);
                    }
                  });
                },
              ),
              if (!(_selectedCity?.isOtherOption ?? false) &&
                  _cityDistricts.isNotEmpty) ...[
                const SizedBox(height: 12),
                DropdownButtonFormField<CatalogDistrict?>(
                  initialValue: _selectedDistrict,
                  isExpanded: true,
                  decoration: InputDecoration(
                    labelText: l10n.screenCreateShipmentDistrictLabel,
                  ),
                  items: <DropdownMenuItem<CatalogDistrict?>>[
                    DropdownMenuItem<CatalogDistrict?>(
                      value: null,
                      child: Text(l10n.screenCreateShipmentNoDistrictOption),
                    ),
                    ..._cityDistricts.map(
                      (dist) => DropdownMenuItem<CatalogDistrict?>(
                        value: dist,
                        child: Text(dist.label(isArabic)),
                      ),
                    ),
                  ],
                  onChanged: (value) {
                    setState(() {
                      _selectedDistrict = value;
                      if (value == null || !value.isOtherOption) {
                        _customLocationController.clear();
                      }
                    });
                  },
                ),
              ],
            ],
            if (needsCustomName) ...[
              const SizedBox(height: 12),
              TextField(
                controller: _customLocationController,
                decoration: InputDecoration(
                  labelText: l10n.screenCreateShipmentCustomLocationLabel,
                  hintText: l10n.screenCreateShipmentCustomLocationHint,
                ),
              ),
            ],
            const SizedBox(height: 12),
            TextField(
              controller: _addressController,
              maxLines: 2,
              decoration: InputDecoration(
                labelText: l10n.screenCreateShipmentAddressLabel,
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _contactNameController,
              decoration: InputDecoration(
                labelText: l10n.screenCreateShipmentContactNameLabel,
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _contactPhoneController,
              keyboardType: TextInputType.phone,
              decoration: InputDecoration(
                labelText: l10n.screenCreateShipmentContactPhoneLabel,
              ),
            ),
            const SizedBox(height: 18),
            ElevatedButton(
              onPressed: () => _submit(isArabic),
              child: Text(l10n.screenCreateShipmentSaveLocationBtn),
            ),
          ],
        ),
      ),
    );
  }
}
