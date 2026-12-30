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

/// Abstraction for capturing and sanitizing (EXIF-stripping + compressing) ID and company photos.
abstract interface class IdentityPhotoCaptureService {
  Future<CapturedIdentityPhoto?> capturePhoto({
    required IdentityPhotoSlot slot,
    required PhotoCaptureSource source,
  });

  Future<CapturedCompanyDocument?> captureCompanyPhoto({
    required CompanyPhotoSlot slot,
    required PhotoCaptureSource source,
  });

  Future<CapturedIdentityPhoto?> recoverLostPhoto(IdentityPhotoSlot slot);

  Future<CapturedCompanyDocument?> recoverLostCompanyPhoto(
    CompanyPhotoSlot slot,
  );
}

/// Device camera/gallery implementation backed by `image_picker` and `flutter_image_compress`.
class DeviceIdentityPhotoCaptureService implements IdentityPhotoCaptureService {
  DeviceIdentityPhotoCaptureService({ImagePicker? picker})
      : _picker = picker ?? ImagePicker();

  final ImagePicker _picker;

  static const int _maxDimension = 1024;
  static const int _jpegQuality = 72;

  @override
  Future<CapturedIdentityPhoto?> capturePhoto({
    required IdentityPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async {
    final bytes = await _pickAndSanitizeImageBytes(source);
    if (bytes == null) return null;
    return CapturedIdentityPhoto(
      slot: slot,
      bytes: bytes,
      mimeType: 'image/jpeg',
      fileName: '${slot.formFieldName}.jpg',
    );
  }

  @override
  Future<CapturedCompanyDocument?> captureCompanyPhoto({
    required CompanyPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async {
    final bytes = await _pickAndSanitizeImageBytes(source);
    if (bytes == null) return null;
    return CapturedCompanyDocument(
      slot: slot,
      bytes: bytes,
      mimeType: 'image/jpeg',
      fileName: '${slot.formFieldName}.jpg',
    );
  }

  @override
  Future<CapturedIdentityPhoto?> recoverLostPhoto(
    IdentityPhotoSlot slot,
  ) async {
    final bytes = await _recoverLostImageBytes();
    if (bytes == null) return null;
    return CapturedIdentityPhoto(
      slot: slot,
      bytes: bytes,
      mimeType: 'image/jpeg',
      fileName: '${slot.formFieldName}.jpg',
    );
  }

  @override
  Future<CapturedCompanyDocument?> recoverLostCompanyPhoto(
    CompanyPhotoSlot slot,
  ) async {
    final bytes = await _recoverLostImageBytes();
    if (bytes == null) return null;
    return CapturedCompanyDocument(
      slot: slot,
      bytes: bytes,
      mimeType: 'image/jpeg',
      fileName: '${slot.formFieldName}.jpg',
    );
  }

  Future<Uint8List?> _recoverLostImageBytes() async {
    try {
      final response = await _picker.retrieveLostData();
      if (response.isEmpty || response.file == null) return null;
      return await _sanitizePickedFile(response.file!);
    } on PlatformException {
      return null;
    } on UnimplementedError {
      return null;
    }
  }

  Future<Uint8List?> _pickAndSanitizeImageBytes(
    PhotoCaptureSource source,
  ) async {
    final imageSource = switch (source) {
      PhotoCaptureSource.camera => ImageSource.camera,
      PhotoCaptureSource.gallery => ImageSource.gallery,
    };

    final XFile? picked;
    try {
      picked = await _picker.pickImage(
        source: imageSource,
        maxWidth: 1280,
        maxHeight: 1280,
        imageQuality: 78,
      );
    } on PlatformException catch (error) {
      throw PhotoCaptureException(error.message ?? error.code);
    } on UnimplementedError catch (error) {
      throw PhotoCaptureException(error.message ?? 'picker_unavailable');
    }

    if (picked == null) return null;
    return _sanitizePickedFile(picked);
  }

  Future<Uint8List?> _sanitizePickedFile(XFile picked) async {
    final tempFile = File(picked.path);
    final compressedPath =
        '${Directory.systemTemp.path}${Platform.pathSeparator}hamoola_shipper_cmp_${DateTime.now().microsecondsSinceEpoch}.jpg';
    File? compressedFile;
    try {
      final compressedXFile = await FlutterImageCompress.compressAndGetFile(
        picked.path,
        compressedPath,
        minWidth: _maxDimension,
        minHeight: _maxDimension,
        quality: _jpegQuality,
        inSampleSize: 2,
        keepExif: false,
        format: CompressFormat.jpeg,
      );
      final Uint8List sanitizedBytes;
      if (compressedXFile != null) {
        compressedFile = File(compressedXFile.path);
        sanitizedBytes = await compressedFile.readAsBytes();
      } else {
        sanitizedBytes = await picked.readAsBytes();
      }

      if (sanitizedBytes.isEmpty) {
        throw const PhotoCaptureException('empty_compressed_image');
      }

      return sanitizedBytes;
    } on PlatformException catch (error) {
      throw PhotoCaptureException(error.message ?? error.code);
    } on UnimplementedError catch (error) {
      throw PhotoCaptureException(error.message ?? 'compress_unavailable');
    } finally {
      for (final f in <File>[tempFile, ?compressedFile]) {
        try {
          if (await f.exists()) await f.delete();
        } on FileSystemException {
          // Ignore OS temp cleanup errors once compressed bytes are in memory.
        }
      }
    }
  }
}
