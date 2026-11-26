import { useNavigation } from "@react-navigation/native";
import moment from "moment";
import { useMemo, useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import DatePicker from "react-native-date-picker";
import FastImage from "react-native-fast-image";
import { openPicker } from "react-native-image-crop-picker";

import fonts from "../../../assets/fonts";
import AnimatedDashedBorder from "../../../components/Auth/AnimatedDashedBorder";
import CustomText from "../../../components/CustomText";
import FlagImage from "../../../components/FlagImage";
import ScreenWrapper from "../../../components/ScreenWrapper";
import { post } from "../../../services/ApiRequest";
import { uploadAndGetUrl } from "../../../utils/constants";
import { ToastMessage } from "../../../utils/ToastMessage";
import {
  BoxIcon,
  CareerHeader,
  FieldBox,
  FooterButton,
  GOLD,
  HelperRow,
  INK,
  SectionTitle,
  TextFieldBox,
  WHITE_4,
  WHITE_48,
  WHITE_64,
  WHITE_8,
  X,
} from "../Career/molecules/CareerUI";
import JobOptionSheet from "../Jobs/molecules/JobOptionSheet";
import { STORE_CURRENCIES, storeCurrency } from "./molecules/StoreUI";

const MAX_CHARS = 37;

/** Figma field group: TextFieldBox (56, value ls 0) + 6 + "Maximum characters n/37" helper */
const CharField = ({ label, value, onChangeText, keyboardType, autoCapitalize }) => (
  <View style={styles.group6}>
    <TextFieldBox
      label={label}
      value={value}
      onChangeText={onChangeText}
      maxLength={MAX_CHARS}
      keyboardType={keyboardType}
      autoCapitalize={autoCapitalize}
      valueLetterSpacing={0}
    />
    <HelperRow label={`Maximum characters ${value.length}/${MAX_CHARS}`} color={WHITE_64} letterSpacing={-0.36} />
  </View>
);

/** Figma Release date / time box ((351-8)/2 × 56, as the Create-a-Job DateBox) */
const DateBox = ({ label, icon, value, onPress }) => (
  <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={styles.dateBox}>
    <CustomText label={label} fontSize={12} fontFamily={fonts.medium} textTransform="uppercase" color={WHITE_64} marginTop={(8 - 16.8) / 2} marginBottom={(8 - 16.8) / 2} />
    <View style={styles.dateRow}>
      <BoxIcon name={icon} size={16} color="#FFFFFF" />
      <CustomText
        label={icon === "event" ? moment(value).format("MMM D, YYYY") : moment(value).format("h:mm A")}
        fontSize={16}
        fontFamily={fonts.medium}
        color="#FFFFFF"
        marginTop={(11 - 22.4) / 2}
        marginBottom={(11 - 22.4) / 2}
      />
    </View>
  </TouchableOpacity>
);

/**
 * Figma "Add-A-Product" (8550:12879). Page #262626; #121212 sections split
 * by 1px, each padding 12/16: Thumbnail (Square) - 1:1 dashed upload slot
 * (travelling dashes, app rule) - General (name / brand, 37 chars) - Link To
 * Product (url) - Price (currency sheet + price with currency prefix, "you
 * keep 80%" note) - Release (date + time boxes, Published, prohibited-item
 * and TOS confirmations). Continue posts to store/products.
 */
const AddProduct = () => {
  const navigation = useNavigation();

  const [image, setImage] = useState(null); // picked file from the cropper
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [url, setUrl] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [price, setPrice] = useState("");
  const [release, setRelease] = useState(new Date());
  const [published, setPublished] = useState(true);
  const [notProhibited, setNotProhibited] = useState(false);
  const [tosAccepted, setTosAccepted] = useState(false);
  const [currencySheet, setCurrencySheet] = useState(false);
  const [sheetValue, setSheetValue] = useState(null);
  const [pickerFor, setPickerFor] = useState(null); // "date" | "time"
  const [saving, setSaving] = useState(false);

  const symbol = storeCurrency(currency).symbol;
  const priceNumber = Number(price);
  const validPrice = price !== "" && Number.isFinite(priceNumber) && priceNumber >= 0;
  const canContinue =
    !!image && !!name.trim() && !!brand.trim() && !!url.trim() && validPrice && notProhibited && tosAccepted;

  const pickImage = async () => {
    try {
      // the slot is ".jpg; .png format & 1:1 ratio only" - square crop
      const picked = await openPicker({
        mediaType: "photo",
        cropping: true,
        width: 1024,
        height: 1024,
        compressImageQuality: 1,
      });
      if (!picked?.path) return;
      if (picked.mime && !["image/jpeg", "image/png"].includes(picked.mime)) {
        ToastMessage("Only .jpg and .png images are allowed", "error");
        return;
      }
      setImage(picked);
    } catch (e) {
      // picker dismissed
    }
  };

  const onPrice = (t) => {
    // digits + one decimal point, 2 decimals max ("2.00")
    const clean = t.replace(/[^0-9.]/g, "");
    const parts = clean.split(".");
    const next = parts.length > 1 ? `${parts[0]}.${parts.slice(1).join("").slice(0, 2)}` : clean;
    setPrice(next);
  };

  const save = async () => {
    if (!canContinue || saving) return;
    try {
      setSaving(true);
      const uploaded = await uploadAndGetUrl(image);
      if (!uploaded) {
        setSaving(false);
        return;
      }
      const res = await post("store/products", {
        name: name.trim(),
        brand: brand.trim(),
        url: url.trim(),
        currency,
        price: priceNumber,
        image: uploaded,
        releaseAt: release.toISOString(),
        published,
        notProhibited,
        tosAccepted,
      });
      if (res?.data?.success) {
        ToastMessage("Product added", "success");
        navigation.goBack();
      }
    } catch (e) {
      ToastMessage(e?.response?.data?.message || "Could not add the product", "error");
    } finally {
      setSaving(false);
    }
  };

  const keep = useMemo(() => (validPrice ? `${symbol}${(priceNumber * 0.8).toFixed(2)}` : `${symbol}0.00`), [validPrice, priceNumber, symbol]);

  return (
    <>
      <ScreenWrapper
        scrollEnabled
        paddingHorizontal={0.1}
        backgroundColor="#262626"
        headerBlurColor={INK}
        headerUnScrollable={() => (
          <View style={styles.header}>
            <CareerHeader title="Add A Product" gap={16} backFill={WHITE_8} onBack={() => navigation.goBack()} />
          </View>
        )}
        footerUnScrollable={() => (
          <FooterButton label="Continue" loading={saving} loadingLabel="Saving…" disabled={!canContinue} onPress={save} />
        )}
      >
        <View style={styles.content}>
          {/* Thumbnail (Square) */}
          <View style={[styles.section, { gap: 12 }]}>
            <SectionTitle label="Thumbnail (Square)" />
            <View style={styles.group8}>
              <TouchableOpacity activeOpacity={0.8} onPress={pickImage} style={styles.thumbBox}>
                {image ? (
                  <FastImage source={{ uri: image.path }} resizeMode={FastImage.resizeMode.cover} style={styles.thumbImage} />
                ) : (
                  <>
                    <AnimatedDashedBorder color={WHITE_4} borderRadius={8} dashLength={8} gapLength={8} />
                    <BoxIcon name="add" size={88} color={WHITE_64} />
                  </>
                )}
              </TouchableOpacity>
              <HelperRow label=".jpg; .png format & 1:1 ratio only." color={WHITE_64} letterSpacing={-0.36} />
            </View>
          </View>

          {/* General */}
          <View style={styles.section}>
            <SectionTitle label="General" />
            <View style={styles.group8}>
              <CharField label="Product Name" value={name} onChangeText={setName} />
              <CharField label="Brand" value={brand} onChangeText={setBrand} />
            </View>
          </View>

          {/* Link To Product */}
          <View style={styles.section}>
            <SectionTitle label="Link To Product" />
            <CharField label="URL" value={url} onChangeText={setUrl} keyboardType="url" autoCapitalize="none" />
          </View>

          {/* Price */}
          <View style={styles.section}>
            <SectionTitle label="Price" />
            <View style={styles.group8}>
              <FieldBox
                chevronColor={WHITE_64}
                label="Currency"
                value={storeCurrency(currency).label}
                valueLetterSpacing={0}
                leading={<FlagImage code={storeCurrency(currency).flag} size={16} />}
                onPress={() => {
                  setSheetValue(currency);
                  setCurrencySheet(true);
                }}
              />
              <View style={styles.group8}>
                <View style={styles.field}>
                  <View style={styles.fieldColumn}>
                    <CustomText
                      label="Price"
                      fontSize={12}
                      fontFamily={fonts.medium}
                      textTransform="uppercase"
                      color={WHITE_64}
                      marginTop={(8 - 12 * 1.4) / 2}
                      marginBottom={(8 - 12 * 1.4) / 2}
                    />
                    <View style={styles.priceRow}>
                      <Text style={styles.priceSymbol}>{symbol.trim()}</Text>
                      <TextInput
                        value={price}
                        onChangeText={onPrice}
                        keyboardType="decimal-pad"
                        placeholder="0.00"
                        placeholderTextColor={WHITE_48}
                        style={styles.priceInput}
                      />
                    </View>
                  </View>
                </View>
                <HelperRow
                  label={`You keep as much as 80% of it, therefore ${keep}/unit.`}
                  color={WHITE_64}
                  letterSpacing={-0.36}
                />
              </View>
            </View>
          </View>

          {/* Release */}
          <View style={styles.section}>
            <SectionTitle label="Release" />
            <View style={styles.group8}>
              <View style={styles.dates}>
                <DateBox label="Starting Date" icon="event" value={release} onPress={() => setPickerFor("date")} />
                <DateBox label="Time" icon="schedule" value={release} onPress={() => setPickerFor("time")} />
              </View>
              <FieldBox label="Published" value={published ? "Yes" : "No"} trailing="switch" switchValue={published} onSwitch={setPublished} />
            </View>
            <View style={styles.group8}>
              <FieldBox
                label="It Is Not A Prohibited Item?"
                value={notProhibited ? "Yes" : "No"}
                trailing="switch"
                switchValue={notProhibited}
                onSwitch={setNotProhibited}
              />
              <FieldBox
                label="I Accept The TOS"
                value={tosAccepted ? "Yes" : "No"}
                trailing="switch"
                switchValue={tosAccepted}
                onSwitch={setTosAccepted}
              />
              {/* Figma TOS note: info 12 + Regular 12, "Product" / "PSC" SemiBold white */}
              <View style={styles.tosRow}>
                <BoxIcon name="info" size={12} color={WHITE_64} />
                <CustomText fontSize={12} color={WHITE_64} containerStyle={styles.tosText}>
                  By publishing this <Text style={styles.tosBold}>Product</Text> you agree with{" "}
                  <Text style={styles.tosBold}>PSC</Text>
                  {"'"}s Terms of Service. Any violation may get your account banned and you may be subject to further
                  legal actions depending on the severity of the violation.
                </CustomText>
              </View>
            </View>
          </View>
        </View>
      </ScreenWrapper>

      <JobOptionSheet
        visible={currencySheet}
        onDismiss={() => setCurrencySheet(false)}
        title="Currency"
        options={STORE_CURRENCIES}
        selected={sheetValue}
        onToggle={(v) => setSheetValue(v)}
        onConfirm={() => {
          if (sheetValue) setCurrency(sheetValue);
          setCurrencySheet(false);
        }}
      />

      {!!pickerFor && (
        <DatePicker
          modal
          open
          mode={pickerFor}
          date={release}
          minimumDate={pickerFor === "date" ? new Date() : undefined}
          onConfirm={(d) => {
            setRelease(d);
            setPickerFor(null);
          }}
          onCancel={() => setPickerFor(null)}
          theme="dark"
          buttonColor={GOLD}
          confirmButtonColor={GOLD}
        />
      )}
    </>
  );
};

export default AddProduct;

const styles = StyleSheet.create({
  header: { backgroundColor: INK, paddingBottom: 8 },
  // sections sit on the #262626 page 1px apart (Figma gap 1)
  content: { gap: 1, paddingBottom: 24 },
  section: { backgroundColor: INK, paddingHorizontal: 12, paddingVertical: 16, gap: 20 },
  group6: { gap: 6 },
  group8: { gap: 8 },
  field: { minHeight: 56, borderRadius: 12, padding: 12, backgroundColor: WHITE_4, flexDirection: "row", alignItems: "center", gap: 10 },
  fieldColumn: { flex: 1, gap: 10 },
  fieldInput: { padding: 0, height: 22, marginVertical: -5.5, fontFamily: fonts.medium, fontSize: 16, color: "#FFFFFF" },
  thumbBox: { width: "100%", aspectRatio: 1, borderRadius: 8, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  thumbImage: { ...StyleSheet.absoluteFillObject },
  dates: { flexDirection: "row", gap: 8 },
  dateBox: { flex: 1, height: 56, borderRadius: 12, padding: 12, gap: 10, backgroundColor: WHITE_4 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 4, height: 16 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 2, height: 11 },
  priceSymbol: { fontFamily: fonts.regular, fontSize: 16, color: WHITE_48 },
  priceInput: { flex: 1, padding: 0, height: 22, fontFamily: fonts.medium, fontSize: 16, color: "#FFFFFF" },
  tosRow: { flexDirection: "row", gap: 4 },
  tosText: { flexShrink: 1, marginTop: -X(12), marginBottom: -X(12) },
  tosBold: { fontFamily: fonts.semiBold, color: "#FFFFFF" },
});
