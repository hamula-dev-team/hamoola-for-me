import 'dart:io';

import 'package:driver_app/features/verification/domain/driver_verification_models.dart';
import 'package:flutter/services.dart';
import 'package:flutter_image_compress/flutter_image_compress.dart';
import 'package:image_picker/image_picker.dart';

class DriverPhotoCaptureException implements Exception {
  const DriverPhotoCaptureException(this.reason);
  final String reason;
}

abstract interface class DriverPhotoCaptureService {
  Future<CapturedDriverDocument?> captureDocument({
    required DriverPhotoSlot slot,
    required DriverPhotoCaptureSource source,
  });

  Future<CapturedDriverDocument?> recoverLostDocument(DriverPhotoSlot slot);
}

/// Captures, compresses, and strips EXIF/GPS metadata from driver KYC images.
class DeviceDriverPhotoCaptureService implements DriverPhotoCaptureService {
  DeviceDriverPhotoCaptureService({ImagePicker? picker})
      : _picker = picker ?? ImagePicker();

  final ImagePicker _picker;

  static const int _maxDimension = 1024;
  static const int _jpegQuality = 72;

  @override
  Future<CapturedDriverDocument?> captureDocument({
    required DriverPhotoSlot slot,
    required DriverPhotoCaptureSource source,
  }) async {
    final imageSource = switch (source) {
      DriverPhotoCaptureSource.camera => ImageSource.camera,
      DriverPhotoCaptureSource.gallery => ImageSource.gallery,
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
      throw DriverPhotoCaptureException(error.message ?? error.code);
    } on UnimplementedError catch (error) {
      throw DriverPhotoCaptureException(error.message ?? 'picker_unavailable');
    }

    if (picked == null) return null;
    return _compressPickedFile(slot, picked);
  }

  @override
  Future<CapturedDriverDocument?> recoverLostDocument(
    DriverPhotoSlot slot,
  ) async {
    try {
      final response = await _picker.retrieveLostData();
      if (response.isEmpty || response.file == null) return null;
      return await _compressPickedFile(slot, response.file!);
    } on PlatformException {
      return null;
    } on UnimplementedError {
      return null;
    }
  }

  Future<CapturedDriverDocument?> _compressPickedFile(
    DriverPhotoSlot slot,
    XFile picked,
  ) async {
    final tempFile = File(picked.path);
    final compressedPath =
        '${Directory.systemTemp.path}/hamoola_drv_${slot.formFieldName}_${DateTime.now().microsecondsSinceEpoch}.jpg';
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
      Uint8List bytes;
      if (compressedXFile != null) {
        compressedFile = File(compressedXFile.path);
        bytes = await compressedFile.readAsBytes();
      } else {
        bytes = await picked.readAsBytes();
      }
      if (bytes.isEmpty) {
        throw const DriverPhotoCaptureException('empty_compressed_image');
      }
      return CapturedDriverDocument(
        slot: slot,
        bytes: bytes,
        mimeType: 'image/jpeg',
        fileName: '${slot.formFieldName}.jpg',
      );
    } on PlatformException catch (error) {
      throw DriverPhotoCaptureException(error.message ?? error.code);
    } finally {
      for (final f in [tempFile, ?compressedFile]) {
        try {
          if (await f.exists()) await f.delete();
        } on FileSystemException {
          // Ignore OS temp cleanup failures.
        }
      }
    }
  }
}
