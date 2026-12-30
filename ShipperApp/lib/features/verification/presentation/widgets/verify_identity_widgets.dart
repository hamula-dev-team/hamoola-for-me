import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/verification/data/verification_repository.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';
import 'package:shipper_app/core/utils/command.dart';

/// Opens a non-blocking bottom sheet allowing Camera or Gallery selection for KYC images.
Future<PhotoCaptureSource?> showIdentityPhotoSourceSheet({
  required BuildContext context,
}) {
  final l10n = context.l10n;
  final sem =
      Theme.of(context).extension<HamoulaSemanticTheme>() ??
      HamoulaSemanticTheme.light;
  return showModalBottomSheet<PhotoCaptureSource>(
    context: context,
    backgroundColor: sem.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (sheetContext) {
      final sheetSem =
          Theme.of(sheetContext).extension<HamoulaSemanticTheme>() ??
          HamoulaSemanticTheme.light;
      return SafeArea(
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(16, 16, 16, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                l10n.screenVerifyPhotoSourceTitle,
                style: TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: sheetSem.textPrimary,
                ),
              ),
              const SizedBox(height: 12),
              ListTile(
                leading: AppIcon(
                  AppIconName.camera,
                  size: AppIconSize.md,
                  color: sheetSem.primary,
                ),
                title: Text(
                  l10n.screenVerifyPhotoSourceCamera,
                  style: TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w600,
                    color: sheetSem.textPrimary,
                  ),
                ),
                onTap: () => Navigator.of(sheetContext).pop(
                  PhotoCaptureSource.camera,
                ),
              ),
              ListTile(
                leading: AppIcon(
                  AppIconName.idCard,
                  size: AppIconSize.md,
                  color: sheetSem.primary,
                ),
                title: Text(
                  l10n.screenVerifyPhotoSourceGallery,
                  style: TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w600,
                    color: sheetSem.textPrimary,
                  ),
                ),
                onTap: () => Navigator.of(sheetContext).pop(
                  PhotoCaptureSource.gallery,
                ),
              ),
            ],
          ),
        ),
      );
    },
  );
}

/// Framed card container grouping related sections on [VerifyIdentityScreen].
class VerifySectionCard extends StatelessWidget {
  const VerifySectionCard({
    super.key,
    required this.title,
    required this.child,
  });

  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    return Container(
      padding: const EdgeInsetsDirectional.all(16),
      decoration: BoxDecoration(
        color: sem.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: sem.borderDefault,
          width: 1.2,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            title,
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 16,
              fontWeight: FontWeight.w700,
              color: sem.textPrimary,
            ),
          ),
          const SizedBox(height: 12),
          child,
        ],
      ),
    );
  }
}

/// Authenticated thumbnail preview for local bytes or protected backend document stream.
class ProtectedDocumentThumbnail extends StatefulWidget {
  const ProtectedDocumentThumbnail({
    super.key,
    this.localBytes,
    this.serverDoc,
    this.repository,
    this.bytesCache,
    this.size = 44,
    this.fallbackIcon = AppIconName.camera,
    this.fallbackColor,
  });

  final Uint8List? localBytes;
  final VerificationDocumentSummary? serverDoc;
  final VerificationRepository? repository;
  final Map<String, Uint8List>? bytesCache;
  final double size;
  final AppIconName fallbackIcon;
  final Color? fallbackColor;

  @override
  State<ProtectedDocumentThumbnail> createState() =>
      _ProtectedDocumentThumbnailState();
}

class _ProtectedDocumentThumbnailState
    extends State<ProtectedDocumentThumbnail> {
  Uint8List? _remoteBytes;
  bool _loading = false;
  String? _loadedDocKey;

  @override
  void initState() {
    super.initState();
    _maybeLoadRemote();
  }

  @override
  void didUpdateWidget(covariant ProtectedDocumentThumbnail oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.serverDoc?.id != widget.serverDoc?.id ||
        oldWidget.localBytes != widget.localBytes) {
      _maybeLoadRemote();
    }
  }

  Future<void> _maybeLoadRemote() async {
    if (widget.localBytes != null) return;
    final doc = widget.serverDoc;
    final repo = widget.repository;
    if (doc == null || repo == null || doc.id.trim().isEmpty) {
      if (_remoteBytes != null || _loadedDocKey != null) {
        setState(() {
          _remoteBytes = null;
          _loadedDocKey = null;
        });
      }
      return;
    }
    final docKey = doc.streamPath;
    final cached = widget.bytesCache?[docKey];
    if (cached != null) {
      _loadedDocKey = docKey;
      _remoteBytes = cached;
      _loading = false;
      return;
    }
    if (_loadedDocKey == docKey && _remoteBytes != null) return;
    _loadedDocKey = docKey;
    setState(() => _loading = true);
    final result = await repo.fetchDocumentBytes(attachmentIdOrUrl: docKey);
    if (!mounted || _loadedDocKey != docKey) return;
    final fetched = switch (result) {
      Ok<Uint8List>(:final value) => value,
      Failure<Uint8List>() => null,
    };
    if (fetched != null) {
      widget.bytesCache?[docKey] = fetched;
    }
    setState(() {
      _loading = false;
      _remoteBytes = fetched;
    });
  }

  @override
  Widget build(BuildContext context) {
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final resolvedFallbackColor = widget.fallbackColor ?? sem.primary;
    final docKey = widget.serverDoc?.streamPath;
    final cachedBytes = docKey == null ? null : widget.bytesCache?[docKey];
    final bytes = widget.localBytes ?? cachedBytes ?? _remoteBytes;
    return ClipRRect(
      borderRadius: BorderRadius.circular(12),
      child: Container(
        width: widget.size,
        height: widget.size,
        color: sem.infoBg,
        alignment: AlignmentDirectional.center,
        child: bytes != null
            ? Image.memory(
                bytes,
                width: widget.size,
                height: widget.size,
                cacheWidth: (widget.size * 3).round().clamp(120, 200),
                fit: BoxFit.cover,
                errorBuilder: (_, _, _) => AppIcon(
                  widget.fallbackIcon,
                  size: AppIconSize.md,
                  color: resolvedFallbackColor,
                ),
              )
            : _loading
                ? SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: sem.primary,
                    ),
                  )
                : AppIcon(
                    widget.fallbackIcon,
                    size: AppIconSize.md,
                    color: resolvedFallbackColor,
                  ),
      ),
    );
  }
}

/// Tappable national-ID / selfie attachment tile with compressed photo badge.
class VerifyPhotoUploadTile extends StatelessWidget {
  const VerifyPhotoUploadTile({
    super.key,
    required this.title,
    required this.subtitle,
    required this.attached,
    required this.onTap,
    this.isLoading = false,
    this.errorText,
    this.localBytes,
    this.serverDoc,
    this.repository,
    this.bytesCache,
  });

  final String title;
  final String subtitle;
  final bool attached;
  final VoidCallback? onTap;
  final bool isLoading;
  final String? errorText;
  final Uint8List? localBytes;
  final VerificationDocumentSummary? serverDoc;
  final VerificationRepository? repository;
  final Map<String, Uint8List>? bytesCache;

  @override
  Widget build(BuildContext context) {
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errorColor = Theme.of(context).colorScheme.error;
    final hasAnyPhoto = attached || serverDoc != null;
    final borderColor = errorText != null
        ? errorColor
        : (hasAnyPhoto ? sem.primary : sem.borderDefault);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        InkWell(
          onTap: isLoading ? null : onTap,
          borderRadius: BorderRadius.circular(14),
          child: Container(
            constraints: const BoxConstraints(minHeight: 74),
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 14,
              vertical: 12,
            ),
            decoration: BoxDecoration(
              color: hasAnyPhoto ? sem.infoBg : sem.surface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: borderColor,
                width: 1.2,
              ),
            ),
            child: Row(
              children: [
                Stack(
                  alignment: AlignmentDirectional.center,
                  children: [
                    ProtectedDocumentThumbnail(
                      localBytes: localBytes,
                      serverDoc: serverDoc,
                      repository: repository,
                      bytesCache: bytesCache,
                      fallbackIcon:
                          hasAnyPhoto ? AppIconName.check : AppIconName.camera,
                    ),
                    if (isLoading)
                      Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: sem.infoBg.withValues(alpha: 0.85),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        alignment: AlignmentDirectional.center,
                        child: SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: sem.primary,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: sem.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        subtitle,
                        style: TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                          color: attached ? sem.primary : sem.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        if (errorText != null) ...[
          const SizedBox(height: 6),
          Padding(
            padding: const EdgeInsetsDirectional.only(start: 12),
            child: Text(
              errorText!,
              style: TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 12,
                fontWeight: FontWeight.w500,
                color: sem.danger,
              ),
            ),
          ),
        ],
      ],
    );
  }
}
