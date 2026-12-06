import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import '../storage/app_preferences.dart';
import '../theme/app_typography.dart';
import '../network/session_eviction_notifier.dart';
import '../../features/auth/presentation/widgets/session_eviction_dialog.dart';

import '../../features/auth/presentation/screens/device_verification_otp_screen.dart';
import '../../features/auth/presentation/screens/forgot_password_screen.dart';
import '../../features/auth/presentation/screens/identity_verification_screen.dart';
import '../../features/auth/presentation/screens/login_screen.dart';
import '../../features/auth/presentation/screens/otp_verify_screen.dart';
import '../../features/auth/presentation/screens/register_screen.dart';
import '../../features/auth/presentation/screens/terms_screen.dart';
import '../../features/auth/data/repositories/auth_repository.dart';
import '../../features/auth/data/repositories/profile_repository.dart';
import '../../features/auth/domain/models/auth_simulation_store.dart';
import '../../features/auth/domain/models/auth_user.dart';
import '../../features/auth/presentation/widgets/toll_free_dialer_modal_sheet.dart';
import '../../features/client/presentation/screens/client_account_screen.dart';
import '../../features/client/presentation/screens/client_home_screen.dart';
import '../../features/common/presentation/screens/customer_support_screen.dart';
import '../../features/common/presentation/screens/notifications_screen.dart';
import '../../features/common/presentation/screens/service_points_screen.dart';
import '../../features/driver/presentation/screens/driver_account_screen.dart';
import '../../features/driver/presentation/screens/driver_home_screen.dart';
import '../../features/driver/presentation/screens/driver_license_verification_screen.dart';
import '../../features/driver/presentation/screens/driver_vehicle_verification_screen.dart';
import '../../features/driver/presentation/screens/driver_vehicles_hub_screen.dart';
import '../../features/driver/presentation/screens/driver_orders_screen.dart';
import '../../features/driver/presentation/screens/driver_trips_screen.dart';
import '../../features/driver/presentation/screens/driver_trip_tracking_screen.dart';
import '../../features/driver/presentation/screens/driver_cargo_map_screen.dart';
import '../../features/driver/presentation/screens/driver_available_orders_screen.dart';
import '../../features/driver/presentation/screens/driver_order_details_screen.dart';
import '../../features/driver/presentation/widgets/driver_main_shell.dart';
import '../../features/driver/domain/models/cargo_bid_opportunity.dart';
import '../../features/driver/domain/models/driver_simulation_store.dart';
import '../../features/merchant/domain/models/transport_order_draft.dart';
import '../../features/merchant/domain/models/cargo_card_item.dart';
import '../../features/merchant/domain/models/driver_offer.dart';
import '../../features/merchant/domain/models/merchant_simulation_store.dart';
import '../../features/merchant/presentation/screens/commercial_verification_screen.dart';
import '../../features/merchant/presentation/screens/driver_profile_screen.dart';
import '../../features/merchant/presentation/screens/individual_merchant_verification_screen.dart';
import '../../features/merchant/presentation/screens/merchant_account_screen.dart';
import '../../features/merchant/presentation/screens/merchant_add_balance_screen.dart';
import '../../features/merchant/presentation/screens/merchant_assignment_payment_screen.dart';
import '../../features/merchant/presentation/widgets/merchant_cargo_details_dialog.dart';
import '../../features/merchant/presentation/screens/merchant_cargo_details_screen.dart';
import '../../features/merchant/presentation/screens/merchant_cargos_screen.dart';
import '../../features/merchant/presentation/screens/merchant_create_cargo_screen.dart';
import '../../features/merchant/presentation/screens/merchant_create_order_screen.dart';
import '../../features/merchant/presentation/screens/merchant_home_screen.dart';
import '../../features/merchant/presentation/screens/merchant_map_screen.dart';
import '../../features/merchant/presentation/screens/merchant_offers_review_screen.dart';
import '../../features/merchant/presentation/screens/merchant_orders_screen.dart';
import '../../features/merchant/presentation/screens/merchant_trip_tracking_screen.dart';
import '../../features/merchant/presentation/screens/merchant_verification_screen.dart';
import '../../features/merchant/presentation/screens/merchant_wallet_screen.dart';
import '../../features/merchant/presentation/screens/wallet_withdraw_balance_screen.dart';
import '../../features/merchant/presentation/screens/select_driver_screen.dart';
import '../../features/onboarding/presentation/screens/onboarding_1_screen.dart';
import '../../features/onboarding/presentation/screens/onboarding_2_screen.dart';
import '../../features/onboarding/presentation/screens/onboarding_3_screen.dart';
import '../../features/onboarding/presentation/screens/onboarding_4_screen.dart';
import '../../features/onboarding/presentation/screens/onboarding_5_screen.dart';
import '../../features/onboarding/presentation/screens/splash_screen.dart';

/// Semantic Route Names & Paths for Hamoola
abstract final class AppRoutes {
  static const String splash = '/';
  static const String onboarding1 = '/onboarding/1';
  static const String onboarding2 = '/onboarding/2';
  static const String onboarding3 = '/onboarding/3';
  static const String onboarding4 = '/onboarding/4';
  static const String onboarding5 = '/onboarding/5';
  static const String journeyStart = '/auth/journey-start';
  static const String login = '/auth/login';
  static const String register = '/auth/register';
  static const String forgotPassword = '/auth/forgot-password';
  static const String terms = '/auth/terms';
  static const String servicePoints = '/services/points';
  static const String customerSupport = '/support';
  static const String notifications = '/notifications';
  static const String otpVerify = '/auth/otp-verify';
  static const String deviceVerificationOtp = '/auth/device-verify-otp';
  static const String identityVerification = '/auth/identity-verify';
  static const String merchantCommercialVerification =
      '/merchant/commercial-verify';
  static const String individualMerchantVerification =
      '/merchant/individual-verify';
  static const String driverLicenseVerification = '/driver/verify-license';
  static const String driverVehiclesHub = '/driver/vehicles-hub';
  static const String driverVehicleVerification = '/driver/verify-vehicle';
  static const String merchantHome = '/merchant/home';
  static const String merchantOrders = '/merchant/orders';
  static const String merchantCargos = '/merchant/cargos';
  static const String merchantCargoDetails = '/merchant/cargo-details';
  static const String merchantCreateCargo = '/merchant/create-cargo';
  static const String merchantCreateOrder = '/merchant/create-order';
  static const String merchantSelectDriver = '/merchant/select-driver';
  static const String merchantDriverProfile = '/merchant/driver-profile';
  static const String merchantMap = '/merchant/map';
  static const String merchantTripTracking = '/merchant/trip-tracking';
  static const String merchantOffersReview = '/merchant/offers-review';
  static const String merchantAssignmentPayment =
      '/merchant/assignment-payment';
  static const String merchantAccount = '/merchant/account';
  static const String merchantVerification = '/merchant/verification';
  static const String merchantWallet = '/merchant/wallet';
  static const String merchantAddBalance = '/merchant/add-balance';
  static const String withdrawBalance = '/wallet/withdraw';
  static const String driverHome = '/driver/home';
  static const String driverAccount = '/driver/account';
  static const String driverOrders = '/driver/orders';
  static const String driverTrips = '/driver/trips';
  static const String driverTripTracking = '/driver/trip-tracking';
  static const String driverCargoMap = '/driver/cargo-map';
  static const String driverAvailableOrders = '/driver/available-orders';
  static const String driverOrderDetails = '/driver/order-details';
  static const String clientHome = '/client/home';
  static const String clientAccount = '/client/account';
}

final GlobalKey<NavigatorState> rootNavigatorKey = GlobalKey<NavigatorState>();
bool _isEvictionListenerSetup = false;

void _setupEvictionListener() {
  if (_isEvictionListenerSetup) return;
  _isEvictionListenerSetup = true;

  SessionEvictionNotifier.instance.evictionNotifier.addListener(() {
    final eviction = SessionEvictionNotifier.instance.evictionNotifier.value;
    if (eviction == null) return;

    final context = rootNavigatorKey.currentContext;
    if (context != null) {
      SessionEvictionDialog.show(context, eviction).then((_) {
        SessionEvictionNotifier.instance.clear();
      });
    }
  });
}

/// Resolves the authoritative current role from authenticated session state.
AuthUserRole? _resolveCurrentRole() {
  return AppPreferences.instance.authenticatedRole ??
      ProfileRepository.instance.cachedProfile?.authRole ??
      AuthSimulationStore.instance.currentUser?.role;
}

/// Resolves the Home route matching the current authenticated role.
String _resolveHomeRoute() {
  final role = _resolveCurrentRole();
  if (role == null) return AppRoutes.login;
  return AppPreferences.resolveHomeRoute(role);
}

/// Resolves the Account route matching the current authenticated role.
String _resolveAccountRoute() {
  switch (_resolveCurrentRole()) {
    case AuthUserRole.client:
      return AppRoutes.clientAccount;
    case AuthUserRole.driver:
      return AppRoutes.driverAccount;
    case AuthUserRole.merchant:
      return AppRoutes.merchantAccount;
    case null:
      return AppRoutes.login;
  }
}

/// Resolves the Orders route matching the current authenticated role.
String _resolveOrdersRoute() {
  switch (_resolveCurrentRole()) {
    case AuthUserRole.driver:
      return AppRoutes.driverOrders;
    case AuthUserRole.client:
    case AuthUserRole.merchant:
      return AppRoutes.merchantOrders;
    case null:
      return AppRoutes.login;
  }
}

/// Resolves the user role for shared wallet screens.
AuthUserRole _resolveWalletRole(
  GoRouterState state, {
  required AuthUserRole defaultRole,
}) {
  final roleParam = state.uri.queryParameters['role'];
  if (roleParam == 'driver') return AuthUserRole.driver;
  if (roleParam == 'merchant') return AuthUserRole.merchant;
  if (roleParam == 'client') return AuthUserRole.client;
  if (state.extra is AuthUserRole) return state.extra as AuthUserRole;
  return _resolveCurrentRole() ?? defaultRole;
}

/// Factory to generate AppRouter Configuration with dynamic initialLocation & redirect guard
GoRouter createAppRouter({
  String? initialLocation,
  GlobalKey<NavigatorState>? navigatorKey,
}) {
  _setupEvictionListener();
  return GoRouter(
    navigatorKey: navigatorKey ?? rootNavigatorKey,
    initialLocation:
        initialLocation ?? AppPreferences.instance.resolveInitialRoute(),
    redirect: (context, state) {
      final loc = state.matchedLocation;
      // If user has already completed onboarding, do NOT allow navigating to splash or onboarding
      if (AppPreferences.instance.isOnboardingCompleted) {
        if (loc == AppRoutes.splash || loc.startsWith('/onboarding')) {
          return _resolveHomeRoute();
        }
      }
      return null;
    },
    routes: [
      GoRoute(
        path: AppRoutes.splash,
        builder: (context, state) => const SplashScreen(),
      ),
      GoRoute(
        path: AppRoutes.onboarding1,
        builder: (context, state) => Onboarding1Screen(
          onNext: () => context.go(AppRoutes.onboarding2),
          onSkip: () async {
            await AppPreferences.instance.setOnboardingCompleted(true);
            if (context.mounted) context.go(AppRoutes.login);
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.onboarding2,
        builder: (context, state) => Onboarding2Screen(
          onNext: () => context.go(AppRoutes.onboarding3),
          onSkip: () async {
            await AppPreferences.instance.setOnboardingCompleted(true);
            if (context.mounted) context.go(AppRoutes.login);
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.onboarding3,
        builder: (context, state) => Onboarding3Screen(
          onStartNow: () async {
            await AppPreferences.instance.setOnboardingCompleted(true);
            if (context.mounted) context.go(AppRoutes.login);
          },
          onSkip: () async {
            await AppPreferences.instance.setOnboardingCompleted(true);
            if (context.mounted) context.go(AppRoutes.login);
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.onboarding4,
        builder: (context, state) => Onboarding4Screen(
          onNext: () => context.go(AppRoutes.onboarding5),
          onSkip: () async {
            await AppPreferences.instance.setOnboardingCompleted(true);
            if (context.mounted) context.go(AppRoutes.login);
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.onboarding5,
        builder: (context, state) => Onboarding5Screen(
          onStartNow: () async {
            await AppPreferences.instance.setOnboardingCompleted(true);
            if (context.mounted) context.go(AppRoutes.login);
          },
          onSkip: () async {
            await AppPreferences.instance.setOnboardingCompleted(true);
            if (context.mounted) context.go(AppRoutes.login);
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.journeyStart,
        redirect: (context, state) => AppRoutes.login,
      ),
      GoRoute(
        path: AppRoutes.login,
        builder: (context, state) => LoginScreen(
          onRegister: () => context.push(AppRoutes.register),
          onForgotPassword: () => context.push(AppRoutes.forgotPassword),
          onTollFree: () {
            TollFreeDialerModalSheet.show(context);
          },
          onServicePoints: () => context.push(AppRoutes.servicePoints),
          onCustomerSupport: () => context.push(AppRoutes.customerSupport),
          onRequireDeviceVerification: (challengeId, phone, role) {
            context.push(
              AppRoutes.deviceVerificationOtp,
              extra: {'challengeId': challengeId, 'phone': phone, 'role': role},
            );
          },
          onSubmitLogin: (role, phone, password, isOffline) {
            if (role == 'سائق') {
              context.go(AppRoutes.driverHome);
            } else if (role == 'عميل') {
              context.go(AppRoutes.clientHome);
            } else if (role == 'تاجر') {
              context.go(AppRoutes.merchantHome);
            }
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.deviceVerificationOtp,
        builder: (context, state) {
          final extra = state.extra as Map<String, dynamic>? ?? {};
          final challengeId = extra['challengeId']?.toString() ?? '';
          final phone = extra['phone']?.toString() ?? '';
          final role = extra['role']?.toString() ?? 'عميل';
          final destination = extra['destination']?.toString();

          return DeviceVerificationOtpScreen(
            challengeId: challengeId,
            phoneNumber: phone,
            userRole: role,
            onVerified: () {
              if (destination == 'registration') {
                context.go(
                  AppRoutes.identityVerification,
                  extra: {
                    'phone': phone,
                    'role': _resolveCurrentRole()?.label ?? role,
                  },
                );
                return;
              }
              context.go(_resolveHomeRoute());
            },
            onBack: () => context.go(AppRoutes.login),
          );
        },
      ),
      GoRoute(
        path: AppRoutes.register,
        builder: (context, state) => RegisterScreen(
          onBack: () =>
              context.canPop() ? context.pop() : context.go(AppRoutes.login),
          onLogin: () => context.go(AppRoutes.login),
          onTerms: () => context.push(AppRoutes.terms),
          onSubmitRegister: (role, name, phone, password) {
            context.push(
              AppRoutes.otpVerify,
              extra: {
                'phone': phone,
                'role': role.label,
                'userName': name,
                'password': password,
              },
            );
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.otpVerify,
        builder: (context, state) {
          final extra = state.extra as Map<String, dynamic>?;
          final phone = extra?['phone'] as String? ?? '';
          final role = extra?['role'] as String?;
          final userName = extra?['userName'] as String?;
          final userId = extra?['userId'] as String?;
          final password = extra?['password'] as String?;

          return OtpVerifyScreen(
            phoneNumber: phone,
            userRole: role,
            userName: userName,
            userId: userId,
            password: password,
            onBack: () => context.canPop()
                ? context.pop()
                : context.go(AppRoutes.register),
            onEditPhone: () => context.canPop()
                ? context.pop()
                : context.go(AppRoutes.register),
            onVerified: () {
              final resolvedRole =
                  AppPreferences.instance.authenticatedRole?.label ?? role;
              context.go(
                AppRoutes.identityVerification,
                extra: {
                  'phone': phone,
                  'role': resolvedRole,
                  'userName': userName,
                  'userId': userId,
                },
              );
            },
            onRequireDeviceVerification:
                (challengeId, challengePhone, challengeRole) {
                  context.push(
                    AppRoutes.deviceVerificationOtp,
                    extra: {
                      'challengeId': challengeId,
                      'phone': challengePhone,
                      'role': challengeRole,
                      'destination': 'registration',
                    },
                  );
                },
            onAccountCreated: () => context.go(AppRoutes.login),
          );
        },
      ),
      GoRoute(
        path: AppRoutes.identityVerification,
        builder: (context, state) {
          final extra = state.extra as Map<String, dynamic>?;
          final role =
              state.uri.queryParameters['role'] ?? extra?['role'] as String?;
          final isolated = extra?['isolated'] == true ||
              state.uri.queryParameters['isolated'] == '1';
          final isDriver = role == 'سائق';
          final isMerchant = role == 'تاجر';
          final isClient = role == 'عميل' || (!isDriver && !isMerchant);
          return IdentityVerificationScreen(
            userId: extra?['userId'] as String?,
            userName: extra?['userName'] as String?,
            userPhone: extra?['phone'] as String?,
            userRole: role,
            isolated: isolated,
            onBack: () =>
                context.canPop() ? context.pop() : context.go(AppRoutes.login),
            onNext: isolated
                ? null
                : (isDriver
                    ? () => context.push(AppRoutes.driverLicenseVerification)
                    : (isMerchant
                          ? () => context.push(
                              AppRoutes.individualMerchantVerification,
                            )
                          : null)),
            onSkip: () => isDriver
                ? context.go(AppRoutes.driverHome)
                : (isClient
                      ? context.go(AppRoutes.clientHome)
                      : context.go(AppRoutes.merchantHome)),
            onVerificationComplete: (isApproved) {
              if (isolated) {
                if (context.canPop()) {
                  context.pop();
                } else {
                  context.go(
                    isDriver
                        ? AppRoutes.driverAccount
                        : (isClient
                              ? AppRoutes.clientHome
                              : AppRoutes.merchantAccount),
                  );
                }
                return;
              }
              if (isDriver) {
                context.go(AppRoutes.driverHome);
              } else if (isClient) {
                context.go(AppRoutes.clientHome);
              } else {
                context.go(AppRoutes.merchantHome);
              }
            },
          );
        },
      ),
      GoRoute(
        path: AppRoutes.merchantCommercialVerification,
        builder: (context, state) {
          final extra = state.extra as Map<String, dynamic>?;
          final role =
              state.uri.queryParameters['role'] ??
              extra?['role'] as String? ??
              'تاجر';
          final phone =
              state.uri.queryParameters['phone'] ?? extra?['phone'] as String?;
          final userName =
              state.uri.queryParameters['userName'] ??
              extra?['userName'] as String?;
          final userId =
              state.uri.queryParameters['userId'] ??
              extra?['userId'] as String?;
          return CommercialVerificationScreen(
            role: role,
            userId: userId,
            userName: userName,
            userPhone: phone,
            onBack: () =>
                context.canPop() ? context.pop() : context.go(AppRoutes.login),
            onSkip: () => context.go(AppRoutes.merchantHome),
            onVerificationComplete: (isApproved) {
              context.go(AppRoutes.merchantHome);
            },
          );
        },
      ),
      GoRoute(
        path: AppRoutes.individualMerchantVerification,
        builder: (context, state) => IndividualMerchantVerificationScreen(
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(AppRoutes.merchantAccount),
          onSubmitted: () => context.canPop()
              ? context.pop()
              : context.go(AppRoutes.merchantAccount),
        ),
      ),
      GoRoute(
        path: AppRoutes.driverLicenseVerification,
        builder: (context, state) {
          final isolated = state.uri.queryParameters['isolated'] == '1';
          return DriverLicenseVerificationScreen(
            isolated: isolated,
            onBack: () => context.canPop()
                ? context.pop()
                : context.go(AppRoutes.driverHome),
            onNext: isolated
                ? null
                : () => context.push(AppRoutes.driverVehiclesHub),
            onSkip: () => context.go(AppRoutes.driverHome),
          );
        },
      ),
      GoRoute(
        path: AppRoutes.driverVehiclesHub,
        builder: (context, state) {
          final isolated = state.uri.queryParameters['isolated'] == '1';
          return DriverVehiclesHubScreen(
            onBack: () => context.canPop()
                ? context.pop()
                : context.go(AppRoutes.driverHome),
            onFinish: () => isolated && context.canPop()
                ? context.pop()
                : context.go(AppRoutes.driverHome),
          );
        },
      ),
      GoRoute(
        path: AppRoutes.driverVehicleVerification,
        builder: (context, state) => DriverVehicleVerificationScreen(
          draftId: state.extra is String ? state.extra as String : null,
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(AppRoutes.driverVehiclesHub),
          onSubmitted: () => context.go(AppRoutes.driverVehiclesHub),
        ),
      ),
      GoRoute(
        path: AppRoutes.forgotPassword,
        builder: (context, state) => ForgotPasswordScreen(
          onBackToLogin: () =>
              context.canPop() ? context.pop() : context.go(AppRoutes.login),
        ),
      ),
      GoRoute(
        path: AppRoutes.terms,
        builder: (context, state) => TermsScreen(
          onBack: () =>
              context.canPop() ? context.pop() : context.go(AppRoutes.login),
          onAccept: () =>
              context.canPop() ? context.pop() : context.go(AppRoutes.login),
        ),
      ),
      GoRoute(
        path: AppRoutes.servicePoints,
        builder: (context, state) => ServicePointsScreen(
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(_resolveHomeRoute()),
        ),
      ),
      GoRoute(
        path: AppRoutes.customerSupport,
        builder: (context, state) => CustomerSupportScreen(
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(_resolveHomeRoute()),
        ),
      ),
      GoRoute(
        path: AppRoutes.notifications,
        builder: (context, state) => NotificationsScreen(
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(_resolveHomeRoute()),
          onNotificationTap: (item) {
            if (item.targetRoute != null) {
              if (item.routeArgument != null) {
                context.push(
                  '${item.targetRoute}?orderId=${item.routeArgument}',
                );
              } else {
                context.push(item.targetRoute!);
              }
            }
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.merchantHome,
        builder: (context, state) => MerchantHomeScreen(
          onLogout: () async {
            await AuthRepository.instance.logout();
            if (context.mounted) context.go(AppRoutes.login);
          },
          onServicePoints: () => context.push(AppRoutes.servicePoints),
          onSupport: () => context.push(AppRoutes.customerSupport),
          onVerifyIdentity: () => context.push(
            AppRoutes.identityVerification,
            extra: {'role': 'تاجر'},
          ),
          onVerifyCommercial: () =>
              context.push(AppRoutes.individualMerchantVerification),
          onVerifyNow: () {
            final identity = ProfileRepository.instance.cachedProfile?.identityData;
            final hasBasicIdentity =
                (identity?.personalPhotoDocumentId?.isNotEmpty == true) &&
                (identity?.nationality?.isNotEmpty == true) &&
                (identity?.documentNumber?.isNotEmpty == true);
            if (hasBasicIdentity) {
              context.push(AppRoutes.individualMerchantVerification);
            } else {
              context.push(
                AppRoutes.identityVerification,
                extra: {'role': 'تاجر'},
              );
            }
          },
          onNotifications: () => context.push(AppRoutes.notifications),
          onOrders: () => context.push(AppRoutes.merchantOrders),
          onCargos: () => context.push(AppRoutes.merchantCargos),
          onMap: () => context.push(AppRoutes.merchantMap),
          onWallet: () =>
              context.push('${AppRoutes.merchantWallet}?role=merchant'),
          onAccount: () => context.push(AppRoutes.merchantAccount),
          onCreateOrder: () => context.push(AppRoutes.merchantCreateOrder),
          onOrderDetails: (id) =>
              context.push(AppRoutes.merchantTripTracking, extra: id),
          onReviewOffers: (id) => context.push(AppRoutes.merchantOffersReview),
          onSwitchToDriver: () => context.push(AppRoutes.driverHome),
        ),
      ),
      GoRoute(
        path: AppRoutes.merchantOrders,
        builder: (context, state) => MerchantOrdersScreen(
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(_resolveHomeRoute()),
          onHome: () => context.go(_resolveHomeRoute()),
          onMap: () => context.push(AppRoutes.merchantMap),
          onAccount: () => context.push(_resolveAccountRoute()),
          onCreateOrder: () => context.push(AppRoutes.merchantCreateOrder),
          onOrderDetails: (id) =>
              context.push(AppRoutes.merchantTripTracking, extra: id),
          onReviewOffers: (id) => context.push(AppRoutes.merchantOffersReview),
        ),
      ),
      GoRoute(
        path: AppRoutes.merchantCargos,
        builder: (context, state) => MerchantCargosScreen(
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(_resolveHomeRoute()),
          onHome: () => context.go(_resolveHomeRoute()),
          onAddCargo: () => context.push(AppRoutes.merchantCreateCargo),
          onCargoSelected: (cargo) {
            MerchantCargoDetailsDialog.show(context, cargo);
          },
          onViewCargoDetails: (cargo) {
            MerchantCargoDetailsDialog.show(context, cargo);
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.merchantCargoDetails,
        builder: (context, state) {
          final storedCargos = MerchantSimulationStore.instance.cargos;
          final cargo = state.extra is CargoCardItem
              ? state.extra as CargoCardItem
              : storedCargos.isEmpty
              ? null
              : storedCargos.first;
          if (cargo == null) {
            return Directionality(
              textDirection: TextDirection.rtl,
              child: Scaffold(
                appBar: AppBar(title: const Text('تفاصيل الحمولة')),
                body: const Center(
                  child: Text('لا تتوفر تفاصيل لهذه الحمولة حالياً'),
                ),
              ),
            );
          }
          return MerchantCargoDetailsScreen(
            cargo: cargo,
            onBack: () => context.canPop()
                ? context.pop()
                : context.go(_resolveOrdersRoute()),
            onCreateOrder: (selectedCargo) {
              context.push(AppRoutes.merchantCreateOrder, extra: selectedCargo);
            },
            onOrderDetails: (orderId) {
              context.push(AppRoutes.merchantTripTracking, extra: orderId);
            },
          );
        },
      ),
      GoRoute(
        path: AppRoutes.merchantCreateCargo,
        builder: (context, state) => MerchantCreateCargoScreen(
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(AppRoutes.merchantCargos),
          onSubmitCargo: (cargo) {
            final messenger = ScaffoldMessenger.of(context);
            context.pop(cargo);
            messenger.showSnackBar(
              SnackBar(
                content: Text('تم إنشاء الحمولة بنجاح: ${cargo.name}'),
                duration: const Duration(seconds: 2),
              ),
            );
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.merchantCreateOrder,
        builder: (context, state) => MerchantCreateOrderScreen(
          initialCargo: state.extra is CargoCardItem
              ? state.extra as CargoCardItem
              : null,
          initialDriver: state.extra is DriverProfile
              ? state.extra as DriverProfile
              : null,
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(_resolveOrdersRoute()),
          onAddNewCargo: () => context.push(AppRoutes.merchantCreateCargo),
          onSelectDriver: () => context.push(AppRoutes.merchantDriverProfile),
          onOrderPublishedHome: () => context.go(_resolveOrdersRoute()),
          onOrderPublishedOffers: () {
            final messenger = ScaffoldMessenger.of(context);
            context.go(_resolveOrdersRoute());
            messenger.showSnackBar(
              const SnackBar(
                content: Text('الانتقال لقائمة العروض الواردة للطلب'),
                duration: Duration(seconds: 2),
              ),
            );
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.merchantSelectDriver,
        builder: (context, state) => SelectDriverScreen(
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(AppRoutes.merchantCreateOrder),
          onDriverSelected: (driver) {
            final messenger = ScaffoldMessenger.of(context);
            context.pop(driver);
            messenger.showSnackBar(
              SnackBar(
                content: Text('تم اختيار السائق: ${driver.name}'),
                duration: const Duration(seconds: 2),
              ),
            );
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.merchantDriverProfile,
        builder: (context, state) {
          final driver = state.extra is DriverProfile
              ? state.extra as DriverProfile
              : null;
          if (driver == null) {
            return Scaffold(
              appBar: AppBar(
                title: const Text('ملف السائق'),
                leading: IconButton(
                  onPressed: () => context.canPop()
                      ? context.pop()
                      : context.go(AppRoutes.merchantSelectDriver),
                  icon: const Icon(Icons.arrow_forward_rounded),
                ),
              ),
              body: Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.person_search_outlined, size: 42),
                      const SizedBox(height: 12),
                      Text(
                        'اختر سائقاً لعرض ملفه.',
                        style: AppTypography.cairo(),
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ),
                ),
              ),
            );
          }
          return DriverProfileScreen(
            driver: driver,
            onBack: () => context.canPop()
                ? context.pop()
                : context.go(AppRoutes.merchantSelectDriver),
            onDirectOrder: (driver) {
              final messenger = ScaffoldMessenger.of(context);
              context.go(_resolveOrdersRoute());
              messenger.showSnackBar(
                SnackBar(
                  content: Text('تم إسناد الطلب للسائق: ${driver.name}'),
                  duration: const Duration(seconds: 2),
                ),
              );
            },
            onCreateNewOrderWithDriver: (driver) {
              context.push(AppRoutes.merchantCreateOrder, extra: driver);
            },
            onCall: (phone) {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('الاتصال بالسائق: $phone'),
                  duration: const Duration(seconds: 1),
                ),
              );
            },
            onMessage: (phone) {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('مراسلة السائق: $phone'),
                  duration: const Duration(seconds: 1),
                ),
              );
            },
          );
        },
      ),
      GoRoute(
        path: AppRoutes.merchantMap,
        builder: (context, state) => MerchantMapScreen(
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(_resolveHomeRoute()),
          onHome: () => context.go(_resolveHomeRoute()),
          onOrders: () => context.push(_resolveOrdersRoute()),
          onAccount: () => context.push(_resolveAccountRoute()),
          onCreateOrder: () => context.push(AppRoutes.merchantCreateOrder),
          onViewDriverProfile: (truck) {
            final profile = DriverProfile(
              id: truck.id,
              name: truck.driverName,
              phone: truck.phone,
              rating: truck.rating,
              city: truck.currentCity,
              vehicleType: truck.vehicleType,
              plateNumber: truck.plateNumber,
              capacity: truck.capacity,
              completedTrips: truck.reviewsCount,
              isOnline: truck.isAvailable,
            );
            context.push(AppRoutes.merchantDriverProfile, extra: profile);
          },
          onDirectOrder: (truck) {
            final profile = DriverProfile(
              id: truck.id,
              name: truck.driverName,
              phone: truck.phone,
              rating: truck.rating,
              city: truck.currentCity,
              vehicleType: truck.vehicleType,
              plateNumber: truck.plateNumber,
              capacity: truck.capacity,
              completedTrips: truck.reviewsCount,
              isOnline: truck.isAvailable,
            );
            context.push(AppRoutes.merchantCreateOrder, extra: profile);
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.merchantTripTracking,
        builder: (context, state) {
          final orderId = state.extra is String
              ? state.extra as String
              : (state.uri.queryParameters['orderId'] ??
                    (state.extra is Map
                        ? (state.extra as Map)['orderId'] as String?
                        : null));
          return MerchantTripTrackingScreen(
            orderId: orderId,
            onBack: () => context.canPop()
                ? context.pop()
                : context.go(_resolveOrdersRoute()),
            onCallDriver: (phone) {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('الاتصال بالسائق: $phone'),
                  duration: const Duration(seconds: 1),
                ),
              );
            },
            onEmergencyCall: () {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('الاتصال بغرفة الطوارئ والدعم اللوجستي'),
                  duration: Duration(seconds: 2),
                ),
              );
            },
          );
        },
      ),
      GoRoute(
        path: AppRoutes.merchantAccount,
        builder: (context, state) => MerchantAccountScreen(
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(_resolveHomeRoute()),
          onHome: () => context.go(_resolveHomeRoute()),
          onOrders: () => context.push(_resolveOrdersRoute()),
          onCargos: () => context.push(AppRoutes.merchantCargos),
          onMap: () => context.push(AppRoutes.merchantMap),
          onWallet: () => context.push(
            '${AppRoutes.merchantWallet}?role=${(_resolveCurrentRole() ?? AuthUserRole.merchant).name}',
          ),
          onIdentityVerification: () => context.push(
            AppRoutes.identityVerification,
            extra: {'role': 'تاجر', 'isolated': true},
          ),
          onCommercialVerification: () =>
              context.push(AppRoutes.individualMerchantVerification),
          onVerification: () async {
            final identity = ProfileRepository.instance.cachedProfile?.identityData;
            final hasBasicIdentity =
                (identity?.personalPhotoDocumentId?.isNotEmpty == true) &&
                (identity?.nationality?.isNotEmpty == true) &&
                (identity?.documentNumber?.isNotEmpty == true);
            if (hasBasicIdentity) {
              await context.push(AppRoutes.individualMerchantVerification);
            } else {
              await context.push(
                AppRoutes.identityVerification,
                extra: {'role': 'تاجر', 'isolated': true},
              );
            }
          },
          onSettings: () {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('الإعدادات العامة وتفضيلات الحساب'),
                duration: Duration(seconds: 2),
              ),
            );
          },
          onSupport: () => context.push(AppRoutes.customerSupport),
          onTerms: () => context.push(AppRoutes.terms),
          onLogout: () async {
            await AuthRepository.instance.logout();
            if (context.mounted) context.go(AppRoutes.login);
          },
          onFab: () => context.push(AppRoutes.merchantCreateOrder),
        ),
      ),
      GoRoute(
        path: AppRoutes.merchantVerification,
        builder: (context, state) => MerchantVerificationScreen(
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(_resolveAccountRoute()),
          onVerificationComplete: (isApproved) {
            context.pop();
          },
        ),
      ),
      GoRoute(
        path: AppRoutes.merchantOffersReview,
        builder: (context, state) {
          final orderId = state.uri.queryParameters['orderId'] ?? 'REQ-1024';
          return MerchantOffersReviewScreen(
            orderId: orderId,
            onBack: () => context.canPop()
                ? context.pop()
                : context.go(_resolveOrdersRoute()),
            onDriverProfile: (driverId) =>
                context.push(AppRoutes.merchantDriverProfile),
            onVerifyNow: () {
              final identity = ProfileRepository.instance.cachedProfile?.identityData;
              final hasBasicIdentity =
                  (identity?.personalPhotoDocumentId?.isNotEmpty == true) &&
                  (identity?.nationality?.isNotEmpty == true) &&
                  (identity?.documentNumber?.isNotEmpty == true);
              if (hasBasicIdentity) {
                context.push(
                  '${AppRoutes.merchantCommercialVerification}?role=تاجر',
                );
              } else {
                context.push(
                  AppRoutes.identityVerification,
                  extra: {'role': 'تاجر'},
                );
              }
            },
            onOfferAccepted: (offer) {
              context.push(
                AppRoutes.merchantAssignmentPayment,
                extra: {'offer': offer, 'orderId': orderId},
              );
            },
          );
        },
      ),
      GoRoute(
        path: AppRoutes.merchantAssignmentPayment,
        builder: (context, state) {
          final extraMap = state.extra is Map<String, dynamic>
              ? state.extra as Map<String, dynamic>
              : <String, dynamic>{};
          final offer = extraMap['offer'] is DriverOffer
              ? extraMap['offer'] as DriverOffer
              : null;
          final orderId = extraMap['orderId'] is String
              ? extraMap['orderId'] as String
              : (state.uri.queryParameters['orderId'] ?? 'REQ-1024');

          return MerchantAssignmentPaymentScreen(
            offer: offer,
            orderId: orderId,
            onBack: () => context.canPop()
                ? context.pop()
                : context.go(AppRoutes.merchantOffersReview),
            onAddBalance: () => context.push(AppRoutes.merchantAddBalance),
            onPaymentSuccess: (id) {
              context.go(AppRoutes.merchantTripTracking, extra: id);
            },
          );
        },
      ),
      GoRoute(
        path: AppRoutes.merchantWallet,
        builder: (context, state) {
          final role = _resolveWalletRole(
            state,
            defaultRole: AuthUserRole.merchant,
          );

          return MerchantWalletScreen(
            userRole: role,
            onBack: () {
              if (context.canPop()) {
                context.pop();
              } else {
                context.go(AppPreferences.resolveHomeRoute(role));
              }
            },
            onAddBalance: () => context.push(
              '${AppRoutes.merchantAddBalance}?role=${role.name}',
            ),
            onWithdraw: () =>
                context.push('${AppRoutes.withdrawBalance}?role=${role.name}'),
            onTransactionTap: (tx) {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('تفاصيل الحركة: ${tx.title} (${tx.ref})'),
                  duration: const Duration(seconds: 2),
                ),
              );
            },
          );
        },
      ),
      GoRoute(
        path: AppRoutes.merchantAddBalance,
        builder: (context, state) {
          final role = _resolveWalletRole(
            state,
            defaultRole: AuthUserRole.merchant,
          );

          final initialAmount = state.uri.queryParameters['amount'];

          return MerchantAddBalanceScreen(
            userRole: role,
            initialAmount: initialAmount,
            onClose: () => context.canPop()
                ? context.pop()
                : context.go('${AppRoutes.merchantWallet}?role=${role.name}'),
            onSubmitDeposit: (data) {},
            onSuccessDone: () => context.canPop()
                ? context.pop()
                : context.go('${AppRoutes.merchantWallet}?role=${role.name}'),
          );
        },
      ),
      GoRoute(
        path: AppRoutes.withdrawBalance,
        builder: (context, state) {
          final role = _resolveWalletRole(
            state,
            defaultRole: AuthUserRole.driver,
          );

          final initialAmount = state.uri.queryParameters['amount'];

          return WalletWithdrawBalanceScreen(
            userRole: role,
            initialAmount: initialAmount,
            onBack: () => context.canPop()
                ? context.pop()
                : context.go('${AppRoutes.merchantWallet}?role=${role.name}'),
            onSubmitWithdrawal: (data) {},
            onSuccessDone: () => context.canPop()
                ? context.pop()
                : context.go('${AppRoutes.merchantWallet}?role=${role.name}'),
          );
        },
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) =>
            DriverMainShell(navigationShell: navigationShell),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoutes.driverHome,
                builder: (context, state) => DriverHomeScreen(
                  showBottomNavBar: false,
                  onNotifications: () => context.push(AppRoutes.notifications),
                  onSwitchToMerchant: () => context.go(AppRoutes.merchantHome),
                  onWallet: () =>
                      context.push('${AppRoutes.merchantWallet}?role=driver'),
                  onSupport: () => context.push(AppRoutes.customerSupport),
                  onLogout: () async {
                    await AuthRepository.instance.logout();
                    if (context.mounted) context.go(AppRoutes.login);
                  },
                  onTripDetails: (tripId) =>
                      context.push(AppRoutes.driverTripTracking, extra: tripId),
                  onVerifyIdentity: () => context.push(
                    AppRoutes.identityVerification,
                    extra: {'role': 'سائق'},
                  ),
                  onVerifyLicense: () =>
                      context.push(AppRoutes.driverLicenseVerification),
                  onAccount: () => context.go(AppRoutes.driverAccount),
                  onOrders: () => context.go(AppRoutes.driverOrders),
                  onAddVehicle: () => context.push(AppRoutes.driverVehiclesHub),
                  onTrips: () => context.push(AppRoutes.driverTrips),
                  onMap: () => context.go(AppRoutes.driverCargoMap),
                ),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoutes.driverCargoMap,
                builder: (context, state) => DriverCargoMapScreen(
                  onBack: () => context.go(AppRoutes.driverHome),
                ),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoutes.driverOrders,
                builder: (context, state) {
                  final initialCategory = state.extra as String?;
                  return DriverOrdersScreen(
                    initialCategory: initialCategory,
                    onBack: () => context.go(AppRoutes.driverHome),
                    onTripDetails: (tripId) =>
                        context.push(AppRoutes.driverTripTracking, extra: tripId),
                  );
                },
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoutes.driverAccount,
                builder: (context, state) => DriverAccountScreen(
                  showBottomNavBar: false,
                  onBack: () => context.go(AppRoutes.driverHome),
                  onHome: () => context.go(AppRoutes.driverHome),
                  onOrders: () => context.go(AppRoutes.driverOrders),
                  onMap: () => context.go(AppRoutes.driverCargoMap),
                  onWallet: () =>
                      context.push('${AppRoutes.merchantWallet}?role=driver'),
                  onSupport: () => context.push(AppRoutes.customerSupport),
                  onNotifications: () => context.push(AppRoutes.notifications),
                  onLogout: () async {
                    await AuthRepository.instance.logout();
                    if (context.mounted) context.go(AppRoutes.login);
                  },
                  onVerifyIdentity: () => context.push(
                    AppRoutes.identityVerification,
                    extra: {'role': 'سائق', 'isolated': true},
                  ),
                  onVerifyLicense: () => context.push(
                    '${AppRoutes.driverLicenseVerification}?isolated=1',
                  ),
                  onVerifyVehicle: () =>
                      context.push('${AppRoutes.driverVehiclesHub}?isolated=1'),
                ),
              ),
            ],
          ),
        ],
      ),
      GoRoute(
        path: AppRoutes.driverTrips,
        builder: (context, state) {
          final initialCategory = state.extra as String?;
          return DriverTripsScreen(
            initialCategory: initialCategory,
            onBack: () => context.canPop()
                ? context.pop()
                : context.go(AppRoutes.driverHome),
            onTripDetails: (tripId) =>
                context.push(AppRoutes.driverTripTracking, extra: tripId),
          );
        },
      ),
      GoRoute(
        path: AppRoutes.driverTripTracking,
        builder: (context, state) {
          final tripId = state.extra as String?;
          return DriverTripTrackingScreen(
            tripId: tripId,
            onBack: () => context.canPop()
                ? context.pop()
                : context.go(AppRoutes.driverHome),
          );
        },
      ),
      GoRoute(
        path: AppRoutes.driverAvailableOrders,
        builder: (context, state) {
          final initialFilter = (state.extra as String?) ?? 'الكل';
          return DriverAvailableOrdersScreen(
            initialFilter: initialFilter,
            onBack: () => context.canPop()
                ? context.pop()
                : context.go(AppRoutes.driverHome),
          );
        },
      ),
      GoRoute(
        path: AppRoutes.driverOrderDetails,
        builder: (context, state) {
          CargoBidOpportunity? cargo;
          if (state.extra is CargoBidOpportunity) {
            cargo = state.extra as CargoBidOpportunity;
          } else if (state.extra is Map &&
              (state.extra as Map)['cargo'] is CargoBidOpportunity) {
            cargo = (state.extra as Map)['cargo'] as CargoBidOpportunity;
          } else {
            final id =
                state.uri.queryParameters['id'] ??
                (state.extra is String ? state.extra as String : null);
            if (id != null) {
              cargo = DriverSimulationStore.instance.findOpportunityById(id);
            }
          }
          return DriverOrderDetailsScreen(
            cargo: cargo,
            onBack: () => context.canPop()
                ? context.pop()
                : context.go(AppRoutes.driverHome),
          );
        },
      ),
      GoRoute(
        path: AppRoutes.clientHome,
        builder: (context, state) => ClientHomeScreen(
          onCreateOrder: () => context.push(AppRoutes.merchantCreateOrder),
          onOrders: () => context.push(AppRoutes.merchantOrders),
          onAccount: () => context.push(AppRoutes.clientAccount),
          onNotifications: () => context.push(AppRoutes.notifications),
          onSupport: () => context.push(AppRoutes.customerSupport),
          onMap: () => context.push(AppRoutes.merchantMap),
          onVerifyNow: () => context.push(
            AppRoutes.identityVerification,
            extra: {'role': 'عميل'},
          ),
          onWallet: () =>
              context.push('${AppRoutes.merchantWallet}?role=client'),
          onOrderDetails: (orderId) =>
              context.push('${AppRoutes.merchantCargoDetails}?id=$orderId'),
        ),
      ),
      GoRoute(
        path: AppRoutes.clientAccount,
        builder: (context, state) => ClientAccountScreen(
          onBack: () => context.canPop()
              ? context.pop()
              : context.go(_resolveHomeRoute()),
          onHome: () => context.go(_resolveHomeRoute()),
          onOrders: () => context.push(_resolveOrdersRoute()),
          onWallet: () =>
              context.push('${AppRoutes.merchantWallet}?role=client'),
          onIdentityUpdate: () => context.push(
            AppRoutes.identityVerification,
            extra: {'role': 'عميل'},
          ),
          onSupport: () => context.push(AppRoutes.customerSupport),
          onTerms: () => context.push(AppRoutes.terms),
          onLogout: () async {
            await AuthRepository.instance.logout();
            if (context.mounted) context.go(AppRoutes.login);
          },
        ),
      ),
    ],
  );
}

/// Singleton appRouter instance used across the app
GoRouter appRouter = createAppRouter();

/// Re-creates or refreshes the appRouter instance with updated configuration
void refreshAppRouter({String? initialLocation}) {
  appRouter = createAppRouter(initialLocation: initialLocation);
}
