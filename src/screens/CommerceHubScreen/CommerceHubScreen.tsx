import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Switch,
  Alert,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { backendApi } from '../../services/api';
import { Colors } from '../../theme/colors';

export type CommerceSection =
  | 'orders'
  | 'products'
  | 'catalog'
  | 'coupons'
  | 'store'
  | 'wa-commerce'
  | 'integrations';

interface CommerceHubScreenProps {
  initialSection?: CommerceSection;
  onBack: () => void;
}

export const CommerceHubScreen: React.FC<CommerceHubScreenProps> = ({
  initialSection = 'orders',
  onBack,
}) => {
  const [section, setSection] = useState<CommerceSection>(initialSection);
  const [loading, setLoading] = useState(false);

  // Store Orders
  const [orders, setOrders] = useState<any[]>([]);
  const [orderSearch, setOrderSearch] = useState('');

  // Store Products
  const [products, setProducts] = useState<any[]>([]);
  const [productName, setProductName] = useState('');
  const [productPrice, setProductPrice] = useState('');

  // Categories / Types / Variants
  const [categories, setCategories] = useState<any[]>([]);
  const [productTypes, setProductTypes] = useState<any[]>([]);
  const [variants, setVariants] = useState<any[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [newTypeName, setNewTypeName] = useState('');

  // Coupons
  const [coupons, setCoupons] = useState<any[]>([]);
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState('');

  // Store Setup
  const [storeName, setStoreName] = useState('');
  const [storeMobile, setStoreMobile] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [storeOpen, setStoreOpen] = useState(true);
  const [hasStore, setHasStore] = useState(false);

  // WhatsApp Commerce
  const [waOrders, setWaOrders] = useState<any[]>([]);
  const [waCatalog, setWaCatalog] = useState<any[]>([]);

  // Cloud Storage Integrations
  const [ikPublic, setIkPublic] = useState('');
  const [ikEndpoint, setIkEndpoint] = useState('');
  const [clCloud, setClCloud] = useState('');
  const [clPreset, setClPreset] = useState('');

  const loadSection = useCallback(async () => {
    setLoading(true);
    try {
      if (section === 'orders') {
        const res = await backendApi.getStoreOrders({ limit: 30, search: orderSearch || undefined });
        setOrders(res.data?.orders || []);
      } else if (section === 'products') {
        const res = await backendApi.getStoreProducts({ limit: 30 });
        setProducts(res.data?.products || []);
      } else if (section === 'catalog') {
        const [cRes, tRes, vRes] = await Promise.all([
          backendApi.getStoreCategories(),
          backendApi.getStoreProductTypes(),
          backendApi.getStoreVariants(),
        ]);
        setCategories(cRes.data?.categories || cRes.data || []);
        setProductTypes(tRes.data?.product_types || tRes.data || []);
        setVariants(vRes.data?.variants || vRes.data || []);
      } else if (section === 'coupons') {
        const res = await backendApi.getStoreCoupons();
        setCoupons(res.data?.coupons || []);
      } else if (section === 'store') {
        const res = await backendApi.getStore();
        const s = res.data?.store;
        if (s) {
          setHasStore(true);
          setStoreName(s.name || '');
          setStoreMobile(s.mobile_number || '');
          setStoreAddress(s.address || '');
          setStoreOpen(s.is_open !== false);
        }
      } else if (section === 'wa-commerce') {
        const [oRes, pRes] = await Promise.all([
          backendApi.getCommerceOrders('all'),
          backendApi.getCatalogProducts(30),
        ]);
        setWaOrders(oRes.data?.orders || []);
        setWaCatalog(pRes.data?.products || []);
      } else if (section === 'integrations') {
        const res = await backendApi.getStorageIntegrations();
        if (res.data) {
          setIkPublic(res.data.imagekit_config?.publicKey || '');
          setIkEndpoint(res.data.imagekit_config?.urlEndpoint || '');
          setClCloud(res.data.cloudinary_config?.cloudName || '');
          setClPreset(res.data.cloudinary_config?.uploadPreset || '');
        }
      }
    } finally {
      setLoading(false);
    }
  }, [section, orderSearch]);

  useEffect(() => {
    loadSection();
  }, [loadSection]);

  const sections: Array<{ key: CommerceSection; label: string }> = [
    { key: 'orders', label: 'Orders' },
    { key: 'products', label: 'Products' },
    { key: 'catalog', label: 'Categories/Types' },
    { key: 'coupons', label: 'Coupons' },
    { key: 'store', label: 'Store Setup' },
    { key: 'wa-commerce', label: 'WA Commerce' },
    { key: 'integrations', label: 'Storage CDN' },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Storefront & Commerce</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsBar}>
        {sections.map((s) => (
          <TouchableOpacity
            key={s.key}
            style={[styles.tabPill, section === s.key && styles.tabPillActive]}
            onPress={() => setSection(s.key)}>
            <Text style={[styles.tabPillText, section === s.key && styles.tabPillTextActive]}>
              {s.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.pad16}>
        {loading && <ActivityIndicator color={Colors.primaryGreen} style={styles.loader} />}

        {section === 'orders' && (
          <>
            <TextInput
              style={styles.input}
              value={orderSearch}
              onChangeText={setOrderSearch}
              placeholder="Search order # or customer..."
              placeholderTextColor="#94A3B8"
              onSubmitEditing={loadSection}
            />
            {orders.length === 0 ? (
              <Text style={styles.emptyText}>No storefront orders found.</Text>
            ) : (
              orders.map((o) => (
                <View key={o.id} style={styles.card}>
                  <Text style={styles.title}>
                    {o.order_number || o.id} • {o.customer_name}
                  </Text>
                  <Text style={styles.sub}>
                    {o.customer_mobile} • Total: {o.total_amount} • Status: {o.order_status}
                  </Text>
                  <View style={styles.rowGap}>
                    {['confirmed', 'dispatched', 'delivered'].map((st) => (
                      <TouchableOpacity
                        key={st}
                        style={styles.smallBtn}
                        onPress={async () => {
                          await backendApi.updateStoreOrderStatus(o.id, st);
                          loadSection();
                        }}>
                        <Text style={styles.smallBtnText}>{st}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ))
            )}
          </>
        )}

        {section === 'products' && (
          <>
            <View style={styles.card}>
              <Text style={styles.title}>Quick Add Product</Text>
              <TextInput
                style={styles.input}
                value={productName}
                onChangeText={setProductName}
                placeholder="Product name"
                placeholderTextColor="#94A3B8"
              />
              <TextInput
                style={styles.input}
                value={productPrice}
                onChangeText={setProductPrice}
                placeholder="Sale price"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
              />
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={async () => {
                  const price = Number(productPrice) || 0;
                  const { error } = await backendApi.saveStoreProduct({
                    name: productName.trim(),
                    list_price: price,
                    sale_price: price,
                  });
                  if (error) Alert.alert('Error', error.message);
                  else {
                    setProductName('');
                    setProductPrice('');
                    loadSection();
                  }
                }}>
                <Text style={styles.primaryBtnText}>Add Product</Text>
              </TouchableOpacity>
            </View>
            {products.map((p) => (
              <View key={p.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={styles.flex1}>
                    <Text style={styles.title}>{p.name}</Text>
                    <Text style={styles.sub}>
                      Price: {p.sale_price} {p.product_type ? `• ${p.product_type}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={async () => {
                      await backendApi.deleteStoreProduct(p.id);
                      loadSection();
                    }}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </>
        )}

        {section === 'catalog' && (
          <>
            <View style={styles.card}>
              <Text style={styles.title}>Categories ({categories.length})</Text>
              <View style={styles.rowGap}>
                <TextInput
                  style={[styles.input, styles.flex1, styles.noMarginBottom]}
                  value={newCatName}
                  onChangeText={setNewCatName}
                  placeholder="New category name"
                  placeholderTextColor="#94A3B8"
                />
                <TouchableOpacity
                  style={styles.addInlineBtn}
                  onPress={async () => {
                    if (!newCatName.trim()) return;
                    await backendApi.createStoreCategory(newCatName.trim());
                    setNewCatName('');
                    loadSection();
                  }}>
                  <Text style={styles.primaryBtnText}>Add</Text>
                </TouchableOpacity>
              </View>
              {categories.map((c: any) => (
                <View key={c.id} style={styles.listItem}>
                  <Text style={styles.listLabel}>{c.name}</Text>
                  <TouchableOpacity
                    onPress={async () => {
                      await backendApi.deleteStoreCategory(c.id);
                      loadSection();
                    }}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.title}>Product Types ({productTypes.length})</Text>
              <View style={styles.rowGap}>
                <TextInput
                  style={[styles.input, styles.flex1, styles.noMarginBottom]}
                  value={newTypeName}
                  onChangeText={setNewTypeName}
                  placeholder="e.g. Veg, Non-Veg"
                  placeholderTextColor="#94A3B8"
                />
                <TouchableOpacity
                  style={styles.addInlineBtn}
                  onPress={async () => {
                    if (!newTypeName.trim()) return;
                    await backendApi.saveStoreProductType({ name: newTypeName.trim() });
                    setNewTypeName('');
                    loadSection();
                  }}>
                  <Text style={styles.primaryBtnText}>Add</Text>
                </TouchableOpacity>
              </View>
              {productTypes.map((t: any) => (
                <View key={t.id} style={styles.listItem}>
                  <Text style={styles.listLabel}>{t.name}</Text>
                  <TouchableOpacity
                    onPress={async () => {
                      await backendApi.deleteStoreProductType(t.id);
                      loadSection();
                    }}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.title}>Variants ({variants.length})</Text>
              {variants.map((v: any) => (
                <View key={v.id} style={styles.listItem}>
                  <Text style={styles.listLabel}>
                    {v.label} ({Array.isArray(v.options) ? v.options.join(', ') : ''})
                  </Text>
                  <TouchableOpacity
                    onPress={async () => {
                      await backendApi.deleteStoreVariant(v.id);
                      loadSection();
                    }}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </>
        )}

        {section === 'coupons' && (
          <>
            <View style={styles.card}>
              <Text style={styles.title}>Create Coupon</Text>
              <TextInput
                style={styles.input}
                value={couponCode}
                onChangeText={setCouponCode}
                placeholder="Code (e.g. SAVE20)"
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
              />
              <TextInput
                style={styles.input}
                value={couponDiscount}
                onChangeText={setCouponDiscount}
                placeholder="Discount value"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
              />
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={async () => {
                  const { error } = await backendApi.saveStoreCoupon({
                    code: couponCode.trim().toUpperCase(),
                    coupon_type: 'order',
                    discount_type: 'percentage',
                    discount_value: Number(couponDiscount) || 10,
                    is_active: true,
                  });
                  if (error) Alert.alert('Error', error.message);
                  else {
                    setCouponCode('');
                    setCouponDiscount('');
                    loadSection();
                  }
                }}>
                <Text style={styles.primaryBtnText}>Save Coupon</Text>
              </TouchableOpacity>
            </View>
            {coupons.map((c) => (
              <View key={c.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={styles.title}>{c.code}</Text>
                    <Text style={styles.sub}>
                      {c.discount_value} {c.discount_type} • Used: {c.used_count || 0}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={async () => {
                      await backendApi.deleteStoreCoupon(c.id);
                      loadSection();
                    }}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </>
        )}

        {section === 'store' && (
          <View style={styles.card}>
            <Text style={styles.title}>Storefront Configuration</Text>
            <TextInput
              style={styles.input}
              value={storeName}
              onChangeText={setStoreName}
              placeholder="Store name"
              placeholderTextColor="#94A3B8"
            />
            <TextInput
              style={styles.input}
              value={storeMobile}
              onChangeText={setStoreMobile}
              placeholder="Mobile number"
              placeholderTextColor="#94A3B8"
            />
            <TextInput
              style={styles.input}
              value={storeAddress}
              onChangeText={setStoreAddress}
              placeholder="Address"
              placeholderTextColor="#94A3B8"
            />
            <View style={styles.rowBetween}>
              <Text style={styles.listLabel}>Store Open</Text>
              <Switch value={storeOpen} onValueChange={setStoreOpen} />
            </View>
            <TouchableOpacity
              style={[styles.primaryBtn, styles.top12]}
              onPress={async () => {
                const { error } = await backendApi.saveStore(
                  {
                    name: storeName.trim(),
                    mobile_number: storeMobile.trim(),
                    address: storeAddress.trim(),
                    is_open: storeOpen,
                  },
                  hasStore
                );
                Alert.alert(error ? 'Error' : 'Saved', error ? error.message : 'Store settings updated.');
              }}>
              <Text style={styles.primaryBtnText}>Save Store</Text>
            </TouchableOpacity>
          </View>
        )}

        {section === 'wa-commerce' && (
          <>
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.title}>Meta Catalog ({waCatalog.length})</Text>
                <TouchableOpacity
                  onPress={async () => {
                    const { data, error } = await backendApi.syncMetaCatalog();
                    Alert.alert(error ? 'Error' : 'Synced', error ? error.message : data?.message || 'Catalog synced.');
                    loadSection();
                  }}>
                  <Text style={styles.linkText}>Sync Meta</Text>
                </TouchableOpacity>
              </View>
              {waCatalog.slice(0, 5).map((p) => (
                <Text key={p.id} style={styles.sub}>
                  • {p.name} ({p.currency} {p.price})
                </Text>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.title}>WhatsApp Catalog Orders ({waOrders.length})</Text>
              {waOrders.map((o) => (
                <View key={o.id} style={styles.listItem}>
                  <View style={styles.flex1}>
                    <Text style={styles.listLabel}>
                      #{o.order_reference} • {o.currency} {o.total_amount}
                    </Text>
                    <Text style={styles.sub}>Status: {o.status}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={async () => {
                      const { data, error } = await backendApi.sendPaymentLink(o.id);
                      Alert.alert(
                        error ? 'Error' : 'Payment Link Sent',
                        error ? error.message : data?.payment_url || 'Sent to customer'
                      );
                    }}>
                    <Text style={styles.linkText}>Pay Link</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </>
        )}

        {section === 'integrations' && (
          <View style={styles.card}>
            <Text style={styles.title}>Cloud Storage CDN (ImageKit / Cloudinary)</Text>
            <TextInput
              style={styles.input}
              value={ikPublic}
              onChangeText={setIkPublic}
              placeholder="ImageKit Public Key"
              placeholderTextColor="#94A3B8"
            />
            <TextInput
              style={styles.input}
              value={ikEndpoint}
              onChangeText={setIkEndpoint}
              placeholder="ImageKit URL Endpoint"
              placeholderTextColor="#94A3B8"
            />
            <TextInput
              style={styles.input}
              value={clCloud}
              onChangeText={setClCloud}
              placeholder="Cloudinary Cloud Name"
              placeholderTextColor="#94A3B8"
            />
            <TextInput
              style={styles.input}
              value={clPreset}
              onChangeText={setClPreset}
              placeholder="Cloudinary Upload Preset"
              placeholderTextColor="#94A3B8"
            />
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={async () => {
                const { error } = await backendApi.saveStorageIntegrations({
                  imagekit_config: { publicKey: ikPublic, urlEndpoint: ikEndpoint },
                  cloudinary_config: { cloudName: clCloud, uploadPreset: clPreset },
                });
                Alert.alert(error ? 'Error' : 'Saved', error ? error.message : 'Storage integrations saved.');
              }}>
              <Text style={styles.primaryBtnText}>Save Storage Config</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  flex1: { flex: 1 },
  pad16: { padding: 16 },
  loader: { marginBottom: 12 },
  top12: { marginTop: 12 },
  noMarginBottom: { marginBottom: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backText: { color: Colors.primaryGreen, fontSize: 15, fontWeight: '600' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  headerSpacer: { width: 50 },
  tabsBar: { backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 10, maxHeight: 56 },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
  },
  tabPillActive: { backgroundColor: Colors.primaryGreen },
  tabPillText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  tabPillTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  title: { fontSize: 15, fontWeight: '700', color: '#0F172A', marginBottom: 4 },
  sub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  emptyText: { color: '#64748B', textAlign: 'center', marginTop: 32 },
  input: {
    height: 42,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 10,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  primaryBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700' },
  addInlineBtn: {
    paddingHorizontal: 16,
    height: 42,
    borderRadius: 8,
    backgroundColor: Colors.primaryGreen,
    justifyContent: 'center',
  },
  rowGap: { flexDirection: 'row', gap: 8, marginTop: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  smallBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#ECFDF5',
  },
  smallBtnText: { fontSize: 12, fontWeight: '600', color: Colors.primaryGreen },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 8,
  },
  listLabel: { fontSize: 14, fontWeight: '600', color: '#1E293B' },
  deleteText: { color: '#EF4444', fontWeight: '600', fontSize: 13 },
  linkText: { color: Colors.primaryGreen, fontWeight: '700', fontSize: 13 },
});
