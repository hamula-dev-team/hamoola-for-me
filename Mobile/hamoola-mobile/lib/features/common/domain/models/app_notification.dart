import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_colors.dart';

enum NotificationCategory { bids, tracking, finance, system }

/// Domain model representing an in-app notification.
class AppNotification {
  final String id;
  final String title;
  final String body;
  final NotificationCategory category;
  final String timeAgo;
  final bool isRead;
  final String? targetRoute;
  final String? routeArgument;

  const AppNotification({
    required this.id,
    required this.title,
    required this.body,
    required this.category,
    required this.timeAgo,
    this.isRead = false,
    this.targetRoute,
    this.routeArgument,
  });

  AppNotification copyWith({
    String? id,
    String? title,
    String? body,
    NotificationCategory? category,
    String? timeAgo,
    bool? isRead,
    String? targetRoute,
    String? routeArgument,
  }) {
    return AppNotification(
      id: id ?? this.id,
      title: title ?? this.title,
      body: body ?? this.body,
      category: category ?? this.category,
      timeAgo: timeAgo ?? this.timeAgo,
      isRead: isRead ?? this.isRead,
      targetRoute: targetRoute ?? this.targetRoute,
      routeArgument: routeArgument ?? this.routeArgument,
    );
  }

  IconData get iconData {
    switch (category) {
      case NotificationCategory.bids:
        return Icons.local_offer_rounded;
      case NotificationCategory.tracking:
        return Icons.local_shipping_rounded;
      case NotificationCategory.finance:
        return Icons.account_balance_wallet_rounded;
      case NotificationCategory.system:
        return Icons.verified_user_rounded;
    }
  }

  Color get iconColor {
    switch (category) {
      case NotificationCategory.bids:
        return AppColors.primaryGold;
      case NotificationCategory.tracking:
        return AppColors.success;
      case NotificationCategory.finance:
        return AppColors.info;
      case NotificationCategory.system:
        return AppColors.info;
    }
  }

  Color get iconBgColor {
    switch (category) {
      case NotificationCategory.bids:
        return AppColors.brandOrangeSoftFill;
      case NotificationCategory.tracking:
        return const Color(0x2E10B981);
      case NotificationCategory.finance:
        return AppColors.info.withValues(alpha: 0.18);
      case NotificationCategory.system:
        return AppColors.info.withValues(alpha: 0.18);
    }
  }
}
