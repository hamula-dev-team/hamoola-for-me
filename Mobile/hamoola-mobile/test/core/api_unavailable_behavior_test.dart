import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_application/features/merchant/domain/models/merchant_simulation_store.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final store = MerchantSimulationStore.instance;

  setUp(store.resetToInitialState);

  group('Transport actions without backend APIs', () {
    test('publishing a local order is rejected', () {
      expect(
        () => store.publishOrder(
          cargoName: 'طلب',
          originCity: 'صنعاء',
          destinationCity: 'عدن',
          broadcastScope: 'all_drivers',
        ),
        throwsUnsupportedError,
      );
    });

    test('offers and driver opportunities remain empty', () {
      expect(store.getOffersForOrder('order-id'), isEmpty);
      expect(store.getAvailableOrdersForDriver(), isEmpty);
    });

    test('direct request decisions cannot update local state', () {
      expect(store.acceptDirectOrder('request-id'), isFalse);
      expect(store.rejectDirectOrder('request-id'), isFalse);
    });
  });
}
