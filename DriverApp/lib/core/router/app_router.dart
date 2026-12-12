import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/features/auth/domain/otp_verification_args.dart';
import 'package:driver_app/features/auth/domain/set_password_args.dart';
import 'package:driver_app/features/auth/presentation/screens/login_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/otp_verification_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/register_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/set_password_screen.dart';
import 'package:driver_app/features/home/presentation/screens/home_shell_screen.dart';
import 'package:driver_app/features/home/presentation/screens/verify_driver_placeholder_screen.dart';

/// Creates the DriverApp GoRouter instance with /login as the initial launch route.
GoRouter createAppRouter(
  LocaleController localeController,
  DriverSessionController sessionController, {
  String initialLocation = '/login',
}) {
  return GoRouter(
    initialLocation: initialLocation,
    routes: [
      GoRoute(
        path: '/login',
        builder: (context, state) => LoginScreen(
          localeController: localeController,
        ),
      ),
      GoRoute(
        path: '/register',
        builder: (context, state) => RegisterScreen(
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
                  driverName: state.uri.queryParameters['name'],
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
                  driverName: state.uri.queryParameters['name'],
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
        path: '/verify-driver',
        builder: (context, state) => const VerifyDriverPlaceholderScreen(),
      ),
    ],
  );
}
