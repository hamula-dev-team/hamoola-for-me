import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/create_shipment_controller.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';

/// Shared localization resolvers for Shipments domain enums and validation keys.
abstract final class ShipmentL10nMapper {
  static String cargoCategoryLabel(
    AppLocalizations l10n,
    CargoCategory category,
  ) {
    return switch (category) {
      CargoCategory.foodAndBeverage => l10n.screenCreateShipmentCategoryFood,
      CargoCategory.constructionMaterials =>
        l10n.screenCreateShipmentCategoryConstruction,
      CargoCategory.generalCommercial =>
        l10n.screenCreateShipmentCategoryCommercial,
      CargoCategory.equipmentAndMachinery =>
        l10n.screenCreateShipmentCategoryEquipment,
      CargoCategory.other => l10n.screenCreateShipmentCategoryOther,
    };
  }

  static String cargoItemUnitLabel(
    AppLocalizations l10n,
    CargoItemUnit unit,
  ) {
    return switch (unit) {
      CargoItemUnit.carton => l10n.screenCreateShipmentUnitCarton,
      CargoItemUnit.pallet => l10n.screenCreateShipmentUnitPallet,
      CargoItemUnit.bag => l10n.screenCreateShipmentUnitBag,
      CargoItemUnit.barrel => l10n.screenCreateShipmentUnitBarrel,
      CargoItemUnit.piece => l10n.screenCreateShipmentUnitPiece,
      CargoItemUnit.other => l10n.screenCreateShipmentUnitOther,
    };
  }

  static String weightUnitLabel(AppLocalizations l10n, WeightUnit unit) {
    return switch (unit) {
      WeightUnit.ton => l10n.screenCreateShipmentWeightUnitTon,
      WeightUnit.kg => l10n.screenCreateShipmentWeightUnitKg,
    };
  }

  static String truckTypeLabel(
    AppLocalizations l10n,
    TruckTypeOption truckType,
  ) {
    return switch (truckType) {
      TruckTypeOption.pickup => l10n.screenCreateShipmentTruckPickup,
      TruckTypeOption.dyna => l10n.screenCreateShipmentTruckDyna,
      TruckTypeOption.mediumLorry => l10n.screenCreateShipmentTruckMedium,
      TruckTypeOption.heavySixWheel => l10n.screenCreateShipmentTruckHeavy,
      TruckTypeOption.tractorTrailer => l10n.screenCreateShipmentTruckTrailer,
      TruckTypeOption.other => l10n.screenCreateShipmentTruckOther,
    };
  }

  static String trailerOrBodyLabel(
    AppLocalizations l10n,
    TrailerOrBodyOption option,
  ) {
    return switch (option) {
      TrailerOrBodyOption.flatbed136 => l10n.screenCreateShipmentBodyFlatbed,
      TrailerOrBodyOption.reefer => l10n.screenCreateShipmentBodyReefer,
      TrailerOrBodyOption.curtainSider => l10n.screenCreateShipmentBodyCurtain,
      TrailerOrBodyOption.tipper => l10n.screenCreateShipmentBodyTipper,
      TrailerOrBodyOption.tanker => l10n.screenCreateShipmentBodyTanker,
      TrailerOrBodyOption.lowbed => l10n.screenCreateShipmentBodyLowbed,
      TrailerOrBodyOption.closedBox => l10n.screenCreateShipmentBodyClosedBox,
      TrailerOrBodyOption.openBox => l10n.screenCreateShipmentBodyOpenBox,
      TrailerOrBodyOption.refrigeratedBody =>
        l10n.screenCreateShipmentBodyRefrigerated,
    };
  }

  static String currencyLabel(AppLocalizations l10n, CurrencyOption currency) {
    return switch (currency) {
      CurrencyOption.yer => l10n.screenCreateShipmentCurrencyYer,
      CurrencyOption.sar => l10n.screenCreateShipmentCurrencySar,
      CurrencyOption.usd => l10n.screenCreateShipmentCurrencyUsd,
    };
  }

  static String pricingModeLabel(
    AppLocalizations l10n,
    PricingModeOption mode,
  ) {
    return switch (mode) {
      PricingModeOption.openBidding =>
        l10n.screenCreateShipmentPricingOpenBidding,
      PricingModeOption.fixedPrice =>
        l10n.screenCreateShipmentPricingFixedPrice,
    };
  }

  static String? validationErrorMessage(
    AppLocalizations l10n,
    CreateShipmentErrorKey? key,
  ) {
    if (key == null) return null;
    return switch (key) {
      CreateShipmentErrorKey.selectCategory =>
        l10n.errorCreateShipmentSelectCategory,
      CreateShipmentErrorKey.enterCargoDetails =>
        l10n.errorCreateShipmentCargoDetails,
      CreateShipmentErrorKey.enterValidWeight => l10n.errorCreateShipmentWeight,
      CreateShipmentErrorKey.selectOriginStop =>
        l10n.errorCreateShipmentOriginStop,
      CreateShipmentErrorKey.selectDestinationStop =>
        l10n.errorCreateShipmentDestStop,
      CreateShipmentErrorKey.selectTruckType =>
        l10n.errorCreateShipmentTruckType,
      CreateShipmentErrorKey.selectTrailerOrBody =>
        l10n.errorCreateShipmentTrailerOrBody,
      CreateShipmentErrorKey.enterCustomVehicle =>
        l10n.errorCreateShipmentCustomVehicle,
      CreateShipmentErrorKey.selectLoadingDate =>
        l10n.errorCreateShipmentLoadingDate,
      CreateShipmentErrorKey.selectDeliveryDate =>
        l10n.errorCreateShipmentDeliveryDate,
      CreateShipmentErrorKey.uploadAtLeastOnePhoto =>
        l10n.errorCreateShipmentPhotos,
    };
  }
}
