import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import 'core.dart';
import 'service_directory.dart';

class ServicesPage extends StatefulWidget {
  final String initialQuery;
  const ServicesPage({super.key, this.initialQuery = ''});
  @override
  State<ServicesPage> createState() => _ServicesPageState();
}

class _ServicesPageState extends State<ServicesPage> {
  late Future<ServiceDirectory> _future;
  late final TextEditingController _search;
  String? _category, _subcategory;

  @override
  void initState() {
    super.initState();
    _search = TextEditingController(text: widget.initialQuery);
    _future = ServiceDirectory.load(Supabase.instance.client);
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    final next = ServiceDirectory.load(Supabase.instance.client);
    setState(() {
      _future = next;
      _category = null;
      _subcategory = null;
    });
    try { await next; } catch (_) { /* FutureBuilder shows the failure. */ }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: appBg,
    appBar: AppBar(title: const Text('Serviços do Vale')),
    body: SafeArea(child: FutureBuilder<ServiceDirectory>(
      future: _future,
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }
        if (snapshot.hasError || !snapshot.hasData) {
          return Center(child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              const Text('Não foi possível carregar os serviços. Tente novamente.', textAlign: TextAlign.center),
              const SizedBox(height: 12),
              FilledButton(onPressed: _refresh, child: const Text('Tentar novamente')),
            ]),
          ));
        }
        final data = snapshot.data!;
        final providers = data.matchingProviders(_search.text, category: _category, subcategory: _subcategory);
        final activeCategory = data.categories.where((c) => c.name == _category).firstOrNull;
        return RefreshIndicator(
          onRefresh: _refresh,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(18, 8, 18, 32),
            children: [
              const Text('Encontre quem pode te ajudar', style: TextStyle(fontSize: 25, fontWeight: FontWeight.w900, height: 1.2)),
              const SizedBox(height: 8),
              const Text('Conheça os prestadores e serviços locais do Vale do Capão.', style: TextStyle(color: brandMuted)),
              const SizedBox(height: 18),
              TextField(controller: _search, onChanged: (_) => setState(() {}),
                decoration: const InputDecoration(hintText: 'Buscar prestador ou serviço', prefixIcon: Icon(Icons.search_rounded))),
              if (data.categories.isNotEmpty) ...[
                const SizedBox(height: 16),
                Wrap(spacing: 8, runSpacing: 6, children: [
                  ChoiceChip(label: const Text('Todos'), selected: _category == null,
                    onSelected: (_) => setState(() { _category = null; _subcategory = null; })),
                  ...data.categories.map((c) => ChoiceChip(label: Text(c.name),
                    selected: _category == c.name,
                    onSelected: (_) => setState(() { _category = c.name; _subcategory = null; }))),
                ]),
              ],
              if (activeCategory != null && activeCategory.subcategories.isNotEmpty) ...[
                const SizedBox(height: 8),
                Wrap(spacing: 8, runSpacing: 6, children: [
                  ChoiceChip(label: const Text('Todas'), selected: _subcategory == null,
                    onSelected: (_) => setState(() => _subcategory = null)),
                  ...activeCategory.subcategories.map((s) => ChoiceChip(label: Text(s),
                    selected: _subcategory == s,
                    onSelected: (_) => setState(() => _subcategory = s))),
                ]),
              ],
              const SizedBox(height: 24),
              Text('Prestadores (${providers.length})', style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w900)),
              const SizedBox(height: 12),
              if (providers.isEmpty)
                const Padding(padding: EdgeInsets.all(24),
                  child: Center(child: Text('Nenhum prestador encontrado.', style: TextStyle(color: brandMuted)))),
              ...providers.map((p) {
                final matches = data.matchingServices(p, _search.text, category: _category, subcategory: _subcategory);
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Card(child: InkWell(
                    borderRadius: BorderRadius.circular(22),
                    onTap: () => Navigator.push(context, MaterialPageRoute(
                      builder: (_) => ServiceProviderPage(provider: p, services: matches.isEmpty ? data.forProvider(p.id) : matches))),
                    child: Padding(padding: const EdgeInsets.all(12), child: Row(children: [
                      ClipRRect(borderRadius: BorderRadius.circular(16),
                        child: SizedBox(width: 82, height: 82, child: _servicePhoto(p.photoUrl))),
                      const SizedBox(width: 12),
                      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        if (p.featured) const Text('EM DESTAQUE', style: TextStyle(color: brandRed, fontSize: 10, fontWeight: FontWeight.w800)),
                        Text(p.name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w900)),
                        if (p.description.isNotEmpty) Text(p.description, maxLines: 2, overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: brandMuted, fontSize: 12)),
                        if (matches.isNotEmpty) Text(matches.map((s) => s.name).join(' • '), maxLines: 2, overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
                      ])),
                      const Icon(Icons.chevron_right_rounded, color: brandRed),
                    ])),
                  )),
                );
              }),
            ],
          ),
        );
      },
    )),
  );
}

Widget _servicePhoto(String url) {
  const fallback = ColoredBox(color: brandBeige, child: Center(child: Icon(Icons.handyman_rounded, size: 34, color: brandRed)));
  final uri = Uri.tryParse(url);
  if (uri == null || !uri.hasAuthority || !(const ['https', 'http'].contains(uri.scheme))) return fallback;
  return Image.network(url, fit: BoxFit.cover, errorBuilder: (_, __, ___) => fallback);
}

class ServiceProviderPage extends StatelessWidget {
  final ServiceProvider provider;
  final List<LocalService> services;
  const ServiceProviderPage({super.key, required this.provider, required this.services});

  String _price(LocalService s) {
    if (s.priceType == 'quote' || s.price == null) return 'Sob consulta';
    return s.priceType == 'hourly' ? '${money(s.price!)} / hora' : money(s.price!);
  }

  Future<void> _contact(BuildContext context, {LocalService? service, bool call = false}) async {
    final number = serviceBrazilNumber(call ? provider.phone : provider.whatsapp);
    if (number == null) return;
    final message = service == null
      ? 'Olá! Encontrei ${provider.name} no Zé Capão Delivery e gostaria de informações.'
      : 'Olá! Encontrei o serviço ${service.name} de ${provider.name} no Zé Capão Delivery e gostaria de informações.';
    final uri = call ? Uri(scheme: 'tel', path: '+$number')
      : Uri.https('wa.me', '/$number', {'text': message});
    bool ok = false;
    try { ok = await launchUrl(uri, mode: LaunchMode.externalApplication); } catch (_) {}
    if (!ok && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Não foi possível abrir o contato.')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasWhatsapp = serviceBrazilNumber(provider.whatsapp) != null;
    final hasPhone = serviceBrazilNumber(provider.phone) != null;
    return Scaffold(
      backgroundColor: appBg,
      appBar: AppBar(title: Text(provider.name)),
      body: SafeArea(child: ListView(padding: const EdgeInsets.fromLTRB(18, 8, 18, 32), children: [
        ClipRRect(borderRadius: BorderRadius.circular(22),
          child: SizedBox(height: 200, child: _servicePhoto(provider.photoUrl))),
        const SizedBox(height: 16),
        Text(provider.name, style: const TextStyle(fontSize: 25, fontWeight: FontWeight.w900)),
        if (provider.description.isNotEmpty) ...[
          const SizedBox(height: 8), Text(provider.description, style: const TextStyle(height: 1.5)),
        ],
        if (provider.address.isNotEmpty) ListTile(contentPadding: EdgeInsets.zero,
          leading: const Icon(Icons.location_on_rounded, color: brandRed), title: Text(provider.address)),
        const SizedBox(height: 14),
        if (hasWhatsapp) FilledButton.icon(onPressed: () => _contact(context),
          icon: const Icon(Icons.chat_bubble_outline_rounded), label: const Text('Falar pelo WhatsApp')),
        if (hasPhone) OutlinedButton.icon(onPressed: () => _contact(context, call: true),
          icon: const Icon(Icons.call_rounded), label: const Text('Ligar')),
        if (!hasWhatsapp && !hasPhone) const Text('Contato ainda não informado pelo prestador.', style: TextStyle(color: brandMuted)),
        const SizedBox(height: 24),
        const Text('Serviços oferecidos', style: TextStyle(fontSize: 21, fontWeight: FontWeight.w900)),
        const SizedBox(height: 12),
        if (services.isEmpty) const Text('O prestador ainda não cadastrou serviços individuais.', style: TextStyle(color: brandMuted)),
        ...services.map((s) => Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: Card(child: Padding(padding: const EdgeInsets.all(14), child: Column(
            crossAxisAlignment: CrossAxisAlignment.start, children: [
              if (s.photoUrl.isNotEmpty) ...[
                ClipRRect(borderRadius: BorderRadius.circular(14),
                  child: SizedBox(height: 130, width: double.infinity, child: _servicePhoto(s.photoUrl))),
                const SizedBox(height: 10),
              ],
              Text(s.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
              if (s.category.isNotEmpty) Text([s.category, s.subcategory].where((v) => v.isNotEmpty).join(' • '),
                style: const TextStyle(color: brandMuted, fontSize: 12)),
              if (s.description.isNotEmpty) ...[const SizedBox(height: 5), Text(s.description)],
              const SizedBox(height: 8),
              Text(_price(s), style: const TextStyle(color: brandRed, fontWeight: FontWeight.w800)),
              if (s.allowsWhatsapp && hasWhatsapp) ...[
                const SizedBox(height: 8),
                OutlinedButton.icon(onPressed: () => _contact(context, service: s),
                  icon: const Icon(Icons.chat_bubble_outline_rounded), label: const Text('Consultar pelo WhatsApp')),
              ],
              if (s.allowsApp && (!s.allowsWhatsapp || !hasWhatsapp))
                const Padding(padding: EdgeInsets.only(top: 8),
                  child: Text('Solicitação pelo app ainda indisponível.', style: TextStyle(color: brandMuted, fontSize: 12))),
            ],
          ))),
        )),
      ])),
    );
  }
}
