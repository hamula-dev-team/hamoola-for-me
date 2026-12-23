import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_image_compress/flutter_image_compress.dart';
import 'package:image_picker/image_picker.dart';

import 'package:shipper_app/features/verification/domain/verification_models.dart';

/// Thrown when picking, compressing, or stripping EXIF from an identity photo fails.
class PhotoCaptureException implements Exception {
  const PhotoCaptureException(this.reason);
  final String reason;

  @override
  String toString() => 'PhotoCaptureException: $reason';
}

/// Abstraction for capturing and sanitizing (EXIF-stripping + compressing) ID photos.
abstract interface class IdentityPhotoCaptureService {
  Future<CapturedIdentityPhoto?> capturePhoto({
    required IdentityPhotoSlot slot,
    required PhotoCaptureSource source,
  });
}

/// Device camera/gallery implementation backed by `image_picker` and `flutter_image_compress`.
class DeviceIdentityPhotoCaptureService implements IdentityPhotoCaptureService {
  DeviceIdentityPhotoCaptureService({ImagePicker? picker})
      : _picker = picker ?? ImagePicker();

  final ImagePicker _picker;

  static const int _maxDimension = 1600;
  static const int _jpegQuality = 82;

  @override
  Future<CapturedIdentityPhoto?> capturePhoto({
    required IdentityPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async {
    final imageSource = switch (source) {
      PhotoCaptureSource.camera => ImageSource.camera,
      PhotoCaptureSource.gallery => ImageSource.gallery,
    };

    final XFile? picked;
    try {
      picked = await _picker.pickImage(
        source: imageSource,
        maxWidth: 2000,
        maxHeight: 2000,
        imageQuality: 90,
      );
    } on PlatformException catch (error) {
      throw PhotoCaptureException(error.message ?? error.code);
    } on UnimplementedError catch (error) {
      throw PhotoCaptureException(error.message ?? 'picker_unavailable');
    }

    if (picked == null) return null;

    final tempFile = File(picked.path);
    try {
      Uint8List? sanitizedBytes = await FlutterImageCompress.compressWithFile(
        picked.path,
        minWidth: _maxDimension,
        minHeight: _maxDimension,
        quality: _jpegQuality,
        keepExif: false,
        format: CompressFormat.jpeg,
      );

      sanitizedBytes ??= await FlutterImageCompress.compressWithList(
        await picked.readAsBytes(),
        minWidth: _maxDimension,
        minHeight: _maxDimension,
        quality: _jpegQuality,
        keepExif: false,
        format: CompressFormat.jpeg,
      );

      if (sanitizedBytes.isEmpty) {
        throw const PhotoCaptureException('empty_compressed_image');
      }

      return CapturedIdentityPhoto(
        slot: slot,
        bytes: sanitizedBytes,
        mimeType: 'image/jpeg',
        fileName: '${slot.formFieldName}.jpg',
      );
    } on PlatformException catch (error) {
      throw PhotoCaptureException(error.message ?? error.code);
    } on UnimplementedError catch (error) {
      throw PhotoCaptureException(error.message ?? 'compress_unavailable');
    } finally {
      try {
        if (await tempFile.exists()) {
          await tempFile.delete();
        }
      } on FileSystemException {
        // Ignore OS temp cleanup errors once compressed bytes are in memory.
      }
    }
  }
}
