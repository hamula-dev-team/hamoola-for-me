import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/realtime/portal_realtime_service.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/domain/otp_verification_args.dart';
import 'package:shipper_app/features/auth/domain/set_password_args.dart';
import 'package:shipper_app/features/auth/presentation/screens/account_deletion_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/change_password_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/login_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/otp_verification_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/password_reset_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/pending_deletion_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/register_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/security_block_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/manage_devices_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/set_password_screen.dart';
import 'package:shipper_app/features/home/presentation/screens/home_shell_screen.dart';
import 'package:shipper_app/features/home/presentation/screens/notifications_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/create_shipment_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/draft_details_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/edit_draft_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/shipment_drafts_screen.dart';
import 'package:shipper_app/features/verification/data/identity_photo_capture_service.dart';
import 'package:shipper_app/features/verification/data/verification_repository.dart';
import 'package:shipper_app/features/verification/presentation/screens/profile_documents_screen.dart';
import 'package:shipper_app/features/verification/presentation/screens/upgrade_business_screen.dart';
import 'package:shipper_app/features/verification/presentation/screens/verify_identity_screen.dart';

const Set<String> _publicAuthRoutes = <String>{
  '/login',
  '/register',
  '/otp',
  '/set-password',
  '/password-reset',
  '/security-block',
};

/// Creates the ShipperApp GoRouter instance with 3-state non-destructive auth guarding.
GoRouter createAppRouter(
  LocaleController localeController,
  ShipperSessionController sessionController,
  AuthRepository authRepository, {
  VerificationRepository? verificationRepository,
  IdentityPhotoCaptureService? photoCaptureService,
  PortalRealtimeService? realtimeService,
  bool loadRemoteVerificationOnInit = false,
  String initialLocation = '/login',
  GlobalKey<NavigatorState>? navigatorKey,
}) {
  return GoRouter(
    navigatorKey: navigatorKey,
    initialLocation: initialLocation,
    refreshListenable: sessionController,
    redirect: (context, state) {
      if (!sessionController.enforceAuthRedirect) {
        return null;
      }

      // Preserve open navigation stack & form inputs while reauth modal handles recovery.
      if (sessionController.authStatus == SessionAuthStatus.reauthRequired) {
        return null;
      }

      final path = state.uri.path;
      final isPublicRoute = _publicAuthRoutes.contains(path);

      if (sessionController.authStatus == SessionAuthStatus.unauthenticated) {
        if (isPublicRoute) return null;
        if (!sessionController.sessionExpiredRedirect) return '/login';
        final requestedUri = state.uri.toString();
        final isSafeReturnTo =
            requestedUri.startsWith('/') &&
            !requestedUri.startsWith('//') &&
            path != '/login';
        return Uri(
          path: '/login',
          queryParameters: <String, String>{
            'reason': 'session_expired',
            if (isSafeReturnTo) 'returnTo': requestedUri,
          },
        ).toString();
      }

      if (sessionController.authStatus == SessionAuthStatus.authenticated) {
        if (sessionController.isPendingDeletion && path != '/pending-deletion') {
          return '/pending-deletion';
        }
        if (!sessionController.isPendingDeletion && path == '/pending-deletion') {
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
        path: '/register',
        builder: (context, state) => RegisterScreen(
          localeController: localeController,
          authRepository: authRepository,
        ),
      ),
      GoRoute(
        path: '/login',
        builder: (context, state) => LoginScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: authRepository,
          sessionExpiredNotice:
              state.uri.queryParameters['reason'] == 'session_expired',
          returnTo: state.uri.queryParameters['returnTo'],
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
                      : OtpPurpose.registration,
                  formattedPhone:
                      state.uri.queryParameters['phone'] ?? '+967',
                  requestId: state.uri.queryParameters['requestId'] ??
                      '${DateTime.now().microsecondsSinceEpoch}',
                  shipperName: state.uri.queryParameters['name'],
                );

          return OtpVerificationScreen(
            key: ValueKey('${args.purpose.name}:${args.requestId}'),
            localeController: localeController,
            authRepository: authRepository,
            sessionController: sessionController,
            args: args,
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
                  shipperName: state.uri.queryParameters['name'],
                );

          return SetPasswordScreen(
            localeController: localeController,
            sessionController: sessionController,
            authRepository: authRepository,
            args: args,
          );
        },
      ),
      GoRoute(
        path: '/home',
        builder: (context, state) => HomeShellScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: authRepository,
        ),
      ),
      GoRoute(
        path: '/verify-identity',
        builder: (context, state) => VerifyIdentityScreen(
          localeController: localeController,
          sessionController: sessionController,
          verificationRepository: verificationRepository,
          photoCaptureService: photoCaptureService,
          loadRemoteOnInit:
              loadRemoteVerificationOnInit ||
              sessionController.currentTokens != null,
        ),
      ),
      GoRoute(
        path: '/upgrade-business',
        builder: (context, state) => UpgradeBusinessScreen(
          localeController: localeController,
          sessionController: sessionController,
          verificationRepository: verificationRepository,
          photoCaptureService: photoCaptureService,
          loadRemoteOnInit:
              loadRemoteVerificationOnInit ||
              sessionController.currentTokens != null,
        ),
      ),
      GoRoute(
        path: '/profile/documents',
        builder: (context, state) => ProfileDocumentsScreen(
          sessionController: sessionController,
        ),
      ),
      GoRoute(
        path: '/password-reset',
        builder: (context, state) => PasswordResetScreen(
          localeController: localeController,
          authRepository: authRepository,
          sessionController: sessionController,
          initialPhone: state.uri.queryParameters['phone'],
        ),
      ),
      GoRoute(
        path: '/security-block',
        builder: (context, state) => SecurityBlockScreen(
          localeController: localeController,
          reason: state.uri.queryParameters['reason'] ?? 'locked',
          minutes: int.tryParse(state.uri.queryParameters['minutes'] ?? '') ?? 0,
        ),
      ),
      GoRoute(
        path: '/pending-deletion',
        builder: (context, state) => PendingDeletionScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: authRepository,
        ),
      ),
      GoRoute(
        path: '/change-password',
        builder: (context, state) => ChangePasswordScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: authRepository,
        ),
      ),
      GoRoute(
        path: '/devices',
        builder: (context, state) => ManageDevicesScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: authRepository,
          realtimeService: realtimeService,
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
          authRepository: authRepository,
        ),
      ),
      GoRoute(
        path: '/notifications',
        builder: (context, state) => NotificationsScreen(
          sessionController: sessionController,
        ),
      ),
      GoRoute(
        path: '/shipments/drafts',
        builder: (context, state) => const ShipmentDraftsScreen(),
      ),
      GoRoute(
        path: '/shipments/draft-details',
        builder: (context, state) => DraftDetailsScreen(
          draftId: state.uri.queryParameters['draftId'] ?? '',
        ),
      ),
      GoRoute(
        path: '/shipments/edit',
        builder: (context, state) => EditDraftScreen(
          sessionController: sessionController,
          draftId: state.uri.queryParameters['draftId'] ?? '',
        ),
      ),
      GoRoute(
        path: '/shipments/create',
        builder: (context, state) => CreateShipmentScreen(
          sessionController: sessionController,
          draftId: state.uri.queryParameters['draftId'],
          initialReadOnly: state.uri.queryParameters['readOnly'] == 'true',
        ),
      ),
    ],
  );
}
