import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// State controller for dynamic-length OTP entry, configurable cooldown timer, and Rule 09 validation.
class OtpController extends ChangeNotifier {
  OtpController({
    this.otpLength = 6,
    int initialCooldownSeconds = 60,
  }) : _cooldownSeconds = initialCooldownSeconds {
    for (var i = 0; i < otpLength; i++) {
      final controller = TextEditingController();
      final focusNode = FocusNode(
        onKeyEvent: (node, event) => _handleKeyEvent(i, event),
      );
      focusNode.addListener(() {
        if (focusNode.hasFocus) {
          clearError();
        }
        notifyListeners();
      });
      digitControllers.add(controller);
      focusNodes.add(focusNode);
      _previousValues.add('');
    }
    _startTimer(_cooldownSeconds);
  }

  final int otpLength;
  int _cooldownSeconds;

  final List<TextEditingController> digitControllers = [];
  final List<FocusNode> focusNodes = [];
  final List<String> _previousValues = [];

  Timer? _timer;
  int _remainingSeconds = 0;
  bool _hasError = false;
  int? _firstEmptyErrorIndex;

  int get remainingSeconds => _remainingSeconds;
  bool get canResend => _remainingSeconds == 0;
  bool get hasError => _hasError;
  int? get firstEmptyErrorIndex => _firstEmptyErrorIndex;

  String get formattedRemainingTime {
    final minutes = (_remainingSeconds ~/ 60).toString().padLeft(2, '0');
    final seconds = (_remainingSeconds % 60).toString().padLeft(2, '0');
    return '$minutes:$seconds';
  }

  String get code => digitControllers.map((c) => c.text.trim()).join();

  void _startTimer(int seconds) {
    _timer?.cancel();
    _remainingSeconds = seconds < 0 ? 0 : seconds;
    if (_remainingSeconds == 0) return;
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_remainingSeconds <= 1) {
        _remainingSeconds = 0;
        timer.cancel();
      } else {
        _remainingSeconds--;
      }
      notifyListeners();
    });
  }

  KeyEventResult _handleKeyEvent(int index, KeyEvent event) {
    if (event is KeyDownEvent &&
        event.logicalKey == LogicalKeyboardKey.backspace &&
        digitControllers[index].text.isEmpty &&
        index > 0) {
      final prevController = digitControllers[index - 1];
      focusNodes[index - 1].requestFocus();
      prevController.selection = TextSelection.collapsed(
        offset: prevController.text.length,
      );
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  void _setControllerDigit(int index, String digit) {
    digitControllers[index].value = TextEditingValue(
      text: digit,
      selection: TextSelection.collapsed(offset: digit.length),
    );
    _previousValues[index] = digit;
  }

  /// Handles single-digit input, replacement, and smart multi-digit clipboard paste.
  void handleDigitChanged(int index, String rawValue) {
    final digits = rawValue.replaceAll(RegExp(r'\D'), '');

    if (digits.isEmpty) {
      _setControllerDigit(index, '');
      notifyListeners();
      return;
    }

    // Full 6+ digit clipboard paste: fill from box 0 through 5.
    if (digits.length >= otpLength) {
      for (var i = 0; i < otpLength; i++) {
        _setControllerDigit(i, digits[i]);
      }
      focusNodes[otpLength - 1].requestFocus();
      clearError();
      notifyListeners();
      return;
    }

    // Single character appended onto an already-occupied 1-digit box.
    final prev = _previousValues[index];
    if (digits.length == 2 && prev.length == 1) {
      final nextDigit = digits.startsWith(prev)
          ? digits[1]
          : digits.endsWith(prev)
              ? digits[0]
              : digits[1];
      _setControllerDigit(index, nextDigit);
      if (index < otpLength - 1) {
        focusNodes[index + 1].requestFocus();
      }
      notifyListeners();
      return;
    }

    // Partial paste (2..5 digits) starting at [index].
    if (digits.length > 1) {
      var cursor = index;
      for (var offset = 0;
          offset < digits.length && cursor < otpLength;
          offset++, cursor++) {
        _setControllerDigit(cursor, digits[offset]);
      }
      final nextFocusIndex =
          cursor < otpLength ? cursor : otpLength - 1;
      focusNodes[nextFocusIndex].requestFocus();
      notifyListeners();
      return;
    }

    // Standard single digit entry.
    _setControllerDigit(index, digits);
    if (index < otpLength - 1) {
      focusNodes[index + 1].requestFocus();
    }
    notifyListeners();
  }

  /// Dismisses active OTP validation error immediately on focus or interaction.
  void clearError() {
    if (!_hasError && _firstEmptyErrorIndex == null) return;
    _hasError = false;
    _firstEmptyErrorIndex = null;
    notifyListeners();
  }

  /// Resets the countdown timer using active server cooldown after resending a code.
  void resendCode({int? nextCooldownSeconds}) {
    if (!canResend) return;
    if (nextCooldownSeconds != null && nextCooldownSeconds > 0) {
      _cooldownSeconds = nextCooldownSeconds;
    }
    _hasError = false;
    _firstEmptyErrorIndex = null;
    _startTimer(_cooldownSeconds);
    notifyListeners();
  }

  /// Evaluates all 6 OTP boxes left-to-right and highlights the first empty box if incomplete.
  bool submit() {
    for (var i = 0; i < otpLength; i++) {
      if (digitControllers[i].text.trim().isEmpty) {
        _hasError = true;
        _firstEmptyErrorIndex = i;
        notifyListeners();
        return false;
      }
    }

    _hasError = false;
    _firstEmptyErrorIndex = null;
    notifyListeners();
    return true;
  }

  @override
  void dispose() {
    _timer?.cancel();
    for (final controller in digitControllers) {
      controller.dispose();
    }
    for (final node in focusNodes) {
      node.dispose();
    }
    super.dispose();
  }
}
