import { useEffect, useState } from "react";
import { useDisplayMoney } from "../../../../utils/currencies";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import FastImage from "react-native-fast-image";
import Svg, { Path } from "react-native-svg";

import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import { get } from "../../../../services/ApiRequest";
import { SheetGlass } from "../../../../components/FloatingSheet";
import { FooterProgressiveBlur } from "../../../../components/HeaderProgressiveBlur";
import { BoxIcon, MSF, WHITE_48, WHITE_64 } from "../../Career/molecules/CareerUI";

// Client (Dec 3): product names / brands show a capital first letter on
// every word, also for products saved before the form enforced it
const titleWords = (t) => (typeof t === "string" ? t.replace(/(^|\s)(\S)/g, (m, sp, ch) => sp + ch.toUpperCase()) : t);

export const GOLD = "#A19375";
export const INK = "#121212";

/** Figma Add-A-Product currency sheet rows (flag + name) */
export const STORE_CURRENCIES = [
  { value: "USD", label: "US Dollars", flag: "us", symbol: "$" },
  { value: "EUR", label: "Euros", flag: "eu", symbol: "€" },
  { value: "CHF", label: "Swiss Francs", flag: "ch", symbol: "CHF " },
  { value: "GBP", label: "British Pounds", flag: "gb", symbol: "£" },
];
export const storeCurrency = (code) =>
  STORE_CURRENCIES.find((c) => c.value === code) || STORE_CURRENCIES[0];

/** "$60.00" (Figma product card price) */
export const formatPrice = (price, currency) =>
  `${storeCurrency(currency).symbol}${Number(price || 0).toFixed(2)}`;

/** Product price in the user's display currency (Settings › Preferred Currency). */
const PriceText = ({ amount, currency, ...rest }) => {
  const money = useDisplayMoney();
  return (
    <CustomText
      {...rest}
      label={money(amount, currency, { symbolOf: (c) => storeCurrency(c).symbol })}
    />
  );
};

/** NEW chip shows while the product is fresh (released within 7 days) */
export const isNewProduct = (product) => {
  const t = new Date(product?.releaseAt || product?.createdAt || 0).getTime();
  return Date.now() - t < 7 * 24 * 60 * 60 * 1000;
};

// trims a 12pt Poppins line to its Figma 8pt cap box (CustomText lh = 1.4)
const trim12 = { marginTop: (8 - 12 * 1.4) / 2, marginBottom: (8 - 12 * 1.4) / 2 };

/**
 * Figma Profile-Premium+-Store product card (8533:5024): square, r16,
 * image fill under a #121212 32% wash, padding 12, space-between.
 * Top row 20: NEW chip (20h r6 gold, BoldItalic 12 -2% ink) · star circle
 * (20, #121212, 12pt star - gold when the viewer starred it, muted idle
 * otherwise). Bottom block gap 6: name Medium 12 white · brand Medium 12
 * white 64% · price SemiBold 12 white (all -2%, 8pt trimmed boxes).
 * `big` renders the full-width 359 square, else half (175.5).
 */
export const ProductCard = ({ product, big, onPress, onLongPress, onStarPress, starred }) => (
  <TouchableOpacity
    activeOpacity={0.8}
    onPress={onPress}
    onLongPress={onLongPress}
    style={[styles.card, big ? styles.cardBig : styles.cardSmall]}
  >
    <FastImage
      source={{ uri: product?.image }}
      resizeMode={FastImage.resizeMode.cover}
      style={StyleSheet.absoluteFill}
    />
    <View style={styles.wash} />
    <View style={styles.cardTop}>
      {isNewProduct(product) ? (
        <View style={styles.newChip}>
          <CustomText
            label="NEW"
            fontSize={12}
            letterSpacing={-0.24}
            fontFamily={fonts.BoldItalic}
            fontStyle="italic"
            color={INK}
            marginTop={trim12.marginTop}
            marginBottom={trim12.marginBottom}
          />
        </View>
      ) : (
        <View />
      )}
      <TouchableOpacity activeOpacity={0.7} onPress={onStarPress} hitSlop={8} style={styles.star}>
        <BoxIcon family={MSF} name="star" size={12} color={starred ? GOLD : WHITE_48} />
      </TouchableOpacity>
    </View>
    <View style={styles.cardInfo}>
      <CustomText
        label={titleWords(product?.name)}
        fontSize={12}
        letterSpacing={-0.24}
        fontFamily={fonts.medium}
        color="#FFFFFF"
        numberOfLines={1}
        marginTop={trim12.marginTop}
        marginBottom={trim12.marginBottom}
      />
      <CustomText
        label={titleWords(product?.brand)}
        fontSize={12}
        letterSpacing={-0.24}
        fontFamily={fonts.medium}
        color={WHITE_64}
        numberOfLines={1}
        marginTop={trim12.marginTop}
        marginBottom={trim12.marginBottom}
      />
      <PriceText
        amount={product?.price}
        currency={product?.currency}
        fontSize={12}
        letterSpacing={-0.24}
        fontFamily={fonts.semiBold}
        color="#FFFFFF"
        numberOfLines={1}
        marginTop={trim12.marginTop}
        marginBottom={trim12.marginBottom}
      />
    </View>
  </TouchableOpacity>
);

/**
 * Figma grid rhythm (Frame 2085664360): rows of [2 · 1 big · 2 · 2] cards,
 * repeating, gap 8.
 */
export const chunkProducts = (products = []) => {
  const pattern = [2, 1, 2, 2];
  const rows = [];
  let i = 0;
  let step = 0;
  while (i < products.length) {
    const take = pattern[step % pattern.length];
    rows.push({ big: take === 1, items: products.slice(i, i + take) });
    i += take;
    step += 1;
  }
  return rows;
};

// PSC star (same path as PscChannelLogo / the splash lockup)
const STAR =
  "M40 0C40 0 42.207 20.5997 50.8036 29.1964C59.4002 37.793 80 40 80 40C80 40 59.4002 42.207 50.8036 50.8036C42.207 59.4002 40 80 40 80C40 80 37.793 59.4002 29.1964 50.8036C20.5997 42.207 0 40 0 40C0 40 20.5997 37.793 29.1964 29.1964C37.793 20.5997 40 0 40 0Z";

/** Modal- Store logo row (8533:12864): star · "PSC." Medium 24 -4% (gold dot) · BETA tag 28×12 */
export const PscBetaLockup = () => (
  <View style={styles.lockupRow}>
    <Svg width={20} height={20} viewBox="0 0 80 80">
      <Path d={STAR} fill="#FFFFFF" />
    </Svg>
    <CustomText fontSize={24} letterSpacing={-0.96} fontFamily={fonts.medium} color="#FFFFFF" marginTop={(17 - 24 * 1.4) / 2} marginBottom={(17 - 24 * 1.4) / 2}>
      PSC<Text style={{ color: GOLD }}>.</Text>
    </CustomText>
    <View style={styles.betaTag}>
      <CustomText label="BETA" fontSize={7} fontFamily={fonts.semiBold} color={INK} />
    </View>
  </View>
);

/**
 * Figma "Modal- Store" (8533:12842) pinned over the Store tab: accent scrim
 * (profile accent 0% → 100%, 308 tall) under a glass-outlined (white 16% +
 * blur) r32 wrapper, inner #121212 r28 p16 gap 24: PSC BETA lockup · "New
 * Feature" Medium 20 + subtitle Regular 12 white 64% (gap 10) · five 48
 * product tiles (r12 white 4%, image 32) + "+N" · gold 48 pill CTA.
 */
export const StorePromoModal = ({ accentRgb = "161, 147, 117", products = [], subtitle, onPress, bottom = 0 }) => {
  // the visited storefront is empty → live products from other PSC stores,
  // so the tiles are never blank (client, Dec 7: "missing images")
  const [featured, setFeatured] = useState(null);
  const own = products.length > 0;
  useEffect(() => {
    if (own) return undefined;
    let alive = true;
    get("store/featured?limit=5")
      .then((r) => alive && setFeatured(r?.data?.data || null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [own]);
  const tiles = own ? products.slice(0, 5) : featured?.items || [];
  const extra = own ? products.length - tiles.length : Math.max(0, (featured?.total || 0) - tiles.length);
  return (
    // runs to the screen bottom (client: no black band under it), the home
    // indicator inside its 16pt bottom padding
    <View pointerEvents="box-none" style={[styles.promoWrap, { height: 308 - 16 + Math.max(16, bottom), paddingBottom: Math.max(16, bottom) }]}>
      {/* Figma band: profile accent 0 → 100 % + background blur 16, the
          app's progressive footer blur (no hard top edge) */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <FooterProgressiveBlur
          visible
          color={`rgb(${accentRgb})`}
          fillAlpha={1}
          overhang={0}
          fade={160}
          tintMode="plain"
        />
      </View>
      <SheetGlass>
        <View style={styles.promoCard}>
          <PscBetaLockup />
          <View style={styles.promoTexts}>
            <CustomText
              label="New Feature"
              fontSize={20}
              letterSpacing={-0.8}
              fontFamily={fonts.medium}
              color="#FFFFFF"
              marginTop={(14 - 20 * 1.4) / 2}
              marginBottom={(14 - 20 * 1.4) / 2}
            />
            <CustomText
              label={subtitle}
              fontSize={12}
              letterSpacing={-0.24}
              color={WHITE_64}
              marginTop={trim12.marginTop}
              marginBottom={trim12.marginBottom}
            />
          </View>
          {tiles.length > 0 && (
            <View style={styles.promoTiles}>
              {tiles.map((p) => (
                <View key={p._id} style={styles.promoTile}>
                  <FastImage source={{ uri: p.image }} resizeMode={FastImage.resizeMode.cover} style={styles.promoTileImage} />
                </View>
              ))}
              {extra > 0 && (
                <CustomText
                  label={`+${extra}`}
                  fontSize={14}
                  letterSpacing={-0.28}
                  color={WHITE_64}
                  marginTop={(10 - 14 * 1.4) / 2}
                  marginBottom={(10 - 14 * 1.4) / 2}
                />
              )}
            </View>
          )}
          <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={styles.promoCta}>
            <CustomText label="Create Your Store Now!" fontSize={17.14} fontFamily={fonts.medium} color={INK} />
          </TouchableOpacity>
        </View>
      </SheetGlass>
    </View>
  );
};

const styles = StyleSheet.create({
  // card: square, r16, image + #121212 32% wash, padding 12, space-between
  card: { aspectRatio: 1, borderRadius: 16, padding: 12, overflow: "hidden", justifyContent: "space-between", backgroundColor: "rgba(255, 255, 255, 0.04)" },
  cardSmall: { flex: 1 },
  cardBig: { width: "100%" },
  wash: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(18, 18, 18, 0.32)" },
  cardTop: { height: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  newChip: { height: 20, borderRadius: 6, paddingHorizontal: 6, backgroundColor: GOLD, alignItems: "center", justifyContent: "center" },
  star: { width: 20, height: 20, borderRadius: 100, backgroundColor: INK, alignItems: "center", justifyContent: "center" },
  cardInfo: { gap: 6 },
  // Modal- Store
  promoWrap: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 32, justifyContent: "flex-end" },
  promoCard: { borderRadius: 28, padding: 16, gap: 24, alignItems: "center", backgroundColor: INK },
  lockupRow: { height: 20, flexDirection: "row", alignItems: "center", gap: 4 },
  betaTag: { width: 28, height: 12, borderRadius: 4, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  promoTexts: { alignItems: "center", gap: 10 },
  promoTiles: { height: 48, flexDirection: "row", alignItems: "center", gap: 8 },
  promoTile: { width: 48, height: 48, borderRadius: 12, padding: 8, backgroundColor: "rgba(255, 255, 255, 0.04)", overflow: "hidden" },
  promoTileImage: { width: 32, height: 32, borderRadius: 4 },
  promoCta: { alignSelf: "stretch", height: 48, borderRadius: 100, backgroundColor: GOLD, alignItems: "center", justifyContent: "center" },
});
