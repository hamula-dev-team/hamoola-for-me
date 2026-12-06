import 'package:material_ui/material_ui.dart';

/// Coordinates form validation so field errors ("يرجى ...") only appear when
/// a submit/validation event runs, disappear immediately when the user taps
/// the field to edit it, and do not reappear until the next submit event.
class FormValidationController {
  final GlobalKey<FormState> formKey = GlobalKey<FormState>();
  final Map<String, GlobalKey<FormFieldState<dynamic>>> _fieldKeys = {};
  final Set<String> _suppressedFields = {};

  GlobalKey<FormFieldState<T>> fieldKey<T>(String id) {
    final existing = _fieldKeys[id];
    if (existing is GlobalKey<FormFieldState<T>>) {
      return existing;
    }
    final created = GlobalKey<FormFieldState<T>>();
    _fieldKeys[id] = created;
    return created;
  }

  /// Triggers validation across the entire form, re-enabling errors for all
  /// fields until the user taps a specific field again.
  bool validateOnSubmit() {
    _suppressedFields.clear();
    return formKey.currentState?.validate() ?? false;
  }

  /// Clears the error message on field [id] immediately when tapped, without
  /// clearing its text value or re-validating other fields.
  void clearErrorOnTap(String id) {
    _suppressedFields.add(id);
    final state = _fieldKeys[id]?.currentState;
    if (state != null && state.hasError) {
      state.validate();
    }
  }

  /// Wraps a field [validator] so it returns `null` while [id] is suppressed.
  FormFieldValidator<T> wrap<T>(String id, FormFieldValidator<T> validator) {
    return (value) => _suppressedFields.contains(id) ? null : validator(value);
  }
}
