import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';

class SafeMediaPickException implements Exception {
  final String message;
  const SafeMediaPickException(this.message);

  @override
  String toString() => message;
}

class SafePickedMedia {
  final String fileName;
  final Uint8List bytes;
  final String contentType;
  final String? path;

  const SafePickedMedia({
    required this.fileName,
    required this.bytes,
    required this.contentType,
    this.path,
  });
}

/// Safe, bounded media picker that:
/// - Downscales camera/gallery images natively (`maxWidth`/`maxHeight`/`imageQuality`)
///   to prevent Android OOM crashes.
/// - Checks file size on disk BEFORE loading bytes into RAM (`withData: false`).
/// - Recovers images lost when Android kills `MainActivity` during camera/gallery.
abstract final class SafeMediaPicker {
  static const int defaultMaxBytes = 15 * 1024 * 1024;
  static const double defaultMaxDimension = 1200;
  static const int defaultImageQuality = 75;

  static void _trimMemoryBeforeExternalPicker() {
    try {
      PaintingBinding.instance.imageCache.clear();
      PaintingBinding.instance.imageCache.clearLiveImages();
    } catch (_) {}
  }

  static Future<SafePickedMedia?> pickImage(
    ImageSource source, {
    double maxWidth = defaultMaxDimension,
    double maxHeight = defaultMaxDimension,
    int imageQuality = defaultImageQuality,
    int maxBytes = defaultMaxBytes,
    List<String> allowedExtensions = const ['jpg', 'jpeg', 'png', 'webp'],
  }) async {
    try {
      _trimMemoryBeforeExternalPicker();
      final picker = ImagePicker();
      final picked = await picker.pickImage(
        source: source,
        maxWidth: maxWidth,
        maxHeight: maxHeight,
        imageQuality: imageQuality,
      );
      if (picked == null) return null;
      return await _readXFile(
        picked,
        maxBytes: maxBytes,
        allowedExtensions: allowedExtensions,
      );
    } on SafeMediaPickException {
      rethrow;
    } on PlatformException catch (e) {
      throw SafeMediaPickException(_mapPlatformError(e));
    } catch (_) {
      throw const SafeMediaPickException(
        'تعذر الوصول إلى الصورة أو قراءتها. تأكد من الصلاحيات وحاول مجدداً.',
      );
    }
  }

  /// Recovers an image if Android killed `MainActivity` while the system
  /// camera/gallery was open. Returns `null` if there is no lost data.
  static Future<SafePickedMedia?> retrieveLostImage({
    int maxBytes = defaultMaxBytes,
    List<String> allowedExtensions = const ['jpg', 'jpeg', 'png', 'webp'],
  }) async {
    if (kIsWeb || !Platform.isAndroid) return null;
    try {
      final response = await ImagePicker().retrieveLostData();
      if (response.isEmpty || response.file == null) return null;
      return await _readXFile(
        response.file!,
        maxBytes: maxBytes,
        allowedExtensions: allowedExtensions,
      );
    } catch (_) {
      return null;
    }
  }

  static Future<List<XFile>> pickMultiImages({
    double maxWidth = defaultMaxDimension,
    double maxHeight = defaultMaxDimension,
    int imageQuality = defaultImageQuality,
  }) async {
    try {
      return await ImagePicker().pickMultiImage(
        maxWidth: maxWidth,
        maxHeight: maxHeight,
        imageQuality: imageQuality,
      );
    } on PlatformException catch (e) {
      throw SafeMediaPickException(_mapPlatformError(e));
    } catch (_) {
      throw const SafeMediaPickException(
        'تعذر اختيار الصور. تأكد من صلاحية الوصول للمعرض وحاول مجدداً.',
      );
    }
  }

  /// Picks a document/image via [FilePicker] using `withData: false` so large
  /// files are size-checked on disk before reading bytes into memory.
  static Future<SafePickedMedia?> pickFile({
    required List<String> allowedExtensions,
    int maxBytes = defaultMaxBytes,
  }) async {
    try {
      _trimMemoryBeforeExternalPicker();
      final result = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: allowedExtensions,
        withData: false,
      );
      if (result == null || result.files.isEmpty) return null;

      final file = result.files.first;
      final ext = _extension(file.name);
      if (!allowedExtensions.contains(ext)) {
        throw const SafeMediaPickException(
          'صيغة الملف غير مدعومة. الصيغ المسموحة: JPG, PNG, WEBP, PDF.',
        );
      }

      Uint8List? bytes;
      final path = file.path;
      if (path != null && path.isNotEmpty) {
        final diskFile = File(path);
        if (await diskFile.exists()) {
          final size = await diskFile.length();
          if (size <= 0) {
            throw const SafeMediaPickException('الملف المختار فارغ.');
          }
          if (size > maxBytes) {
            throw SafeMediaPickException(
              'حجم الملف يتجاوز الحد الأقصى المسموح (${maxBytes ~/ (1024 * 1024)} ميجابايت).',
            );
          }
          bytes = await diskFile.readAsBytes();
        }
      }

      bytes ??= file.bytes;
      if (bytes == null || bytes.isEmpty) {
        throw const SafeMediaPickException('تعذر قراءة الملف المختار.');
      }
      if (bytes.length > maxBytes) {
        throw SafeMediaPickException(
          'حجم الملف يتجاوز الحد الأقصى المسموح (${maxBytes ~/ (1024 * 1024)} ميجابايت).',
        );
      }

      return SafePickedMedia(
        fileName: file.name,
        bytes: bytes,
        contentType: inferContentType(ext),
        path: path,
      );
    } on SafeMediaPickException {
      rethrow;
    } on PlatformException catch (e) {
      throw SafeMediaPickException(_mapPlatformError(e));
    } catch (_) {
      throw const SafeMediaPickException(
        'تعذر اختيار الملف أو قراءته. حاول مجدداً.',
      );
    }
  }

  static Future<SafePickedMedia> _readXFile(
    XFile picked, {
    required int maxBytes,
    required List<String> allowedExtensions,
  }) async {
    final fileName = picked.name.isNotEmpty ? picked.name : 'image.jpg';
    var ext = _extension(fileName);
    if (ext.isEmpty && picked.path.isNotEmpty) {
      ext = _extension(picked.path);
    }
    if (ext.isNotEmpty && !allowedExtensions.contains(ext)) {
      throw const SafeMediaPickException(
        'صيغة الصورة غير مدعومة. الصيغ المسموحة: JPG, PNG, WEBP.',
      );
    }

    if (!kIsWeb && picked.path.isNotEmpty) {
      final diskFile = File(picked.path);
      if (await diskFile.exists()) {
        final size = await diskFile.length();
        if (size <= 0) {
          throw const SafeMediaPickException('الصورة المختارة فارغة.');
        }
        if (size > maxBytes) {
          throw SafeMediaPickException(
            'حجم الصورة يتجاوز الحد الأقصى (${maxBytes ~/ (1024 * 1024)} ميجابايت).',
          );
        }
      }
    }

    final bytes = await picked.readAsBytes();
    if (bytes.isEmpty) {
      throw const SafeMediaPickException('تعذر قراءة الصورة المختارة.');
    }
    if (bytes.length > maxBytes) {
      throw SafeMediaPickException(
        'حجم الصورة يتجاوز الحد الأقصى (${maxBytes ~/ (1024 * 1024)} ميجابايت).',
      );
    }

    return SafePickedMedia(
      fileName: fileName,
      bytes: bytes,
      contentType: inferContentType(ext.isEmpty ? 'jpg' : ext),
      path: picked.path,
    );
  }

  static String inferContentType(String ext) {
    switch (ext.toLowerCase()) {
      case 'png':
        return 'image/png';
      case 'webp':
        return 'image/webp';
      case 'pdf':
        return 'application/pdf';
      default:
        return 'image/jpeg';
    }
  }

  static String _extension(String nameOrPath) {
    final dot = nameOrPath.lastIndexOf('.');
    if (dot < 0 || dot == nameOrPath.length - 1) return '';
    return nameOrPath.substring(dot + 1).toLowerCase();
  }

  static String _mapPlatformError(PlatformException e) {
    final code = e.code.toLowerCase();
    if (code.contains('camera_access_denied') ||
        code.contains('photo_access_denied') ||
        code.contains('permission')) {
      return 'يرجى منح صلاحية الكاميرا أو الصور من إعدادات الجهاز.';
    }
    return e.message ?? 'تعذر فتح الكاميرا أو المعرض. حاول مجدداً.';
  }
}
