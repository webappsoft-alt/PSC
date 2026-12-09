import { useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useState } from "react";
import { Linking, StyleSheet, TouchableOpacity, View } from "react-native";
import { useSelector } from "react-redux";

import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import FloatingSheet from "../../../../components/FloatingSheet";
import Icons from "../../../../components/Icons";
import { Bone, SkeletonGroup } from "../../../../components/Skeleton";
import { del, get, patch } from "../../../../services/ApiRequest";
import { ToastMessage } from "../../../../utils/ToastMessage";
import { GlassFill } from "../../BandMateMatching/molecules/matchLayout";
import { MSF } from "../../Career/molecules/CareerUI";
import { SheetAction } from "../../Home/molecules/RepostModal";
import { DeleteOfferSheet } from "../../Jobs/molecules/OfferUI";
import { ProductCard, chunkProducts } from "../../Store/molecules/StoreUI";
import { PROFILE_EMPTY_STYLE } from "./TabEmptyState";

/**
 * Company / Pro profile "Store" tab (Figma Profile-Premium+-Store, 8533:1629).
 * A display-only storefront: rows of product cards ([2 · 1 big · 2 · 2]
 * repeating, gap 8, padding 8/12 on #121212). No detail page and no buying -
 * tapping a card asks whether to follow the external link, then opens it
 * (client, Nov 2026). The star saves a product; owners long-press to delete.
 */
const StoreTab = ({ userId, viewingSelf = false, onProducts }) => {
  const navigation = useNavigation();
  const userData = useSelector((state) => state.users.userData);
  const [products, setProducts] = useState(null);
  const [linkFor, setLinkFor] = useState(null); // product whose link was tapped
  const [deleteFor, setDeleteFor] = useState(null); // own product to delete
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    if (!userId) return () => {};
    let alive = true;
    get(`store/products?userId=${userId}`)
      .then((r) => {
        const d = r?.data?.data;
        if (!alive) return;
        const list = Array.isArray(d) ? d : [];
        setProducts(list);
        onProducts?.(list);
      })
      .catch(() => alive && setProducts([]));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    setProducts(null);
    return load();
  }, [load]);

  const toggleStar = (product) => {
    const me = userData?._id;
    if (!me) return;
    // optimistic star toggle; the backend call settles it
    setProducts((list) =>
      (list || []).map((p) => {
        if (p._id !== product._id) return p;
        const starred = (p.favorites || []).some((f) => String(f) === String(me));
        return { ...p, favorites: starred ? p.favorites.filter((f) => String(f) !== String(me)) : [...(p.favorites || []), me] };
      }),
    );
    patch(`store/products/${product._id}/favorite`).catch(() => load());
  };

  const openLink = async () => {
    const product = linkFor;
    setLinkFor(null);
    if (!product?.url) return;
    const url = /^https?:\/\//i.test(product.url) ? product.url : `https://${product.url}`;
    try {
      await Linking.openURL(url);
    } catch (e) {
      ToastMessage("Could not open the link", "error");
    }
  };

  const confirmDelete = async () => {
    if (!deleteFor || deleting) return;
    try {
      setDeleting(true);
      const res = await del(`store/products/${deleteFor._id}`);
      if (res?.data?.success) {
        setProducts((list) => (list || []).filter((p) => p._id !== deleteFor._id));
        ToastMessage("Product deleted", "success");
      }
    } catch (e) {
      ToastMessage(e?.response?.data?.message || "Could not delete the product", "error");
    } finally {
      setDeleting(false);
      setDeleteFor(null);
    }
  };

  if (!products) {
    // skeleton mirrors the grid: a row of two squares + the big square
    return (
      <View style={styles.container}>
        <SkeletonGroup>
          <View style={styles.grid}>
            <View style={styles.row}>
              <Bone height={null} radius={16} style={styles.boneSmall} />
              <Bone height={null} radius={16} style={styles.boneSmall} />
            </View>
            <Bone height={null} radius={16} style={styles.boneBig} />
          </View>
        </SkeletonGroup>
      </View>
    );
  }

  if (!products.length) {
    // app empty-state pattern (icon + text + owner CTA, as Jobs / Events)
    return (
      <View style={styles.empty}>
        <Icons family={MSF} name="storefront" size={80} color="rgba(255, 255, 255, 0.48)" />
        <CustomText label="No Products" fontSize={32} fontFamily={fonts.BoldItalic} fontStyle="italic" color="#FFFFFF" marginTop={12} />
        <CustomText label="There are no products right now." fontFamily={fonts.medium} color="rgba(255, 255, 255, 0.48)" />
        {viewingSelf && (
          // empty-state CTA: white pill, black text (client, Dec 7)
          <TouchableOpacity activeOpacity={0.8} style={[styles.ctaBtn, styles.ctaWhite]} onPress={() => navigation.navigate("AddProduct")}>
            <Icons family="MaterialSymbolsRounded" name="add" size={20} color="#121212" />
            <CustomText label="Add A Product" fontSize={16} fontFamily={fonts.medium} color="#121212" />
          </TouchableOpacity>
        )}
      </View>
    );
  }

  const me = userData?._id;
  const rows = chunkProducts(products);

  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        {rows.map((row, i) =>
          row.big ? (
            <ProductCard
              key={row.items[0]._id}
              product={row.items[0]}
              big
              starred={(row.items[0].favorites || []).some((f) => String(f) === String(me))}
              onPress={() => setLinkFor(row.items[0])}
              onLongPress={viewingSelf ? () => setDeleteFor(row.items[0]) : undefined}
              onStarPress={() => toggleStar(row.items[0])}
            />
          ) : (
            <View key={row.items.map((p) => p._id).join("-") || `row-${i}`} style={styles.row}>
              {row.items.map((p) => (
                <ProductCard
                  key={p._id}
                  product={p}
                  starred={(p.favorites || []).some((f) => String(f) === String(me))}
                  onPress={() => setLinkFor(p)}
                  onLongPress={viewingSelf ? () => setDeleteFor(p) : undefined}
                  onStarPress={() => toggleStar(p)}
                />
              ))}
              {row.items.length === 1 && <View style={styles.rowFiller} />}
            </View>
          ),
        )}
      </View>
      {viewingSelf && (
        <TouchableOpacity activeOpacity={0.8} style={[styles.ctaBtn, styles.ctaInline]} onPress={() => navigation.navigate("AddProduct")}>
          <GlassFill borderRadius={100} />
          <Icons family="MaterialSymbolsRounded" name="add" size={20} color="#FFFFFF" />
          <CustomText label="Add A Product" fontSize={16} fontFamily={fonts.medium} color="#FFFFFF" />
        </TouchableOpacity>
      )}

      {/* "On click it asks if the user wants to follow the external link"
          (client) - shared sheet + 64-circle action, as the maps chooser */}
      <FloatingSheet
        visible={!!linkFor}
        onDismiss={() => setLinkFor(null)}
        title="Open External Link"
        titleSize="sm"
        subtitle={linkFor?.url}
      >
        <View style={styles.linkRow}>
          <SheetAction icon="open_in_new" label="Open Link" onPress={openLink} />
        </View>
      </FloatingSheet>

      <DeleteOfferSheet
        visible={!!deleteFor}
        onDismiss={() => setDeleteFor(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete This Product"
        confirmLabel="Yes, Delete This Product"
      />
    </View>
  );
};

export default StoreTab;

const styles = StyleSheet.create({
  // Figma Frame 14: padding 8/12 on #121212, rows 8 apart
  container: { backgroundColor: "#121212", paddingHorizontal: 8, paddingVertical: 12, gap: 12 },
  grid: { gap: 8 },
  row: { flexDirection: "row", gap: 8 },
  rowFiller: { flex: 1 },
  boneSmall: { flex: 1, aspectRatio: 1, height: undefined },
  boneBig: { width: "100%", aspectRatio: 1, height: undefined },
  // same top as every profile tab empty state (client, Dec 2)
  empty: PROFILE_EMPTY_STYLE,
  ctaWhite: { backgroundColor: "#FFFFFF" },
  ctaBtn: { height: 48, paddingHorizontal: 24, borderRadius: 100, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, overflow: "hidden", marginTop: 20 },
  ctaInline: { alignSelf: "center", marginTop: 8 },
  linkRow: { flexDirection: "row", justifyContent: "center", paddingVertical: 8 },
});
