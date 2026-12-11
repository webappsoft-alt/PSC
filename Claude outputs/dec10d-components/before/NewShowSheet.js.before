import PscSpinner from "../../../../components/PscSpinner";
import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import FastImage from "react-native-fast-image";
import { openPicker } from "react-native-image-crop-picker";
import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import FloatingSheet from "../../../../components/FloatingSheet";
import Icons from "../../../../components/Icons";
import RNFS from "react-native-fs";
import { uploadAndGetUrl } from "../../../../utils/constants";
import { ToastMessage } from "../../../../utils/ToastMessage";
import { SHOW_VISIBILITY } from "../../../../utils/showPicks";
import {
  FieldBox,
  InfoLine,
  InputField,
  SelectField,
  SheetButtons,
} from "./ShowForm";
import { GlassFill, SHOWS, capTop } from "./showsLayout";

import { titleCase } from "../../../../utils/career";
/**
 * Figma Shows › "New-Show-Collection" (7580:13796 empty / 7580:13846 filled):
 * floating sheet "New Show" + "Organize your episodes into a Show.";
 * fields 8 apart: WORD LOGO (18:1 image, 214×40 r6 white 4% slot with a 20
 * add @64%) + info · SHOW NAME · VISIBLE TO › · SYNOPSIS (120) + "0/250
 * characters." (4 below); Cancel · Confirm (white 16% until a name is set,
 * then gold).
 */
export const SHOW_SYNOPSIS_MAX = 250;

const isPngName = (name) => /\.png$/i.test(String(name || ""));

// Returns a file descriptor for upload/preview. When the picked asset is a
// PNG but the picker handed back a JPEG, copy the original from PhotoKit.
const originalPngCopy = async (image) => {
  const picked = {
    path: image.path,
    mime: image.mime,
    filename: image.filename,
    width: image.width,
    height: image.height,
  };
  if (
    Platform.OS !== "ios" ||
    image.mime === "image/png" ||
    !image.sourceURL ||
    !(isPngName(image.filename) || isPngName(image.sourceURL))
  ) {
    return picked;
  }
  try {
    const dest = `${RNFS.CachesDirectoryPath}/word-logo-${Date.now()}.png`;
    await RNFS.copyFile(decodeURI(image.sourceURL), dest);
    return {
      path: `file://${dest}`,
      mime: "image/png",
      filename: "word-logo.png",
      width: image.width,
      height: image.height,
    };
  } catch (e) {
    return picked;
  }
};

const NewShowSheet = ({
  visible,
  draft,
  onChange,
  onDismiss,
  onVisibleToPress,
  onConfirm,
  saving,
}) => {
  const [logoUploading, setLogoUploading] = useState(false);
  // width / height of the word logo — it is drawn 32 tall at its own ratio,
  // aligned left in the 198 × 32 area (Figma slot 214 × 40, pad 8 / 4)
  const [logoRatio, setLogoRatio] = useState(null);
  const visibility =
    SHOW_VISIBILITY.find((o) => o.value === draft.visibleTo) || SHOW_VISIBILITY[0];
  const canConfirm = !!draft.showName.trim() && !logoUploading;

  const pickLogo = async () => {
    try {
      // client: the word logo is NOT cropped — the image is resized to fit
      // the slot and keeps its transparency. Cropping (and iOS's default
      // 0.8 re-compression) turned it into a JPEG, i.e. a white background.
      // iOS: image-crop-picker's SINGLE-image path always re-encodes through
      // UIImageJPEGRepresentation (transparency -> white background, client
      // screenshot); only its multi-select path returns the original PNG
      // bytes (lossless quality, no resize, forceJpg off), so pick through
      // "multiple" with one file.
      const picked = await openPicker({
        mediaType: "photo",
        cropping: false,
        multiple: true,
        maxFiles: 1,
        compressImageQuality: 1,
        forceJpg: false,
      });
      const image = Array.isArray(picked) ? picked[0] : picked;
      if (!image?.path) return;
      const ratio =
        image.width > 0 && image.height > 0 ? image.width / image.height : 0;
      // the slot is "18:1 ratio only" (info line / Figma): a square or
      // portrait image is not a word logo and rendered as a tiny sliver -
      // refuse it instead (client screenshot, Nov 22)
      if (ratio < 6) {
        ToastMessage("The word logo must be a wide 18:1 image", "error");
        return;
      }
      setLogoRatio(ratio);
      // iOS: even on the multi path the picker re-encoded the PNG to JPEG
      // (measured: Photos original PNG 9 KB -> picker 3.9 KB image/jpeg),
      // which flattens transparency onto white (client's Hit-Monkey
      // screenshot). PhotoKit's original file (`sourceURL`) is readable by
      // the app, so copy the untouched bytes and upload those instead.
      const logoFile = await originalPngCopy(image);
      onChange({ worldLogoLocal: logoFile.path, worldLogo: "" });
      setLogoUploading(true);
      const url = await uploadAndGetUrl(logoFile);
      if (url) onChange({ worldLogo: url });
      else onChange({ worldLogoLocal: "" });
    } catch (e) {
      // picker cancelled
    } finally {
      setLogoUploading(false);
    }
  };

  const logoUri = draft.worldLogo || draft.worldLogoLocal;

  return (
    <FloatingSheet
      visible={visible}
      onDismiss={onDismiss}
      title="New Show"
      subtitle="Organize your episodes into a Show."
    >
      <View style={styles.fields}>
        <View>
          <TouchableOpacity activeOpacity={0.8} onPress={pickLogo}>
            <FieldBox style={styles.logoField}>
              <View style={styles.logoLabel}>
                <CustomText
                  label="Word logo"
                  textTransform="uppercase"
                  fontSize={12}
                  fontFamily={fonts.medium}
                  color={SHOWS.white64}
                  marginTop={capTop(12)}
                />
              </View>
              <View style={[styles.logoSlot, logoUri && styles.logoSlotFilled]}>
                <GlassFill fill={SHOWS.white04} borderRadius={6} />
                {logoUri ? (
                  <FastImage
                    source={{ uri: logoUri }}
                    style={[
                      styles.logo,
                      logoRatio
                        ? { width: 32 * logoRatio, maxWidth: "100%", alignSelf: "flex-start" }
                        : null,
                    ]}
                    resizeMode={FastImage.resizeMode.contain}
                    onLoad={(e) => {
                      const { width, height } = e?.nativeEvent || {};
                      if (width > 0 && height > 0) setLogoRatio(width / height);
                    }}
                  />
                ) : (
                  <Icons
                    family="MaterialSymbolsRounded"
                    name="add"
                    size={20}
                    color={SHOWS.white64}
                  />
                )}
                {logoUploading ? (
                  <PscSpinner
                    size="small"
                    color={SHOWS.white}
                    style={StyleSheet.absoluteFill}
                  />
                ) : null}
              </View>
            </FieldBox>
          </TouchableOpacity>
          <InfoLine label="Align your word logo on the left. 18:1 ratio only." />
        </View>

        <InputField
          label="Show name"
          value={draft.showName}
          // client: names always capitalise the first letter of each word
          onChangeText={(showName) => onChange({ showName: titleCase(showName) })}
          placeholder="American Glory"
          valueSize={16}
          maxLength={80}
        />

        <SelectField
          label="Visible to"
          value={visibility.title}
          valueSize={16}
          onPress={onVisibleToPress}
        />

        <View>
          <InputField
            label="Synopsis"
            value={draft.synopsis}
            onChangeText={(synopsis) =>
              onChange({ synopsis: synopsis.slice(0, SHOW_SYNOPSIS_MAX) })
            }
            placeholder="Playing music across America"
            valueSize={16}
            height={120}
            multiline
            maxLength={SHOW_SYNOPSIS_MAX}
          />
          <InfoLine
            label={`${draft.synopsis.length}/${SHOW_SYNOPSIS_MAX} characters.`}
            style={{ marginTop: 4 }}
          />
        </View>
      </View>

      <SheetButtons
        onCancel={onDismiss}
        onConfirm={onConfirm}
        disabled={!canConfirm}
        loading={saving}
      />
    </FloatingSheet>
  );
};

export default NewShowSheet;

const styles = StyleSheet.create({
  fields: {
    gap: 8,
  },
  logoField: {
    paddingTop: 8,
    paddingBottom: 8,
    paddingRight: 8,
    alignItems: "stretch",
  },
  logoLabel: {
    paddingTop: 4,
  },
  logoSlot: {
    flex: 1,
    borderRadius: 6,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  logoSlotFilled: {
    alignItems: "flex-start",
  },
  logo: {
    // Figma: word logo 32 tall inside the 214 × 40 slot (pad 4 / 8)
    alignSelf: "stretch",
    height: 32,
  },
});
