import 'package:geolocator/geolocator.dart';

import 'package:shipper_app/features/shipments/domain/shipment_models.dart';

/// Result returned when resolving the shipper's current GPS position.
enum DeviceLocationStatus {
  granted,
  permissionDenied,
  serviceDisabled,
  unavailable,
}

class DeviceLocationOutcome {
  const DeviceLocationOutcome({
    required this.status,
    this.point,
  });

  final DeviceLocationStatus status;
  final GeoPoint? point;
}

/// Thin SDK adapter isolating `geolocator` permissions and GPS lookups from UI/controllers.
class DeviceLocationService {
  const DeviceLocationService();

  Future<DeviceLocationOutcome> getCurrentPosition() async {
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        return const DeviceLocationOutcome(
          status: DeviceLocationStatus.serviceDisabled,
        );
      }

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        return const DeviceLocationOutcome(
          status: DeviceLocationStatus.permissionDenied,
        );
      }

      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 6),
        ),
      );
      return DeviceLocationOutcome(
        status: DeviceLocationStatus.granted,
        point: GeoPoint(pos.latitude, pos.longitude),
      );
    } catch (_) {
      return const DeviceLocationOutcome(
        status: DeviceLocationStatus.unavailable,
      );
    }
  }
}
