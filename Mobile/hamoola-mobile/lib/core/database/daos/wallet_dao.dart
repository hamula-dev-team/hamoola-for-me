import 'package:sqflite/sqflite.dart';
import '../../../features/auth/domain/models/auth_user.dart';
import '../../../features/merchant/domain/models/wallet_models.dart';
import '../app_database.dart';
import '../database_tables.dart';

/// Data Access Object for Wallet Balances and Transactions in SQLite database.
class WalletDao {
  final AppDatabase _dbManager;

  WalletDao({AppDatabase? dbManager}) : _dbManager = dbManager ?? AppDatabase.instance;

  Future<Database> get _db => _dbManager.database;

  /// Saves or updates the wallet balance and statistics for a specific role
  Future<void> saveRoleWalletState({
    required AuthUserRole role,
    required double balance,
    required double pendingBalance,
    required double totalWithdrawn,
    required double totalPaid,
  }) async {
    final db = await _db;
    await db.insert(
      DatabaseTables.tableRoleWallets,
      {
        DatabaseTables.colWalletRole: role.name,
        DatabaseTables.colWalletBalance: balance,
        DatabaseTables.colWalletPendingBalance: pendingBalance,
        DatabaseTables.colWalletTotalWithdrawn: totalWithdrawn,
        DatabaseTables.colWalletTotalPaid: totalPaid,
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Retrieves the persisted wallet state for a specific role
  Future<RoleWalletState?> getRoleWalletState(AuthUserRole role) async {
    final db = await _db;
    final List<Map<String, dynamic>> results = await db.query(
      DatabaseTables.tableRoleWallets,
      where: '${DatabaseTables.colWalletRole} = ?',
      whereArgs: [role.name],
      limit: 1,
    );

    if (results.isEmpty) return null;

    final row = results.first;
    final transactions = await getTransactionsForRole(role);

    return RoleWalletState(
      balance: (row[DatabaseTables.colWalletBalance] as num).toDouble(),
      pendingBalance: (row[DatabaseTables.colWalletPendingBalance] as num).toDouble(),
      totalWithdrawn: (row[DatabaseTables.colWalletTotalWithdrawn] as num).toDouble(),
      totalPaid: (row[DatabaseTables.colWalletTotalPaid] as num).toDouble(),
      transactions: transactions,
    );
  }

  /// Inserts a new transaction into the wallet
  Future<void> insertTransaction(
    MerchantTransaction txn, {
    required AuthUserRole role,
    String userId = '',
  }) async {
    final db = await _db;
    await db.insert(
      DatabaseTables.tableWalletTransactions,
      {
        DatabaseTables.colTxId: txn.id,
        DatabaseTables.colTxUserId: userId,
        DatabaseTables.colTxRole: role.name,
        DatabaseTables.colTxType: txn.type.name,
        DatabaseTables.colTxTitle: txn.title,
        DatabaseTables.colTxDate: txn.date,
        DatabaseTables.colTxAmount: txn.amount,
        DatabaseTables.colTxStatus: txn.status.name,
        DatabaseTables.colTxStatusLabel: txn.statusLabel,
        DatabaseTables.colTxWallet: txn.wallet,
        DatabaseTables.colTxRef: txn.ref,
        DatabaseTables.colTxCreatedAt: DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Inserts a batch of transactions (used for seeding)
  Future<void> insertTransactionsBatch(
    List<MerchantTransaction> txns, {
    required AuthUserRole role,
    String userId = '',
  }) async {
    final db = await _db;
    final batch = db.batch();
    for (final txn in txns) {
      batch.insert(
        DatabaseTables.tableWalletTransactions,
        {
          DatabaseTables.colTxId: txn.id,
          DatabaseTables.colTxUserId: userId,
          DatabaseTables.colTxRole: role.name,
          DatabaseTables.colTxType: txn.type.name,
          DatabaseTables.colTxTitle: txn.title,
          DatabaseTables.colTxDate: txn.date,
          DatabaseTables.colTxAmount: txn.amount,
          DatabaseTables.colTxStatus: txn.status.name,
          DatabaseTables.colTxStatusLabel: txn.statusLabel,
          DatabaseTables.colTxWallet: txn.wallet,
          DatabaseTables.colTxRef: txn.ref,
          DatabaseTables.colTxCreatedAt: DateTime.now().toIso8601String(),
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  /// Retrieves all transactions for a specific role
  Future<List<MerchantTransaction>> getTransactionsForRole(AuthUserRole role) async {
    final db = await _db;
    final List<Map<String, dynamic>> results = await db.query(
      DatabaseTables.tableWalletTransactions,
      where: '${DatabaseTables.colTxRole} = ?',
      whereArgs: [role.name],
      orderBy: '${DatabaseTables.colTxCreatedAt} DESC',
    );

    return results.map(_rowToTransaction).toList();
  }

  MerchantTransaction _rowToTransaction(Map<String, dynamic> row) {
    final typeName = row[DatabaseTables.colTxType] as String;
    final type = TransactionType.values.firstWhere(
      (t) => t.name == typeName,
      orElse: () => TransactionType.payment,
    );

    final statusName = row[DatabaseTables.colTxStatus] as String;
    final status = TransactionStatus.values.firstWhere(
      (s) => s.name == statusName,
      orElse: () => TransactionStatus.completed,
    );

    return MerchantTransaction(
      id: row[DatabaseTables.colTxId] as String,
      type: type,
      title: row[DatabaseTables.colTxTitle] as String,
      date: row[DatabaseTables.colTxDate] as String,
      amount: (row[DatabaseTables.colTxAmount] as num).toDouble(),
      status: status,
      statusLabel: row[DatabaseTables.colTxStatusLabel] as String? ?? 'مكتملة',
      wallet: row[DatabaseTables.colTxWallet] as String? ?? 'المحفظة الداخلية',
      ref: row[DatabaseTables.colTxRef] as String? ?? '',
    );
  }
}
