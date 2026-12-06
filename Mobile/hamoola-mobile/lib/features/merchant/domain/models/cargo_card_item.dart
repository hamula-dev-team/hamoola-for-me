import 'package:material_ui/material_ui.dart';


/// Domain model representing a merchant's cargo profile/card
class CargoCardItem {
  final String id;
  final String name;
  final String category;
  final String weight;
  final String quantity;
  final String handlingRequirement;
  final String? imageAsset;
  final bool isSpecialHandling;
  final IconData categoryIcon;
  final IconData? handlingIcon;
  final String? description;
  final String packagingType;
  final bool isPerishable;
  final List<String> photos;
  final List<String> documents;
  final String? volume;
  final List<String> linkedOrderIds;
  final String status;
  final String? subCategory;
  final String? notes;
  final String? createdAtFormatted;
  final int usageCount;

  const CargoCardItem({
    required this.id,
    required this.name,
    required this.category,
    required this.weight,
    required this.quantity,
    required this.handlingRequirement,
    this.imageAsset,
    this.isSpecialHandling = false,
    this.categoryIcon = Icons.inventory_2_outlined,
    this.handlingIcon,
    this.description,
    this.packagingType = '',
    this.isPerishable = false,
    this.photos = const [],
    this.documents = const [],
    this.volume,
    this.linkedOrderIds = const [],
    this.status = '',
    this.subCategory,
    this.notes,
    this.createdAtFormatted,
    this.usageCount = 0,
  });

  /// Check if cargo has an active order linked
  bool get hasActiveOrder => linkedOrderIds.isNotEmpty;

  CargoCardItem copyWith({
    String? id,
    String? name,
    String? category,
    String? weight,
    String? quantity,
    String? handlingRequirement,
    String? imageAsset,
    bool? isSpecialHandling,
    IconData? categoryIcon,
    IconData? handlingIcon,
    String? description,
    String? packagingType,
    bool? isPerishable,
    List<String>? photos,
    List<String>? documents,
    String? volume,
    List<String>? linkedOrderIds,
    String? status,
    String? subCategory,
    String? notes,
    String? createdAtFormatted,
    int? usageCount,
  }) {
    return CargoCardItem(
      id: id ?? this.id,
      name: name ?? this.name,
      category: category ?? this.category,
      weight: weight ?? this.weight,
      quantity: quantity ?? this.quantity,
      handlingRequirement: handlingRequirement ?? this.handlingRequirement,
      imageAsset: imageAsset ?? this.imageAsset,
      isSpecialHandling: isSpecialHandling ?? this.isSpecialHandling,
      categoryIcon: categoryIcon ?? this.categoryIcon,
      handlingIcon: handlingIcon ?? this.handlingIcon,
      description: description ?? this.description,
      packagingType: packagingType ?? this.packagingType,
      isPerishable: isPerishable ?? this.isPerishable,
      photos: photos ?? this.photos,
      documents: documents ?? this.documents,
      volume: volume ?? this.volume,
      linkedOrderIds: linkedOrderIds ?? this.linkedOrderIds,
      status: status ?? this.status,
      subCategory: subCategory ?? this.subCategory,
      notes: notes ?? this.notes,
      createdAtFormatted: createdAtFormatted ?? this.createdAtFormatted,
      usageCount: usageCount ?? this.usageCount,
    );
  }
}
