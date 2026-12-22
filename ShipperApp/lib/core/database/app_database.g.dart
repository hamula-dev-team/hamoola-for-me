// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_database.dart';

// ignore_for_file: type=lint
class $AuthDevicePreferencesTable extends AuthDevicePreferences
    with TableInfo<$AuthDevicePreferencesTable, AuthDevicePreference> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $AuthDevicePreferencesTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _portalCodeMeta = const VerificationMeta(
    'portalCode',
  );
  @override
  late final GeneratedColumn<String> portalCode = GeneratedColumn<String>(
    'portal_code',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _lastCountryCodeMeta = const VerificationMeta(
    'lastCountryCode',
  );
  @override
  late final GeneratedColumn<String> lastCountryCode = GeneratedColumn<String>(
    'last_country_code',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
    defaultValue: const Constant('+967'),
  );
  static const VerificationMeta _lastPhoneNumberMeta = const VerificationMeta(
    'lastPhoneNumber',
  );
  @override
  late final GeneratedColumn<String> lastPhoneNumber = GeneratedColumn<String>(
    'last_phone_number',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _preferredLocaleMeta = const VerificationMeta(
    'preferredLocale',
  );
  @override
  late final GeneratedColumn<String> preferredLocale = GeneratedColumn<String>(
    'preferred_locale',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
    defaultValue: const Constant('ar'),
  );
  static const VerificationMeta _lastLoginAtUtcMeta = const VerificationMeta(
    'lastLoginAtUtc',
  );
  @override
  late final GeneratedColumn<DateTime> lastLoginAtUtc =
      GeneratedColumn<DateTime>(
        'last_login_at_utc',
        aliasedName,
        true,
        type: DriftSqlType.dateTime,
        requiredDuringInsert: false,
      );
  @override
  List<GeneratedColumn> get $columns => [
    portalCode,
    lastCountryCode,
    lastPhoneNumber,
    preferredLocale,
    lastLoginAtUtc,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'auth_device_preferences';
  @override
  VerificationContext validateIntegrity(
    Insertable<AuthDevicePreference> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('portal_code')) {
      context.handle(
        _portalCodeMeta,
        portalCode.isAcceptableOrUnknown(data['portal_code']!, _portalCodeMeta),
      );
    } else if (isInserting) {
      context.missing(_portalCodeMeta);
    }
    if (data.containsKey('last_country_code')) {
      context.handle(
        _lastCountryCodeMeta,
        lastCountryCode.isAcceptableOrUnknown(
          data['last_country_code']!,
          _lastCountryCodeMeta,
        ),
      );
    }
    if (data.containsKey('last_phone_number')) {
      context.handle(
        _lastPhoneNumberMeta,
        lastPhoneNumber.isAcceptableOrUnknown(
          data['last_phone_number']!,
          _lastPhoneNumberMeta,
        ),
      );
    }
    if (data.containsKey('preferred_locale')) {
      context.handle(
        _preferredLocaleMeta,
        preferredLocale.isAcceptableOrUnknown(
          data['preferred_locale']!,
          _preferredLocaleMeta,
        ),
      );
    }
    if (data.containsKey('last_login_at_utc')) {
      context.handle(
        _lastLoginAtUtcMeta,
        lastLoginAtUtc.isAcceptableOrUnknown(
          data['last_login_at_utc']!,
          _lastLoginAtUtcMeta,
        ),
      );
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {portalCode};
  @override
  AuthDevicePreference map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return AuthDevicePreference(
      portalCode: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}portal_code'],
      )!,
      lastCountryCode: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}last_country_code'],
      )!,
      lastPhoneNumber: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}last_phone_number'],
      ),
      preferredLocale: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}preferred_locale'],
      )!,
      lastLoginAtUtc: attachedDatabase.typeMapping.read(
        DriftSqlType.dateTime,
        data['${effectivePrefix}last_login_at_utc'],
      ),
    );
  }

  @override
  $AuthDevicePreferencesTable createAlias(String alias) {
    return $AuthDevicePreferencesTable(attachedDatabase, alias);
  }
}

class AuthDevicePreference extends DataClass
    implements Insertable<AuthDevicePreference> {
  final String portalCode;
  final String lastCountryCode;
  final String? lastPhoneNumber;
  final String preferredLocale;
  final DateTime? lastLoginAtUtc;
  const AuthDevicePreference({
    required this.portalCode,
    required this.lastCountryCode,
    this.lastPhoneNumber,
    required this.preferredLocale,
    this.lastLoginAtUtc,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['portal_code'] = Variable<String>(portalCode);
    map['last_country_code'] = Variable<String>(lastCountryCode);
    if (!nullToAbsent || lastPhoneNumber != null) {
      map['last_phone_number'] = Variable<String>(lastPhoneNumber);
    }
    map['preferred_locale'] = Variable<String>(preferredLocale);
    if (!nullToAbsent || lastLoginAtUtc != null) {
      map['last_login_at_utc'] = Variable<DateTime>(lastLoginAtUtc);
    }
    return map;
  }

  AuthDevicePreferencesCompanion toCompanion(bool nullToAbsent) {
    return AuthDevicePreferencesCompanion(
      portalCode: Value(portalCode),
      lastCountryCode: Value(lastCountryCode),
      lastPhoneNumber: lastPhoneNumber == null && nullToAbsent
          ? const Value.absent()
          : Value(lastPhoneNumber),
      preferredLocale: Value(preferredLocale),
      lastLoginAtUtc: lastLoginAtUtc == null && nullToAbsent
          ? const Value.absent()
          : Value(lastLoginAtUtc),
    );
  }

  factory AuthDevicePreference.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return AuthDevicePreference(
      portalCode: serializer.fromJson<String>(json['portalCode']),
      lastCountryCode: serializer.fromJson<String>(json['lastCountryCode']),
      lastPhoneNumber: serializer.fromJson<String?>(json['lastPhoneNumber']),
      preferredLocale: serializer.fromJson<String>(json['preferredLocale']),
      lastLoginAtUtc: serializer.fromJson<DateTime?>(json['lastLoginAtUtc']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'portalCode': serializer.toJson<String>(portalCode),
      'lastCountryCode': serializer.toJson<String>(lastCountryCode),
      'lastPhoneNumber': serializer.toJson<String?>(lastPhoneNumber),
      'preferredLocale': serializer.toJson<String>(preferredLocale),
      'lastLoginAtUtc': serializer.toJson<DateTime?>(lastLoginAtUtc),
    };
  }

  AuthDevicePreference copyWith({
    String? portalCode,
    String? lastCountryCode,
    Value<String?> lastPhoneNumber = const Value.absent(),
    String? preferredLocale,
    Value<DateTime?> lastLoginAtUtc = const Value.absent(),
  }) => AuthDevicePreference(
    portalCode: portalCode ?? this.portalCode,
    lastCountryCode: lastCountryCode ?? this.lastCountryCode,
    lastPhoneNumber: lastPhoneNumber.present
        ? lastPhoneNumber.value
        : this.lastPhoneNumber,
    preferredLocale: preferredLocale ?? this.preferredLocale,
    lastLoginAtUtc: lastLoginAtUtc.present
        ? lastLoginAtUtc.value
        : this.lastLoginAtUtc,
  );
  AuthDevicePreference copyWithCompanion(AuthDevicePreferencesCompanion data) {
    return AuthDevicePreference(
      portalCode: data.portalCode.present
          ? data.portalCode.value
          : this.portalCode,
      lastCountryCode: data.lastCountryCode.present
          ? data.lastCountryCode.value
          : this.lastCountryCode,
      lastPhoneNumber: data.lastPhoneNumber.present
          ? data.lastPhoneNumber.value
          : this.lastPhoneNumber,
      preferredLocale: data.preferredLocale.present
          ? data.preferredLocale.value
          : this.preferredLocale,
      lastLoginAtUtc: data.lastLoginAtUtc.present
          ? data.lastLoginAtUtc.value
          : this.lastLoginAtUtc,
    );
  }

  @override
  String toString() {
    return (StringBuffer('AuthDevicePreference(')
          ..write('portalCode: $portalCode, ')
          ..write('lastCountryCode: $lastCountryCode, ')
          ..write('lastPhoneNumber: $lastPhoneNumber, ')
          ..write('preferredLocale: $preferredLocale, ')
          ..write('lastLoginAtUtc: $lastLoginAtUtc')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    portalCode,
    lastCountryCode,
    lastPhoneNumber,
    preferredLocale,
    lastLoginAtUtc,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is AuthDevicePreference &&
          other.portalCode == this.portalCode &&
          other.lastCountryCode == this.lastCountryCode &&
          other.lastPhoneNumber == this.lastPhoneNumber &&
          other.preferredLocale == this.preferredLocale &&
          other.lastLoginAtUtc == this.lastLoginAtUtc);
}

class AuthDevicePreferencesCompanion
    extends UpdateCompanion<AuthDevicePreference> {
  final Value<String> portalCode;
  final Value<String> lastCountryCode;
  final Value<String?> lastPhoneNumber;
  final Value<String> preferredLocale;
  final Value<DateTime?> lastLoginAtUtc;
  final Value<int> rowid;
  const AuthDevicePreferencesCompanion({
    this.portalCode = const Value.absent(),
    this.lastCountryCode = const Value.absent(),
    this.lastPhoneNumber = const Value.absent(),
    this.preferredLocale = const Value.absent(),
    this.lastLoginAtUtc = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  AuthDevicePreferencesCompanion.insert({
    required String portalCode,
    this.lastCountryCode = const Value.absent(),
    this.lastPhoneNumber = const Value.absent(),
    this.preferredLocale = const Value.absent(),
    this.lastLoginAtUtc = const Value.absent(),
    this.rowid = const Value.absent(),
  }) : portalCode = Value(portalCode);
  static Insertable<AuthDevicePreference> custom({
    Expression<String>? portalCode,
    Expression<String>? lastCountryCode,
    Expression<String>? lastPhoneNumber,
    Expression<String>? preferredLocale,
    Expression<DateTime>? lastLoginAtUtc,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (portalCode != null) 'portal_code': portalCode,
      if (lastCountryCode != null) 'last_country_code': lastCountryCode,
      if (lastPhoneNumber != null) 'last_phone_number': lastPhoneNumber,
      if (preferredLocale != null) 'preferred_locale': preferredLocale,
      if (lastLoginAtUtc != null) 'last_login_at_utc': lastLoginAtUtc,
      if (rowid != null) 'rowid': rowid,
    });
  }

  AuthDevicePreferencesCompanion copyWith({
    Value<String>? portalCode,
    Value<String>? lastCountryCode,
    Value<String?>? lastPhoneNumber,
    Value<String>? preferredLocale,
    Value<DateTime?>? lastLoginAtUtc,
    Value<int>? rowid,
  }) {
    return AuthDevicePreferencesCompanion(
      portalCode: portalCode ?? this.portalCode,
      lastCountryCode: lastCountryCode ?? this.lastCountryCode,
      lastPhoneNumber: lastPhoneNumber ?? this.lastPhoneNumber,
      preferredLocale: preferredLocale ?? this.preferredLocale,
      lastLoginAtUtc: lastLoginAtUtc ?? this.lastLoginAtUtc,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (portalCode.present) {
      map['portal_code'] = Variable<String>(portalCode.value);
    }
    if (lastCountryCode.present) {
      map['last_country_code'] = Variable<String>(lastCountryCode.value);
    }
    if (lastPhoneNumber.present) {
      map['last_phone_number'] = Variable<String>(lastPhoneNumber.value);
    }
    if (preferredLocale.present) {
      map['preferred_locale'] = Variable<String>(preferredLocale.value);
    }
    if (lastLoginAtUtc.present) {
      map['last_login_at_utc'] = Variable<DateTime>(lastLoginAtUtc.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('AuthDevicePreferencesCompanion(')
          ..write('portalCode: $portalCode, ')
          ..write('lastCountryCode: $lastCountryCode, ')
          ..write('lastPhoneNumber: $lastPhoneNumber, ')
          ..write('preferredLocale: $preferredLocale, ')
          ..write('lastLoginAtUtc: $lastLoginAtUtc, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $CachedUserProfilesTable extends CachedUserProfiles
    with TableInfo<$CachedUserProfilesTable, CachedUserProfile> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $CachedUserProfilesTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _userIdMeta = const VerificationMeta('userId');
  @override
  late final GeneratedColumn<String> userId = GeneratedColumn<String>(
    'user_id',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _customerCodeMeta = const VerificationMeta(
    'customerCode',
  );
  @override
  late final GeneratedColumn<String> customerCode = GeneratedColumn<String>(
    'customer_code',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _firstNameMeta = const VerificationMeta(
    'firstName',
  );
  @override
  late final GeneratedColumn<String> firstName = GeneratedColumn<String>(
    'first_name',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _lastNameMeta = const VerificationMeta(
    'lastName',
  );
  @override
  late final GeneratedColumn<String> lastName = GeneratedColumn<String>(
    'last_name',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _accountTypeMeta = const VerificationMeta(
    'accountType',
  );
  @override
  late final GeneratedColumn<String> accountType = GeneratedColumn<String>(
    'account_type',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _verificationStatusMeta =
      const VerificationMeta('verificationStatus');
  @override
  late final GeneratedColumn<String> verificationStatus =
      GeneratedColumn<String>(
        'verification_status',
        aliasedName,
        false,
        type: DriftSqlType.string,
        requiredDuringInsert: true,
      );
  static const VerificationMeta _accountStatusMeta = const VerificationMeta(
    'accountStatus',
  );
  @override
  late final GeneratedColumn<String> accountStatus = GeneratedColumn<String>(
    'account_status',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _lastRejectionReasonMeta =
      const VerificationMeta('lastRejectionReason');
  @override
  late final GeneratedColumn<String> lastRejectionReason =
      GeneratedColumn<String>(
        'last_rejection_reason',
        aliasedName,
        true,
        type: DriftSqlType.string,
        requiredDuringInsert: false,
      );
  static const VerificationMeta _updatedAtUtcMeta = const VerificationMeta(
    'updatedAtUtc',
  );
  @override
  late final GeneratedColumn<DateTime> updatedAtUtc = GeneratedColumn<DateTime>(
    'updated_at_utc',
    aliasedName,
    false,
    type: DriftSqlType.dateTime,
    requiredDuringInsert: true,
  );
  @override
  List<GeneratedColumn> get $columns => [
    userId,
    customerCode,
    firstName,
    lastName,
    accountType,
    verificationStatus,
    accountStatus,
    lastRejectionReason,
    updatedAtUtc,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'cached_user_profiles';
  @override
  VerificationContext validateIntegrity(
    Insertable<CachedUserProfile> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('user_id')) {
      context.handle(
        _userIdMeta,
        userId.isAcceptableOrUnknown(data['user_id']!, _userIdMeta),
      );
    } else if (isInserting) {
      context.missing(_userIdMeta);
    }
    if (data.containsKey('customer_code')) {
      context.handle(
        _customerCodeMeta,
        customerCode.isAcceptableOrUnknown(
          data['customer_code']!,
          _customerCodeMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_customerCodeMeta);
    }
    if (data.containsKey('first_name')) {
      context.handle(
        _firstNameMeta,
        firstName.isAcceptableOrUnknown(data['first_name']!, _firstNameMeta),
      );
    } else if (isInserting) {
      context.missing(_firstNameMeta);
    }
    if (data.containsKey('last_name')) {
      context.handle(
        _lastNameMeta,
        lastName.isAcceptableOrUnknown(data['last_name']!, _lastNameMeta),
      );
    } else if (isInserting) {
      context.missing(_lastNameMeta);
    }
    if (data.containsKey('account_type')) {
      context.handle(
        _accountTypeMeta,
        accountType.isAcceptableOrUnknown(
          data['account_type']!,
          _accountTypeMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_accountTypeMeta);
    }
    if (data.containsKey('verification_status')) {
      context.handle(
        _verificationStatusMeta,
        verificationStatus.isAcceptableOrUnknown(
          data['verification_status']!,
          _verificationStatusMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_verificationStatusMeta);
    }
    if (data.containsKey('account_status')) {
      context.handle(
        _accountStatusMeta,
        accountStatus.isAcceptableOrUnknown(
          data['account_status']!,
          _accountStatusMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_accountStatusMeta);
    }
    if (data.containsKey('last_rejection_reason')) {
      context.handle(
        _lastRejectionReasonMeta,
        lastRejectionReason.isAcceptableOrUnknown(
          data['last_rejection_reason']!,
          _lastRejectionReasonMeta,
        ),
      );
    }
    if (data.containsKey('updated_at_utc')) {
      context.handle(
        _updatedAtUtcMeta,
        updatedAtUtc.isAcceptableOrUnknown(
          data['updated_at_utc']!,
          _updatedAtUtcMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_updatedAtUtcMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {userId};
  @override
  CachedUserProfile map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return CachedUserProfile(
      userId: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}user_id'],
      )!,
      customerCode: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}customer_code'],
      )!,
      firstName: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}first_name'],
      )!,
      lastName: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}last_name'],
      )!,
      accountType: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}account_type'],
      )!,
      verificationStatus: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}verification_status'],
      )!,
      accountStatus: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}account_status'],
      )!,
      lastRejectionReason: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}last_rejection_reason'],
      ),
      updatedAtUtc: attachedDatabase.typeMapping.read(
        DriftSqlType.dateTime,
        data['${effectivePrefix}updated_at_utc'],
      )!,
    );
  }

  @override
  $CachedUserProfilesTable createAlias(String alias) {
    return $CachedUserProfilesTable(attachedDatabase, alias);
  }
}

class CachedUserProfile extends DataClass
    implements Insertable<CachedUserProfile> {
  final String userId;
  final String customerCode;
  final String firstName;
  final String lastName;
  final String accountType;
  final String verificationStatus;
  final String accountStatus;
  final String? lastRejectionReason;
  final DateTime updatedAtUtc;
  const CachedUserProfile({
    required this.userId,
    required this.customerCode,
    required this.firstName,
    required this.lastName,
    required this.accountType,
    required this.verificationStatus,
    required this.accountStatus,
    this.lastRejectionReason,
    required this.updatedAtUtc,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['user_id'] = Variable<String>(userId);
    map['customer_code'] = Variable<String>(customerCode);
    map['first_name'] = Variable<String>(firstName);
    map['last_name'] = Variable<String>(lastName);
    map['account_type'] = Variable<String>(accountType);
    map['verification_status'] = Variable<String>(verificationStatus);
    map['account_status'] = Variable<String>(accountStatus);
    if (!nullToAbsent || lastRejectionReason != null) {
      map['last_rejection_reason'] = Variable<String>(lastRejectionReason);
    }
    map['updated_at_utc'] = Variable<DateTime>(updatedAtUtc);
    return map;
  }

  CachedUserProfilesCompanion toCompanion(bool nullToAbsent) {
    return CachedUserProfilesCompanion(
      userId: Value(userId),
      customerCode: Value(customerCode),
      firstName: Value(firstName),
      lastName: Value(lastName),
      accountType: Value(accountType),
      verificationStatus: Value(verificationStatus),
      accountStatus: Value(accountStatus),
      lastRejectionReason: lastRejectionReason == null && nullToAbsent
          ? const Value.absent()
          : Value(lastRejectionReason),
      updatedAtUtc: Value(updatedAtUtc),
    );
  }

  factory CachedUserProfile.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return CachedUserProfile(
      userId: serializer.fromJson<String>(json['userId']),
      customerCode: serializer.fromJson<String>(json['customerCode']),
      firstName: serializer.fromJson<String>(json['firstName']),
      lastName: serializer.fromJson<String>(json['lastName']),
      accountType: serializer.fromJson<String>(json['accountType']),
      verificationStatus: serializer.fromJson<String>(
        json['verificationStatus'],
      ),
      accountStatus: serializer.fromJson<String>(json['accountStatus']),
      lastRejectionReason: serializer.fromJson<String?>(
        json['lastRejectionReason'],
      ),
      updatedAtUtc: serializer.fromJson<DateTime>(json['updatedAtUtc']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'userId': serializer.toJson<String>(userId),
      'customerCode': serializer.toJson<String>(customerCode),
      'firstName': serializer.toJson<String>(firstName),
      'lastName': serializer.toJson<String>(lastName),
      'accountType': serializer.toJson<String>(accountType),
      'verificationStatus': serializer.toJson<String>(verificationStatus),
      'accountStatus': serializer.toJson<String>(accountStatus),
      'lastRejectionReason': serializer.toJson<String?>(lastRejectionReason),
      'updatedAtUtc': serializer.toJson<DateTime>(updatedAtUtc),
    };
  }

  CachedUserProfile copyWith({
    String? userId,
    String? customerCode,
    String? firstName,
    String? lastName,
    String? accountType,
    String? verificationStatus,
    String? accountStatus,
    Value<String?> lastRejectionReason = const Value.absent(),
    DateTime? updatedAtUtc,
  }) => CachedUserProfile(
    userId: userId ?? this.userId,
    customerCode: customerCode ?? this.customerCode,
    firstName: firstName ?? this.firstName,
    lastName: lastName ?? this.lastName,
    accountType: accountType ?? this.accountType,
    verificationStatus: verificationStatus ?? this.verificationStatus,
    accountStatus: accountStatus ?? this.accountStatus,
    lastRejectionReason: lastRejectionReason.present
        ? lastRejectionReason.value
        : this.lastRejectionReason,
    updatedAtUtc: updatedAtUtc ?? this.updatedAtUtc,
  );
  CachedUserProfile copyWithCompanion(CachedUserProfilesCompanion data) {
    return CachedUserProfile(
      userId: data.userId.present ? data.userId.value : this.userId,
      customerCode: data.customerCode.present
          ? data.customerCode.value
          : this.customerCode,
      firstName: data.firstName.present ? data.firstName.value : this.firstName,
      lastName: data.lastName.present ? data.lastName.value : this.lastName,
      accountType: data.accountType.present
          ? data.accountType.value
          : this.accountType,
      verificationStatus: data.verificationStatus.present
          ? data.verificationStatus.value
          : this.verificationStatus,
      accountStatus: data.accountStatus.present
          ? data.accountStatus.value
          : this.accountStatus,
      lastRejectionReason: data.lastRejectionReason.present
          ? data.lastRejectionReason.value
          : this.lastRejectionReason,
      updatedAtUtc: data.updatedAtUtc.present
          ? data.updatedAtUtc.value
          : this.updatedAtUtc,
    );
  }

  @override
  String toString() {
    return (StringBuffer('CachedUserProfile(')
          ..write('userId: $userId, ')
          ..write('customerCode: $customerCode, ')
          ..write('firstName: $firstName, ')
          ..write('lastName: $lastName, ')
          ..write('accountType: $accountType, ')
          ..write('verificationStatus: $verificationStatus, ')
          ..write('accountStatus: $accountStatus, ')
          ..write('lastRejectionReason: $lastRejectionReason, ')
          ..write('updatedAtUtc: $updatedAtUtc')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode => Object.hash(
    userId,
    customerCode,
    firstName,
    lastName,
    accountType,
    verificationStatus,
    accountStatus,
    lastRejectionReason,
    updatedAtUtc,
  );
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is CachedUserProfile &&
          other.userId == this.userId &&
          other.customerCode == this.customerCode &&
          other.firstName == this.firstName &&
          other.lastName == this.lastName &&
          other.accountType == this.accountType &&
          other.verificationStatus == this.verificationStatus &&
          other.accountStatus == this.accountStatus &&
          other.lastRejectionReason == this.lastRejectionReason &&
          other.updatedAtUtc == this.updatedAtUtc);
}

class CachedUserProfilesCompanion extends UpdateCompanion<CachedUserProfile> {
  final Value<String> userId;
  final Value<String> customerCode;
  final Value<String> firstName;
  final Value<String> lastName;
  final Value<String> accountType;
  final Value<String> verificationStatus;
  final Value<String> accountStatus;
  final Value<String?> lastRejectionReason;
  final Value<DateTime> updatedAtUtc;
  final Value<int> rowid;
  const CachedUserProfilesCompanion({
    this.userId = const Value.absent(),
    this.customerCode = const Value.absent(),
    this.firstName = const Value.absent(),
    this.lastName = const Value.absent(),
    this.accountType = const Value.absent(),
    this.verificationStatus = const Value.absent(),
    this.accountStatus = const Value.absent(),
    this.lastRejectionReason = const Value.absent(),
    this.updatedAtUtc = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  CachedUserProfilesCompanion.insert({
    required String userId,
    required String customerCode,
    required String firstName,
    required String lastName,
    required String accountType,
    required String verificationStatus,
    required String accountStatus,
    this.lastRejectionReason = const Value.absent(),
    required DateTime updatedAtUtc,
    this.rowid = const Value.absent(),
  }) : userId = Value(userId),
       customerCode = Value(customerCode),
       firstName = Value(firstName),
       lastName = Value(lastName),
       accountType = Value(accountType),
       verificationStatus = Value(verificationStatus),
       accountStatus = Value(accountStatus),
       updatedAtUtc = Value(updatedAtUtc);
  static Insertable<CachedUserProfile> custom({
    Expression<String>? userId,
    Expression<String>? customerCode,
    Expression<String>? firstName,
    Expression<String>? lastName,
    Expression<String>? accountType,
    Expression<String>? verificationStatus,
    Expression<String>? accountStatus,
    Expression<String>? lastRejectionReason,
    Expression<DateTime>? updatedAtUtc,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (userId != null) 'user_id': userId,
      if (customerCode != null) 'customer_code': customerCode,
      if (firstName != null) 'first_name': firstName,
      if (lastName != null) 'last_name': lastName,
      if (accountType != null) 'account_type': accountType,
      if (verificationStatus != null) 'verification_status': verificationStatus,
      if (accountStatus != null) 'account_status': accountStatus,
      if (lastRejectionReason != null)
        'last_rejection_reason': lastRejectionReason,
      if (updatedAtUtc != null) 'updated_at_utc': updatedAtUtc,
      if (rowid != null) 'rowid': rowid,
    });
  }

  CachedUserProfilesCompanion copyWith({
    Value<String>? userId,
    Value<String>? customerCode,
    Value<String>? firstName,
    Value<String>? lastName,
    Value<String>? accountType,
    Value<String>? verificationStatus,
    Value<String>? accountStatus,
    Value<String?>? lastRejectionReason,
    Value<DateTime>? updatedAtUtc,
    Value<int>? rowid,
  }) {
    return CachedUserProfilesCompanion(
      userId: userId ?? this.userId,
      customerCode: customerCode ?? this.customerCode,
      firstName: firstName ?? this.firstName,
      lastName: lastName ?? this.lastName,
      accountType: accountType ?? this.accountType,
      verificationStatus: verificationStatus ?? this.verificationStatus,
      accountStatus: accountStatus ?? this.accountStatus,
      lastRejectionReason: lastRejectionReason ?? this.lastRejectionReason,
      updatedAtUtc: updatedAtUtc ?? this.updatedAtUtc,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (userId.present) {
      map['user_id'] = Variable<String>(userId.value);
    }
    if (customerCode.present) {
      map['customer_code'] = Variable<String>(customerCode.value);
    }
    if (firstName.present) {
      map['first_name'] = Variable<String>(firstName.value);
    }
    if (lastName.present) {
      map['last_name'] = Variable<String>(lastName.value);
    }
    if (accountType.present) {
      map['account_type'] = Variable<String>(accountType.value);
    }
    if (verificationStatus.present) {
      map['verification_status'] = Variable<String>(verificationStatus.value);
    }
    if (accountStatus.present) {
      map['account_status'] = Variable<String>(accountStatus.value);
    }
    if (lastRejectionReason.present) {
      map['last_rejection_reason'] = Variable<String>(
        lastRejectionReason.value,
      );
    }
    if (updatedAtUtc.present) {
      map['updated_at_utc'] = Variable<DateTime>(updatedAtUtc.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('CachedUserProfilesCompanion(')
          ..write('userId: $userId, ')
          ..write('customerCode: $customerCode, ')
          ..write('firstName: $firstName, ')
          ..write('lastName: $lastName, ')
          ..write('accountType: $accountType, ')
          ..write('verificationStatus: $verificationStatus, ')
          ..write('accountStatus: $accountStatus, ')
          ..write('lastRejectionReason: $lastRejectionReason, ')
          ..write('updatedAtUtc: $updatedAtUtc, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

class $SyncCursorsTable extends SyncCursors
    with TableInfo<$SyncCursorsTable, SyncCursor> {
  @override
  final GeneratedDatabase attachedDatabase;
  final String? _alias;
  $SyncCursorsTable(this.attachedDatabase, [this._alias]);
  static const VerificationMeta _feedKeyMeta = const VerificationMeta(
    'feedKey',
  );
  @override
  late final GeneratedColumn<String> feedKey = GeneratedColumn<String>(
    'feed_key',
    aliasedName,
    false,
    type: DriftSqlType.string,
    requiredDuringInsert: true,
  );
  static const VerificationMeta _nextCursorMeta = const VerificationMeta(
    'nextCursor',
  );
  @override
  late final GeneratedColumn<String> nextCursor = GeneratedColumn<String>(
    'next_cursor',
    aliasedName,
    true,
    type: DriftSqlType.string,
    requiredDuringInsert: false,
  );
  static const VerificationMeta _hasMoreMeta = const VerificationMeta(
    'hasMore',
  );
  @override
  late final GeneratedColumn<bool> hasMore = GeneratedColumn<bool>(
    'has_more',
    aliasedName,
    false,
    type: DriftSqlType.bool,
    requiredDuringInsert: false,
    defaultConstraints: GeneratedColumn.constraintIsAlways(
      'CHECK ("has_more" IN (0, 1))',
    ),
    defaultValue: const Constant(true),
  );
  static const VerificationMeta _lastSyncedAtUtcMeta = const VerificationMeta(
    'lastSyncedAtUtc',
  );
  @override
  late final GeneratedColumn<DateTime> lastSyncedAtUtc =
      GeneratedColumn<DateTime>(
        'last_synced_at_utc',
        aliasedName,
        false,
        type: DriftSqlType.dateTime,
        requiredDuringInsert: true,
      );
  @override
  List<GeneratedColumn> get $columns => [
    feedKey,
    nextCursor,
    hasMore,
    lastSyncedAtUtc,
  ];
  @override
  String get aliasedName => _alias ?? actualTableName;
  @override
  String get actualTableName => $name;
  static const String $name = 'sync_cursors';
  @override
  VerificationContext validateIntegrity(
    Insertable<SyncCursor> instance, {
    bool isInserting = false,
  }) {
    final context = VerificationContext();
    final data = instance.toColumns(true);
    if (data.containsKey('feed_key')) {
      context.handle(
        _feedKeyMeta,
        feedKey.isAcceptableOrUnknown(data['feed_key']!, _feedKeyMeta),
      );
    } else if (isInserting) {
      context.missing(_feedKeyMeta);
    }
    if (data.containsKey('next_cursor')) {
      context.handle(
        _nextCursorMeta,
        nextCursor.isAcceptableOrUnknown(data['next_cursor']!, _nextCursorMeta),
      );
    }
    if (data.containsKey('has_more')) {
      context.handle(
        _hasMoreMeta,
        hasMore.isAcceptableOrUnknown(data['has_more']!, _hasMoreMeta),
      );
    }
    if (data.containsKey('last_synced_at_utc')) {
      context.handle(
        _lastSyncedAtUtcMeta,
        lastSyncedAtUtc.isAcceptableOrUnknown(
          data['last_synced_at_utc']!,
          _lastSyncedAtUtcMeta,
        ),
      );
    } else if (isInserting) {
      context.missing(_lastSyncedAtUtcMeta);
    }
    return context;
  }

  @override
  Set<GeneratedColumn> get $primaryKey => {feedKey};
  @override
  SyncCursor map(Map<String, dynamic> data, {String? tablePrefix}) {
    final effectivePrefix = tablePrefix != null ? '$tablePrefix.' : '';
    return SyncCursor(
      feedKey: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}feed_key'],
      )!,
      nextCursor: attachedDatabase.typeMapping.read(
        DriftSqlType.string,
        data['${effectivePrefix}next_cursor'],
      ),
      hasMore: attachedDatabase.typeMapping.read(
        DriftSqlType.bool,
        data['${effectivePrefix}has_more'],
      )!,
      lastSyncedAtUtc: attachedDatabase.typeMapping.read(
        DriftSqlType.dateTime,
        data['${effectivePrefix}last_synced_at_utc'],
      )!,
    );
  }

  @override
  $SyncCursorsTable createAlias(String alias) {
    return $SyncCursorsTable(attachedDatabase, alias);
  }
}

class SyncCursor extends DataClass implements Insertable<SyncCursor> {
  final String feedKey;
  final String? nextCursor;
  final bool hasMore;
  final DateTime lastSyncedAtUtc;
  const SyncCursor({
    required this.feedKey,
    this.nextCursor,
    required this.hasMore,
    required this.lastSyncedAtUtc,
  });
  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    map['feed_key'] = Variable<String>(feedKey);
    if (!nullToAbsent || nextCursor != null) {
      map['next_cursor'] = Variable<String>(nextCursor);
    }
    map['has_more'] = Variable<bool>(hasMore);
    map['last_synced_at_utc'] = Variable<DateTime>(lastSyncedAtUtc);
    return map;
  }

  SyncCursorsCompanion toCompanion(bool nullToAbsent) {
    return SyncCursorsCompanion(
      feedKey: Value(feedKey),
      nextCursor: nextCursor == null && nullToAbsent
          ? const Value.absent()
          : Value(nextCursor),
      hasMore: Value(hasMore),
      lastSyncedAtUtc: Value(lastSyncedAtUtc),
    );
  }

  factory SyncCursor.fromJson(
    Map<String, dynamic> json, {
    ValueSerializer? serializer,
  }) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return SyncCursor(
      feedKey: serializer.fromJson<String>(json['feedKey']),
      nextCursor: serializer.fromJson<String?>(json['nextCursor']),
      hasMore: serializer.fromJson<bool>(json['hasMore']),
      lastSyncedAtUtc: serializer.fromJson<DateTime>(json['lastSyncedAtUtc']),
    );
  }
  @override
  Map<String, dynamic> toJson({ValueSerializer? serializer}) {
    serializer ??= driftRuntimeOptions.defaultSerializer;
    return <String, dynamic>{
      'feedKey': serializer.toJson<String>(feedKey),
      'nextCursor': serializer.toJson<String?>(nextCursor),
      'hasMore': serializer.toJson<bool>(hasMore),
      'lastSyncedAtUtc': serializer.toJson<DateTime>(lastSyncedAtUtc),
    };
  }

  SyncCursor copyWith({
    String? feedKey,
    Value<String?> nextCursor = const Value.absent(),
    bool? hasMore,
    DateTime? lastSyncedAtUtc,
  }) => SyncCursor(
    feedKey: feedKey ?? this.feedKey,
    nextCursor: nextCursor.present ? nextCursor.value : this.nextCursor,
    hasMore: hasMore ?? this.hasMore,
    lastSyncedAtUtc: lastSyncedAtUtc ?? this.lastSyncedAtUtc,
  );
  SyncCursor copyWithCompanion(SyncCursorsCompanion data) {
    return SyncCursor(
      feedKey: data.feedKey.present ? data.feedKey.value : this.feedKey,
      nextCursor: data.nextCursor.present
          ? data.nextCursor.value
          : this.nextCursor,
      hasMore: data.hasMore.present ? data.hasMore.value : this.hasMore,
      lastSyncedAtUtc: data.lastSyncedAtUtc.present
          ? data.lastSyncedAtUtc.value
          : this.lastSyncedAtUtc,
    );
  }

  @override
  String toString() {
    return (StringBuffer('SyncCursor(')
          ..write('feedKey: $feedKey, ')
          ..write('nextCursor: $nextCursor, ')
          ..write('hasMore: $hasMore, ')
          ..write('lastSyncedAtUtc: $lastSyncedAtUtc')
          ..write(')'))
        .toString();
  }

  @override
  int get hashCode =>
      Object.hash(feedKey, nextCursor, hasMore, lastSyncedAtUtc);
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is SyncCursor &&
          other.feedKey == this.feedKey &&
          other.nextCursor == this.nextCursor &&
          other.hasMore == this.hasMore &&
          other.lastSyncedAtUtc == this.lastSyncedAtUtc);
}

class SyncCursorsCompanion extends UpdateCompanion<SyncCursor> {
  final Value<String> feedKey;
  final Value<String?> nextCursor;
  final Value<bool> hasMore;
  final Value<DateTime> lastSyncedAtUtc;
  final Value<int> rowid;
  const SyncCursorsCompanion({
    this.feedKey = const Value.absent(),
    this.nextCursor = const Value.absent(),
    this.hasMore = const Value.absent(),
    this.lastSyncedAtUtc = const Value.absent(),
    this.rowid = const Value.absent(),
  });
  SyncCursorsCompanion.insert({
    required String feedKey,
    this.nextCursor = const Value.absent(),
    this.hasMore = const Value.absent(),
    required DateTime lastSyncedAtUtc,
    this.rowid = const Value.absent(),
  }) : feedKey = Value(feedKey),
       lastSyncedAtUtc = Value(lastSyncedAtUtc);
  static Insertable<SyncCursor> custom({
    Expression<String>? feedKey,
    Expression<String>? nextCursor,
    Expression<bool>? hasMore,
    Expression<DateTime>? lastSyncedAtUtc,
    Expression<int>? rowid,
  }) {
    return RawValuesInsertable({
      if (feedKey != null) 'feed_key': feedKey,
      if (nextCursor != null) 'next_cursor': nextCursor,
      if (hasMore != null) 'has_more': hasMore,
      if (lastSyncedAtUtc != null) 'last_synced_at_utc': lastSyncedAtUtc,
      if (rowid != null) 'rowid': rowid,
    });
  }

  SyncCursorsCompanion copyWith({
    Value<String>? feedKey,
    Value<String?>? nextCursor,
    Value<bool>? hasMore,
    Value<DateTime>? lastSyncedAtUtc,
    Value<int>? rowid,
  }) {
    return SyncCursorsCompanion(
      feedKey: feedKey ?? this.feedKey,
      nextCursor: nextCursor ?? this.nextCursor,
      hasMore: hasMore ?? this.hasMore,
      lastSyncedAtUtc: lastSyncedAtUtc ?? this.lastSyncedAtUtc,
      rowid: rowid ?? this.rowid,
    );
  }

  @override
  Map<String, Expression> toColumns(bool nullToAbsent) {
    final map = <String, Expression>{};
    if (feedKey.present) {
      map['feed_key'] = Variable<String>(feedKey.value);
    }
    if (nextCursor.present) {
      map['next_cursor'] = Variable<String>(nextCursor.value);
    }
    if (hasMore.present) {
      map['has_more'] = Variable<bool>(hasMore.value);
    }
    if (lastSyncedAtUtc.present) {
      map['last_synced_at_utc'] = Variable<DateTime>(lastSyncedAtUtc.value);
    }
    if (rowid.present) {
      map['rowid'] = Variable<int>(rowid.value);
    }
    return map;
  }

  @override
  String toString() {
    return (StringBuffer('SyncCursorsCompanion(')
          ..write('feedKey: $feedKey, ')
          ..write('nextCursor: $nextCursor, ')
          ..write('hasMore: $hasMore, ')
          ..write('lastSyncedAtUtc: $lastSyncedAtUtc, ')
          ..write('rowid: $rowid')
          ..write(')'))
        .toString();
  }
}

abstract class _$AppDatabase extends GeneratedDatabase {
  _$AppDatabase(QueryExecutor e) : super(e);
  $AppDatabaseManager get managers => $AppDatabaseManager(this);
  late final $AuthDevicePreferencesTable authDevicePreferences =
      $AuthDevicePreferencesTable(this);
  late final $CachedUserProfilesTable cachedUserProfiles =
      $CachedUserProfilesTable(this);
  late final $SyncCursorsTable syncCursors = $SyncCursorsTable(this);
  @override
  Iterable<TableInfo<Table, Object?>> get allTables =>
      allSchemaEntities.whereType<TableInfo<Table, Object?>>();
  @override
  List<DatabaseSchemaEntity> get allSchemaEntities => [
    authDevicePreferences,
    cachedUserProfiles,
    syncCursors,
  ];
}

typedef $$AuthDevicePreferencesTableCreateCompanionBuilder =
    AuthDevicePreferencesCompanion Function({
      required String portalCode,
      Value<String> lastCountryCode,
      Value<String?> lastPhoneNumber,
      Value<String> preferredLocale,
      Value<DateTime?> lastLoginAtUtc,
      Value<int> rowid,
    });
typedef $$AuthDevicePreferencesTableUpdateCompanionBuilder =
    AuthDevicePreferencesCompanion Function({
      Value<String> portalCode,
      Value<String> lastCountryCode,
      Value<String?> lastPhoneNumber,
      Value<String> preferredLocale,
      Value<DateTime?> lastLoginAtUtc,
      Value<int> rowid,
    });

class $$AuthDevicePreferencesTableFilterComposer
    extends Composer<_$AppDatabase, $AuthDevicePreferencesTable> {
  $$AuthDevicePreferencesTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get portalCode => $composableBuilder(
    column: $table.portalCode,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get lastCountryCode => $composableBuilder(
    column: $table.lastCountryCode,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get lastPhoneNumber => $composableBuilder(
    column: $table.lastPhoneNumber,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get preferredLocale => $composableBuilder(
    column: $table.preferredLocale,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<DateTime> get lastLoginAtUtc => $composableBuilder(
    column: $table.lastLoginAtUtc,
    builder: (column) => ColumnFilters(column),
  );
}

class $$AuthDevicePreferencesTableOrderingComposer
    extends Composer<_$AppDatabase, $AuthDevicePreferencesTable> {
  $$AuthDevicePreferencesTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get portalCode => $composableBuilder(
    column: $table.portalCode,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get lastCountryCode => $composableBuilder(
    column: $table.lastCountryCode,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get lastPhoneNumber => $composableBuilder(
    column: $table.lastPhoneNumber,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get preferredLocale => $composableBuilder(
    column: $table.preferredLocale,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<DateTime> get lastLoginAtUtc => $composableBuilder(
    column: $table.lastLoginAtUtc,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$AuthDevicePreferencesTableAnnotationComposer
    extends Composer<_$AppDatabase, $AuthDevicePreferencesTable> {
  $$AuthDevicePreferencesTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get portalCode => $composableBuilder(
    column: $table.portalCode,
    builder: (column) => column,
  );

  GeneratedColumn<String> get lastCountryCode => $composableBuilder(
    column: $table.lastCountryCode,
    builder: (column) => column,
  );

  GeneratedColumn<String> get lastPhoneNumber => $composableBuilder(
    column: $table.lastPhoneNumber,
    builder: (column) => column,
  );

  GeneratedColumn<String> get preferredLocale => $composableBuilder(
    column: $table.preferredLocale,
    builder: (column) => column,
  );

  GeneratedColumn<DateTime> get lastLoginAtUtc => $composableBuilder(
    column: $table.lastLoginAtUtc,
    builder: (column) => column,
  );
}

class $$AuthDevicePreferencesTableTableManager
    extends
        RootTableManager<
          _$AppDatabase,
          $AuthDevicePreferencesTable,
          AuthDevicePreference,
          $$AuthDevicePreferencesTableFilterComposer,
          $$AuthDevicePreferencesTableOrderingComposer,
          $$AuthDevicePreferencesTableAnnotationComposer,
          $$AuthDevicePreferencesTableCreateCompanionBuilder,
          $$AuthDevicePreferencesTableUpdateCompanionBuilder,
          (
            AuthDevicePreference,
            BaseReferences<
              _$AppDatabase,
              $AuthDevicePreferencesTable,
              AuthDevicePreference
            >,
          ),
          AuthDevicePreference,
          PrefetchHooks Function()
        > {
  $$AuthDevicePreferencesTableTableManager(
    _$AppDatabase db,
    $AuthDevicePreferencesTable table,
  ) : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$AuthDevicePreferencesTableFilterComposer(
                $db: db,
                $table: table,
              ),
          createOrderingComposer: () =>
              $$AuthDevicePreferencesTableOrderingComposer(
                $db: db,
                $table: table,
              ),
          createComputedFieldComposer: () =>
              $$AuthDevicePreferencesTableAnnotationComposer(
                $db: db,
                $table: table,
              ),
          updateCompanionCallback:
              ({
                Value<String> portalCode = const Value.absent(),
                Value<String> lastCountryCode = const Value.absent(),
                Value<String?> lastPhoneNumber = const Value.absent(),
                Value<String> preferredLocale = const Value.absent(),
                Value<DateTime?> lastLoginAtUtc = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => AuthDevicePreferencesCompanion(
                portalCode: portalCode,
                lastCountryCode: lastCountryCode,
                lastPhoneNumber: lastPhoneNumber,
                preferredLocale: preferredLocale,
                lastLoginAtUtc: lastLoginAtUtc,
                rowid: rowid,
              ),
          createCompanionCallback:
              ({
                required String portalCode,
                Value<String> lastCountryCode = const Value.absent(),
                Value<String?> lastPhoneNumber = const Value.absent(),
                Value<String> preferredLocale = const Value.absent(),
                Value<DateTime?> lastLoginAtUtc = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => AuthDevicePreferencesCompanion.insert(
                portalCode: portalCode,
                lastCountryCode: lastCountryCode,
                lastPhoneNumber: lastPhoneNumber,
                preferredLocale: preferredLocale,
                lastLoginAtUtc: lastLoginAtUtc,
                rowid: rowid,
              ),
          withReferenceMapper: (p0) => p0
              .map(
                (e) => (
                  e.readTable<
                    $AuthDevicePreferencesTable,
                    AuthDevicePreference
                  >(table),
                  BaseReferences<
                    _$AppDatabase,
                    $AuthDevicePreferencesTable,
                    AuthDevicePreference
                  >(db, table, e),
                ),
              )
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$AuthDevicePreferencesTableProcessedTableManager =
    ProcessedTableManager<
      _$AppDatabase,
      $AuthDevicePreferencesTable,
      AuthDevicePreference,
      $$AuthDevicePreferencesTableFilterComposer,
      $$AuthDevicePreferencesTableOrderingComposer,
      $$AuthDevicePreferencesTableAnnotationComposer,
      $$AuthDevicePreferencesTableCreateCompanionBuilder,
      $$AuthDevicePreferencesTableUpdateCompanionBuilder,
      (
        AuthDevicePreference,
        BaseReferences<
          _$AppDatabase,
          $AuthDevicePreferencesTable,
          AuthDevicePreference
        >,
      ),
      AuthDevicePreference,
      PrefetchHooks Function()
    >;
typedef $$CachedUserProfilesTableCreateCompanionBuilder =
    CachedUserProfilesCompanion Function({
      required String userId,
      required String customerCode,
      required String firstName,
      required String lastName,
      required String accountType,
      required String verificationStatus,
      required String accountStatus,
      Value<String?> lastRejectionReason,
      required DateTime updatedAtUtc,
      Value<int> rowid,
    });
typedef $$CachedUserProfilesTableUpdateCompanionBuilder =
    CachedUserProfilesCompanion Function({
      Value<String> userId,
      Value<String> customerCode,
      Value<String> firstName,
      Value<String> lastName,
      Value<String> accountType,
      Value<String> verificationStatus,
      Value<String> accountStatus,
      Value<String?> lastRejectionReason,
      Value<DateTime> updatedAtUtc,
      Value<int> rowid,
    });

class $$CachedUserProfilesTableFilterComposer
    extends Composer<_$AppDatabase, $CachedUserProfilesTable> {
  $$CachedUserProfilesTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get userId => $composableBuilder(
    column: $table.userId,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get customerCode => $composableBuilder(
    column: $table.customerCode,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get firstName => $composableBuilder(
    column: $table.firstName,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get lastName => $composableBuilder(
    column: $table.lastName,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get accountType => $composableBuilder(
    column: $table.accountType,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get verificationStatus => $composableBuilder(
    column: $table.verificationStatus,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get accountStatus => $composableBuilder(
    column: $table.accountStatus,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get lastRejectionReason => $composableBuilder(
    column: $table.lastRejectionReason,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<DateTime> get updatedAtUtc => $composableBuilder(
    column: $table.updatedAtUtc,
    builder: (column) => ColumnFilters(column),
  );
}

class $$CachedUserProfilesTableOrderingComposer
    extends Composer<_$AppDatabase, $CachedUserProfilesTable> {
  $$CachedUserProfilesTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get userId => $composableBuilder(
    column: $table.userId,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get customerCode => $composableBuilder(
    column: $table.customerCode,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get firstName => $composableBuilder(
    column: $table.firstName,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get lastName => $composableBuilder(
    column: $table.lastName,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get accountType => $composableBuilder(
    column: $table.accountType,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get verificationStatus => $composableBuilder(
    column: $table.verificationStatus,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get accountStatus => $composableBuilder(
    column: $table.accountStatus,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get lastRejectionReason => $composableBuilder(
    column: $table.lastRejectionReason,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<DateTime> get updatedAtUtc => $composableBuilder(
    column: $table.updatedAtUtc,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$CachedUserProfilesTableAnnotationComposer
    extends Composer<_$AppDatabase, $CachedUserProfilesTable> {
  $$CachedUserProfilesTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get userId =>
      $composableBuilder(column: $table.userId, builder: (column) => column);

  GeneratedColumn<String> get customerCode => $composableBuilder(
    column: $table.customerCode,
    builder: (column) => column,
  );

  GeneratedColumn<String> get firstName =>
      $composableBuilder(column: $table.firstName, builder: (column) => column);

  GeneratedColumn<String> get lastName =>
      $composableBuilder(column: $table.lastName, builder: (column) => column);

  GeneratedColumn<String> get accountType => $composableBuilder(
    column: $table.accountType,
    builder: (column) => column,
  );

  GeneratedColumn<String> get verificationStatus => $composableBuilder(
    column: $table.verificationStatus,
    builder: (column) => column,
  );

  GeneratedColumn<String> get accountStatus => $composableBuilder(
    column: $table.accountStatus,
    builder: (column) => column,
  );

  GeneratedColumn<String> get lastRejectionReason => $composableBuilder(
    column: $table.lastRejectionReason,
    builder: (column) => column,
  );

  GeneratedColumn<DateTime> get updatedAtUtc => $composableBuilder(
    column: $table.updatedAtUtc,
    builder: (column) => column,
  );
}

class $$CachedUserProfilesTableTableManager
    extends
        RootTableManager<
          _$AppDatabase,
          $CachedUserProfilesTable,
          CachedUserProfile,
          $$CachedUserProfilesTableFilterComposer,
          $$CachedUserProfilesTableOrderingComposer,
          $$CachedUserProfilesTableAnnotationComposer,
          $$CachedUserProfilesTableCreateCompanionBuilder,
          $$CachedUserProfilesTableUpdateCompanionBuilder,
          (
            CachedUserProfile,
            BaseReferences<
              _$AppDatabase,
              $CachedUserProfilesTable,
              CachedUserProfile
            >,
          ),
          CachedUserProfile,
          PrefetchHooks Function()
        > {
  $$CachedUserProfilesTableTableManager(
    _$AppDatabase db,
    $CachedUserProfilesTable table,
  ) : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$CachedUserProfilesTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$CachedUserProfilesTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$CachedUserProfilesTableAnnotationComposer(
                $db: db,
                $table: table,
              ),
          updateCompanionCallback:
              ({
                Value<String> userId = const Value.absent(),
                Value<String> customerCode = const Value.absent(),
                Value<String> firstName = const Value.absent(),
                Value<String> lastName = const Value.absent(),
                Value<String> accountType = const Value.absent(),
                Value<String> verificationStatus = const Value.absent(),
                Value<String> accountStatus = const Value.absent(),
                Value<String?> lastRejectionReason = const Value.absent(),
                Value<DateTime> updatedAtUtc = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => CachedUserProfilesCompanion(
                userId: userId,
                customerCode: customerCode,
                firstName: firstName,
                lastName: lastName,
                accountType: accountType,
                verificationStatus: verificationStatus,
                accountStatus: accountStatus,
                lastRejectionReason: lastRejectionReason,
                updatedAtUtc: updatedAtUtc,
                rowid: rowid,
              ),
          createCompanionCallback:
              ({
                required String userId,
                required String customerCode,
                required String firstName,
                required String lastName,
                required String accountType,
                required String verificationStatus,
                required String accountStatus,
                Value<String?> lastRejectionReason = const Value.absent(),
                required DateTime updatedAtUtc,
                Value<int> rowid = const Value.absent(),
              }) => CachedUserProfilesCompanion.insert(
                userId: userId,
                customerCode: customerCode,
                firstName: firstName,
                lastName: lastName,
                accountType: accountType,
                verificationStatus: verificationStatus,
                accountStatus: accountStatus,
                lastRejectionReason: lastRejectionReason,
                updatedAtUtc: updatedAtUtc,
                rowid: rowid,
              ),
          withReferenceMapper: (p0) => p0
              .map(
                (e) => (
                  e.readTable<$CachedUserProfilesTable, CachedUserProfile>(
                    table,
                  ),
                  BaseReferences<
                    _$AppDatabase,
                    $CachedUserProfilesTable,
                    CachedUserProfile
                  >(db, table, e),
                ),
              )
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$CachedUserProfilesTableProcessedTableManager =
    ProcessedTableManager<
      _$AppDatabase,
      $CachedUserProfilesTable,
      CachedUserProfile,
      $$CachedUserProfilesTableFilterComposer,
      $$CachedUserProfilesTableOrderingComposer,
      $$CachedUserProfilesTableAnnotationComposer,
      $$CachedUserProfilesTableCreateCompanionBuilder,
      $$CachedUserProfilesTableUpdateCompanionBuilder,
      (
        CachedUserProfile,
        BaseReferences<
          _$AppDatabase,
          $CachedUserProfilesTable,
          CachedUserProfile
        >,
      ),
      CachedUserProfile,
      PrefetchHooks Function()
    >;
typedef $$SyncCursorsTableCreateCompanionBuilder =
    SyncCursorsCompanion Function({
      required String feedKey,
      Value<String?> nextCursor,
      Value<bool> hasMore,
      required DateTime lastSyncedAtUtc,
      Value<int> rowid,
    });
typedef $$SyncCursorsTableUpdateCompanionBuilder =
    SyncCursorsCompanion Function({
      Value<String> feedKey,
      Value<String?> nextCursor,
      Value<bool> hasMore,
      Value<DateTime> lastSyncedAtUtc,
      Value<int> rowid,
    });

class $$SyncCursorsTableFilterComposer
    extends Composer<_$AppDatabase, $SyncCursorsTable> {
  $$SyncCursorsTableFilterComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnFilters<String> get feedKey => $composableBuilder(
    column: $table.feedKey,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<String> get nextCursor => $composableBuilder(
    column: $table.nextCursor,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<bool> get hasMore => $composableBuilder(
    column: $table.hasMore,
    builder: (column) => ColumnFilters(column),
  );

  ColumnFilters<DateTime> get lastSyncedAtUtc => $composableBuilder(
    column: $table.lastSyncedAtUtc,
    builder: (column) => ColumnFilters(column),
  );
}

class $$SyncCursorsTableOrderingComposer
    extends Composer<_$AppDatabase, $SyncCursorsTable> {
  $$SyncCursorsTableOrderingComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  ColumnOrderings<String> get feedKey => $composableBuilder(
    column: $table.feedKey,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<String> get nextCursor => $composableBuilder(
    column: $table.nextCursor,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<bool> get hasMore => $composableBuilder(
    column: $table.hasMore,
    builder: (column) => ColumnOrderings(column),
  );

  ColumnOrderings<DateTime> get lastSyncedAtUtc => $composableBuilder(
    column: $table.lastSyncedAtUtc,
    builder: (column) => ColumnOrderings(column),
  );
}

class $$SyncCursorsTableAnnotationComposer
    extends Composer<_$AppDatabase, $SyncCursorsTable> {
  $$SyncCursorsTableAnnotationComposer({
    required super.$db,
    required super.$table,
    super.joinBuilder,
    super.$addJoinBuilderToRootComposer,
    super.$removeJoinBuilderFromRootComposer,
  });
  GeneratedColumn<String> get feedKey =>
      $composableBuilder(column: $table.feedKey, builder: (column) => column);

  GeneratedColumn<String> get nextCursor => $composableBuilder(
    column: $table.nextCursor,
    builder: (column) => column,
  );

  GeneratedColumn<bool> get hasMore =>
      $composableBuilder(column: $table.hasMore, builder: (column) => column);

  GeneratedColumn<DateTime> get lastSyncedAtUtc => $composableBuilder(
    column: $table.lastSyncedAtUtc,
    builder: (column) => column,
  );
}

class $$SyncCursorsTableTableManager
    extends
        RootTableManager<
          _$AppDatabase,
          $SyncCursorsTable,
          SyncCursor,
          $$SyncCursorsTableFilterComposer,
          $$SyncCursorsTableOrderingComposer,
          $$SyncCursorsTableAnnotationComposer,
          $$SyncCursorsTableCreateCompanionBuilder,
          $$SyncCursorsTableUpdateCompanionBuilder,
          (
            SyncCursor,
            BaseReferences<_$AppDatabase, $SyncCursorsTable, SyncCursor>,
          ),
          SyncCursor,
          PrefetchHooks Function()
        > {
  $$SyncCursorsTableTableManager(_$AppDatabase db, $SyncCursorsTable table)
    : super(
        TableManagerState(
          db: db,
          table: table,
          createFilteringComposer: () =>
              $$SyncCursorsTableFilterComposer($db: db, $table: table),
          createOrderingComposer: () =>
              $$SyncCursorsTableOrderingComposer($db: db, $table: table),
          createComputedFieldComposer: () =>
              $$SyncCursorsTableAnnotationComposer($db: db, $table: table),
          updateCompanionCallback:
              ({
                Value<String> feedKey = const Value.absent(),
                Value<String?> nextCursor = const Value.absent(),
                Value<bool> hasMore = const Value.absent(),
                Value<DateTime> lastSyncedAtUtc = const Value.absent(),
                Value<int> rowid = const Value.absent(),
              }) => SyncCursorsCompanion(
                feedKey: feedKey,
                nextCursor: nextCursor,
                hasMore: hasMore,
                lastSyncedAtUtc: lastSyncedAtUtc,
                rowid: rowid,
              ),
          createCompanionCallback:
              ({
                required String feedKey,
                Value<String?> nextCursor = const Value.absent(),
                Value<bool> hasMore = const Value.absent(),
                required DateTime lastSyncedAtUtc,
                Value<int> rowid = const Value.absent(),
              }) => SyncCursorsCompanion.insert(
                feedKey: feedKey,
                nextCursor: nextCursor,
                hasMore: hasMore,
                lastSyncedAtUtc: lastSyncedAtUtc,
                rowid: rowid,
              ),
          withReferenceMapper: (p0) => p0
              .map(
                (e) => (
                  e.readTable<$SyncCursorsTable, SyncCursor>(table),
                  BaseReferences<_$AppDatabase, $SyncCursorsTable, SyncCursor>(
                    db,
                    table,
                    e,
                  ),
                ),
              )
              .toList(),
          prefetchHooksCallback: null,
        ),
      );
}

typedef $$SyncCursorsTableProcessedTableManager =
    ProcessedTableManager<
      _$AppDatabase,
      $SyncCursorsTable,
      SyncCursor,
      $$SyncCursorsTableFilterComposer,
      $$SyncCursorsTableOrderingComposer,
      $$SyncCursorsTableAnnotationComposer,
      $$SyncCursorsTableCreateCompanionBuilder,
      $$SyncCursorsTableUpdateCompanionBuilder,
      (
        SyncCursor,
        BaseReferences<_$AppDatabase, $SyncCursorsTable, SyncCursor>,
      ),
      SyncCursor,
      PrefetchHooks Function()
    >;

class $AppDatabaseManager {
  final _$AppDatabase _db;
  $AppDatabaseManager(this._db);
  $$AuthDevicePreferencesTableTableManager get authDevicePreferences =>
      $$AuthDevicePreferencesTableTableManager(_db, _db.authDevicePreferences);
  $$CachedUserProfilesTableTableManager get cachedUserProfiles =>
      $$CachedUserProfilesTableTableManager(_db, _db.cachedUserProfiles);
  $$SyncCursorsTableTableManager get syncCursors =>
      $$SyncCursorsTableTableManager(_db, _db.syncCursors);
}
