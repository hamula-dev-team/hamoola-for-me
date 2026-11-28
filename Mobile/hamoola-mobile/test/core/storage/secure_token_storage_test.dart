import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('does not return a profile draft key when secure storage write fails', () async {
    var writeAttempted = false;
    final storage = SecureTokenStorage.forTesting(
      read: (_) async => null,
      write: (_, _) async {
        writeAttempted = true;
        throw StateError('secure storage unavailable');
      },
    );

    await expectLater(
      storage.getOrCreateProfileDraftEncryptionKey(),
      throwsA(isA<StateError>()),
    );
    expect(writeAttempted, isTrue);
  });
}
