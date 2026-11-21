import '../../../features/auth/domain/models/auth_simulation_store.dart';
import '../../../features/auth/domain/models/auth_user.dart';
import '../../../features/driver/domain/models/driver_simulation_store.dart';
import '../../../features/merchant/domain/models/cargo_card_item.dart';
import '../../../features/merchant/domain/models/driver_offer.dart';
import '../../../features/merchant/domain/models/merchant_order.dart';
import '../../../features/merchant/domain/models/wallet_models.dart';
import 'app_database.dart';
import 'daos/cargo_dao.dart';
import 'daos/order_dao.dart';
import 'daos/trip_dao.dart';
import 'daos/user_dao.dart';
import 'daos/wallet_dao.dart';

/// DatabaseSeeder populates the local SQLite database on first launch
/// with authentic Hamoola demo datasets for Merchant and Driver, ensuring
/// zero data loss and preserving complete offline prototype functionality.
class DatabaseSeeder {
  final UserDao _userDao;
  final CargoDao _cargoDao;
  final OrderDao _orderDao;
  final TripDao _tripDao;
  final WalletDao _walletDao;

  DatabaseSeeder({AppDatabase? db})
      : _userDao = UserDao(dbManager: db ?? AppDatabase.instance),
        _cargoDao = CargoDao(dbManager: db ?? AppDatabase.instance),
        _orderDao = OrderDao(dbManager: db ?? AppDatabase.instance),
        _tripDao = TripDao(dbManager: db ?? AppDatabase.instance),
        _walletDao = WalletDao(dbManager: db ?? AppDatabase.instance);

  /// Seeds all demo data if database tables are currently empty
  Future<void> seedIfEmpty() async {
    await seedUsersIfEmpty();
    await seedCargosIfEmpty();
    await seedOrdersIfEmpty();
    await seedWalletsIfEmpty();
    await seedDriverTripsIfEmpty();
  }

  Future<void> seedUsersIfEmpty() async {
    final count = await _userDao.getUsersCount();
    if (count == 0) {
      await _userDao.insertUsersBatch(AuthSimulationStore.initialDemoUsers);
    }
  }

  Future<void> seedCargosIfEmpty() async {
    final count = await _cargoDao.getCargosCount();
    if (count == 0) {
      await _cargoDao.insertCargosBatch(CargoCardItem.demoCargos);
    }
  }

  Future<void> seedOrdersIfEmpty() async {
    final count = await _orderDao.getOrdersCount();
    if (count == 0) {
      await _orderDao.insertOrdersBatch(
        MerchantOrder.demoOrders,
        offersMap: {'REQ-1024': DriverOffer.demoOffers},
      );
    }
  }

  Future<void> seedWalletsIfEmpty() async {
    // 1. Merchant Wallet
    final merchantWallet = await _walletDao.getRoleWalletState(AuthUserRole.merchant);
    if (merchantWallet == null) {
      await _walletDao.saveRoleWalletState(
        role: AuthUserRole.merchant,
        balance: MerchantWalletData.demoWallet.balance,
        pendingBalance: MerchantWalletData.demoWallet.pendingBalance,
        totalWithdrawn: 0.0,
        totalPaid: 35000.0,
      );
      await _walletDao.insertTransactionsBatch(
        MerchantWalletData.demoWallet.transactions,
        role: AuthUserRole.merchant,
      );
    }

    // 2. Driver Wallet
    final driverWallet = await _walletDao.getRoleWalletState(AuthUserRole.driver);
    if (driverWallet == null) {
      await _walletDao.saveRoleWalletState(
        role: AuthUserRole.driver,
        balance: 25000.0,
        pendingBalance: 5000.0,
        totalWithdrawn: 40000.0,
        totalPaid: 0.0,
      );
      await _walletDao.insertTransactionsBatch(
        const [
          MerchantTransaction(
            id: 'TXN-DRV-01',
            type: TransactionType.deposit,
            title: 'أجرة نقل شحنة أدوية (#TRP-4090)',
            date: 'أمس، 06:30 م',
            amount: 25000.0,
            status: TransactionStatus.completed,
            statusLabel: 'مكتملة',
            wallet: 'المحفظة الداخلية',
            ref: 'TRP-4090',
          ),
          MerchantTransaction(
            id: 'TXN-DRV-02',
            type: TransactionType.withdrawal,
            title: 'سحب أرباح — بنك الكريمي',
            date: 'قبل 3 أيام',
            amount: -40000.0,
            status: TransactionStatus.completed,
            statusLabel: 'مكتملة',
            wallet: 'بنك الكريمي',
            ref: 'WTH-DRV-901',
          ),
        ],
        role: AuthUserRole.driver,
      );
    }

    // 3. Client Wallet
    final clientWallet = await _walletDao.getRoleWalletState(AuthUserRole.client);
    if (clientWallet == null) {
      await _walletDao.saveRoleWalletState(
        role: AuthUserRole.client,
        balance: 15000.0,
        pendingBalance: 0.0,
        totalWithdrawn: 0.0,
        totalPaid: 8000.0,
      );
      await _walletDao.insertTransactionsBatch(
        const [
          MerchantTransaction(
            id: 'TXN-CL-101',
            type: TransactionType.deposit,
            title: 'شحن رصيد — محفظة جيب',
            date: 'أمس، 02:30 م',
            amount: 15000.0,
            status: TransactionStatus.completed,
            statusLabel: 'مكتملة',
            wallet: 'محفظة جيب',
            ref: 'REF-CL-101',
          ),
          MerchantTransaction(
            id: 'TXN-CL-100',
            type: TransactionType.payment,
            title: 'دفع نقل أثاث منزلي',
            date: 'منذ 3 أيام',
            amount: -8000.0,
            status: TransactionStatus.completed,
            statusLabel: 'مكتملة',
            wallet: 'محفظة حمولة',
            ref: 'ORD-CL-88',
          ),
        ],
        role: AuthUserRole.client,
      );
    }
  }

  Future<void> seedDriverTripsIfEmpty() async {
    final trips = await _tripDao.getAllDriverTrips();
    if (trips.isEmpty) {
      final initialTrips = <DriverTrip>[
        DriverTrip(
          id: 'TRP-4091',
          orderId: 'REQ-1023',
          cargoTitle: 'أدوية ومستلزمات طبية مبردة (12 طن)',
          merchantName: 'مستودع الأمل الدوائي المركزي',
          merchantPhone: '+967 771 234 567',
          originCity: 'صنعاء',
          destinationCity: 'تعز',
          distanceKm: 256,
          payoutYmr: 340000,
          currentCheckpoint: 'نقيل سمارة - الكيلو 92',
          stage: 6,
          createdAt: DateTime.now().subtract(const Duration(hours: 4)),
          cargoDetails: 'صناديق أدوية ومحاليل وريدية مبردة بحرارة ثابتة 4 درجات مئوية.',
          weightTons: 12.0,
          truckType: 'قاطرة براد',
          pickupLocation: 'صنعاء — شارع الستين الجنوبي، مستودعات الأدوية',
          dropoffLocation: 'تعز — شارع جمال، المستودع الإقليمي',
          loadingWindow: 'اليوم: 06:00 ص',
          notes: 'الحمولة حساسة للحرارة، يلزم المحافظة على التبريد دون انقطاع.',
        ),
        DriverTrip(
          id: 'TRP-4092',
          orderId: 'REQ-1027',
          cargoTitle: 'أجهزة ومعدات كهرومنزلية (8 طن)',
          merchantName: 'شركة النور للإلكترونيات',
          merchantPhone: '+967 772 889 900',
          originCity: 'عدن',
          destinationCity: 'لحج',
          distanceKm: 45,
          payoutYmr: 120000,
          currentCheckpoint: 'بانتظار انطلاق الرحلة',
          stage: 1,
          createdAt: DateTime.now().subtract(const Duration(hours: 1)),
          cargoDetails: 'شاشات وغسالات كراتين أصلية مغلفة.',
          weightTons: 8.0,
          truckType: 'دينا صندوق مغلق',
          pickupLocation: 'عدن — ميناء المعلا',
          dropoffLocation: 'لحج — الحوطة السوق العام',
          loadingWindow: 'غداً: 08:00 ص',
          notes: 'الحمولة مؤمن عليها بالكامل.',
        ),
      ];

      // Add completed demo trips
      final completed = List.generate(18, (index) {
        final tripNumber = 4090 - index;
        return DriverTrip(
          id: 'TRP-$tripNumber',
          orderId: 'ORD-HIST-$tripNumber',
          cargoTitle: 'مواد بضائع عامة وبناء (${20 + (index % 5)} طن)',
          merchantName: 'شركة النقل الوطنية الموحدة',
          merchantPhone: '+967 771 000 000',
          originCity: index.isEven ? 'صنعاء' : 'عدن',
          destinationCity: index.isEven ? 'الحديدة' : 'تعز',
          distanceKm: 180 + (index * 15),
          payoutYmr: 280000 + (index * 12000),
          currentCheckpoint: 'تم التسليم بنجاح',
          stage: 9,
          isCompleted: true,
          createdAt: DateTime.now().subtract(Duration(days: index + 2)),
          completedAt: DateTime.now().subtract(Duration(days: index + 1)),
          cargoDetails: 'تم تسليم الحمولة بالكامل بحالة ممتازة وبدون ملاحظات.',
          weightTons: 20.0,
          truckType: 'شاحنة نقل ثقيل',
          pickupLocation: 'المستودع الرئيسي',
          dropoffLocation: 'المركز اللوجستي',
          loadingWindow: 'مكتملة',
          notes: 'تمت الرحلة بنجاح.',
        );
      });

      initialTrips.addAll(completed);
      await _tripDao.insertDriverTripsBatch(initialTrips);
    }
  }
}
