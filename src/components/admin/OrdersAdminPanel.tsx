import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { apiFetch } from "../../services/api";

interface CloudOrder {
  id: string;
  productTitle: string;
  priceDzd: number;
  deliveryFee: number;
  buyerName: string;
  phone: string;
  wilaya: string;
  status: string;
  createdAt: string;
}

interface OrdersSummary {
  total: number;
  pending: number;
  confirmed: number;
  delivering: number;
  delivered: number;
  cancelled: number;
  totalRevenueDzd: number;
}

interface CloudMarketItem {
  id: string;
  title: string;
  category: string;
  priceDzd: number;
  city: string;
  emoji: string;
  sellerName?: string;
}

const STATUSES = ["قيد المراجعة", "تم التأكيد", "جاري التوصيل", "تم التسليم", "ملغى"] as const;

export default function OrdersAdminPanel({
  adminPin,
  onToast,
}: {
  adminPin: string;
  onToast: (msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<"orders" | "market">("orders");
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<CloudOrder[]>([]);
  const [summary, setSummary] = useState<OrdersSummary | null>(null);
  const [items, setItems] = useState<CloudMarketItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("الكل");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [ordRes, mktRes] = await Promise.all([
        apiFetch<{ ok: boolean; orders: CloudOrder[]; summary: OrdersSummary }>(
          "/api/admin/orders",
          null,
          { headers: { "x-admin-pin": adminPin } }
        ),
        apiFetch<{ ok: boolean; items: CloudMarketItem[] }>(
          "/api/admin/market-items",
          null,
          { headers: { "x-admin-pin": adminPin } }
        ),
      ]);
      if (Array.isArray(ordRes?.orders)) setOrders(ordRes.orders);
      if (ordRes?.summary) setSummary(ordRes.summary);
      if (Array.isArray(mktRes?.items)) setItems(mktRes.items);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر جلب بيانات السوق والطلبات");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function updateStatus(orderId: string, status: string) {
    setBusyId(orderId);
    try {
      await apiFetch(`/api/admin/orders/${orderId}/status`, null, {
        method: "PATCH",
        headers: { "x-admin-pin": adminPin },
        body: JSON.stringify({ status }),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      onToast(`✅ تم تحديث حالة الطلب إلى: ${status}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر تحديث الحالة");
    } finally {
      setBusyId(null);
    }
  }

  function confirmDeleteItem(item: CloudMarketItem) {
    Alert.alert("حذف منتج من السوق", `هل تريد حذف «${item.title}» نهائياً؟`, [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف",
        style: "destructive",
        onPress: async () => {
          try {
            await apiFetch(`/api/admin/market-items/${item.id}`, null, {
              method: "DELETE",
              headers: { "x-admin-pin": adminPin },
            });
            setItems((prev) => prev.filter((x) => x.id !== item.id));
            onToast("🗑️ تم حذف المنتج من السوق السحابي");
          } catch (err) {
            onToast(err instanceof Error ? err.message : "تعذر الحذف");
          }
        },
      },
    ]);
  }

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "الكل" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.productTitle.toLowerCase().includes(q) ||
        o.buyerName.toLowerCase().includes(q) ||
        o.wilaya.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, query]);

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={loadAll} style={styles.refreshBtn}>
          {loading ? (
            <ActivityIndicator size="small" color="#F59E0B" />
          ) : (
            <Ionicons name="refresh" size={16} color="#F59E0B" />
          )}
          <Text style={{ color: "#F59E0B", fontWeight: "900", fontSize: 12 }}>تحديث</Text>
        </TouchableOpacity>
        <View style={{ flexDirection: "row-reverse", gap: 8 }}>
          <TouchableOpacity
            onPress={() => setSubTab("orders")}
            style={[styles.subPill, subTab === "orders" && styles.subPillActive]}
          >
            <Text style={[styles.subTxt, subTab === "orders" && styles.subTxtActive]}>
              📦 الطلبات ({orders.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setSubTab("market")}
            style={[styles.subPill, subTab === "market" && styles.subPillActive]}
          >
            <Text style={[styles.subTxt, subTab === "market" && styles.subTxtActive]}>
              🛍️ المنتجات ({items.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {summary && subTab === "orders" ? (
        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={[styles.kpiVal, { color: "#F59E0B" }]}>
              {summary.totalRevenueDzd.toLocaleString("fr-DZ")} دج
            </Text>
            <Text style={styles.kpiLbl}>💰 إجمالي المبيعات</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={[styles.kpiVal, { color: "#38BDF8" }]}>{summary.pending}</Text>
            <Text style={styles.kpiLbl}>⏳ قيد المراجعة</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={[styles.kpiVal, { color: "#22C55E" }]}>{summary.delivered}</Text>
            <Text style={styles.kpiLbl}>✅ تم التسليم</Text>
          </View>
        </View>
      ) : null}

      {subTab === "orders" ? (
        <>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="🔍 ابحث بالمنتج، الزبون، الولاية أو الهاتف..."
            placeholderTextColor="#64748B"
            style={styles.searchInput}
          />
          <View style={styles.filtersRow}>
            {["الكل", ...STATUSES].map((st) => {
              const active = statusFilter === st;
              return (
                <TouchableOpacity
                  key={st}
                  onPress={() => setStatusFilter(st)}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                >
                  <Text style={{ color: active ? "#090A0F" : "#CBD5E1", fontSize: 11, fontWeight: "800" }}>
                    {st}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {filteredOrders.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={{ color: "#94A3B8", fontSize: 13 }}>لا توجد طلبات مطابقة حالياً</Text>
            </View>
          ) : (
            filteredOrders.map((ord) => (
              <View key={ord.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={{ color: "#F59E0B", fontWeight: "900", fontSize: 13 }}>
                    {(ord.priceDzd + (ord.deliveryFee || 0)).toLocaleString("fr-DZ")} دج
                  </Text>
                  <Text style={{ color: "#F8FAFC", fontWeight: "900", fontSize: 14, flex: 1, textAlign: "right" }}>
                    {ord.productTitle}
                  </Text>
                </View>
                <Text style={{ color: "#94A3B8", fontSize: 12, textAlign: "right" }}>
                  👤 {ord.buyerName} · 📍 {ord.wilaya} · 📞 {ord.phone}
                </Text>
                <Text style={{ color: "#38BDF8", fontSize: 11.5, fontWeight: "800", textAlign: "right" }}>
                  الحالة الحالية: {ord.status}
                </Text>
                <View style={styles.statusRow}>
                  {STATUSES.map((st) => {
                    const active = ord.status === st;
                    return (
                      <TouchableOpacity
                        key={st}
                        disabled={busyId === ord.id}
                        onPress={() => updateStatus(ord.id, st)}
                        style={[styles.statusBtn, active && styles.statusBtnActive]}
                      >
                        <Text style={{ color: active ? "#052E16" : "#CBD5E1", fontSize: 10.5, fontWeight: "800" }}>
                          {st}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))
          )}
        </>
      ) : (
        <View style={{ gap: 10 }}>
          {items.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={{ color: "#94A3B8", fontSize: 13 }}>لا توجد منتجات في السوق السحابي</Text>
            </View>
          ) : (
            items.map((it) => (
              <View key={it.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <TouchableOpacity
                    onPress={() => confirmDeleteItem(it)}
                    style={{ backgroundColor: "rgba(239,68,68,0.18)", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 }}
                  >
                    <Text style={{ color: "#F87171", fontWeight: "900", fontSize: 11.5 }}>🗑️ حذف</Text>
                  </TouchableOpacity>
                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <Text style={{ color: "#F8FAFC", fontWeight: "900", fontSize: 14 }}>
                      {it.emoji} {it.title}
                    </Text>
                    <Text style={{ color: "#94A3B8", fontSize: 12 }}>
                      {it.priceDzd.toLocaleString("fr-DZ")} دج · 📍 {it.city} · 👤 {it.sellerName || "تاجر"}
                    </Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  refreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(245,158,11,0.15)",
    borderColor: "rgba(245,158,11,0.4)",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
  },
  subPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: "#141827",
    borderWidth: 1,
    borderColor: "#262E47",
  },
  subPillActive: {
    backgroundColor: "#F59E0B",
    borderColor: "#F59E0B",
  },
  subTxt: {
    color: "#CBD5E1",
    fontWeight: "800",
    fontSize: 12,
  },
  subTxtActive: {
    color: "#090A0F",
  },
  kpiRow: {
    flexDirection: "row-reverse",
    gap: 8,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: "#141827",
    borderColor: "#262E47",
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    alignItems: "center",
  },
  kpiVal: {
    fontSize: 15,
    fontWeight: "900",
  },
  kpiLbl: {
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 2,
  },
  searchInput: {
    backgroundColor: "#141827",
    borderColor: "#262E47",
    borderWidth: 1,
    borderRadius: 12,
    color: "#F8FAFC",
    paddingHorizontal: 12,
    paddingVertical: 9,
    textAlign: "right",
    fontSize: 13,
  },
  filtersRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 6,
  },
  filterPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: "#141827",
    borderWidth: 1,
    borderColor: "#262E47",
  },
  filterPillActive: {
    backgroundColor: "#F59E0B",
    borderColor: "#F59E0B",
  },
  emptyBox: {
    backgroundColor: "#141827",
    borderRadius: 14,
    padding: 24,
    alignItems: "center",
  },
  card: {
    backgroundColor: "#141827",
    borderColor: "#262E47",
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 6,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  statusRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  statusBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: "#0B0E17",
    borderWidth: 1,
    borderColor: "#262E47",
  },
  statusBtnActive: {
    backgroundColor: "#22C55E",
    borderColor: "#22C55E",
  },
});
