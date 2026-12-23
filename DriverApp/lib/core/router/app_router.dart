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

const Set<String> _publicAuthRoutes = <String>{
  '/login',
  '/register',
  '/otp',
  '/set-password',
};

/// Creates the DriverApp GoRouter instance with 3-state non-destructive auth guarding.
GoRouter createAppRouter(
  LocaleController localeController,
  DriverSessionController sessionController, {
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

      // Preserve active screen stack & entered inputs while reauth modal handles recovery.
      if (sessionController.authStatus == SessionAuthStatus.reauthRequired) {
        return null;
      }

      final path = state.uri.path;
      final isPublicRoute = _publicAuthRoutes.contains(path);

      if (sessionController.authStatus == SessionAuthStatus.unauthenticated) {
        return isPublicRoute ? null : '/login';
      }

      if (sessionController.authStatus == SessionAuthStatus.authenticated &&
          (path == '/login' || path == '/register')) {
        return '/home';
      }

      return null;
    },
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
