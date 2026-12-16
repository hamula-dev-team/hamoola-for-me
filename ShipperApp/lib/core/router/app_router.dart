import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/features/auth/domain/otp_verification_args.dart';
import 'package:shipper_app/features/auth/domain/set_password_args.dart';
import 'package:shipper_app/features/auth/presentation/screens/login_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/otp_verification_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/password_reset_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/register_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/set_password_screen.dart';
import 'package:shipper_app/features/home/presentation/screens/home_shell_screen.dart';
import 'package:shipper_app/features/home/presentation/screens/verify_identity_placeholder_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/create_shipment_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/draft_details_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/edit_draft_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/shipment_drafts_screen.dart';

/// Creates the application GoRouter instance.
GoRouter createAppRouter(
  LocaleController localeController,
  ShipperSessionController sessionController, {
  String initialLocation = '/login',
}) {
  return GoRouter(
    initialLocation: initialLocation,
    routes: [
      GoRoute(
        path: '/register',
        builder: (context, state) => RegisterScreen(
          localeController: localeController,
        ),
      ),
      GoRoute(
        path: '/login',
        builder: (context, state) => LoginScreen(
          localeController: localeController,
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
            args: args,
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
        path: '/verify-identity',
        builder: (context, state) => const VerifyIdentityPlaceholderScreen(),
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
      GoRoute(
        path: '/password-reset',
        builder: (context, state) => PasswordResetScreen(
          initialPhone: state.uri.queryParameters['phone'],
        ),
      ),
    ],
  );
}
