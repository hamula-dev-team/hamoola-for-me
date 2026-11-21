import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import 'package:flutter_application/core/database/app_database.dart';
import 'package:flutter_application/core/database/daos/user_dao.dart';
import 'package:flutter_application/core/database/daos/cargo_dao.dart';
import 'package:flutter_application/core/database/daos/order_dao.dart';
import 'package:flutter_application/core/database/daos/wallet_dao.dart';
import 'package:flutter_application/core/database/daos/trip_dao.dart';
import 'package:flutter_application/core/database/database_seeder.dart';
import 'package:flutter_application/features/auth/domain/models/auth_user.dart';
import 'package:flutter_application/features/merchant/domain/models/cargo_card_item.dart';
import 'package:flutter_application/features/merchant/domain/models/merchant_order.dart';
import 'package:flutter_application/features/merchant/domain/models/driver_offer.dart';
import 'package:flutter_application/features/merchant/domain/models/wallet_models.dart';

void main() {
  setUpAll(() {
    sqfliteFfiInit();
    databaseFactory = databaseFactoryFfi;
  });

  group('Local SQLite Database & Persistence Scenarios', () {
    late AppDatabase appDb;
    late UserDao userDao;
    late CargoDao cargoDao;
    late OrderDao orderDao;
    late WalletDao walletDao;
    late TripDao tripDao;

    setUp(() async {
      appDb = AppDatabase.instance;
      await appDb.initDatabase(isInMemory: true);
      await appDb.clearAllData();

      userDao = UserDao(dbManager: appDb);
      cargoDao = CargoDao(dbManager: appDb);
      orderDao = OrderDao(dbManager: appDb);
      walletDao = WalletDao(dbManager: appDb);
      tripDao = TripDao(dbManager: appDb);
    });

    tearDown(() async {
      await appDb.close();
    });

    test(
      'Scenario 1: Database Seeding populates all demo datasets on fresh install',
      () async {
        final seeder = DatabaseSeeder(db: appDb);
        await seeder.seedIfEmpty();

        // 1. Verify Users (Client, Merchant & Driver)
        final usersCount = await userDao.getUsersCount();
        expect(usersCount, greaterThanOrEqualTo(3));
        final clientUser = await userDao.getUserByPhone('777123456');
        expect(clientUser, isNotNull);
        expect(clientUser!.role, AuthUserRole.client);

        final merchantUser = await userDao.getUserByPhone('771234567');
        expect(merchantUser, isNotNull);
        expect(merchantUser!.role, AuthUserRole.merchant);

        final driverUser = await userDao.getUserByPhone('772345678');
        expect(driverUser, isNotNull);
        expect(driverUser!.role, AuthUserRole.driver);

        // 2. Verify Cargos
        final cargos = await cargoDao.getAllCargos();
        expect(cargos.length, greaterThanOrEqualTo(3));

        // 3. Verify Orders
        final orders = await orderDao.getAllOrders();
        expect(orders.length, greaterThanOrEqualTo(3));

        // 4. Verify Wallet States
        final clientWallet = await walletDao.getRoleWalletState(
          AuthUserRole.client,
        );
        expect(clientWallet, isNotNull);
        expect(clientWallet!.balance, 15000.0);

        final merchantWallet = await walletDao.getRoleWalletState(
          AuthUserRole.merchant,
        );
        expect(merchantWallet, isNotNull);
        expect(merchantWallet!.balance, MerchantWalletData.demoWallet.balance);

        final driverWallet = await walletDao.getRoleWalletState(
          AuthUserRole.driver,
        );
        expect(driverWallet, isNotNull);
        expect(driverWallet!.balance, 25000.0);

        // 5. Verify Driver Trips
        final driverTrips = await tripDao.getAllDriverTrips();
        expect(driverTrips.length, greaterThanOrEqualTo(2));
      },
    );

    test(
      'Scenario 2: User registration, KYC verification, and status updates persist to SQLite',
      () async {
        final newUser = AuthUser(
          id: 'USR-TEST-001',
          name: 'كابتن محمد اليماني',
          phone: '778999888',
          password: 'password123',
          role: AuthUserRole.driver,
          verificationStatus: AccountVerificationStatus.unverified,
          isPhoneVerified: true,
          createdAt: DateTime.now(),
        );

        await userDao.insertOrUpdateUser(newUser);

        // Verify retrieval by ID and Phone
        final retrieved = await userDao.getUserById('USR-TEST-001');
        expect(retrieved, isNotNull);
        expect(retrieved!.name, 'كابتن محمد اليماني');
        expect(
          retrieved.verificationStatus,
          AccountVerificationStatus.unverified,
        );

        // Update with KYC Identity & License Data
        final verifiedUser = retrieved.copyWith(
          verificationStatus: AccountVerificationStatus.pendingReview,
          identityData: ClientIdentityData(
            fullName: 'كابتن محمد أحمد اليماني',
            idNumber: '1100223344',
            issuePlace: 'صنعاء',
            issueDate: '2022-01-01',
            birthPlace: 'صنعاء',
            birthDate: '1992-05-10',
            submittedAt: DateTime.now(),
          ),
        );

        await userDao.insertOrUpdateUser(verifiedUser);

        final updatedFromDb = await userDao.getUserById('USR-TEST-001');
        expect(
          updatedFromDb!.verificationStatus,
          AccountVerificationStatus.pendingReview,
        );
        expect(updatedFromDb.identityData, isNotNull);
        expect(updatedFromDb.identityData!.fullName, 'كابتن محمد أحمد اليماني');
        expect(updatedFromDb.identityData!.idNumber, '1100223344');
      },
    );

    test('Scenario 3: Cargo creation and deletion persist to SQLite', () async {
      const customCargo = CargoCardItem(
        id: 'CRG-TEST-88',
        name: 'شحنة خضار مجمدة ومواد غذائية',
        category: 'مواد غذائية',
        weight: '18 طن',
        quantity: '400 كرتون',
        handlingRequirement: 'تبريد مستمر -18',
        isSpecialHandling: true,
        packagingType: 'كراتين مثلجة',
      );

      await cargoDao.insertOrUpdateCargo(customCargo);

      final fetched = await cargoDao.getCargoById('CRG-TEST-88');
      expect(fetched, isNotNull);
      expect(fetched!.name, 'شحنة خضار مجمدة ومواد غذائية');
      expect(fetched.weight, '18 طن');
      expect(fetched.packagingType, 'كراتين مثلجة');

      // Delete cargo
      final deletedCount = await cargoDao.deleteCargo('CRG-TEST-88');
      expect(deletedCount, 1);
      final afterDelete = await cargoDao.getCargoById('CRG-TEST-88');
      expect(afterDelete, isNull);
    });

    test(
      'Scenario 4: Order creation, bidding, and driver assignment persist to SQLite',
      () async {
        const newOrder = MerchantOrder(
          id: 'REQ-TEST-501',
          cargoName: 'أنابيب وحديد تسليح',
          originCity: 'الحديدة',
          destinationCity: 'صنعاء',
          status: MerchantOrderStatus.pendingDriver,
          timeAgo: 'الآن',
          expectedPrice: 420000.0,
        );

        await orderDao.insertOrUpdateOrder(newOrder);

        // Submit driver offer
        const offer = DriverOffer(
          id: 'OFF-TEST-01',
          orderId: 'REQ-TEST-501',
          driverId: 'DRV-102',
          driverName: 'أحمد صالح السالمي',
          rating: 4.9,
          tripsCount: 150,
          vehicleName: 'تريلا جوانب',
          vehiclePlate: 'صنعاء 12-4521',
          price: 410000.0,
          pickupTimeText: 'اليوم خلال ساعتين',
          deliveryTimeText: 'غداً صباحاً',
          notes: 'جاهز للنقل فورا',
        );

        await orderDao.saveOfferForOrder('REQ-TEST-501', offer);

        final offersMap = await orderDao.getAllOffersMap();
        expect(offersMap['REQ-TEST-501'], isNotNull);
        expect(offersMap['REQ-TEST-501']!.first.price, 410000.0);
        expect(
          offersMap['REQ-TEST-501']!.first.driverName,
          'أحمد صالح السالمي',
        );

        // Assign driver and update status
        final assignedOrder = newOrder.copyWith(
          status: MerchantOrderStatus.assignedDriver,
          driverName: 'أحمد صالح السالمي',
          agreedFare: 410000.0,
          isPaid: true,
        );
        await orderDao.insertOrUpdateOrder(assignedOrder);

        final orderFromDb = await orderDao.getOrderById('REQ-TEST-501');
        expect(orderFromDb!.status, MerchantOrderStatus.assignedDriver);
        expect(orderFromDb.driverName, 'أحمد صالح السالمي');
        expect(orderFromDb.isPaid, true);
      },
    );

    test(
      'Scenario 5: Wallet deposits, withdrawals, and role balances persist to SQLite',
      () async {
        // 1. Merchant top up
        await walletDao.saveRoleWalletState(
          role: AuthUserRole.merchant,
          balance: 500000.0,
          pendingBalance: 50000.0,
          totalWithdrawn: 0.0,
          totalPaid: 35000.0,
        );

        const txn = MerchantTransaction(
          id: 'TXN-TEST-100',
          type: TransactionType.deposit,
          title: 'شحن رصيد — بنك الكريمي',
          date: 'الآن',
          amount: 50000.0,
          status: TransactionStatus.completed,
          statusLabel: 'مكتملة',
          wallet: 'بنك الكريمي',
          ref: 'REF-TEST-100',
        );
        await walletDao.insertTransaction(txn, role: AuthUserRole.merchant);

        final state = await walletDao.getRoleWalletState(AuthUserRole.merchant);
        expect(state!.balance, 500000.0);
        expect(state.pendingBalance, 50000.0);
        expect(state.transactions.any((t) => t.id == 'TXN-TEST-100'), isTrue);

        // 2. Driver withdrawal
        await walletDao.saveRoleWalletState(
          role: AuthUserRole.driver,
          balance: 15000.0,
          pendingBalance: 0.0,
          totalWithdrawn: 50000.0,
          totalPaid: 0.0,
        );

        const driverWithdrawalTxn = MerchantTransaction(
          id: 'TXN-TEST-WD-01',
          type: TransactionType.withdrawal,
          title: 'سحب أرباح',
          date: 'الآن',
          amount: -10000.0,
          status: TransactionStatus.pending,
          statusLabel: 'قيد المراجعة',
          wallet: 'محفظة جيب',
          ref: 'WD-01',
        );
        await walletDao.insertTransaction(
          driverWithdrawalTxn,
          role: AuthUserRole.driver,
        );

        final driverState = await walletDao.getRoleWalletState(
          AuthUserRole.driver,
        );
        expect(driverState!.balance, 15000.0);
        expect(driverState.totalWithdrawn, 50000.0);
        expect(
          driverState.transactions.any((t) => t.id == 'TXN-TEST-WD-01'),
          isTrue,
        );
      },
    );
  });
}
