/// Standard backend response wrapper matching `Hamoola.BuildingBlocks.Responses.ApiResponse<T>`
class ApiResponse<T> {
  final T? data;
  final String? message;
  final bool succeeded;
  final List<String>? errors;

  const ApiResponse({
    this.data,
    this.message,
    this.succeeded = true,
    this.errors,
  });

  factory ApiResponse.fromJson(
    Map<String, dynamic> json,
    T Function(dynamic json)? fromJsonT,
  ) {
    return ApiResponse<T>(
      data: json['data'] != null && fromJsonT != null
          ? fromJsonT(json['data'])
          : json['data'] as T?,
      message: json['message'] as String?,
      succeeded: json['succeeded'] as bool? ?? true,
      errors: (json['errors'] as List<dynamic>?)?.map((e) => e.toString()).toList(),
    );
  }

  Map<String, dynamic> toJson(Object? Function(T value)? toJsonT) {
    return {
      'data': data != null && toJsonT != null ? toJsonT(data as T) : data,
      'message': message,
      'succeeded': succeeded,
      if (errors != null) 'errors': errors,
    };
  }
}
