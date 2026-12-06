import 'dart:typed_data';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_application/core/theme/app_colors.dart';
import 'package:flutter_application/core/theme/app_typography.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pdfx/pdfx.dart';

/// In-memory document preview sheet (images & PDFs) fetched over authenticated
/// `/stream` endpoints with JWT. Never uses public URLs or writes to disk.
class ProtectedDocumentPreviewSheet extends StatefulWidget {
  final String title;
  final String? fileName;
  final String? mimeType;
  final Uint8List? initialBytes;
  final Future<Uint8List> Function() fetchBytes;

  const ProtectedDocumentPreviewSheet({
    super.key,
    required this.title,
    required this.fetchBytes,
    this.fileName,
    this.mimeType,
    this.initialBytes,
  });

  static Future<void> show(
    BuildContext context, {
    required String title,
    required Future<Uint8List> Function() fetchBytes,
    String? fileName,
    String? mimeType,
    Uint8List? initialBytes,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SizedBox(
        height: MediaQuery.of(ctx).size.height * 0.85,
        child: ProtectedDocumentPreviewSheet(
          title: title,
          fileName: fileName,
          mimeType: mimeType,
          initialBytes: initialBytes,
          fetchBytes: fetchBytes,
        ),
      ),
    );
  }

  @override
  State<ProtectedDocumentPreviewSheet> createState() =>
      _ProtectedDocumentPreviewSheetState();
}

class _ProtectedDocumentPreviewSheetState
    extends State<ProtectedDocumentPreviewSheet> {
  Uint8List? _bytes;
  PdfController? _pdfController;
  bool _isLoading = true;
  String? _error;
  int _currentPage = 1;
  int _totalPages = 0;

  @override
  void initState() {
    super.initState();
    if (widget.initialBytes != null && widget.initialBytes!.isNotEmpty) {
      _applyBytes(widget.initialBytes!);
    } else {
      _load();
    }
  }

  Future<void> _load() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final data = await widget.fetchBytes();
      if (!mounted) return;
      _applyBytes(data);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _error = 'تعذر تحميل الوثيقة للمعاينة. تحقق من الاتصال وأعد المحاولة.';
      });
    }
  }

  void _applyBytes(Uint8List data) {
    _pdfController?.dispose();
    _pdfController = null;

    if (_isPdfBytes(data)) {
      final controller = PdfController(
        document: PdfDocument.openData(data),
      );
      setState(() {
        _bytes = data;
        _pdfController = controller;
        _isLoading = false;
        _error = null;
      });
    } else {
      setState(() {
        _bytes = data;
        _isLoading = false;
        _error = null;
      });
    }
  }

  bool _isPdfBytes(Uint8List data) {
    final mime = widget.mimeType?.toLowerCase() ?? '';
    final name = widget.fileName?.toLowerCase() ?? '';
    if (mime.contains('pdf') || name.endsWith('.pdf')) {
      return true;
    }
    // %PDF magic header
    return data.length >= 4 &&
        data[0] == 0x25 &&
        data[1] == 0x50 &&
        data[2] == 0x44 &&
        data[3] == 0x46;
  }

  @override
  void dispose() {
    _pdfController?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        widget.title,
                        style: AppTypography.cairo(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                          color: AppColors.navyDark,
                        ),
                      ),
                      if (widget.fileName != null &&
                          widget.fileName!.isNotEmpty)
                        Text(
                          widget.fileName!,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: AppTypography.cairo(
                            fontSize: 12,
                            color: AppColors.textMutedLight,
                          ),
                        ),
                    ],
                  ),
                ),
                if (_pdfController != null && _totalPages > 0)
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.backgroundLight,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      '$_currentPage / $_totalPages',
                      style: AppTypography.cairo(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: AppColors.navyDark,
                      ),
                    ),
                  ),
                const SizedBox(width: 8),
                IconButton(
                  tooltip: 'إغلاق',
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close, color: AppColors.navyDark),
                ),
              ],
            ),
          ),
          const Divider(height: 1),
          Expanded(child: _buildBody()),
        ],
      ),
    );
  }

  Widget _buildBody() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.error_outline,
                size: 48,
                color: AppColors.error,
              ),
              const SizedBox(height: 12),
              Text(
                _error!,
                textAlign: TextAlign.center,
                style: AppTypography.cairo(
                  fontSize: 14,
                  color: AppColors.textMainLight,
                ),
              ),
              const SizedBox(height: 16),
              ElevatedButton.icon(
                onPressed: _load,
                icon: const Icon(Icons.refresh),
                label: const Text('إعادة المحاولة'),
              ),
            ],
          ),
        ),
      );
    }

    if (_pdfController != null) {
      if (kIsWeb) {
        return Center(
          child: Text(
            'معاينة PDF متاحة على أجهزة Android وiOS.',
            style: AppTypography.cairo(fontSize: 14),
          ),
        );
      }
      return PdfView(
        controller: _pdfController!,
        onDocumentLoaded: (doc) {
          if (!mounted) return;
          setState(() => _totalPages = doc.pagesCount);
        },
        onPageChanged: (page) {
          if (!mounted) return;
          setState(() => _currentPage = page);
        },
      );
    }

    if (_bytes != null) {
      return InteractiveViewer(
        minScale: 0.8,
        maxScale: 4.0,
        child: Center(
          child: Image.memory(
            _bytes!,
            fit: BoxFit.contain,
            cacheWidth: 1200,
            errorBuilder: (_, _, _) => Padding(
              padding: const EdgeInsets.all(24),
              child: Text(
                'تعذر عرض الصورة. قد يكون الملف تالفاً أو بصيغة غير مدعومة.',
                textAlign: TextAlign.center,
                style: AppTypography.cairo(
                  fontSize: 13.5,
                  color: AppColors.error,
                ),
              ),
            ),
          ),
        ),
      );
    }

    return const SizedBox.shrink();
  }
}
