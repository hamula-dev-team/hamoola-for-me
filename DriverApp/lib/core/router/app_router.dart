import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/realtime/portal_realtime_service.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';
import 'package:driver_app/features/auth/domain/otp_verification_args.dart';
import 'package:driver_app/features/auth/domain/set_password_args.dart';
import 'package:driver_app/features/auth/presentation/screens/account_deletion_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/change_password_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/login_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/manage_devices_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/otp_verification_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/password_reset_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/pending_deletion_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/register_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/security_block_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/set_password_screen.dart';
import 'package:driver_app/features/home/presentation/screens/home_shell_screen.dart';
import 'package:driver_app/features/home/presentation/screens/notifications_screen.dart';
import 'package:driver_app/features/home/presentation/screens/verify_driver_placeholder_screen.dart';
import 'package:driver_app/features/verification/data/driver_verification_repository.dart';
import 'package:driver_app/features/verification/presentation/screens/verify_driver_screen.dart';

const Set<String> _publicAuthRoutes = <String>{
  '/login',
  '/register',
  '/otp',
  '/set-password',
  '/password-reset',
  '/security-block',
};

/// Creates the DriverApp GoRouter instance with 3-state non-destructive auth guarding.
GoRouter createAppRouter(
  LocaleController localeController,
  DriverSessionController sessionController, {
  AuthHttpClient? httpClient,
  PortalRealtimeService? realtimeService,
  DriverAuthRepository? authRepository,
  DriverVerificationRepository? verificationRepository,
  String initialLocation = '/login',
  GlobalKey<NavigatorState>? navigatorKey,
}) {
  final effectiveHttpClient = httpClient ??
      AuthHttpClient(
        tokenDelegate: sessionController,
        languageCodeProvider: () => localeController.locale.languageCode,
      );

  return GoRouter(
    navigatorKey: navigatorKey,
    initialLocation: initialLocation,
    refreshListenable: sessionController,
    redirect: (context, state) {
      if (!sessionController.enforceAuthRedirect) {
        return null;
      }

      // Preserve active screen stack & entered inputs while reauth modal handles recovery.
      if (sessionController.authStatus == SessionAuthStatus.reauthRequired) {
        return null;
      }

      final path = state.uri.path;
      final isPublicRoute = _publicAuthRoutes.contains(path);
      final pendingBlock = sessionController.pendingSecurityBlock;
      if (pendingBlock != null && !isPublicRoute) {
        return '/security-block?reason=${Uri.encodeComponent(pendingBlock.reason)}&minutes=${pendingBlock.minutes}';
      }

      if (sessionController.authStatus == SessionAuthStatus.unauthenticated) {
        return isPublicRoute ? null : '/login';
      }

      if (sessionController.authStatus == SessionAuthStatus.authenticated) {
        if (sessionController.isPendingDeletion &&
            path != '/account/pending-deletion') {
          return '/account/pending-deletion';
        }
        if (!sessionController.isPendingDeletion &&
            path == '/account/pending-deletion') {
          return '/home';
        }
        if (path == '/login' || path == '/register') {
          return '/home';
        }
      }

      return null;
    },
    routes: [
      GoRoute(
        path: '/login',
        builder: (context, state) => LoginScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: authRepository,
        ),
      ),
      GoRoute(
        path: '/password-reset',
        builder: (context, state) => DriverPasswordResetScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: authRepository ?? DriverAuthRepository(),
          initialPhone: state.uri.queryParameters['phone'],
        ),
      ),
      GoRoute(
        path: '/register',
        builder: (context, state) => RegisterScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: authRepository,
        ),
      ),
      GoRoute(
        path: '/otp',
        builder: (context, state) {
          final extra = state.extra;
          final args = extra is OtpVerificationArgs
              ? extra
              : OtpVerificationArgs(
                  purpose: state.uri.queryParameters['purpose'] ==
                          OtpPurpose.passwordReset.name
                      ? OtpPurpose.passwordReset
                      : state.uri.queryParameters['purpose'] ==
                              OtpPurpose.deviceVerification.name
                          ? OtpPurpose.deviceVerification
                          : OtpPurpose.registration,
                  formattedPhone:
                      state.uri.queryParameters['phone'] ?? '+967',
                  requestId: state.uri.queryParameters['requestId'] ??
                      '${DateTime.now().microsecondsSinceEpoch}',
                  driverName: state.uri.queryParameters['name'],
                );

          return OtpVerificationScreen(
            key: ValueKey('${args.purpose.name}:${args.requestId}'),
            localeController: localeController,
            args: args,
            authRepository: authRepository,
            sessionController: sessionController,
          );
        },
      ),
      GoRoute(
        path: '/set-password',
        builder: (context, state) {
          final extra = state.extra;
          final args = extra is SetPasswordArgs
              ? extra
              : SetPasswordArgs(
                  purpose: state.uri.queryParameters['purpose'] ==
                          PasswordPurpose.resetPassword.name
                      ? PasswordPurpose.resetPassword
                      : PasswordPurpose.createAccount,
                  driverName: state.uri.queryParameters['name'],
                );

          return SetPasswordScreen(
            localeController: localeController,
            sessionController: sessionController,
            args: args,
            authRepository: authRepository,
          );
        },
      ),
      GoRoute(
        path: '/home',
        builder: (context, state) => HomeShellScreen(
          localeController: localeController,
          sessionController: sessionController,
        ),
      ),
      GoRoute(
        path: '/verify-driver',
        builder: (context, state) {
          final repo = verificationRepository ??
              (httpClient != null
                  ? HttpDriverVerificationRepository(httpClient: httpClient)
                  : null);
          if (repo == null) {
            return const VerifyDriverPlaceholderScreen();
          }
          return VerifyDriverScreen(
            localeController: localeController,
            sessionController: sessionController,
            verificationRepository: repo,
            loadRemoteOnInit: sessionController.currentTokens != null,
          );
        },
      ),
      GoRoute(
        path: '/profile/national-id',
        builder: (context, state) {
          final repo = verificationRepository ??
              (httpClient != null
                  ? HttpDriverVerificationRepository(httpClient: httpClient)
                  : null);
          if (repo == null) {
            return const VerifyDriverPlaceholderScreen();
          }
          return VerifyDriverScreen(
            localeController: localeController,
            sessionController: sessionController,
            verificationRepository: repo,
            loadRemoteOnInit: sessionController.currentTokens != null,
            profileDocumentSection: DriverProfileDocumentSection.nationalId,
          );
        },
      ),
      GoRoute(
        path: '/profile/driving-license',
        builder: (context, state) {
          final repo = verificationRepository ??
              (httpClient != null
                  ? HttpDriverVerificationRepository(httpClient: httpClient)
                  : null);
          if (repo == null) {
            return const VerifyDriverPlaceholderScreen();
          }
          return VerifyDriverScreen(
            localeController: localeController,
            sessionController: sessionController,
            verificationRepository: repo,
            loadRemoteOnInit: sessionController.currentTokens != null,
            profileDocumentSection:
                DriverProfileDocumentSection.drivingLicense,
          );
        },
      ),
      GoRoute(
        path: '/profile/commercial-guarantee',
        redirect: (context, state) {
          if ((sessionController.driverType ?? '').trim().toUpperCase() ==
              'FLEET') {
            return '/home';
          }
          return null;
        },
        builder: (context, state) {
          final repo = verificationRepository ??
              (httpClient != null
                  ? HttpDriverVerificationRepository(httpClient: httpClient)
                  : null);
          if (repo == null) {
            return const VerifyDriverPlaceholderScreen();
          }
          return VerifyDriverScreen(
            localeController: localeController,
            sessionController: sessionController,
            verificationRepository: repo,
            loadRemoteOnInit: sessionController.currentTokens != null,
            profileDocumentSection:
                DriverProfileDocumentSection.commercialGuarantee,
          );
        },
      ),
      GoRoute(
        path: '/notifications',
        builder: (context, state) => NotificationsScreen(
          sessionController: sessionController,
        ),
      ),
      GoRoute(
        path: '/change-password',
        builder: (context, state) => ChangePasswordScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: authRepository ??
              DriverAuthRepository(client: effectiveHttpClient),
        ),
      ),
      GoRoute(
        path: '/devices',
        builder: (context, state) => ManageDevicesScreen(
          localeController: localeController,
          sessionController: sessionController,
          httpClient: effectiveHttpClient,
          realtimeService: realtimeService,
          authRepository: authRepository ??
              DriverAuthRepository(client: effectiveHttpClient),
        ),
      ),
      GoRoute(
        path: '/sessions',
        redirect: (context, state) => '/devices',
      ),
      GoRoute(
        path: '/account-deletion',
        builder: (context, state) => AccountDeletionScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: authRepository ??
              DriverAuthRepository(client: effectiveHttpClient),
        ),
      ),
      GoRoute(
        path: '/account/pending-deletion',
        builder: (context, state) => PendingDeletionScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: authRepository ??
              DriverAuthRepository(client: effectiveHttpClient),
        ),
      ),
      GoRoute(
        path: '/security-block',
        builder: (context, state) {
          final reason =
              state.uri.queryParameters['reason']?.trim() ?? 'locked';
          final minutes =
              int.tryParse(state.uri.queryParameters['minutes'] ?? '') ?? 0;
          return SecurityBlockScreen(
            localeController: localeController,
            reason: reason,
            minutes: minutes,
          );
        },
      ),
    ],
  );
}
