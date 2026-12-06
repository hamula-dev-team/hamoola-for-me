/// Schema definitions, table names, column constants, and SQL creation scripts
/// for Hamoola Local SQLite Database.
class DatabaseTables {
  DatabaseTables._();

  static const String databaseName = 'hamoola_app.db';
  static const int databaseVersion = 4;

  // ===========================================================================
  // Encrypted profile draft payloads
  // ===========================================================================
  static const String tableProfileDrafts = 'profile_drafts_local';
  static const String colDraftUserId = 'user_id';
  static const String colDraftEncryptedPayload = 'encrypted_payload';
  static const String colDraftServerRevision = 'server_revision';
  static const String colDraftSyncState = 'sync_state';
  static const String colDraftUpdatedAt = 'updated_at';

  static const String createProfileDraftsTable = '''
    CREATE TABLE IF NOT EXISTS $tableProfileDrafts (
      $colDraftUserId TEXT PRIMARY KEY,
      $colDraftEncryptedPayload TEXT NOT NULL,
      $colDraftServerRevision INTEGER NOT NULL DEFAULT 0,
      $colDraftSyncState TEXT NOT NULL DEFAULT 'pending',
      $colDraftUpdatedAt TEXT NOT NULL
    )
  ''';

  // ===========================================================================
  // Encrypted isolated driver drafts (driver_license / driver_vehicle)
  // ===========================================================================
  static const String tableDriverDrafts = 'driver_drafts_local';
  static const String colDriverDraftUserId = 'user_id';
  static const String colDriverDraftSectionType = 'section_type';
  static const String colDriverDraftScopeId = 'draft_scope_id';
  static const String colDriverDraftEncryptedPayload = 'encrypted_payload';
  static const String colDriverDraftServerRevision = 'server_revision';
  static const String colDriverDraftSyncState = 'sync_state';
  static const String colDriverDraftUpdatedAt = 'updated_at';

  static const String createDriverDraftsTable = '''
    CREATE TABLE IF NOT EXISTS $tableDriverDrafts (
      $colDriverDraftUserId TEXT NOT NULL,
      $colDriverDraftSectionType TEXT NOT NULL,
      $colDriverDraftScopeId TEXT NOT NULL,
      $colDriverDraftEncryptedPayload TEXT NOT NULL,
      $colDriverDraftServerRevision INTEGER NOT NULL DEFAULT 0,
      $colDriverDraftSyncState TEXT NOT NULL DEFAULT 'pending',
      $colDriverDraftUpdatedAt TEXT NOT NULL,
      PRIMARY KEY ($colDriverDraftUserId, $colDriverDraftSectionType, $colDriverDraftScopeId)
    )
  ''';

  // ===========================================================================
  // 1. Users Table
  // ===========================================================================
  static const String tableUsers = 'users';
  static const String colUserId = 'id';
  static const String colUserName = 'name';
  static const String colUserPhone = 'phone';
  static const String colUserCountryCode = 'country_code';
  static const String colUserPassword = 'password';
  static const String colUserRole = 'role';
  static const String colUserAccountType = 'account_type';
  static const String colUserVerificationStatus = 'verification_status';
  static const String colUserIsPhoneVerified = 'is_phone_verified';
  static const String colUserIsDriverAvailable = 'is_driver_available';
  static const String colUserCreatedAt = 'created_at';
  static const String colUserIdentityJson = 'identity_data_json';
  static const String colUserOfficeJson = 'office_data_json';
  static const String colUserDriverJson = 'driver_data_json';
  static const String colUserMerchantJson = 'merchant_data_json';

  static const String createUsersTable = '''
    CREATE TABLE IF NOT EXISTS $tableUsers (
      $colUserId TEXT PRIMARY KEY,
      $colUserName TEXT NOT NULL,
      $colUserPhone TEXT NOT NULL UNIQUE,
      $colUserCountryCode TEXT NOT NULL DEFAULT '+967',
      $colUserPassword TEXT NOT NULL,
      $colUserRole TEXT NOT NULL,
      $colUserAccountType TEXT NOT NULL DEFAULT 'شخصي',
      $colUserVerificationStatus TEXT NOT NULL,
      $colUserIsPhoneVerified INTEGER NOT NULL DEFAULT 1,
      $colUserIsDriverAvailable INTEGER NOT NULL DEFAULT 1,
      $colUserCreatedAt TEXT NOT NULL,
      $colUserIdentityJson TEXT,
      $colUserOfficeJson TEXT,
      $colUserDriverJson TEXT,
      $colUserMerchantJson TEXT
    )
  ''';

  // ===========================================================================
  // 2. Cargos Table
  // ===========================================================================
  static const String tableCargos = 'cargos';
  static const String colCargoId = 'id';
  static const String colCargoUserId = 'user_id';
  static const String colCargoName = 'name';
  static const String colCargoCategory = 'category';
  static const String colCargoWeight = 'weight';
  static const String colCargoQuantity = 'quantity';
  static const String colCargoHandlingReq = 'handling_requirement';
  static const String colCargoImageAsset = 'image_asset';
  static const String colCargoIsSpecialHandling = 'is_special_handling';
  static const String colCargoPackagingType = 'packaging_type';
  static const String colCargoIsPerishable = 'is_perishable';
  static const String colCargoStatus = 'status';
  static const String colCargoCreatedAt = 'created_at';
  static const String colCargoDetailsJson = 'details_json';

  static const String createCargosTable = '''
    CREATE TABLE IF NOT EXISTS $tableCargos (
      $colCargoId TEXT PRIMARY KEY,
      $colCargoUserId TEXT NOT NULL DEFAULT '',
      $colCargoName TEXT NOT NULL,
      $colCargoCategory TEXT NOT NULL,
      $colCargoWeight TEXT NOT NULL,
      $colCargoQuantity TEXT NOT NULL DEFAULT '1',
      $colCargoHandlingReq TEXT NOT NULL,
      $colCargoImageAsset TEXT,
      $colCargoIsSpecialHandling INTEGER NOT NULL DEFAULT 1,
      $colCargoPackagingType TEXT NOT NULL DEFAULT 'طبالي خشبية',
      $colCargoIsPerishable INTEGER NOT NULL DEFAULT 0,
      $colCargoStatus TEXT NOT NULL DEFAULT 'متاحة للاستخدام',
      $colCargoCreatedAt TEXT NOT NULL,
      $colCargoDetailsJson TEXT
    )
  ''';

  // ===========================================================================
  // 3. Orders Table
  // ===========================================================================
  static const String tableOrders = 'orders';
  static const String colOrderId = 'id';
  static const String colOrderUserId = 'user_id';
  static const String colOrderCargoName = 'cargo_name';
  static const String colOrderOriginCity = 'origin_city';
  static const String colOrderDestCity = 'destination_city';
  static const String colOrderStatus = 'status';
  static const String colOrderOffersCount = 'offers_count';
  static const String colOrderDriverName = 'driver_name';
  static const String colOrderTimeAgo = 'time_ago';
  static const String colOrderVehicleType = 'vehicle_type';
  static const String colOrderBroadcastScope = 'broadcast_scope';
  static const String colOrderNotes = 'notes';
  static const String colOrderExpectedPrice = 'expected_price';
  static const String colOrderMinBudget = 'min_budget';
  static const String colOrderMaxBudget = 'max_budget';
  static const String colOrderAgreedFare = 'agreed_fare';
  static const String colOrderDirectStatus = 'direct_status';
  static const String colOrderIsPaid = 'is_paid';
  static const String colOrderIsClosed = 'is_closed';
  static const String colOrderClosedAt = 'closed_at';
  static const String colOrderTargetProviderPhone = 'target_provider_phone';
  static const String colOrderTargetProviderId = 'target_provider_id';
  static const String colOrderCreatedAt = 'created_at';
  static const String colOrderDetailsJson = 'details_json';

  static const String createOrdersTable = '''
    CREATE TABLE IF NOT EXISTS $tableOrders (
      $colOrderId TEXT PRIMARY KEY,
      $colOrderUserId TEXT NOT NULL DEFAULT '',
      $colOrderCargoName TEXT NOT NULL,
      $colOrderOriginCity TEXT NOT NULL,
      $colOrderDestCity TEXT NOT NULL,
      $colOrderStatus TEXT NOT NULL,
      $colOrderOffersCount INTEGER NOT NULL DEFAULT 0,
      $colOrderDriverName TEXT,
      $colOrderTimeAgo TEXT NOT NULL,
      $colOrderVehicleType TEXT,
      $colOrderBroadcastScope TEXT,
      $colOrderNotes TEXT,
      $colOrderExpectedPrice REAL,
      $colOrderMinBudget REAL,
      $colOrderMaxBudget REAL,
      $colOrderAgreedFare REAL,
      $colOrderDirectStatus TEXT,
      $colOrderIsPaid INTEGER NOT NULL DEFAULT 0,
      $colOrderIsClosed INTEGER NOT NULL DEFAULT 0,
      $colOrderClosedAt TEXT,
      $colOrderTargetProviderPhone TEXT,
      $colOrderTargetProviderId TEXT,
      $colOrderCreatedAt TEXT NOT NULL,
      $colOrderDetailsJson TEXT
    )
  ''';

  // ===========================================================================
  // 4. Driver Trips Table
  // ===========================================================================
  static const String tableTrips = 'trips';
  static const String colTripId = 'id';
  static const String colTripOrderId = 'order_id';
  static const String colTripCargoTitle = 'cargo_title';
  static const String colTripMerchantName = 'merchant_name';
  static const String colTripMerchantPhone = 'merchant_phone';
  static const String colTripOriginCity = 'origin_city';
  static const String colTripDestCity = 'destination_city';
  static const String colTripDistanceKm = 'distance_km';
  static const String colTripPayoutYmr = 'payout_ymr';
  static const String colTripCurrentCheckpoint = 'current_checkpoint';
  static const String colTripStage = 'stage';
  static const String colTripIsCompleted = 'is_completed';
  static const String colTripIsCancelled = 'is_cancelled';
  static const String colTripCreatedAt = 'created_at';
  static const String colTripCompletedAt = 'completed_at';
  static const String colTripCargoDetails = 'cargo_details';
  static const String colTripWeightTons = 'weight_tons';
  static const String colTripTruckType = 'truck_type';
  static const String colTripPickupLocation = 'pickup_location';
  static const String colTripDropoffLocation = 'dropoff_location';
  static const String colTripLoadingWindow = 'loading_window';
  static const String colTripNotes = 'notes';

  static const String createTripsTable = '''
    CREATE TABLE IF NOT EXISTS $tableTrips (
      $colTripId TEXT PRIMARY KEY,
      $colTripOrderId TEXT NOT NULL,
      $colTripCargoTitle TEXT NOT NULL,
      $colTripMerchantName TEXT NOT NULL,
      $colTripMerchantPhone TEXT NOT NULL,
      $colTripOriginCity TEXT NOT NULL,
      $colTripDestCity TEXT NOT NULL,
      $colTripDistanceKm INTEGER NOT NULL,
      $colTripPayoutYmr INTEGER NOT NULL,
      $colTripCurrentCheckpoint TEXT NOT NULL,
      $colTripStage INTEGER NOT NULL DEFAULT 1,
      $colTripIsCompleted INTEGER NOT NULL DEFAULT 0,
      $colTripIsCancelled INTEGER NOT NULL DEFAULT 0,
      $colTripCreatedAt TEXT NOT NULL,
      $colTripCompletedAt TEXT,
      $colTripCargoDetails TEXT,
      $colTripWeightTons REAL NOT NULL,
      $colTripTruckType TEXT NOT NULL,
      $colTripPickupLocation TEXT NOT NULL,
      $colTripDropoffLocation TEXT NOT NULL,
      $colTripLoadingWindow TEXT NOT NULL,
      $colTripNotes TEXT
    )
  ''';

  // ===========================================================================
  // 5. Wallet Transactions Table
  // ===========================================================================
  static const String tableWalletTransactions = 'wallet_transactions';
  static const String colTxId = 'id';
  static const String colTxUserId = 'user_id';
  static const String colTxRole = 'role';
  static const String colTxType = 'type';
  static const String colTxTitle = 'title';
  static const String colTxDate = 'date';
  static const String colTxAmount = 'amount';
  static const String colTxStatus = 'status';
  static const String colTxStatusLabel = 'status_label';
  static const String colTxWallet = 'wallet';
  static const String colTxRef = 'ref';
  static const String colTxCreatedAt = 'created_at';

  static const String createWalletTransactionsTable = '''
    CREATE TABLE IF NOT EXISTS $tableWalletTransactions (
      $colTxId TEXT PRIMARY KEY,
      $colTxUserId TEXT NOT NULL DEFAULT '',
      $colTxRole TEXT NOT NULL,
      $colTxType TEXT NOT NULL,
      $colTxTitle TEXT NOT NULL,
      $colTxDate TEXT NOT NULL,
      $colTxAmount REAL NOT NULL,
      $colTxStatus TEXT NOT NULL,
      $colTxStatusLabel TEXT NOT NULL,
      $colTxWallet TEXT NOT NULL,
      $colTxRef TEXT NOT NULL,
      $colTxCreatedAt TEXT NOT NULL
    )
  ''';

  // ===========================================================================
  // 7. Role Wallets Table (Stores Balance & Stats for each Role)
  // ===========================================================================
  static const String tableRoleWallets = 'role_wallets';
  static const String colWalletRole = 'role';
  static const String colWalletBalance = 'balance';
  static const String colWalletPendingBalance = 'pending_balance';
  static const String colWalletTotalWithdrawn = 'total_withdrawn';
  static const String colWalletTotalPaid = 'total_paid';

  static const String createRoleWalletsTable = '''
    CREATE TABLE IF NOT EXISTS $tableRoleWallets (
      $colWalletRole TEXT PRIMARY KEY,
      $colWalletBalance REAL NOT NULL,
      $colWalletPendingBalance REAL NOT NULL,
      $colWalletTotalWithdrawn REAL NOT NULL,
      $colWalletTotalPaid REAL NOT NULL
    )
  ''';
}
