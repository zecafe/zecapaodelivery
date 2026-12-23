import 'package:supabase_flutter/supabase_flutter.dart';

String serviceText(Object? value) => (value ?? '').toString().trim();

String serviceNorm(String value) => value.trim().toLowerCase()
    .replaceAll(RegExp(r'[áàâãä]'), 'a')
    .replaceAll(RegExp(r'[éèêë]'), 'e')
    .replaceAll(RegExp(r'[íìîï]'), 'i')
    .replaceAll(RegExp(r'[óòôõö]'), 'o')
    .replaceAll(RegExp(r'[úùûü]'), 'u')
    .replaceAll('ç', 'c');

bool isServicesCategory(String name) =>
    const ['servico', 'servicos', 'servicos do vale'].contains(serviceNorm(name));

class ServiceCategory {
  final String name;
  final List<String> subcategories;
  ServiceCategory.fromMap(Map<String, dynamic> row)
    : name = serviceText(row['name']),
      subcategories = ((row['subcategories'] as List?) ?? const [])
          .map(serviceText).where((s) => s.isNotEmpty).toList();
}

class ServiceProvider {
  final String id, name, description, photoUrl, phone, whatsapp, address;
  final bool featured;
  ServiceProvider.fromMap(Map<String, dynamic> row)
    : id = serviceText(row['id']),
      name = serviceText(row['name']),
      description = serviceText(row['description']),
      photoUrl = serviceText(row['photo_url']),
      phone = serviceText(row['phone']),
      whatsapp = serviceText(row['whatsapp']),
      address = serviceText(row['address']),
      featured = row['is_featured'] == true;
  String get searchText => serviceNorm('$name $description $address');
}

class LocalService {
  final String id, providerId, name, category, subcategory, description, photoUrl, priceType, channel;
  final double? price;
  final bool featured;
  LocalService.fromMap(Map<String, dynamic> row)
    : id = serviceText(row['id']),
      providerId = serviceText(row['provider_id']),
      name = serviceText(row['name']),
      category = serviceText(row['category']),
      subcategory = serviceText(row['subcategory']),
      description = serviceText(row['description']),
      photoUrl = serviceText(row['photo_url']),
      priceType = serviceText(row['price_type']),
      channel = serviceText(row['channel']),
      price = double.tryParse(serviceText(row['price'])),
      featured = row['is_featured'] == true;
  bool get allowsWhatsapp => channel == 'whatsapp' || channel == 'both';
  bool get allowsApp => channel == 'app' || channel == 'both';
  String get searchText => serviceNorm('$name $category $subcategory $description');
}

class ServiceDirectory {
  final List<ServiceCategory> categories;
  final List<ServiceProvider> providers;
  final List<LocalService> services;
  const ServiceDirectory({required this.categories, required this.providers, required this.services});

  static Future<ServiceDirectory> load(SupabaseClient client) async {
    final rows = await Future.wait([
      client.from('service_categories')
          .select('id,name,subcategories').eq('is_active', true).order('sort_order').order('name'),
      client.from('service_providers')
          .select('id,name,description,photo_url,phone,whatsapp,address,is_featured')
          .eq('is_active', true).order('is_featured', ascending: false).order('name'),
      client.from('services')
          .select('id,provider_id,name,category,subcategory,description,photo_url,price_type,price,channel,is_featured')
          .eq('is_active', true).order('is_featured', ascending: false).order('sort_order').order('name'),
    ]);
    final providers = rows[1].map(ServiceProvider.fromMap).toList();
    final providerIds = providers.map((p) => p.id).toSet();
    return ServiceDirectory(
      categories: rows[0].map(ServiceCategory.fromMap).toList(),
      providers: providers,
      services: rows[2].map(LocalService.fromMap)
          .where((s) => providerIds.contains(s.providerId)).toList(),
    );
  }

  List<LocalService> forProvider(String id) =>
      services.where((s) => s.providerId == id).toList();

  List<LocalService> matchingServices(ServiceProvider provider, String query,
      {String? category, String? subcategory}) {
    final q = serviceNorm(query);
    return forProvider(provider.id).where((s) =>
        (category == null || serviceNorm(s.category) == serviceNorm(category)) &&
        (subcategory == null || serviceNorm(s.subcategory) == serviceNorm(subcategory)) &&
        (q.isEmpty || provider.searchText.contains(q) || s.searchText.contains(q))).toList();
  }

  List<ServiceProvider> matchingProviders(String query, {String? category, String? subcategory}) {
    final q = serviceNorm(query);
    return providers.where((p) =>
        matchingServices(p, q, category: category, subcategory: subcategory).isNotEmpty ||
        (category == null && subcategory == null && (q.isEmpty || p.searchText.contains(q)))).toList();
  }
}

/// Accept a Brazilian local number with DDD or a full +55 number;
/// never double-prefix an international number.
String? serviceBrazilNumber(String raw) {
  final digits = raw.replaceAll(RegExp(r'\D'), '');
  if (digits.length == 10 || digits.length == 11) return '55$digits';
  if ((digits.length == 12 || digits.length == 13) && digits.startsWith('55')) return digits;
  return null;
}
